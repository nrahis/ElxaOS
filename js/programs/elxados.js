// ElxaDOS operates only on the simulated Elxa filesystem.
class ElxaDOS {
    constructor(os) {
        this.os = os;
        this.fs = os.fileSystem;
        this.usb = os.serviceUsb;
        this.drive = 'D';
        this.dirs = { C: [], D: [] };
        this.history = [];
        this.historyIndex = 0;
    }

    start() {
        this.screen = document.createElement('main');
        this.screen.className = 'elxados';
        this.screen.innerHTML = '<header><b>ElxaDOS 3.14</b><span>ElxaCorp Field Service</span></header>' +
            '<section class="dos-output" role="log" aria-label="Console output"></section>' +
            '<form><label for="dos-command"></label><input id="dos-command" aria-label="DOS command" autocomplete="off" autocapitalize="off" spellcheck="false"></form>' +
            '<footer><button data-cmd="MENU">Menu</button><button data-cmd="HELP">Help</button><button data-cmd="EJECT">Eject USB &amp; restart</button></footer>';
        document.body.append(this.screen);
        this.output = this.screen.querySelector('.dos-output');
        this.input = this.screen.querySelector('input');
        this.screen.querySelector('form').onsubmit = event => {
            event.preventDefault();
            const command = this.input.value.trim();
            this.input.value = '';
            if (!command) return;
            this.history.push(command);
            if (this.history.length > 60) this.history.shift();
            this.historyIndex = this.history.length;
            this.line(this.prompt() + ' ' + command);
            this.run(command);
        };
        this.input.onkeydown = event => {
            if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
            event.preventDefault();
            const delta = event.key === 'ArrowUp' ? -1 : 1;
            this.historyIndex = Math.max(0, Math.min(this.history.length, this.historyIndex + delta));
            this.input.value = this.history[this.historyIndex] || '';
        };
        this.screen.querySelector('footer').onclick = event => {
            if (event.target.dataset.cmd) this.run(event.target.dataset.cmd);
        };
        this.line('C:  ElxaDrive                D:  ElxaDOS USB\nType MENU for programs or HELP for commands.');
        this.updatePrompt();
        const batch = this.lookup('D:\\AUTOEXEC.BAT').entry;
        this.runStartup(String(batch?.content || '').split(/\r?\n/).slice(0, 64));
    }

    runStartup(lines) {
        for (const [index, line] of lines.entries()) {
            const cmd = line.trim().replace(/^@/, '');
            if (!cmd || /^REM(?:\s|$)/i.test(cmd)) continue;
            if (/^(ECHO(?:\s|$)|DIR$|VER$|CLS$|SNAKE(?:\.EXE)?$|MENU$|DIAG$)/i.test(cmd)) {
                this.run(cmd);
                const dialog = this.screen.querySelector('dialog[open]');
                if (dialog) {
                    dialog.addEventListener('close', () => this.runStartup(lines.slice(index + 1)), { once: true });
                    return;
                }
            } else this.line('AUTOEXEC: unknown startup command · ' + cmd);
        }
    }

    prompt() { return this.drive + ':\\' + this.dirs[this.drive].join('\\') + '>'; }

    updatePrompt() {
        this.screen.querySelector('label').textContent = this.prompt();
        this.input.focus();
    }

    line(message) {
        const line = document.createElement('div');
        line.textContent = message;
        this.output.append(line);
        if (this.output.childElementCount > 200) this.output.firstChild.remove();
        this.output.scrollTop = this.output.scrollHeight;
    }

    base(drive) { return drive === 'D' ? ['root', this.usb.name] : ['root']; }

    // Resolve DOS names case-insensitively; preserve the original filesystem keys.
    lookup(raw = '') {
        const value = raw.replace(/^"|"$/g, '').replaceAll('/', '\\');
        const driveMatch = /^([a-z]):/i.exec(value);
        const drive = driveMatch ? driveMatch[1].toUpperCase() : this.drive;
        if (!this.dirs[drive]) throw new Error('Unknown drive.');
        const tail = value.slice(driveMatch ? 2 : 0);
        const parts = tail.startsWith('\\') ? [] : [...this.dirs[drive]];
        for (const part of tail.split('\\')) {
            if (!part || part === '.') continue;
            if (part === '..') parts.pop();
            else parts.push(part);
        }
        const path = this.base(drive);
        let entry = this.fs.getFolder(path);
        for (const [index, part] of parts.entries()) {
            if (entry?.type !== 'folder') throw new Error('Directory not found.');
            const key = Object.keys(entry.children).find(name => name.toLowerCase() === part.toLowerCase()) ?? part;
            entry = this.fs.getFile(path, key);
            if (entry?.serviceUsb) throw new Error('Use D: to access the USB.');
            if (!entry && index < parts.length - 1) throw new Error('Directory not found.');
            path.push(key);
        }
        return { drive, path, parts: path.slice(this.base(drive).length), entry };
    }

    run(command) {
        const [, name, arg = ''] = /^(\S+)(?:\s+([\s\S]*))?$/.exec(command.trim()) || [];
        try {
            if (/^[a-z]:$/i.test(name)) {
                this.drive = this.lookup(name).drive;
                this.updatePrompt();
                return;
            }
            switch (name?.toUpperCase()) {
                case 'HELP': this.line('DIR [path]     List files          CD path       Change folder\nC: or D:       Switch drive        TYPE file     Read text\nEDIT file      Create/edit text    COPY src dst  Copy a file\nMENU           Programs            SNAKE         Play Snake\nDIAG           Hardware checks     GUARD         Offline ElxaGuard\nCLS            Clear screen        VER           DOS version\nREBOOT         Restart             EJECT         Eject USB and restart'); break;
                case 'VER': this.line('ElxaDOS version 3.14 · ElxaCorp'); break;
                case 'CLS': this.output.replaceChildren(); break;
                case 'ECHO': this.line(arg); break;
                case 'DIR': {
                    const { entry } = this.lookup(arg);
                    if (entry?.type !== 'folder') throw new Error('Directory not found.');
                    const rows = Object.entries(entry.children).filter(([, item]) => !item.serviceUsb)
                        .map(([key, item]) => (item.type === 'folder' ? '<DIR>' : '     ') + '  ' + key);
                    this.line(rows.join('\n') || '(empty directory)');
                    break;
                }
                case 'CD': {
                    const dest = this.lookup(arg);
                    if (dest.entry?.type !== 'folder') throw new Error('Directory not found.');
                    this.drive = dest.drive;
                    this.dirs[this.drive] = dest.parts;
                    break;
                }
                case 'TYPE': {
                    const { entry } = this.lookup(arg);
                    if (entry?.type !== 'file' || typeof entry.content !== 'string') throw new Error('Text file not found.');
                    this.line(entry.content.slice(0, 32768));
                    break;
                }
                case 'COPY': this.copy(arg); break;
                case 'EDIT': this.editor(arg); return;
                case 'MENU': this.menu(); return;
                case 'DIAG': this.diagnostics(); return;
                case 'GUARD': this.guard(); return;
                case 'SNAKE':
                case 'SNAKE.EXE':
                    if (!this.lookup('D:\\SNAKE.EXE').entry) throw new Error('D:\\SNAKE.EXE is missing.');
                    new ElxaDosSnake(this).start(); return;
                case 'EJECT': this.reboot(true); return;
                case 'REBOOT': this.reboot(false); return;
                default: throw new Error('Unknown command. Type HELP.');
            }
            this.updatePrompt();
        } catch (error) { this.line(error.message); this.input.focus(); }
    }

    copy(arg) {
        const args = arg.match(/"[^"]*"|[^\s"]+/g) || [];
        if (args.length !== 2) throw new Error('Usage: COPY source destination (quote paths with spaces)');
        const src = this.lookup(args[0]);
        const dst = this.lookup(args[1]);
        if (src.entry?.type !== 'file') throw new Error('Source file not found.');
        const folder = dst.entry?.type === 'folder' ? dst.path : dst.path.slice(0, -1);
        const name = dst.entry?.type === 'folder' ? src.path.at(-1) : dst.path.at(-1);
        const exists = Object.keys(this.fs.getFolder(folder).children).some(key => key.toLowerCase() === name.toLowerCase());
        if (exists) throw new Error('A file with that name already exists.');
        if (!this.fs.createFile(folder, name, structuredClone(src.entry.content), src.entry.fileType)) throw new Error('Copy failed.');
        this.line('1 file copied.');
    }

    panel(title) {
        const dialog = document.createElement('dialog');
        dialog.className = 'dos-panel';
        const header = document.createElement('h2');
        header.textContent = title;
        dialog.append(header);
        this.screen.append(dialog);
        dialog.addEventListener('close', () => { dialog.remove(); this.input.focus(); }, { once: true });
        dialog.showModal();
        return dialog;
    }

    button(parent, label, action) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onclick = action;
        parent.append(button);
        return button;
    }

    description(parent, value) {
        const pre = document.createElement('pre');
        pre.textContent = value;
        parent.append(pre);
        return pre;
    }

    menu() {
        const dialog = this.panel('ElxaDOS programs');
        for (const [label, cmd] of [['Text editor', 'EDIT'], ['Snake', 'SNAKE'], ['Hardware diagnostics', 'DIAG'], ['Offline ElxaGuard', 'GUARD'], ['Read technician notes', 'TYPE D:\\README.TXT']]) {
            this.button(dialog, label, () => { dialog.close(); this.run(cmd); });
        }
        this.button(dialog, 'Return to prompt', () => dialog.close());
    }

    editor(arg) {
        if (!arg) {
            const dialog = this.panel('Open or create a text file');
            const field = document.createElement('input');
            field.setAttribute('aria-label', 'Filename');
            field.value = 'HELLO.TXT';
            dialog.append(field);
            const open = () => { if (field.value.trim()) { dialog.close(); this.run('EDIT ' + field.value.trim()); } };
            this.button(dialog, 'Open', open);
            this.button(dialog, 'Cancel', () => dialog.close());
            field.onkeydown = e => { if (e.key === 'Enter') open(); };
            field.focus();
            field.select();
            return;
        }
        const { entry, path } = this.lookup(arg);
        const name = path.at(-1);
        if (entry?.type === 'folder' || !/\.(txt|bat|ps1|md|log)$/i.test(name)) throw new Error('Choose a text file (.TXT, .BAT, .PS1, .MD or .LOG).');
        const dialog = this.panel('EDIT · ' + name);
        const area = document.createElement('textarea');
        area.setAttribute('aria-label', name);
        area.spellcheck = false;
        area.value = entry?.content ?? '';
        const original = area.value;
        dialog.append(area);
        const status = this.description(dialog, '');
        const save = async () => {
            if (saveButton.disabled) return;
            saveButton.disabled = true;
            const value = area.value;
            const written = this.fs.createFile(path.slice(0, -1), name, value, name.split('.').pop().toLowerCase());
            const saved = written && await this.fs.whenSaved();
            saveButton.disabled = false;
            if (saved && area.value === value) { dialog.close(); this.line('Saved ' + name); }
            else status.textContent = saved ? 'New edits pending.' : 'Save failed. Your text is still here.';
        };
        const saveButton = this.button(dialog, 'Save · Ctrl+S', save);
        const cancel = () => { if (area.value === original || confirm('Discard these edits?')) dialog.close(); };
        this.button(dialog, 'Cancel', cancel);
        dialog.oncancel = e => { e.preventDefault(); cancel(); };
        dialog.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } };
        area.focus();
    }

    diagnostics() {
        const dialog = this.panel('Hardware diagnostics');
        const s = this.os.bootSystem.biosSettings;
        this.description(dialog, [s.systemName, `CPU     ${BootSystem.processor} · 4 cores · ${s.cpuSpeed} GHz`, `CPU_FAN ${BiosPost.fanSpeed(s.fanProfile, s.fanFailed)} RPM · ${s.fanFailed ? 'POST 0511' : s.fanProfile}`, 'RAM     ' + BiosMemory.summary(s.ramSlots),
            'C:      ElxaDrive · ' + (this.fs.ready ? 'online' : 'storage unavailable'), 'D:      ' + this.usb.name + ' · boot device',
            'ElxaNet ' + (s.networkEnabled ? 'enabled in BIOS' : 'disabled in BIOS')].join('\n'));
        this.button(dialog, 'Scan C: with ElxaGuard', () => { dialog.close(); this.guard(); });
        this.button(dialog, 'Back to prompt', () => dialog.close());
    }

    guard() {
        const dialog = this.panel('Offline ElxaGuard · C:');
        const virus = this.os.virusSystem;
        const result = this.description(dialog, '');
        const actions = document.createElement('div');
        dialog.append(actions);
        const scan = () => {
            actions.replaceChildren();
            result.textContent = virus.infections.size ? 'Detected on ElxaDrive · ' + virus.infections.size : 'ElxaDrive scan complete. No active threats found.';
            for (const [id, record] of virus.infections) {
                this.button(actions, 'Quarantine ' + record.definition.name, () => {
                    if (virus.quarantineVirus(id, { offline: true })) {
                        virus.saveForReboot();
                        this.line('ElxaGuard quarantined ' + record.definition.name);
                    }
                    scan();
                });
            }
            if (virus.quarantine.size) result.textContent += '\nIn quarantine: ' + [...virus.quarantine.values()].map(r => r.definition.name).join(', ');
        };
        scan();
        this.button(dialog, 'Back to prompt', () => dialog.close());
    }

    async reboot(eject) {
        if (this.restarting) return;
        this.restarting = true;
        try {
            if (!eject || await this.usb.setConnected(false)) await this.usb.restart();
        } finally { this.restarting = false; }
    }
}

class ElxaDosSnake {
    constructor(dos) { this.dos = dos; }

    start() {
        const dos = this.dos;
        const dialog = dos.panel('SNAKE.EXE');
        dos.description(dialog, 'Mr. Snake-e · Programming Division');
        const board = dos.description(dialog, '');
        board.className = 'dos-snake-board';
        board.setAttribute('aria-hidden', 'true');
        const status = dos.description(dialog, '');
        status.setAttribute('role', 'status');
        const arrows = document.createElement('div');
        arrows.className = 'dos-arrows';
        dialog.append(arrows);
        const moves = { ArrowUp: [0,-1], ArrowLeft: [-1,0], ArrowDown: [0,1], ArrowRight: [1,0] };
        const width = 24, height = 12;
        let body, food, heading, next, timer, ended;

        const render = () => {
            const rows = Array.from({ length: height }, () => Array(width).fill(' '));
            if (food) rows[food[1]][food[0]] = '*';
            body.forEach(([x, y], i) => { rows[y][x] = i === 0 ? '@' : 'o'; });
            board.textContent = rows.map(row => row.join('')).join('\n');
        };
        const placeFood = () => {
            const used = new Set(body.map(([x,y]) => y * width + x));
            const free = [];
            for (let i = 0; i < width * height; i++) if (!used.has(i)) free.push(i);
            if (!free.length) return null;
            const n = free[Math.floor(Math.random() * free.length)];
            return [n % width, Math.floor(n / width)];
        };
        const finish = message => {
            clearInterval(timer);
            ended = true;
            status.textContent = message + ' · Score ' + (body.length - 3);
        };
        const tick = () => {
            if (document.hidden || !dialog.open) return;
            heading = next;
            const x = body[0][0] + heading[0], y = body[0][1] + heading[1];
            const eat = x === food[0] && y === food[1];
            const occupied = eat ? body : body.slice(0, -1);
            if (x < 0 || y < 0 || x >= width || y >= height || occupied.some(p => p[0] === x && p[1] === y)) return finish('Game over');
            body.unshift([x,y]);
            if (!eat) body.pop();
            else {
                food = placeFood();
                status.textContent = 'Score ' + (body.length - 3);
                if (!food) finish('Board cleared!');
            }
            render();
        };
        const reset = () => {
            clearInterval(timer);
            timer = null;
            ended = false;
            body = [[6,6],[5,6],[4,6]];
            heading = next = [1,0];
            food = placeFood();
            status.textContent = 'Arrow keys to start · Eat the *';
            render();
        };
        const turn = key => {
            if (ended) return;
            const dir = moves[key];
            if (heading[0] + dir[0] === 0 && heading[1] + dir[1] === 0) return;
            next = dir;
            if (!timer) timer = setInterval(tick, 175);
        };
        for (const [key, icon] of Object.entries({ ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓', ArrowRight: '→' })) {
            dos.button(arrows, icon, () => turn(key)).setAttribute('aria-label', key.slice(5));
        }
        dialog.onkeydown = e => { if (moves[e.key]) { e.preventDefault(); turn(e.key); } };
        dos.button(dialog, 'New game', reset);
        dos.button(dialog, 'Exit to DOS', () => dialog.close());
        dialog.addEventListener('close', () => clearInterval(timer), { once: true });
        reset();
    }
}
