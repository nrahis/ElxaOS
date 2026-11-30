// Enemies use the same world coordinates and feet baseline as Mama.
class QuackersEncounters {
    static fernHealth = 2;
    // The broad landing target helps a descending duck. Only the inner body can hurt her.
    static tomatoBody = {stompHalf: 7, stompHeight: 14, hurtHalf: 4, hurtHeight: 10};
    static fernBody = {stompHalf: 12, stompHeight: 29, hurtHalf: 6, hurtHeight: 19};
    static fernCrouched = {...QuackersEncounters.fernBody, stompHeight: 26};

    constructor(run) {
        this.run = run;
        this.tomatoes = (run.level.bales || run.level.tomatoes || []).map(([left,right,y,speed,regrows],i) => ({
            left, right, y, speed, regrows, x: (left+right)/2, direction: run.level.bales ? 1 : (i%2 ? -1 : 1),
            squashed: 0, rolling: true
        }));
        const arena = run.level.arena;
        this.fern = arena ? {x: arena.right, y: arena.ground, direction: -1, hp: QuackersEncounters.fernHealth,
            state: 'waiting', time: 0, feinted: false, blockedTime: 0} : null;
    }

    bounce(y, speed) {
        const r = this.run;
        r.y = y;
        r.vy = -speed;
        r.flapReady = true;
        r.grace = r.jumpBuffer = 0;
        r.grounded = r.swimming = false;
    }

    contact(x, feet, body, oldY) {
        const r = this.run;
        const distance = Math.abs(r.x-x);
        const top = feet-body.stompHeight;
        if (distance < body.stompHalf+6 && r.vy >= 0 && oldY <= top+4 && r.y >= top) return 'stomp';
        // Inset Mama's contact area to her torso, clear of her bill, feet and wing tips.
        return distance < body.hurtHalf+4 && r.y-3 > feet-body.hurtHeight && r.y-15 < feet-2 ? 'side' : '';
    }

    step(dt, oldY) {
        const r = this.run;
        for (const t of this.tomatoes) {
            if (!t.rolling) {
                t.squashed += dt;
                if (t.regrows && t.squashed >= 2.4 && Math.abs(r.x-(r.level.bales ? t.left : t.x))>17) {
                    if (r.level.bales) { t.x=t.left; t.direction=1; }
                    t.rolling = true;
                }
                continue;
            }
            t.x += dt*t.speed*t.direction;
            if (t.x >= t.right || t.x <= t.left) {
                t.x = Math.max(t.left,Math.min(t.right,t.x));
                if (r.level.bales) { t.rolling=false; t.squashed=0; continue; }
                t.direction *= -1;
            }
            const contact = this.contact(t.x,t.y,QuackersEncounters.tomatoBody,oldY);
            if (contact === 'stomp') {
                t.rolling = false;
                t.squashed = 0;
                this.bounce(t.y-14,256);
                r.stomps++;
            } else if (contact) {
                r.hit = r.level.bales ? 'Bowled over by a hay bale!' : 'Rolled by a tomato!';
                return;
            }
        }
        if (this.fern) this.stepFern(dt,oldY);
    }

    fernState(state) {
        this.fern.state = state;
        this.fern.time = 0;
    }

    stepFern(dt, oldY) {
        const r=this.run, a=r.level.arena, f=this.fern;
        f.time += dt;
        f.blockedTime = Math.max(0,f.blockedTime-dt);
        if (f.state === 'waiting') {
            if (r.x < a.left+14) return;
            if (r.babies.size < r.level.babies.length) {
                r.x = Math.min(r.x,a.left+14);
                return;
            }
            r.vx = r.vy = r.jumpBuffer = 0;
            r.y = a.ground;
            r.grounded = r.flapReady = true;
            r.facing = 1;
            r.checkpointPickups={babies:new Set(r.babies),pellets:new Set(r.pellets)};
            this.fernState('challenge');
            r.beginChallenge(a, () => this.fernState('signal'));
            return;
        }
        if (f.state === 'defeated') {
            r.x = Math.min(r.x,a.right+4);
            if (f.time >= 1.4) this.fernState('opening');
            return;
        }
        if (f.state === 'opening') {
            r.x = Math.min(r.x,a.right+4);
            if (f.time >= 1) this.fernState('open');
            return;
        }
        if (f.state === 'open') return;
        r.x = Math.max(a.left,Math.min(a.right,r.x));
        if (f.state === 'bow') {
            if (f.time > 0.98) {
                f.feinted = false;
                this.fernState('signal');
            }
            return;
        }
        if (f.state === 'signal' || f.state === 'turn') {
            const wait = f.state === 'turn' ? 0.70 : 1.0;
            if (f.time >= wait) this.fernState('charge');
        } else if (f.state === 'charge') {
            f.x += f.direction*(148+(QuackersEncounters.fernHealth-f.hp)*31)*dt;
            if (f.x <= a.left || f.x >= a.right) {
                f.x = Math.max(a.left,Math.min(a.right,f.x));
                f.direction *= -1;
                if (f.hp === 1 && !f.feinted) {
                    f.feinted = true;
                    this.fernState('turn');
                } else this.fernState('snag');
            }
        } else if (f.state === 'snag' && f.time >= 3.3) {
            f.feinted = false;
            this.fernState('signal');
        }
        const snag = f.state === 'snag';
        // Match the visible crown and shoulders, including the crouched snag pose.
        const body = snag ? QuackersEncounters.fernCrouched : QuackersEncounters.fernBody;
        const contact = this.contact(f.x,f.y,body,oldY);
        if (contact === 'stomp') {
            this.bounce(f.y-body.stompHeight,224);
            if (snag) {
                f.hp--;
                r.stomps++;
                this.fernState(f.hp ? 'bow' : 'defeated');
            } else f.blockedTime = 0.7;
        } else if (contact && !snag) r.hit = 'Caught by Princess Fern!';
    }
}
