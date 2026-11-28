class SussyCatGame {
    constructor(windowManager, gameData = {}) {
        this.windowManager = windowManager;
        this.gameData = gameData;
        this.art = './assets/games/sussycat/illustrated/';
        this.missions = [
            { name: 'Quick Sus Mission', story: 'The family just left for the store. Those glasses on the floor look awfully pushable.', time: 120, rooms: 3, noise: 3 },
            { name: 'Big Sus Adventure', story: 'Dinner reservations bought you a whole evening of mischief. Someone left the kitchen door open.', time: 100, rooms: 3, noise: 4 },
            { name: 'Ultimate Sus Challenge', story: 'The family is off on a day trip. Even the bathroom is yours to investigate.', time: 90, rooms: 4, noise: 5 },
            { name: 'Plotting Apprentice', story: 'A weekend away! Follow the little gold stars to try your first plotting powers.', time: 110, rooms: 4, noise: 5, powers: 2 },
            { name: 'Master Plotter', story: 'The suitcases are packed. Somewhere in the house, three little schemes are waiting.', time: 95, rooms: 4, noise: 6, powers: 3 },
            { name: 'Sus Mastermind', story: 'A whole month with the house to yourself. Four rooms, four schemes, one very suspicious cat.', time: 85, rooms: 4, noise: 7, powers: 4 },
            ...SussyCatHeist.missions
        ];
        this.rooms = [
            { key: 'living', name: 'Living Room', icon: 'sofa', floor: .60, items: ['Glasses','Floppy Disk','CD','Red Book','No-No Sign'], points: [10,10,15,10,-10] },
            { key: 'kitchen', name: 'Kitchen', icon: 'stove', floor: .61, items: ['Cherries','Orange','Banana','Fish','Suspicious Mushroom'], points: [5,10,10,15,-10] },
            { key: 'bedroom', name: 'Bedroom', icon: 'bed', floor: .55, items: ['Feather','Gold Key','Crystal','Purple Potion','Beetle'], points: [10,20,15,15,-5] },
            { key: 'bathroom', name: 'Bathroom', icon: 'shower', floor: .54, items: ['Water Bottle','Candle','Bone','Pink Potion','Firecracker'], points: [10,10,10,15,-10] },
            { key: 'laundry', name: 'Laundry Room', icon: 'washer', floor: .68 },
            { key: 'den', name: 'Computer Den', icon: 'monitor', floor: .65 }
        ];
        this.powers = ['Speed boost', 'Stealth mode', 'Bonus points', 'Extra time'];
        this.timeoutMessages = [
            'Oh no! Pushing Cat got REAL cocky and was way too sus!! His family came home and caught him red pawed, and now you know what time it is... TIME OUT!',
            "Busted! Pushing Cat was being so sus that he knocked over a plant! Now he's in the timeout corner thinking about his life choices...",
            "Uh oh! Pushing Cat got too confident and started doing the zoomies! The neighbors called and now it's timeout time!",
            'Caught! Pushing Cat was being so sus he forgot to cover his tracks! The family found paw prints EVERYWHERE! Timeout corner, here we come!',
            "Oops! Pushing Cat got so excited about being sus that he knocked his food bowl off the counter! Guess who's in timeout now?",
            'Yikes! Pushing Cat was being TOO sus and accidentally activated the robot vacuum! The chaos was too much - timeout it is!'
        ];
        this.keys = new Set();
        this.musicEnabled = true;
        this.screen = 'cover';
    }

    launch(programInfo) {
        this.id = `sussy-cat-${Date.now()}`;
        const win = this.windowManager.createWindow(this.id, programInfo.name, '<div class="sussy-cat-container" tabindex="-1"></div>',
            { width: '780px', height: '585px', x: '150px', y: '80px' });
        this.root = win.querySelector('.sussy-cat-container');
        const user = elxaOS.loginService?.getCurrentUser()?.username || 'guest';
        this.savePrefix = `elxaOS-sussy-cat-${user}-`;
        this.listeners = new AbortController();
        const options = { signal: this.listeners.signal };
        this.root.addEventListener('click', e => this.click(e), options);
        this.root.addEventListener('pointerdown', e => this.aim(e), options);
        this.root.addEventListener('keydown', e => this.keydown(e), options);
        this.root.addEventListener('keyup', e => {
            this.keys.delete(e.key.toLowerCase());
            if (e.key === 'Shift' && this.screen === 'play') this.refreshTools();
        }, options);
        window.addEventListener('blur', () => this.pause(), options);
        document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); }, options);
        this.onClose = ({ id }) => { if (id === this.id) this.destroy(); };
        elxaOS.eventBus.on('window.closed', this.onClose);
        this.cover();
        return this.id;
    }

    icon(name) {
        const paths = {
            'arrow-right': 'M4 12h15m-6-6 6 6-6 6',
            'chevron-right': 'm9 5 7 7-7 7',
            'star': 'm12 3 2.8 5.7 6.3 1-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.7l6.2-1Z',
            'star-four-points': 'm12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z',
            'paw': 'M6 16q1-2 3-4 3-3 6 0l3 4q2 4-2 4l-4-1-4 1q-4 0-2-4ZM3 9a1.6 2.2 0 1 0 3 0 1.6 2.2 0 1 0-3 0Zm5-4a1.5 2 0 1 0 3 0 1.5 2 0 1 0-3 0Zm5 0a1.5 2 0 1 0 3 0 1.5 2 0 1 0-3 0Zm5 4a1.6 2.2 0 1 0 3 0 1.6 2.2 0 1 0-3 0Z',
            'cursor-default-click': 'm5 3 3 16 4-5 5 6 3-3-5-5 6-2Z',
            'eye-off': 'm3 3 18 18M3 12s3-5 7-6m4 0c4 1 7 6 7 6s-1 3-4 4m-4 2c-5 1-10-6-10-6',
            'sofa': 'M5 11V7q0-2 2-2h10q2 0 2 2v4M3 10q2-1 3 2v2h12v-2q1-3 3-2v8H3Zm2 8v2m14-2v2',
            'stove': 'M4 4h16v16H4Zm0 5h16M8 13h8v4H8ZM7 6.5h1m3 0h1',
            'bed': 'M3 5v15m18-8v8M3 16h18M7 12V8h4v4m0-4h7q3 0 3 4H3',
            'shower': 'M4 20V6a3 3 0 0 1 6 0v2m-3 4a5 5 0 0 1 10 0Zm2 3-1 2m5-2-1 2m5-2-1 2',
            'music': 'M9 17V5l11-2v12m-11 2a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0Zm11-2a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0Z',
            'pause': 'M8 5v14m8-14v14',
            'washer': 'M4 3h16v18H4zM4 8h16M7 5.5h1m3 0h1m4 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
            'monitor': 'M3 4h18v13H3zM12 17v4m-5 0h10',
            'play': 'm6 4 14 8-14 8Z'
        };
        return `<svg class="sc-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
    }

    time(seconds) {
        seconds = Math.ceil(seconds);
        return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    }

    best(index) {
        try { return Number(localStorage.getItem(this.savePrefix + index)) || 0; }
        catch { return 0; }
    }

    cover() {
        this.screen = 'cover';
        this.root.innerHTML = `<section class="sc-cover">
            <div class="sc-cover-type"><h1>Sussy Cat<br><em>Adventure</em></h1>
            <p>The family’s out.<br>Pushing Cat is up to something.</p>
            <button class="sc-primary" data-action="missions">Choose a mission ${this.icon('arrow-right')}</button></div>
        </section>`;
        this.root.querySelector('button').focus({ preventScroll: true });
    }

    menu() {
        this.stopRun();
        this.screen = 'menu';
        this.root.innerHTML = `<section class="sc-menu"><aside class="sc-book-cover"><h2>Sussy Cat<br><em>Adventure</em></h2></aside>
            <div class="sc-menu-body"><h2>Choose a mission</h2>
            <div class="sc-missions">${this.missions.map((m,i) => {
                const best = this.best(i);
                return `<button class="sc-mission" data-mission="${i}"><span class="sc-number">${String(i+1).padStart(2,'0')}</span>
                    <span><strong>${m.name}</strong><small>${m.route?.length ?? m.rooms} rooms &middot; ${this.time(m.time)}${best ? ` &middot; Best ${best}` : m.powers ? ` &middot; ${m.powers} powers` : ''}</small></span>${this.icon(best ? 'star' : 'chevron-right')}</button>`;
            }).join('')}</div></div></section>`;
        this.root.querySelector(`[data-mission="${this.index ?? 0}"]`).focus({ preventScroll: true });
    }

    briefing(index) {
        this.index = index;
        this.screen = 'brief';
        const m = this.missions[index];
        this.root.innerHTML = `<section class="sc-paper-screen"><article class="sc-paper">
            <span class="sc-kicker">Mission ${String(index+1).padStart(2,'0')} &nbsp;/&nbsp; ${this.time(m.time)}</span>
            <h2>${m.name}</h2><p>${m.story}</p>
            <div class="sc-instructions"><p>${this.icon('paw')} ${m.prizes ? 'Collect the little keepsakes and stash the marked prizes under the bed. Use E or the action button beside a prize.' : `Find all ${m.rooms * 4} keepsakes. Avoid items marked <b>!</b>.`}</p>
            <p>${this.icon('cursor-default-click')} Click the floor to walk, or use WASD or the arrow keys.</p>
            <p>${this.icon('eye-off')} Hold Shift or toggle Sneak to move quietly. Hide in the bedroom to lower suspicion.</p>
            ${m.powers ? `<p>${this.icon('star-four-points')} Walk over gold stars to activate a plotting power.</p>` : ''}</div>
            <div class="sc-actions"><button class="sc-primary" data-action="start">Start mission ${this.icon('arrow-right')}</button>
            <button class="sc-secondary" data-action="missions">Missions</button></div>
        </article></section>`;
        this.root.querySelector('.sc-primary').focus();
    }

    click(e) {
        const btn = e.target.closest('button');
        if (!btn) return;
        if (btn.dataset.prop === 'keyboard' && this.heist?.onDesk && this.screen === 'play') {
            this.heist.descend(true);
            this.root.focus();
            return;
        }
        if (btn.dataset.mission !== undefined) return this.briefing(Number(btn.dataset.mission));
        if (btn.dataset.room !== undefined && this.screen === 'play') return this.travel(Number(btn.dataset.room));
        switch (btn.dataset.action) {
            case 'missions': this.menu(); break;
            case 'start': this.start(); break;
            case 'next': this.briefing(this.index + 1); break;
            case 'pause': this.pause(); break;
            case 'resume': this.resume(); break;
            case 'hide': this.hide(); break;
            case 'interact': this.heist?.act(); this.root.focus(); break;
            case 'sneak': this.sneaking = !this.sneaking; this.refreshTools(); this.root.focus(); break;
            case 'music': this.musicEnabled = !this.musicEnabled; this.syncMusic(); this.refreshTools(); this.root.focus(); break;
        }
    }

    keydown(e) {
        const key = e.key.toLowerCase();
        if (this.screen === 'paused' && key === 'p' && !e.repeat) { e.preventDefault(); this.resume(); return; }
        if (this.screen !== 'play' || e.ctrlKey || e.altKey || e.metaKey) return;
        if (!['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','shift',' ','p','h','m','e'].includes(key)) return;
        if (key === ' ' && e.target.closest('button')) return;
        e.preventDefault();
        this.keys.add(key);
        if (e.repeat) return;
        if (key === ' ') this.travel((this.roomIndex + 1) % this.activeRooms.length);
        if (key === 'e') this.heist?.act();
        if (key === 'shift') this.refreshTools();
        if (key === 'h') this.hide();
        if (key === 'p') this.pause();
        if (key === 'm') { this.musicEnabled = !this.musicEnabled; this.syncMusic(); this.refreshTools(); }
    }

    syncMusic() {
        if (this.screen === 'play' && this.musicEnabled) {
            if (!this.music) {
                this.music = new Audio('./assets/games/sussycat/magicdustbin.mp3');
                this.music.loop = true;
                this.music.volume = .3;
            }
            this.music.play().catch(() => {});
        } else { this.music?.pause(); this.heist?.keysSound?.pause(); }
    }

    shuffle(values) {
        for (let i = values.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [values[i], values[j]] = [values[j], values[i]];
        }
        return values;
    }

    layOutRooms() {
        const powers = this.shuffle(this.activeRooms.map((_, i) => i)).slice(0, this.mission.powers || 0);
        return this.activeRooms.map((room, row) => {
            if (!room.items) return [];
            // Two staggered rows keep every pickup on the open floor and hazards avoidable.
            const slots = this.shuffle([[.16,.16],[.48,.16],[.80,.16],[.29,.76],[.59,.76],[.90,.76]]);
            return slots.map(([x,depth], col) => {
                if (this.heist && col !== 4 && col >= 2) return null;
                const power = powers.indexOf(row);
                if (col === 5 && power < 0) return null;
                return { x: x + (Math.random()-.5)*.045, y: room.floor + .035 + depth*(.91-room.floor),
                    col, name: col === 5 ? this.powers[power] : room.items[col], power: col === 5 ? power : -1, taken: false };
            }).filter(Boolean);
        });
    }

    start() {
        this.stopRun();
        this.screen = 'play';
        this.mission = this.missions[this.index];
        this.remaining = this.mission.time;
        this.score = this.count = this.suspicion = this.elapsed = 0;
        this.speedUntil = this.stealthUntil = 0;
        this.sneaking = false;
        this.activeRooms = this.mission.route ? this.mission.route.map(key => this.rooms.find(room => room.key === key)) : this.rooms.slice(0, this.mission.rooms);
        this.heist = this.mission.prizes ? new SussyCatHeist(this, this.mission) : null;
        this.loot = this.layOutRooms();
        this.goal = this.loot.flat().filter(item => item.col < 4).length + (this.mission.prizes?.length || 0);
        this.root.innerHTML = `<section class="sc-game">
            <header class="sc-dashboard"><div class="sc-mission-label"><small>Mission ${String(this.index+1).padStart(2,'0')}</small><strong>${this.mission.name}</strong></div>
            <div class="sc-stat"><small>Finds</small><b data-hud="finds"></b></div><div class="sc-stat"><small>Score</small><b data-hud="score"></b></div>
            <div class="sc-stat"><small>Time</small><b data-hud="time"></b></div>
            <button class="sc-icon-btn" data-action="music" aria-label="Music" title="Music (M)">${this.icon('music')}</button>
            <button class="sc-icon-btn" data-action="pause" aria-label="Pause" title="Pause (P)">${this.icon('pause')}</button></header>
            <nav class="sc-route" aria-label="Rooms">${this.activeRooms.map((r,i)=>`<button data-room="${i}" title="${r.name}">${this.icon(r.icon)} ${r.name} <small></small></button>`).join('')}</nav>
            ${this.heist ? '<div class="sc-casebook"><div class="sc-prizes" aria-label="Prizes to stash"></div><div class="sc-alert" role="status"></div></div>' : ''}
            <div class="sc-world" aria-label="Room floor"><div class="sc-props"></div><div class="sc-loot"></div><div class="sc-cat"></div></div>
            <div class="sc-controls"><div class="sc-sus"><label for="${this.id}-sus">Suspicion <strong data-hud="sus"></strong></label><meter id="${this.id}-sus" min="0" max="100" value="0"></meter></div>
            <button class="sc-tool" data-action="sneak" title="Toggle sneaking or hold Shift">${this.icon('paw')} Sneak</button>
            ${this.heist ? '<button class="sc-tool" data-action="interact" title="Use a nearby object (E)">Grab</button>' : ''}
            <button class="sc-tool" data-action="hide" title="Hide in the bedroom (H)">${this.icon('eye-off')} <span>Hide</span></button></div>
            <div class="sc-log" role="status"></div></section>`;
        this.world = this.root.querySelector('.sc-world');
        this.cat = this.world.querySelector('.sc-cat');
        this.hud = Object.fromEntries([...this.root.querySelectorAll('[data-hud]')].map(el => [el.dataset.hud, el]));
        this.meter = this.root.querySelector('meter');
        this.route = [...this.root.querySelectorAll('[data-room]')];
        this.size = { w: this.world.clientWidth, h: this.world.clientHeight };
        this.observer = new ResizeObserver(([entry]) => {
            const {width, height} = entry.contentRect;
            if (width && height) this.size = {w:width,h:height};
            else if (this.screen === 'play') this.pause();
        });
        this.observer.observe(this.world);
        this.enterRoom(0);
        this.updateScore();
        this.updateClock();
        this.setSuspicion(0, true);
        this.say(this.heist ? this.mission.hint : 'Find the four keepsakes in each room. Watch for the red !');
        this.syncMusic();
        this.beginLoop();
    }

    travel(index) {
        if (this.heist?.carry && index !== this.roomIndex && !this.hiding && !this.lairMotion) {
            this.heist.walkToExit(index);
        } else if (!this.lairMotion) this.enterRoom(index);
    }

    enterRoom(index) {
        if (index === this.roomIndex) { this.root.focus(); return; }
        this.roomIndex = index;
        this.room = this.activeRooms[index];
        this.hiding = this.usedLair = false;
        this.lairMotion = null;
        this.world.classList.remove('sc-under-bed');
        this.world.dataset.room = this.room.key;
        this.catScale = 1;
        this.target = null;
        this.x = .065;
        this.y = .84;
        this.facing = 'right';
        this.world.style.backgroundImage = `url("${this.art}${this.room.key}.webp")`;
        const layer = this.world.querySelector('.sc-loot');
        layer.replaceChildren();
        this.loot[index].forEach(item => {
            if (item.taken) return;
            const el = document.createElement('div');
            el.className = 'sc-pickup';
            el.style.left = item.x*100+'%';
            el.style.top = item.y*100+'%';
            el.title = item.name;
            if (item.power >= 0) {
                el.classList.add('sc-power');
                el.innerHTML = this.icon('star-four-points');
            } else {
                el.style.backgroundPosition = `${item.col*25}% ${this.rooms.indexOf(this.room)*100/3}%`;
                if (item.col === 4) el.classList.add('sc-hazard');
            }
            layer.append(el);
            item.element = el;
        });
        this.route.forEach((btn,i)=>btn.setAttribute('aria-current', String(i === index)));
        this.heist?.renderRoom();
        this.updateRoute();
        this.refreshTools();
        this.drawCat(false);
        this.say(this.room.key === 'bedroom' ? 'The Sussy Lair! Click the bed or press H to scoot underneath.' : this.heist?.roomHint() || `Pushing Cat slipped into the ${this.room.name.toLowerCase()}.`);
        this.root.focus({ preventScroll:true });
    }

    aim(e) {
        if (this.screen !== 'play' || this.lairMotion || e.button !== 0 || !this.world.contains(e.target)) return;
        const rect = this.world.getBoundingClientRect();
        const x = (e.clientX - rect.left)/rect.width, y = (e.clientY - rect.top)/rect.height;
        if (this.room.key === 'bedroom' && x < .35 && y > .24 && y < .54) { this.hide(); return; }
        if (this.hiding) return;
        this.heist?.cancelTravel();
        if (e.target.closest('[data-prop="keyboard"]')) return;
        if (this.heist?.pointAt(e.target)) { this.root.focus({preventScroll:true}); return; }
        this.target = {
            x: Math.max(.045, Math.min(.955, (e.clientX - rect.left)/rect.width)),
            y: Math.max(this.room.floor, Math.min(.955, (e.clientY - rect.top)/rect.height))
        };
        this.root.focus({ preventScroll:true });
    }

    beginLoop() {
        let last = performance.now();
        const frame = now => {
            if (this.screen !== 'play') return;
            if (this.windowManager.activeWindow !== this.id) { this.pause(); return; }
            const dt = Math.min(.1, (now - last) / 1000);
            last = now;
            this.tick(dt);
            if (this.screen === 'play') this.frame = requestAnimationFrame(frame);
        };
        this.frame = requestAnimationFrame(frame);
    }

    tick(dt) {
        this.elapsed += dt;
        const previous = Math.ceil(this.remaining);
        this.remaining = Math.max(0, this.remaining - dt);
        if (Math.ceil(this.remaining) !== previous) this.updateClock();
        if (this.remaining === 0) { this.finish('time'); return; }
        const inLairMotion = !!this.lairMotion;
        const moving = inLairMotion ? this.moveAtBed(dt) : !this.hiding && !this.heist?.onDesk && this.move(dt);
        if (this.screen !== 'play') return;
        this.heist?.tick(moving && !inLairMotion);
        if (this.suspicion >= 100) { this.finish('caught'); return; }
        const quiet = this.sneaking || this.keys.has('shift');
        const protectedByPower = this.elapsed < this.stealthUntil;
        const change = this.hiding ? -22 : moving && !quiet && !protectedByPower ? this.mission.noise : moving ? -.7 : -3;
        this.setSuspicion(this.suspicion + dt*change);
        if (this.suspicion >= 100) { this.finish('caught'); return; }
        if (moving && !inLairMotion) this.pickups();
    }

    move(dt) {
        const { w, h } = this.size;
        if (!w || !h) return false;
        let dx = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
        let dy = Number(this.keys.has('s') || this.keys.has('arrowdown')) - Number(this.keys.has('w') || this.keys.has('arrowup'));
        let distance = Infinity;
        if (dx || dy) { this.target = null; this.heist?.cancelTravel(); }
        else if (this.target) {
            dx = (this.target.x - this.x)*w;
            dy = (this.target.y - this.y)*h;
            distance = Math.hypot(dx,dy);
        }
        const length = Math.hypot(dx,dy);
        if (length < .001) { this.target = null; return false; }
        const quiet = this.sneaking || this.keys.has('shift');
        const speed = Math.min(w*.39, h*.74) * (quiet ? .48 : 1) * (this.elapsed < this.speedUntil ? 1.65 : 1) * (this.heist?.carry?.key === 'sock' ? .65 : 1);
        const step = Math.min(distance, dt*speed);
        const x = Math.max(.045, Math.min(.955, this.x + dx/length*step/w));
        const y = Math.max(this.room.floor, Math.min(.955, this.y + dy/length*step/h));
        if (step >= distance) this.target = null;
        if (x === this.x && y === this.y) return false;
        this.x = x;
        this.y = y;
        this.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        this.drawCat(true);
        return true;
    }

    drawCat(moving) {
        const side = this.facing === 'left' || this.facing === 'right';
        let col = side ? (moving ? Math.floor(this.elapsed*6)%2 : 0) : 2;
        let row = 0;
        if (this.hiding) { col = 1; row = 1; }
        else if (this.facing === 'up') { col = 0; row = 1; }
        this.cat.style.left = `${this.x*100}%`;
        this.cat.style.top = `${this.y*100}%`;
        this.cat.style.backgroundPosition = `${col*50}% ${row*100}%`;
        this.cat.style.transform = `translate(-50%, -97%) scale(${(this.facing === 'left' && !this.hiding ? -1 : 1) * this.catScale}, ${this.catScale})`;
    }

    pickups() {
        const {w,h} = this.size;
        const reach = Math.min(w*.042, h*.089);
        for (const item of this.loot[this.roomIndex]) {
            if (item.taken || Math.hypot((item.x-this.x)*w, (item.y-this.y)*h) > reach) continue;
            item.taken = true;
            item.element.remove();
            if (item.power >= 0) {
                const effects = ['Faster paws for 15 seconds.', 'Ten seconds of silent footsteps.', '+30 points!', 'Ten extra seconds!'];
                if (item.power === 0) this.speedUntil = this.elapsed + 15;
                if (item.power === 1) { this.stealthUntil = this.elapsed + 10; this.setSuspicion(this.suspicion-50); }
                if (item.power === 2) this.score += 30;
                if (item.power === 3) { this.remaining += 10; this.updateClock(); }
                this.say(`${item.name}! ${effects[item.power]}`);
            } else {
                const points = this.room.points[item.col];
                this.score += points;
                if (points > 0) this.count++;
                this.say(points > 0 ? `${item.name} pocketed! +${points} points.` : `Paws off the ${item.name.toLowerCase()}! ${points} points.`);
            }
            this.updateScore();
            this.updateRoute();
            if (this.count === this.goal) { this.finish('win'); return; }
            if (item.col < 4 && this.roomLeft(this.roomIndex) === 0) {
                this.say(`${this.room.name} cleared! Pick another room or press Space.`);
            }
        }
    }

    hide() {
        if (this.screen !== 'play' || this.room.key !== 'bedroom' || this.lairMotion) return;
        if (!this.hiding && this.usedLair && !this.heist?.carry) return;
        this.heist?.cancelTravel();
        this.lairMotion = this.hiding ? 'out' : 'approach';
        this.hiding = false;
        this.target = null;
        this.refreshTools();
        this.say(this.lairMotion === 'out' ? 'One paw out. Is the coast clear?' : 'Pushing Cat makes a beeline for the quilt…');
        this.root.focus();
    }

    moveAtBed(dt) {
        const under = this.lairMotion === 'under';
        const x = under ? .14 : .153, y = under ? .522 : .625;
        const dx = x - this.x, dy = y - this.y;
        const {w,h} = this.size;
        const distance = Math.hypot(dx*w, dy*h);
        const step = dt * (this.lairMotion === 'approach' ? w*.63 : h*.28);
        const fraction = distance ? Math.min(1, step/distance) : 1;
        this.x += dx*fraction;
        this.y += dy*fraction;
        this.facing = this.lairMotion === 'approach' ? (dx < 0 ? 'left' : 'right') : under ? 'up' : 'down';
        if (this.lairMotion !== 'approach') this.catScale = .43 + .57*Math.min(1, Math.max(0, (this.y-.522)/.103));
        if (fraction === 1) {
            if (this.lairMotion === 'approach') {
                this.lairMotion = 'under';
                this.world.classList.add('sc-under-bed');
            } else {
                this.hiding = under;
                this.usedLair = true;
                this.lairMotion = null;
                this.world.classList.toggle('sc-under-bed', under);
                this.say(under ? 'Tucked under the bed. Suspicion is falling.' : 'Back on the prowl!');
                this.refreshTools();
                if (under) this.heist?.stash();
            }
        }
        this.drawCat(!this.hiding);
        return true;
    }

    refreshTools() {
        const hide = this.root.querySelector('[data-action="hide"]');
        hide.disabled = this.room.key !== 'bedroom' || !!this.lairMotion || (this.usedLair && !this.hiding && !this.heist?.carry);
        hide.querySelector('span').textContent = this.hiding ? 'Leave lair' : 'Hide';
        hide.setAttribute('aria-pressed', String(this.hiding));
        this.root.querySelector('[data-action="sneak"]').setAttribute('aria-pressed',String(this.sneaking || this.keys.has('shift')));
        const music = this.root.querySelector('[data-action="music"]');
        music.setAttribute('aria-pressed',String(this.musicEnabled));
        music.title = this.musicEnabled ? 'Mute music (M)' : 'Enable music (M)';
    }

    roomLeft(index) {
        return this.loot[index].filter(item => item.col < 4 && !item.taken).length + (this.heist?.roomLeft(this.activeRooms[index].key) || 0);
    }

    updateRoute() {
        this.route.forEach((button,i) => {
            const left = this.roomLeft(i);
            button.querySelector('small').textContent = left || '✓';
            button.setAttribute('aria-label', `${this.activeRooms[i].name}, ${left} keepsakes left`);
        });
    }

    updateScore() {
        this.hud.score.textContent = this.score;
        this.hud.finds.textContent = `${this.count}/${this.goal}`;
    }

    updateClock() {
        this.hud.time.textContent = this.time(this.remaining);
        this.hud.time.classList.toggle('sc-urgent', this.remaining <= 15);
    }

    setSuspicion(value, force = false) {
        const previous = Math.round(this.suspicion);
        this.suspicion = Math.max(0, Math.min(100, value));
        const n = Math.round(this.suspicion);
        if (!force && n === previous) return;
        this.meter.value = n;
        this.hud.sus.textContent = `${n}%`;
        this.meter.classList.toggle('sc-danger', n >= 75);
        if (previous < 75 && n >= 75) this.say('That sounded suspicious! Sneak, stand still, or hide in the bedroom.');
    }

    say(text) {
        this.root.querySelector('.sc-log').textContent = text;
    }

    pause() {
        if (this.screen !== 'play') return;
        this.screen = 'paused';
        cancelAnimationFrame(this.frame);
        this.keys.clear();
        this.target = null;
        this.heist?.cancelTravel();
        this.music?.pause();
        this.heist?.keysSound?.pause();
        this.root.querySelector('.sc-game').inert = true;
        this.root.insertAdjacentHTML('beforeend', `<section class="sc-pause"><div class="sc-paper"><span class="sc-kicker">${this.mission.name}</span>
            <h2>Taking a catnap.</h2><div class="sc-actions"><button class="sc-primary" data-action="resume">Resume ${this.icon('play')}</button>
            <button class="sc-secondary" data-action="missions">Missions</button></div></div></section>`);
        if (this.windowManager.activeWindow === this.id) this.root.querySelector('[data-action="resume"]').focus({ preventScroll: true });
    }

    resume() {
        if (this.screen !== 'paused') return;
        this.root.querySelector('.sc-pause').remove();
        this.root.querySelector('.sc-game').inert = false;
        this.screen = 'play';
        this.refreshTools();
        this.root.focus();
        this.syncMusic();
        this.beginLoop();
    }

    finish(reason) {
        const win = reason === 'win';
        const timeBonus = win ? 2*Math.ceil(this.remaining) : 0;
        const total = this.score + timeBonus;
        if (win && total > this.best(this.index)) {
            try { localStorage.setItem(this.savePrefix+this.index, String(total)); } catch { /* Scores can be unavailable in private browsing. */ }
        }
        this.stopRun();
        this.screen = 'result';
        const title = win ? 'A clean getaway!' : reason === 'caught' ? 'Caught red-pawed!' : 'The family’s home!';
        const flavor = win ? (this.index === this.missions.length-1 ? 'A sock, a floppy disk and a duck. All under one bed. Pushing Cat has no idea how they got there.' : this.index === 5 ? 'Every keepsake accounted for. Pushing Cat is officially a Sus Mastermind.' : 'Everything is safely in the stash. Pushing Cat was asleep the whole time, obviously.') :
            reason === 'caught' ? this.timeoutMessages[Math.floor(Math.random()*this.timeoutMessages.length)] :
            'Keys in the front door! Pushing Cat looks innocent. The half-filled stash says otherwise.';
        this.root.innerHTML = `<section class="sc-paper-screen"><article class="sc-paper sc-report">
            <img class="sc-portrait" src="${this.art}${win ? 'portrait':'caught'}.webp" alt="">
            <span class="sc-kicker">Mission ${String(this.index+1).padStart(2,'0')} &middot; ${this.mission.name}</span><h2>${title}</h2><p>${flavor}</p>
            <dl class="sc-receipt"><div><dt>Keepsakes</dt><dd>${this.count}/${this.goal}</dd></div><div><dt>Finds &amp; powers</dt><dd>${this.score} pts</dd></div>
            <div><dt>Time bonus</dt><dd>${timeBonus} pts</dd></div><div><dt>Total</dt><dd>${total} pts</dd></div></dl>
            <div class="sc-actions">${win && this.index < this.missions.length-1 ? `<button class="sc-primary" data-action="next">Next mission ${this.icon('arrow-right')}</button>` : ''}
            <button class="${win && this.index < this.missions.length-1 ? 'sc-secondary':'sc-primary'}" data-action="start">Play again</button><button class="sc-secondary" data-action="missions">Missions</button></div>
        </article></section>`;
        this.root.querySelector('.sc-primary').focus();
    }

    stopRun() {
        cancelAnimationFrame(this.frame);
        this.observer?.disconnect();
        this.keys.clear();
        this.roomIndex = -1;
        this.heist?.keysSound?.pause();
        if (this.music) { this.music.pause(); this.music.currentTime = 0; }
    }

    destroy() {
        this.screen = 'closed';
        this.stopRun();
        this.listeners.abort();
        elxaOS.eventBus.off('window.closed', this.onClose);
        if (this.music) { this.music.removeAttribute('src'); this.music.load(); }
    }
}
