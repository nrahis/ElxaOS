// Local toolbar symbols also work when ElxaOS is running offline.
const melodyToolbarPaths = {
    new: 'M5 2h8l4 4v5 M5 2v16h5 M13 2v5h4 M15 12v7 M11.5 15.5h7',
    save: 'M3 3h12l3 3v12H3z M6 3v5h8V3 M6 18v-6h9v6',
    undo: 'M8 4 3 9l5 5 M4 9h8a5 5 0 0 1 5 5v2',
    play: 'M5 3v14l12-7z', stop: 'M4 4h12v12H4z',
    loop: 'M3 9V7a2 2 0 0 1 2-2h11 M13 2l3 3-3 3 M17 11v2a2 2 0 0 1-2 2H4 M7 12l-3 3 3 3',
    settings: 'M3 5h5m4 0h5 M3 10h9m4 0h1 M3 15h2m4 0h8 M8 3v4h4V3z M12 8v4h4V8z M5 13v4h4v-4z',
    scope: 'M2 10h3l3-7 4 14 3-7h3',
    plus: 'M10 4v12 M4 10h12', minus: 'M4 10h12',
    prev: 'm12 4-6 6 6 6', next: 'm8 4 6 6-6 6',
    copy: 'M7 7h10v10H7z M13 4V2H2v11h2',
    trash: 'M3 5h14 M7 5V3h6v2 M5 5l1 12h8l1-12 M8 8v6 M12 8v6'
};
function melodyToolbarIcon(icon) {
    return '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="' + melodyToolbarPaths[icon] + '"/></svg>';
}
function melodyTool(action, label, icon, attrs = '') {
    return '<button type="button" class="ms-tool" data-action="' + action + '" title="' + label + '" aria-label="' + label + '" ' + attrs + '>' + melodyToolbarIcon(icon) + '</button>';
}

class MelodyStudioProgram {
    static openFile(path, filename) {
        const installed = Array.from(elxaOS.installerService.installedPrograms.values())
            .some(program => program.gameData?.type === 'melody-studio');
        if (!installed) {
            ElxaUI.showMessage('Install Melody Studio from the ElxaStore to open this patch.');
            return;
        }
        const studio = new MelodyStudioProgram(elxaOS);
        studio.path = path.slice();
        studio.launch();
        studio.open('file/' + filename);
    }

    constructor(os) {
        this.os = os;
        this.patch = MelodySound.starter();
        this.path = ['root', 'Documents'];
        this.history = [];
        this.lastSaved = JSON.stringify(this.patch);
        this.selected = 9;
        this.scopeRow = 9;
        this.selectedStep = 0;
        this.lit = -1;
        this.bar = 0;
        this.gridStart = 0;
        this.partIndex = 0;
    }

    launch() {
        const id = 'melody-studio-' + Date.now();
        const win = this.os.windowManager.createWindow(id, '<span class="mdi mdi-waveform elxa-icon-ui"></span> Melody Studio', `
            <section class="melody-studio">
                <div class="ms-library"><label>Song name <input data-id="name" maxlength="64"></label>
                    ${melodyTool('new','New song','new')}
                    <select data-id="library" aria-label="Open a song"></select>${melodyTool('save','Save song','save')}${melodyTool('undo','Undo','undo','disabled')}
                    <div class="ms-group ms-bars" role="group" aria-label="Bar controls">
                        ${melodyTool('prev','Previous bar','prev')}<select data-id="bar" aria-label="Go to bar"></select>${melodyTool('next','Next bar','next')}
                        ${melodyTool('addBar','Append a bar','plus')}${melodyTool('copyBar','Duplicate selected bar','copy')}${melodyTool('removeBar','Remove selected bar','trash')}
                    </div></div>
                <div class="ms-transport">
                    <div class="ms-group" role="group" aria-label="Playback">
                        ${melodyTool('play','Play song','play')}
                        <label class="ms-loop" title="Loop song"><input data-id="loop" type="checkbox" aria-label="Loop song" checked>${melodyToolbarIcon('loop')}</label>
                        <label class="ms-tempo"><input data-id="tempo" aria-label="Tempo in beats per minute" type="range" min="50" max="240"><output data-id="bpm"></output></label>
                    </div>
                    <div class="ms-group" role="group" aria-label="Instrument parts">
                        <label>Part <select data-id="part"></select></label>
                        ${melodyTool('addPart','Add instrument part','plus')}${melodyTool('removePart','Remove selected part','minus')}
                    </div>
                    <label>Instrument <select data-id="voice"></select></label>
                    <label>Drums <select data-id="kit"></select></label>
                    <button type="button" data-action="merge" aria-pressed="false" title="Join adjacent notes of the same pitch">Merge notes</button>
                    <div class="ms-group ms-views">${melodyTool('settings','Song settings','settings','aria-expanded="false"')}${melodyTool('scope','Oscilloscope','scope','aria-expanded="true"')}</div>
                </div>
                <div class="ms-settings" hidden>
                    <label>Length (bars) <input data-id="length" type="number" min="1" max="64" step="1"></label>
                    <label>Beats per bar <select data-id="beats"></select></label>
                    <label>Steps per beat <select data-id="split"></select></label>
                    <label>Scale <select data-id="scale"><option value="major">Major</option><option value="minor">Minor</option><option value="pentatonic">Pentatonic</option><option value="chromatic">Chromatic</option></select></label>
                    <label>Starting note <select data-id="root"></select></label>
                </div>
                <div class="ms-sequence"><div class="ms-bar-heads" aria-label="Visible bars"></div><div class="ms-ruler" aria-hidden="true"></div>
                    <div class="ms-grid" role="group" aria-label="Note grid. Use arrow keys to move and Space to toggle a note."></div></div>
                <div class="ms-footer"><div class="ms-scope"><div><span class="ms-scope-title">Oscilloscope</span>
                    <strong data-id="readout"></strong><button data-action="octave" aria-pressed="false">×2 frequency</button></div>
                    <canvas width="520" height="66" aria-label="Oscillator waveform over ten milliseconds"></canvas>
                    <small>10 ms</small></div>
                <div class="ms-routing"><div><label>System sound <select data-id="event"><option value="startup">Startup</option><option value="shutdown">Shutdown</option><option value="notification">Notification</option><option value="error">Error</option></select></label>
                    <small data-id="assignment"></small></div>
                    <button data-action="test">Test sound</button><button data-action="assign">Use this sound</button>
                    <button data-action="restore">Restore original</button></div></div>
                <div class="ms-status" role="status">Draw notes or tap the two drum rows. Play the song to hear all parts.</div>
            </section>`, { width: '900px', height: '780px', storeApp: true, beforeClose: () => this.canReplace() });
        this.el = win.querySelector('.melody-studio');
        this.grid = this.el.querySelector('.ms-grid');
        this.sequence = this.grid.parentElement;
        this.gridWidth = this.sequence.clientWidth;
        this.ui = Object.fromEntries([...this.el.querySelectorAll('[data-id]')].map(el => [el.dataset.id, el]));
        for (const [key, label] of Object.entries(MelodySound.voices)) this.ui.voice.add(new Option(label, key));
        for (const kit of Object.keys(MelodySound.kits)) this.ui.kit.add(new Option(kit));
        for (const count of [2,3,4,5,6]) this.ui.beats.add(new Option(count));
        for (const count of [1,2,3,4]) this.ui.split.add(new Option(count));
        for (let midi = 36; midi <= 83; midi++) this.ui.root.add(new Option(MelodySound.midiName(midi),midi));
        this.refreshLibrary();
        this.render();
        this.showAssignment();
        this.bind();
        const observer = new ResizeObserver(() => {
            const width = this.sequence.clientWidth;
            if (!width || width === this.gridWidth) return;
            this.gridWidth = width;
            this.renderBar();
        });
        observer.observe(win);
        const dispose = () => {
            observer.disconnect();
            this.stop();
            this.audition?.stop();
            if (this.testedPatch) MelodySound.stopEvent(this.testedPatch);
            this.os.eventBus.off('window.closed', closed);
            this.os.eventBus.off('login.logout', leave);
            this.os.eventBus.off('system.shutdownConfirmed', leave);
        };
        const closed = data => { if (data.id === id) dispose(); };
        const leave = () => {
            this.leaving = true;
            dispose();
            this.os.windowManager.closeWindow(id);
        };
        this.os.eventBus.on('window.closed', closed);
        this.os.eventBus.on('login.logout', leave);
        this.os.eventBus.on('system.shutdownConfirmed', leave);
        return id;
    }

    button(action) { return this.el.querySelector('[data-action="' + action + '"]'); }
    status(message) { this.el.querySelector('.ms-status').textContent = message; }
    canReplace() {
        return this.leaving || JSON.stringify(this.patch) === this.lastSaved || window.confirm('Discard unsaved changes to this song?');
    }
    remember(edit) {
        this.history.push({bar: this.bar, part: this.partIndex, edit, snapshot: edit ? null : JSON.stringify(this.patch)});
        if (this.history.length > 48) this.history.shift();
        this.button('undo').disabled = false;
    }
    refreshLibrary() {
        const select = this.ui.library;
        select.replaceChildren(new Option('Open song…', ''), new Option('ElxaOS startup chime', 'factory'));
        for (const file of this.os.fileSystem.listContents(this.path)) {
            if (file.type === 'file' && file.name.endsWith('.melody')) select.add(new Option(file.name.slice(0,-7), 'file/' + file.name));
        }
    }
    open(value) {
        this.ui.library.value = '';
        if (!value || !this.canReplace()) return;
        let patch;
        const filename = value.startsWith('file/') ? value.slice(5) : null;
        if (filename) {
            try { patch = JSON.parse(this.os.fileSystem.getFile(this.path, filename)?.content); } catch {}
            if (!MelodySound.valid(patch)) { this.status('This file does not contain a readable Melody Studio song.'); return; }
        } else patch = MelodySound.starter(value === 'new');
        this.stop();
        this.patch = MelodySound.upgrade(patch);
        this.bar = this.partIndex = 0;
        this.ui.loop.checked = value === 'factory' || patch.version === 1;
        this.filename = filename;
        this.savedContent = filename ? this.os.fileSystem.getFile(this.path, filename).content : null;
        this.history = [];
        this.lastSaved = JSON.stringify(this.patch);
        this.render();
        this.status('Opened ' + patch.name + '.');
        if (value === 'new') { this.ui.name.focus(); this.ui.name.select(); }
    }
    save() {
        if (!this.patch.name.trim()) { this.ui.name.focus(); this.status('Give your song a name first.'); return; }
        const filename = this.patch.name.trim().replace(/[<>:"/\\|?*]/g, '_') + '.melody';
        const fs = this.os.fileSystem;
        const existing = fs.getFile(this.path, filename);
        if (existing && existing.type !== 'file') { this.status('A folder already uses that name.'); return; }
        if (existing && (filename !== this.filename || existing.content !== this.savedContent)
            && !window.confirm('Replace the saved copy of this song?')) return;
        const content = JSON.stringify(this.patch);
        const saved = existing ? fs.updateFileContent(this.path, filename, content) : fs.createFile(this.path, filename, content, 'melody');
        if (!saved) { this.status('Could not save to Documents.'); return; }
        this.lastSaved = this.savedContent = content;
        this.filename = filename;
        this.refreshLibrary();
        this.status('Saved ' + filename + ' in ' + this.path[this.path.length - 1] + '.');
    }

    makeGrid(count) {
        const ruler = this.el.querySelector('.ms-ruler');
        ruler.replaceChildren();
        this.grid.replaceChildren();
        this.el.style.setProperty('--ms-steps',count);
        ruler.append(document.createElement('span'));
        this.columns = [];
        this.cells = [];
        for (let s = 0; s < count; s++) {
            const mark = document.createElement('span');
            ruler.append(mark);
            this.columns.push(mark);
            this.cells.push([]);
        }
        const pitchCount = MelodySound.pitches.length;
        const rowOrder = [...MelodySound.pitches.keys()].reverse().concat([pitchCount + 1, pitchCount]);
        const colors = ['#ffc765','#ff9c72','#e78cbe','#c6a0ff','#9aaaff','#70cedc','#7ce0b6'];
        for (const [index, row] of rowOrder.entries()) {
            const strip = document.createElement('div');
            strip.dataset.index = index;
            strip.dataset.row = row;
            strip.className = 'ms-row' + (row >= pitchCount ? ' ms-drum' : '');
            strip.style.setProperty('--note', row >= pitchCount ? '#f3a869' : colors[row % 7]);
            const label = document.createElement('span');
            label.className = 'ms-row-label';
            label.dataset.rowLabel = row;
            strip.append(label);
            for (let step = 0; step < count; step++) {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.className = 'ms-cell';
                cell.dataset.row = row;
                cell.dataset.step = step;
                cell.tabIndex = -1;
                strip.append(cell);
                this.cells[step][row] = cell;
            }
            this.grid.append(strip);
        }
    }
    rowName(row) {
        if (row >= MelodySound.pitches.length) {
            const labels = { Electronic: ['Kick','Tick'], Kit: ['Kick','Snare'], Blocks: ['Low','High'], Conga: ['Low','Slap'] };
            return labels[this.patch.kit][row-MelodySound.pitches.length];
        }
        return MelodySound.noteName(row, this.patch);
    }
    get barSize() { return this.patch.beats * this.patch.split; }
    get barCount() { return this.patch.cells.length / this.barSize; }
    get barsPerPage() {
        const available = Math.max(1,this.gridWidth - 48);
        return Math.min(Math.max(1,Math.floor(64 / this.barSize)),Math.max(1,Math.round(available / (25 * this.barSize))));
    }
    get part() { return this.partIndex ? this.patch.parts[this.partIndex - 1] : this.patch; }
    lane(row) { return row < MelodySound.pitches.length ? this.part.cells : this.patch.cells; }

    render() {
        this.setMergeMode(false);
        this.partIndex = Math.min(this.partIndex,this.patch.parts.length);
        this.bar = Math.min(this.bar,this.barCount - 1);
        this.ui.name.value = this.patch.name;
        this.ui.voice.value = this.part.voice;
        this.ui.length.value = this.barCount;
        for (const key of ['scale','root','kit','beats','split']) this.ui[key].value = this.patch[key];
        this.ui.part.replaceChildren(...[this.patch,...this.patch.parts].map((part,i) => new Option((i+1) + ' · ' + MelodySound.voices[part.voice],i)));
        this.ui.part.value = this.partIndex;
        this.button('addPart').disabled = this.patch.parts.length + 1 >= MelodySound.maxParts;
        this.button('removePart').disabled = this.patch.parts.length === 0;
        this.ui.bar.replaceChildren(...Array.from({length:this.barCount}, (_,i)=>new Option('Bar ' + (i+1) + ' of ' + this.barCount,i)));
        this.ui.tempo.value = this.patch.tempo;
        this.ui.bpm.value = this.patch.tempo + ' BPM';
        this.button('undo').disabled = !this.history.length;
        this.button('octave').setAttribute('aria-pressed', this.patch.octave === 2);
        this.renderBar();
        this.drawScope();
    }
    markBar() {
        this.ui.bar.value = this.bar;
        this.button('prev').disabled = this.bar === 0;
        this.button('next').disabled = this.bar + 1 === this.barCount;
        this.button('removeBar').disabled = this.barCount === 1;
        this.button('addBar').disabled = this.button('copyBar').disabled = this.barCount === MelodySound.maxBars;
        for (const head of this.heads.children) {
            if (head.dataset.bar !== undefined) head.setAttribute('aria-pressed', +head.dataset.bar === this.bar);
        }
        const section = this.patch.cells.length > 16;
        this.button('test').textContent = section ? 'Test bar ' + (this.bar+1) : 'Test sound';
        this.button('assign').textContent = section ? 'Use bar ' + (this.bar+1) : 'Use this sound';
    }
    renderBar() {
        const capacity = this.barsPerPage;
        const firstBar = Math.floor(this.bar / capacity) * capacity;
        const start = firstBar * this.barSize;
        const bars = Math.min(capacity,this.barCount-firstBar);
        const count = bars * this.barSize;
        const block = Math.max(16,Math.min(26,Math.floor((this.gridWidth - 48) / (capacity * this.barSize)) - 2));
        this.el.style.setProperty('--ms-block',block+'px');
        this.light(-1);
        const focused = this.grid.contains(document.activeElement);
        this.gridStart = start;
        if (this.cells?.length !== count) this.makeGrid(count);
        this.selectedStep = (this.bar-firstBar)*this.barSize + this.selectedStep % this.barSize;
        this.heads = this.el.querySelector('.ms-bar-heads');
        this.heads.replaceChildren(document.createElement('span'));
        for (let i = firstBar; i < firstBar+bars; i++) {
            const head = document.createElement('button');
            head.type = 'button';
            head.dataset.bar = i;
            head.textContent = 'Bar ' + (i+1);
            head.style.gridColumn = 'span ' + this.barSize;
            this.heads.append(head);
        }
        for (const label of this.grid.querySelectorAll('[data-row-label]')) label.textContent = this.rowName(+label.dataset.rowLabel);
        this.columns.forEach((mark,i) => {
            mark.textContent = i % this.patch.split === 0 ? String(1 + Math.floor(i % this.barSize / this.patch.split)) : '·';
        });
        const otherParts = [this.patch,...this.patch.parts].filter(part=>part !== this.part);
        this.cells.forEach((col, step) => col.forEach((cell, row) => {
            const bar = firstBar + Math.floor(step / this.barSize);
            cell.setAttribute('aria-label', this.rowName(row) + ', bar ' + (bar+1) + ', step ' + (step % this.barSize+1));
            const lane = this.lane(row);
            const left = lane[start+step][row] < 0, right = lane[start+step+1]?.[row] < 0;
            cell.setAttribute('aria-pressed', Boolean(lane[start+step][row]));
            cell.classList.toggle('ms-tied-left', left);
            cell.classList.toggle('ms-tied-right', right);
            cell.classList.toggle('ms-merge-start', this.mergeStart?.step === start+step && this.mergeStart.row === row);
            const other = row < MelodySound.pitches.length && otherParts.some(part=>part.cells[start+step][row]);
            cell.classList.toggle('ms-other',other);
            if (left || right) cell.title = 'Held note · Double-click or press U to unmerge';
            else if (other) cell.title = 'Another part also plays here';
            else cell.removeAttribute('title');
            cell.tabIndex = step === this.selectedStep && row === this.selected ? 0 : -1;
            cell.classList.toggle('ms-beat',step % this.patch.split === 0);
            cell.classList.toggle('ms-downbeat',step % this.barSize === 0);
        }));
        this.markBar();
        if (focused) this.cells[this.selectedStep][this.selected].focus({preventScroll:true});
    }
    drawScope() {
        const row = this.scopeRow;
        const hz = MelodySound.frequency(row, this.patch);
        this.ui.readout.textContent = this.rowName(row) + ' · ' + (+hz.toFixed(1)) + ' Hz';
        const canvas = this.el.querySelector('canvas');
        if (canvas.parentElement.hidden) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.beginPath();
        for (let x = 0; x < canvas.width; x++) {
            const y = 33 - MelodySound.sample(this.part.voice, x / canvas.width * .01 * hz) * 24;
            if (x === 0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        }
        ctx.strokeStyle = '#9af5ad';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    selectCell(step, row) {
        this.cells[this.selectedStep][this.selected].tabIndex = -1;
        this.selected = row;
        this.selectedStep = step;
        this.cells[step][row].tabIndex = 0;
        const bar = Math.floor((this.gridStart + step) / this.barSize);
        if (this.bar !== bar) { this.bar = bar; this.markBar(); }
        if (row < MelodySound.pitches.length) { this.scopeRow = row; this.drawScope(); }
    }
    writeNote(step,row,enabled,changes) {
        const absolute = this.gridStart + step;
        const col = this.lane(row)[absolute];
        if (Boolean(col[row]) === enabled || this.isHeld(absolute,row)) return false;
        changes.push({step:absolute,row,value:col[row]});
        col[row] = enabled ? 1 : 0;
        this.cells[step][row].setAttribute('aria-pressed',enabled);
        return true;
    }
    edit(cell, enabled, changes) {
        const row = +cell.dataset.row, step = +cell.dataset.step;
        this.selectCell(step,row);
        if (this.writeNote(step,row,enabled,changes) && enabled && !this.transport) this.previewNote(row);
    }
    previewNote(row) {
        this.audition?.stop();
        try { this.audition = MelodySound.output(); }
        catch { this.status('Audio playback is unavailable in this browser.'); return; }
        this.audition.note(this.patch, row, this.audition.ctx.currentTime, .22,this.part.voice);
        this.audition.finish();
    }

    isHeld(step, row) {
        const lane = this.lane(row);
        return lane[step][row] < 0 || lane[step+1]?.[row] < 0;
    }

    setMergeMode(active) {
        this.mergeMode = active;
        this.mergeStart = null;
        this.button('merge').setAttribute('aria-pressed', String(active));
        this.grid.querySelector('.ms-merge-start')?.classList.remove('ms-merge-start');
    }

    mergeAt(step, row) {
        const lane = this.lane(row);
        if (row >= MelodySound.pitches.length || !lane[step][row]) {
            this.status('Choose a filled instrument note. Drum hits play separately.');
            return;
        }
        if (!this.mergeStart) {
            this.mergeStart = {step, row};
            this.cells[step-this.gridStart][row].classList.add('ms-merge-start');
            this.status('Now click the last note to join. Every step between them must be filled on this row.');
            return;
        }
        const first = Math.min(this.mergeStart.step,step), last = Math.max(this.mergeStart.step,step);
        if (row !== this.mergeStart.row || first === last) {
            this.status('Choose another filled note on the same row.');
            return;
        }
        const changes = [];
        for (let i = first + 1; i <= last; i++) {
            if (!lane[i][row]) { this.status('There’s a rest between those notes. Choose a closer note.'); return; }
            if (lane[i][row] > 0) changes.push({step:i, row, value:lane[i][row]});
        }
        this.applyTie(changes,row);
        this.status('Held note. Double-click it or press U to unmerge.');
    }

    unmergeAt(step, row) {
        if (!this.isHeld(step,row)) return;
        const lane = this.lane(row);
        while (lane[step][row] < 0) step--;
        const changes = [];
        while (lane[++step]?.[row] < 0) changes.push({step, row, value:lane[step][row]});
        this.applyTie(changes,row);
        this.status('Restored the individual notes.');
    }

    applyTie(changes, row) {
        if (changes.length) {
            this.remember(changes);
            const lane = this.lane(row);
            for (const change of changes) lane[change.step][row] = -change.value;
        }
        this.setMergeMode(false);
        this.renderBar();
    }

    bind() {
        let stroke;
        this.grid.onpointerdown = e => {
            const cell = e.target.closest('.ms-cell');
            if (!cell || e.button !== 0 || stroke) return;
            const step = +cell.dataset.step, row = +cell.dataset.row;
            if (this.mergeMode || this.isHeld(this.gridStart+step,row)) {
                this.selectCell(step,row);
                if (!this.mergeMode) this.status('Double-click this held note or press U to unmerge.');
                return;
            }
            e.preventDefault();
            cell.focus({preventScroll:true});
            stroke = { id: e.pointerId, enabled: cell.getAttribute('aria-pressed') !== 'true', changes: [] };
            this.drawing = true;
            this.grid.setPointerCapture(e.pointerId);
            this.remember(stroke.changes);
            this.edit(cell, stroke.enabled, stroke.changes);
        };
        this.grid.onpointermove = e => {
            if (!stroke || stroke.id !== e.pointerId) return;
            const cell = document.elementFromPoint(e.clientX,e.clientY)?.closest('.ms-cell');
            if (!cell || !this.grid.contains(cell)) return;
            const start = this.cells[this.selectedStep][this.selected];
            if (cell === start) return;
            // Fill in steps skipped by a fast pointer, treating the stroke as one undo.
            const x = this.selectedStep, y = +start.parentElement.dataset.index;
            const dx = +cell.dataset.step - x, dy = +cell.parentElement.dataset.index - y;
            const distance = Math.max(Math.abs(dx), Math.abs(dy));
            for (let i = 1; i < distance; i++) {
                const step = x + Math.round(dx * i / distance);
                const strip = this.grid.children[y + Math.round(dy * i / distance)];
                const row = +strip.dataset.row;
                this.writeNote(step,row,stroke.enabled,stroke.changes);
            }
            this.edit(cell, stroke.enabled,stroke.changes);
        };
        this.grid.onlostpointercapture = () => { stroke = null; this.drawing = false; };
        this.grid.onclick = e => {
            const cell = e.target.closest('.ms-cell');
            if (!cell) return;
            const step = +cell.dataset.step, row = +cell.dataset.row;
            if (this.mergeMode) {
                this.selectCell(step,row);
                this.mergeAt(this.gridStart+step,row);
            } else if (e.detail === 0 && !this.isHeld(this.gridStart+step,row)) {
                const changes = [];
                this.remember(changes);
                this.edit(cell,cell.getAttribute('aria-pressed') !== 'true',changes);
            }
        };
        this.grid.ondblclick = e => {
            const cell = e.target.closest('.ms-cell');
            if (cell) this.unmergeAt(this.gridStart + +cell.dataset.step,+cell.dataset.row);
        };
        this.grid.onkeydown = e => {
            const cell = e.target.closest('.ms-cell');
            if (cell && e.key.toLowerCase() === 'u' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                this.unmergeAt(this.gridStart + +cell.dataset.step,+cell.dataset.row);
                return;
            }
            if (!cell || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
            e.preventDefault();
            const next = e.key === 'ArrowLeft' ? cell.previousElementSibling : e.key === 'ArrowRight' ? cell.nextElementSibling
                : (e.key === 'ArrowUp' ? cell.parentElement.previousElementSibling : cell.parentElement.nextElementSibling)?.children[+cell.dataset.step + 1];
            if (next?.matches('.ms-cell')) { this.selectCell(+next.dataset.step,+next.dataset.row); next.focus(); }
            else if ((e.key === 'ArrowLeft' && this.bar > 0) || (e.key === 'ArrowRight' && this.bar+1 < this.barCount)) {
                const left = e.key === 'ArrowLeft';
                this.goToBar(this.bar + (left ? -1 : 1));
                this.selectCell(left ? this.cells.length-1 : 0,+cell.dataset.row);
                this.cells[this.selectedStep][this.selected].focus();
            }
        };
        let editingName = false;
        this.ui.name.oninput = () => {
            if (!editingName) this.remember();
            editingName = true;
            this.patch.name = this.ui.name.value;
        };
        this.ui.name.onblur = () => { editingName = false; };
        this.ui.library.onfocus = () => this.refreshLibrary();
        this.ui.library.onchange = () => this.open(this.ui.library.value);
        this.ui.bar.onchange = () => this.goToBar(+this.ui.bar.value);
        this.ui.part.onchange = () => { this.partIndex = +this.ui.part.value; this.render(); };
        this.ui.voice.onchange = () => {
            this.remember(); this.part.voice = this.ui.voice.value; this.render();
            if (!this.transport) this.previewNote(this.scopeRow);
        };
        this.ui.kit.onchange = () => {
            this.remember(); this.patch.kit = this.ui.kit.value;
            if (!this.transport) this.previewNote(MelodySound.pitches.length + 1);
        };
        for (const key of ['beats','split']) this.ui[key].onchange = () => this.changeRhythm(key,+this.ui[key].value);
        this.ui.length.onchange = () => this.resizeSong(this.ui.length.valueAsNumber);
        for (const key of ['root','scale']) this.ui[key].onchange = () => {
            this.remember();
            this.patch[key] = key === 'root' ? +this.ui.root.value : this.ui.scale.value;
            this.render();
            if (!this.transport) this.previewNote(this.scopeRow);
        };
        this.ui.tempo.oninput = () => { this.ui.bpm.value = this.ui.tempo.value + ' BPM'; };
        this.ui.tempo.onchange = () => { this.remember(); this.patch.tempo = +this.ui.tempo.value; };
        this.ui.event.onchange = () => this.showAssignment();
        this.el.addEventListener('click', e => {
            const header = e.target.closest('.ms-bar-heads [data-bar]');
            if (header) { this.goToBar(+header.dataset.bar); return; }
            const action = e.target.closest('[data-action]')?.dataset.action;
            if (!action) return;
            if (action === 'merge') {
                this.setMergeMode(!this.mergeMode);
                this.status(this.mergeMode ? 'Click the first and last notes to hold together on one row.' : 'Draw notes or tap the drum rows.');
            }
            if (action === 'play') { if (this.transport) this.stop(); else this.play(); }
            if (action === 'save') this.save();
            if (action === 'new') this.open('new');
            if (action === 'prev' || action === 'next') this.goToBar(this.bar + (action === 'prev' ? -1 : 1));
            if (['addBar','copyBar','removeBar'].includes(action)) this.changeBar(action);
            if (action === 'addPart' || action === 'removePart') this.changePart(action);
            if (action === 'settings') {
                const panel = this.el.querySelector('.ms-settings');
                panel.hidden = !panel.hidden;
                this.button('settings').setAttribute('aria-expanded',!panel.hidden);
            }
            if (action === 'undo' && this.history.length) {
                this.stop();
                const entry = this.history.pop();
                this.bar = entry.bar;
                this.partIndex = entry.part;
                if (entry.edit) {
                    for (const {step,row,value} of entry.edit) this.lane(row)[step][row] = value;
                } else this.patch = JSON.parse(entry.snapshot);
                this.render();
            }
            if (action === 'scope') {
                const scope = this.el.querySelector('.ms-scope');
                scope.hidden = !scope.hidden;
                this.button('scope').setAttribute('aria-expanded', !scope.hidden);
                this.drawScope();
            }
            if (action === 'octave') {
                this.remember(); this.patch.octave = this.patch.octave === 1 ? 2 : 1; this.render();
                if (!this.transport) this.previewNote(this.scopeRow);
            }
            if (['test','assign','restore'].includes(action)) this.route(action);
        });
    }

    goToBar(bar) {
        this.stop();
        this.bar = bar;
        this.renderBar();
    }
    changeBar(action) {
        this.stop();
        this.remember();
        const size = this.barSize;
        const insertAt = action === 'addBar' ? this.barCount : this.bar + 1;
        for (const part of [this.patch,...this.patch.parts]) {
            if (action === 'removeBar') {
                part.cells.splice(this.bar * size,size);
                this.startColumn(part.cells,this.bar * size);
            }
            else {
                const columns = action === 'copyBar' ? part.cells.slice(this.bar * size,(this.bar+1) * size).map(col=>col.slice())
                    : MelodySound.blankCells(size,part.cells[0].length);
                this.startColumn(columns,0);
                this.startColumn(part.cells,insertAt * size);
                part.cells.splice(insertAt * size,0,...columns);
            }
        }
        this.bar = action === 'removeBar' ? Math.min(this.bar,this.barCount-1) : insertAt;
        this.render();
    }
    // A copied or newly exposed bar needs an attack when its original start was a continuation.
    startColumn(cells, step) {
        if (cells[step]) cells[step] = cells[step].map(Math.abs);
    }
    changePart(action) {
        this.stop();
        this.remember();
        if (action === 'addPart') {
            const used = new Set([this.patch,...this.patch.parts].map(part=>part.voice));
            const voice = ['piano','strings','bass','flute','marimba'].find(v=>!used.has(v));
            this.patch.parts.push({voice,cells:MelodySound.blankCells(this.patch.cells.length,MelodySound.pitches.length)});
            this.partIndex = this.patch.parts.length;
        } else if (this.partIndex) {
            this.patch.parts.splice(this.partIndex-1,1);
            this.partIndex--;
        } else {
            const next = this.patch.parts.shift();
            this.patch.voice = next.voice;
            next.cells.forEach((col,i)=>this.patch.cells[i].splice(0,col.length,...col));
        }
        this.render();
    }
    changeRhythm(key,value) {
        const size = key === 'beats' ? value * this.patch.split : this.patch.beats * value;
        const bars = Math.ceil(this.patch.cells.length / size);
        if (bars > MelodySound.maxBars) {
            this.ui[key].value = this.patch[key];
            this.status('This setting would take more than ' + MelodySound.maxBars + ' bars.'); return;
        }
        this.stop();
        this.remember();
        const firstStep = this.bar * this.barSize;
        this.patch[key] = value;
        for (const part of [this.patch,...this.patch.parts]) {
            const padding = bars * size - part.cells.length;
            part.cells.push(...MelodySound.blankCells(padding,part.cells[0].length));
        }
        this.bar = Math.floor(firstStep / size);
        this.render();
        this.status('Notes keep their order on the new grid.');
    }
    resizeSong(bars) {
        if (!Number.isInteger(bars) || bars < 1 || bars > MelodySound.maxBars) {
            this.ui.length.value = this.barCount;
            this.status('Choose a length from 1 to ' + MelodySound.maxBars + ' bars.');
            return;
        }
        if (bars === this.barCount) return;
        const length = bars * this.barSize;
        const parts = [this.patch,...this.patch.parts];
        if (bars < this.barCount && parts.some(part=>part.cells.slice(length).some(col=>col.some(Boolean)))
            && !window.confirm('Remove the notes after bar ' + bars + '? You can undo this change.')) {
            this.ui.length.value = this.barCount;
            return;
        }
        this.stop();
        this.remember();
        for (const part of parts) {
            if (length < part.cells.length) part.cells.length = length;
            else part.cells.push(...MelodySound.blankCells(length-part.cells.length,part.cells[0].length));
        }
        this.render();
    }

    play() {
        this.tail?.stop();
        this.tail = null;
        this.audition?.stop();
        let out;
        try { out = MelodySound.output(); }
        catch { this.status('Audio playback is unavailable in this browser.'); return; }
        this.transport = out;
        if (this.os.musicService?.isPlaying()) this.os.musicService.togglePlay();
        this.setPlaying(true);
        let step = 0, at = out.ctx.currentTime + .025;
        const length = this.patch.cells.length;
        const upcoming = [];
        const tick = () => {
            const now = out.ctx.currentTime, beat = MelodySound.duration(this.patch);
            // Skip missed steps when a background tab resumes.
            if (step < length && at < now - beat) {
                const missed = Math.ceil((now - at) / beat);
                step += missed;
                if (this.ui.loop.checked) step %= length;
                at += missed * beat;
            }
            while (at < now + .09 && step < length) {
                MelodySound.column(out, this.patch, step, Math.max(now, at));
                upcoming.push({ step, at });
                step++;
                if (step === length && this.ui.loop.checked) step = 0;
                at += beat;
            }
            while (upcoming.length && upcoming[0].at <= now) {
                const playing = upcoming.shift().step;
                const bar = Math.floor(playing / this.barSize);
                if (bar !== this.bar && !this.drawing) {
                    this.bar = bar;
                    if (playing < this.gridStart || playing >= this.gridStart+this.cells.length) this.renderBar();
                    else this.markBar();
                }
                const visible = playing - this.gridStart;
                this.light(visible >= 0 && visible < this.cells.length ? visible : -1);
            }
            if (step >= length && now >= at) {
                out.finish();
                this.tail = out;
                this.transport = null;
                this.stop(false);
            }
        };
        tick();
        this.timer = setInterval(tick, 35);
    }
    light(step) {
        if (step === this.lit) return;
        for (const [i, on] of [[this.lit,false],[step,true]]) {
            if (i < 0) continue;
            this.columns[i].classList.toggle('ms-lit',on);
            this.cells[i].forEach(cell => cell.classList.toggle('ms-lit',on));
        }
        this.lit = step;
    }
    stop(cutTail = true) {
        clearInterval(this.timer);
        if (cutTail) { this.tail?.stop(); this.tail = null; }
        this.transport?.stop();
        this.transport = null;
        this.light(-1);
        this.setPlaying(false);
    }
    setPlaying(playing) {
        const button = this.button('play');
        const label = playing ? 'Stop playback' : 'Play song';
        if (button.title === label) return;
        button.title = label;
        button.setAttribute('aria-label',label);
        button.innerHTML = melodyToolbarIcon(playing ? 'stop' : 'play');
    }
    showAssignment() {
        const event = this.ui.event.value;
        const assigned = MelodySound.assigned(event);
        this.ui.assignment.textContent = (MelodySound.isComputerSound(event) ? 'This computer' : 'This player') + ' · ' + (assigned?.name || MelodySound.defaults[event]);
        this.button('restore').disabled = !assigned;
    }
    route(action) {
        const event = this.ui.event.value;
        const start = this.patch.cells.length > 16 ? this.bar * this.barSize : 0;
        const end = this.patch.cells.length > 16 ? start + this.barSize : this.patch.cells.length;
        const sound = { ...this.patch, cells: this.patch.cells.slice(start,end),
            parts: this.patch.parts.map(part=>({...part,cells:part.cells.slice(start,end)})) };
        for (const part of [sound,...sound.parts]) this.startColumn(part.cells,0);
        if (action !== 'restore' && ![sound,...sound.parts].some(part=>part.cells.some(col => col.some(Boolean)))) {
            this.status('Add a note or drum hit first.'); return;
        }
        this.stop();
        if (action === 'test') {
            const enabled = this.os.bootSystem.biosSettings;
            if (!enabled.soundEnabled || (event === 'startup' && !enabled.startupSoundEnabled)) {
                this.status('This system sound is muted in BIOS.'); return;
            }
            if (event === 'shutdown' && !this.os.shutdownManager.shutdownSoundEnabled) {
                this.status('The shutdown sound is disabled.'); return;
            }
            this.testedPatch = sound;
            if (event === 'notification') this.os.notificationService.previewSound(sound);
            else if (event === 'error') ElxaUI.showMessage('Melody Studio • Test error', 'error', sound);
            else if (event === 'shutdown') this.os.shutdownManager.playShutdownSound(sound);
            else this.os.bootSystem.playStartupSound(sound);
            this.status('Testing ' + event + '.');
        } else {
            if (action === 'assign' && !this.patch.name.trim()) { this.status('Give your song a name first.'); return; }
            try { MelodySound.assign(event, action === 'restore' ? null : sound); }
            catch (err) { this.status('Could not update this sound. ' + err.message); return; }
            this.showAssignment();
            this.status(action === 'restore' ? 'Original ' + event + ' sound restored.' : 'Assigned this version to ' + event + '.');
        }
    }
}
