// World pixels. Surfaces use [left, top, width]. Pickups use their center point.
const QuackersLevels = [{
    id: 'puddlewick-pond',
    name: 'Puddlewick Pond',
    map: [72, 122],
    width: 720,
    spawn: [28, 105],
    checkpoint: [321, 105],
    water: 120,
    banks: [[0, 105, 142], [225, 105, 120], [411, 101, 112], [523, 91, 69], [632, 91, 88]],
    ravines: [[592, 91, 40]],
    pads: [[166, 110, 32], [360, 107, 32]],
    logs: [[267, 77, 48], [450, 78, 44]],
    reeds: [[4,105], [118,105], [244,105], [480,101], [692,91]],
    babies: [[91, 99], [286, 71], [671, 85]],
    pellets: [[54,91], [120,91], [152,80], [183,93], [213,80],
              [258,76], [307,67], [377,92], [463,68], [612,57]]
}, {
    id: 'willow-steps', name: 'Willow Steps', map: [105, 103], art: 'willow', flap: true,
    width: 2895, spawn: [26,112], checkpoint: [1154,105], water: 122,
    banks: [[0,112,232],[232,59,130],[556,103,180],[820,92,140],[960,54,126],
        [1086,105,202],[1377,105,105],[1482,58,92],[1574,102,114],[1790,100,63],
        [1937,88,108],[2045,55,145],[2190,109,170],[2625,95,125],[2750,49,145]],
    pads: [[392,113,29],[480,107,28]],
    logs: [[135,55,47],[427,83,37],[500,65,32],[654,77,35],[1435,78,30],[1991,57,26],
        [2420,84,34],[2505,57,30],[2583,81,26]],
    ravines: [[736,103,84],[1288,105,89],[1688,102,102],[1853,100,84],[2360,109,265]],
    canopy: [1222,1275,71],
    reeds: [[4,112],[192,112],[340,59],[590,103],[884,92],[1181,105],[1522,58],[2149,55]],
    babies: [[156,49],[1026,48],[2847,43]],
    pellets: [[68,97],[126,82],[154,50],[217,83],[270,46],[382,74],[435,67],[506,48],
        [609,87],[681,59],[751,75],[795,57],[850,74],[941,64],[995,38],[1130,88],
        [1210,89],[1297,87],[1340,55],[1445,61],[1511,41],[1666,85],[1722,54],
        [1770,64],[1875,57],[1919,48],[2005,41],[2095,39],[2310,92],[2394,65],[2442,64],
        [2487,40],[2530,41],[2599,65],[2718,62],[2814,33]],
    hints: [[0,'Tap jump twice to flap up to the willow branches.'],
        [1130,'Walk under the low branch, then jump.'],
        [1580,'Land on the little island before you jump the second gap.']]
}, {
    id: 'the-towpath', name: 'The Towpath', map: [152,95], art: 'towpath', flap: true,
    width: 3126, spawn: [27,109], checkpoint: [1074,116], water: 122,
    banks: [[0,109,289],[351,100,157],[508,69,120],[628,105,134],[850,109,145],
        [995,116,395],[1483,100,109],[1668,88,137],[1805,111,149],[2046,103,97],
        [2143,66,89],[2232,101,158],[2598,90,112],[2710,112,99],[2901,95,82],[2983,58,143]],
    pads: [[304,114,29]], logs: [[396,64,33],[694,74,36],[1194,23,84],[1730,56,32],[2302,58,54]],
    ravines: [[762,105,88],[1390,116,93],[1592,100,76],[1954,111,92],[2390,101,208],[2809,112,92]],
    lifts: [[2410,2530,95,32,6.4]],
    reeds: [[12,109],[405,100],[605,69],[989,109],[1050,116],[1551,100],[1880,111],[2334,101]],
    // Patrol bounds, ground height, speed, and optional regrowth at the nursery trellis.
    tomatoes: [[107,231,109,28],[371,479,100,38],[649,736,105,45],[864,963,109,43],
        [1173,1296,116,35,true],[1499,1571,100,44],[1682,1784,88,48],
        [1843,1929,111,52],[2060,2120,103,42],[2254,2324,101,56],[2615,2680,90,47],
        [2915,2965,95,46]],
    babies: [[568,63],[1237,17],[3069,52]],
    pellets: [[62,92],[139,75],[215,88],[311,83],[401,49],[489,72],[557,49],[677,71],
        [734,85],[789,51],[878,87],[934,70],[1031,93],[1173,81],[1200,49],[1230,29],
        [1286,62],[1352,92],[1425,63],[1504,78],[1604,71],[1651,51],[1744,43],[1825,87],
        [1901,72],[1985,57],[2093,71],[2163,49],[2283,63],[2346,42],[2452,65],[2566,61],
        [2670,62],[2764,95],[2848,59],[2941,63],[3031,40]],
    hints: [[0,'Land on a rolling tomato to squash it and bounce.'],
        [995,'Bounce off the tomato, then flap up to the duckling. The tomato grows back if you miss.'],
        [1360,'Watch for the tomato on the far side of the gap.'],
        [2260,'Ride the lift across the gap, then jump to the bank.']]
}, {
    id: 'the-tollbridge', name: 'The Tollbridge', map: [203,94], art: 'tollbridge', flap: true,
    width: 2790, spawn: [25,109], checkpoint: [2070,99], water: 124,
    banks: [[0,109,174],[253,91,123],[376,57,106],[482,105,122],[689,92,76],
        [846,104,163],[1009,66,106],[1115,106,85],[1290,99,127],[1643,92,73],
        [1798,99,108],[1906,69,90],[1996,99,592],[2684,99,106]],
    pads: [[193,113,28]], logs: [[85,73,40],[544,75,32],[924,65,38],[2025,65,40]],
    ravines: [[604,105,85],[765,92,81],[1200,106,90],[1417,99,226],[1716,92,82]],
    lifts: [[1441,1567,89,27,5.6]],
    reeds: [[10,109],[290,91],[465,57],[868,104],[1090,66],[1401,99]],
    tomatoes: [[269,355,91,42],[510,582,105,49],[859,953,104,49],[1130,1183,106,45],
        [1653,1701,92,40],[1821,1883,99,50]],
    babies: [[427,51],[1063,60],[2045,59]],
    pellets: [[62,90],[104,59],[164,85],[206,79],[287,69],[365,57],[451,42],[547,53],
        [627,68],[675,49],[728,69],[789,39],[842,68],[943,49],[1002,67],[1084,47],
        [1168,70],[1227,58],[1274,49],[1332,77],[1454,63],[1558,59],[1667,62],[1749,55],
        [1838,63],[1958,52],[2032,47],[2144,81],[2238,71]],
    arena: {left: 2340, right: 2556, ground: 99, bridgeEnd: 2684,
        keeper: 'Princess Fern', portrait: 'fern',
        cues: [[0,'Fern counts the ducklings as they waddle up to the rail.'],[1.4,'“All three. Good.” She rolls up her sleeves.'],[2.8]],
        challenge: '“Two clean hits and I’ll lower the bridge. Ready, Mama?”',
        music: ''},
    hints: [[0,'Rescue the three quackers on the road to Princess Fern’s tollbridge.'],
        [1285,'Ride the lift across. Watch for the tomato where you land.'],
        [1970,'Look up on the last wooden ledge for the third duckling.']]
}, ...QuackersDownsLevels, ...QuackersCavernLevels, ...QuackersHarborLevels, ...QuackersWillowbankLevels, ...QuackersKiteLevels, ...QuackersTheaterLevels, ...QuackersCourtLevels];

class QuackersRun {
    constructor(level, checkpointPickups = null) {
        this.level = level;
        [this.x, this.y] = checkpointPickups ? level.checkpoint : level.spawn; // center of Mama's feet
        this.vx = 0;
        this.vy = 0;
        this.facing = 1;
        this.grounded = true;
        this.swimming = false;
        this.grace = 0;
        this.jumpBuffer = 0;
        this.flapReady = true;
        this.flapTime = 0;
        this.hit = '';
        this.stomps = 0;
        this.time = 0;
        this.checkpointPickups = checkpointPickups;
        this.babies = new Set(checkpointPickups?.babies);
        this.pellets = new Set(checkpointPickups?.pellets);
        this.surfaces = [...level.banks, ...level.pads, ...level.logs];
        this.shore = level.roughWater && (level.banks.find(([x,,w]) => this.x >= x && this.x <= x+w) || level.banks[0]);
        this.lifts = (level.lifts || []).map(([left,right,y,width,period]) => ({left,right,x:left,y,width,period}));
        this.riding = -1;
        this.sparks = [];
        this.court = level.scales ? new QuackersCourt(this) : null;
        this.theater = level.props ? new QuackersTheater(this) : null;
        this.pass = level.kites ? new QuackersKites(this) : null;
        this.hill = level.paths ? new QuackersWillowbank(this) : null;
        this.harbor = level.boats ? new QuackersHarbor(this) : null;
        this.cavern = level.bells ? new QuackersCavern(this,checkpointPickups?.pool) : null;
        this.downs = level.gusts ? new QuackersDowns(this) : null;
        this.encounters = new QuackersEncounters(this);
    }

    beginChallenge(host, accept) {
        this.challenge = {host, accept, line: 0, time: 0};
    }

    jump() {
        if (this.level.flap && this.flapReady && !this.grounded && !this.swimming && this.grace <= 0) {
            // Add one jump's height to the remaining ascent, even for a quick second tap.
            this.vy = -Math.hypot(204,Math.min(0,this.vy));
            this.flapReady = false;
            this.flapTime = 0.20;
            this.jumpBuffer = 0;
        } else this.jumpBuffer = 0.12;
    }
    get waterY() { return this.cavern?.water ?? this.level.water; }

    get cleared() {
        if (this.level.rill) return this.court.phase==='ending' && this.court.clock>=10.5;
        if (this.level.vesper) return this.theater.phase==='bow' && this.theater.clock>=5;
        if (this.level.tatter) return this.pass.releaseTime>=2.4;
        if (this.level.wick) return this.hill.phase==='won';
        if (this.level.admiral) return this.harbor.departure >= 7.6;
        if (this.level.conductor) return this.cavern.boss.phase==='won';
        return this.babies.size === this.level.babies.length && (!this.level.race || this.downs.race.phase==='won') && (!this.level.arena ||
            (this.encounters.fern.state === 'open' && this.x >= this.level.arena.bridgeEnd+20));
    }
    get fell() { return this.y > 144 + 22; } // The whole sprite has left the playfield.
    get failed() { return this.fell || !!this.hit; }
    get score() { return this.pellets.size * 10; }

    step(dt, direction) {
        if (this.cleared || this.failed || this.challenge) return;
        if (this.court?.phase==='ending') { this.court.clock+=dt; return; }
        if (this.harbor?.phase==='departing') {
            this.harbor.departure+=dt;
            return;
        }
        this.time += dt;
        if (this.downs?.race?.phase==='countdown') {
            this.jumpBuffer=0;
            this.downs.raceStep(dt);
            return;
        }
        this.court?.move(dt);
        this.theater?.move();
        this.pass?.move();
        this.hill?.move();
        this.harbor?.move(dt);
        this.cavern?.move(dt);
        this.flapTime = Math.max(0,this.flapTime-dt);
        this.grace = this.grounded || this.swimming ? 0.085 : Math.max(0, this.grace - dt);
        if (this.jumpBuffer > 0 && this.grace > 0) {
            this.vy = -204;
            this.grace = 0;
            this.jumpBuffer = 0;
        }
        this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
        if (direction) this.facing = direction;
        const wind = this.downs?.moveAir(dt) || 0;
        const target = direction * (this.swimming ? 62 : (this.downs?.groundSpeed() ?? 104));
        this.vx += Math.sign(target - this.vx) * Math.min(Math.abs(target - this.vx), 830 * dt);
        const previousX = this.x;
        this.lifts.forEach((lift,i) => {
            const oldX=lift.x;
            lift.x=lift.left+(lift.right-lift.left)*(1-Math.cos(2*Math.PI*this.time/lift.period))/2;
            if (this.riding===i) this.x += lift.x-oldX;
        });
        this.riding = -1;
        this.x = Math.max(7, Math.min(this.level.width - 7, this.x + (this.vx + wind) * dt));
        for (const [left, top, width] of this.level.banks) {
            if (this.y <= top) continue;
            const right = left + width;
            if (previousX + 6 <= left && this.x + 6 > left) this.x = left - 6;
            if (previousX - 6 >= right && this.x - 6 < right) this.x = right + 6;
        }
        const gate=this.level.tideGate;
        if (gate!==undefined && this.y-18<this.cavern.gateBottom) {
            if (previousX<=gate-11 && this.x>gate-11) this.x=gate-11;
            if (previousX>=gate+11 && this.x<gate+11) this.x=gate+11;
        }
        const oldY = this.y;
        this.vy += 620 * dt;
        this.y += this.vy * dt;
        const canopy = this.level.canopy || this.level.arches?.find(([left,right]) => this.x+6>left && this.x-6<right);
        if (canopy && this.x+6 > canopy[0] && this.x-6 < canopy[1] && this.y-18 < canopy[2]) {
            if (oldY-18 >= canopy[2]) {
                this.y = canopy[2]+18;
                this.vy = Math.max(0,this.vy);
            } else this.x = previousX;
        }
        this.grounded = false;
        this.swimming = false;
        if (this.vy >= 0) {
            for (const [left, top, width] of this.surfaces) {
                if (oldY <= top && this.y >= top && this.x + 6 > left && this.x - 6 < left + width) {
                    this.y = top;
                    this.grounded = true;
                }
            }
            this.court?.land(oldY);
            this.theater?.land(oldY);
            this.pass?.land(oldY);
            this.hill?.land(oldY);
            this.harbor?.land(oldY);
            this.cavern?.land(oldY);
            this.downs?.landOnSail(oldY);
            const arena = this.level.arena;
            this.lifts.forEach((lift,i) => {
                if (oldY <= lift.y && this.y >= lift.y && this.x+6 > lift.x && this.x-6 < lift.x+lift.width) {
                    this.y=lift.y;
                    this.grounded=true;
                    this.riding=i;
                }
            });
            if (arena && this.encounters.fern.state === 'open' && this.x >= arena.right &&
                oldY <= arena.ground && this.y >= arena.ground) {
                this.y = arena.ground;
                this.grounded = true;
            }
            // A blocked move can leave Mama outside the arch, on the open pool.
            const underArch=this.cavern && canopy && this.x+6>canopy[0] && this.x-6<canopy[1];
            const surface=underArch ? Math.max(canopy[2]+18,this.waterY) : this.waterY;
            if ((!this.grounded || this.cavern && this.y>surface) && this.y >= surface &&
                !this.level.ravines?.some(([left, , width]) => this.x >= left && this.x < left + width)) {
                this.y = surface;
                this.grounded=false;
                this.swimming = true;
            }
            if (this.grounded || this.swimming) {
                this.vy = 0;
                this.flapReady = true;
            }
        }
        if (this.shore) {
            if (this.grounded) {
                const bank = this.level.banks.find(([x,y,w]) => this.y===y && this.x>=x && this.x<=x+w);
                if (bank) this.shore = bank;
            } else if (this.swimming && this.level.roughWater.some(([a,b]) => this.x>=a && this.x<=b)) {
                this.sparks.push({x:this.x,y:this.y,life:0.32});
                const [x,y,width] = this.shore;
                this.x = Math.max(x+18,Math.min(x+width-18,this.x));
                this.y = y;
                this.vx = this.vy = this.jumpBuffer = this.flapTime = 0;
                this.grounded = this.flapReady = true;
                this.swimming = false;
                this.splashUntil = this.time + 1.8;
                return;
            }
        }
        this.encounters.step(dt,oldY);
        if (this.failed) return;
        this.sparks = this.sparks.filter(s => (s.life -= dt) > 0);
        this.collect(this.level.pellets, this.pellets, 7);
        this.collect(this.court?.babies || this.theater?.babies || this.pass?.babies || this.harbor?.babies || this.cavern?.babies || this.downs?.babies || this.level.babies, this.babies, 15);
        this.court?.step(dt);
        this.theater?.step(dt);
        this.pass?.step(dt);
        this.hill?.step(dt);
        this.harbor?.step(dt,oldY);
        this.cavern?.step(dt,oldY);
        if (this.level.race) this.downs.raceStep(dt);
        if (this.level.checkpoint && !this.checkpointPickups && this.x >= this.level.checkpoint[0]) {
            this.checkpointPickups = { babies: new Set(this.babies), pellets: new Set(this.pellets) };
            if (this.cavern) this.checkpointPickups.pool={water:this.waterY,target:this.cavern.target};
        }
    }

    collect(points, found, radius) {
        points.forEach(([x, y], i) => {
            if (found===this.babies && this.court && !this.court.canRescue(i)) return;
            if (found===this.babies && this.cavern && !this.cavern.canRescue(i)) return;
            if (found.has(i) || Math.abs(this.x - x) > 6 + radius || Math.abs(this.y - 10 - y) > 8 + radius) return;
            found.add(i);
            this.sparks.push({x, y, life: 0.32});
        });
    }
}
