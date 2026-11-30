// Bells are [x, strike height]. Floats are [left, width, height above water, lowest top].
const QuackersCavernLevels = [{
    id:'the-dripping-steps', name:'The Dripping Steps', art:'dripstone', map:[42,108],
    width:1130, spawn:[23,101], checkpoint:[557,95],
    banks:[[0,101,158],[361,78,119],[514,95,100],[766,119,116],[992,47,138]],
    logs:[[387,46,63],[849,87,42],[928,66,40]], bells:[[111,65],[416,27],[573,58],[868,53]],
    floats:[[215,39,6,126],[645,35,6,126],[900,34,10,118]],
    arches:[[688,742,99]], bucket:{baby:0,float:0,rim:93},
    babies:[[234,119],[794,112],[1068,40]],
    pellets:[[64,83],[109,49],[177,82],[233,48],[282,76],[396,34],[472,61],[550,80],[647,111],
        [714,122],[783,106],[857,72],[934,50],[1008,33],[1094,31]],
    hints:[[0,'Jump into the bell to fill the pool. The bucket will lift the first duckling out of the well.'],
        [320,'Ring a bell again to lower the water. Then swim under the stone arch.'],
        [750,'Ring the bell to lift the cork, then jump to the last ledge.']]
},{
    id:'corkworks-crossing', name:'Corkworks Crossing', art:'corkworks', map:[95,78],
    width:1380, spawn:[24,108], checkpoint:[686,101],
    banks:[[0,108,152],[306,110,106],[546,96,78],[662,101,88],[886,116,72],[1084,93,76],[1260,50,120]],
    logs:[[260,31,90],[474,71,38],[593,52,63],[952,87,44],[1186,54,47]],
    bells:[[106,75],[304,19],[620,33],[715,66],[933,77],[1208,32]],
    tideGate:247, floats:[[185,51,17,118],[442,48,13,116],[779,58,18,115],[1011,48,15,118],[1220,40,12,120]],
    arches:[[375,426,88],[836,872,96]],
    babies:[[290,24],[466,107],[1311,43]], corkBaby:{baby:1,float:1},
    pellets:[[67,94],[138,87],[202,97],[228,38],[278,17],[330,20],[418,121],[463,94],[497,53],
        [600,39],[680,85],[788,91],[852,119],[944,72],[1034,89],[1115,72],[1197,40],[1290,34]],
    hints:[[0,'Ring the bell to lift the gate. Ride the cork up to the bottle shelf.'],
        [250,'Ring the bell on the shelf. When the water drops, swim through the tunnel.'],
        [427,'A duckling is tucked into the cork ahead. Lower the water to uncover it.'],
        [895,'Raise the water and use the corks to reach the last shelf.']]
},{
    id:'glowcap-grotto', name:'Glowcap Grotto', art:'glowcap', map:[156,101],
    width:1410, spawn:[24,93], checkpoint:[706,93],
    banks:[[0,93,134],[281,83,76],[469,110,109],[678,93,84],[885,118,110],[1106,95,84],[1332,113,78]],
    logs:[[165,47,45],[301,28,63],[564,74,47],[629,51,36],[775,55,35],[1034,82,43],[1228,77,50]],
    bells:[[91,56],[333,18],[519,74],[726,56],[971,80],[1138,57]],
    tideGate:261, floats:[[210,39,9,125],[597,34,9,119],[792,41,10,123],[1189,43,12,117]],
    arches:[[388,450,98],[820,864,95],[1270,1320,100]],
    prints:[[375,480],[773,935],[1192,1367]],
    babies:[[325,21],[916,111],[1372,106]],
    pellets:[[62,80],[127,67],[182,34],[227,45],[314,15],[412,121],[484,95],[570,59],[648,38],
        [716,75],[817,112],[908,104],[1049,67],[1126,81],[1204,94],[1291,122],[1360,92]],
    hints:[[0,'Ring the bell to lift the gate. Look for a duckling up by the blue mushrooms.'],
        [276,'Lower the water. See the little footprints under the arch?'],
        [886,'Follow the footprints through the last tunnel. The duckling is on the other side.']]
},{
    id:'the-grand-bellows', name:'The Grand Bellows', art:'bellows', map:[218,65],
    width:1278, spawn:[22,105], checkpoint:[981,95],
    banks:[[0,105,142],[318,86,97],[530,113,115],[754,97,83],[936,95,94],[1228,112,50]],
    logs:[[178,73,38],[335,43,60],[678,79,45],[827,62,43]],
    bells:[[100,68],[369,24],[592,75],[790,58],[1063,43],[1211,43]],
    floats:[[221,43,12,121],[680,45,10,119],[892,43,12,121]],
    arches:[[441,503,96]],
    babies:[[354,36],[555,106],[845,55]],
    pellets:[[56,91],[123,82],[192,58],[243,75],[329,30],[393,30],[463,122],[549,97],[623,94],
        [691,65],[783,82],[841,41],[910,86],[956,78],[1014,77]],
    conductor:{start:1030, leftBell:4, rightBell:5, rightPodium:1170, leftPodium:1103,
        keeper:'Princess Clapper', portrait:'clapper',
        cues:[[0,'Clapper raises her baton. The room goes quiet.'],[0.65,'Peep!',true],[1.5,'She taps again.'],[2.05,'Peep!',true],[2.7]],
        challenge:'“All right, you three. You can do the peeping. Mama, the bells are yours. Watch for my wave.”'},
    hints:[[0,'Clapper is ready to start. Three of her musicians are still out here somewhere.'],
        [432,'Lower the water to find the duckling past the tunnel. The next one is up on a ledge.']]
}].map((level,row)=>({land:'Bellwater Caverns', cavernRow:row, flap:true, pads:[], reeds:[], water:132, ...level}));

class QuackersCavern {
    static high = 57;
    static low = 132;
    constructor(run,saved) {
        this.run=run;
        this.target=saved?.target ?? QuackersCavern.low;
        this.water=saved?.water ?? this.target;
        this.floatTops=run.level.floats.map(([, ,offset,floor])=>Math.min(floor,this.water-offset));
        this.riding=-1;
        this.babies=run.level.babies.map(point=>[...point]);
        this.rings=0;
        this.lastBell=-1;
        this.ringTime=-2;
        this.touchBell=-1;
        if (run.level.conductor) this.boss={phase:'waiting',hp:2,time:0,wave:-1};
        this.updateFloats();
        this.gateBottom=this.gateHeight();
    }

    gateHeight() {
        return Math.min(144,Math.max(22,22+(this.water-QuackersCavern.high)*1.7));
    }

    bellY(i) {
        return Math.min(this.run.level.bells[i][1],this.water-24);
    }

    updateFloats() {
        const r=this.run;
        r.level.floats.forEach(([, ,offset,floor],i)=>{
            const old=this.floatTops[i], top=Math.min(floor,this.water-offset);
            if (this.riding===i) r.y+=top-old;
            this.floatTops[i]=top;
        });
        const seat=r.level.bucket || r.level.corkBaby;
        if (seat) this.babies[seat.baby][1]=this.floatTops[seat.float]-6;
    }

    move(dt) {
        this.water+=Math.sign(this.target-this.water)*Math.min(Math.abs(this.target-this.water),dt*52);
        this.updateFloats();
        const gate=this.run.level.tideGate;
        if (gate!==undefined) {
            const height=this.gateHeight();
            // The gate stays above Mama while she is underneath it.
            this.gateBottom=Math.abs(this.run.x-gate)<12 ? Math.min(height,this.gateBottom) : height;
        }
        this.riding=-1;
    }

    land(oldY) {
        const r=this.run;
        r.level.floats.forEach(([x,w],i)=>{
            const y=this.floatTops[i];
            if (r.x+6>x && r.x-6<x+w && oldY<=y+0.6 && r.y>=y) {
                r.y=y; r.grounded=true; this.riding=i;
            }
        });
    }

    canRescue(i) {
        const level=this.run.level;
        if (level.bucket?.baby===i) return this.floatTops[level.bucket.float]<level.bucket.rim-4;
        if (level.corkBaby?.baby===i) return this.water>=110;
        return true;
    }

    get answeringBell() {
        return this.boss.hp===2 ? this.run.level.conductor.leftBell : this.run.level.conductor.rightBell;
    }
    get podiumX() {
        const host=this.run.level.conductor;
        if (this.boss.phase==='hit')
            return host.rightPodium+(host.leftPodium-host.rightPodium)*Math.min(1,this.boss.time/0.9);
        return this.boss.hp===2 ? host.rightPodium : host.leftPodium;
    }
    get podiumY() { return Math.min(109,this.water-3); }

    ring(i) {
        this.touchBell=i;this.rings++; this.lastBell=i; this.ringTime=this.run.time;
        this.target=this.target===QuackersCavern.low ? QuackersCavern.high : QuackersCavern.low;
    }

    step(dt,oldY) {
        const r=this.run, level=r.level;
        const i=level.bells.findIndex(([x],index)=>Math.abs(r.x-x)<=18 && Math.abs(r.y-13-this.bellY(index))<=16);
        if (i!==this.touchBell) this.touchBell=-1;
        if (i>=0 && i!==this.touchBell && r.vy<0) {
            if (!this.boss || this.boss.phase==='waiting' && i<level.conductor.leftBell) this.ring(i);
            else if (this.boss.phase==='conducting' && i===this.answeringBell) {
                this.ring(i); this.boss.phase='draining'; this.boss.time=0;
            }
        }
        if (this.boss) this.conduct(dt,oldY);
    }

    conduct(dt,oldY) {
        const r=this.run, b=this.boss, host=r.level.conductor;
        if (b.phase==='waiting') {
            if (r.x<host.start) return;
            r.x=host.start;
            if (r.babies.size!==r.level.babies.length) return;
            r.checkpointPickups={babies:new Set(r.babies),pellets:new Set(r.pellets),pool:{water:this.water,target:this.target}};
            r.vx=r.vy=r.jumpBuffer=0;
            b.phase='challenge';
            r.beginChallenge(host,()=>{b.phase='downbeat'; b.time=0;});
            return;
        }
        r.x=Math.max(host.start,r.x);
        b.time+=dt;
        if (b.phase==='retry' || b.phase==='hit') {
            if (b.time>=0.9) { b.phase='downbeat';b.time=0; }
        } else if (b.phase==='downbeat') {
            this.target=QuackersCavern.high;
            if (this.water<=QuackersCavern.high+1) { b.phase='warning';b.time=0; }
        } else if (b.phase==='warning' && b.time>=1.15) {
            b.wave=b.hp===2 ? (r.level.width-7) : host.start;
            b.phase='wave';
        } else if (b.phase==='wave') {
            const direction=b.hp===2 ? -1 : 1;
            b.wave+=direction*(b.hp===2 ? 87 : 98)*dt;
            if (Math.abs(r.x-b.wave)<11 && r.y>=this.water-7 && r.y-18<=this.water+3) {
                b.wave=-1;b.phase='retry';b.time=0;
                r.x=host.start+22;r.y=this.water;r.vx=r.vy=r.jumpBuffer=0;
                r.grounded=false;r.swimming=r.flapReady=true;
            } else if (b.wave<host.start-6 || b.wave>(r.level.width-7)+6) {
                b.wave=-1;b.phase='conducting';b.time=0;
            }
        } else if (b.phase==='draining' && this.water>=114) {
            b.phase='perched'; b.time=0;
        } else if (b.phase==='perched') {
            const top=this.podiumY-27;
            if (Math.abs(r.x-this.podiumX)<19 && r.vy>=0 && oldY<=top+4 && r.y>=top) {
                r.encounters.bounce(top,224); r.stomps++; b.hp--; b.time=0;
                b.phase=b.hp ? 'hit' : 'bow';
            } else if (b.time>5.2) { b.phase='downbeat'; b.time=0; }
        } else if (b.phase==='bow' && b.time>=1.1) b.phase='won';
    }

    hint() {
        const b=this.boss;
        if (!b || b.phase==='waiting') {
            const r=this.run,l=r.level;
            if (b && r.x>=l.conductor.start-20 && r.babies.size<l.babies.length) return 'Clapper is waiting for all three ducklings. Look back along the ledges.';
            if (l.tideGate && Math.abs(r.x-l.tideGate)<78 && this.gateBottom>90)
                return this.target===QuackersCavern.high ? 'The gate is lifting. Swim under it when there’s room.' : 'Ring a bell to raise the water and lift the gate.';
            if (this.target===QuackersCavern.high && l.arches?.some(([a,z])=>r.x>a-40 && r.x<z+40))
                return 'The water is too high for this tunnel. Jump into a bell to drain it.';
            if (this.babies.some(([x,y],i)=>!r.babies.has(i) && Math.abs(r.x-x)<52 && y>this.water+14))
                return 'That duckling is underwater. Ring a bell to lower the water.';
            return '';
        }
        if (b.phase==='retry') return 'The wave caught you. Try that jump again.';
        if (b.phase==='hit') return 'One hit! Clapper swims to the other platform.';
        if (b.phase==='downbeat') return 'The pool is filling. Watch for the wave.';
        if (b.phase==='warning' || b.phase==='wave') return b.hp===2 ? 'Jump over the wave coming from the right.' : 'Jump over the wave coming from the left.';
        if (b.phase==='conducting') return 'Jump into the flashing bell on the '+(b.hp===2?'left.':'right.');
        if (b.phase==='draining') return 'Swim toward Clapper as the water goes down.';
        if (b.phase==='perched') return 'Jump on Clapper’s head!';
        return 'Clapper takes a bow.';
    }
}
