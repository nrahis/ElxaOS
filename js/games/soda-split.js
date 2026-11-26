class SodaSplit {
    static milestones = [
        [2, 'A perfect square!', '2 × 2 = 4'],
        [4, 'A square of squares!', '4 × 4 = 16'],
        [6, 'A whole chessboard!', '8 × 8 = 64'],
        [8, 'One byte!', '8 bits have 256 possible patterns.'],
        [10, 'Past a thousand!'], [11, 'Hello, 2048!'],
        [20, 'Past a million!'], [30, 'Past a billion!'], [40, 'Past a trillion!'],
        [50, 'Past a quadrillion!'], [60, 'Past a quintillion!'], [333, 'Bigger than a googol!']
    ];

    static latestDiscovery(power) {
        const named = this.milestones.findLast(entry => entry[0] <= power);
        const digits = Math.floor(power * Math.log10(2)) + 1;
        const hundreds = Math.floor(digits / 100) * 100;
        const digitPower = Math.ceil((hundreds - 1) / Math.log10(2));
        if (hundreds && digitPower > (named?.[0] ?? 0)) {
            return [digitPower, hundreds.toLocaleString() + ' digits!'];
        }
        return named;
    }

    constructor(windowManager) {
        this.wm = windowManager;
        this.id = 'soda-split-game';
        this.courses = [
            { name: 'Strawberry Springs', seed: 2, goal: 32, rows: ['one', 'fork', 'pair', 'one', 'narrow', 'pair'], seconds: 2.85 },
            { name: 'Lemon Lagoon', seed: 32, goal: 256, rows: ['pair', 'narrow', 'fork', 'one', 'fork', 'pair', 'narrow'], seconds: 2.55 },
            { name: 'Blueberry Bluff', seed: 256, goal: 2048, rows: ['one', 'fork', 'pair', 'narrow', 'fork', 'narrow', 'one'], seconds: 2.25 }
        ];
        this.infinityStage = this.courses.length;
    }

    get endless() { return this.stage === this.infinityStage; }

    nextGate(index) {
        // Every four gates contain at least one double and one barrier.
        const pickup = index % 4 === 0 || (index % 4 !== 2 && Math.random() < 0.5);
        if (pickup) return Math.random() < 0.5 ? 'one' : 'pair';
        return Math.random() < 0.5 ? 'fork' : 'narrow';
    }

    loadInfinity() {
        try {
            const run = JSON.parse(localStorage.getItem(this.key + ':infinity'));
            if (run && Number.isSafeInteger(run.gates) && run.gates >= 0 &&
                Number.isSafeInteger(run.power) && run.power >= 11 && run.power - 11 <= run.gates &&
                typeof run.split === 'boolean' && Array.isArray(run.rows) && run.rows.length === 6 &&
                run.rows.every(kind => ['one', 'pair', 'fork', 'narrow'].includes(kind))) return run;
        } catch { /* A fresh runway also works offline without storage. */ }
        return { gates: 0, power: 11, split: false, rows: Array.from({length: 6}, (_, i) => this.nextGate(i)) };
    }

    launch() {
        if (this.wm.windows.has(this.id)) {
            this.wm.showWindow(this.id);
            this.wm.focusWindow(this.id);
            return this.id;
        }
        this.stage = 0;
        this.best = 2;
        this.unlocked = 0;
        const username = elxaOS.loginService?.getCurrentUser()?.username || 'guest';
        this.key = 'elxaOS-soda-split:' + username;
        this.run = this.loadInfinity();
        this.soundOn = false;
        try {
            this.soundOn = localStorage.getItem(this.key + ':bloop') === 'on';
            const saved = JSON.parse(localStorage.getItem(this.key));
            if (Number.isInteger(saved?.unlocked)) this.unlocked = Math.max(0, Math.min(2, saved.unlocked));
            if (Number.isInteger(Math.log2(saved?.best)) && saved.best <= 2048 && saved.best >= 2) this.best = saved.best;
        } catch { /* Storage is optional. */ }
        this.stage = this.unlocked;
        this.controller = new AbortController();
        const win = this.wm.createWindow(this.id, 'Soda Split 2048', `
            <section class="soda-game" aria-label="Soda Split 2048" tabindex="-1">
                <header class="soda-header"><div class="soda-marquee"><div class="soda-brand">Soda <i>Split</i> <b>2048</b></div>
                    <div class="soda-discovery" role="status" hidden><strong></strong><span></span></div></div>
                    <div class="soda-best">Best jelly <strong></strong></div></header>
                <div class="soda-stage">
                    <canvas width="760" height="446" aria-label="Jelly cubes on a three-lane candy runway"></canvas>
                    <div class="soda-hud"><label>Course <select aria-label="Choose course"></select></label>
                        <div class="soda-tools"><button class="soda-sound" aria-label="Merge sounds"></button>
                            <button class="soda-pause" aria-label="Pause run">Ⅱ</button></div></div>
                    <div class="soda-overlay"><div class="soda-card"><h2></h2><p></p>
                        <button class="soda-go"></button></div></div>
                </div>
                <div class="soda-progress" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="100"><i></i></div>
                <div class="soda-odometer" hidden></div>
                <footer><div class="soda-math" role="status"></div><button class="soda-toggle"></button></footer>
            </section>`, { width: '692px', height: '555px', x: '120px', y: '58px',
                beforeClose: () => {
                    cancelAnimationFrame(this.frame);
                    this.controller.abort();
                    return true;
                }
            });
        this.root = win.querySelector('.soda-game');
        const find = s => this.root.querySelector(s);
        this.scene = new SodaSplitScene(find('canvas'));
        this.select = find('select');
        this.courses.forEach((c, i) => this.select.add(new Option(c.name, i)));
        this.select.add(new Option('∞ Infinity Mode', this.infinityStage));
        this.overlay = find('.soda-overlay');
        this.heading = find('h2');
        this.copy = find('.soda-card p');
        this.go = find('.soda-go');
        this.toggle = find('.soda-toggle');
        this.pauseButton = find('.soda-pause');
        this.banner = find('.soda-discovery');
        this.soundButton = find('.soda-sound');
        this.soundButton.onclick = () => {
            this.soundOn = !this.soundOn;
            try { localStorage.setItem(this.key + ':bloop', this.soundOn ? 'on' : 'off'); } catch { /* Session preference. */ }
            this.syncControls();
            if (this.soundOn) this.bloop();
            if (this.state === 'running') this.root.focus({ preventScroll: true });
        };
        this.math = find('.soda-math');
        this.bestText = find('.soda-best strong');
        this.progress = find('.soda-progress');
        this.odometer = find('.soda-odometer');
        this.bar = this.progress.firstElementChild;
        this.select.onchange = () => { this.stage = Number(this.select.value); this.reset(); };
        this.go.onclick = () => this.advance();
        this.toggle.onclick = () => this.form(!this.split);
        this.pauseButton.onclick = () => this.pause();
        const canvas = this.scene.canvas;
        canvas.onpointerdown = e => {
            if (this.state !== 'running' || !e.isPrimary || e.button !== 0) return;
            this.root.focus({ preventScroll: true });
            this.touchX = e.clientX;
            canvas.setPointerCapture(e.pointerId);
        };
        canvas.onpointercancel = () => { this.touchX = null; };
        canvas.onpointerup = e => {
            if (!e.isPrimary || this.touchX == null) return;
            const dx = e.clientX - this.touchX;
            this.touchX = null;
            this.form(Math.abs(dx) < 20 ? !this.split : dx < 0);
        };
        this.root.onkeydown = e => {
            if (e.target === this.select || e.target === this.soundButton || e.repeat) return;
            if (this.state !== 'running') return;
            if (['ArrowLeft', 'ArrowRight', ' ', 'Escape'].includes(e.key)) {
                e.preventDefault();
                if (e.key === 'Escape') this.pause();
                else this.form(e.key === ' ' ? !this.split : e.key === 'ArrowLeft');
            }
        };
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.pause();
        }, { signal: this.controller.signal });
        this.tick = this.tick.bind(this);
        this.reset();
        return this.id;
    }

    reset() {
        this.course = this.endless ? { name: 'Infinity Mode', rows: this.run.rows, seconds: 2.5 } : this.courses[this.stage];
        this.row = 0;
        this.distance = -1.35;
        this.power = this.endless ? this.run.power : Math.log2(this.course.seed);
        this.split = this.endless && this.run.split;
        this.spread = this.split ? 1 : 0;
        this.bounce = 0;
        this.mergeTime = 0;
        this.bannerTime = 0;
        this.banner.hidden = true;
        this.touchX = null;
        this.state = 'ready';
        this.select.value = this.stage;
        this.progress.hidden = this.endless;
        this.odometer.hidden = !this.endless;
        this.scene.setSky(this.stage);
        if (this.endless) {
            this.showGateCount();
            this.note('Your jelly: ' + SodaSplitScene.label(this.power));
            this.panel('∞ Infinity Mode', 'Keep doubling past 2048. Tap or press Space to split and join. Each cleared gate saves your place.',
                this.run.gates ? 'Resume run' : 'Start endless run');
        } else {
            this.note('Roll a ' + this.course.seed + ' to ' + this.course.goal + '.');
            this.panel(this.course.name, 'Tap the road or press Space to split and join. Catch equal jellies and slip past the striped blocks.', 'Start run');
        }
        this.paint();
    }

    panel(title, copy, action) {
        this.heading.textContent = title;
        this.copy.textContent = copy;
        this.go.textContent = action;
        this.overlay.hidden = false;
        this.syncControls();
    }

    syncControls() {
        this.select.disabled = !['ready', 'finished'].includes(this.state) &&
            !(this.endless && ['paused', 'retry'].includes(this.state));
        [...this.select.options].forEach((opt, i) => { opt.disabled = i !== this.infinityStage && i > this.unlocked; });
        this.pauseButton.disabled = this.state !== 'running';
        this.soundButton.textContent = this.soundOn ? 'Sound on' : 'Sound off';
        this.soundButton.setAttribute('aria-pressed', String(this.soundOn));
        this.toggle.disabled = this.state !== 'running';
        this.toggle.textContent = this.split ? 'Join jellies' : 'Split jelly';
        this.bestText.textContent = this.endless ? SodaSplitScene.label(this.run.power) : this.best;
    }

    advance() {
        if (this.state === 'finished') {
            this.stage++;
            this.reset();
            return;
        }
        if (this.state === 'retry') this.distance = this.row - 0.93;
        if (this.soundOn && elxaOS.bootSystem?.biosSettings?.soundEnabled !== false) {
            // Resume browser audio during the Start/Resume gesture, before the first pickup.
            try { MelodySound.output().finish(); } catch { /* Silent playback is supported. */ }
        }
        this.state = 'running';
        this.overlay.hidden = true;
        this.syncControls();
        this.root.focus({ preventScroll: true });
        this.last = performance.now();
        this.frame = requestAnimationFrame(this.tick);
    }

    pause() {
        if (this.state !== 'running') return;
        cancelAnimationFrame(this.frame);
        this.state = 'paused';
        this.touchX = null;
        let message = 'Your jellies are right where you left them.';
        const milestone = SodaSplit.latestDiscovery(this.power);
        if (milestone || this.endless) {
            message = this.equation(this.power) + '.';
            if (milestone) {
                const [power, title, fact] = milestone;
                message += ' ' + title + ' ' + (fact || (power === this.power ?
                    power + ' doublings from 1.' : this.equation(power) + '.'));
            }
        }
        this.panel('Run paused', message, 'Resume');
    }

    note(message) { this.math.textContent = message; }

    equation(power) {
        const notation = SodaSplitScene.label(power, -1);
        if (power <= 256) return notation + ' = ' + (1n << BigInt(power)).toLocaleString();
        return notation + ' has ' + (Math.floor(power * Math.log10(2)) + 1).toLocaleString() + ' digits';
    }

    celebrateMerge() {
        this.mergeTime = 0.42;
        this.bloop();
        const milestone = SodaSplit.latestDiscovery(this.power);
        if (milestone?.[0] !== this.power) return;
        this.banner.firstElementChild.textContent = milestone[1];
        this.banner.lastElementChild.textContent = milestone[2] || (this.power <= 40 ?
            this.equation(this.power) : this.power.toLocaleString() + ' doublings from 1');
        this.banner.hidden = false;
        this.bannerTime = 3.5;
    }

    bloop() {
        if (!this.soundOn || elxaOS.bootSystem?.biosSettings?.soundEnabled === false) return;
        // The shared synth envelopes and releases this short, falling sine tone.
        try {
            const sound = MelodySound.output();
            sound.note({ kit: 'Conga' }, MelodySound.pitches.length, sound.ctx.currentTime, 0.16);
            sound.finish();
        } catch { /* The run can continue if browser audio is unavailable. */ }
    }

    form(split) {
        if (this.state !== 'running' || this.split === split) return;
        this.split = split;
        if (!split) this.bloop();
        this.mergeTime = 0;
        this.bounce = 1;
        const half = SodaSplitScene.label(this.power - 1);
        const whole = SodaSplitScene.label(this.power);
        const halves = half + ' + ' + half;
        this.note(split ? whole + ' = ' + halves : halves + ' = ' + whole);
        this.toggle.textContent = split ? 'Join jellies' : 'Split jelly';
    }

    save() {
        try { localStorage.setItem(this.key, JSON.stringify({ unlocked: this.unlocked, best: this.best })); }
        catch { /* Play continues without persistent records. */ }
    }

    showGateCount() {
        this.odometer.textContent = '∞  ·  Gates cleared: ' + this.run.gates.toLocaleString();
        this.course.seconds = Math.max(1.75, 2.5 - this.run.gates * 0.012);
    }

    cross() {
        const kind = this.course.rows[this.row];
        if (!kind) {
            this.state = 'finished';
            this.unlocked = Math.max(this.unlocked, Math.min(this.stage + 1, this.courses.length - 1));
            this.save();
            this.note('Finished with ' + this.course.goal + '!');
            this.panel(this.course.goal + ' at the finish!', this.stage === 2 ?
                'From 2 to 2048. You made every double on the Soda Split circuit!' :
                'Next stop: ' + this.courses[this.stage + 1].name + '.', this.stage === 2 ? 'Infinity Mode' : 'Next course');
            return;
        }
        const needsSplit = kind === 'fork' || kind === 'pair';
        if (this.split !== needsSplit) {
            this.state = 'retry';
            const help = { one: 'Join into one jelly to meet the number in the middle.',
                pair: 'Split into two halves to meet both matching jellies.',
                fork: 'Split your jelly to pass on either side of the block.',
                narrow: 'Join your halves to fit between the two blocks.' };
            this.panel(kind === 'one' || kind === 'pair' ? 'That match rolled by!' : 'A sticky spot!', help[kind], 'Retry this gate');
            return;
        }
        if (kind === 'one' || kind === 'pair') {
            const piecePower = this.power - (this.split ? 1 : 0);
            const piece = SodaSplitScene.label(piecePower);
            this.power++;
            this.note((this.split ? 'Each side: ' : '') + piece + ' + ' + piece + ' = ' + SodaSplitScene.label(piecePower + 1));
            this.bounce = 1;
            this.celebrateMerge();
            if (!this.endless && 2 ** this.power > this.best) {
                this.best = 2 ** this.power;
                this.bestText.textContent = this.best;
                this.save();
            }
        }
        if (this.endless) {
            this.run.gates++;
            this.run.power = this.power;
            this.run.split = this.split;
            this.run.rows.shift();
            this.run.rows.push(this.nextGate(this.run.gates + this.run.rows.length));
            this.distance--;
            this.showGateCount();
            this.bestText.textContent = SodaSplitScene.label(this.power);
            try { localStorage.setItem(this.key + ':infinity', JSON.stringify(this.run)); }
            catch { /* Keep the checkpoint in memory for this session. */ }
        } else this.row++;
    }

    tick(now) {
        if (this.state !== 'running') return;
        if (this.wm.activeWindow !== this.id || this.wm.windows.get(this.id)?.minimized || document.hidden) {
            this.pause();
            return;
        }
        const dt = Math.min(0.06, (now - this.last) / 1000);
        this.last = now;
        this.distance += dt / this.course.seconds;
        this.spread += ((this.split ? 1 : 0) - this.spread) * Math.min(1, dt * 18);
        this.bounce = Math.max(0, this.bounce - dt * 3.5);
        if (this.mergeTime > 0) this.mergeTime = Math.max(0, this.mergeTime - dt);
        if (this.bannerTime > 0) {
            this.bannerTime -= dt;
            if (this.bannerTime <= 0) this.banner.hidden = true;
        }
        if (this.distance >= this.row) this.cross();
        this.paint();
        if (this.state === 'running') this.frame = requestAnimationFrame(this.tick);
    }

    paint() {
        this.scene.draw(this);
        if (this.endless) return;
        const pct = Math.min(100, Math.round(100 * (this.distance + 1.35) / (this.course.rows.length + 1.35)));
        if (this.progress.getAttribute('aria-valuenow') !== String(pct)) {
            this.progress.setAttribute('aria-valuenow', pct);
            this.bar.style.transform = 'scaleX(' + pct / 100 + ')';
        }
    }
}

