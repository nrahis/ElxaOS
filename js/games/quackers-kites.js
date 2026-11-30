// Each kite flies between its low and high perch. Coordinates mark the middle of its bamboo crossbar.
const QuackersKiteLevels = [{
    id:'the-mending-post',name:'The Mending Post',art:'mending-post',map:[34,109],
    width:874,spawn:[24,103],checkpoint:[418,92],openGapAfter:508,
    banks:[[0,103,162],[312,75,72],[398,92,110],[695,69,58],[781,87,93]],
    logs:[[87,75,47],[335,48,41],[785,50,72]],
    kites:[[176,107,290,62,5,0],[527,96,681,40,6,1]],
    babies:[[108,68],[354,41],[819,43]],
    hints:[[0,'Grandmother sits by the path with a torn kite in her lap.'],
        [113,'Land on the gold bar. Let go of left and right to ride the kite.'],
        [391,'Wait at the edge. Step onto the kite when it comes down.']]
},{
    id:'swallowtail-switchback',name:'Swallowtail Switchback',art:'swallowtail',map:[97,76],
    width:964,spawn:[24,109],checkpoint:[457,94],openGapAfter:551,
    banks:[[0,109,161],[332,78,91],[436,94,115],[748,66,62],[855,89,109]],
    logs:[[84,81,52],[355,50,54],[865,51,81]],
    kites:[[179,106,317,53,5.8,1],[568,98,733,38,6.5,2.4]],
    passengers:[[1,0]], babies:[[108,74],[179,98],[901,44]],
    hints:[[0,'There’s a duckling on the first kite. Touch it as the kite goes by.'],
        [438,'Get on the second kite when it comes down. Ride it up to the roof.']]
},{
    id:'the-cloud-loom',name:'The Cloud Loom',art:'cloud-loom',map:[153,94],
    width:1100,spawn:[23,105],checkpoint:[513,97],openGapAfter:551,
    banks:[[0,105,140],[296,70,84],[420,97,131],[922,68,78],[1014,88,86]],
    logs:[[317,44,50],[465,68,48],[966,44,75]],
    kites:[[152,102,286,49,5.3,0],[563,100,705,57,6,0],[706,76,902,40,6,3]],
    passengers:[[1,2]],babies:[[341,37],[706,68],[995,37]],
    hints:[[0,'Ride the first kite up to the ledge.'],
        [483,'When the two kites meet, hop onto the second one.']]
},{
    id:'the-ninth-line',name:'The Ninth Line',art:'ninth-line',map:[220,55],
    width:1080,spawn:[23,105],checkpoint:[550,92],
    banks:[[0,105,143],[174,100,142],[353,90,115],[500,92,132],[801,82,56],[1008,64,72]],
    logs:[[62,75,59],[220,66,57],[390,55,58],[545,62,61]],
    kites:[[650,97,780,47,5.6,0],[865,91,994,39,6.4,1]],
    babies:[[92,68],[248,59],[421,48]],
    tatter:{start:617,keeper:'Prince Tatter',portrait:'tatter',
        cues:[[0,'“Mama, look! I caught a cloud!” Tatter grips the reel with both hands.'],[1.8,'An eye opens in the cloud. There’s a fish tangled in both ribbons.'],[3.5]],
        challenge:'“Easy, fish. We’ll get you out.” Tatter holds the line steady. “Mama, can you reach those red bows?”'},
    hints:[[0,'Pick up the three ducklings on the ledges before you meet Tatter.']]
}].map((l,kiteRow)=>({
    land:'Nine-Kite Pass',continent:2,kiteRow,flap:true,water:200,pads:[],reeds:[],
    ...l, logs:[...l.logs,...l.banks.slice(1).map(([x],i)=>{
        const [left,,width]=l.banks[i];
        return [left+width,130,x-left-width];
    }).filter(([x])=>x!==l.openGapAfter)],
    pellets:[...l.logs.map(([x,y])=>[x+9,y-15]),...l.banks.map(([x,y,w])=>[x+Math.floor(w/2),y-14]),
        ...l.kites.flatMap(([x,y,end,top])=>[[x+6,y-17],[(x+end)>>1,((y+top)>>1)-18],[end,top-17]])]
}));

class QuackersKites {
    constructor(run) {
        this.run=run;
        this.kites=run.level.kites.map(([lowX,lowY,highX,highY,period,offset])=>({
            lowX,lowY,highX,highY,period,offset,x:lowX,y:lowY,oldY:lowY,lift:0,
            bow:{x:highX+9,y:Math.max(13,highY-33),loose:false}
        }));
        this.babies=run.level.babies.map(pt=>[...pt]);
        this.riding=null;
        this.phase='waiting';
        this.knots=0;
        this.releaseTime=0;
        this.move();
    }
    move() {
        const r=this.run;
        for (const k of this.kites) {
            const lift=(1-Math.cos((r.time+k.offset)*Math.PI*2/k.period))/2;
            const x=k.lowX+(k.highX-k.lowX)*lift,y=k.lowY+(k.highY-k.lowY)*lift;
            k.oldY=k.y;
            if (this.riding===k) {r.x+=x-k.x;r.y+=y-k.y;}
            k.x=x;k.y=y;k.lift=lift;
        }
        this.previousRide=this.riding;
        this.riding=null;
        for (const [i,index] of r.level.passengers || []) {
            const k=this.kites[index];
            this.babies[i][0]=k.x+6;this.babies[i][1]=k.y-7;
        }
    }
    land(oldY) {
        const r=this.run;
        for (const k of this.kites) {
            if (Math.abs(r.x-k.x)>24 || r.y<k.y || oldY>(k===this.previousRide?k.y:k.oldY)+0.6) continue;
            r.y=k.y;r.grounded=true;this.riding=k;
        }
    }
    step(dt) {
        const r=this.run,host=r.level.tatter;
        if (!host) return;
        if (this.phase==='waiting' && r.x>=host.start) {
            r.x=host.start;
            if (r.babies.size<3) return;
            r.vx=r.vy=r.jumpBuffer=0;this.phase='challenge';
            r.beginChallenge(host,()=>{this.phase='untying';});
        }
        if (this.phase==='untying') {
            const k=this.kites[this.knots];
            const bow=k.bow;
            if (this.riding===k && k.lift>=0.62) bow.loose=true;
            const {x,y}=bow;
            if (bow.loose && r.vy<0 && Math.abs(r.x-x)<=16 && Math.abs(r.y-11-y)<=11) {
                r.sparks.push({x,y,life:0.32});
                if (++this.knots===2) this.phase='free';
            }
        }
        if (this.phase==='free') this.releaseTime+=dt;
    }
    hint() {
        const r=this.run;
        if (r.level.kiteRow===0 && Math.abs(r.x-61)<28) return '“Take the red one, love. This one still needs a tail.”';
        if (this.phase==='waiting' && r.level.tatter && r.x>595 && r.babies.size<3) return 'A duckling is still back on the ledges.';
        if (this.phase==='untying') return (this.kites[this.knots].bow.loose ?
            'Jump through the red bow.' :
            'Ride the kite with the red ribbon until the bow drops.')+' · '+this.knots+'/2';
        if (this.phase==='free') return 'The fish is free!';
        return '';
    }
}
