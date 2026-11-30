// Lantern routes use [first x, first top, rise per step, step count, phase offset].
const QuackersWillowbankLevels = [{
    id:'willow-ferry-landing', name:'Willow Ferry Landing', art:'willow-ferry', map:[38,106],
    width:938, spawn:[24,105], checkpoint:[463,99], roughWater:[[540,679]],
    banks:[[0,105,150],[299,73,100],[414,99,126],[679,71,91],[817,90,121]],
    paths:[[150,106,8,5,0],[540,106,8,5,2.2]],
    logs:[[346,47,47],[859,61,57]], babies:[[85,93],[367,40],[889,54]],
    hints:[[0,'The two old foxes get off the ferry. Grandmother lights her lantern and starts up the hill.'],
        [108,'Wait until the steps turn gold, then jump on them. You can swim here if you fall.'],
        [416,'The water is rough here. Cross on the gold steps.']]
},{
    id:'tomb-sweepers-path', name:'The Tomb-Sweeper’s Path', art:'sweeper', map:[96,81],
    width:1056, spawn:[24,112], checkpoint:[508,100], roughWater:[[588,744]],
    banks:[[0,112,154],[284,84,130],[457,100,131],[744,69,96],[930,89,126]],
    paths:[[154,111,7,5,1.2],[588,106,8,6,0],[841,74,-4,3,2]],
    logs:[[317,54,64],[507,73,57],[952,60,81]], babies:[[350,47],[540,66],[996,53]],
    hints:[[0,'Someone has swept the path. Two little orange feet stick out of a pile of leaves.'],
        [450,'Follow the lit steps up to the next ledge.']]
},{
    id:'moon-gate-detour', name:'The Moon Gate Detour', art:'moongate', map:[159,90],
    width:1062,spawn:[24,106],checkpoint:[490,100], roughWater:[[133,294],[560,802]],
    banks:[[0,106,133],[294,82,89],[449,100,111],[802,70,77],[960,92,102]],
    paths:[[133,107,6,6,0],[381,84,-4,3,2],[550,105,6,6,0],[641,57,-4,6,1.3],[875,74,-5,3,2]],
    logs:[[317,53,55],[697,46,47],[979,64,62]], babies:[[342,46],[722,39],[1013,57]],
    hints:[[0,'There’s a duckling by the round gate.'],
        [451,'Jump from the lower steps. Press jump again to reach the ledge by the gate.']]
},{
    id:'grandmothers-shortcut',name:'Grandmother Knows a Shortcut',art:'shortcut',map:[218,54],
    width:1264,spawn:[23,109],checkpoint:[664,105], roughWater:[[148,285]],
    banks:[[0,109,148],[285,84,126],[505,98,104],[640,105,142],[906,77,84],[1150,50,114]],
    paths:[[148,111,7,5,0],[408,87,-3,4,1],[781,108,8,5,0],[990,81,6,6,0]],
    logs:[[69,78,56],[321,57,63],[533,69,53]],babies:[[98,71],[352,50],[560,62]],
    wick:{start:759, finish:1208, keeper:'Princess Wick',portrait:'wick',
        cues:[[0,'“Grandma! The starting line’s down here!”'],
            [2.5,'“You two race,” Grandmother calls down. “I’ll keep the pear for you.”'],[4.3]],
        challenge:'“Race you to the pavilion, Mama. You have to touch both lamps on the way.”'},
    hints:[[0,'Find the three ducklings before the race.'],
        [631,'Bring the ducklings to Wick at the gate.']]
}].map((level,hillRow)=>({
    land:'Willowbank Hill',continent:2,hillRow,flap:true,pads:[],reeds:[],water:131,
    pellets:[...level.logs.map(([x,y])=>[x+9,y-16]),...level.banks.map(([x,y,w])=>[x+Math.floor(w/2),y-15]),
        ...level.paths.flatMap(([x,y,rise,count])=>Array.from({length:Math.ceil(count/2)},(_,i)=>[x+14+i*58,y-rise*i*2-14]))],
    ...level
}));

class QuackersWillowbank {
    constructor(run) {
        this.run=run;
        this.paths=run.level.paths.map(([x,y,rise,count,offset])=>({
            x,y,rise,count,offset,reach:-1,
            stones:Array.from({length:count},(_,i)=>[x+29*i,y-rise*i,25])
        }));
        this.phase='waiting';
        this.lamps=0;
        this.clock=0;
        this.late=false;
        this.riding=null;
        this.move();
    }
    move() {
        for (const [i,path] of this.paths.entries()) {
            const royal=this.run.level.wick && i>=2;
            if (royal && this.phase!=='procession' && this.phase!=='won') {path.reach=-1;continue;}
            // Outline the whole route, then hold the lit stones while the bearer waits.
            const beat=royal ? Math.max(0,this.clock-(i-2)*3) : (this.run.time+path.offset)%10;
            path.reach=beat<1 ? -1 : !royal && beat>8 ? (10-beat)*path.count/2-1 :
                Math.min(path.count-1,(beat-1)*1.8);
        }
    }
    land(oldY) {
        const r=this.run,previous=this.riding;
        this.riding=null;
        for (const path of this.paths) for (let i=0;i<path.count;i++) {
            const stone=path.stones[i],[x,y,w]=stone;
            if ((i<=path.reach || previous===stone) && r.x+5>x && r.x-5<x+w && oldY<=y+0.1 && r.y>=y) {
                r.y=y;r.grounded=true;this.riding=stone;
            }
        }
    }
    step(dt) {
        const r=this.run,host=r.level.wick;
        if (r.vy<0) this.riding=null;
        if (!host) return;
        if (this.phase==='waiting' && r.x>=host.start) {
            r.x=host.start;
            if (r.babies.size<3) return;
            r.vx=r.vy=r.jumpBuffer=0;
            this.phase='invitation';
            r.beginChallenge(host,()=>{this.phase='procession';});
        }
        if (this.phase!=='procession') return;
        this.clock+=dt;
        if (r.swimming && r.x>=host.start) {
            const bank=r.level.banks[this.lamps ? 4 : 3];
            r.x=this.lamps ? bank[0]+22 : host.start;
            r.y=bank[1];r.vx=r.vy=r.jumpBuffer=0;
            r.grounded=r.flapReady=true;r.swimming=false;this.riding=null;
            this.splashNote=this.clock+1.4;
        }
        // Both beacons stand on the final revealed step of their own flight.
        const path=this.paths[2+this.lamps];
        if (path && path.reach>=path.count-1) {
            const [x,y]=path.stones[path.count-1];
            if (Math.abs(r.x-(x+8))<=17 && Math.abs(r.y-11-(y-16))<=17) {
                this.lamps++;
                r.sparks.push({x:x+8,y:y-16,life:0.32});
            }
        }
        if (this.lamps===2 && Math.abs(r.x-host.finish)<15 && r.grounded && r.y===50) this.phase='won';
        else if (this.clock>=22) {
            this.clock=0;this.lamps=0;this.late=true;this.riding=null;this.splashNote=0;
            r.x=host.start;r.y=105;r.vx=r.vy=0;r.grounded=true;r.swimming=false;r.flapReady=true;
        }
    }
    hint() {
        if (this.phase!=='procession') return '';
        if (this.clock<this.splashNote) return 'Try again from here. Jump along the gold steps.';
        if (this.late && this.clock<3) return 'Wick got there first. Try the race again.';
        const path=this.paths[2+this.lamps];
        const next=path ? (this.run.x>path.stones.at(-1)[0]+25 ? 'You missed the lamp. Go left.' :
            'Touch the lamp on the last step.') : 'Run to the lantern at the pavilion.';
        return next+' · '+this.lamps+'/2 lamps · Wick arrives in '+Math.ceil(22-this.clock)+'s';
    }
}
