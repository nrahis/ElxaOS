// =================================
// WIDGET SERVICE
// Desktop widgets that live on the desktop surface
// =================================
class WidgetService {
    constructor(eventBus) {
        this.eventBus = eventBus;

        // Registry of available widget types
        this.widgetTypes = new Map();

        // Active widget instances on the desktop
        this.activeWidgets = new Map();

        // Persisted state (positions, configs, active list)
        this._savedState = { widgets: [] };

        // Widget container element (created on init)
        this._container = null;

        // Drag state
        this._dragData = null;

        // Refresh intervals for widgets
        this._refreshIntervals = new Map();

        // Register built-in widget types
        this._registerBuiltinWidgets();
    }

    // =========================================================
    // INITIALIZATION
    // =========================================================

    init() {
        this._createContainer();
        this._setupEventListeners();

        // If a session is already restored by the time we init, load now.
        // Otherwise the registry.userLoaded listener handles it after login.
        if (typeof elxaOS !== 'undefined' && elxaOS.registry &&
            typeof elxaOS.registry.isLoggedIn === 'function' &&
            elxaOS.registry.isLoggedIn()) {
            this._loadState();
            this._restoreWidgetsWithRetry();
        }

        console.log('🧩 Widget Service initialized');
    }

    _createContainer() {
        let container = document.getElementById('desktop-widgets');
        if (!container) {
            container = document.createElement('div');
            container.id = 'desktop-widgets';
            const desktop = document.getElementById('desktop');
            if (desktop) {
                // Append last; stacking is controlled by z-index in widgets.css
                desktop.appendChild(container);
            }
        }
        this._container = container;
    }

    _setupEventListeners() {
        // Installed programs are loaded per-user on login. Until that happens
        // _isWidgetAvailable() reports false for everything, so we (re)store
        // widgets once the user's program list is actually available.
        this.eventBus.on('registry.userLoaded', () => {
            // Reload saved state for the user that just logged in, then restore.
            // The installer listens for this same event and loads its program
            // list asynchronously, so retry until that list is populated.
            this._loadState();
            this._restoreWidgetsWithRetry();
        });

        // Clear widgets from the desktop on logout (without wiping saved state)
        this.eventBus.on('login.logout', () => {
            this.activeWidgets.forEach((inst, id) => {
                const el = document.getElementById(id);
                if (el) el.remove();
                if (inst.unsubscribe) inst.unsubscribe();
                this._unbindMusicWidgetEvents(id);
                if (this._refreshIntervals.has(id)) {
                    clearInterval(this._refreshIntervals.get(id));
                    this._refreshIntervals.delete(id);
                }
            });
            this.activeWidgets.clear();
        });

        // When a program is uninstalled, remove any widgets that depend on it
        this.eventBus.on('program.uninstalled', (data) => {
            this._onProgramUninstalled(data.programId);
        });

        // When desktop refreshes, re-check widget validity
        this.eventBus.on('desktop.changed', () => {
            this._validateActiveWidgets();
        });

        // Global mouse move/up for widget dragging
        document.addEventListener('mousemove', (e) => {
            if (this._dragData) this._handleDrag(e);
        });
        document.addEventListener('mouseup', (e) => {
            if (this._dragData) this._endDrag(e);
        });
    }

    // =========================================================
    // WIDGET TYPE REGISTRY
    // =========================================================

    registerWidgetType(config) {
        // config: { id, name, icon, appId, sizes, defaultSize, defaultConfig, render, onRefresh }
        this.widgetTypes.set(config.id, config);
    }

    getAvailableWidgets() {
        // Return widget types whose associated app is installed (or have no app requirement)
        const available = [];
        this.widgetTypes.forEach((wt) => {
            if (this._isWidgetAvailable(wt.id)) {
                available.push(wt);
            }
        });
        return available;
    }

    _isWidgetAvailable(widgetTypeId) {
        const wt = this.widgetTypes.get(widgetTypeId);
        if (!wt) return false;
        if (!wt.appId) return true; // No app dependency = always available

        // Check if the associated app is installed
        // Installed program IDs look like "installed_elxacalendar_<timestamp>"
        // so we check if any installed program's key contains the appId
        if (typeof elxaOS !== 'undefined' && elxaOS.installerService) {
            let found = false;
            elxaOS.installerService.installedPrograms.forEach((info, key) => {
                if (key.includes(wt.appId)) found = true;
            });
            return found;
        }
        return false;
    }

    // =========================================================
    // WIDGET INSTANCE MANAGEMENT
    // =========================================================

    addWidget(widgetTypeId, config = {}) {
        const wt = this.widgetTypes.get(widgetTypeId);
        if (!wt) {
            console.error('🧩 Unknown widget type:', widgetTypeId);
            return null;
        }

        if (!this._isWidgetAvailable(widgetTypeId)) {
            ElxaUI.showMessage('This widget requires ' + wt.name + ' to be installed.', 'error');
            return null;
        }

        // Only one widget of each type on the desktop
        if (!wt.allowMultiple) {
            let existingId = null;
            this.activeWidgets.forEach((inst, id) => {
                if (inst.widgetTypeId === widgetTypeId) existingId = id;
            });
            if (existingId) {
                // Already on the desktop - just resize it to the requested size instead
                if (config.size) this._resizeWidget(existingId, config.size);
                const el = document.getElementById(existingId);
                if (el) {
                    el.classList.add('desktop-widget-flash');
                    setTimeout(() => el.classList.remove('desktop-widget-flash'), 600);
                }
                ElxaUI.showMessage(wt.name + ' is already on your desktop.', 'info');
                return existingId;
            }
        }

        const instanceId = 'widget-' + widgetTypeId + '-' + Date.now();
        const size = config.size || wt.defaultSize || 'medium';
        const position = config.position || this._findFreePosition(size);
        const widgetConfig = Object.assign({}, wt.defaultConfig || {}, config.widgetConfig || {});

        const instance = {
            instanceId: instanceId,
            widgetTypeId: widgetTypeId,
            position: position,
            size: size,
            config: widgetConfig
        };

        this.activeWidgets.set(instanceId, instance);
        this._renderWidget(instance);
        this._saveState();

        console.log('🧩 Added widget:', instanceId);
        return instanceId;
    }

    removeWidget(instanceId) {
        const instance = this.activeWidgets.get(instanceId);
        if (!instance) return;

        // Remove DOM element
        const el = document.getElementById(instanceId);
        if (el) el.remove();
        if (instance.unsubscribe) instance.unsubscribe();

        // Drop any music event subscriptions this widget held.
        // Without this the eventBus keeps firing into a dead widget.
        this._unbindMusicWidgetEvents(instanceId);

        // Clear refresh interval
        if (this._refreshIntervals.has(instanceId)) {
            clearInterval(this._refreshIntervals.get(instanceId));
            this._refreshIntervals.delete(instanceId);
        }

        this.activeWidgets.delete(instanceId);
        this._saveState();

        console.log('🧩 Removed widget:', instanceId);
    }

    removeAllWidgetsOfType(widgetTypeId) {
        const toRemove = [];
        this.activeWidgets.forEach((inst, id) => {
            if (inst.widgetTypeId === widgetTypeId) toRemove.push(id);
        });
        toRemove.forEach(id => this.removeWidget(id));
    }

    _onProgramUninstalled(programId) {
        // Remove widgets whose app was uninstalled
        // programId comes in as "installed_elxacalendar_<timestamp>"
        const toRemove = [];
        this.activeWidgets.forEach((inst, id) => {
            const wt = this.widgetTypes.get(inst.widgetTypeId);
            if (wt?.appId && programId.includes(wt.appId) && !this._isWidgetAvailable(wt.id)) {
                toRemove.push(id);
            }
        });
        toRemove.forEach(id => this.removeWidget(id));
    }

    _validateActiveWidgets() {
        // Don't validate until the installer has actually loaded its program list,
        // otherwise we'd wipe every widget on a race.
        if (typeof elxaOS === 'undefined' || !elxaOS.installerService ||
            !elxaOS.installerService.installedPrograms ||
            elxaOS.installerService.installedPrograms.size === 0) {
            return;
        }

        // Remove widgets whose app is no longer installed
        const toRemove = [];
        this.activeWidgets.forEach((inst, id) => {
            if (!this._isWidgetAvailable(inst.widgetTypeId)) {
                toRemove.push(id);
            }
        });
        toRemove.forEach(id => this.removeWidget(id));
    }

    // =========================================================
    // RENDERING
    // =========================================================

    async _renderWidget(instance) {
        const wt = this.widgetTypes.get(instance.widgetTypeId);
        if (!wt || !this._container) return;

        // Create widget wrapper
        const el = document.createElement('div');
        el.id = instance.instanceId;
        el.className = 'desktop-widget desktop-widget-' + instance.size;
        el.dataset.widgetType = instance.widgetTypeId;
        el.dataset.widgetInstance = instance.instanceId;
        el.style.position = 'absolute';
        el.style.left = instance.position.left + 'px';
        el.style.top = instance.position.top + 'px';

        // Build widget chrome (header bar with drag handle + close)
        const header = document.createElement('div');
        header.className = 'desktop-widget-header';

        const dragHandle = document.createElement('div');
        dragHandle.className = 'desktop-widget-drag';
        dragHandle.innerHTML = '<span class="mdi mdi-drag elxa-icon-ui"></span>';

        const title = document.createElement('span');
        title.className = 'desktop-widget-title';
        title.textContent = wt.name;

        const closeBtn = document.createElement('div');
        closeBtn.className = 'desktop-widget-close';
        closeBtn.innerHTML = '<span class="mdi mdi-close"></span>';
        closeBtn.title = 'Remove widget';
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.removeWidget(instance.instanceId);
        });

        header.appendChild(dragHandle);
        header.appendChild(title);
        header.appendChild(closeBtn);

        // Widget body (rendered by widget type)
        const body = document.createElement('div');
        body.className = 'desktop-widget-body';

        el.appendChild(header);
        el.appendChild(body);

        // Context menu on widget
        el.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this._showWidgetContextMenu(e, instance);
        });

        // Drag setup on header
        header.addEventListener('mousedown', (e) => {
            if (e.target.closest('.desktop-widget-close')) return;
            if (e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation(); // don't let desktop.js swallow the drag
            this._startDrag(e, instance, el);
        });

        // Prevent desktop selection-box / deselect when interacting with widget
        el.addEventListener('mousedown', (e) => e.stopPropagation());

        this._container.appendChild(el);
        if (wt.prepare) {
            body.setAttribute('aria-busy', 'true');
            body.textContent = 'Loading…';
            try {
                await wt.prepare();
            } catch (error) {
                if (!el.isConnected) return;
                console.error('Could not load widget:', instance.widgetTypeId, error);
                const retry = document.createElement('button');
                retry.textContent = 'Retry loading widget';
                retry.onclick = () => {
                    el.remove();
                    this._renderWidget(instance);
                };
                body.replaceChildren(retry);
                return;
            }
            if (!el.isConnected || this.activeWidgets.get(instance.instanceId) !== instance) return;
            body.removeAttribute('aria-busy');
            body.replaceChildren();
        }
        try {
            const content = wt.render(instance.config, instance.size, instance.instanceId);
            if (typeof content === 'string') {
                body.innerHTML = content;
            } else if (content instanceof HTMLElement) {
                body.appendChild(content);
            }
        } catch (err) {
            console.error('🧩 Widget render error:', err);
            body.innerHTML = '<div class="widget-error">Widget failed to load</div>';
        }

        if (wt.subscribe) {
            instance.unsubscribe = wt.subscribe(instance, () => this.refreshWidget(instance.instanceId));
        }

        // Call post-render hook if exists
        if (wt.onMount) {
            try { wt.onMount(instance.config, instance.size, instance.instanceId); }
            catch (err) { console.error('🧩 Widget onMount error:', err); }
        }

        // Setup refresh interval if widget type defines one
        if (wt.refreshInterval && wt.onRefresh) {
            const interval = setInterval(() => {
                if (document.getElementById(instance.instanceId)) {
                    try { wt.onRefresh(instance.config, instance.size, instance.instanceId); }
                    catch (err) { console.error('🧩 Widget refresh error:', err); }
                } else {
                    clearInterval(interval);
                    this._refreshIntervals.delete(instance.instanceId);
                }
            }, wt.refreshInterval);
            this._refreshIntervals.set(instance.instanceId, interval);
        }
    }

    refreshWidget(instanceId) {
        const instance = this.activeWidgets.get(instanceId);
        if (!instance) return;
        const wt = this.widgetTypes.get(instance.widgetTypeId);
        if (!wt) return;

        const el = document.getElementById(instanceId);
        if (!el) return;

        const body = el.querySelector('.desktop-widget-body');
        if (!body || body.hasAttribute('aria-busy')) return;

        try {
            const content = wt.render(instance.config, instance.size, instance.instanceId);
            if (typeof content === 'string') {
                body.innerHTML = content;
            } else if (content instanceof HTMLElement) {
                body.innerHTML = '';
                body.appendChild(content);
            }
            if (wt.onMount) {
                wt.onMount(instance.config, instance.size, instance.instanceId);
            }
        } catch (err) {
            console.error('🧩 Widget refresh error:', err);
        }
    }

    // =========================================================
    // WIDGET CONTEXT MENU (right-click)
    // =========================================================

    _showWidgetContextMenu(e, instance) {
        // Hide any existing context menus
        this._hideWidgetContextMenu();
        const existingIconMenu = document.getElementById('desktop-context-menu');
        if (existingIconMenu) existingIconMenu.remove();

        const wt = this.widgetTypes.get(instance.widgetTypeId);

        const menu = document.createElement('div');
        menu.id = 'widget-context-menu';
        menu.className = 'context-menu';
        menu.style.left = e.clientX + 'px';
        menu.style.top = e.clientY + 'px';

        let sizeOptions = '';
        if (wt && wt.sizes && wt.sizes.length > 1) {
            sizeOptions = '<div class="context-separator"></div>';
            wt.sizes.forEach(s => {
                const label = s.charAt(0).toUpperCase() + s.slice(1);
                const check = s === instance.size ? '<span class="mdi mdi-check"></span> ' : '&nbsp;&nbsp;&nbsp;&nbsp;';
                sizeOptions += '<div class="context-item" data-action="resize" data-size="' + s + '">' + check + label + '</div>';
            });
        }

        // Widget-specific options
        let customOptions = '';
        if (wt && wt.contextMenuItems) {
            customOptions = '<div class="context-separator"></div>';
            wt.contextMenuItems.forEach(item => {
                const check = (item.isActive && item.isActive(instance.config))
                    ? '<span class="mdi mdi-check"></span> ' : '&nbsp;&nbsp;&nbsp;&nbsp;';
                customOptions += '<div class="context-item" data-action="custom" data-custom-id="' + item.id + '">' + check + item.label + '</div>';
            });
        }

        menu.innerHTML =
            '<div class="context-item" data-action="remove">' +
                '<span class="mdi mdi-close elxa-icon-ui"></span> Remove Widget' +
            '</div>' +
            sizeOptions +
            customOptions;

        menu.addEventListener('click', (e2) => {
            e2.stopPropagation();
            const item = e2.target.closest('.context-item');
            if (!item) return;

            const action = item.dataset.action;
            if (action === 'remove') {
                this.removeWidget(instance.instanceId);
            } else if (action === 'resize') {
                this._resizeWidget(instance.instanceId, item.dataset.size);
            } else if (action === 'custom' && wt && wt.onContextAction) {
                wt.onContextAction(item.dataset.customId, instance);
                // Re-render the widget after custom action
                this.refreshWidget(instance.instanceId);
                this._saveState();
            }
            this._hideWidgetContextMenu();
        });

        menu.addEventListener('contextmenu', (e2) => {
            e2.preventDefault();
            e2.stopPropagation();
        });

        document.body.appendChild(menu);

        // Reposition if off-screen
        const rect = menu.getBoundingClientRect();
        if (rect.right > window.innerWidth) menu.style.left = (e.clientX - rect.width) + 'px';
        if (rect.bottom > window.innerHeight - 30) menu.style.top = (e.clientY - rect.height) + 'px';

        // Hide on next click
        const hideHandler = () => {
            this._hideWidgetContextMenu();
            document.removeEventListener('click', hideHandler);
        };
        setTimeout(() => document.addEventListener('click', hideHandler), 0);
    }

    _hideWidgetContextMenu() {
        const menu = document.getElementById('widget-context-menu');
        if (menu) menu.remove();
    }

    _resizeWidget(instanceId, newSize) {
        const instance = this.activeWidgets.get(instanceId);
        if (!instance) return;
        instance.size = newSize;

        const el = document.getElementById(instanceId);
        if (el) {
            // Remove old size class, add new
            el.className = 'desktop-widget desktop-widget-' + newSize;
        }

        // Re-render body
        this.refreshWidget(instanceId);
        this._saveState();
    }

    // =========================================================
    // DRAGGING
    // =========================================================

    _startDrag(e, instance, el) {
        const containerRect = this._container.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();

        this._dragData = {
            instanceId: instance.instanceId,
            el: el,
            offsetX: e.clientX - elRect.left,
            offsetY: e.clientY - elRect.top,
            containerRect: containerRect
        };

        el.classList.add('desktop-widget-dragging');
        document.body.style.cursor = 'grabbing';
    }

    _handleDrag(e) {
        if (!this._dragData) return;

        const d = this._dragData;
        let newLeft = e.clientX - d.containerRect.left - d.offsetX;
        let newTop = e.clientY - d.containerRect.top - d.offsetY;

        // Constrain within container
        const elW = d.el.offsetWidth;
        const elH = d.el.offsetHeight;
        newLeft = Math.max(0, Math.min(newLeft, d.containerRect.width - elW));
        newTop = Math.max(0, Math.min(newTop, d.containerRect.height - elH));

        d.el.style.left = newLeft + 'px';
        d.el.style.top = newTop + 'px';
    }

    _endDrag(e) {
        if (!this._dragData) return;

        const d = this._dragData;
        d.el.classList.remove('desktop-widget-dragging');
        document.body.style.cursor = '';

        // Save new position
        const instance = this.activeWidgets.get(d.instanceId);
        if (instance) {
            instance.position = {
                left: parseInt(d.el.style.left),
                top: parseInt(d.el.style.top)
            };
            this._saveState();
        }

        this._dragData = null;
    }

    // =========================================================
    // POSITION FINDING
    // =========================================================

    _findFreePosition(size) {
        // Place widgets on the right side of the desktop by default
        const desktop = document.getElementById('desktop');
        if (!desktop) return { left: 400, top: 50 };

        const desktopRect = desktop.getBoundingClientRect();
        const widgetW = size === 'small' ? 180 : size === 'large' ? 340 : 260;
        const widgetH = size === 'small' ? 160 : size === 'large' ? 340 : 260;

        // Start from top-right corner, offset from edge
        let startLeft = desktopRect.width - widgetW - 30;
        let startTop = 30;

        // Check for overlap with existing widgets
        const positions = [];
        this.activeWidgets.forEach(inst => {
            positions.push(inst.position);
        });

        let left = startLeft;
        let top = startTop;
        let attempts = 0;

        while (attempts < 20) {
            let overlaps = false;
            for (const pos of positions) {
                if (Math.abs(pos.left - left) < widgetW && Math.abs(pos.top - top) < widgetH) {
                    overlaps = true;
                    break;
                }
            }
            if (!overlaps) break;
            top += 40;
            if (top + widgetH > desktopRect.height - 60) {
                top = 30;
                left -= widgetW + 20;
            }
            attempts++;
        }

        return { left: Math.max(0, left), top: Math.max(0, top) };
    }

    // =========================================================
    // PERSISTENCE
    // =========================================================

    _storageKey() {
        // Installed programs are per-user, so widgets must be too.
        const username = typeof elxaOS !== 'undefined' && elxaOS.registry?.getCurrentUsername();
        return username ? 'elxaOS-widgets-' + username : 'elxaOS-widgets';
    }

    _saveState() {
        try {
            const widgets = [];
            this.activeWidgets.forEach((inst) => {
                widgets.push({
                    instanceId: inst.instanceId,
                    widgetTypeId: inst.widgetTypeId,
                    position: inst.position,
                    size: inst.size,
                    config: inst.config
                });
            });
            localStorage.setItem(this._storageKey(), JSON.stringify({ widgets: widgets }));
        } catch (err) {
            console.error('🧩 Failed to save widget state:', err);
        }
    }

    _loadState() {
        try {
            const key = this._storageKey();
            // Older desktops stored their layout under a single shared key.
            const saved = localStorage.getItem(key) ?? localStorage.getItem('elxaOS-widgets');
            this._savedState = saved ? JSON.parse(saved) : { widgets: [] };
        } catch (err) {
            console.error('🧩 Failed to load widget state:', err);
            this._savedState = { widgets: [] };
        }
    }

    _restoreWidgets() {
        if (!this._savedState.widgets || !this._savedState.widgets.length) return;

        // Only restore widgets we haven't already restored
        const pending = this._savedState.widgets.filter(
            saved => !this.activeWidgets.has(saved.instanceId)
        );
        if (!pending.length) return;

        let restored = 0;
        pending.forEach(saved => {
            if (!this._isWidgetAvailable(saved.widgetTypeId)) return;

            const instance = {
                instanceId: saved.instanceId,
                widgetTypeId: saved.widgetTypeId,
                position: saved.position,
                size: saved.size,
                config: saved.config || {}
            };

            this.activeWidgets.set(instance.instanceId, instance);
            this._renderWidget(instance);
            restored++;
        });

        console.log('🧩 Restored', restored, 'widgets (' + this.activeWidgets.size + ' active)');
    }

    // The installer loads its program list asynchronously on registry.userLoaded,
    // so _isWidgetAvailable() can still report false right after that event fires.
    // Retry until the installer reports ready (or we run out of patience).
    _restoreWidgetsWithRetry(attempt = 0) {
        const saved = this._savedState.widgets;
        if (!Array.isArray(saved) || !saved.length) return;
        const installerReady = typeof elxaOS !== 'undefined' &&
            elxaOS.installerService &&
            elxaOS.installerService.installedPrograms &&
            elxaOS.installerService.installedPrograms.size > 0;

        if (installerReady || attempt === 0) {
            this._restoreWidgets();
        }
        if (installerReady || saved.every(w => this.activeWidgets.has(w.instanceId))) return;

        // Give it ~6s of grace; saved widgets stay in localStorage regardless,
        // so a later registry.userLoaded will still pick them up.
        if (attempt < 20) {
            setTimeout(() => this._restoreWidgetsWithRetry(attempt + 1), 300);
        }
    }

    // =========================================================
    // WIDGETS PICKER WINDOW
    // =========================================================

    showWidgetPicker() {
        const windowId = 'widget-picker-' + Date.now();
        const available = this.getAvailableWidgets();

        let cardsHtml = '';

        if (available.length === 0) {
            cardsHtml = '<div class="widget-picker-empty">' +
                '<span class="mdi mdi-puzzle-outline"></span>' +
                '<p>No widgets available yet!</p>' +
                '<p class="widget-picker-empty-hint">Install apps from the ElxaStore to unlock widgets.</p>' +
            '</div>';
        } else {
            available.forEach(wt => {
                // Check how many of this type are already on the desktop
                let activeCount = 0;
                this.activeWidgets.forEach(inst => {
                    if (inst.widgetTypeId === wt.id) activeCount++;
                });

                const sizesHtml = (wt.sizes || ['medium']).map(s => {
                    const label = s.charAt(0).toUpperCase() + s.slice(1);
                    return '<button class="widget-picker-size-btn" data-widget-id="' + wt.id + '" data-size="' + s + '">' + label + '</button>';
                }).join('');

                const activeLabel = activeCount > 0
                    ? '<span class="widget-picker-active-badge">On desktop</span>'
                    : '';

                cardsHtml +=
                    '<div class="widget-picker-card">' +
                        '<div class="widget-picker-card-icon"><span class="mdi ' + (wt.icon || 'mdi-puzzle') + ' elxa-icon-ui"></span></div>' +
                        '<div class="widget-picker-card-info">' +
                            '<div class="widget-picker-card-name">' + wt.name + ' ' + activeLabel + '</div>' +
                            '<div class="widget-picker-card-desc">' + (wt.description || '') + '</div>' +
                            '<div class="widget-picker-card-sizes">' + sizesHtml + '</div>' +
                        '</div>' +
                    '</div>';
            });
        }

        const content =
            '<div class="widget-picker">' +
                '<div class="widget-picker-header">' +
                    '<span class="mdi mdi-widgets elxa-icon-ui"></span> Choose a widget to add to your desktop' +
                '</div>' +
                '<div class="widget-picker-list">' + cardsHtml + '</div>' +
            '</div>';

        const winEl = elxaOS.windowManager.createWindow(
            windowId,
            '<span class="mdi mdi-widgets elxa-icon-ui"></span> Widgets',
            content,
            { width: '420px', height: '340px', x: '200px', y: '120px' }
        );

        // Wire up add buttons
        if (winEl) {
            winEl.addEventListener('click', (e) => {
                const btn = e.target.closest('.widget-picker-size-btn');
                if (btn) {
                    const widgetId = btn.dataset.widgetId;
                    const size = btn.dataset.size;

                    let existed = false;
                    this.activeWidgets.forEach(inst => {
                        if (inst.widgetTypeId === widgetId) existed = true;
                    });

                    const result = this.addWidget(widgetId, { size: size });

                    // Close picker
                    elxaOS.windowManager.closeWindow(windowId);

                    if (result && !existed) {
                        ElxaUI.showMessage('Widget added to desktop!', 'success');
                    }
                }
            });
        }
    }

    // =========================================================
    // BUILT-IN WIDGET TYPES
    // =========================================================

    _registerBuiltinWidgets() {
        this._registerCalendarWidget();
        this._registerSnakeTunesWidget();
        this.registerWidgetType(new ElxaBooksWidget(this.eventBus));
        this.registerWidgetType(new ElxaMailWidget(this.eventBus));
        let radioWidget;
        this.registerWidgetType({
            id: 'after-hours', appId: 'after-hours', name: 'Snakesia After Hours', icon: 'mdi-radio',
            description: 'Play the radio and tune stations from your desktop.',
            sizes: ['small', 'medium'], defaultSize: 'medium',
            prepare: async () => {
                await Promise.all([elxaOS.loadAfterHours(), SimpleGame.loadResource('js/services/after-hours-widget.js')]);
                radioWidget ??= new AfterHoursWidget();
            },
            render: () => radioWidget.render(),
            subscribe: instance => radioWidget.subscribe(instance)
        });
    }

    _registerCalendarWidget() {
        const self = this;

        this.registerWidgetType({
            id: 'calendar',
            name: 'Calendar',
            icon: 'mdi-calendar-month',
            description: 'View your schedule at a glance.',
            appId: 'elxacalendar',
            sizes: ['small', 'medium', 'large'],
            defaultSize: 'medium',
            defaultConfig: { style: 'auto' },
            refreshInterval: 60000, // Refresh every minute

            contextMenuItems: [
                {
                    id: 'style-auto',
                    label: 'Default for Size',
                    isActive: (cfg) => (cfg.style || 'auto') === 'auto'
                },
                {
                    id: 'style-agenda',
                    label: 'Agenda View',
                    isActive: (cfg) => cfg.style === 'agenda'
                },
                {
                    id: 'style-month',
                    label: 'Month View',
                    isActive: (cfg) => cfg.style === 'month'
                },
                {
                    id: 'style-mini',
                    label: 'Mini Calendar',
                    isActive: (cfg) => cfg.style === 'mini'
                }
            ],

            onContextAction: (actionId, instance) => {
                if (actionId.startsWith('style-')) {
                    instance.config.style = actionId.replace('style-', '');
                }
            },

            render: (config, size, instanceId) => {
                const style = config.style || 'agenda';
                return self._renderCalendarWidget(style, size);
            },

            onMount: (config, size, instanceId) => {
                self._mountCalendarWidget(config, size, instanceId);
            },

            onRefresh: (config, size, instanceId) => {
                self.refreshWidget(instanceId);
            }
        });
    }

    // =========================================================
    // CALENDAR WIDGET RENDERING
    // =========================================================

    _getCalendarEvents() {
        // Pull events from ElxaCalendar's registry data (synchronous via _stateCache)
        try {
            if (typeof elxaOS !== 'undefined' && elxaOS.registry && elxaOS.registry._stateCache) {
                const calData = elxaOS.registry._stateCache.elxaCalendar;
                if (calData && calData.events) return calData.events;
            }
        } catch (err) {
            console.error('🧩 Calendar widget: Failed to load events:', err);
        }
        return [];
    }

    _getTodayStr() {
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    _formatTime(timeStr) {
        if (!timeStr) return '';
        const parts = timeStr.split(':');
        let h = parseInt(parts[0]);
        const m = parts[1] || '00';
        const ampm = h >= 12 ? 'PM' : 'AM';
        if (h > 12) h -= 12;
        if (h === 0) h = 12;
        return h + ':' + m + ' ' + ampm;
    }

    _getEventsForDate(events, dateStr) {
        return events.filter(ev => {
            if (ev.date === dateStr) return true;
            // Handle recurring events
            if (ev.recurrence && ev.recurrence !== 'none') {
                const evDate = new Date(ev.date + 'T00:00:00');
                const targetDate = new Date(dateStr + 'T00:00:00');
                if (evDate > targetDate) return false;

                if (ev.recurrence === 'weekly') {
                    return evDate.getDay() === targetDate.getDay();
                } else if (ev.recurrence === 'monthly') {
                    return evDate.getDate() === targetDate.getDate();
                } else if (ev.recurrence === 'annual') {
                    return evDate.getMonth() === targetDate.getMonth() && evDate.getDate() === targetDate.getDate();
                }
            }
            return false;
        });
    }

    _getCategoryColor(cat) {
        const colors = {
            school: '#4285f4', fun: '#0d9e6f', family: '#9334e6',
            sports: '#f57c00', friends: '#e91e63', other: '#78909c'
        };
        return colors[cat] || '#78909c';
    }

    _renderCalendarWidget(style, size) {
        // Each size is a genuinely different widget, not a scaled copy.
        // 'style' overrides the size default when the user picks one explicitly.
        if (style === 'mini') return this._renderCalendarMini();
        if (style === 'month') return this._renderCalendarMonth();
        if (style === 'agenda') return this._renderCalendarAgenda(size);

        // style === 'auto' (default): pick the layout that suits the size
        if (size === 'small') return this._renderCalendarSmall();
        if (size === 'large') return this._renderCalendarLarge();
        return this._renderCalendarAgenda(size);
    }

    // --- SMALL: glanceable date tile + next single event ---
    _renderCalendarSmall() {
        const now = new Date();
        const todayStr = this._getTodayStr();
        const events = this._getCalendarEvents();
        const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
        const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
            'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

        // Find the very next event remaining this month
        const upcoming = this._collectUpcoming(events, 1);
        const next = upcoming.length ? upcoming[0].ev : null;
        const nextLabel = upcoming.length ? upcoming[0].dayLabel : '';

        const todayCount = this._getEventsForDate(events, todayStr).length;

        let nextHtml;
        if (next) {
            const color = this._getCategoryColor(next.category);
            const timeStr = next.allDay ? 'All day' : this._formatTime(next.startTime);
            nextHtml =
                '<div class="cal-small-next">' +
                    '<div class="cal-small-next-dot" style="background:' + color + '"></div>' +
                    '<div class="cal-small-next-info">' +
                        '<div class="cal-small-next-title">' + next.title + '</div>' +
                        '<div class="cal-small-next-meta">' + nextLabel + (timeStr ? ' · ' + timeStr : '') + '</div>' +
                    '</div>' +
                '</div>';
        } else {
            nextHtml = '<div class="cal-small-clear">Nothing coming up</div>';
        }

        return '<div class="cal-widget cal-widget-small">' +
            '<div class="cal-small-tile">' +
                '<div class="cal-small-month">' + monthNames[now.getMonth()] + '</div>' +
                '<div class="cal-small-daynum">' + now.getDate() + '</div>' +
                '<div class="cal-small-dayname">' + dayNames[now.getDay()] + '</div>' +
            '</div>' +
            '<div class="cal-small-count">' +
                (todayCount === 0 ? 'No events today' :
                 todayCount === 1 ? '1 event today' : todayCount + ' events today') +
            '</div>' +
            nextHtml +
        '</div>';
    }

    // --- LARGE: full month grid + today's schedule together ---
    _renderCalendarLarge() {
        const events = this._getCalendarEvents();
        const monthHtml = this._renderCalendarMonth();
        const items = this._collectUpcoming(events, 4);

        return '<div class="cal-widget cal-widget-large-combo">' +
            monthHtml +
            '<div class="cal-large-divider"></div>' +
            '<div class="cal-large-upnext-label">Up Next</div>' +
            '<div class="cal-widget-events">' + this._renderEventRows(items) + '</div>' +
        '</div>';
    }

    // Collect up to `maxEvents` events from today through the next 30 days —
    // a rolling "about a month" window. Rolling rather than calendar-month
    // scoped so the list doesn't dry up as the month runs out.
    _collectUpcoming(events, maxEvents) {
        const now = new Date();
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const out = [];

        const HORIZON_DAYS = 30;

        for (let i = 0; i <= HORIZON_DAYS && out.length < maxEvents; i++) {
            const d = new Date(now);
            d.setDate(d.getDate() + i);
            const dStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
            const dayEvents = this._getEventsForDate(events, dStr);
            if (!dayEvents.length) continue;

            let dayLabel;
            if (i === 0) dayLabel = 'Today';
            else if (i === 1) dayLabel = 'Tomorrow';
            else if (i < 7) dayLabel = dayNames[d.getDay()];
            else dayLabel = monthNamesShort[d.getMonth()] + ' ' + d.getDate();

            dayEvents.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
            dayEvents.forEach(ev => {
                if (out.length >= maxEvents) return;
                out.push({ ev: ev, dayLabel: dayLabel });
            });
        }

        return out;
    }

    _renderEventRows(items) {
        if (!items.length) {
            return '<div class="cal-widget-empty">No upcoming events</div>';
        }
        return items.map(item => {
            const ev = item.ev;
            const color = this._getCategoryColor(ev.category);
            const timeStr = ev.allDay ? 'All day' : this._formatTime(ev.startTime);
            return '<div class="cal-widget-event">' +
                '<div class="cal-widget-event-dot" style="background:' + color + '"></div>' +
                '<div class="cal-widget-event-info">' +
                    '<div class="cal-widget-event-title">' + ev.title + '</div>' +
                    '<div class="cal-widget-event-meta">' + item.dayLabel + (timeStr ? ' · ' + timeStr : '') + '</div>' +
                '</div>' +
            '</div>';
        }).join('');
    }

    // --- AGENDA VIEW ---
    _renderCalendarAgenda(size) {
        const now = new Date();
        const events = this._getCalendarEvents();
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'];

        // Show the next few events remaining this month
        const maxEvents = size === 'small' ? 3 : size === 'large' ? 8 : 5;
        const items = this._collectUpcoming(events, maxEvents);

        return '<div class="cal-widget cal-widget-agenda">' +
            '<div class="cal-widget-today">' +
                '<div class="cal-widget-today-day">' + dayNames[now.getDay()] + '</div>' +
                '<div class="cal-widget-today-date">' + monthNames[now.getMonth()] + ' ' + now.getDate() + '</div>' +
            '</div>' +
            '<div class="cal-widget-events">' + this._renderEventRows(items) + '</div>' +
        '</div>';
    }

    // --- MINI VIEW ---
    _renderCalendarMini() {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const events = this._getCalendarEvents();
        const todayStr = this._getTodayStr();
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        let gridHtml = '<div class="cal-mini-header">' + monthNames[month] + ' ' + year + '</div>';
        gridHtml += '<div class="cal-mini-days">Su Mo Tu We Th Fr Sa</div>';
        gridHtml += '<div class="cal-mini-grid">';

        // Empty cells before first day
        for (let i = 0; i < firstDay; i++) {
            gridHtml += '<span class="cal-mini-cell cal-mini-empty"></span>';
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const dStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
            const dayEvents = this._getEventsForDate(events, dStr);
            const isToday = dStr === todayStr;
            const hasEvents = dayEvents.length > 0;

            let cls = 'cal-mini-cell';
            if (isToday) cls += ' cal-mini-today';
            if (hasEvents) cls += ' cal-mini-has-events';

            gridHtml += '<span class="' + cls + '">' + d + '</span>';
        }

        gridHtml += '</div>';

        return '<div class="cal-widget cal-widget-mini">' + gridHtml + '</div>';
    }

    // --- MONTH VIEW ---
    _renderCalendarMonth() {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const events = this._getCalendarEvents();
        const todayStr = this._getTodayStr();
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'];

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        let html = '<div class="cal-month-title">' + monthNames[month] + ' ' + year + '</div>';
        html += '<div class="cal-month-header"><span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span></div>';
        html += '<div class="cal-month-grid">';

        for (let i = 0; i < firstDay; i++) {
            html += '<div class="cal-month-cell cal-month-empty"></div>';
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const dStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
            const dayEvents = this._getEventsForDate(events, dStr);
            const isToday = dStr === todayStr;

            let cls = 'cal-month-cell';
            if (isToday) cls += ' cal-month-today';

            let dotsHtml = '';
            if (dayEvents.length > 0) {
                const dots = dayEvents.slice(0, 3).map(ev => {
                    const color = this._getCategoryColor(ev.category);
                    return '<span class="cal-month-dot" style="background:' + color + '"></span>';
                }).join('');
                dotsHtml = '<div class="cal-month-dots">' + dots + '</div>';
            }

            html += '<div class="' + cls + '">' +
                '<span class="cal-month-day-num">' + d + '</span>' +
                dotsHtml +
            '</div>';
        }

        html += '</div>';

        // Show the next event beneath the grid so this view isn't purely
        // "which days are busy" — dots alone don't tell you what's coming.
        const upcoming = this._collectUpcoming(events, 1);
        let nextHtml = '';
        if (upcoming.length) {
            const ev = upcoming[0].ev;
            const color = this._getCategoryColor(ev.category);
            const timeStr = ev.allDay ? 'All day' : this._formatTime(ev.startTime);
            nextHtml =
                '<div class="cal-month-next">' +
                    '<div class="cal-month-next-dot" style="background:' + color + '"></div>' +
                    '<div class="cal-month-next-info">' +
                        '<div class="cal-month-next-title">' + ev.title + '</div>' +
                        '<div class="cal-month-next-meta">' + upcoming[0].dayLabel + (timeStr ? ' · ' + timeStr : '') + '</div>' +
                    '</div>' +
                '</div>';
        }

        return '<div class="cal-widget cal-widget-month">' + html + nextHtml + '</div>';
    }

    _mountCalendarWidget(config, size, instanceId) {
        // Hook: open ElxaCalendar when double-clicking the widget body
        const el = document.getElementById(instanceId);
        if (!el) return;

        const body = el.querySelector('.desktop-widget-body');
        if (!body) return;

        // onMount fires on EVERY refreshWidget() — and refreshWidget only
        // swaps innerHTML, so `body` itself survives with all its listeners.
        // Without this guard the dblclick handler stacks once per refresh
        // (every 60s), and one double-click opens N calendars.
        if (body.dataset.calBound === '1') return;
        body.dataset.calBound = '1';

        body.addEventListener('dblclick', () => elxaOS.openStoreApp('elxacalendar'));
        body.style.cursor = 'pointer';
        body.title = 'Double-click to open ElxaCalendar';
    }

    // =========================================================
    // SNAKETUNES WIDGET
    // Reads playback state from the music service (sync getters)
    // and subscribes to music.* events. No refreshInterval —
    // music.progress already fires every 500ms.
    // =========================================================

    _registerSnakeTunesWidget() {
        const self = this;

        this.registerWidgetType({
            id: 'snaketunes',
            name: 'SnakeTunes',
            icon: 'mdi-music',
            description: 'Control your music from the desktop.',
            appId: 'snaketunes',
            prepare: () => elxaOS.loadSnakeTunesPlayback(),
            sizes: ['small', 'medium', 'large'],
            defaultSize: 'medium',
            defaultConfig: {},

            render: (config, size, instanceId) => {
                return self._renderMusicWidget(size, instanceId);
            },

            onMount: (config, size, instanceId) => {
                self._mountMusicWidget(config, size, instanceId);
            }
        });
    }

    _getMusicService() {
        if (typeof elxaOS !== 'undefined' && elxaOS.musicService) return elxaOS.musicService;
        return null;
    }

    // Resolve the album record for a track the service is playing.
    // The service is deliberately dumb — it knows nothing about the
    // catalog — so art/colors have to be looked up here.
    _getMusicAlbum(albumId) {
        try {
            if (typeof SNAKETUNES_CATALOG !== 'undefined') {
                return SNAKETUNES_CATALOG.find(a => a.id === albumId) || null;
            }
        } catch (err) { /* catalog not loaded */ }
        return null;
    }

    _musicArtHtml(album, cssClass, size) {
        if (!album) {
            return '<div class="' + cssClass + ' music-widget-art-empty">' +
                '<span class="mdi mdi-music-note"></span>' +
            '</div>';
        }
        return '<div class="' + cssClass + '" style="background:' + album.heroColor + ';position:relative;overflow:hidden">' +
            '<span class="mdi ' + album.icon + '"></span>' +
            snakeTunesCoverImage(album, size) +
        '</div>';
    }

    _escMusic(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    _renderMusicWidget(size, instanceId) {
        const music = this._getMusicService();
        if (!music) {
            return '<div class="music-widget music-widget-idle">' +
                '<div class="music-widget-idle-msg">Music unavailable</div>' +
            '</div>';
        }

        // render() can't be async — every read here is a sync getter.
        const snap = music.getSnapshot();

        if (!snap.track) return this._renderMusicIdle(size);
        if (size === 'small') return this._renderMusicSmall(snap, instanceId);
        if (size === 'large') return this._renderMusicLarge(snap, instanceId);
        return this._renderMusicMedium(snap, instanceId);
    }

    _renderMusicIdle(size) {
        return '<div class="music-widget music-widget-idle">' +
            '<span class="mdi mdi-music-note-off music-widget-idle-icon"></span>' +
            '<div class="music-widget-idle-msg">Nothing playing</div>' +
            '<div class="music-widget-idle-hint">Double-click to open SnakeTunes</div>' +
        '</div>';
    }

    _musicTransportHtml(snap, instanceId) {
        const playIcon = snap.isPlaying ? 'mdi-pause' : 'mdi-play';
        // Use hasNext/hasPrev, not queueLength — with repeat on, the last
        // track still has a "next" (it wraps to the start).
        const noNext = snap.hasNext ? '' : ' disabled';
        const noPrev = snap.hasPrev ? '' : ' disabled';
        return '<div class="music-widget-transport">' +
            '<button class="music-widget-btn" data-music-action="prev" title="Previous"' + noPrev + '>' +
                '<span class="mdi mdi-skip-previous"></span>' +
            '</button>' +
            '<button class="music-widget-btn music-widget-btn-play" data-music-action="toggle" title="Play / pause">' +
                '<span class="mdi ' + playIcon + '"></span>' +
            '</button>' +
            '<button class="music-widget-btn" data-music-action="next" title="Next track"' + noNext + '>' +
                '<span class="mdi mdi-skip-next"></span>' +
            '</button>' +
        '</div>';
    }

    _musicProgressHtml(snap, instanceId) {
        const music = this._getMusicService();
        const pct = snap.duration > 0 ? (snap.currentTime / snap.duration) * 100 : 0;
        return '<div class="music-widget-progress" id="' + instanceId + '-prog">' +
            '<div class="music-widget-bar" data-music-action="seek">' +
                '<div class="music-widget-bar-fill" style="width:' + pct + '%"></div>' +
            '</div>' +
            '<div class="music-widget-times">' +
                '<span>' + music.formatTime(snap.currentTime) + '</span>' +
                '<span>' + music.formatTime(snap.duration) + '</span>' +
            '</div>' +
        '</div>';
    }

    // --- SMALL: minimalist. No art, no wasted space. ---
    // Just what's playing and one control. Album art at 36px is an
    // unreadable smudge anyway — the title is the information.
    _renderMusicSmall(snap, instanceId) {
        const album = this._getMusicAlbum(snap.track.albumId);
        const playIcon = snap.isPlaying ? 'mdi-pause' : 'mdi-play';
        const pct = snap.duration > 0 ? (snap.currentTime / snap.duration) * 100 : 0;

        return '<div class="music-widget music-widget-small" id="' + instanceId + '-mw">' +
            '<div class="music-widget-small-top">' +
                '<div class="music-widget-small-info">' +
                    '<div class="music-widget-title">' + this._escMusic(snap.track.title) + '</div>' +
                    '<div class="music-widget-artist">' + this._escMusic(album ? album.artist : '') + '</div>' +
                '</div>' +
                '<button class="music-widget-btn music-widget-btn-play" data-music-action="toggle" title="Play / pause">' +
                    '<span class="mdi ' + playIcon + '"></span>' +
                '</button>' +
            '</div>' +
            // A hairline progress bar doubles as the "still playing" cue
            // without costing real estate.
            '<div class="music-widget-progress music-widget-progress-thin" id="' + instanceId + '-prog">' +
                '<div class="music-widget-bar" data-music-action="seek">' +
                    '<div class="music-widget-bar-fill" style="width:' + pct + '%"></div>' +
                '</div>' +
            '</div>' +
        '</div>';
    }

    // Derive what we're playing FROM the flat playlist, rather than making
    // the service track it. If every track shares one albumId it's an album
    // /soundtrack; mixed albums mean a custom playlist; length 1 is a single.
    // Returns { kind: 'album'|'playlist'|'single', label }.
    _musicContext(snap) {
        const music = this._getMusicService();
        if (!music) return { kind: 'single', label: '' };

        const list = music.getPlaylist();
        if (list.length <= 1) return { kind: 'single', label: '' };

        const firstId = list[0].albumId;
        const allSame = list.every(t => t.albumId === firstId);

        if (allSame) {
            const album = this._getMusicAlbum(firstId);
            return { kind: 'album', label: album ? album.title : 'Album' };
        }
        return { kind: 'playlist', label: 'Up Next' };
    }

    // Tracks after the cursor, capped. Wraps when repeat is on, so the
    // list keeps showing what's actually coming rather than going blank
    // on the last song.
    _musicUpNext(snap, max) {
        const music = this._getMusicService();
        if (!music) return [];

        const list = music.getPlaylist();
        if (list.length <= 1) return [];

        const out = [];
        for (let i = 1; i <= list.length - 1 && out.length < max; i++) {
            let idx = snap.index + i;
            if (idx >= list.length) {
                if (!snap.repeat) break;
                idx -= list.length; // wrap
            }
            out.push({ track: list[idx], position: idx });
        }
        return out;
    }

    // --- MEDIUM: now playing + what's coming next ---
    // The bottom half was dead space; an up-next list is the thing you
    // actually want from a music widget you're not looking at closely.
    _renderMusicMedium(snap, instanceId) {
        const album = this._getMusicAlbum(snap.track.albumId);
        const ctx = this._musicContext(snap);
        const upNext = this._musicUpNext(snap, 3);

        let listHtml = '';
        if (upNext.length) {
            const rows = upNext.map(item => {
                const tAlbum = this._getMusicAlbum(item.track.albumId);
                // In a mixed playlist the album is the useful second line;
                // within one album it's redundant, so show the track number.
                const sub = ctx.kind === 'playlist'
                    ? (tAlbum ? tAlbum.title : '')
                    : '';
                return '<div class="music-widget-next-row" data-music-action="jump" ' +
                        'data-music-index="' + item.position + '" title="Play this next">' +
                    '<span class="mdi mdi-music-note music-widget-next-icon"></span>' +
                    '<div class="music-widget-next-info">' +
                        '<div class="music-widget-next-title">' + this._escMusic(item.track.title) + '</div>' +
                        (sub ? '<div class="music-widget-next-sub">' + this._escMusic(sub) + '</div>' : '') +
                    '</div>' +
                '</div>';
            }).join('');

            listHtml =
                '<div class="music-widget-next">' +
                    '<div class="music-widget-next-label">' + this._escMusic(ctx.label) + '</div>' +
                    rows +
                '</div>';
        }

        // Singles get a centred layout instead of a list — nothing to show,
        // so don't leave a hole where the list would be.
        const rootCls = upNext.length
            ? 'music-widget music-widget-medium'
            : 'music-widget music-widget-medium music-widget-medium-solo';

        return '<div class="' + rootCls + '" id="' + instanceId + '-mw">' +
            '<div class="music-widget-row">' +
                this._musicArtHtml(album, 'music-widget-art-medium', 96) +
                '<div class="music-widget-info">' +
                    '<div class="music-widget-title">' + this._escMusic(snap.track.title) + '</div>' +
                    '<div class="music-widget-artist">' + this._escMusic(album ? album.artist : '') + '</div>' +
                '</div>' +
            '</div>' +
            this._musicProgressHtml(snap, instanceId) +
            this._musicTransportHtml(snap, instanceId) +
            listHtml +
        '</div>';
    }

    // --- LARGE: big art + title + progress + transport + volume ---
    _renderMusicLarge(snap, instanceId) {
        const album = this._getMusicAlbum(snap.track.albumId);
        const volIcon = snap.volume === 0 ? 'mdi-volume-off'
            : snap.volume < 0.5 ? 'mdi-volume-medium' : 'mdi-volume-high';

        const queueLabel = snap.playlistLength > 1
            ? (snap.index + 1) + ' of ' + snap.playlistLength
            : '';

        return '<div class="music-widget music-widget-large" id="' + instanceId + '-mw">' +
            this._musicArtHtml(album, 'music-widget-art-large', 384) +
            '<div class="music-widget-info music-widget-info-center">' +
                '<div class="music-widget-title">' + this._escMusic(snap.track.title) + '</div>' +
                '<div class="music-widget-artist">' + this._escMusic(album ? album.artist : '') + '</div>' +
                '<div class="music-widget-queue">' + queueLabel + '</div>' +
            '</div>' +
            this._musicProgressHtml(snap, instanceId) +
            this._musicTransportHtml(snap, instanceId) +
            '<div class="music-widget-volume">' +
                '<button class="music-widget-btn music-widget-btn-sm" data-music-action="mute" title="Mute">' +
                    '<span class="mdi ' + volIcon + '"></span>' +
                '</button>' +
                '<div class="music-widget-vol-bar" data-music-action="volume">' +
                    '<div class="music-widget-vol-fill" style="width:' + (snap.volume * 100) + '%"></div>' +
                '</div>' +
            '</div>' +
        '</div>';
    }

    // =========================================================
    // MUSIC WIDGET MOUNT — events, not polling
    // =========================================================

    _mountMusicWidget(config, size, instanceId) {
        const el = document.getElementById(instanceId);
        if (!el) return;

        const body = el.querySelector('.desktop-widget-body');
        if (!body) return;

        const music = this._getMusicService();
        if (!music) return;

        // Event subscriptions are keyed by instanceId and re-bound safely,
        // but DOM listeners are not — onMount fires on every refreshWidget()
        // and refreshWidget only swaps innerHTML, so `body` survives.
        // Rebinding here would stack a handler per track change.
        // (Same bug the calendar widget had — see _mountCalendarWidget.)
        this._bindMusicWidgetEvents(instanceId);

        if (body.dataset.musicBound === '1') return;
        body.dataset.musicBound = '1';

        // Clicks: transport, seek, volume
        body.addEventListener('click', (e) => {
            const target = e.target.closest('[data-music-action]');
            if (!target) return;
            e.stopPropagation();

            const action = target.dataset.musicAction;

            if (action === 'toggle') {
                music.togglePlay();
            } else if (action === 'next') {
                music.nextTrack();
            } else if (action === 'prev') {
                music.prevTrack();
            } else if (action === 'mute') {
                music.toggleMute();
            } else if (action === 'jump') {
                const i = parseInt(target.dataset.musicIndex, 10);
                if (!isNaN(i)) music.playAt(i);
            } else if (action === 'seek') {
                const rect = target.getBoundingClientRect();
                music.seekToPercent((e.clientX - rect.left) / rect.width);
            } else if (action === 'volume') {
                const rect = target.getBoundingClientRect();
                music.setVolume((e.clientX - rect.left) / rect.width);
            }
        });

        // Double-click opens the full app
        body.addEventListener('dblclick', (e) => {
            if (e.target.closest('[data-music-action]')) return;
            elxaOS.openStoreApp('snaketunes');
        });
        body.title = 'Double-click to open SnakeTunes';
    }

    // Subscribe to the service's event contract. Progress updates patch
    // the bar in place — a full refreshWidget() on a 500ms event would
    // rebuild the DOM twice a second and kill every click target.
    _bindMusicWidgetEvents(instanceId) {
        if (!this._musicWidgetHandlers) this._musicWidgetHandlers = new Map();

        // Tear down any previous binding for this instance (re-mount on resize)
        this._unbindMusicWidgetEvents(instanceId);

        const alive = () => !!document.getElementById(instanceId);

        const onStructural = () => {
            if (!alive()) { this._unbindMusicWidgetEvents(instanceId); return; }
            this.refreshWidget(instanceId);
        };

        const onProgress = (data) => {
            if (!alive()) { this._unbindMusicWidgetEvents(instanceId); return; }
            this._patchMusicProgress(instanceId, data);
        };

        const handlers = {
            'music.trackChanged': onStructural,
            'music.playStateChanged': onStructural,
            'music.volumeChanged': onStructural,
            'music.stopped': onStructural,
            'music.progress': onProgress
        };

        Object.keys(handlers).forEach(evt => this.eventBus.on(evt, handlers[evt]));
        this._musicWidgetHandlers.set(instanceId, handlers);
    }

    _unbindMusicWidgetEvents(instanceId) {
        if (!this._musicWidgetHandlers) return;
        const handlers = this._musicWidgetHandlers.get(instanceId);
        if (!handlers) return;
        Object.keys(handlers).forEach(evt => this.eventBus.off(evt, handlers[evt]));
        this._musicWidgetHandlers.delete(instanceId);
    }

    // Surgical progress update — same lesson as _refreshPlaybackUI in the app.
    _patchMusicProgress(instanceId, data) {
        const prog = document.getElementById(instanceId + '-prog');
        if (!prog) return; // small size has no progress bar

        const music = this._getMusicService();
        if (!music) return;

        const duration = data.duration || 0;
        const pct = duration > 0 ? (data.currentTime / duration) * 100 : 0;

        const fill = prog.querySelector('.music-widget-bar-fill');
        if (fill) fill.style.width = pct + '%';

        const times = prog.querySelectorAll('.music-widget-times span');
        if (times.length === 2) {
            times[0].textContent = music.formatTime(data.currentTime);
            times[1].textContent = music.formatTime(duration);
        }
    }

    // Does the desktop currently have a SnakeTunes widget?
    // snaketunes.js _onClose() uses this to decide whether playback
    // survives the window closing.
    hasWidgetOfType(widgetTypeId) {
        let found = false;
        this.activeWidgets.forEach(inst => {
            if (inst.widgetTypeId === widgetTypeId) found = true;
        });
        return found;
    }
}
