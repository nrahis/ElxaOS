class ElxaTestLabMachines {
    constructor(lab) {
        this.lab = lab;
        this.strips = [];
        this.padKicks = new Map();
        this.cargoBumps = new Map();
        this.blowThisStep = false;
    }

    static worldPoint(body,local) {
        return Matter.Vector.add(body.position,Matter.Vector.rotate(local,body.angle));
    }

    static localPoint(body,world) {
        return Matter.Vector.rotate(Matter.Vector.sub(world,body.position),-body.angle);
    }

    static alignWheels(body) {
        if (!body.wheels) return;
        for (const wheel of body.wheels) {
            const hub = this.worldPoint(body,{x:wheel.axleX,y:13});
            const center = wheel.damage ? Matter.Vector.sub(hub,Matter.Vector.rotate({x:0,y:3.5},wheel.angle)) : hub;
            Matter.Body.setPosition(wheel,center);
            Matter.Body.setVelocity(wheel,{x:0,y:0});
            Matter.Body.setAngularVelocity(wheel,0);
            Matter.Sleeping.set(wheel,false);
        }
    }

    addTape(a,b,localA,localB,length) {
        const anchorA = ElxaTestLabMachines.worldPoint(a,localA);
        const anchorB = ElxaTestLabMachines.worldPoint(b,localB);
        const joint = Matter.Constraint.create({
            bodyA:a,bodyB:b,pointA:Matter.Vector.sub(anchorA,a.position),pointB:Matter.Vector.sub(anchorB,b.position),
            length:length ?? Math.max(2,Math.hypot(anchorB.x-anchorA.x,anchorB.y-anchorA.y)),
            stiffness:.22,damping:.14
        });
        const strip = {a,b,localA,localB,joint};
        this.strips.push(strip);
        Matter.Composite.add(this.lab.engine.world,joint);
        Matter.Sleeping.set(a,false); Matter.Sleeping.set(b,false);
        return strip;
    }

    peel(strip) {
        Matter.Composite.remove(this.lab.engine.world,strip.joint);
        this.strips.splice(this.strips.indexOf(strip),1);
        Matter.Sleeping.set(strip.a,false); Matter.Sleeping.set(strip.b,false);
    }

    stripAt(point) {
        for (const s of this.strips) {
            const a = ElxaTestLabMachines.worldPoint(s.a,s.localA), b = ElxaTestLabMachines.worldPoint(s.b,s.localB);
            const dx = b.x-a.x, dy = b.y-a.y;
            const t = Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
            if (Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy) <= 6) return s;
        }
    }

    // Reject blockers outside the segment before checking the edges of their solid parts.
    blocksWind(body,source,target) {
        const {bounds} = body;
        if (Math.max(source.x,target.x)<bounds.min.x || Math.min(source.x,target.x)>bounds.max.x ||
            Math.max(source.y,target.y)<bounds.min.y || Math.min(source.y,target.y)>bounds.max.y) return false;
        const dx = target.x-source.x, dy = target.y-source.y;
        for (let k=body.parts.length>1 ? 1 : 0; k<body.parts.length; k++) {
            const vertices = body.parts[k].vertices;
            for (let i=0,j=vertices.length-1;i<vertices.length;j=i++) {
                const a=vertices[j], b=vertices[i], ex=b.x-a.x, ey=b.y-a.y;
                const det = dx*ey-dy*ex;
                if (Math.abs(det)<.0001) continue;
                const ax=a.x-source.x, ay=a.y-source.y;
                const t=(ax*ey-ay*ex)/det, u=(ax*dy-ay*dx)/det;
                if (t>0 && t<1 && u>=0 && u<=1) return true;
            }
        }
        return false;
    }

    blow(fan,power) {
        const angle = fan.angle+fan.aim, dx=Math.cos(angle), dy=Math.sin(angle);
        const head = ElxaTestLabMachines.worldPoint(fan,{x:0,y:-9});
        const source = {x:head.x+dx*17,y:head.y+dy*17};
        const force = {x:0,y:0};
        for (const body of this.lab.props) {
            if (body===fan) continue;
            const x=body.position.x-source.x, y=body.position.y-source.y;
            const ahead=x*dx+y*dy, across=Math.abs(y*dx-x*dy);
            if (ahead<=0 || ahead>=275 || across>20+ahead*.19) continue;
            if (this.lab.props.some(block => block!==fan && block!==body && this.blocksWind(block,source,body.position))) continue;
            const area = body.label==='duck' ? .45+.55*body.air : Math.min(1.3,Math.sqrt(body.area)/36);
            const push = power*.0052*area*(1-ahead/290)*(1-across/(40+ahead*.38));
            force.x=dx*push; force.y=dy*push;
            if (body.isSleeping && push/body.mass>.0003) Matter.Sleeping.set(body,false);
            if (!body.isSleeping) Matter.Body.applyForce(body,body.position,force);
        }
        // Exhaust reaction can drive a wheeled mount. A desk fan's broad foot grips the floor.
        if (this.strips.some(s => s.a===fan || s.b===fan)) {
            Matter.Sleeping.set(fan,false);
            Matter.Body.applyForce(fan,fan.position,{x:-dx*.0032*power,y:-dy*.0032*power});
        }
    }

    padContact(pad,body,collision,first) {
        if (body.isStatic || body.label==='wheel' || pad.damage===2) return;
        const tilt = pad.damage ? pad.damageSide*.13 : 0;
        const up = {x:Math.sin(pad.angle+tilt),y:-Math.cos(pad.angle+tilt)};
        const point = collision.supports[0];
        if (!point) return;
        const local = ElxaTestLabMachines.localPoint(pad,point);
        if (local.y > -8+15*pad.compression+local.x*tilt ||
            (body.position.x-pad.position.x)*up.x+(body.position.y-pad.position.y)*up.y<0 ||
            Math.abs(collision.normal.x*up.x+collision.normal.y*up.y)<.65) return;
        pad.load = Math.max(pad.load,Math.min(.85,body.mass/28));
        pad.payload = body;
        if (!first) return;
        const approach = (pad.velocity.x-body.velocity.x)*up.x+(pad.velocity.y-body.velocity.y)*up.y;
        if (approach < 1.5) return;
        const speed = Math.min(16,approach*1.7+2)/(1+body.mass/5);
        pad.impactCompression = Math.max(pad.impactCompression,Math.min(1,.32+body.mass/27+approach*.03));
        const launchAngle = pad.angle+tilt*3;
        this.padKicks.set(body,{pad,up:{x:Math.sin(launchAngle),y:-Math.cos(launchAngle)},speed});
    }

    bumpWagon(wagon,other,collision) {
        const forward={x:Math.cos(wagon.angle),y:Math.sin(wagon.angle)};
        if (Math.abs(forward.x*collision.normal.x+forward.y*collision.normal.y)<.65) return;
        const impact=(wagon.velocity.x-other.velocity.x)*forward.x+(wagon.velocity.y-other.velocity.y)*forward.y;
        if (Math.abs(impact)<4 || Math.abs(wagon.velocity.x*forward.x+wagon.velocity.y*forward.y)<3) return;
        // Loose cargo rides up the low rim on a sudden stop. Taped cargo stays with its mount.
        for (const body of this.lab.props) {
            if (body===wagon || body===other) continue;
            const local=ElxaTestLabMachines.localPoint(wagon,body.position);
            if (Math.abs(local.x)>51 || local.y>1 || local.y < -52) continue;
            if (!body.vertices.some(v=>ElxaTestLabMachines.localPoint(wagon,v).y>=-8)) continue;
            if (this.strips.some(s=>(s.a===body && s.b===wagon)||(s.b===body && s.a===wagon))) continue;
            const lift=Math.min(10,Math.abs(impact)*.8)/(1+body.mass/20);
            this.cargoBumps.set(body,{x:body.velocity.x+forward.y*lift,y:body.velocity.y-forward.x*lift});
        }
    }

    beforeStep() {
        this.blowThisStep = !this.blowThisStep;
        for (const prop of this.lab.props) {
            if (prop.label==='pad') prop.load=0;
            if (prop.label!=='fan' || !prop.on || prop.damage===2) continue;
            const previous = prop.phase;
            prop.phase=(previous+(prop.damage ? .22 : .46))%(Math.PI*2);
            const blowing = !prop.damage || prop.phase < Math.PI*.85;
            if (prop.damage && prop.phase<previous && this.lab.sound && this.lab.audio?.state==='running') {
                this.lab.playMaterialImpact('metal',1.7);
            }
            if (this.blowThisStep && blowing) this.blow(prop,prop.damage ? .78 : 1);
        }
        for (let i=this.strips.length-1;i>=0;i--) {
            const strip=this.strips[i];
            const a=ElxaTestLabMachines.worldPoint(strip.a,strip.localA), b=ElxaTestLabMachines.worldPoint(strip.b,strip.localB);
            const dx=b.x-a.x, dy=b.y-a.y, distance=Math.hypot(dx,dy);
            const va=strip.a.velocity, vb=strip.b.velocity;
            const separating=((vb.x-va.x)*dx+(vb.y-va.y)*dy)/(distance || 1);
            if (distance-strip.joint.length + Math.max(0,separating)*1.8 > 20+strip.joint.length*.13) this.peel(strip);
        }
    }

    afterStep() {
        for (const [body,velocity] of this.cargoBumps) {
            Matter.Sleeping.set(body,false);
            Matter.Body.setVelocity(body,velocity);
        }
        this.cargoBumps.clear();
        for (const [body,{pad,up,speed}] of this.padKicks) {
            if (pad.damage===2) continue;
            const current=(body.velocity.x-pad.velocity.x)*up.x+(body.velocity.y-pad.velocity.y)*up.y;
            const kick=Math.max(0,speed-current);
            Matter.Sleeping.set(body,false);
            Matter.Body.setVelocity(body,{x:body.velocity.x+up.x*kick,y:body.velocity.y+up.y*kick});
        }
        this.padKicks.clear();
        for (const pad of this.lab.props) {
            if (pad.label!=='pad' || (!pad.shapeDirty && (pad.damage===2 || (pad.isSleeping && pad.payload?.isSleeping)))) continue;
            const target=pad.damage===2 ? 1 : Math.max(pad.load,pad.impactCompression);
            pad.impactCompression=Math.max(0,pad.impactCompression-.065);
            const change=pad.damage===2 ? 1-pad.compression : Math.max(-.045,Math.min(.20,target-pad.compression));
            if (Math.abs(change)<.003 && !pad.shapeDirty) continue;
            pad.shapeDirty=false;
            pad.compression+=change;
            const top=-14+15*pad.compression;
            const lean=pad.damage===1 ? 5.5*pad.damageSide : 0;
            ElxaTestLabDamage.setOutline(pad,[{x:-42,y:top-lean},{x:42,y:top+lean},{x:42,y:14},{x:-42,y:14}]);
        }
    }
}

