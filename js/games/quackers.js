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
                        <div class="qk-boss-portrait" aria-hidden="true"></div>
                        <div><strong></strong><p aria-live="polite"></p></div>
                        <div class="qk-dialog-actions">
                            <button type="button" data-action="line">Next line</button>
                            <button type="button" data-action="skip">Skip to challenge</button>
                        </div>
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
                        <button data-action="flag" hidden>Retry from flag</button>
                        <button data-action="restart" hidden>Restart course</button>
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
        this.flagRetry = get('[data-action="flag"]');
        this.selector = get('select');
        this.meter = get('.qk-meter');
        this.food = get('.qk-food');
        this.clock = get('.qk-clock');
        this.touchControls = get('.qk-touch');
        this.pauseLayer = get('.qk-pause-layer');
        this.challenge = get('.qk-challenge');
        this.challengeButton = get('[data-action="line"]');
        this.skipButton = get('[data-action="skip"]');
        this.challengeButton.onclick = () => this.advanceChallenge();
        this.skipButton.onclick = () => this.acceptChallenge();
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
            const continent=QuackersLevels.find(level=>level.land===land)?.continent;
            group.label=continent ? 'Continent '+continent+' · '+land : land;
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
            const first=QuackersLevels.findIndex(level => level.land===this.level.land);
            const nextLand=QuackersLevels.findIndex((level,i) => i>first && level.land!==this.level.land);
            if (nextLand>=0 && this.unlocked(nextLand) && x>=223 && y>=23 && y<=46) {
                this.index=nextLand; this.map(); return;
            }
            if (this.level.land && x<=32 && y>=111 && y<=143) {
                this.index=first-1; this.map(); return;
            }
            const i = QuackersLevels.findIndex(level => level.land===this.level.land && Math.abs(level.map[0]-x)<15 &&
                y >= level.map[1]-25 && y <= level.map[1]+6);
            if (i >= 0 && this.unlocked(i)) { this.index = i; this.map(); this.start(); }
        };
        this.go.onclick = () => {
            if (this.state === 'playing') this.pause();
            else if (this.state === 'paused') this.play();
            else if (this.state === 'fell' && this.run.checkpointPickups) this.retryFromFlag();
            else if (this.state === 'error') this.load();
            else this.start();
        };
        this.back.onclick = () => {
            if (this.state === 'clear') this.index=Math.min(this.index+1,QuackersLevels.length-1);
            this.map();
        };
        this.flagRetry.onclick = () => this.retryFromFlag();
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
            if (this.state !== 'playing') return;
            if (this.run.challenge) {
                if (event.repeat && ['Enter','Space'].includes(event.code)) {
                    event.preventDefault();
                    return;
                }
                if (event.code==='Space' && !event.target.closest?.('button')) {
                    event.preventDefault();
                    if (!event.repeat) this.advanceChallenge();
                }
                return;
            }
            if (!keys.includes(event.code) || event.code === 'Space' && event.target.closest?.('button')) return;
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

    showChallengeLine() {
        const intro = this.run.challenge;
        const cues = intro.host.cues;
        const cue = cues?.[intro.line];
        const last = intro.line === (cues?.length || 1) - 1;
        intro.time = cue?.[0] || 0;
        this.challenge.querySelector('p').textContent = cue?.[1] || intro.host.challenge;
        this.challengeButton.textContent = last ? 'Start challenge' : 'Next line';
        this.skipButton.hidden = last;
        if (cue?.[2]) this.playEffect('peep',0.38);
    }

    advanceChallenge() {
        const intro = this.run.challenge;
        if (this.state !== 'playing' || !intro) return;
        if (intro.line + 1 >= (intro.host.cues?.length || 1)) {
            this.acceptChallenge();
            return;
        }
        intro.line++;
        this.showChallengeLine();
    }

    acceptChallenge() {
        if (this.state!=='playing' || !this.run.challenge) return;
        this.run.challenge.accept();
        this.run.challenge=null;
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
        this.flagRetry.hidden = !paused || !this.run.checkpointPickups;
        this.selector.hidden = state !== 'map' || QuackersLevels.length === 1;
        this.touchControls.hidden = !playing;
        this.meter.hidden = !(paused || playing);
        this.pauseLayer.hidden = !paused && state !== 'fell';
        this.results.hidden = state!=='clear';
        this.challenge.hidden = !(playing && this.run.challenge);
        if (!this.challenge.hidden) this.touchControls.hidden=this.meter.hidden=true;
        this.syncSound();
        if (!this.pauseLayer.hidden) this.pauseLayer.firstElementChild.textContent = paused ? 'Paused' : this.run.hit || 'Missed the ledge!';
    }

    map() {
        const goal = this.level.arena ? 'Bring the family to Princess Fern’s drawbridge.' : 'Find all ' + this.level.babies.length + ' little quackers.';
        const message=this.recordLine() || goal;
        this.controls('map',this.level.continent ? 'Continent '+this.level.continent+' · '+this.level.land+' · '+this.level.name : this.level.land ? this.level.land+' · '+this.level.name : this.level.name,this.bridgeOpen && this.level.arena ? message+' · Bridge open' : message,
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
        if (this.level.admiral) this.run.wavingBroods=new Set(Object.keys(this.records));
        this.elapsed = 0;
        this.scene.terrain(this.level);
        this.canvas.setAttribute('aria-label',this.level.name + ' · rescue the ducklings');
        this.play();
    }

    retryFromFlag() {
        this.run = new QuackersRun(this.level,this.run.checkpointPickups);
        if (this.level.admiral) this.run.wavingBroods=new Set(Object.keys(this.records));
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
        if (this.run.challenge) {
            const intro = this.run.challenge;
            const nextCue = intro.host.cues?.[intro.line + 1];
            intro.time = Math.min(intro.time + Math.min(delta,0.1), nextCue ? nextCue[0] - 0.01 : Infinity);
            this.scene.world(this.run,false);
            this.frame=requestAnimationFrame(t => this.tick(t));
            return;
        }
        if (this.run.harbor?.phase!=='departing' && this.run.court?.phase!=='ending') this.elapsed += delta;
        this.accumulator += Math.min(delta,0.1);
        const touch = [...this.touches.values()];
        const right = this.keys.has('ArrowRight') || this.keys.has('KeyD') || touch.includes('right');
        const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA') || touch.includes('left');
        const harborPhase=this.run.harbor?.phase;
        const hadCheckpoint = !!this.run.checkpointPickups;
        const stomps=this.run.stomps, phase=fern?.state, rings=this.run.cavern?.rings;
        const pellets=this.run.pellets.size, babies=this.run.babies.size;
        while (this.accumulator >= 1/120 && !this.run.cleared && !this.run.failed && !this.run.challenge) {
            this.run.step(1/120,Number(right)-Number(left));
            this.accumulator -= 1/120;
        }
        if (this.run.cavern?.rings!==rings) this.playEffect('bell',0.36);
        if (harborPhase==='boarding' && this.run.harbor.phase==='departing') this.playEffect('whistle',0.46);
        if (this.run.stomps!==stomps) this.playEffect('stomp',0.60);
        if (this.run.pellets.size>pellets) this.playEffect('pellet',0.30);
        if (this.run.babies.size>babies) this.playEffect('peep',0.40);
        if (fern?.state!==phase) this.syncSound();
        if (this.run.challenge) {
            const {host}=this.run.challenge;
            this.challenge.dataset.portrait=host.portrait;
            this.keys.clear();
            this.touches.clear();
            this.touchControls.hidden=this.meter.hidden=true;
            this.challenge.querySelector('strong').textContent=host.keeper;
            this.challenge.hidden=false;
            this.showChallengeLine();
            this.challengeButton.focus({preventScroll:true});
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
        this.scene.world(this.run,!this.run.challenge);
        const count = this.run.pellets.size + '/' + this.level.pellets.length;
        const time = this.time(this.elapsed);
        if (this.food.textContent !== count) this.food.textContent = count;
        if (this.clock.textContent !== time) this.clock.textContent = time;
        const hint = this.runHint();
        if (this.note.textContent !== hint) this.note.textContent = hint;
    }

    runHint() {
        const r=this.run, f=r.encounters.fern;
        if (r.challenge) return 'Click the button or press Space to continue.';
        if (r.time < r.splashUntil) return 'The current washed Mama back to shore. Your ducklings are with you.';
        const courtHint=r.court?.hint();
        if (courtHint) return courtHint;
        const theaterHint=r.theater?.hint();
        if (theaterHint) return theaterHint;
        const passHint=r.pass?.hint();
        if (passHint) return passHint;
        const hillHint=r.hill?.hint();
        if (hillHint) return hillHint;
        const harborHint=r.harbor?.hint();
        if (harborHint) return harborHint;
        const cavernHint=r.cavern?.hint();
        if (cavernHint) return cavernHint;
        const raceHint=r.downs?.raceHint();
        if (raceHint) return raceHint;
        if (f && f.state !== 'waiting') {
            if (f.state==='defeated') return 'You got her! Fern is lowering the bridge.';
            if (f.state==='opening' || f.state==='open') return 'The bridge is yours! Walk across to bring everyone home.';
            const cue = {
                signal:'Jump over Fern when she runs at you.',
                charge:'Jump over Fern. Watch her flag when she reaches the rail.',
                turn:'She’s coming back! Jump again.', snag:'Her flag is stuck! Jump on her head.',
                bow:'One hit! Get ready to jump again.'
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
        this.results.querySelector('h3').textContent=this.level.rill ? 'Continent complete' : this.level.vesper ? 'Curtain call!' : this.level.tatter ? 'Lines free!' : this.level.wick ? 'Pavilion lit!' : this.level.admiral ? 'Bon voyage!' : this.level.conductor ? 'Concert over!' : this.level.race ? 'Regatta won!' : this.level.arena ? 'Bridge won!' : 'Course clear!';
        const values=[this.run.babies.size+'/'+this.level.babies.length,
            this.run.pellets.size+'/'+this.level.pellets.length,this.time(this.elapsed),this.run.score];
        this.results.querySelectorAll('dd').forEach((item,i) => { item.textContent=values[i]; });
        this.results.querySelector('p').textContent=this.level.rill ? 'On the bridge home, Vesper lifts one hand. This time his shadow does too.' : this.level.vesper ? 'Vesper’s shadow is missing. Follow it to the Court of Missing Things.' : this.level.tatter ? 'Tatter watches until the fish is out of sight. Then he winds up the line.' : this.level.wick ? 'Wick sits down beside Grandmother, out of breath. Grandmother cuts the pear in half.' : this.level.admiral ? 'You finished the first continent! The ferry is heading to Willowbank Hill.' : this.level.conductor ? 'Clapper lowers her baton. This time she lets the ducklings finish.' : this.level.race ? 'Gustave gives Mama the ribbon. On the way home he stops to measure the bridge.' : this.level.arena ? 'Fern holds the bridge steady while the last duckling crosses.' : 'All quackers home!';
        this.scene.photo(this.level);
        this.canvas.setAttribute('aria-label','Family photo · Mama and all ' + this.level.babies.length + ' rescued quackers');
    }
}
