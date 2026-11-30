// Gusts use [post X, ground Y, reach, horizontal drift, cycle offset].
const QuackersDownsLevels = [{
    id: 'clothesline-climb', name: 'Clothesline Climb', art: 'laundry', map: [39,111],
    width: 1480, spawn: [22,114], checkpoint: [706,109],
    banks: [[0,114,235],[235,123,176],[411,102,183],[594,109,205],[893,104,194],[1087,116,185],[1272,101,208]],
    logs: [[298,82,51],[441,57,69],[609,76,51],[762,66,39],[922,62,65],[1117,78,53],[1220,52,43],[1350,43,90]],
    ravines: [[799,109,94]], gusts: [[161,114,240,85,0],[739,109,173,97,1],[1134,116,212,88,2]],
    babies: [[337,75],[951,55],[1411,35]], sockBaby: 2,
    pellets: [[63,98],[127,94],[191,81],[236,71],[275,62],[314,65],[453,42],[487,43],[622,62],
        [710,93],[767,51],[829,48],[878,63],[937,44],[1012,85],[1128,62],[1238,38],[1311,59],[1370,30]],
    hints: [[0,'Watch the striped windsock. When it stretches out, jump into the gust. Hay breaks your first fall.'],
        [696,'Catch the wind across the gap. You can double back for a duckling.'],
        [1088,'Follow the laundry uphill. That last striped sock is kicking!']]
},{
    id: 'haywire-hill', name: 'Haywire Hill', art: 'hayfield', map: [96,86],
    width: 1680, spawn: [24,99], checkpoint: [819,110],
    banks: [[0,99,190],[190,107,145],[335,116,196],[531,104,195],[726,110,175],
        [1006,106,176],[1182,90,120],[1302,99,120],[1422,114,258]],
    logs: [[202,67,64],[414,28,85],[639,74,46],[1033,63,60],[1230,50,47],[1480,77,43],[1575,41,85]],
    ravines: [[901,110,105]], gusts: [[336,116,207,67,1],[856,110,170,94,0],[1442,114,175,76,2]],
    bales: [[193,328,107,34,true],[357,486,116,36,true],[549,702,104,48,true],
        [1020,1160,106,48,true],[1314,1405,99,45,true],[1455,1580,114,40,true]],
    babies: [[450,21],[1062,56],[1621,34]],
    pellets: [[64,83],[128,74],[225,52],[308,88],[369,89],[395,60],[427,34],[481,15],
        [574,84],[650,59],[784,94],[872,76],[928,59],[980,62],[1042,51],[1144,86],[1253,37],[1377,73],[1500,62],[1592,28]],
    hints: [[0,'Bounce off a round bale, then flap to the hayloft. A fresh bale rolls back if you miss.'],
        [718,'Wait for the windsock to stretch out, then jump across the gap.']]
},{
    id: 'the-crooked-windmill', name: 'The Crooked Windmill', art: 'millhouse', map: [157,75],
    width: 1390, spawn: [25,112], checkpoint: [730,108],
    banks: [[0,112,176],[176,120,209],[385,92,128],[513,106,153],[666,108,142],
        [964,92,97],[1061,113,180],[1241,85,149]],
    logs: [[91,80,41],[407,56,55],[580,72,43],[746,71,42],[1030,55,38],[1283,42,72]],
    ravines: [[808,108,156]], gusts: [[706,108,140,64,1],[1184,113,121,69,0]],
    // Hub, radius, seconds per turn. Each sail tip has a wooden foothold.
    wheels: [[271,77,40,7],[885,79,52,8.8],[1162,73,42,7.5]],
    sailBaby: {baby: 1, wheel: 1, tip: 0},
    babies: [[439,49],[885,79],[1324,35]],
    pellets: [[58,96],[112,66],[206,90],[243,52],[270,23],[311,54],[411,42],[477,75],
        [594,57],[714,93],[777,55],[842,60],[884,15],[926,50],[994,75],[1044,42],[1146,30],[1203,59],[1301,28]],
    hints: [[0,'Step onto a wooden sail tip. Ride it up, then jump toward the next roof.'],
        [715,'A duckling is riding the big wheel. Jump up and touch it as it goes by.']]
},{
    id: 'the-royal-regatta', name: 'The Royal Regatta', art: 'regatta', map: [218,51],
    width: 1920, spawn: [22,113], checkpoint: [727,111],
    banks: [[0,113,165],[165,99,156],[321,111,185],[506,103,155],[661,111,1259]],
    logs: [[81,79,47],[230,64,54],[404,69,55],[558,62,65],[994,82,64],[1070,65,86],
        [1282,80,51],[1394,65,70],[1480,74,57],[1642,82,45],[1752,65,59],[1811,65,109]],
    gusts: [[128,113,172,74,0],[943,111,192,89,1],[1351,111,196,98,0],[1620,111,235,104,1.5]],
    race: {start: 766, bridge: 1440, finish: 1843, ribbonY: 65, sand: [[1060,1205],[1370,1560]],
        keeper: 'Prince Gustave', portrait: 'gustave',
        cues: [[0,'Gustave pulls a rope. The sail goes up. And up.'],[1.6,'“Made it myself. Took the whole bedsheet.”'],[3.2]],
        challenge: '“See the red ribbon up there? First one through wins.”' },
    babies: [[105,72],[437,62],[589,55]],
    pellets: [[54,99],[111,65],[248,51],[332,91],[415,54],[517,88],[573,47],[675,86],[819,95],
        [953,78],[1011,66],[1088,51],[1139,52],[1242,91],[1301,65],[1409,50],[1501,58],
        [1610,91],[1657,63],[1722,45],[1775,49],[1830,51]],
    hints: [[0,'Gustave has put wheels on his boat. Find the three ducklings before the race.'],
        [660,'Bring the ducklings to Gustave at the starting line.']]
}].map(level => ({land: 'Whistlewind Downs', flap: true, water: 180, pads: [], reeds: [], ...level}));

class QuackersDowns {
    constructor(run) {
        this.run = run;
        this.gusts = run.level.gusts.map(([x,y,reach,speed,offset]) => ({x,y,reach,speed,offset,phase:0}));
        this.wheels = (run.level.wheels || []).map(([x,y,radius,period]) => ({
            x,y,radius,period, tips: Array.from({length:4}, () => ({x,y,oldY:y}))
        }));
        this.riding = null;
        this.babies = run.level.babies.map(point => [...point]);
        if (run.level.race) this.race = {phase:'waiting', x:run.level.race.start, timer:0, folded:false};
        this.moveAir(0);
    }

    moveAir(dt) {
        const r = this.run;
        let drift = 0;
        for (const gust of this.gusts) {
            gust.phase = (r.time + gust.offset) % 4.4;
            if (gust.phase >= 1.15 && gust.phase < 3.65 && r.x >= gust.x && r.x <= gust.x+gust.reach &&
                r.y <= gust.y+1 && (!r.grounded || r.vy < 0)) drift = gust.speed;
        }
        for (const wheel of this.wheels) {
            const angle = r.time * 2*Math.PI / wheel.period;
            const dx = wheel.radius*Math.cos(angle), dy = wheel.radius*Math.sin(angle);
            for (let i=0; i<4; i++) {
                const tip=wheel.tips[i];
                const x=wheel.x+(i%2 ? -dy : dx)*(i<2 ? 1 : -1), y=wheel.y+(i%2 ? dx : dy)*(i<2 ? 1 : -1);
                tip.oldY=tip.y;
                if (this.riding === tip) { r.x += x-tip.x; r.y += y-tip.y; }
                tip.x=x; tip.y=y;
            }
        }
        this.riding = null;
        const seat=r.level.sailBaby;
        if (seat) {
            const tip=this.wheels[seat.wheel].tips[seat.tip];
            this.babies[seat.baby][0]=tip.x;
            this.babies[seat.baby][1]=tip.y-6;
        }
        if (drift) r.vy -= 100*dt;
        return drift;
    }

    landOnSail(oldY) {
        const r=this.run;
        for (const wheel of this.wheels) for (const tip of wheel.tips) {
            if (Math.abs(r.x-tip.x) < 16 && oldY <= Math.max(tip.y,tip.oldY)+0.6 && r.y >= tip.y) {
                this.riding=tip; r.y=tip.y; r.grounded=true;
            }
        }
    }

    groundSpeed() {
        const r=this.run;
        if (this.race?.phase === 'racing' && r.grounded && r.y >= 110 &&
            r.level.race.sand.some(([a,b]) => r.x>=a && r.x<=b)) return 55;
        return 104;
    }

    raceStep(dt) {
        const r=this.run, boat=this.race, course=r.level.race;
        if (boat.phase==='waiting') {
            if (r.x < course.start) return;
            r.x=course.start;
            if (r.babies.size===r.level.babies.length) {
                boat.phase='challenge';
                r.beginChallenge(course, () => {
                    boat.phase='countdown';
                    boat.timer=2.1;
                });
                r.checkpointPickups={babies:new Set(r.babies), pellets:new Set(r.pellets)};
                r.y=111; r.vx=r.vy=r.jumpBuffer=0; r.grounded=r.flapReady=true;
            }
        } else if (boat.phase==='countdown') {
            boat.timer-=dt;
            if (boat.timer<=0) boat.phase='racing';
        } else if (boat.phase==='racing') {
            if (boat.timer>0) boat.timer-=dt;
            else {
                boat.x+=126*dt;
                if (!boat.folded && boat.x>=course.bridge) { boat.folded=true; boat.timer=2.8; }
            }
            const touchedRibbon=Math.abs(r.x-course.finish)<=26 && r.y>=course.ribbonY-30 && r.y-22<=course.ribbonY-16;
            if (touchedRibbon || r.x>=course.finish && r.grounded && r.y<=course.ribbonY+1) boat.phase='won';
            else if (boat.x>=course.finish) r.hit='Gustave took the ribbon!';
        }
    }

    raceHint() {
        const b=this.race, r=this.run;
        if (!b) return '';
        if (b.phase==='waiting') return r.x>=r.level.race.start-12 && r.babies.size<3 ? 'Bring all three quackers to the starting line.' : '';
        if (b.phase==='countdown') return 'On your marks… '+Math.ceil(b.timer/0.7);
        if (r.x>r.level.race.finish-250) return 'Jump through the red ribbon on the high platform.';
        if (b.folded && b.timer>0) return 'His sail is stuck under the bridge! Keep going.';
        return (r.x>=b.x ? 'Mama leads!' : 'Gustave leads!')+' Use the planks to stay out of the sand.';
    }
}
