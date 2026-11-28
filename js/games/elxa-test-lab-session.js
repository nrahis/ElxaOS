class ElxaTestLabSession {
    static legSections = [
        { label:'cap', y:-51, width:52, height:8, fill:'#45625a' },
        { label:'stem', y:-1, width:14, height:92, fill:'#52766e' },
        { label:'foot', y:50, width:34, height:10, fill:'#657b6a' }
    ];

    static impactSounds = {
        metal: { wave:'sine', notes:[[385,360,.20],[964,906,.13],[1610,1540,.08]], gain:.037 },
        plastic: { wave:'triangle', notes:[[175,62,.085],[360,135,.042]], gain:.063 },
        glass: { wave:'sine', notes:[[1960,1900,.095],[3180,3050,.075]], gain:.029 }
    };

    constructor(win) {
        this.win = win;
        this.root = win.querySelector('.etl');
        this.root.insertAdjacentHTML('beforeend', [
            '<div class="etl-stage"><canvas width="800" height="416" tabindex="0" aria-label="Physics workshop" aria-describedby="etl-hint"></canvas></div>',
            '<div class="etl-controls"><button data-tool="play"></button><button data-tool="retry">↶ Retry setup</button>',
            '<button data-tool="reset">Fresh desk</button><button data-tool="slow" aria-pressed="false">¼ speed</button>',
            '<button data-tool="sound" aria-pressed="true">Sound on</button>',
            '<select class="etl-spawn" aria-label="Spawn item"><option value="">＋ Spawn item…</option></select>',
            '<button data-tool="remove" aria-pressed="false">Remove</button></div>',
            '<footer id="etl-hint"><span></span><button data-action="left" hidden>↶</button><button data-action="right" hidden>↷</button>',
            '<button data-action="power" hidden></button><button data-action="tape" hidden>Use tape</button><button data-tool="done" hidden>Done</button></footer>'
        ].join(''));
        this.canvas = this.root.querySelector('canvas');
        this.art = new ElxaTestLabArt(this.canvas);
        this.status = this.root.querySelector('.etl-status');
        this.play = this.root.querySelector('[data-tool=play]');
        this.spawnMenu = this.root.querySelector('.etl-spawn');
        for (const [type,name] of Object.entries(ElxaTestLabProps.names)) {
            this.spawnMenu.add(new Option(name,type));
        }
        this.hint = this.root.querySelector('#etl-hint span');
        this.done = this.root.querySelector('[data-tool=done]');
        this.removeButton = this.root.querySelector('[data-tool=remove]');
        this.actions = Object.fromEntries([...this.root.querySelectorAll('[data-action]')].map(button=>[button.dataset.action,button]));
        this.root.querySelector('footer').addEventListener('click',event=>{
            const action=event.target.closest('button')?.dataset.action;
            if (action) this.propAction(action);
        });
        this.spawnMenu.onchange = () => {
            this.setEditTool(this.spawnMenu.value);
            this.canvas.focus({preventScroll:true});
        };
        this.done.onclick = () => {
            this.setEditTool('');
            this.canvas.focus({preventScroll:true});
        };
        this.listeners = new AbortController();
        this.engine = Matter.Engine.create({ enableSleeping: true });
        this.sound = true;
        this.slow = false;
        this.frame = 0;
        this.tick = this.tick.bind(this);
        this.visible = () => win.isConnected && win.style.display !== 'none' && !document.hidden;
        const onVisibility = () => {
            if (this.visible()) this.wake();
            else { this.endGrab(); this.stopClock(); }
            this.syncHum();
        };
        this.observer = new MutationObserver(onVisibility);
        this.observer.observe(win, { attributes: true, attributeFilter: ['style'] });
        window.addEventListener('blur', () => this.endGrab(), { signal: this.listeners.signal });
        document.addEventListener('visibilitychange', onVisibility, { signal: this.listeners.signal });
        this.root.querySelector('.etl-controls').onclick = event => {
            const button = event.target.closest('button');
            if (!button) return;
            this.armAudio();
            switch (button.dataset.tool) {
                case 'play': this.togglePlay(); break;
                case 'retry': this.reset(this.started ? this.setup : this.snapshot()); break;
                case 'reset': this.reset(); break;
                case 'remove':
                    this.setEditTool(this.editTool === 'remove' ? '' : 'remove');
                    this.canvas.focus({preventScroll:true});
                    break;
                case 'slow':
                    this.slow = !this.slow;
                    button.setAttribute('aria-pressed', String(this.slow));
                    break;
                case 'sound':
                    this.sound = !this.sound;
                    button.setAttribute('aria-pressed', String(this.sound));
                    button.textContent = this.sound ? 'Sound on' : 'Sound off';
                    if (this.sound) { this.armAudio(); this.tone('duck'); }
                    this.syncHum();
                    break;
            }
        };
        this.canvas.onpointerdown = e => this.grab(e);
        this.canvas.onpointermove = e => this.move(e);
        this.canvas.onpointerup = this.canvas.onpointercancel = this.canvas.onlostpointercapture = e => {
            if (e.pointerId === this.drag?.id) this.endGrab(e.type === 'pointerup');
        };
        this.canvas.onkeydown = e => this.key(e);
        this.listenForImpacts();
        this.reset();
    }

    reset(setup) {
        this.endGrab();
        this.stopClock();
        const { Bodies, Body, Composite, Engine } = Matter;
        Composite.clear(this.engine.world, false);
        Engine.clear(this.engine);
        const wall = (x,y,w,h) => Bodies.rectangle(x,y,w,h,{label:'wall',isStatic:true});
        this.props = (setup?.props ?? ElxaTestLabProps.starter).map(({type,x,y,angle = 0,on,aim}) => {
            const body = ElxaTestLabProps.create(type,x,y);
            Body.setAngle(body,angle);
            ElxaTestLabMachines.alignWheels(body);
            if (type==='fan') { body.on=on ?? true; body.aim=aim ?? 0; }
            return body;
        });
        const width = this.canvas.width, floor = 374;
        // Extend the solid part outward so a fast throw still hits a wall between draws.
        const depth = width;
        this.floor = wall(width/2,floor+depth/2,width+2*depth,depth);
        Composite.add(this.engine.world,[
            this.floor,
            wall(width/2,-depth/2,width+2*depth,depth),
            wall(-depth/2,floor/2,depth,floor),
            wall(width+depth/2,floor/2,depth,floor),
            ...this.props.flatMap(body=>body.wheels ? [body,...body.wheels,...body.axles] : [body])
        ]);
        this.machines = new ElxaTestLabMachines(this);
        this.damage = new ElxaTestLabDamage(this);
        for (const strip of setup?.strips ?? []) {
            this.machines.addTape(this.props[strip.a],this.props[strip.b],strip.localA,strip.localB,strip.length);
        }
        this.effects = [];
        this.pendingBreaks = new Map();
        this.pendingScreens = new Set();
        this.brokenPanes = 0;
        this.selection = null;
        this.started = false;
        this.running = false;
        this.syncHum();
        this.lastSqueak = -Infinity;
        this.lastImpactSound = {};
        this.setup = this.snapshot();
        this.play.textContent = '▶ Drop test';
        this.status.textContent = 'Setup · Gravity paused';
        this.setEditTool('');
    }

    snapshot() {
        const props=this.props.map(({label,position,angle,on,aim})=>({type:label,...position,angle,on,aim}));
        const strips=this.machines.strips.map(s=>({a:this.props.indexOf(s.a),b:this.props.indexOf(s.b),
            localA:{...s.localA},localB:{...s.localB},length:s.joint.length}));
        return {props,strips};
    }

    setEditTool(type) {
        this.endGrab();
        this.editTool = type;
        this.selection = null;
        this.preview = null;
        this.tapeStart = null;
        this.spawnMenu.value = ElxaTestLabProps.names[type] ? type : '';
        this.removeButton.setAttribute('aria-pressed',String(type === 'remove'));
        this.canvas.classList.toggle('etl-editing',!!type);
        this.done.hidden = !type;
        if (this.spawnMenu.value) {
            this.preview = ElxaTestLabProps.create(type,400,110);
            this.hint.textContent = 'Click empty space to add a '+ElxaTestLabProps.names[type].toLowerCase()+'. Arrows aim, Enter places, Esc finishes.';
        } else if (type === 'bind') {
            this.hint.textContent = 'Click two different props where the tape should stick. N selects, Enter sticks.';
        } else if (type === 'remove') {
            this.hint.textContent = 'Click a prop or shard to remove it. N selects, Delete removes, Esc finishes.';
        } else {
            this.hint.textContent = 'Drag to arrange or toss. N selects, arrows move pillars or paused props, Delete removes, Space plays or pauses.';
        }
        this.syncActions();
        this.art.draw(this);
    }

    syncActions() {
        const prop=this.preview || this.selection;
        const fan=prop?.label==='fan';
        const rotate=prop && (fan || this.preview || !this.running) && !['bind','remove'].includes(this.editTool);
        for (const key of ['left','right']) {
            const btn=this.actions[key];
            btn.hidden=!rotate;
            btn.textContent=(fan ? 'Aim ' : 'Rotate ')+(key==='left' ? '↶' : '↷');
        }
        this.actions.power.hidden=!fan || this.editTool==='bind' || this.editTool==='remove';
        this.actions.power.textContent=prop?.on ? 'Switch fan off' : 'Switch fan on';
        this.actions.tape.hidden=prop?.label!=='tape' || !this.props.some(b=>b.label==='tape') || this.editTool==='bind' || this.editTool==='remove';
    }

    propAction(action) {
        const prop=this.preview || this.selection;
        if (!prop) return;
        if (action==='tape') this.setEditTool('bind');
        else if (action==='power' && prop.label==='fan') { prop.on=!prop.on; this.syncHum(); }
        else if (action==='left' || action==='right') {
            const turn=action==='left' ? -Math.PI/12 : Math.PI/12;
            if (prop.label==='fan') prop.aim+=turn;
            else if (this.preview || !this.running) {
                Matter.Body.rotate(prop,turn);
                ElxaTestLabMachines.alignWheels(prop);
                if (this.preview) this.aimPreview(prop.position);
                else this.place(prop,prop.position);
            }
        }
        this.syncActions(); this.wake(); this.art.draw(this);
        this.canvas.focus({preventScroll:true});
    }

    stickTape(body,point) {
        if (!body) return;
        const local=ElxaTestLabMachines.localPoint(body,point);
        if (!this.tapeStart) {
            this.tapeStart={body,local};
            this.hint.textContent='Now click the second prop where the strip should attach.';
        } else if (this.tapeStart.body!==body) {
            this.machines.addTape(this.tapeStart.body,body,this.tapeStart.local,local);
            this.tapeStart=null;
            this.hint.textContent='Strip attached. Click two more props or choose Done. Remove can peel a strip.';
            this.wake();
        }
        this.art.draw(this);
    }

    aimPreview(point) {
        const body = this.preview, {min,max} = ElxaTestLabProps.bounds(body);
        const x = Math.max(body.position.x-min.x,Math.min(this.canvas.width-max.x+body.position.x,point.x));
        const y = Math.max(body.position.y-min.y,Math.min(374-max.y+body.position.y,point.y));
        Matter.Body.setPosition(body,{x,y});
        ElxaTestLabMachines.alignWheels(body);
    }

    spawnPreview() {
        const body = this.preview;
        const occupants=Matter.Composite.allBodies(this.engine.world).filter(b=>!b.isStatic);
        if ([body,...(body.wheels ?? [])].some(part=>Matter.Query.collides(part,occupants).length)) {
            this.hint.textContent = 'That spot is occupied. Choose an empty spot for the next '+ElxaTestLabProps.names[body.label].toLowerCase()+'.';
            return;
        }
        this.props.push(body);
        Matter.Composite.add(this.engine.world,body.wheels ? [body,...body.wheels,...body.axles] : body);
        this.preview = ElxaTestLabProps.create(body.label,body.position.x,body.position.y);
        Matter.Body.setAngle(this.preview,body.angle);
        ElxaTestLabMachines.alignWheels(this.preview);
        if (body.label==='fan') {this.preview.aim=body.aim; this.preview.on=body.on;}
        this.hint.textContent = 'Click another empty spot to add more. Choose Done to grab and move props.';
        if (body.label==='tape') this.hint.textContent='Choose Use tape, then click two props to join them.';
        this.syncActions();
        this.wake();
        this.art.draw(this);
    }

    removeProp(body) {
        if (!body) return;
        if (this.drag?.body === body) this.endGrab();
        if (this.selection === body) this.selection = null;
        if (this.tapeStart?.body===body) this.tapeStart=null;
        for (const strip of [...this.machines.strips]) if (strip.a===body || strip.b===body) this.machines.peel(strip);
        if (body.wheels) for (const part of [...body.axles,...body.wheels]) Matter.Composite.remove(this.engine.world,part);
        Matter.Composite.remove(this.engine.world,body);
        this.props.splice(this.props.indexOf(body),1);
        if (body.label==='fan') this.syncHum();
        this.syncActions();
        for (const other of this.props) {
            if (other.payload===body) other.payload=null;
            if (other.isSleeping) Matter.Sleeping.set(other,false);
        }
    }

    erase(body) {
        if (!body) return;
        this.removeProp(body);
        if (this.started) this.updateStatus();
        this.wake();
        this.art.draw(this);
    }

    togglePlay() {
        this.endGrab();
        if (!this.started) { this.setup = this.snapshot(); this.started = true; }
        this.running = !this.running;
        this.syncHum();
        this.play.textContent = this.running ? 'Ⅱ Pause' : '▶ Resume';
        this.updateStatus();
        this.syncActions();
        if (this.running) this.wake();
        else this.stopClock();
    }

    updateStatus() {
        const state = [];
        if (!this.running) state.push('Paused');
        const damaged = new Map();
        for (const body of this.props) {
            let label;
            if (body.damage && ElxaTestLabDamage.labels[body.label]) label = ElxaTestLabDamage.labels[body.label][body.damage-1];
            if (body.label==='wagon') {
                if (body.lostWheels) label = body.lostWheels===2 ? 'Wagon on skids' : 'Wagon missing a wheel';
                else if (body.wheels.some(w=>w.damage)) label = 'Wagon wheel crooked';
            }
            if (body.screenCrack) label = body.screenCrack.shattered ? 'CRT screen shattered' : 'CRT cracked';
            if (body.punctureSide) label = body.air > 0 ? 'Duck leaking' : 'Duck deflated';
            if (label) damaged.set(label,(damaged.get(label) || 0)+1);
        }
        if (this.brokenPanes) damaged.set('Glass broken',this.brokenPanes);
        for (const [label,count] of damaged) state.push(count > 1 ? label+' ×'+count : label);
        this.status.textContent = state.join(' · ') || 'Test running';
    }

    listenForImpacts() {
        Matter.Events.on(this.engine,'collisionStart',({pairs}) => {
            for (const { collision } of pairs) {
                const a = collision.parentA, b = collision.parentB;
                const normal = collision.normal;
                const speed = Math.abs((a.velocity.x-b.velocity.x)*normal.x + (a.velocity.y-b.velocity.y)*normal.y);
                if (this.sound && this.audio?.state === 'running' && a.label !== 'duck' && b.label !== 'duck') {
                    let strike = 0;
                    for (let i=0; i<collision.supportCount; i++) {
                        strike = Math.max(strike,this.contactSpeed(a,b,collision.supports[i],normal));
                    }
                    this.playMaterialImpact(a.plugin.impactMaterial,strike);
                    if (a.plugin.impactMaterial !== b.plugin.impactMaterial) this.playMaterialImpact(b.plugin.impactMaterial,strike);
                }
                this.impact(a,b,collision,speed);
                this.impact(b,a,collision,speed);
            }
        });
        Matter.Events.on(this.engine,'collisionActive',({pairs}) => {
            for (const {collision} of pairs) {
                const {parentA:a,parentB:b} = collision;
                this.damage.load(a,b,collision);
                this.damage.load(b,a,collision);
                if (a.label==='pad') this.machines.padContact(a,b,collision,false);
                if (b.label==='pad') this.machines.padContact(b,a,collision,false);
                const duck = a.label === 'duck' ? a : b;
                if (duck.label !== 'duck') continue;
                const other = duck === a ? b : a;
                if (other.label === 'crt' && duck.air > 0) this.cushionLanding(other,duck,collision,true);
                if (this.drag && !duck.punctureSide) this.checkPuncture(duck,other,collision);
            }
        });
    }

    impact(body,other,collision,speed) {
        this.damage.hit(body,other,collision);
        this.damage.load(body,other,collision);
        switch (body.label) {
            case 'wagon':
                this.machines.bumpWagon(body,other,collision);
                break;
            case 'pad':
                this.machines.padContact(body,other,collision,true);
                break;
            case 'crt':
                if (other.label === 'duck') this.cushionLanding(body,other,collision);
                else this.checkScreenImpact(body,other,collision);
                break;
            case 'duck':
                this.checkPuncture(body,other,collision);
                if (!body.punctureSide && speed > 2.4 && this.engine.timing.timestamp-this.lastSqueak > 260) {
                    this.lastSqueak = this.engine.timing.timestamp;
                    this.tone('duck');
                }
                break;
        }
    }

    // The end of a swinging leg can strike much faster than its center moves.
    contactSpeed(a,b,point,normal) {
        const dx = a.velocity.x-a.angularVelocity*(point.y-a.position.y)-b.velocity.x+b.angularVelocity*(point.y-b.position.y);
        const dy = a.velocity.y+a.angularVelocity*(point.x-a.position.x)-b.velocity.y-b.angularVelocity*(point.x-b.position.x);
        return Math.abs(dx*normal.x+dy*normal.y);
    }

    cushionLanding(crt,duck,collision,alreadyTouching = false) {
        const descent = crt.velocity.y-duck.velocity.y;
        if (descent < 1 || crt.position.y >= duck.position.y || Math.abs(collision.normal.y) < .45) return;
        // Air can cushion a load when the duck is backed by the floor or another prop.
        const bottom = duck.vertices.reduce((low,v) => v.y > low.y ? v : low);
        // Allow a little travel while the rubber rebounds between the load and its support.
        const probe = {x:bottom.x,y:bottom.y+7};
        const backing = probe.y >= 374 ? this.floor :
            Matter.Query.point(this.props,probe).find(body => body !== duck && body !== crt);
        if (!backing) return;
        const absorbed = duck.air * .84;
        if (!alreadyTouching) this.checkScreenImpact(crt,backing,collision,1-absorbed);
        const loadSpeed = Math.max(0,crt.velocity.y-backing.velocity.y);
        Matter.Body.setVelocity(crt,{x:crt.velocity.x, y:crt.velocity.y-loadSpeed*absorbed});
        duck.squash = Math.min(.42,descent*.055)*duck.air;
    }

    checkScreenImpact(crt,other,collision,transmission = 1) {
        const crack = crt.screenCrack;
        const time = this.engine.timing.timestamp;
        // Several corners or compound parts can report contacts from the same blow.
        if (other.label === 'duck' || crack?.shattered || (crack && time-crack.time < 100)) return;
        const {normal,supports,supportCount} = collision;
        // A fixed surface takes the full strike. Loose pieces give way on impact.
        const resistance = Math.sqrt(crt.inverseMass/(crt.inverseMass+other.inverseMass));
        const threshold = other.label === 'support' ? 4.1 : 5.4;
        for (let i = 0; i < supportCount; i++) {
            const point = supports[i];
            if (this.contactSpeed(crt,other,point,normal)*resistance*transmission < threshold) continue;
            if (crack) {
                crack.shattered = true;
                this.pendingScreens.add(crt);
            } else {
                const local = Matter.Vector.rotate(Matter.Vector.sub(point,crt.position),-crt.angle);
                crt.screenCrack = { x:Math.max(-27,Math.min(10,local.x)), y:Math.max(-16,Math.min(7,local.y)), time };
            }
            this.tone('glass');
            this.updateStatus();
            return;
        }
    }

    checkPuncture(duck,shard,collision) {
        if (duck.punctureSide || shard.label !== 'shard') return;
        const { Vector } = Matter;
        const held = this.drag?.body === shard || this.drag?.body === duck;
        for (let i = 0; i < collision.supportCount; i++) {
            const point = collision.supports[i];
            const offset = Vector.sub(point,shard.position);
            const along = Vector.rotate(offset,-shard.angle).x;
            if (along > shard.cutEnds.left+8 && along < shard.cutEnds.right-8) continue;
            const fromDuck = Vector.sub(point,duck.position);
            const vx = shard.velocity.x - shard.angularVelocity*offset.y - duck.velocity.x + duck.angularVelocity*fromDuck.y;
            const vy = shard.velocity.y + shard.angularVelocity*offset.x - duck.velocity.y - duck.angularVelocity*fromDuck.x;
            if (!held && Math.hypot(vx,vy) < 1.5) continue;
            duck.punctureSide = Vector.rotate(fromDuck,-duck.angle).x < 0 ? -1 : 1;
            this.hiss();
            this.updateStatus();
            return;
        }
    }

    deflateDuck(duck) {
        duck.air = Math.max(0,duck.air-1/80);
        if (duck.air < .0001) duck.air = 0;
        const flat = 1-duck.air;
        // The short jet points out of the tear in duck-local space, even when tumbling.
        const thrust = Math.max(0,1-flat/.24)*duck.mass*.0032;
        if (thrust > 0) {
            const recoil = -duck.punctureSide*thrust;
            Matter.Body.applyForce(duck,duck.position,{x:Math.cos(duck.angle)*recoil,y:Math.sin(duck.angle)*recoil});
        }
        const outline = duck.outline.map(v => Matter.Vector.rotate({
            x:v.x*(1+.12*flat), y:v.y*(1-.74*flat)
        },duck.angle));
        // Keep the same grabbable body and rubber mass as its outline collapses.
        const mass = duck.mass;
        Matter.Body.setVertices(duck,outline);
        Matter.Body.setMass(duck,mass);
        duck.restitution = .56*duck.air;
        Matter.Sleeping.set(duck,false);
        if (!duck.air) this.updateStatus();
    }

    breakGlass(pane,impactX) {
        const { Vector } = Matter;
        this.removeProp(pane);
        this.brokenPanes++;
        // Each piece shares a slanted seam with its neighbour before the impact scatters them.
        const top = [-149,-76,-16,66,149], bottom = [-149,-89,3,52,149];
        for (let i = 0; i < 4; i++) {
            const points = [{x:top[i],y:-7},{x:top[i+1],y:-7},{x:bottom[i+1],y:7},{x:bottom[i],y:7}];
            const center = Vector.add(pane.position,Vector.rotate(Matter.Vertices.centre(points),pane.angle));
            const side = Math.sign(center.x-impactX) || 1;
            this.addShard(center,points,pane.angle,{x:pane.velocity.x+side*(1+i*.22), y:pane.velocity.y+.8},side*.045);
        }
        for (let i=0; i<16; i++) this.effects.push({
            x:impactX, y:pane.position.y, vx:(Math.random()-.5)*8, vy:-1-Math.random()*5, life:.25+Math.random()*.35
        });
        this.tone('glass');
        this.updateStatus();
    }

    addShard(center,points,angle,velocity,spin,color = '#83d9d4') {
        const { Body, Composite } = Matter;
        const shard = ElxaTestLabProps.shard(center.x,center.y,points,color);
        Body.setAngle(shard,angle);
        Body.setVelocity(shard,velocity);
        Body.setAngularVelocity(shard,spin);
        this.props.unshift(shard);
        Composite.add(this.engine.world,shard);
    }

    scatterScreenGlass(crt) {
        const {min,max} = crt.bounds;
        const face = Matter.Vector.add(crt.position,Matter.Vector.rotate({x:-8,y:-5},crt.angle));
        for (let i=0; i<3; i++) {
            // Eject past the case so the collision solver doesn't trap chips inside it.
            let side = i === 1 ? 1 : -1;
            if (min.x < 35) side = 1;
            if (max.x > 765) side = -1;
            const x = side < 0 ? min.x-13 : max.x+13;
            // Two chips skim out to the sides where low props can catch them.
            // The last one arcs higher. All three still need actual contact to puncture.
            const low = i < 2;
            const y = Math.max(10,Math.min(363,low ? face.y+13-i*3 : face.y-8));
            const points = [{x:-10,y:1},{x:6+i,y:-5},{x:7-i,y:4}];
            this.addShard({x,y},points,side*i*.2,{x:side*(3+i*.5),y:low ? .5 : -3.4},side*.1,'#5fa091');
        }
        for (let i=0; i<10; i++) this.effects.push({
            x:face.x,y:face.y,vx:(Math.random()-.5)*7,vy:-1-Math.random()*4,life:.3+Math.random()*.2
        });
    }

    pointer(e) {
        const r = this.canvas.getBoundingClientRect();
        return { x:Math.max(0,Math.min(800,(e.clientX-r.left)*800/r.width)), y:Math.max(0,Math.min(374,(e.clientY-r.top)*416/r.height)) };
    }

    grab(e) {
        if (this.drag || e.button !== 0) return;
        this.canvas.focus({preventScroll:true});
        this.armAudio();
        const point = this.pointer(e);
        if (this.preview) {
            this.aimPreview(point);
            this.spawnPreview();
            return;
        }
        const hit = Matter.Query.point(Matter.Composite.allBodies(this.engine.world),point).filter(b=>!b.isStatic).at(-1);
        const body = hit?.plugin.wagon || hit;
        if (this.editTool==='bind') { this.stickTape(body,point); return; }
        if (this.editTool==='remove') {
            const strip=this.machines.stripAt(point);
            if (strip) { this.machines.peel(strip); this.wake(); this.art.draw(this); return; }
        }
        if (this.editTool === 'remove') { this.erase(body); return; }
        this.selection = body || null;
        this.syncActions();
        if (body) {
            this.drag = { id:e.pointerId, body, offset:Matter.Vector.sub(point,body.position), point, time:e.timeStamp, speed:0 };
            this.canvas.setPointerCapture(e.pointerId);
            if (this.running) {
                Matter.Sleeping.set(body,false);
                if (body.label === 'support') this.props.forEach(prop => Matter.Sleeping.set(prop,false));
                this.drag.spring = Matter.Constraint.create({ pointA:point, bodyB:body, pointB:this.drag.offset, length:0, stiffness:.19, damping:.13 });
                Matter.Composite.add(this.engine.world,this.drag.spring);
                this.wake();
            }
        }
        this.art.draw(this);
    }

    move(e) {
        if (this.preview) {
            this.aimPreview(this.pointer(e));
            if (!this.frame) this.art.draw(this);
            return;
        }
        if (!this.drag || this.drag.id !== e.pointerId) return;
        const point = this.pointer(e);
        const drag = this.drag;
        drag.speed = Math.hypot(point.x-drag.point.x,point.y-drag.point.y) / Math.max(1,e.timeStamp-drag.time);
        drag.point = point;
        drag.time = e.timeStamp;
        if (drag.spring) { drag.spring.pointA = point; this.wake(); }
        else this.place(this.drag.body,Matter.Vector.sub(point,this.drag.offset));
    }

    place(body,point) {
        const { min,max } = ElxaTestLabProps.bounds(body), p = body.position;
        const clamp = (value,lo,hi) => Math.max(lo,Math.min(hi,value));
        Matter.Body.setPosition(body,{
            x:clamp(point.x,p.x-min.x,800-(max.x-p.x)),
            y:clamp(point.y,p.y-min.y,374-(max.y-p.y))
        });
        ElxaTestLabMachines.alignWheels(body);
        if (!body.isStatic) {
            Matter.Body.setVelocity(body,{x:0,y:0});
            Matter.Body.setAngularVelocity(body,0);
        }
        this.props.filter(b => !b.isStatic).forEach(b => Matter.Sleeping.set(b,false));
        if (this.running) this.wake();
        else this.art.draw(this);
    }

    // Only a deliberate placement near a level surface gets help. The next physics step
    // takes over, so pulling the pillar away still drops whatever was balanced on it.
    settleOnSurface(body) {
        const { Body, Query } = Matter;
        const bottom = Math.max(...body.vertices.map(v => v.y));
        const surfaces = this.props.filter(prop => prop !== body && (prop.label === 'support' || prop.label === 'glass' || (prop.label==='box' && !prop.damage)) &&
            Math.cos(prop.angle) > .9997 && prop.speed < 1);
        const nearby = surfaces.map(prop => prop.label === 'support' ? prop.parts[1] : prop)
            .filter(top => Math.abs(bottom-top.bounds.min.y) <= 20 &&
                body.position.x >= top.bounds.min.x-6 && body.position.x <= top.bounds.max.x+6)
            .sort((a,b) => a.bounds.min.y-b.bounds.min.y);
        if (!nearby.length) return;

        const oldPosition = {...body.position}, oldAngle = body.angle;
        Body.setAngle(body,0);
        const base = Math.max(...body.vertices.map(v => v.y)) - body.position.y;
        for (const top of nearby) {
            const x = Math.max(top.bounds.min.x+8,Math.min(top.bounds.max.x-8,oldPosition.x));
            Body.setPosition(body,{x,y:top.bounds.min.y-base-.3});
            const inside = body.vertices.every(v => v.x >= 0 && v.x <= 800 && v.y >= 0 && v.y <= 374);
            if (inside && !Query.collides(body,this.props.filter(p => p !== body)).length) {
                this.place(body,body.position);
                return;
            }
        }
        Body.setPosition(body,oldPosition);
        Body.setAngle(body,oldAngle);
    }

    endGrab(placeOnRelease = false) {
        if (!this.drag) return;
        const {id,spring,body,time,speed} = this.drag;
        this.drag = null;
        if (spring) Matter.Composite.remove(this.engine.world,spring);
        if (this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
        if (placeOnRelease && !body.isStatic && (!this.running || speed < .55 || performance.now()-time > 100)) {
            this.settleOnSurface(body);
        }
    }

    key(e) {
        if (e.key==='Enter' && this.editTool==='bind' && this.selection) {
            e.preventDefault(); this.stickTape(this.selection,this.selection.position); return;
        }
        if (e.key === 'Escape' && this.editTool) { e.preventDefault(); this.setEditTool(''); return; }
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.erase(this.selection); return; }
        if (this.preview && e.key === 'Enter') { e.preventDefault(); if (!e.repeat) this.spawnPreview(); return; }
        if (e.key === ' ') { e.preventDefault(); if (!e.repeat) { this.armAudio(); this.togglePlay(); } return; }
        if (!this.preview && e.key.toLowerCase() === 'n' && this.props.length) {
            this.selection = this.props[(this.props.indexOf(this.selection)+1)%this.props.length];
            this.syncActions();
            this.art.draw(this); return;
        }
        const delta = { ArrowUp:[0,-8], ArrowDown:[0,8], ArrowLeft:[-8,0], ArrowRight:[8,0] }[e.key];
        if (this.preview && delta) {
            e.preventDefault();
            const {x,y} = this.preview.position;
            this.aimPreview({x:x+delta[0],y:y+delta[1]});
            this.art.draw(this);
            return;
        }
        if (this.selection && delta && (!this.running || this.selection.label === 'support')) {
            e.preventDefault();
            this.place(this.selection,{ x:this.selection.position.x+delta[0], y:this.selection.position.y+delta[1] });
        }
    }

    armAudio() {
        if (!this.sound || !window.AudioContext) return;
        try {
            this.audio ??= new AudioContext();
            if (this.audio.state === 'suspended') this.audio.resume().catch(() => {});
        } catch { /* Visual feedback also works without audio. */ }
    }

    tone(kind) {
        if (!this.sound || this.audio?.state !== 'running') return;
        const notes = kind === 'duck' ? [[730,1150,.065],[1100,650,.12]] : [[1850,600,.10],[2800,920,.14],[3400,1250,.09]];
        this.playNotes(notes,kind === 'duck' ? 'triangle' : 'sine',.055,kind === 'duck' ? .052 : .015);
    }

    syncHum() {
        const needed = this.sound && this.running && this.visible() && this.audio &&
            this.props.some(prop=>prop.label==='fan' && prop.on && prop.damage===2);
        if (needed && !this.hum) {
            const osc = this.audio.createOscillator(), gain = this.audio.createGain();
            osc.type = 'triangle';
            osc.frequency.value = 85;
            gain.gain.value = .022;
            osc.connect(gain); gain.connect(this.audio.destination);
            osc.onended = () => { osc.disconnect(); gain.disconnect(); };
            osc.start();
            this.hum = osc;
        } else if (!needed && this.hum) {
            this.hum.stop();
            this.hum = null;
        }
    }

    playMaterialImpact(material,strike) {
        const sound = ElxaTestLabSession.impactSounds[material];
        if (!sound || strike < .85) return;
        const now = this.audio.currentTime;
        if (now-(this.lastImpactSound[material] ?? -Infinity) < .09) return;
        this.lastImpactSound[material] = now;
        this.playNotes(sound.notes,sound.wave,sound.gain*Math.min(1,strike/7),0);
    }

    playNotes(notes,wave,volume,spacing) {
        const audio = this.audio, t = audio.currentTime;
        notes.forEach(([from,to,length],i) => {
            const osc = audio.createOscillator(), gain = audio.createGain();
            const start = t+i*spacing;
            osc.type = wave;
            osc.frequency.setValueAtTime(from,start); osc.frequency.exponentialRampToValueAtTime(to,start+length);
            gain.gain.setValueAtTime(.0001,start); gain.gain.exponentialRampToValueAtTime(volume,start+.007);
            gain.gain.exponentialRampToValueAtTime(.0001,start+length);
            osc.connect(gain); gain.connect(audio.destination); osc.start(start); osc.stop(start+length);
        });
    }

    hiss() {
        if (!this.sound || this.audio?.state !== 'running') return;
        const audio = this.audio;
        const buffer = audio.createBuffer(1,Math.floor(audio.sampleRate*.45),audio.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i=0; i<samples.length; i++) samples[i] = (Math.random()*2-1)*(1-i/samples.length)**2;
        const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
        source.buffer = buffer;
        filter.type = 'highpass';
        filter.frequency.value = 1900;
        gain.gain.value = .13;
        source.connect(filter); filter.connect(gain); gain.connect(audio.destination);
        source.start();
    }

    stopClock() {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.lastTime = null;
        this.accumulator = 0;
    }

    wake() {
        if (this.running && !this.frame && this.visible()) this.frame = requestAnimationFrame(this.tick);
    }

    containEscapedProps() {
        const width = this.canvas.width, floor = 374;
        for (const body of this.props) {
            const {x,y} = body.position;
            if (x >= 0 && x <= width && y >= 0 && y <= floor) continue;
            // An extreme throw or a grab spring can pull the center through a corner.
            // Use actual vertices here because Matter expands its bounds by velocity.
            let dx = 0, dy = 0;
            for (const vertex of body.vertices) {
                if (x < 0) dx = Math.max(dx,-vertex.x);
                if (x > width) dx = Math.min(dx,width-vertex.x);
                if (y < 0) dy = Math.max(dy,-vertex.y);
                if (y > floor) dy = Math.min(dy,floor-vertex.y);
            }
            const {x:vx,y:vy} = body.velocity;
            Matter.Body.translate(body,{x:dx,y:dy});
            Matter.Body.setVelocity(body,{
                x:dx*vx < 0 ? -vx*body.restitution : vx,
                y:dy*vy < 0 ? -vy*body.restitution : vy
            });
        }
    }

    tick(time) {
        this.frame = 0;
        if (!this.running || !this.visible()) { this.stopClock(); return; }
        const step = 1000/60;
        this.accumulator += Math.min(67,time-(this.lastTime ?? time))*(this.slow ? .25 : 1);
        this.lastTime = time;
        while (this.accumulator >= step) {
            this.machines.beforeStep();
            Matter.Engine.update(this.engine,step);
            this.damage.finishStep();
            this.machines.afterStep();
            for (const crt of this.pendingScreens) this.scatterScreenGlass(crt);
            this.pendingScreens.clear();
            for (const [pane,x] of this.pendingBreaks) this.breakGlass(pane,x);
            this.pendingBreaks.clear();
            for (const duck of this.props) {
                if (duck.label !== 'duck') continue;
                if (duck.punctureSide && duck.air > 0) this.deflateDuck(duck);
                duck.squash = Math.max(0,duck.squash-.025);
            }
            this.containEscapedProps();
            for (const p of this.effects) {
                p.life -= 1/60; p.x += p.vx; p.y += p.vy;
                p.vy += .16;
            }
            this.effects = this.effects.filter(p => p.life > 0);
            this.accumulator -= step;
        }
        this.art.draw(this);
        if (this.drag || this.effects.length || this.props.some(b => !b.isSleeping || (b.label==='fan' && b.on && b.damage!==2))) this.wake();
        else this.stopClock();
    }

    close() {
        this.running = false;
        this.syncHum();
        this.stopClock(); this.endGrab();
        this.listeners.abort(); this.observer.disconnect();
        Matter.Events.off(this.engine);
        Matter.Composite.clear(this.engine.world,false); Matter.Engine.clear(this.engine);
        this.audio?.close().catch(() => {});
    }
}

