class ElxaTestLabDamage {
    static labels = {
        glass:['Glass starred','Glass crack spreading'], box:['Box corner crushed','Box flattened'],
        pad:['Spring pad leaning','Spring pad jammed'], fan:['Fan grille dented','Fan stalled'],
        support:['Desk leg bent','Desk leg folded']
    };

    constructor(lab) {
        this.lab = lab;
        this.hits = new Map();
        this.loadedPanes = new Map();
        this.bentSupports = new Map();
    }

    // Several compound contacts can describe one blow. Keep its strongest contact and
    // wait until the solver finishes before changing an outline or releasing an axle.
    hit(body,other,collision) {
        // A bumper strike reaches the axle at that end even when the rim meets a wall first.
        let target = body;
        if (body.label === 'wagon') {
            const point = ElxaTestLabMachines.localPoint(body,collision.supports[0]);
            const normal = Matter.Vector.rotate(collision.normal,-body.angle);
            if (Math.abs(normal.x)<.7 || Math.abs(point.x)<44) return;
            target = body.wheels.find(wheel=>Math.sign(wheel.axleX)===Math.sign(point.x));
            if (!target) return;
        }
        const type = target.label;
        if (type !== 'wheel' && !ElxaTestLabDamage.labels[type]) return;
        if ((target.damage === 2 && type !== 'glass') || (type === 'wheel' && !target.plugin.wagon)) return;
        if (this.lab.engine.timing.timestamp < (target.nextHit ?? 0)) return;
        const normal = collision.normal;
        const sideways = Math.abs(normal.x*Math.cos(body.angle)+normal.y*Math.sin(body.angle));
        if (type === 'support' && sideways < .58) return;
        if (type === 'wheel' && other.isStatic && Math.abs(normal.x)<.5 && Math.abs(body.velocity.y)<6) return;
        let strongest = this.hits.get(target)?.strength || 0;
        for (let i=0; i<collision.supportCount; i++) {
            const point = collision.supports[i];
            const local = ElxaTestLabMachines.localPoint(body,point);
            if (type === 'fan' && local.y > 5) continue;
            if (type === 'pad' && (local.y > 1 || other.mass < 8 || other.isStatic)) continue;
            if (type === 'box' && other.isStatic && Math.abs(body.velocity.y)<6 && Math.abs(body.velocity.x)<6) continue;
            const speed = this.lab.contactSpeed(body,other,point,normal);
            const newLoad = type==='glass' && body.damage===2 && other.mass>=18 && !other.isStatic &&
                other!==body.spreadingBall && local.y<0 && Math.abs(normal.y)>.55;
            const strength = newLoad ? Math.max(6,speed) : speed*Math.min(1,Math.sqrt(other.mass/10));
            if (strength < 2.4 || strength <= strongest) continue;
            strongest = strength;
            this.hits.set(target,{strength,local,x:point.x});
        }
    }

    load(body,other,collision) {
        if (other.isStatic || Math.abs(collision.normal.y)<.55 || other.position.y >= body.position.y) return;
        if (body.label === 'glass') {
            if (other===body.spreadingBall && Math.abs(ElxaTestLabMachines.localPoint(body,other.position).x-body.crackX)>45) {
                body.spreadingBall=null;
            }
            if (other.mass >= 18) {
                // The load nearest a bent support matters, including a CRT resting on glass.
                let loads = this.loadedPanes.get(body);
                if (!loads) this.loadedPanes.set(body,loads=[]);
                loads.push(other.position.x);
            }
            if (other.label === 'ball' && body.damage === 1 &&
                this.lab.engine.timing.timestamp >= body.nextHit) {
                const contact = collision.supports[0];
                const local = ElxaTestLabMachines.localPoint(body,contact);
                const tangentSpeed = (other.velocity.x-body.velocity.x)*Math.cos(body.angle) +
                    (other.velocity.y-body.velocity.y)*Math.sin(body.angle);
                if (Math.abs(local.x-body.crackX)<23 && Math.abs(tangentSpeed)>.3) {
                    body.damage = 2;
                    body.spreadingBall = other;
                    this.cue('glass');
                    this.lab.updateStatus();
                }
            }
        } else if (body.label === 'support' && body.damage === 1) {
            if (other.label === 'glass' || other.mass >= 18) {
                let loads = this.bentSupports.get(body);
                if (!loads) this.bentSupports.set(body,loads=[]);
                loads.push(other);
            }
        }
    }

    finishStep() {
        const time = this.lab.engine.timing.timestamp;
        for (const [body,hit] of this.hits) {
            const hard = body.label === 'box' || body.label === 'wheel' ? 5 : 6;
            body.wear = (body.wear || 0) + (hit.strength >= hard ? 1 : hit.strength/(hard*1.9));
            body.nextHit = time+180;
            if (body.wear < 1) continue;
            body.wear = 0;
            if (body.label === 'glass' && (body.damage || hit.strength>=12)) {
                this.lab.pendingBreaks.set(body,hit.x);
                continue;
            }
            body.damage = (body.damage || 0)+1;
            if (body.damage === 1) {
                body.damageSide = Math.sign(hit.local.x) || 1;
                body.crushFace = hit.local.y > 0 ? -1 : 1;
            }
            switch (body.label) {
                case 'glass': body.crackX = Math.max(-142,Math.min(142,hit.local.x)); break;
                case 'wheel': this.damageWheel(body); break;
                case 'support': this.reshapeLeg(body); break;
                case 'box': this.reshapeBox(body); break;
                case 'pad': body.shapeDirty = true; break;
                case 'fan': this.lab.syncHum(); break;
            }
            this.cue(body.label);
            this.lab.updateStatus();
        }
        this.hits.clear();
        for (const [leg,loads] of this.bentSupports) {
            if (leg.damage !== 1 || time < leg.nextHit) continue;
            const capX = leg.parts[1].position.x;
            const heavy = loads.some(load=>load.label !== 'glass' ||
                this.loadedPanes.get(load)?.some(x=>Math.abs(x-capX)<82));
            if (heavy) {
                leg.damage = 2;
                this.reshapeLeg(leg);
                this.cue('support');
                this.lab.updateStatus();
            }
        }
        this.loadedPanes.clear();
        this.bentSupports.clear();
    }

    cue(type) {
        if (!this.lab.sound || this.lab.audio?.state !== 'running') return;
        const notes = type === 'glass' ? [[2180,1750,.12]] : type === 'box' ? [[155,48,.085]] : [[310,74,.12]];
        this.lab.playNotes(notes,type === 'glass' ? 'sine' : 'triangle',.05,0);
    }

    damageWheel(wheel) {
        const wagon = wheel.plugin.wagon;
        const index = wagon.wheels.indexOf(wheel);
        const axle = wagon.axles[index];
        if (wheel.damage === 1) {
            // An eccentric hub lifts and lowers this corner as the wheel turns.
            axle.pointB = Matter.Vector.rotate({x:0,y:3.5},wheel.angle);
            axle.angleB = wheel.angle;
        } else {
            Matter.Composite.remove(this.lab.engine.world,axle);
            wagon.axles.splice(index,1);
            wagon.wheels.splice(index,1);
            wagon.lostWheels++;
            delete wheel.plugin.wagon;
            wheel.collisionFilter.group = 0;
            this.lab.props.push(wheel);
            const outward = Matter.Vector.rotate({x:Math.sign(wheel.axleX)*2.2,y:0},wagon.angle);
            Matter.Body.setVelocity(wheel,Matter.Vector.add(wheel.velocity,outward));
        }
        Matter.Sleeping.set(wheel,false);
        Matter.Sleeping.set(wagon,false);
    }

    reshapeLeg(leg) {
        const folded = leg.damage === 2, side = leg.damageSide;
        const oldFoot = folded ? 46 : 55, foot = folded ? 17 : 46;
        const kneeX = (folded ? 29 : 15)*side;
        const shoulderX = (folded ? 13 : 5)*side;
        const capY = -foot+4, heelY = foot-5;
        const beam = (ax,ay,bx,by) => ({
            x:(ax+bx)/2,y:(ay+by)/2,width:14,height:Math.hypot(bx-ax,by-ay)+2,
            angle:Math.atan2(by-ay,bx-ax)-Math.PI/2,fill:'#52766e'
        });
        leg.sections = [
            {x:shoulderX,y:capY,width:52,height:8,angle:0,fill:'#45625a'},
            beam(shoulderX,capY,kneeX,0),beam(kneeX,0,0,heelY),
            {x:0,y:heelY,width:34,height:10,angle:0,fill:'#657b6a'}
        ];
        const origin = ElxaTestLabMachines.worldPoint(leg,{x:0,y:oldFoot-foot});
        const parts = leg.sections.map(s=>{
            const p = Matter.Vector.add(origin,Matter.Vector.rotate(s,leg.angle));
            return Matter.Bodies.rectangle(p.x,p.y,s.width,s.height,{angle:leg.angle+s.angle});
        });
        const velocity = {...leg.velocity};
        Matter.Body.setParts(leg,parts);
        Matter.Body.setCentre(leg,origin);
        Matter.Body.setMass(leg,20);
        Matter.Body.setVelocity(leg,velocity);
        this.wakeLoad(leg);
    }

    reshapeBox(box) {
        const low = box.damage === 1 ? 20 : 4, high = box.damage === 1 ? 24 : 20;
        const face = box.crushFace, side = box.damageSide;
        const corners = box.damage === 1 ?
            [[-36,-20],[36,15],[36,20],[-36,20]] :
            [[-48,3],[-35,-4],[35,-4],[48,3],[48,4],[-48,4]];
        const outline = corners.map(([x,y])=>({x:x*side,y:y*face}));
        if (side*face < 0) outline.reverse();
        box.outline = outline;
        Matter.Body.translate(box,Matter.Vector.rotate({x:0,y:(high-low)*face},box.angle));
        ElxaTestLabDamage.setOutline(box,outline);
        this.wakeLoad(box);
    }

    static setOutline(body,outline) {
        const origin = {...body.position}, mass = body.mass;
        const points = outline.map(p=>ElxaTestLabMachines.worldPoint(body,p));
        Matter.Body.setVertices(body,points);
        Matter.Body.setPosition(body,Matter.Vertices.centre(points));
        Matter.Body.setCentre(body,origin);
        Matter.Body.setMass(body,mass);
    }

    wakeLoad(body) {
        Matter.Sleeping.set(body,false);
        // Release sleepers that were resting on the old surface, including stacked props.
        for (const prop of this.lab.props) if (prop.isSleeping) Matter.Sleeping.set(prop,false);
    }
}
