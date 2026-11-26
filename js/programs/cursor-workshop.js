class CursorWorkshopProgram {
    constructor(os) {
        this.os = os;
        this.theme = os.cursorTheme;
        this.tool = 'pencil';
        this.ink = 1;
        this.cell = {x: 0, y: 0};
        this.history = [];
    }

    launch() {
        const wm = this.os.windowManager;
        const id = 'cursor-workshop';
        if (wm.windows.has(id)) {
            wm.showWindow(id);
            wm.focusWindow(id);
            return;
        }
        const win = wm.createWindow(id, '<span class="mdi mdi-cursor-default-outline elxa-icon-ui"></span> Cursor Workshop', `
            <section class="cursor-workshop">
                <header class="cw-shelf">
                    <label>My cursor sets <select data-ui="shelf"></select></label>
                    <button data-act="blank">New blank</button><button data-act="duck">New duck</button>
                </header>
                <div class="cw-body">
                    <div class="cw-desk">
                        <div class="cw-tools" aria-label="Drawing tools">
                            <button data-tool="pencil">Pencil</button><button data-tool="eraser">Eraser</button>
                            <button data-tool="point" title="Choose which pixel clicks">Click point</button>
                            <button data-act="undo" disabled>Undo</button>
                        </div>
                        <div class="cw-board">
                            <div class="cw-grid" tabindex="0" role="group" aria-label="Pixel drawing grid. Arrow keys move, Space uses the selected tool.">
                                <canvas width="24" height="24"></canvas><i class="cw-hotspot" aria-hidden="true"></i>
                                <i class="cw-key-cell" aria-hidden="true"></i>
                            </div>
                        </div>
                        <div class="cw-grid-caption"><span>24 × 24 pixels</span><span data-ui="coords"></span></div>
                        <div class="cw-palette" aria-label="Ink colors"></div>
                    </div>
                    <aside class="cw-inspector">
                        <label>Set name <input data-ui="name" type="text" maxlength="40" autocomplete="off"></label>
                        <label>Editing <select data-ui="role"><option value="normal">Main pointer</option>
                            <option value="link">Links &amp; buttons</option><option value="text">Text fields</option></select></label>
                        <button data-act="inherit">Use main pointer</button>
                        <fieldset class="cw-test"><legend>Try it here</legend>
                            <button class="cw-target" data-act="target" aria-label="Click the bullseye"></button>
                            <a href="#" data-act="link">Test link</a>
                            <input type="text" aria-label="Test text field" placeholder="Try typing here">
                            <output data-ui="result" aria-live="polite">Aim for the center.</output>
                        </fieldset>
                        <button data-act="apply" class="cw-apply">Use in ElxaOS</button>
                        <button data-act="save">Save set</button>
                        <button data-act="restore" class="cw-restore">Restore original cursors</button>
                    </aside>
                </div>
                <footer role="status" data-ui="status"></footer>
            </section>`, {width: '656px', height: '588px', storeApp: true, beforeClose: () => this.leaving || this.canLeave()});
        this.el = win.querySelector('.cursor-workshop');
        this.ui = Object.fromEntries([...this.el.querySelectorAll('[data-ui]')].map(node => [node.dataset.ui, node]));
        this.grid = this.el.querySelector('.cw-grid');
        this.canvas = this.grid.querySelector('canvas');
        this.test = this.el.querySelector('.cw-test');
        const names = ['Ink', 'Snow', 'Butter', 'Tangerine', 'Blush', 'Berry', 'Brick', 'Cocoa',
            'Olive', 'Jade', 'Mint', 'Sky', 'Denim', 'Orchid', 'Silver'];
        this.el.querySelector('.cw-palette').innerHTML = names.map((name, i) =>
            '<button data-ink="' + (i + 1) + '" title="' + name + '" aria-label="' + name +
            '" style="--ink:' + CursorTheme.colors[i + 1] + '"></button>').join('');
        this.bind();
        const onLogout = () => {
            this.leaving = true;
            wm.closeWindow(id);
        };
        const onClose = ({id: closed}) => {
            if (closed !== id) return;
            this.os.eventBus.off('login.logout', onLogout);
            this.os.eventBus.off('window.closed', onClose);
        };
        this.os.eventBus.on('login.logout', onLogout);
        this.os.eventBus.on('window.closed', onClose);
        let state = {sets: [], applied: null};
        let unavailable = false;
        try { state = this.theme.read(); } catch { unavailable = true; }
        this.load(state.sets.find(set => set.id === state.applied?.id) || state.sets[0] || this.makeSet('duck'));
        this.shelf(state);
        if (unavailable) this.status('Saving needs browser storage and a signed-in desktop.');
        return win;
    }

    makeSet(type) {
        const duck = type === 'duck';
        const id = globalThis.crypto?.randomUUID?.() || 'cursor-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
        return {id, name: duck ? 'Rubber duck' : 'My cursor',
            roles: {normal: duck ? CursorTheme.duck() : CursorTheme.blank()}};
    }

    load(set) {
        this.set = structuredClone(set);
        this.saved = JSON.stringify(this.set);
        this.history = [];
        this.role = 'normal';
        this.ui.role.value = this.role;
        this.ui.name.value = set.name;
        this.refresh();
        this.status('Draw a pointer, then choose the pixel that clicks.');
    }

    canLeave() {
        return JSON.stringify(this.set) === this.saved || window.confirm('Discard the unsaved changes to this cursor set?');
    }

    shelf(state) {
        const list = this.ui.shelf;
        list.replaceChildren(...state.sets.map(set => new Option(set.name, set.id)));
        if (!state.sets.some(set => set.id === this.set.id)) list.add(new Option('Current draft', this.set.id), 0);
        list.value = this.set.id;
    }

    status(text) { this.ui.status.textContent = text; }
    drawing() { return this.set.roles[this.role] || this.set.roles.normal; }
    action(name) { return this.el.querySelector('[data-act="' + name + '"]'); }

    bind() {
        this.ui.name.oninput = () => { this.set.name = this.ui.name.value; };
        this.ui.role.onchange = () => {
            this.role = this.ui.role.value;
            this.refresh();
            this.status(this.set.roles[this.role] ? 'Editing this cursor.' : 'Using the main pointer. Draw to make a matching variant.');
        };
        this.ui.shelf.onchange = () => {
            const id = this.ui.shelf.value;
            this.ui.shelf.value = this.set.id;
            if (!this.canLeave()) return;
            this.withState(state => {
                const set = state.sets.find(item => item.id === id);
                if (set) this.load(set);
                this.shelf(state);
            });
        };
        this.el.onclick = event => {
            const button = event.target.closest('button, [data-act]');
            if (!button) return;
            if (button.dataset.ink) {
                this.ink = Number(button.dataset.ink);
                this.tool = 'pencil';
            } else if (button.dataset.tool) {
                this.tool = button.dataset.tool;
                if (this.tool === 'point') this.status('Click the pixel that should touch the target.');
            } else {
                event.preventDefault();
                this.command(button.dataset.act, event);
                return;
            }
            this.tools();
        };
        this.grid.onpointerdown = e => {
            if (e.button !== 0 || this.stroke) return;
            e.preventDefault();
            this.grid.focus({preventScroll: true});
            this.grid.setPointerCapture(e.pointerId);
            this.stroke = {id: e.pointerId, start: this.set.roles[this.role]};
            this.drawTo(this.position(e));
        };
        this.grid.onpointermove = e => {
            if (this.stroke?.id === e.pointerId) this.drawTo(this.position(e));
        };
        this.grid.onlostpointercapture = () => this.endStroke();
        this.grid.onkeydown = e => {
            const deltas = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
            if (deltas[e.key]) {
                e.preventDefault();
                const [dx, dy] = deltas[e.key];
                this.cell = {x: this.bound(this.cell.x + dx), y: this.bound(this.cell.y + dy)};
                this.marker('.cw-key-cell', this.cell);
            } else if ((e.key === ' ' || e.key === 'Enter') && !this.stroke) {
                e.preventDefault();
                this.stroke = {start: this.set.roles[this.role]};
                this.drawTo(this.cell);
                this.endStroke();
            }
        };
    }

    // Interpolate between pointer events so fast drags still leave a continuous line.
    bound(n) { return Math.max(0, Math.min(CursorTheme.size - 1, n)); }
    position(e) {
        const rect = this.grid.getBoundingClientRect();
        return {x: this.bound(Math.floor((e.clientX - rect.left) * CursorTheme.size / rect.width)),
            y: this.bound(Math.floor((e.clientY - rect.top) * CursorTheme.size / rect.height))};
    }
    drawTo(point) {
        const previous = this.stroke.last || point;
        if (this.stroke.last && previous.x === point.x && previous.y === point.y) return;
        const drawing = {...this.drawing()};
        if (this.tool === 'point') Object.assign(drawing, point);
        else {
            const pixels = [...drawing.pixels];
            const dx = point.x - previous.x, dy = point.y - previous.y;
            const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
            for (let i = 0; i <= steps; i++) {
                const x = previous.x + Math.round(dx * i / steps);
                const y = previous.y + Math.round(dy * i / steps);
                pixels[y * CursorTheme.size + x] = this.tool === 'eraser' ? '0' : this.ink.toString(16);
            }
            drawing.pixels = pixels.join('');
        }
        this.cell = this.stroke.last = point;
        this.set.roles[this.role] = drawing;
        this.renderGrid();
    }

    endStroke() {
        if (!this.stroke) return;
        const before = this.stroke.start;
        this.stroke = null;
        if (JSON.stringify(before) !== JSON.stringify(this.set.roles[this.role])) this.remember(before);
        this.refresh();
    }

    remember(before) {
        this.history.push({role: this.role, before});
        if (this.history.length > 48) this.history.shift();
    }

    marker(selector, point) {
        const marker = this.grid.querySelector(selector);
        marker.style.left = (100 * point.x / CursorTheme.size) + '%';
        marker.style.top = (100 * point.y / CursorTheme.size) + '%';
    }
    renderGrid() {
        const drawing = this.drawing();
        CursorTheme.paint(this.canvas, drawing);
        this.marker('.cw-hotspot', drawing);
        this.marker('.cw-key-cell', this.cell);
        this.ui.coords.textContent = 'Click point (' + drawing.x + ', ' + drawing.y + ')';
    }

    tools() {
        for (const node of this.el.querySelectorAll('[data-tool]')) node.setAttribute('aria-pressed', node.dataset.tool === this.tool);
        for (const node of this.el.querySelectorAll('[data-ink]')) node.setAttribute('aria-pressed', Number(node.dataset.ink) === this.ink && this.tool === 'pencil');
    }

    refresh() {
        this.renderGrid();
        this.tools();
        this.action('undo').disabled = !this.history.length;
        this.action('inherit').hidden = this.role === 'normal';
        this.action('inherit').disabled = !this.set.roles[this.role];
        this.action('apply').disabled = !CursorTheme.valid(this.set.roles.normal);
        const values = CursorTheme.cursors(this.set.roles);
        const fallback = {normal: 'default', link: 'pointer', text: 'text'};
        for (const role of CursorTheme.roles) {
            const value = values[role] || values.normal;
            this.test.style.setProperty('--cw-test-' + role, (value ? value + ', ' : '') + fallback[role]);
        }
    }

    withState(fn) {
        try { fn(this.theme.read()); }
        catch { this.status('Could not access your cursor shelf. Check browser storage and try again.'); }
    }

    command(action, event) {
        switch (action) {
            case 'blank':
            case 'duck':
                if (this.canLeave()) this.withState(state => {
                    this.load(this.makeSet(action));
                    this.shelf(state);
                });
                break;
            case 'undo': {
                const {role, before} = this.history.pop();
                this.role = this.ui.role.value = role;
                if (before) this.set.roles[role] = before;
                else delete this.set.roles[role];
                this.refresh();
                break;
            }
            case 'inherit':
                this.remember(this.set.roles[this.role]);
                delete this.set.roles[this.role];
                this.refresh();
                break;
            case 'target': {
                const r = this.action('target').getBoundingClientRect();
                const distance = Math.hypot(event.clientX - r.left - r.width / 2, event.clientY - r.top - r.height / 2);
                this.ui.result.textContent = event.detail === 0 ? 'Target activated.' : distance <= 6 ? 'Bullseye!' : Math.round(distance) + ' px from center.';
                break;
            }
            case 'link':
                this.ui.result.textContent = 'Link clicked!';
                break;
            case 'save':
            case 'apply':
                this.save(action === 'apply');
                break;
            case 'restore':
                this.withState(state => {
                    state.applied = null;
                    this.theme.write(state);
                    this.theme.display(null);
                    this.status('Original ElxaOS cursors restored.');
                });
                break;
        }
    }

    save(apply) {
        const name = this.set.name.trim();
        if (!name) {
            this.status('Give your cursor set a name first.');
            this.ui.name.focus();
            return;
        }
        if (apply && !CursorTheme.valid(this.set.roles.normal)) return;
        this.withState(state => {
            this.set.name = this.ui.name.value = name;
            const index = state.sets.findIndex(set => set.id === this.set.id);
            if (index === -1) state.sets.push(this.set);
            else state.sets[index] = this.set;
            if (apply) state.applied = this.set;
            this.theme.write(state);
            if (apply) this.theme.display(this.set);
            this.saved = JSON.stringify(this.set);
            this.shelf(state);
            this.status(apply ? name + ' is now your ElxaOS cursor set.' : 'Saved ' + name + ' to your shelf.');
        });
    }
}
