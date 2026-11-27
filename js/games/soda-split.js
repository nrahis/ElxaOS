class SodaSplit {
    static entryLead = 0.55;
    static jumpLength = 0.76;
    static obstacles = {
        geyser: { family: 'jump', help: 'Jump from the yellow stripes just before the vent. You can jump in either shape.' },
        iceFork: { family: 'ice', split: true, help: 'Split before the blue ice begins. The middle lane ends in an ice spike.' },
        iceMiddle: { family: 'ice', split: false, help: 'Join before you touch the blue ice. Aim between the two ice spikes.' },
        pressIn: { family: 'press', split: false, help: 'Hit both outer plates while split, then join for the single plate.' },
        pressOut: { family: 'press', split: true, help: 'Hit the single plate while joined, then split for the two outer plates.' }
    };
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
            { name: 'Strawberry Springs', seed: 2, goal: 32, rows: ['one', 'fork', 'pair', 'one', 'narrow', 'pair'], caps: { 1: 1, 2: 0, 4: -1 }, seconds: 2.85 },
            { name: 'Lemon Lagoon', seed: 32, goal: 256, rows: ['pair', 'narrow', 'fork', 'one', 'fork', 'pair', 'narrow'], caps: { 1: 0, 3: -1, 5: 0 }, seconds: 2.55 },
            { name: 'Blueberry Bluff', seed: 256, goal: 2048, rows: ['one', 'fork', 'pair', 'narrow', 'fork', 'narrow', 'one'], caps: { 1: -1, 2: 0, 5: 1 }, seconds: 2.25 },
            { name: 'Ginger Geyser Gulch', seed: 2048, goal: 16384, seconds: 2.35, jump: true,
                intro: 'Ginger soda is bubbling through the road! Jump from the yellow stripes with ↑, a swipe up, or the Jump button. Split and join as usual.',
                rows: ['geyser', 'pair', 'geyser', 'narrow', 'one', 'geyser', 'geyser', 'pair'], caps: { 1: 1, 4: -1, 6: 0 } },
            { name: 'Mint Glacier', seed: 16384, goal: 131072, seconds: 2.45,
                intro: 'Choose your shape before the blue ice. Your jellies hold that shape until they slide past the spikes. Look ahead for the clear lanes.',
                rows: ['iceFork', 'pair', 'iceMiddle', 'one', 'iceFork', 'iceMiddle', 'iceFork', 'pair'], caps: { 1: 0, 3: -1, 6: 1 } },
            { name: 'Cherry Bottling Works', seed: 131072, goal: 1048576, seconds: 2.55,
                intro: 'Work the bottle press. Light the first row of red plates, then switch shape to hit the second row. One plate takes a whole jelly, two take halves.',
                rows: ['pressOut', 'pair', 'pressIn', 'one', 'pressOut', 'pressIn', 'pair', 'pressIn', 'pressOut'], caps: { 1: 0, 3: -1, 6: 0 } }
        ];
        this.infinityStage = this.courses.length;
    }

    get endless() { return this.stage === this.infinityStage; }

    // A cap sits halfway between gates. Lane zero is reachable joined, either side split.
    capLane(row) {
        if (!this.endless) return this.course.caps[row];
        const gate = this.run.gates + row;
        if (gate % 2 === 1) return [1, 0, -1, 0][Math.floor(gate / 2) % 4];
    }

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
                run.rows.every(kind => ['one', 'pair', 'fork', 'narrow'].includes(kind))) {
                run.caps = Number.isSafeInteger(run.caps) && run.caps >= 0 && run.caps <= Math.floor(run.gates / 2) ? run.caps : 0;
                run.rush = Number.isInteger(run.rush) && run.rush >= 0 && run.rush <= 3 ? run.rush : 0;
                return run;
            }
        } catch { /* A fresh runway also works offline without storage. */ }
        return { gates: 0, power: 11, split: false, caps: 0, rush: 0, rows: Array.from({length: 6}, (_, i) => this.nextGate(i)) };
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
        this.capRecords = this.courses.map(() => 0);
        const username = elxaOS.loginService?.getCurrentUser()?.username || 'guest';
        this.key = 'elxaOS-soda-split:' + username;
        this.run = this.loadInfinity();
        this.soundOn = false;
        try {
            this.soundOn = localStorage.getItem(this.key + ':bloop') === 'on';
            const saved = JSON.parse(localStorage.getItem(this.key));
            this.capRecords = this.capRecords.map((_, i) => {
                const count = saved?.capRecords?.[i];
                return Number.isInteger(count) && count >= 0 && count <= 3 ? count : 0;
            });
            if (Number.isInteger(saved?.unlocked)) this.unlocked = Math.max(0, Math.min(this.courses.length - 1, saved.unlocked));
            if (Number.isInteger(Math.log2(saved?.best)) && saved.best <= this.courses.at(-1).goal && saved.best >= 2) this.best = saved.best;
            // The three-course edition capped its unlock index at Blueberry Bluff.
            if (this.unlocked === 2 && this.best === 2048 && (saved.capRecords?.length ?? 0) <= 3) this.unlocked = 3;
        } catch { /* Storage is optional. */ }
        this.stage = this.unlocked;
        this.controller = new AbortController();
        const win = this.wm.createWindow(this.id, 'Soda Split 2048', `
            <section class="soda-game" aria-label="Soda Split 2048" tabindex="-1">
                <header class="soda-header"><div class="soda-marquee"><div class="soda-brand">Soda <i>Split</i> <b>2048</b></div>
                    <div class="soda-discovery" role="status" hidden><strong></strong><span></span></div></div>
                    <div class="soda-cap-meter" role="status"><span></span><div aria-hidden="true"><i></i><i></i><i></i></div></div>
                    <div class="soda-best">Best jelly <strong></strong></div></header>
                <div class="soda-stage">
                    <canvas width="760" height="446" aria-label="Jelly cubes on a three-lane candy runway"></canvas>
                    <div class="soda-hud"><label>Course <select aria-label="Choose course"></select></label>
                        <div class="soda-tools"><button class="soda-sound" aria-label="Merge sounds"></button>
                            <button class="soda-pause" aria-label="Pause run">Ⅱ</button></div></div>
                    <div class="soda-course-cue" role="status" hidden></div>
                    <div class="soda-overlay"><div class="soda-card"><h2></h2><p></p>
                        <button class="soda-go"></button> <button class="soda-replay" hidden>Replay course</button></div></div>
                </div>
                <div class="soda-progress" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="100"><i></i></div>
                <div class="soda-odometer" hidden></div>
                <footer><div class="soda-math" role="status"></div><button class="soda-jump" hidden>Jump ↑</button><button class="soda-toggle"></button></footer>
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
        this.cue = find('.soda-course-cue');
        this.heading = find('h2');
        this.copy = find('.soda-card p');
        this.go = find('.soda-go');
        this.replay = find('.soda-replay');
        this.replay.onclick = () => { this.reset(); this.advance(); };
        this.capMeter = find('.soda-cap-meter');
        this.toggle = find('.soda-toggle');
        this.jumpButton = find('.soda-jump');
        this.jumpButton.onclick = () => { this.jump(); this.root.focus({ preventScroll: true }); };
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
            this.touchY = e.clientY;
            canvas.setPointerCapture(e.pointerId);
        };
        canvas.onpointercancel = () => { this.touchX = null; };
        canvas.onpointerup = e => {
            if (!e.isPrimary || this.touchX == null) return;
            const dx = e.clientX - this.touchX;
            const up = this.touchY - e.clientY;
            this.touchX = null;
            if (this.course.jump && up > 20 && up > Math.abs(dx)) { this.jump(); return; }
            this.form(Math.abs(dx) < 20 ? !this.split : dx < 0);
        };
        this.root.onkeydown = e => {
            if (e.target === this.select || e.target === this.soundButton || e.repeat) return;
            if (this.state !== 'running') return;
            if (e.key === ' ' && e.target === this.jumpButton) return;
            if (this.course.jump && e.key === 'ArrowUp') { e.preventDefault(); this.jump(); return; }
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
        this.caps = this.endless ? this.run.caps : 0;
        this.rush = this.endless ? this.run.rush : 0;
        this.capPassed = false;
        this.entered = false;
        this.jumpStart = -Infinity;
        this.updateCaps();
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
            this.panel('∞ Infinity Mode', 'Tap or press Space to split and join. Every three gold caps start a Fizz Rush. Each cleared gate saves your place.',
                this.run.gates ? 'Resume run' : 'Start endless run');
        } else {
            this.note('Roll a ' + this.course.seed + ' to ' + this.course.goal + '.  ·  Best caps ' + this.capRecords[this.stage] + '/3');
            this.panel(this.course.name, this.course.intro || 'Tap or press Space to split and join. Match jellies and dodge blocks. Catch all three gold caps for a burst of speed!', 'Start run');
        }
        this.paint();
    }

    panel(title, copy, action) {
        this.heading.textContent = title;
        this.copy.textContent = copy;
        this.go.textContent = action;
        this.replay.hidden = this.state !== 'finished';
        this.overlay.hidden = false;
        this.syncControls();
    }

    syncControls() {
        this.showObstacleCue();
        this.select.disabled = !['ready', 'finished'].includes(this.state) &&
            !(this.endless && ['paused', 'retry'].includes(this.state));
        [...this.select.options].forEach((opt, i) => { opt.disabled = i !== this.infinityStage && i > this.unlocked; });
        this.pauseButton.disabled = this.state !== 'running';
        this.soundButton.textContent = this.soundOn ? 'Sound on' : 'Sound off';
        this.soundButton.setAttribute('aria-pressed', String(this.soundOn));
        this.toggle.disabled = this.state !== 'running';
        this.jumpButton.hidden = !this.course.jump;
        this.jumpButton.disabled = this.state !== 'running';
        this.toggle.textContent = this.split ? 'Join jellies' : 'Split jelly';
        this.bestText.textContent = this.endless ? SodaSplitScene.label(this.run.power) : this.best;
    }

    advance() {
        if (this.state === 'finished') {
            this.stage++;
            this.reset();
            return;
        }
        if (this.state === 'retry') {
            this.distance = this.row - 0.93;
            this.entered = false;
            this.jumpStart = -Infinity;
        }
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
        if (this.entered && this.obstacle?.family === 'ice') {
            this.note('Sliding! You can switch after the spikes.');
            return;
        }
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

    get obstacle() { return SodaSplit.obstacles[this.course.rows[this.row]]; }

    showObstacleCue() {
        const obstacle = this.obstacle;
        this.cue.hidden = this.state !== 'running' || !obstacle;
        if (this.cue.hidden) return;
        const shape = obstacle.split ? 'Split' : 'Join';
        if (obstacle.family === 'ice') this.cue.textContent = this.entered ? 'On ice · Shape locked' : shape + ' before the ice';
        if (obstacle.family === 'jump') this.cue.textContent = this.entered ? 'Yellow stripes · Jump!' : 'Geyser ahead';
        if (obstacle.family === 'press') this.cue.textContent = this.entered ? 'Plate 2 · ' + shape : 'Plate 1 · ' + (obstacle.split ? 'Join' : 'Split');
    }

    jump() {
        if (this.state !== 'running' || !this.course.jump || this.distance - this.jumpStart < SodaSplit.jumpLength) return;
        this.jumpStart = this.distance;
    }

    jumpHeight() {
        const phase = (this.distance - this.jumpStart) / SodaSplit.jumpLength;
        return phase >= 0 && phase < 1 ? Math.sin(phase * Math.PI) : 0;
    }

    missObstacle(title) {
        this.state = 'retry';
        this.panel(title, this.obstacle.help, 'Retry this gate');
    }

    enterObstacle() {
        this.entered = true;
        const obstacle = this.obstacle;
        if (obstacle.family === 'press') {
            if (this.split === obstacle.split) { this.missObstacle('First plate missed!'); return; }
            this.bloop();
        }
        this.showObstacleCue();
    }

    save() {
        try { localStorage.setItem(this.key, JSON.stringify({ unlocked: this.unlocked, best: this.best, capRecords: this.capRecords })); }
        catch { /* Play continues without persistent records. */ }
    }

    showGateCount() {
        this.odometer.textContent = '∞  ·  Gates cleared: ' + this.run.gates.toLocaleString() + '  ·  Caps: ' + this.caps.toLocaleString();
        this.course.seconds = Math.max(1.75, 2.5 - this.run.gates * 0.012);
    }

    updateCaps() {
        const filled = this.rush || (this.endless ? this.caps % 3 : this.caps);
        this.capMeter.firstElementChild.textContent = this.rush ? 'Fizz Rush!' : 'Caps ' + filled + '/3';
        this.capMeter.classList.toggle('rushing', this.rush > 0);
        Array.from(this.capMeter.lastElementChild.children).forEach((slot, i) => slot.classList.toggle('filled', i < filled));
    }

    passCap() {
        this.capPassed = true;
        const lane = this.capLane(this.row);
        if (lane == null || this.split !== (lane !== 0)) return;
        this.caps++;
        const startRush = this.caps % 3 === 0;
        if (startRush) this.rush = 3;
        this.updateCaps();
        this.note(startRush ? 'Fizz Rush! The runway speeds up!' : 'Bottle cap! ' + this.caps + (this.endless ? ' collected.' : ' of 3.'));
        this.bloop();
    }

    cross() {
        const kind = this.course.rows[this.row];
        if (!kind) {
            this.state = 'finished';
            this.unlocked = Math.max(this.unlocked, Math.min(this.stage + 1, this.courses.length - 1));
            this.capRecords[this.stage] = Math.max(this.capRecords[this.stage], this.caps);
            this.save();
            this.note('Bottle caps ' + this.caps + '/3  ·  Course best ' + this.capRecords[this.stage] + '/3');
            const next = this.courses[this.stage + 1];
            this.panel(this.caps === 3 ? 'Full set! ' + this.course.goal.toLocaleString() + ' jelly!' : this.course.goal.toLocaleString() + ' at the finish!',
                next ? 'Next stop: ' + next.name + '.' : 'Six courses and a million-jelly finish! The Infinity runway is open.',
                next ? 'Next course' : 'Infinity Mode');
            return;
        }
        const needsSplit = kind === 'fork' || kind === 'pair';
        const obstacle = this.obstacle;
        if (obstacle) {
            const missed = obstacle.family === 'jump' ? this.jumpHeight() < 0.3 : this.split !== obstacle.split;
            if (missed) {
                this.missObstacle({ jump: 'Caught in the geyser!', ice: 'A frosty landing!', press: 'Second plate missed!' }[obstacle.family]);
                return;
            }
            this.note({ jump: 'Cleared the geyser!', ice: 'Off the ice!', press: 'Bottle filled!' }[obstacle.family]);
        } else if (this.split !== needsSplit) {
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
        this.capPassed = false;
        this.entered = false;
        if (this.rush > 0) {
            this.rush--;
            this.updateCaps();
        }
        if (this.endless) {
            this.run.gates++;
            this.run.caps = this.caps;
            this.run.rush = this.rush;
            this.run.power = this.power;
            this.run.split = this.split;
            this.run.rows.shift();
            this.run.rows.push(this.nextGate(this.run.gates + this.run.rows.length));
            this.distance--;
            this.showGateCount();
            this.bestText.textContent = SodaSplitScene.label(this.power);
            try { localStorage.setItem(this.key + ':infinity', JSON.stringify(this.run)); }
            catch { /* Keep the checkpoint in memory for this session. */ }
        } else {
            this.row++;
            this.showObstacleCue();
        }
    }

    tick(now) {
        if (this.state !== 'running') return;
        if (this.wm.activeWindow !== this.id || this.wm.windows.get(this.id)?.minimized || document.hidden) {
            this.pause();
            return;
        }
        const dt = Math.min(0.06, (now - this.last) / 1000);
        this.last = now;
        this.distance += dt * (this.rush ? 1.35 : 1) / this.course.seconds;
        this.spread += ((this.split ? 1 : 0) - this.spread) * Math.min(1, dt * 18);
        this.bounce = Math.max(0, this.bounce - dt * 3.5);
        if (this.mergeTime > 0) this.mergeTime = Math.max(0, this.mergeTime - dt);
        if (this.bannerTime > 0) {
            this.bannerTime -= dt;
            if (this.bannerTime <= 0) this.banner.hidden = true;
        }
        if (!this.entered && this.obstacle && this.distance >= this.row - SodaSplit.entryLead) this.enterObstacle();
        if (this.state === 'running' && !this.capPassed && this.distance >= this.row - 0.5) this.passCap();
        if (this.state === 'running' && this.distance >= this.row) this.cross();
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

