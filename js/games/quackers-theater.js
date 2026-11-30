// Props share a ghost with their neighbor; the eyes arrive before the platform moves.
const QuackersTheaterLevels = [{
    id:'the-empty-playhouse',name:'The Empty Playhouse',art:'playhouse',map:[34,107],
    width:841,spawn:[23,108],checkpoint:[438,93], openPit:[508,665],
    banks:[[0,108,153],[295,85,97],[414,93,94],[665,82,74],[775,73,66]],
    logs:[[337,56,48],[781,44,58]],
    props:[['horse',161,115,108,20],['fan',265,116,0,40],['horse',519,111,83,16],['fan',603,113,0,44]],
    seats:[[0,0,0]],babies:[[161,108],[361,49],[810,37]],
    hints:[[0,'A pair of eyes opens above the paper horse. A moment later, the horse starts to move.'],
        [143,'Pick up the duckling on the paper horse. Jump onto the fan when it opens.'],
        [411,'Ride the horse across the pit. Use the fan to reach the ledge.']]
},{
    id:'behind-the-paper-screen',name:'Behind the Paper Screen',art:'paper-screen',map:[93,78],
    width:950,spawn:[23,109],checkpoint:[449,97], openPit:[532,737],
    banks:[[0,109,133],[308,78,91],[421,97,111],[737,76,78],[860,80,90]],
    logs:[[334,50,50],[876,52,61]],
    props:[['serpent',143,117,132,32],['fan',265,105,0,41],['serpent',542,118,146,38],['robe',705,108,0,51]],
    seats:[[1,2,2]],babies:[[349,43],[542,110],[904,45]],
    hints:[[0,'Walk along the paper snake as it stretches out.'],
        [406,'Cross on the snake with the bright eyes.']]
},{
    id:'the-painted-wardrobe',name:'The Painted Wardrobe',art:'wardrobe',map:[156,94],
    width:942,spawn:[23,107],checkpoint:[461,100], openPit:[540,695],
    banks:[[0,107,157],[289,80,112],[436,100,104],[695,72,87],[836,85,106]],
    logs:[[321,50,55],[854,50,65]],
    props:[['robe',169,115,46,45],['robe',235,111,36,62],['robe',558,118,45,48],['robe',629,108,40,61]],
    seats:[[1,2,0]],babies:[[350,43],[558,111],[888,43]],
    hints:[[0,'The robe is empty. It still holds out a sleeve for Mama to step on.'],
        [425,'Look for a duckling on the sleeve and another on the high rail.']]
},{
    id:'the-red-matinee',name:'The Red Matinee',art:'red-matinee',map:[217,55],
    width:918,spawn:[23,106],checkpoint:[603,100], openPit:[148,259],
    banks:[[0,106,148],[259,91,113],[434,87,101],[574,100,98],[672,119,246]],
    logs:[[63,78,57],[287,61,55],[455,55,60]],
    props:[['horse',155,114,75,24],['fan',224,110,0,32],
        ['horse',688,113,39,22],['fan',749,116,0,49],['robe',835,114,36,68]],
    babies:[[91,71],[311,54],[486,48]],
    vesper:{start:667,first:2,keeper:'Prince Vesper',portrait:'vesper',
        cues:[[0,'Vesper bows. Rows of eyes open in the dark.'],[1.65,'He turns around. Every eye shuts.'],
            [2.9,'“Did anyone see my bow?”'],[4.15,'Behind him, his shadow takes a bow. This time the audience claps.'],[5.6]],
        challenge:'Vesper watches his shadow. “Mama, pull the cords. I think we should close the curtain.”'},
    hints:[[0,'Find the three ducklings, then meet Vesper at the red curtain.']]
}].map((l,theaterRow)=>({
    ...l,land:'The House of Borrowed Shadows',continent:2,theaterRow,flap:true,water:200,pads:[],reeds:[],
    logs:[...l.logs,[0,134,l.openPit[0]],[l.openPit[1],134,l.width-l.openPit[1]]],
    pellets:[...l.banks.map(([x,y,w])=>[x+Math.floor(w/2),y-15]),...l.logs.map(([x,y])=>[x+8,y-14]),
        ...l.props.map(([,x,y,dx,dy])=>[x+Math.round(dx/2),y-Math.round(dy/2)-15])]
}));

class QuackersTheater {
    constructor(run) {
        this.run=run;
        this.phase='waiting';this.cords=0;this.clock=0;
        this.props=run.level.props.map(([kind,x,y,travel,rise])=>({
            kind,x,y,travel,rise,amount:0,look:0,awake:false,
            tassel:{x:x+(kind==='fan'?30:travel),y:Math.max(21,y-rise-34),lowered:false},
            steps:Array.from({length:['fan','serpent'].includes(kind)?3:1},()=>({x,y,oldY:y,w:32}))
        }));
        this.babies=run.level.babies.map(point=>[...point]);
        this.riding=null;
        this.move();
    }
    move() {
        const r=this.run,host=r.level.vesper;
        for (let i=0;i<this.props.length;i++) {
            const p=this.props[i],royal=host && i>=host.first;
            let beat=(r.time+Math.floor(i/2)*1.6+(i%2)*5)%10;
            if (royal) {
                beat=9;
                if (i===host.first+this.cords-1 && this.cords>0) beat=4+Math.min(this.clock,1);
                else if (this.phase==='performing' && i===host.first+this.cords) beat=this.clock%6.4;
            }
            p.look=Math.max(0,Math.min(1,beat/1.1));
            p.awake=beat>=1.1 && beat<4.9;
            const progress=Math.max(0,Math.min(1,(beat-1.1)/1.65,(4.9-beat)/0.9));
            p.amount=(1-Math.cos(Math.PI*progress))/2;
            p.steps.forEach((s,j)=>{
                let x=p.x+p.travel*p.amount,y=p.y-p.rise*p.amount,w=34;
                if (p.kind==='fan') {
                    x=p.x+j*15*p.amount;y=p.y-(j+1)*p.rise*p.amount/3;w=21;
                } else if (p.kind==='serpent') {
                    w=23+(p.travel/3-16)*p.amount;
                    x=p.x+j*(w-2);y=p.y-(j+1)*p.rise*p.amount/3;
                }
                s.oldY=s.y;
                if (this.riding===s) {r.x+=x-s.x;r.y+=y-s.y;}
                s.x=x;s.y=y;s.w=w;
            });
        }
        this.previousRide=this.riding;this.riding=null;
        for (const [baby,prop,step] of r.level.seats || []) {
            const s=this.props[prop].steps[step];this.babies[baby][0]=s.x+5;this.babies[baby][1]=s.y-7;
        }
    }
    land(oldY) {
        const r=this.run;
        for (const p of this.props) for (const s of p.steps) {
            if (Math.abs(r.x-s.x)>s.w/2+5 || oldY>(s===this.previousRide?s.y:s.oldY)+0.7 || r.y<s.y) continue;
            r.y=s.y;r.grounded=true;this.riding=s;
        }
    }
    step(dt) {
        const r=this.run,host=r.level.vesper;
        if (!host) return;
        if (this.phase==='waiting' && r.x>=host.start) {
            r.x=host.start;
            if (r.babies.size<3) return;
            r.vx=r.vy=r.jumpBuffer=0;this.phase='challenge';
            r.beginChallenge(host,()=>{this.phase='performing';this.clock=0;});
        }
        if (this.phase!=='waiting') r.x=Math.max(host.start,r.x);
        if (this.phase==='performing') {
            this.clock+=dt;
            const p=this.props[host.first+this.cords];
            if (p.amount>0.55 && p.steps.includes(this.riding)) p.tassel.lowered=true;
            const {x,y}=p.tassel;
            if (p.tassel.lowered && r.vy<0 && Math.abs(r.x-x)<=14 && Math.abs(r.y-11-y)<=10) {
                r.sparks.push({x,y,life:0.32});
                this.cords++;this.clock=0;
                if (this.cords===3) this.phase='bow';
            }
        } else if (this.phase==='bow') this.clock+=dt;
    }
    hint() {
        if (this.phase==='performing') {
            const prop=this.props[this.run.level.vesper.first+this.cords];
            return (prop.tassel.lowered ? 'Jump and touch the gold cord above the '+prop.kind+'!' :
                'Ride the '+prop.kind+' until the gold cord drops.')+' · '+this.cords+'/3 cords';
        }
        if (this.phase==='bow') return this.clock<2?'Watch the mask.':'One duckling takes a bow. The other is asleep.';
        if (this.run.level.vesper && this.run.x>=650 && this.run.babies.size<3) return 'Go back for the missing ducklings.';
        return '';
    }
}
