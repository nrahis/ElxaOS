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
        this._loadState();
        this._createContainer();
        this._setupEventListeners();

        // Restore active widgets from saved state
        this._restoreWidgets();

        console.log('🧩 Widget Service initialized');
    }

    _createContainer() {
        let container = document.getElementById('desktop-widgets');
        if (!container) {
            container = document.createElement('div');
            container.id = 'desktop-widgets';
            const desktop = document.getElementById('desktop');
            if (desktop) {
                // Insert after wallpaper but before icons
                const icons = document.getElementById('desktopIcons');
                if (icons) {
                    desktop.insertBefore(container, icons);
                } else {
                    desktop.appendChild(container);
                }
            }
        }
        this._container = container;
    }

    _setupEventListeners() {
        // When a program is uninstalled, remove any widgets that depend on it
        this.eventBus.on('program.uninstall', (data) => {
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
            if (wt && wt.appId && programId.includes(wt.appId)) {
                toRemove.push(id);
            }
        });
        toRemove.forEach(id => this.removeWidget(id));
    }

    _validateActiveWidgets() {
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

    _renderWidget(instance) {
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
            e.preventDefault();
            this._startDrag(e, instance, el);
        });

        this._container.appendChild(el);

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
        if (!body) return;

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
        const existingDesktopMenu = document.getElementById('desktopContextMenu');
        if (existingDesktopMenu) existingDesktopMenu.remove();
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
            localStorage.setItem('elxaOS-widgets', JSON.stringify({ widgets: widgets }));
        } catch (err) {
            console.error('🧩 Failed to save widget state:', err);
        }
    }

    _loadState() {
        try {
            const saved = localStorage.getItem('elxaOS-widgets');
            if (saved) {
                this._savedState = JSON.parse(saved);
            }
        } catch (err) {
            console.error('🧩 Failed to load widget state:', err);
            this._savedState = { widgets: [] };
        }
    }

    _restoreWidgets() {
        if (!this._savedState.widgets || !this._savedState.widgets.length) return;

        this._savedState.widgets.forEach(saved => {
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
        });

        console.log('🧩 Restored', this.activeWidgets.size, 'widgets');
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
                    ? '<span class="widget-picker-active-badge">' + activeCount + ' on desktop</span>'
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
                    this.addWidget(widgetId, { size: size });

                    // Close picker
                    elxaOS.windowManager.closeWindow(windowId);

                    ElxaUI.showMessage('Widget added to desktop!', 'success');
                }
            });
        }
    }

    // =========================================================
    // BUILT-IN WIDGET TYPES
    // =========================================================

    _registerBuiltinWidgets() {
        this._registerCalendarWidget();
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
            defaultConfig: { style: 'agenda' },
            refreshInterval: 60000, // Refresh every minute

            contextMenuItems: [
                {
                    id: 'style-agenda',
                    label: 'Agenda View',
                    isActive: (cfg) => (cfg.style || 'agenda') === 'agenda'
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
        if (style === 'mini') return this._renderCalendarMini();
        if (style === 'month') return this._renderCalendarMonth();
        return this._renderCalendarAgenda(size);
    }

    // --- AGENDA VIEW ---
    _renderCalendarAgenda(size) {
        const now = new Date();
        const todayStr = this._getTodayStr();
        const events = this._getCalendarEvents();
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'];

        // Today's events
        const todayEvents = this._getEventsForDate(events, todayStr);

        // Next 7 days events
        const upcomingHtml = [];
        const daysToShow = size === 'small' ? 3 : size === 'large' ? 7 : 5;

        for (let i = 0; i <= daysToShow; i++) {
            const d = new Date(now);
            d.setDate(d.getDate() + i);
            const dStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
            const dayEvents = this._getEventsForDate(events, dStr);

            if (dayEvents.length > 0) {
                const dayLabel = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayNames[d.getDay()];
                dayEvents.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

                dayEvents.forEach(ev => {
                    const color = this._getCategoryColor(ev.category);
                    const timeStr = ev.allDay ? 'All day' : this._formatTime(ev.startTime);
                    upcomingHtml.push(
                        '<div class="cal-widget-event">' +
                            '<div class="cal-widget-event-dot" style="background:' + color + '"></div>' +
                            '<div class="cal-widget-event-info">' +
                                '<div class="cal-widget-event-title">' + ev.title + '</div>' +
                                '<div class="cal-widget-event-meta">' + dayLabel + (timeStr ? ' · ' + timeStr : '') + '</div>' +
                            '</div>' +
                        '</div>'
                    );
                });
            }
        }

        const eventsContent = upcomingHtml.length > 0
            ? upcomingHtml.join('')
            : '<div class="cal-widget-empty">No upcoming events</div>';

        return '<div class="cal-widget cal-widget-agenda">' +
            '<div class="cal-widget-today">' +
                '<div class="cal-widget-today-day">' + dayNames[now.getDay()] + '</div>' +
                '<div class="cal-widget-today-date">' + monthNames[now.getMonth()] + ' ' + now.getDate() + '</div>' +
            '</div>' +
            '<div class="cal-widget-events">' + eventsContent + '</div>' +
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

        return '<div class="cal-widget cal-widget-month">' + html + '</div>';
    }

    _mountCalendarWidget(config, size, instanceId) {
        // Hook: open ElxaCalendar when double-clicking the widget body
        const el = document.getElementById(instanceId);
        if (!el) return;

        const body = el.querySelector('.desktop-widget-body');
        if (body) {
            body.addEventListener('dblclick', () => {
                // Launch ElxaCalendar directly (it's an installed app, not in programRegistry)
                if (typeof ElxaCalendarProgram !== 'undefined' && typeof elxaOS !== 'undefined') {
                    const cal = new ElxaCalendarProgram(
                        elxaOS.windowManager,
                        elxaOS.fileSystem,
                        elxaOS.eventBus
                    );
                    cal.launch();
                }
            });
            body.style.cursor = 'pointer';
            body.title = 'Double-click to open ElxaCalendar';
        }
    }
}
