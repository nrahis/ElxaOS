// =================================
// CORE SYSTEM - Event Bus
// =================================
class EventBus {
    constructor() {
        this.events = {};
    }

    on(event, callback) {
        if (!this.events[event]) {
            this.events[event] = [];
        }
        this.events[event].push(callback);
    }

    off(event, callback) {
        if (this.events[event]) {
            this.events[event] = this.events[event].filter(cb => cb !== callback);
        }
    }

    emit(event, data) {
        if (this.events[event]) {
            this.events[event].forEach(callback => callback(data));
        }
    }
}

// =================================
// CORE SYSTEM - Window Manager (FIXED VERSION)
// =================================
class WindowManager {
    constructor() {
        this.windows = new Map();
        this.activeWindow = null;
        this.nextZIndex = 100;
        this.dragData = null;

        // Store bound references so addEventListener/removeEventListener use the same function
        this._boundHandleDrag = this.handleDrag.bind(this);
        this._boundStopDrag = this.stopDrag.bind(this);
    }

    createWindow(id, title, content, options = {}) {
        const window = document.createElement('div');
        window.className = 'window';
        if (options.storeApp) window.classList.add('store-app-window');
        window.id = `window-${id}`;

        // Parse dimensions and clamp position to keep window within viewport
        const taskbarHeight = 40;
        const vpW = document.documentElement.clientWidth;
        const vpH = document.documentElement.clientHeight - taskbarHeight;
        let w = parseInt(options.width) || 400;
        let h = parseInt(options.height) || 300;

        // Shrink window to fit viewport if too large
        if (w > vpW) w = vpW;
        if (h > vpH) h = vpH;

        const maxX = Math.max(0, vpW - w);
        const maxY = Math.max(0, vpH - h);
        const x = Math.min(parseInt(options.x) || 100, maxX);
        const y = Math.min(parseInt(options.y) || 100, maxY);

        window.style.width = w + 'px';
        window.style.height = h + 'px';
        window.style.left = x + 'px';
        window.style.top = y + 'px';

        window.innerHTML = `
            <div class="window-titlebar" data-window-id="${id}">
                <div class="window-title">${title}</div>
                <div class="window-controls">
                    <div class="window-control" data-action="minimize">−</div>
                    <div class="window-control" data-action="maximize">□</div>
                    <div class="window-control" data-action="close">×</div>
                </div>
            </div>
            <div class="window-content">${content}</div>
        `;

        document.getElementById('desktop').appendChild(window);
        
        // Store window data with original dimensions for restore
        this.windows.set(id, {
            element: window,
            title: title,
            beforeClose: options.beforeClose,
            minimized: false,
            maximized: false,
            // Store original dimensions for restore functionality
            originalDimensions: {
                width: w + 'px',
                height: h + 'px',
                left: x + 'px',
                top: y + 'px'
            }
        });

        this.setupWindowEvents(id, window);
        this.addToTaskbar(id, title);
        this.showWindow(id);
        this.focusWindow(id);

        return window;
    }

    setupWindowEvents(id, window) {
        const titlebar = window.querySelector('.window-titlebar');
        const controls = window.querySelectorAll('.window-control');

        // Window dragging
        titlebar.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('window-control')) return;
            this.startDrag(id, e);
        });

        // Window controls
        controls.forEach(control => {
            control.addEventListener('click', (e) => {
                const action = e.target.dataset.action;
                switch (action) {
                    case 'close':
                        this.closeWindow(id);
                        break;
                    case 'minimize':
                        this.minimizeWindow(id);
                        break;
                    case 'maximize':
                        this.toggleMaximize(id); // Changed to toggle
                        break;
                }
            });
        });

        // Focus on click
        window.addEventListener('mousedown', () => {
            this.focusWindow(id);
        });
    }

    startDrag(windowId, e) {
        const windowData = this.windows.get(windowId);
        if (!windowData || windowData.maximized || e.button !== 0) return;
        this.stopDrag();
        const element = windowData.element;
        this.dragData = {
            windowId,
            element,
            startX: e.clientX,
            startY: e.clientY,
            startLeft: element.offsetLeft,
            startTop: element.offsetTop,
            dx: 0,
            dy: 0
        };

        document.addEventListener('mousemove', this._boundHandleDrag);
        document.addEventListener('mouseup', this._boundStopDrag);
        window.addEventListener('blur', this._boundStopDrag);
    }

    handleDrag(e) {
        const drag = this.dragData;
        if (!drag) return;
        drag.dx = e.clientX - drag.startX;
        drag.dy = Math.max(-drag.startTop, e.clientY - drag.startY);
        drag.element.style.translate = `${drag.dx}px ${drag.dy}px`;
    }

    stopDrag(e) {
        const drag = this.dragData;
        if (!drag) return;
        if (e?.type === 'mouseup') {
            drag.dx = e.clientX - drag.startX;
            drag.dy = Math.max(-drag.startTop, e.clientY - drag.startY);
        }
        if (drag.dx || drag.dy) {
            drag.element.style.left = (drag.startLeft + drag.dx) + 'px';
            drag.element.style.top = (drag.startTop + drag.dy) + 'px';
        }
        drag.element.style.translate = '';
        this.dragData = null;
        document.removeEventListener('mousemove', this._boundHandleDrag);
        document.removeEventListener('mouseup', this._boundStopDrag);
        window.removeEventListener('blur', this._boundStopDrag);
    }

    showWindow(id) {
        const windowData = this.windows.get(id);
        if (windowData) {
            windowData.element.style.display = 'flex';
            windowData.minimized = false;
            this.updateTaskbarButton(id);
        }
    }

    hideWindow(id) {
        if (this.dragData?.windowId === id) this.stopDrag();
        const windowData = this.windows.get(id);
        if (windowData) {
            windowData.element.style.display = 'none';
        }
    }

    async closeWindow(id) {
        const windowData = this.windows.get(id);
        if (windowData) {
            if (windowData.beforeClose) {
                if (windowData.closing) return;
                windowData.closing = true;
                try {
                    if (!await windowData.beforeClose()) return;
                } finally {
                    windowData.closing = false;
                }
            }
            this.removeWindow(id);
        }
    }

    removeWindow(id) {
        const windowData = this.windows.get(id);
        if (!windowData) return;
        if (this.dragData?.windowId === id) this.stopDrag();
        windowData.element.remove();
        this.windows.delete(id);
        this.removeFromTaskbar(id);
        if (this.activeWindow === id) this.activeWindow = null;
        elxaOS.eventBus.emit('window.closed', { id });
    }

    minimizeWindow(id) {
        this.hideWindow(id);
        const windowData = this.windows.get(id);
        if (windowData) {
            windowData.minimized = true;
            this.updateTaskbarButton(id);
        }
    }

    // NEW: Toggle maximize/restore functionality
    toggleMaximize(id) {
        const windowData = this.windows.get(id);
        if (!windowData) return;

        if (windowData.maximized) {
            this.restoreWindow(id);
        } else {
            this.maximizeWindow(id);
        }
    }

    maximizeWindow(id) {
        const windowData = this.windows.get(id);
        if (windowData && !windowData.maximized) {
            if (this.dragData?.windowId === id) this.stopDrag();
            const window = windowData.element;
            
            // Store current dimensions before maximizing
            const rect = window.getBoundingClientRect();
            windowData.originalDimensions = {
                width: window.style.width || rect.width + 'px',
                height: window.style.height || rect.height + 'px',
                left: window.style.left || rect.left + 'px',
                top: window.style.top || rect.top + 'px'
            };
            
            // Maximize
            window.style.left = '0px';
            window.style.top = '0px';
            window.style.width = '100vw';
            window.style.height = 'calc(100vh - 30px)';
            window.style.resize = 'none';
            windowData.maximized = true;
            
            // Update maximize button appearance
            const maximizeBtn = window.querySelector('[data-action="maximize"]');
            if (maximizeBtn) {
                maximizeBtn.textContent = '❐'; // Different symbol for restore
            }
        }
    }

    // NEW: Restore window to original size
    restoreWindow(id) {
        const windowData = this.windows.get(id);
        if (windowData && windowData.maximized) {
            const window = windowData.element;
            const original = windowData.originalDimensions;
            
            // Restore original dimensions
            window.style.width = original.width;
            window.style.height = original.height;
            window.style.left = original.left;
            window.style.top = original.top;
            window.style.resize = 'both';
            windowData.maximized = false;
            
            // Update maximize button appearance
            const maximizeBtn = window.querySelector('[data-action="maximize"]');
            if (maximizeBtn) {
                maximizeBtn.textContent = '□'; // Back to maximize symbol
            }
        }
    }

    focusWindow(id) {
        const windowData = this.windows.get(id);
        if (!windowData) return;
        if (windowData.minimized) this.showWindow(id);
        if (this.activeWindow === id) return;

        const previousId = this.activeWindow;
        this.activeWindow = id;
        const previous = this.windows.get(previousId);
        if (previous) {
            previous.element.classList.remove('active');
            previous.element.querySelector('.window-titlebar').classList.add('inactive');
            this.updateTaskbarButton(previousId);
        }
        windowData.element.classList.add('active');
        windowData.element.style.zIndex = this.nextZIndex++;
        windowData.element.querySelector('.window-titlebar').classList.remove('inactive');
        this.updateTaskbarButton(id);
    }

    addToTaskbar(id, title) {
        const taskbarPrograms = document.getElementById('taskbarPrograms');
        const button = document.createElement('div');
        button.className = 'taskbar-program';
        button.id = `taskbar-${id}`;
        button.innerHTML = title;
        
        button.addEventListener('click', () => {
            const windowData = this.windows.get(id);
            if (windowData.minimized) {
                this.showWindow(id);
                this.focusWindow(id);
            } else if (this.activeWindow === id) {
                this.minimizeWindow(id);
            } else {
                this.focusWindow(id);
            }
        });

        taskbarPrograms.appendChild(button);
    }

    removeFromTaskbar(id) {
        const button = document.getElementById(`taskbar-${id}`);
        if (button) {
            button.remove();
        }
    }

    updateTaskbarButton(id) {
        const button = document.getElementById(`taskbar-${id}`);
        const windowData = this.windows.get(id);
        
        if (button && windowData) {
            button.classList.toggle('active', !windowData.minimized && this.activeWindow === id);
        }
    }
}

// =================================
// CORE SYSTEM - File System (FIXED VERSION)
// =================================
class FileSystem {
    constructor() {
        this.root = {
            type: 'folder',
            name: 'root',
            children: {
                'Desktop': { type: 'folder', name: 'Desktop', children: {} },
                'Programs': { type: 'folder', name: 'Programs', children: {} },
                'System': { type: 'folder', name: 'System', children: {} },
                'Documents': { type: 'folder', name: 'Documents', children: {} },
                'Pictures': { type: 'folder', name: 'Pictures', children: {} },
                'RecycleBin': { type: 'folder', name: 'Recycle Bin', children: {} }
            }
        };
        this.currentPath = ['root'];
        this.systemFolders = new Set(Object.keys(this.root.children));
        this.storage = new FileSystemStorage();
        this.pendingPaths = new Map();
        this.saving = null;
        this.ready = false;
        this.warnBeforeUnload = event => { event.preventDefault(); event.returnValue = ''; };
    }

    validName(name) {
        return typeof name === 'string' && !!name.trim() && name !== '.' && name !== '..' && !/[\\/\0]/.test(name);
    }

    getFolder(path) {
        if (!Array.isArray(path) || path[0] !== 'root') return null;
        let folder = this.root;
        for (const part of path.slice(1)) {
            if (!Object.hasOwn(folder.children, part)) return null;
            folder = folder.children[part];
            if (folder.type !== 'folder' || (folder.serviceUsb && !this.usbConnected)) return null;
        }
        return folder;
    }

    getFile(path, name) {
        const children = this.getFolder(path)?.children;
        const item = children && Object.hasOwn(children, name) ? children[name] : null;
        return item?.serviceUsb && !this.usbConnected ? null : item;
    }

    listContents(path) {
        const items = Object.values(this.getFolder(path)?.children || {});
        return path.length === 1 && !this.usbConnected ? items.filter(item => !item.serviceUsb) : items;
    }

    putChild(folder, name, item) {
        Object.defineProperty(folder.children, name, { value: item, enumerable: true, writable: true, configurable: true });
    }

    changed(paths, event) {
        this.saveToStorage(paths);
        const bus = window.elxaOS?.eventBus;
        bus?.emit('filesystem.changed', paths);
        const entry = paths[0];
        if (event) bus?.emit(event, { path: entry.slice(0, -1), name: entry.at(-1) });
        if (paths.some(p => p.length === 3 && p[1] === 'Desktop')) bus?.emit('desktop.changed');
    }

    createFile(path, name, content, type = 'txt') {
        const folder = this.getFolder(path);
        if (!folder || !this.validName(name)) return false;
        const existing = this.getFile(path, name);
        // Services use createFile to update their own saved data.
        if (existing) return this.updateFileContent(path, name, content);
        if (Object.hasOwn(folder.children, name)) return false;
        const now = new Date();
        this.putChild(folder, name, { type: 'file', name, content, fileType: type, created: now, modified: now });
        this.changed([[...path, name]], 'file.created');
        return true;
    }

    createFolder(path, name) {
        const folder = this.getFolder(path);
        if (!folder || !this.validName(name) || Object.hasOwn(folder.children, name)) return false;
        this.putChild(folder, name, { type: 'folder', name, children: {}, created: new Date() });
        this.changed([[...path, name]], 'folder.created');
        return true;
    }

    updateFileContent(path, name, content) {
        const file = this.getFile(path, name);
        if (file?.type !== 'file') return false;
        file.content = content;
        file.modified = new Date();
        this.changed([[...path, name]]);
        return true;
    }

    uniqueName(folder, name) {
        const dot = name.lastIndexOf('.');
        const base = dot > 0 ? name.slice(0, dot) : name;
        const ext = dot > 0 ? name.slice(dot) : '';
        let candidate = name;
        for (let n = 2; Object.hasOwn(folder.children, candidate); n++) candidate = base + ' (' + n + ')' + ext;
        return candidate;
    }

    isSystemFolder(path, name) {
        return path.length === 1 && (this.systemFolders.has(name) || this.getFile(path, name)?.serviceUsb);
    }

    transfer(sourcePath, name, targetPath, { copy = false, targetName = name } = {}) {
        const source = this.getFile(sourcePath, name);
        const destination = this.getFolder(targetPath);
        if (!source || source.serviceUsb || !destination || (!copy && this.isSystemFolder(sourcePath, name))) return false;
        const from = [...sourcePath, name];
        if (source.type === 'folder' && from.every((part, i) => targetPath[i] === part)) return false;
        const sameFolder = sourcePath.length === targetPath.length && sourcePath.every((part, i) => targetPath[i] === part);
        if (!copy && sameFolder && name === targetName) return true;
        const bin = targetPath.length === 2 && targetPath[1] === 'RecycleBin';
        const inBin = sourcePath[1] === 'RecycleBin';
        const original = inBin && source.recycled && !bin ? source.recycled.name : targetName;
        let preferred = original;
        if (copy && !bin && Object.hasOwn(destination.children, preferred)) preferred = 'Copy of ' + preferred;
        const finalName = this.uniqueName(destination, preferred);
        const item = copy ? structuredClone(source) : source;
        if (bin && !inBin) item.recycled = { path: [...sourcePath], name };
        if (!bin) delete item.recycled;
        item.name = finalName;
        this.putChild(destination, finalName, item);
        const changed = [[...targetPath, finalName]];
        if (!copy) {
            delete this.getFolder(sourcePath).children[name];
            changed.unshift(from);
        }
        this.changed(changed, bin && !copy ? 'item.deleted' : null);
        return true;
    }

    restoreItem(name) {
        const binPath = ['root', 'RecycleBin'];
        const item = this.getFile(binPath, name);
        if (!item) return null;
        let path = item.recycled?.path;
        if (!this.getFolder(path) || path[1] === 'RecycleBin') {
            path = this.getFolder(['root', 'Documents']) ? ['root', 'Documents'] : ['root'];
        }
        return this.transfer(binPath, name, path) ? path : null;
    }

    deleteItem(path, name) {
        if (!this.getFile(path, name) || this.isSystemFolder(path, name)) return false;
        if (path[1] !== 'RecycleBin') return this.transfer(path, name, ['root', 'RecycleBin']);
        delete this.getFolder(path).children[name];
        this.changed([[...path, name]], 'item.deleted');
        return true;
    }

    renameItem(path, name, newName) {
        const folder = this.getFolder(path);
        const item = this.getFile(path, name);
        if (!item || this.isSystemFolder(path, name) || !this.validName(newName) || Object.hasOwn(folder.children, newName)) return false;
        this.putChild(folder, newName, item);
        item.name = newName;
        if (item.recycled) item.recycled.name = newName;
        delete folder.children[name];
        this.changed([[...path, name], [...path, newName]]);
        return true;
    }

    saveToStorage(paths = [['root']]) {
        for (const path of paths) this.pendingPaths.set(JSON.stringify(path), path);
        window.addEventListener('beforeunload', this.warnBeforeUnload);
        if (!this.saving) {
            this.saving = Promise.resolve().then(() => this.flushChanges());
        }
        return this.saving;
    }

    whenSaved() {
        return this.saving || (this.pendingPaths.size ? this.saveToStorage([]) : Promise.resolve(true));
    }

    async flushChanges() {
        while (this.pendingPaths.size) {
            const pending = this.pendingPaths;
            this.pendingPaths = new Map();
            try {
                if (!this.ready) throw new Error('Storage could not be loaded. Copy unsaved work before reloading.');
                const changes = [];
                for (const path of pending.values()) {
                    // A parent replacement includes all its pending children.
                    if (path.some((_, i) => i && pending.has(JSON.stringify(path.slice(0, i))))) continue;
                    // Persistence includes removable media even when the desktop has ejected it.
                    const item = path.slice(1).reduce((entry, key) => entry && Object.hasOwn(entry.children || {}, key) ? entry.children[key] : null, this.root);
                    changes.push({ path, item: item && structuredClone(item) });
                }
                await this.storage.write(changes);
                this.lastSaveError = null;
            } catch (error) {
                for (const [id, path] of pending) this.pendingPaths.set(id, path);
                if (this.lastSaveError !== error.message) ElxaUI.showMessage('Filesystem changes are unsaved. ' + error.message, 'error');
                this.lastSaveError = error.message;
                console.error('Filesystem save failed', error);
                this.saving = null;
                return false;
            }
        }
        window.removeEventListener('beforeunload', this.warnBeforeUnload);
        this.saving = null;
        return true;
    }

    async loadFromStorage() {
        try {
            this.root = await this.storage.load(this.root);
            this.restoreDateObjects(this.root);
            this.ready = true;
        } catch (error) {
            this.ready = false;
            console.error('Filesystem load failed', error);
            ElxaUI.showMessage('Could not load the saved filesystem. Changes in this session cannot be saved.', 'error');
        }
    }

    async clearStorage() {
        if (this.saving) await this.saving;
        await this.storage.clear();
        this.pendingPaths.clear();
        window.removeEventListener('beforeunload', this.warnBeforeUnload);
        localStorage.removeItem('elxaOS-files');
    }

    // NEW METHOD: Recursively restore Date objects from strings
    restoreDateObjects(node) {
        if (node.type === 'file') {
            // Convert date strings back to Date objects
            if (node.created && typeof node.created === 'string') {
                node.created = new Date(node.created);
            }
            if (node.modified && typeof node.modified === 'string') {
                node.modified = new Date(node.modified);
            }
        } else if (node.type === 'folder') {
            // Convert folder dates
            if (node.created && typeof node.created === 'string') {
                node.created = new Date(node.created);
            }
            
            // Recursively process all children
            if (node.children) {
                Object.values(node.children).forEach(child => {
                    this.restoreDateObjects(child);
                });
            }
        }
    }

    // ALTERNATIVE: Safe date display method (add this as a helper)
    formatDate(dateValue) {
        if (!dateValue) return 'Unknown';
        
        // If it's already a Date object
        if (dateValue instanceof Date) {
            return dateValue.toLocaleDateString();
        }
        
        // If it's a string, try to convert it
        if (typeof dateValue === 'string') {
            try {
                return new Date(dateValue).toLocaleDateString();
            } catch (e) {
                return 'Unknown';
            }
        }
        
        return 'Unknown';
    }

}
