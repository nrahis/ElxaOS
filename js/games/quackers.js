class QuackersGame {
    static victoryMusic = ''; // Set to the finished jingle's project-relative URL.
    constructor(windowManager) {
        this.wm = windowManager;
        this.id = 'quackers-game';
        this.index = 0;
        this.keys = new Set();
        this.effects = new Map();
        this.touches = new Map();
        this.state = 'loading';
    }

    launch() {
        if (this.wm.windows.has(this.id)) {
            this.wm.showWindow(this.id);
            this.wm.focusWindow(this.id);
            return this.id;
        }
        const user = elxaOS.loginService?.getCurrentUser()?.username || 'guest';
        this.saveKey = 'elxaOS-quackers-v1:' + user;
        this.records = {};
        this.soundOn = true;
        try {
            this.soundOn = localStorage.getItem(this.saveKey+':sound') !== 'off';
            const saved = JSON.parse(localStorage.getItem(this.saveKey));
            this.bridgeOpen = localStorage.getItem(this.saveKey + ':bridge') === 'open';
            for (const [id, record] of Object.entries(saved || {})) {
                if (record && Number.isFinite(record.time) && record.time > 0 &&
                    Number.isInteger(record.score) && record.score >= 0) this.records[id] = record;
            }
        } catch { /* A fresh album also works offline or with unavailable storage. */ }
        const next = QuackersLevels.findIndex(level => !this.records[level.id]);
        this.index = next < 0 ? QuackersLevels.length-1 : next;
        this.events = new AbortController();
        const win = this.wm.createWindow(this.id, 'Quackformer', `
            <section class="qk-game" tabindex="-1" aria-label="Quackformer">
                <div class="qk-stage">
                    <canvas width="256" height="144" aria-label="Puddlewick Pond"></canvas>
                    <div class="qk-meter" hidden><span class="qk-food" aria-label="Pellets"></span><span class="qk-clock" aria-label="Elapsed time"></span></div>
                    <div class="qk-pause-layer" hidden><b>Paused</b></div>
                    <div class="qk-challenge" hidden>
                        <div class="qk-fern-portrait" aria-hidden="true"></div>
                        <div><strong></strong><p></p></div>
                        <button type="button">Accept challenge</button>
                    </div>
                    <section class="qk-results" aria-label="Course results" hidden>
                        <h3>Course clear!</h3>
                        <dl><div><dt>Quackers</dt><dd></dd></div><div><dt>Pellets</dt><dd></dd></div>
                            <div><dt>Time</dt><dd></dd></div><div><dt>Score</dt><dd></dd></div></dl>
                        <p></p>
                    </section>
                </div>
                <div class="qk-panel">
                    <div class="qk-info"><h2>Quackformer</h2><p role="status">Opening the pond…</p></div>
                    <div class="qk-actions">
                        <select hidden aria-label="Choose a level"></select>
                        <button data-action="map" hidden>Map</button>
                        <button data-action="restart" hidden>Restart</button>
                        <button data-action="go" hidden>Play</button>
                    </div>
                </div>
                <footer><span>← → or A D to move · Space or ↑ to jump</span>
                    <button class="qk-sound" type="button" aria-label="Game sound"></button>
                    <div class="qk-touch" hidden><button data-key="left" aria-label="Move left">◀</button>
                    <button data-key="right" aria-label="Move right">▶</button><button data-key="jump">Jump</button></div>
                </footer>
            </section>`, {width:'640px', height:'495px', x:'96px', y:'50px'});
        this.root = win.querySelector('.qk-game');
        const get = selector => this.root.querySelector(selector);
        this.canvas = get('canvas');
        this.scene = new QuackersScene(this.canvas);
        this.title = get('h2');
        this.note = get('[role="status"]');
        this.go = get('[data-action="go"]');
        this.back = get('[data-action="map"]');
        this.restart = get('[data-action="restart"]');
        this.selector = get('select');
        this.meter = get('.qk-meter');
        this.food = get('.qk-food');
        this.clock = get('.qk-clock');
        this.touchControls = get('.qk-touch');
        this.pauseLayer = get('.qk-pause-layer');
        this.challenge = get('.qk-challenge');
        this.challengeButton = this.challenge.querySelector('button');
        this.challengeButton.onclick = () => this.acceptChallenge();
        this.results = get('.qk-results');
        this.soundButton = get('.qk-sound');
        this.updateSoundButton();
        this.soundButton.onclick = () => {
            this.soundOn = !this.soundOn;
            try { localStorage.setItem(this.saveKey+':sound',this.soundOn ? 'on' : 'off'); } catch {}
            this.updateSoundButton();
            this.syncSound();
            if (this.state==='playing') this.root.focus({preventScroll:true});
        };
        const observeFocus = new MutationObserver(() => this.syncSound());
        observeFocus.observe(win,{attributes:true,attributeFilter:['class','style']});
        for (const land of new Set(QuackersLevels.map(level => level.land || 'Puddlewick Pond'))) {
            const group=document.createElement('optgroup');
            group.label=land;
            QuackersLevels.forEach((level,i) => {
                if ((level.land || 'Puddlewick Pond')===land) group.append(new Option(level.name,i));
            });
            this.selector.append(group);
        }
        this.selector.onchange = () => { this.index = this.selector.selectedIndex; this.map(); };
        this.canvas.onclick = event => {
            if (this.state !== 'map') return;
            const rect = this.canvas.getBoundingClientRect();
            const x = (event.clientX-rect.left)*256/rect.width;
            const y = (event.clientY-rect.top)*144/rect.height;
            const nextLand = QuackersLevels.findIndex(level => level.land);
            if (!this.level.land && this.unlocked(nextLand) && x>=223 && y>=23 && y<=58) {
                this.index=nextLand; this.map(); return;
            }
            if (this.level.land && x<=32 && y>=111 && y<=143) {
                this.index=nextLand-1; this.map(); return;
            }
            const i = QuackersLevels.findIndex(level => level.land===this.level.land && Math.abs(level.map[0]-x)<15 &&
                y >= level.map[1]-25 && y <= level.map[1]+6);
            if (i >= 0 && this.unlocked(i)) { this.index = i; this.map(); this.start(); }
        };
        this.go.onclick = () => {
            if (this.state === 'playing') this.pause();
            else if (this.state === 'paused') this.play();
            else if (this.state === 'fell' && this.run.checkpointPickups) {
                this.run = new QuackersRun(this.level,this.run.checkpointPickups);
                this.play();
            }
            else if (this.state === 'error') this.load();
            else this.start();
        };
        this.back.onclick = () => {
            if (this.state === 'clear') this.index=Math.min(this.index+1,QuackersLevels.length-1);
            this.map();
        };
        this.restart.onclick = () => this.start();
        this.bindInputs();
        this.onClose = ({id}) => {
            if (id !== this.id) return;
            this.events.abort();
            observeFocus.disconnect();
            this.music?.pause();
            this.effects.forEach(effect => effect.pause());
            cancelAnimationFrame(this.frame);
            elxaOS.eventBus.off('window.closed', this.onClose);
        };
        elxaOS.eventBus.on('window.closed',this.onClose);
        this.load();
        return this.id;
    }

    async load() {
        this.go.hidden = true;
        try {
            await this.scene.load();
            if (!this.events.signal.aborted) this.map();
        } catch {
            this.state = 'error';
            this.note.textContent = 'The pond artwork could not open.';
            this.go.hidden = false;
            this.go.textContent = 'Try again';
        }
    }

    bindInputs() {
        const options = {signal:this.events.signal};
        const keys = ['ArrowLeft','KeyA','ArrowRight','KeyD','ArrowUp','KeyW','Space'];
        document.addEventListener('keydown',event => {
            if (this.wm.activeWindow !== this.id || this.wm.windows.get(this.id)?.minimized) return;
            if (['Escape','KeyP'].includes(event.code) && ['playing','paused'].includes(this.state)) {
                event.preventDefault();
                if (!event.repeat) this.state === 'playing' ? this.pause() : this.play();
                return;
            }
            if (this.state !== 'playing' || !keys.includes(event.code)) return;
            if (this.run.encounters.fern?.state==='challenge') {
                if (event.code==='Space') {
                    event.preventDefault();
                    if (!event.repeat) this.acceptChallenge();
                }
                return;
            }
            if (event.code === 'Space' && event.target.closest?.('button')) return;
            event.preventDefault();
            this.keys.add(event.code);
            if (['Space','ArrowUp','KeyW'].includes(event.code) && !event.repeat) this.run.jump();
        },options);
        document.addEventListener('keyup',e => this.keys.delete(e.code),options);
        window.addEventListener('blur',() => { this.pause(); this.syncSound(false); },options);
        window.addEventListener('focus',() => this.syncSound(),options);
        document.addEventListener('visibilitychange',() => { if (document.hidden) this.pause(); this.syncSound(); },options);
        this.root.querySelectorAll('[data-key]').forEach(button => {
            button.onpointerdown = event => {
                if (this.state !== 'playing') return;
                event.preventDefault();
                button.setPointerCapture(event.pointerId);
                this.touches.set(event.pointerId,button.dataset.key);
                if (button.dataset.key === 'jump') this.run.jump();
            };
            button.onlostpointercapture = event => this.touches.delete(event.pointerId);
            button.onpointerup = button.onpointercancel = event => this.touches.delete(event.pointerId);
        });
    }

    get level() { return QuackersLevels[this.index]; }

    updateSoundButton() {
        this.soundButton.textContent = this.soundOn ? 'Sound on' : 'Sound off';
        this.soundButton.setAttribute('aria-pressed',String(this.soundOn));
    }

    syncSound(focused = document.hasFocus()) {
        const phase=this.run?.encounters.fern?.state;
        const battle=(this.state==='playing' || this.state==='paused') && phase &&
            !['waiting','defeated','opening','open'].includes(phase);
        const source=battle ? this.level.arena.music : this.state==='clear' ? QuackersGame.victoryMusic : '';
        if (source !== this.trackSource) {
            this.music?.pause();
            this.trackSource=source;
            this.music=source ? new Audio(source) : null;
            if (this.music) { this.music.loop=!!battle; this.music.volume=0.32; }
        }
        const audible=this.soundOn && focused && !document.hidden && this.wm.activeWindow===this.id &&
            !this.wm.windows.get(this.id)?.minimized && this.state!=='paused';
        if (!audible) { this.music?.pause(); this.effects.forEach(effect => effect.pause()); }
        else if (this.music?.paused && !this.music.ended) this.music.play().catch(() => {});
    }

    playEffect(name, volume) {
        if (!this.soundOn) return;
        let effect = this.effects.get(name);
        if (!effect) {
            effect = new Audio('assets/games/quackers-platformer/'+name+'.wav');
            effect.volume = volume;
            this.effects.set(name,effect);
        }
        effect.currentTime = 0;
        effect.play().catch(() => {});
    }

    acceptChallenge() {
        if (this.state!=='playing' || this.run.encounters.fern?.state!=='challenge') return;
        this.run.encounters.fernState('signal');
        this.challenge.hidden=true;
        this.meter.hidden=false;
        this.touchControls.hidden=false;
        this.keys.clear();
        this.touches.clear();
        this.previous=performance.now();
        this.accumulator=0;
        this.root.focus({preventScroll:true});
    }

    unlocked(i) { return i === 0 || !!this.records[QuackersLevels[i-1].id]; }

    time(seconds) {
        const tenths = Math.floor(seconds*10);
        return Math.floor(tenths/600) + ':' + String(Math.floor(tenths/10)%60).padStart(2,'0') + '.' + tenths%10;
    }

    recordLine() {
        const rec = this.records[this.level.id];
        return rec ? 'Fastest ' + this.time(rec.time) + ' · Best score ' + rec.score : '';
    }

    controls(state, title, note, action) {
        this.state = state;
        this.keys.clear();
        this.touches.clear();
        cancelAnimationFrame(this.frame);
        const playing = state === 'playing', paused = state === 'paused';
        this.title.textContent = title;
        this.note.textContent = note;
        this.go.hidden = false;
        this.go.textContent = action;
        this.back.hidden = !(paused || state === 'clear' || state === 'fell');
        this.restart.hidden = !paused;
        this.selector.hidden = state !== 'map' || QuackersLevels.length === 1;
        this.touchControls.hidden = !playing;
        this.meter.hidden = !(paused || playing);
        this.pauseLayer.hidden = !paused && state !== 'fell';
        this.results.hidden = state!=='clear';
        this.challenge.hidden = !(playing && this.run.encounters.fern?.state==='challenge');
        if (!this.challenge.hidden) this.touchControls.hidden=this.meter.hidden=true;
        this.syncSound();
        if (!this.pauseLayer.hidden) this.pauseLayer.firstElementChild.textContent = paused ? 'Paused' : this.run.hit || 'Missed the ledge!';
    }

    map() {
        const goal = this.level.arena ? 'Bring the family to Princess Fern’s drawbridge.' : 'Find all ' + this.level.babies.length + ' little quackers.';
        const message=this.recordLine() || goal;
        this.controls('map',this.level.land ? this.level.land+' · '+this.level.name : this.level.name,this.bridgeOpen && this.level.arena ? message+' · Bridge open' : message,
            this.index === 0 ? 'Enter pond' : 'Enter course');
        Array.from(this.selector.options).forEach((opt,i) => {
            opt.disabled = !this.unlocked(i);
            opt.textContent = (i+1) + '. ' + QuackersLevels[i].name + (opt.disabled ? ' · locked' : '');
        });
        this.selector.selectedIndex = this.index;
        const landLevels=QuackersLevels.filter(level => level.land===this.level.land);
        this.scene.drawMap(landLevels,landLevels.indexOf(this.level),this.records,this.bridgeOpen);
        this.canvas.setAttribute('aria-label',(this.level.land || 'World map')+' · '+this.level.name);
    }

    start() {
        if (!this.unlocked(this.index)) return;
        this.run = new QuackersRun(this.level);
        this.elapsed = 0;
        this.scene.terrain(this.level);
        this.canvas.setAttribute('aria-label',this.level.name + ' · rescue the ducklings');
        this.play();
    }

    play() {
        this.flagNoteUntil = 0;
        this.controls('playing',this.level.name,'Find every quacker. Pellets are worth 10 points.','Pause');
        this.root.focus({preventScroll:true});
        this.previous = performance.now();
        this.accumulator = 0;
        this.render();
        this.frame = requestAnimationFrame(t => this.tick(t));
    }

    pause() {
        if (this.state !== 'playing') return;
        this.controls('paused',this.level.name,'Your time is paused.','Resume');
    }

    tick(now) {
        if (this.state !== 'playing') return;
        if (document.hidden || this.wm.activeWindow !== this.id || this.wm.windows.get(this.id)?.minimized) {
            this.pause();
            return;
        }
        const delta = Math.max(0,(now-this.previous)/1000);
        this.previous = now;
        const fern=this.run.encounters.fern;
        if (fern?.state==='challenge') {
            fern.time+=Math.min(delta,0.1);
            if (fern.time>=6) this.acceptChallenge();
            this.scene.world(this.run,fern.state!=='challenge');
            this.frame=requestAnimationFrame(t => this.tick(t));
            return;
        }
        this.elapsed += delta;
        this.accumulator += Math.min(delta,0.1);
        const touch = [...this.touches.values()];
        const right = this.keys.has('ArrowRight') || this.keys.has('KeyD') || touch.includes('right');
        const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA') || touch.includes('left');
        const hadCheckpoint = !!this.run.checkpointPickups;
        const stomps=this.run.stomps, phase=fern?.state;
        const pellets=this.run.pellets.size, babies=this.run.babies.size;
        while (this.accumulator >= 1/120 && !this.run.cleared && !this.run.failed && fern?.state!=='challenge') {
            this.run.step(1/120,Number(right)-Number(left));
            this.accumulator -= 1/120;
        }
        if (this.run.stomps!==stomps) this.playEffect('stomp',0.60);
        if (this.run.pellets.size>pellets) this.playEffect('pellet',0.30);
        if (this.run.babies.size>babies) this.playEffect('peep',0.40);
        if (fern?.state!==phase) this.syncSound();
        if (fern?.state==='challenge') {
            this.keys.clear();
            this.touches.clear();
            this.touchControls.hidden=this.meter.hidden=true;
            this.challenge.querySelector('strong').textContent=this.level.arena.keeper;
            this.challenge.querySelector('p').textContent=this.level.arena.challenge;
            this.challenge.hidden=false;
        }
        if (this.run.cleared) { this.finish(); return; }
        if (!hadCheckpoint && this.run.checkpointPickups) this.flagNoteUntil = this.run.time+2;
        if (!this.bridgeOpen && ['defeated','opening','open'].includes(fern?.state)) {
            this.bridgeOpen = true;
            try { localStorage.setItem(this.saveKey+':bridge','open'); } catch { /* Still open for this session. */ }
        }
        this.render();
        if (this.run.failed) {
            const flagged = !!this.run.checkpointPickups;
            this.controls('fell',this.level.name,flagged ? 'Your ducklings and pellets are waiting at the halfway flag.'
                : 'Try again from the start of the level.',flagged ? 'Retry from flag' : 'Retry level');
            this.go.focus({preventScroll:true});
            return;
        }
        this.frame = requestAnimationFrame(t => this.tick(t));
    }

    render() {
        this.scene.world(this.run,this.run.encounters.fern?.state!=='challenge');
        const count = this.run.pellets.size + '/' + this.level.pellets.length;
        const time = this.time(this.elapsed);
        if (this.food.textContent !== count) this.food.textContent = count;
        if (this.clock.textContent !== time) this.clock.textContent = time;
        const hint = this.runHint();
        if (this.note.textContent !== hint) this.note.textContent = hint;
    }

    runHint() {
        const r=this.run, f=r.encounters.fern;
        const raceHint=r.downs?.raceHint();
        if (raceHint) return raceHint;
        if (f && f.state !== 'waiting') {
            if (f.state==='challenge') return 'Press Space or accept the challenge when you’re ready.';
            if (f.state==='defeated') return 'Princess Fern yields! The bridge is opening.';
            if (f.state==='opening' || f.state==='open') return 'The bridge is yours! Walk across to bring everyone home.';
            const cue = {
                signal:'Jump over her charge. Stomp when her pennant snags on the rail.',
                charge:'Follow Fern to the rail.',
                turn:'She turned! Jump the return charge.', snag:'Pennant stuck! Land on Fern from above.',
                bow:'That stomp counted! Get ready for her next charge.'
            };
            return 'Princess Fern · '+f.hp+'/'+QuackersEncounters.fernHealth+' · '+cue[f.state];
        }
        if (f && r.x>=this.level.arena.left-20) return 'Find all three quackers, then return to the bridge.';
        if (r.time < this.flagNoteUntil) return 'Halfway! Your ducklings and pellets are saved at the flag.';
        return this.level.hints?.findLast(([x]) => r.x >= x)?.[1] || 'Find every quacker. Pellets are worth 10 points.';
    }

    finish() {
        const old = this.records[this.level.id];
        this.records[this.level.id] = {
            time: Math.min(old?.time ?? Infinity,this.elapsed),
            score: Math.max(old?.score ?? 0,this.run.score)
        };
        try { localStorage.setItem(this.saveKey,JSON.stringify(this.records)); } catch { /* Session records remain available. */ }
        this.controls('clear',this.level.name,this.recordLine(),'Replay');
        this.results.querySelector('h3').textContent=this.level.race ? 'Regatta won!' : this.level.arena ? 'Bridge won!' : 'Course clear!';
        const values=[this.run.babies.size+'/'+this.level.babies.length,
            this.run.pellets.size+'/'+this.level.pellets.length,this.time(this.elapsed),this.run.score];
        this.results.querySelectorAll('dd').forEach((item,i) => { item.textContent=values[i]; });
        this.results.querySelector('p').textContent=this.level.race ? 'Gustave awards Mama the pennant.' : this.level.arena ? 'Fern yields the crossing.' : 'All quackers home!';
        this.scene.photo(this.level);
        this.canvas.setAttribute('aria-label','Family photo · Mama and all ' + this.level.babies.length + ' rescued quackers');
    }
}
