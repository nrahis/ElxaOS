// Browser host for the RMY 0.22 interpreter. Python and WebAssembly load on Run.
class RmyRuntime {
    constructor(editor, editorId, path, filename) {
        this.editor = editor;
        this.editorId = editorId;
        this.path = path || ['root', 'Documents', 'Code'];
        this.filename = filename || 'Untitled.rmy';
        this.views = new Map();
        this.mediaFiles = new Map();
        this.sounds = new Set();
        this.nextView = 0;
        this.onClose = ({ id }) => {
            for (const [key, view] of this.views) {
                if (view.id === id) this.input(key, 'close');
            }
        };
    }

    run(source) {
        if (location.protocol === 'file:') {
            throw new Error('Open ElxaOS with run.bat or a local web server to run RMY.');
        }
        this.worker = new Worker('assets/rmy/worker.js');
        this.editor.eventBus.on('window.closed', this.onClose);
        return new Promise((resolve, reject) => {
            this.resolve = resolve;
            this.worker.onerror = event => reject(new Error(event.message || 'RMY could not start.'));
            this.worker.onmessage = ({ data: { type, data } }) => {
                try {
                    switch (type) {
                        case 'output': this.writeOutput(data); break;
                        case 'frame': this.render(data); break;
                        case 'destroy': this.closeView(data); break;
                        case 'sound': this.play(data); break;
                        case 'done': resolve(data); break;
                        case 'error': reject(new Error(data)); break;
                    }
                } catch (error) {
                    reject(error);
                }
            };
            const resources = this.resources(source);
            this.worker.postMessage({ type: 'start', config: {
                source, filename: this.virtualPath([...this.path, this.filename]),
                modules: resources, media: [...this.mediaFiles.keys()], environment: this.environment(),
            } });
        });
    }

    virtualPath(parts) {
        return '/elxa/' + parts.slice(1).join('/');
    }

    resources(source) {
        const modules = new Map();
        const fs = this.editor.fileSystem;
        // Only traverse the working folder when a program uses file resources.
        if (!/%use\b|create-element\s+(?:sound|image)\b/i.test(source)) return [];
        const walk = parts => {
            for (const file of fs.listContents(parts)) {
                const child = [...parts, file.name];
                if (file.type === 'folder') {
                    walk(child);
                } else if (/\.(png|jpe?g|gif|bmp|webp|ico|wav|ogg|mp3|m4a)$/i.test(file.name)) {
                    this.mediaFiles.set(this.virtualPath(child), file);
                }
            }
        };
        walk(this.path);
        const scan = text => {
            // Resolve explicit paths against the main source, as in the desktop interpreter.
            const imports = /^\s*%use\s+\(\s*(?:"([^"]+)"|'([^']+)'|([^)]*?))\s*\)/gim;
            for (const match of text.matchAll(imports)) {
                const raw = (match[1] ?? match[2] ?? match[3]).trim().replaceAll('\\', '/');
                const parts = raw.startsWith('/') ? ['root'] : [...this.path];
                for (const part of raw.replace(/^\/elxa\//, '').split('/')) {
                    if (part === '..') { if (parts.length > 1) parts.pop(); }
                    else if (part && part !== '.') parts.push(part);
                }
                const name = this.virtualPath(parts);
                if (modules.has(name) || this.mediaFiles.has(name)) continue;
                const file = fs.getFile(parts.slice(0, -1), parts.at(-1));
                if (!file || file.type !== 'file') continue;
                if (/\.(png|jpe?g|gif|bmp|webp|ico)$/i.test(name)) {
                    this.mediaFiles.set(name, file);
                } else if (typeof file.content === 'string') {
                    modules.set(name, file.content);
                    scan(file.content);
                }
            }
        };
        scan(source);
        return [...modules];
    }

    environment() {
        const os = window.elxaOS;
        const width = document.documentElement.clientWidth;
        const height = document.documentElement.clientHeight - 40;
        return {
            width, height, resolution: width + 'x' + height, language: navigator.language,
            computername: 'ElxaOS', version: document.querySelector('meta[name="application-version"]')?.content || 'ElxaOS',
            battery: os?.batteryService?.batteryLevel ?? 100, charging: !!os?.batteryService?.isCharging,
            network: os?.wifiService?.currentNetwork?.name || '', connected: !!os?.wifiService?.isConnected,
            brightness: -1, apps_open: [...this.editor.windowManager.windows.keys()].join('\n'),
            focus_app: this.editor.windowManager.activeWindow || '',
        };
    }

    writeOutput(entries) {
        const consoleEl = document.getElementById('console-' + this.editorId);
        if (!consoleEl) return;
        const fragment = document.createDocumentFragment();
        for (const { type, data } of entries) {
            const line = document.createElement('div');
            line.className = 'console-line ' + (type === 'warning' ? 'warning' : 'output');
            if (type === 'rich') {
                for (const [color, mask, text] of data) {
                    const span = document.createElement('span');
                    span.textContent = text;
                    const match = /^([a-f\d]{6})(?:%(\d{1,3}))?$/i.exec(color);
                    if (match) {
                        span.style.color = '#' + match[1];
                        if (match[2]) span.style.opacity = Math.min(100, Number(match[2])) / 100;
                    }
                    span.style.textDecoration = [mask[0] === '1' && 'line-through', mask[1] === '1' && 'underline'].filter(Boolean).join(' ');
                    if (mask[2] === '1') span.style.fontWeight = 'bold';
                    if (mask[3] === '1') span.style.fontStyle = 'italic';
                    line.append(span);
                }
            } else {
                line.textContent = data;
            }
            fragment.append(line);
        }
        consoleEl.append(fragment);
        while (consoleEl.childElementCount > 500) consoleEl.firstElementChild.remove();
        consoleEl.scrollTop = consoleEl.scrollHeight;
    }

    input(id, name, fields = {}) {
        this.worker?.postMessage({ type: 'input', event: { id, name, ...fields } });
    }

    mediaURL(path, kind) {
        const value = this.mediaFiles.get(path)?.content;
        if (typeof value !== 'string' || !value.startsWith('data:' + kind + '/')) {
            throw new Error('Cannot read ' + kind + ' data from ' + path);
        }
        return value;
    }

    play(path) {
        const sound = new Audio(this.mediaURL(path, 'audio'));
        this.sounds.add(sound);
        sound.onended = () => this.sounds.delete(sound);
        sound.play().catch(error => {
            this.sounds.delete(sound);
            if (this.worker) this.editor.addToConsole(this.editorId, error.message, 'warning');
        });
    }

    createView(frame) {
        const id = this.editorId + '-rmy-' + (++this.nextView);
        const element = this.editor.windowManager.createWindow(id, ElxaUI.escapeText(frame.title),
            '<div class="rmy-stage"><svg class="rmy-canvas" tabindex="0" aria-label="RMY canvas"></svg><div class="rmy-controls"></div></div>',
            { width: Math.max(32, frame.size[0] + 4), height: Math.max(32, frame.size[1] + (frame.framed ? 30 : 4)),
                x: frame.pos?.[0], y: frame.pos?.[1] });
        const view = { id, element, svg: element.querySelector('svg'), controls: element.querySelector('.rmy-controls'), widgets: new Map() };
        this.views.set(frame.id, view);
        element.classList.add('rmy-window');
        element.classList.toggle('rmy-overlay', !frame.framed);
        element.querySelector('[data-action="close"]').hidden = !frame.close;
        element.querySelector('[data-action="maximize"]').hidden = !frame.maximize;
        element.querySelector('[data-action="minimize"]').hidden = !frame.minimize;
        this.bindInput(frame.id, view);
        view.svg.focus();
        return view;
    }

    bindInput(id, view) {
        const svg = view.svg;
        const pointer = (event, name) => {
            const rect = svg.getBoundingClientRect();
            const item = event.target.closest('[data-rmy-item]')?.dataset.rmyItem;
            this.input(id, name, { x: Math.round(event.clientX - rect.left), y: Math.round(event.clientY - rect.top),
                x_root: event.clientX, y_root: event.clientY, left: view.element.offsetLeft, top: view.element.offsetTop,
                item: item === undefined ? null : Number(item) });
        };
        svg.oncontextmenu = event => event.preventDefault();
        svg.onpointerdown = event => {
            if (![0, 2].includes(event.button)) return;
            svg.focus();
            svg.setPointerCapture(event.pointerId);
            pointer(event, event.button === 2 ? '<ButtonPress-3>' : '<ButtonPress-1>');
        };
        svg.onpointermove = event => {
            view.pendingPointer = event;
            if (view.motion) return;
            view.motion = requestAnimationFrame(() => {
                view.motion = null;
                const latest = view.pendingPointer;
                pointer(latest, latest.buttons & 1 ? '<B1-Motion>' : '<Motion>');
            });
        };
        svg.onpointercancel = svg.onpointerup = event => {
            cancelAnimationFrame(view.motion);
            view.motion = null;
            pointer(event, event.button === 2 ? '<ButtonRelease-3>' : '<ButtonRelease-1>');
        };
        const keys = { ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down',
            Backspace: 'BackSpace', Enter: 'Return', ' ': 'space', '|': 'bar', '\\': 'backslash' };
        view.element.addEventListener('keydown', event => {
            if (event.target === svg) event.preventDefault();
            this.input(id, '<KeyPress>', { keysym: keys[event.key] || event.key, state: (event.ctrlKey ? 4 : 0) | (event.altKey ? 8 : 0) });
        });
    }

    render(frame) {
        const view = this.views.get(frame.id) || this.createView(frame);
        const previous = view.frame;
        const el = view.element;
        if (previous?.title !== frame.title) {
            el.querySelector('.window-title').textContent = frame.title;
            const entry = this.editor.windowManager.windows.get(view.id);
            if (entry) entry.title = ElxaUI.escapeText(frame.title);
            const button = document.getElementById('taskbar-' + view.id);
            if (button) button.textContent = frame.title;
        }
        if (previous?.visible !== frame.visible) {
            if (frame.visible) this.editor.windowManager.showWindow(view.id);
            else this.editor.windowManager.hideWindow(view.id);
            const button = document.getElementById('taskbar-' + view.id);
            if (button) button.hidden = !frame.visible;
        }
        if (frame.pos && String(frame.pos) !== String(previous?.pos)) {
            el.style.left = Math.min(Math.max(0, frame.pos[0]), Math.max(0, innerWidth - el.offsetWidth)) + 'px';
            el.style.top = Math.min(Math.max(0, frame.pos[1]), Math.max(0, innerHeight - 40 - el.offsetHeight)) + 'px';
        }
        el.style.opacity = frame.opacity;
        this.draw(view.svg, frame.items);
        this.renderControls(view, frame);
        view.frame = frame;
    }

    draw(svg, items) {
        const fragment = document.createDocumentFragment();
        for (const [index, [kind, coords, style]] of items.entries()) {
            const tag = kind === 'rectangle' ? 'rect' : kind;
            const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
            node.dataset.rmyItem = index;
            if (kind === 'polygon') {
                node.setAttribute('points', coords.join(' '));
            } else {
                node.setAttribute('x', coords[0]);
                node.setAttribute('y', coords[1]);
            }
            if (style.fill) node.style.fill = style.fill;
            if (kind === 'text') {
                node.setAttribute('dominant-baseline', 'text-before-edge');
                node.style.font = (style.font?.[1] || 12) + 'pt "Segoe UI", sans-serif';
                node.textContent = style.text;
            } else if (kind === 'rectangle') {
                node.setAttribute('width', coords[2] - coords[0]);
                node.setAttribute('height', coords[3] - coords[1]);
                node.style.cssText = 'fill:none;stroke:#ff00ff;stroke-width:2;pointer-events:none';
            } else if (kind === 'image') {
                node.setAttribute('href', this.mediaURL(style.image, 'image'));
            }
            fragment.append(node);
        }
        svg.replaceChildren(fragment);
    }

    renderControls(view, frame) {
        for (const control of frame.controls) {
            let widget = view.widgets.get(control.id);
            if (!widget) {
                const button = control.kind === 'button';
                widget = document.createElement(button ? 'button' : 'input');
                const send = name => this.input(frame.id, name, { control: control.id, value: widget.value });
                if (button) widget.onclick = () => send('click');
                else {
                    widget.onfocus = () => send('<FocusIn>');
                    widget.oninput = () => send('<KeyRelease>');
                    widget.onkeydown = e => { if (e.key === 'Enter') send('<Return>'); };
                }
                view.widgets.set(control.id, widget);
                view.controls.append(widget);
            }
            widget.hidden = !control.visible;
            if (control.kind === 'button') widget.textContent = control.style.text;
            else if (widget.value !== control.value && (document.activeElement !== widget || view.frame?.controls.find(c => c.id === control.id)?.value !== control.value)) {
                widget.value = control.value;
            }
            widget.style.color = control.style.fg || '';
            if (control.style.font) widget.style.fontSize = control.style.font[1] + 'pt';
            if (control.position) {
                widget.style.position = 'absolute';
                widget.style.left = control.position.x + 'px';
                widget.style.top = control.position.y + 'px';
            }
        }
    }

    closeView(id) {
        const view = this.views.get(id);
        if (!view) return;
        this.views.delete(id);
        cancelAnimationFrame(view.motion);
        this.editor.windowManager.closeWindow(view.id);
    }

    stop() {
        this.editor.eventBus.off('window.closed', this.onClose);
        this.worker?.terminate();
        this.worker = null;
        for (const id of this.views.keys()) this.closeView(id);
        for (const sound of this.sounds) sound.pause();
        this.sounds.clear();
        this.resolve?.(null);
    }
}
