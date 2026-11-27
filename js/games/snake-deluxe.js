// Snake Deluxe Executive Training Suite
class SnakeDeluxe {
    static assets = 'assets/games/snake-deluxe/';
    static speeds = { intern: 330, employee: 230, manager: 165, executive: 115 };
    static perks = { speed: 'Fast lane', shield: 'Shield', magnet: 'Pickup magnet', double: 'Double points' };
    static vectors = { up:{x:0,y:-1}, down:{x:0,y:1}, left:{x:-1,y:0}, right:{x:1,y:0} };
    static keys = { ArrowUp:'up', w:'up', ArrowDown:'down', s:'down', ArrowLeft:'left', a:'left', ArrowRight:'right', d:'right' };

    constructor(windowManager, gameData = {}) {
        this.wm = windowManager;
        this.id = 'snake-deluxe-training';
        this.initialPace = gameData.difficulty;
    }

    read(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem('elxaOS-snake-deluxe-' + key)) ?? fallback;
        } catch { return fallback; }
    }

    save(key, value) {
        try { localStorage.setItem('elxaOS-snake-deluxe-' + key, JSON.stringify(value)); }
        catch { /* The session can still be played without persistent storage. */ }
    }

    launch() {
        if (this.wm.windows.has(this.id)) {
            this.wm.showWindow(this.id);
            this.wm.focusWindow(this.id);
            return this.id;
        }
        const unlocked = this.read('levels',[1]);
        this.unlocked = new Set([1,...(Array.isArray(unlocked) ? unlocked : []).filter(n => Number.isInteger(n) && n >= 1 && n <= SnakeDeluxeCourses.length)]);
        const awards = this.read('achievements',[]);
        this.awards = Array.isArray(awards) ? awards.filter(a => a && typeof a.id === 'string' && typeof a.name === 'string') : [];
        this.best = Math.max(0, Number(this.read('highscore',0)) || 0);
        this.coins = Math.max(0, Number(this.read('coins',0)) || 0);
        this.pace = this.read('pace',this.initialPace);
        if (!Object.hasOwn(SnakeDeluxe.speeds,this.pace)) this.pace = 'employee';
        this.volume = Math.min(1, Math.max(0, Number(this.read('volume',.3)) || 0));
        this.musicOn = this.read('music-enabled',true) === true;
        this.index = Math.max(...this.unlocked) - 1;
        this.mode = 'arcade';
        this.controller = new AbortController();
        const win = this.wm.createWindow(this.id,'<img src="assets/games/snake-deluxe/icon.png" alt="" style="width:1.2em;height:1.2em;vertical-align:middle"> Snake Deluxe Executive Training Suite',
            '<main class="sd-suite" tabindex="-1"></main>',{
                width:'812px',height:'642px',x:'80px',y:'34px'
            });
        this.root = win.querySelector('.sd-suite');
        this.onClose = ({id}) => { if (id === this.id) this.destroy(); };
        elxaOS.eventBus.on('window.closed',this.onClose);
        const options = {signal:this.controller.signal};
        this.root.addEventListener('click',e => {
            const b = e.target.closest('button');
            if (!b || b.disabled) return;
            if (b.dataset.course !== undefined) {
                this.index = Number(b.dataset.course);
                this.menu('course');
            } else if (b.dataset.choice !== undefined) this.reply(this.course.choices[Number(b.dataset.choice)]);
            else if (b.dataset.follow !== undefined) this.reply(this.followups[Number(b.dataset.follow)]);
            else if (b.dataset.dir) this.turn(b.dataset.dir);
            else this.action(b.dataset.act);
        },options);
        this.root.addEventListener('change',e => {
            if (e.target.matches('[data-pace]')) {
                this.pace=e.target.value; this.save('pace',this.pace);
            }
        },options);
        this.root.addEventListener('input',e => {
            if (e.target.matches('[data-volume]')) {
                this.volume=Number(e.target.value);
                if (this.audio) this.audio.volume=this.volume;
                this.save('volume',this.volume);
            }
        },options);
        document.addEventListener('keydown',e => this.key(e),options);
        document.addEventListener('visibilitychange',() => { if (document.hidden) this.suspend(); },options);
        window.addEventListener('blur',() => this.suspend(),options);
        this.observer = new MutationObserver(() => { if (!this.foreground()) this.suspend(); });
        this.observer.observe(win,{attributes:true,attributeFilter:['class','style']});
        this.splash();
        return this.id;
    }

    get course() { return SnakeDeluxeCourses[this.index]; }
    get number() { return String(this.index+1).padStart(2,'0'); }
    get cleared() {
        return this.unlocked.has(this.index+2) || (this.index === 9 && this.awards.some(a => a.id === 'snakesia_king'));
    }
    foreground() {
        return this.wm.activeWindow === this.id && !this.wm.windows.get(this.id)?.minimized && !document.hidden;
    }
    destroy() {
        cancelAnimationFrame(this.frame);
        elxaOS.eventBus.off('window.closed',this.onClose);
        this.observer?.disconnect();
        this.controller.abort();
        if (this.audio) { this.audio.pause(); this.audio.removeAttribute('src'); this.audio.load(); }
        this.audio = null;
    }
    music(play) {
        if (!play || !this.musicOn || !this.foreground()) { this.audio?.pause(); return; }
        if (!this.audio) {
            this.audio = new Audio(SnakeDeluxe.assets+'boardroomwriggle.ogg');
            this.audio.loop=true;
        }
        this.audio.volume=this.volume;
        this.audio.play().catch(() => {});
    }
    suspend() {
        if (this.screen === 'running') this.pause();
        this.music(false);
    }

    splash() {
        this.screen='title';
        this.root.innerHTML = `<section class="sd-title">
            <div class="sd-title-copy"><span class="sd-imprint">ElxaCorp &nbsp; / &nbsp; Games Division</span>
            <h1>Snake<br><i>Deluxe</i></h1><p>Executive Training Suite</p>
            <button class="sd-primary" data-act="enter">Open training suite <b>→</b></button></div>
            <div class="sd-title-foot"><span>ElxaCorp Business Solutions</span><span>Snakesia</span></div></section>`;
        this.root.querySelector('button').focus({preventScroll:true});
    }

    header(section) {
        return `<header class="sd-mast"><div class="sd-sign"><img src="${SnakeDeluxe.assets}icon.png" alt=""><div><strong>Snake <i>Deluxe</i></strong><small>Executive Training Suite</small></div></div>
            <span class="sd-section-name">${section}</span>
            <details class="sd-audio"><summary aria-label="Music settings" title="Music settings">♫</summary><div>
            <button data-act="music" aria-pressed="${this.musicOn}">Music ${this.musicOn?'on':'off'}</button>
            <label>Volume <input data-volume type="range" min="0" max="1" step=".05" value="${this.volume}"></label></div></details></header>`;
    }

    art() {
        return `<div class="sd-cover" role="img" aria-label="${this.course.name} assignment illustration" style="--sd-cover-pos:${this.index*100/9}%"></div>`;
    }
    menu(focus) {
        this.screen='menu';
        cancelAnimationFrame(this.frame);
        this.music(false);
        const practice = this.mode === 'practice';
        const locked = !this.unlocked.has(this.index+1);
        this.root.innerHTML = this.header('Training directory') + `<div class="sd-paper">
            <nav class="sd-tabs" aria-label="Training mode"><button data-act="arcade" aria-pressed="${!practice}">Arcade routes</button>
            <button data-act="practice" aria-pressed="${practice}">People practice</button><button data-act="record">My record</button></nav>
            <div class="sd-directory"><div class="sd-list"><h2>${practice?'Conversations':'Route directory'}</h2><div class="sd-entries">${SnakeDeluxeCourses.map((c,i) => {
                const available = this.unlocked.has(i+1);
                return `<button data-course="${i}" aria-current="${i===this.index}" class="${available || practice ? '' : 'sd-later'}"><b>${String(i+1).padStart(2,'0')}</b>
                    <span>${practice?c.skill:c.name}</span><em>${i===this.index?'▸':!practice&&!available?'–':''}</em></button>`;
            }).join('')}</div></div>
            <article class="sd-file">${this.art()}<div class="sd-file-copy">
            <div class="sd-kicker">${practice?'People practice':'Route'} &nbsp; / &nbsp; ${this.number} of 10</div>
            <h2>${practice?this.course.scene:this.course.name}</h2>
            <p>${practice?this.course.setup:this.course.delivery}</p>
            ${practice?`<p class="sd-note">Untimed · Try as many replies as you like.</p>`:`<label class="sd-pace">Pace <select data-pace>${Object.keys(SnakeDeluxe.speeds).map(k=>`<option value="${k}" ${k===this.pace?'selected':''}>${k[0].toUpperCase()+k.slice(1)}</option>`).join('')}</select></label>`}
            <button class="sd-primary" data-act="${practice?'talk':'route'}" ${locked&&!practice?'disabled':''}>${practice?'Start conversation':locked?'Clear route '+String(this.index).padStart(2,'0')+' to unlock':this.cleared?'Replay route':'Start route'} <b>${locked&&!practice?'':'→'}</b></button>
            </div></article></div></div>`;
        const target = focus==='course' ? '[data-course="'+this.index+'"]' : '[data-act="'+this.mode+'"]';
        this.root.querySelector(target)?.focus({preventScroll:true});
        if (focus === 'course' && this.root.clientWidth <= 560) this.root.closest('.window-content').scrollTop=0;
    }

    record() {
        this.screen = 'record';
        this.root.innerHTML=this.header('Personnel file')+`<section class="sd-paper sd-record"><div class="sd-kicker">Personnel file</div><h2>My training record</h2>
            <div class="sd-metrics"><span>Best score<strong>${this.best}</strong></span><span>Coins<strong>${this.coins}</strong></span><span>Routes open<strong>${this.unlocked.size} / 10</strong></span></div>
            <h3>Commendations</h3><ul></ul><button data-act="menu">Back to directory</button></section>`;
        const list=this.root.querySelector('ul');
        for (const name of this.awards.length ? this.awards.map(a=>a.name) : ['Finish a route to earn your first commendation.']) {
            const li=document.createElement('li'); li.textContent=name; list.append(li);
        }
        this.root.querySelector('[data-act="menu"]').focus();
    }

    action(act) {
        switch(act) {
            case 'enter': case 'menu': this.menu(); break;
            case 'arcade': case 'practice': this.mode=act; this.menu(); break;
            case 'record': this.record(); break;
            case 'route': if (this.unlocked.has(this.index+1)) this.route(); break;
            case 'next': if (this.index < 9) { this.index++; this.route(); } else this.menu(); break;
            case 'talk': this.afterRoute = this.screen === 'won'; this.talk(); break;
            case 'again': this.talk(); break;
            case 'pause': if(this.screen==='running') this.pause(); else if(this.screen==='paused') this.resume(); break;
            case 'music':
                this.musicOn=!this.musicOn; this.save('music-enabled',this.musicOn);
                this.music(this.screen==='running');
                const b=this.root.querySelector('[data-act="music"]');
                b.textContent='Music '+(this.musicOn?'on':'off'); b.setAttribute('aria-pressed',this.musicOn);
                break;
        }
    }

    talk() {
        this.screen='talk';
        const c=this.course;
        this.root.innerHTML=this.header('People practice')+`<section class="sd-paper sd-conversation">
            <div class="sd-convo-cover">${this.art()}<span>${c.name}</span></div>
            <div class="sd-dialog"><div class="sd-kicker">People practice &nbsp; / &nbsp; ${c.skill}</div><h2>${c.scene}</h2><p>${c.setup}</p>
            <blockquote><small>${c.speaker}</small>“${c.line}”</blockquote>
            <h3>What could you say or do?</h3><div class="sd-choices">${c.choices.map((choice,i)=>`<button data-choice="${i}">${choice[0]}</button>`).join('')}</div>
            <button class="sd-text" data-act="menu">Back to directory</button></div></section>`;
        this.focusDialogue();
    }
    focusDialogue() {
        const heading = this.root.querySelector('.sd-dialog h2');
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
        this.root.closest('.window-content').scrollTop = 0;
    }

    reply(choice) {
        const c=this.course;
        this.followups = choice[3] || [];
        this.screen='reply';
        this.root.querySelector('.sd-dialog').innerHTML=`<div class="sd-kicker">People practice &nbsp; / &nbsp; ${c.skill}</div><h2>${c.scene}</h2>
            <small class="sd-kicker">Your choice</small><p class="sd-said">${choice[0]}</p><blockquote><small>${c.speaker}</small>“${choice[1]}”</blockquote>
            <p>${choice[2]}</p>
            ${this.followups.length ? `<h3>What could you say next?</h3><div class="sd-choices">${this.followups.map((line,i)=>`<button data-follow="${i}">${line[0]}</button>`).join('')}</div>` : ''}
            <div class="sd-buttons"><button class="sd-primary" data-act="again">Try another reply</button>
            ${this.afterRoute && this.index<9 ? '<button data-act="next">Next route →</button>':''}<button data-act="menu">Directory</button></div>`;
        this.focusDialogue();
    }

    route() {
        cancelAnimationFrame(this.frame);
        this.screen='ready';
        this.snake=[{x:6,y:7},{x:5,y:7},{x:4,y:7}]; this.previous=this.snake;
        this.direction=SnakeDeluxe.vectors.right; this.queue=[];
        this.taken=0; this.score=0; this.runCoins=0; this.cats=0;
        this.effects={speed:0,shield:0,magnet:0,double:0};
        this.walls=new Set();
        for (const [x,y,width,height] of this.course.walls) {
            for(let dy=0;dy<height;dy++) for(let dx=0;dx<width;dx++) this.walls.add((y+dy)*15+x+dx);
        }
        this.items=[{x:9,y:7,kind:this.course.item}];
        this.spawn(this.course.item); this.spawn(this.course.item); this.spawn('coin'); this.spawn('cat');
        if(this.index>0) this.spawn(this.course.perk);
        this.root.innerHTML=this.header('Arcade training')+`<section class="sd-play">
            <div class="sd-board-col"><div class="sd-rail"><span>Route ${this.number}</span><strong>${this.course.name}</strong></div>
            <div class="sd-frame"><canvas aria-label="Snake board. Use arrow keys, W A S D, the direction buttons, or swipe."></canvas>
            <div class="sd-overlay" hidden><div></div></div></div></div>
            <aside class="sd-brief"><div class="sd-kicker">Route brief &nbsp; / &nbsp; ${this.number}</div><h2>${this.course.name}</h2>
            <p>${this.course.delivery}</p><div class="sd-goal"><img alt="" src="${SnakeDeluxeBoard.symbol(this.course.item).toDataURL()}"><div><small>${this.course.cargo}</small><strong data-count></strong></div></div>
            <progress max="${this.course.quota}" value="0" aria-label="Route pickups"></progress>
            <div class="sd-ledger"><span>Score <b data-score>0</b></span><span>Coins <b data-coins>0</b></span><span>Cats greeted <b data-cats>0</b></span></div>
            <div class="sd-cue" role="status"></div><div class="sd-steer" aria-label="Steering controls">${['up','left','down','right'].map((d,i)=>`<button data-dir="${d}" aria-label="Turn ${d}">${['↑','←','↓','→'][i]}</button>`).join('')}</div>
            <div class="sd-buttons"><button data-act="pause" disabled>Pause</button><button data-act="menu">Directory</button></div>
            <small class="sd-controls">Arrows / WASD / swipe to steer<br>Space to pause or resume</small></aside></section>`;
        const canvas=this.root.querySelector('canvas');
        this.board = new SnakeDeluxeBoard(canvas,this.index,this.walls);
        this.hud={};
        for(const key of ['count','score','coins','cats']) this.hud[key]=this.root.querySelector('[data-'+key+']');
        this.hud.progress=this.root.querySelector('progress');
        this.hud.cue=this.root.querySelector('.sd-cue');
        this.hud.pause=this.root.querySelector('[data-act="pause"]');
        this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.overlay=this.root.querySelector('.sd-overlay');
        let start=null;
        canvas.onpointerdown=e=>{start={x:e.clientX,y:e.clientY}; canvas.setPointerCapture(e.pointerId);};
        canvas.onpointercancel=()=>{start=null;};
        canvas.onpointermove=e=>{
            if(!start) return;
            const dx=e.clientX-start.x,dy=e.clientY-start.y;
            if(Math.max(Math.abs(dx),Math.abs(dy))<14) return;
            this.turn(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));
            start={x:e.clientX,y:e.clientY};
        };
        canvas.onpointerup=()=>{start=null;};
        this.hint='Choose a direction to start. The outside edge ends the route.';
        this.updateHud(); this.board.draw(this); this.root.focus({preventScroll:true});
    }

    spawn(kind) {
        const used=new Set(this.walls);
        for(const p of [...this.snake,...this.items]) used.add(p.y*15+p.x);
        // Keep the initial straightaway free for the guided first pickup.
        if(this.screen==='ready') { used.add(7*15+7); used.add(7*15+8); }
        const open=[];
        for(let i=0;i<225;i++) if(!used.has(i)) open.push(i);
        if(!open.length) return;
        const cell=open[Math.floor(Math.random()*open.length)];
        this.items.push({kind,x:cell%15,y:Math.floor(cell/15)});
    }
    turn(name) {
        if (!['ready','running'].includes(this.screen) || !this.foreground()) return;
        const dir=SnakeDeluxe.vectors[name];
        const last=this.queue.at(-1)||this.direction;
        if(last.x===-dir.x && last.y===-dir.y) return;
        if(this.screen==='ready') {
            this.direction=dir;
            this.hint=this.index?'Avoid the striped blocks. Teal diamonds give a temporary perk.':'Collect the cups. Gold coins and cats are optional.';
            this.resume();
        } else if(this.queue.length<2 && (last.x!==dir.x || last.y!==dir.y)) this.queue.push(dir);
    }

    key(e) {
        if (!this.foreground() || e.ctrlKey || e.altKey || e.metaKey || e.target.matches?.('input,select,textarea')) return;
        const dir=SnakeDeluxe.keys[e.key.length===1?e.key.toLowerCase():e.key];
        if (dir && ['ready','running'].includes(this.screen)) {
            e.preventDefault(); if(!e.repeat) this.turn(dir);
        } else if ((e.code==='Space' || e.key==='Escape') && ['running','paused'].includes(this.screen)) {
            if (e.code==='Space' && e.target.closest?.('button,summary') && !e.target.closest('[data-act="pause"],[data-dir]')) return;
            e.preventDefault(); if(!e.repeat) this.action('pause');
        }
    }
    updateHud() {
        this.hud.count.textContent=this.taken+' / '+this.course.quota;
        this.hud.progress.value=this.taken;
        this.hud.score.textContent=this.score; this.hud.coins.textContent=this.runCoins; this.hud.cats.textContent=this.cats;
        const active=Object.keys(this.effects).filter(k=>this.effects[k]>0).map(k=>SnakeDeluxe.perks[k]+' · '+this.effects[k]+' moves');
        this.hud.cue.textContent=active.length?active.join(' / '):this.hint;
    }
    pause() {
        this.screen='paused'; cancelAnimationFrame(this.frame); this.queue=[];
        this.music(false); this.board.draw(this);
        this.overlay.hidden=false;
        this.overlay.firstElementChild.innerHTML='<div class="sd-kicker">Route on hold</div><h2>Paused</h2><button class="sd-primary" data-act="pause">Resume route</button>';
        this.hud.pause.textContent='Resume';
    }
    resume() {
        this.screen='running'; this.overlay.hidden=true;
        this.hud.pause.disabled=false; this.hud.pause.textContent='Pause';
        this.previous=this.snake; this.updateHud(); this.music(true);
        this.root.focus({preventScroll:true});
        this.lastStep=performance.now(); this.lastDraw=0;
        this.frame=requestAnimationFrame(t=>this.animate(t));
    }
    animate(time) {
        if(this.screen!=='running') return;
        if(!this.foreground()) { this.pause(); return; }
        const period=SnakeDeluxe.speeds[this.pace]*(this.effects.speed ? .82 : 1);
        const moved = time-this.lastStep >= period;
        if(moved) {
            this.lastStep=time-(time-this.lastStep)%period;
            this.step();
            if(this.screen!=='running') return;
        }
        if(this.reduceMotion ? moved : time-this.lastDraw >= 32) {
            this.board.draw(this,this.reduceMotion ? 1 : Math.min(1,(time-this.lastStep)/period));
            this.lastDraw=time;
        }
        this.frame=requestAnimationFrame(t=>this.animate(t));
    }
    step() {
        this.direction=this.queue.shift()||this.direction;
        const old=this.snake[0];
        let x=old.x+this.direction.x,y=old.y+this.direction.y;
        if(this.effects.shield) { x=(x+15)%15; y=(y+15)%15; }
        if(x<0||x>=15||y<0||y>=15) return this.finish(false,'You reached the edge of the floor.');
        const item=this.items.find(p=>p.x===x&&p.y===y);
        const grow=item?.kind===this.course.item;
        if(!this.effects.shield) {
            if(this.walls.has(y*15+x)) return this.finish(false,'You bumped into a striped block.');
            const body=grow?this.snake:this.snake.slice(0,-1);
            if(body.some(p=>p.x===x&&p.y===y)) return this.finish(false,'You crossed your own trail.');
        }
        this.previous=this.snake; this.snake=[{x,y},...this.snake];
        if(!grow) this.snake.pop();
        let changed=false;
        if(item) { this.collect(item); changed=true; }
        if(this.effects.magnet && this.taken < this.course.quota) {
            const nearby=this.items.find(p=>p.kind===this.course.item && Math.abs(p.x-x)+Math.abs(p.y-y)===1);
            if(nearby) { this.collect(nearby); changed=true; }
        }
        if(this.taken>=this.course.quota) return this.finish(true);
        for(const key of Object.keys(this.effects)) {
            if(this.effects[key] && key!==item?.kind) { this.effects[key]--; changed=true; }
        }
        if(changed) this.updateHud();
    }
    collect(item) {
        this.items.splice(this.items.indexOf(item),1);
        if(item.kind===this.course.item) {
            this.taken++; this.score+=this.course.value*(this.effects.double?2:1);
            if(this.taken<this.course.quota) this.spawn(item.kind);
        } else if(item.kind==='coin') {
            this.coins++; this.runCoins++; this.save('coins',this.coins); this.spawn('coin');
        } else if(item.kind==='cat') {
            this.cats++; this.score+=5; this.spawn('cat'); this.hint='Cat greeted. Back to the delivery!';
        } else {
            this.effects[item.kind]=12;
        }
    }

    finish(won, reason='') {
        this.screen=won?'won':'lost';
        cancelAnimationFrame(this.frame); this.music(false);
        if(this.score>this.best) { this.best=this.score;this.save('highscore',this.best); }
        const newAwards=[];
        if(won) {
            if(this.index<9) { this.unlocked.add(this.index+2); this.save('levels',[...this.unlocked]); }
            this.award(newAwards);
        }
        const title=won?(this.index===9?'Executive training complete':'Delivery complete'):'Route interrupted';
        this.root.innerHTML=this.header('Route report')+`<section class="sd-paper sd-report">${this.art()}<div class="sd-dialog">
            <div class="sd-kicker">Route report &nbsp; / &nbsp; ${this.number} &nbsp; / &nbsp; ${this.course.name}</div><h2>${title}</h2>
            <p>${won?(this.index<9?'Next route open · '+SnakeDeluxeCourses[this.index+1].name:'All ten routes are open for replay.'):reason}</p>
            <div class="sd-metrics"><span>Score<strong>${this.score}</strong></span><span>Delivered<strong>${this.taken} / ${this.course.quota}</strong></span><span>Cats greeted<strong>${this.cats}</strong></span></div>
            ${newAwards.length?`<p class="sd-note">Commendation · ${newAwards.join(' · ')}</p>`:''}
            ${won?`<h3>People practice · ${this.course.scene}</h3><p>${this.course.setup}</p>`:''}
            <div class="sd-buttons">${won?'<button class="sd-primary" data-act="talk">Try the conversation</button>':'<button class="sd-primary" data-act="route">Retry route</button>'}
            ${won&&this.index<9?'<button data-act="next">Next route →</button>':''}<button data-act="menu">Directory</button></div></div></section>`;
        this.root.querySelector('.sd-primary').focus({preventScroll:true});
    }
    award(fresh) {
        const levels=[['first_level','Welcome to ElxaCorp!'],null,['garden_visitor','Garden Visitor'],['denali_driver','Denali Driver'],
            ['snakesia_citizen','Snakesia Citizen'],['math_genius','Numbers Genius'],['hacker_elite','Tech Elite'],['cat_sanctuary_hero','Cat Sanctuary Hero'],
            ['boardroom_boss','Boardroom Boss'],['snakesia_king','CEO of Snakesia!']];
        const list=[levels[this.index],this.cats>=3 && ['cat_lover','Cat Whisperer'],this.cats>=5 && ['mrs_snake_proud','Mrs. Snake-e is Proud!'],
            this.coins>=50 && ['coin_collector','Profit Collector'],this.score>=500 && ['high_scorer','High Performer'],
            this.score>=1000 && ['elxacorp_employee','Employee of the Month'],this.score>=2000 && ['snake_legend','Corporate Legend'],
            this.score>=this.course.value*this.course.quota*2 && ['perfectionist','Overachiever'],
            this.effects.speed && ['speed_demon','Efficiency Expert'],this.effects.shield && ['invincible_warrior','Executive Immunity'],
            this.effects.magnet && ['magnet_master','Corporate Magnetism'],this.effects.double && ['score_doubler','Profit Multiplier']];
        for(const entry of list.filter(Boolean)) {
            const [id,name]=entry;
            if(this.awards.some(a=>a.id===id)) continue;
            this.awards.push({id,name,dateEarned:new Date().toISOString()}); fresh.push(name);
        }
        if(fresh.length) this.save('achievements',this.awards);
    }
}
