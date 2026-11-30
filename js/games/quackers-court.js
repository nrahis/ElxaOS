// Each balance has two trays on one chain: [left x, right x, rest height, travel].
const QuackersCourtLevels = [{
    id:'beneath-the-low-bridge',name:'Beneath the Low Bridge',art:'low-bridge',map:[37,108],
    width:873,spawn:[24,106],checkpoint:[441,95], roughWater:[[529,706]],
    banks:[[0,106,144],[307,81,89],[417,95,112],[706,81,66],[798,74,75]],
    scales:[[178,255,96,27],[557,645,97,30]],logs:[[332,55,53],[804,47,65]],
    babies:[[255,89],[354,48],[833,40]],basket:0,
    hints:[[0,'Vesper’s shadow went under the bridge. Follow it down the steps.'],
        [115,'Stand on the left tray. When the basket opens, jump across to the duckling.'],
        [417,'The last duckling is on the high ledge across the water.']]
},{
    id:'the-long-storehouse',name:'The Long Storehouse',art:'storehouse',map:[94,80],
    width:968,spawn:[24,109],checkpoint:[468,96], roughWater:[[144,309],[555,751]],
    banks:[[0,109,144],[309,92,111],[446,96,109],[751,84,74],[878,77,90]],
    scales:[[172,248,99,32],[589,670,96,34]],logs:[[331,60,59],[892,49,62]],
    weight:[510,87],drawer:{scale:1,x:715,y:48,width:56,baby:1},
    babies:[[360,53],[744,41],[925,42]],
    hints:[[0,'The drawers are shut. A small peep comes from behind one of the handles.'],
        [424,'Walk into the weight to pick it up. Land on the left tray to put it down.'],
        [617,'Leave the weight on the left tray. Jump across to the open drawer.']]
},{
    id:'the-hall-of-claimants',name:'The Hall of Claimants',art:'claimants',map:[156,92],
    width:1000,spawn:[24,106],checkpoint:[465,99], roughWater:[[148,310],[549,754]],
    banks:[[0,106,148],[310,82,92],[437,99,112],[754,79,77],[886,83,114]],
    scales:[[181,260,96,27],[582,671,98,36]],logs:[[331,53,54],[708,56,61],[908,52,68]],
    weight:[498,90],lamp:{scale:1,baby:1},babies:[[359,46],[737,49],[946,45]],
    hints:[[0,'One duckling is hidden in the dark. Use the lamp to find it.'],
        [426,'Put the weight on the left tray. The lamp will rise and light up the duckling.'],
        [775,'Look for the last duckling on the high ledge ahead.']]
},{
    id:'the-last-weighing',name:'The Last Weighing',art:'last-weighing',map:[219,55],
    width:914,spawn:[24,108],checkpoint:[613,102],
    banks:[[0,108,147],[206,99,113],[367,91,119],[531,102,139],[670,125,244]],
    scales:[[158,193,106,17],[729,801,89,30]],logs:[[71,78,59],[234,68,58],[401,56,59]],
    babies:[[97,71],[260,61],[431,49]],
    rill:{start:670,keeper:'Duchess Rill',portrait:'rill',
        cues:[[0,'Rill sets a bronze seal on the bench.'],[1.6,'For a moment its shadow is still in the air. Then it drops onto the bench.'],[3.1]],
        challenge:'“There you are,” Rill says to the shadows. “Mama, stand on the left tray. Let’s give them a little shade.”'},
    hints:[[0,'Pick up the three ducklings on the ledges.'],
        [536,'Bring the ducklings to Rill.']]
}].map((l,courtRow)=>({
    ...l,land:'Court of Missing Things',continent:2,courtRow,flap:true,water:133,reeds:[],pads:[],
    pellets:[...l.banks.map(([x,y,w])=>[x+Math.floor(w/2),y-15]),...l.logs.map(([x,y])=>[x+9,y-15]),
        ...l.scales.flatMap(([a,b,y,d])=>[[a,y-11],[b,y-d-14]])]
}));

class QuackersCourt {
    constructor(run) {
        this.run=run;
        this.scales=run.level.scales.map(([a,b,y,travel])=>({
            offset:0,y,travel,trays:[a,b].map(x=>({x,y,width:38,previous:y}))
        }));
        this.babies=run.level.babies.map(pt=>[...pt]);
        this.phase='waiting';this.round=0;this.clock=0;this.primed=false;
        this.riding=null;
        this.weight=run.level.weight ? this.makeWeight(...run.level.weight) : null;
        this.drawerWidth=0;
        this.shadowX=null;
    }
    makeWeight(x,y) {return {x,y,carried:false,tray:null};}
    move(dt) {
        const r=this.run,l=r.level;
        for (const s of this.scales) {
            const [left,right]=s.trays;
            const load=(this.riding===left)-(this.riding===right)+2*((this.weight?.tray===left)-(this.weight?.tray===right));
            s.offset=Math.max(-s.travel,Math.min(s.travel,s.offset+Math.sign(load)*dt*29));
            s.trays.forEach((tray,i)=>{
                tray.previous=tray.y;
                tray.y=s.y+(i===0?s.offset:-s.offset);
                if (this.riding===tray) r.y+=tray.y-tray.previous;
            });
        }
        this.previousRide=this.riding;
        this.riding=null;
        if (l.basket!==undefined) this.babies[0][1]=this.scales[l.basket].trays[1].y-8;
        if (l.drawer) {
            const s=this.scales[l.drawer.scale];
            this.drawerWidth=l.drawer.width*Math.max(0,s.offset/s.travel);
        }
    }
    land(oldY) {
        const r=this.run,d=r.level.drawer;
        for (const s of this.scales) for (const t of s.trays) {
            if (Math.abs(r.x-t.x)>t.width/2+5 || oldY>(this.previousRide===t?t.y:t.previous)+0.65 || r.y<t.y) continue;
            r.y=t.y;r.grounded=true;this.riding=t;
        }
        if (d && this.drawerWidth>3 && r.x+5>d.x && r.x-5<d.x+this.drawerWidth && oldY<=d.y && r.y>=d.y) {
            r.y=d.y;r.grounded=true;this.riding=null;
        }
    }
    canRescue(i) {
        const l=this.run.level;
        if (l.basket!==undefined && i===0) return this.scales[l.basket].offset>16;
        if (l.drawer?.baby===i) return this.drawerWidth>l.drawer.width*0.8;
        if (l.lamp?.baby===i) return this.scales[l.lamp.scale].offset>26;
        return true;
    }
    startRound(retry=false) {
        const r=this.run,s=this.scales[1];
        this.clock=0;this.phase='weighing';this.primed=false;
        this.riding=this.previousRide=null;
        s.offset=0;s.trays.forEach(t=>{t.previous=t.y=s.y;});
        r.x=r.level.rill.start+11;r.y=125;r.vx=r.vy=r.jumpBuffer=0;r.grounded=true;r.swimming=false;r.flapReady=true;
        this.weight=this.round===1 ? this.makeWeight(r.x+10,115) : null;
        this.retry=retry;
    }
    step(dt) {
        const r=this.run,l=r.level,w=this.weight;
        if (w) {
            if (!this.riding) w.pickedFrom=null;
            if (w.carried && this.riding && this.riding!==w.pickedFrom) {
                w.tray=this.riding;w.carried=false;
            } else if (!w.carried) {
                const x=w.tray?.x??w.x,y=w.tray?w.tray.y-6:w.y;
                if (w.tray ? this.riding===w.tray && this.previousRide!==w.tray :
                    Math.abs(r.x-x)<15 && Math.abs(r.y-10-y)<14) {
                    w.pickedFrom=w.tray;w.tray=null;w.carried=true;
                }
            }
        }
        if (l.lamp && r.x>=854 && this.shadowX===null) this.shadowX=855;
        if (this.shadowX!==null) this.shadowX+=Math.max(-52*dt,Math.min(52*dt,r.x-21-this.shadowX));
        if (!l.rill) return;
        if (this.phase==='waiting' && r.x>=l.rill.start) {
            r.x=l.rill.start;
            if (r.babies.size<3) return;
            this.phase='summons';r.vx=r.vy=r.jumpBuffer=0;
            r.beginChallenge(l.rill,()=>this.startRound());
        }
        if (this.phase==='waiting' || this.phase==='summons') return;
        r.x=Math.max(l.rill.start+6,r.x);
        this.clock+=dt;
        if (this.phase==='dark') {
            if (this.clock>=1.1) this.startRound(true);
        } else if (this.phase==='restored') {
            if (this.clock>=1.5) {
                this.round++;
                if (this.round===3) {this.phase='ending';this.clock=0;}
                else this.startRound();
            }
        } else if (this.phase==='weighing') {
            const s=this.scales[1],[left,right]=s.trays;
            if (this.round===2 && this.riding===right && s.offset< -23) this.primed=true;
            const blocked=this.round===0 ? s.offset>23 : this.round===1 ?
                w?.tray===left && this.riding===right && s.offset>20 :
                this.primed && this.riding===left && s.offset< -15;
            if (blocked) {this.phase='restored';this.clock=0;}
            else if (this.clock>=this.limit) {this.phase='dark';this.clock=0;}
        }
    }
    get targetTray() {
        const [left,right]=this.scales[1].trays;
        if (this.round===2) return this.primed ? left : right;
        if (this.round===1 && this.weight?.tray) return this.weight.tray===left ? right : this.weight.tray;
        return left;
    }
    get limit() {return [15,22,20][this.round];}
    hint() {
        const l=this.run.level;
        if (!l.rill) return '';
        if (this.phase==='weighing') {
            const cue=['Stand on the left tray until it sinks.',
                this.weight?.tray===this.scales[1].trays[1] ? 'Hop off and back onto the right tray to pick up the weight. Carry it left.' :
                this.weight?.tray ? 'Leave the weight there. Jump to the right tray.' : 'Pick up the weight and put it on the left tray.',
                this.primed ? 'Now jump to the left tray.' : 'Stand on the right tray until the arrow moves.'][this.round];
            return cue+' · '+Math.ceil(this.limit-this.clock)+'s';
        }
        if (this.phase==='dark') return 'Time’s up. Try this part again.';
        if (this.phase==='restored') return 'One duckling has its shadow back.';
        if (this.phase==='ending') return this.clock<3?'Rill tips the scale and turns her lamp away.':this.clock<6?'In the dark, Vesper’s shadow crosses.':'Willowbank Bridge. Dawn.';
        if (this.run.x>650 && this.run.babies.size<3) return 'Go back for the missing ducklings.';
        return '';
    }
}
