// Boats are [left, deck width, center height, phase]. A raised bow is a moving foothold.
const QuackersHarborLevels = [{
    id:'kipper-quay', name:'Kipper Quay', art:'kipper', map:[36,105],
    width:1010, spawn:[24,108], checkpoint:[484,100], roughWater:[[548,659]], ferry:[2,561,582,5],
    banks:[[0,108,121],[235,91,95],[438,100,110],[659,87,92],[881,84,129]],
    boats:[[145,65,117,0],[348,66,110,2],[572,65,111,1],[780,76,103,3]],
    logs:[[280,63,48],[697,57,45],[928,55,57]], boatBabies:[0,2,3], babies:[[192,109],[620,104],[837,96]],
    hints:[[0,'Step onto the boat. When the front tips up, jump to the dock.'],
        [440,'Two more ducklings are riding the boats ahead.']]
},{
    id:'fishmarket-flurry', name:'Fishmarket Flurry', art:'fishmarket', map:[95,81],
    width:1184, spawn:[22,112], checkpoint:[561,104], roughWater:[[331,471],[612,740],[823,1001]], ferry:[3,837,912,5.2],
    banks:[[0,112,125],[219,102,112],[471,104,141],[740,110,83],[1001,96,183]],
    boats:[[141,62,117,2],[369,70,107,0],[649,68,114,3],[886,75,106,1]],
    lifts:[[275,397,70,43,4],[782,919,76,42,5]],
    logs:[[235,75,53],[411,45,58],[527,73,53],[762,80,43],[974,58,51],[1070,47,75]],
    babies:[[437,38],[552,66],[1110,40]],
    hints:[[0,'There’s a duckling in the shop window. Ride a fish crate up to reach it.'],
        [478,'Look for a duckling on the awning here. Farther on, the moving crate and the boat both cross the rough water.']]
},{
    id:'lantern-breakwater',name:'Lantern Breakwater',art:'breakwater',map:[158,99],
    width:1220, spawn:[22,110], checkpoint:[587,103], roughWater:[[157,288],[661,807]], ferry:[2,674,716,5.4],
    banks:[[0,110,157],[288,96,130],[535,103,126],[807,93,119],[1044,99,176]],
    boats:[[184,74,113,1],[440,70,115,3],[692,79,109,2],[946,70,109,0]],
    gusts:[[112,110,176,55,0],[619,103,182,60,1]],
    logs:[[327,66,56],[821,64,60],[1052,70,49],[1120,45,75]],
    babies:[[355,59],[852,57],[1154,38]],
    hints:[[0,'Watch the flags. Jump when the wind blows to the right.'],
        [570,'Jump with the wind. Press jump again in the air to reach the next dock.']]
},{
    id:'all-aboard-admiral',name:'All Aboard, Admiral!',art:'paddle-ferry',map:[222,61],
    width:1120,spawn:[22,108],checkpoint:[588,102], roughWater:[[362,485],[629,736]], ferry:[2,640,661,5],
    banks:[[0,108,138],[244,99,118],[485,102,144],[736,113,384]],
    boats:[[159,63,115,1],[386,72,109,2],[652,63,111,0]],
    logs:[[65,79,55],[278,71,58],[536,72,69],[918,81,44],[990,51,48],[1062,27,57]],
    babies:[[91,72],[306,64],[563,65]],
    admiral:{start:848,keeper:'Admiral Bristlebrush',portrait:'bristlebrush',
        cues:[[0,'The Admiral counts the ducklings with the tip of his pencil.'],[1.6,'“One, two, three. Good. That’s everyone.”'],
            [3.4,'His hat peeps. He lifts it. Three more ducklings look up at him.',true],[4.8]],
        challenge:'“Six, then.” He fixes his list. “Up you go. When the yellow flag lifts, jump to the striped one.”'},
    hints:[[0,'Find all three ducklings and take them to the ferry.']]
}].map((level,harborRow)=>({
    land:'Brindlewick Harbor', harborRow, flap:true, water:131, pads:[], reeds:[],
    pellets:[...level.banks.map(([x,y,w])=>[x+Math.floor(w/2),y-16]),
        ...level.boats.map(([x,w,y])=>[x+Math.floor(w/2),y-20]),
        ...level.logs.map(([x,y])=>[x+8,y-14])], ...level
}));

class QuackersHarbor {
    constructor(run) {
        this.run=run;
        this.riding=null;
        this.stage=0;
        this.phase='waiting';
        this.clock=0;
        this.departure=0;
        this.boats=run.level.boats.map(([x,width,y,offset])=>({x,width,y,offset,tilt:0,bob:0}));
        this.passengers=(run.level.boatBabies || []).map((index,i)=>({
            boat:this.boats[index],offset:run.level.babies[i][0]-this.boats[index].x
        }));
        this.planks=run.level.admiral ? [[866,111],[953,81],[1031,51]].map(([x,y])=>({x,y,width:38,tilt:0,bob:0})) : [];
        this.babies=run.level.babies.map(point=>[...point]);
        this.decks=[...this.boats,...this.planks];
    }
    top(deck,x) {
        const along=Math.max(0,Math.min(deck.width,x-deck.x));
        return deck.y+deck.bob+deck.tilt*along;
    }
    move(dt) {
        const r=this.run, ride=this.riding;
        const before=ride ? this.top(ride,r.x) : 0;
        this.clock+=dt;
        const ferry=r.level.ferry;
        if (ferry) {
            const [index,left,right,period]=ferry,boat=this.boats[index],oldX=boat.x;
            boat.x=left+(right-left)*(1-Math.cos(2*Math.PI*r.time/period))/2;
            if (ride===boat) r.x+=boat.x-oldX;
        }
        for (const b of this.boats) {
            const wave=Math.sin(r.time*1.8+b.offset);
            b.tilt=wave*0.16;
            b.bob=-wave*b.width*0.08+Math.sin(r.time*1.8+b.offset+0.7)*3;
        }
        if (this.phase==='boarding') {
            const plank=this.planks[this.stage];
            if (plank) {
                const beat=this.clock%4.8;
                const rise=Math.max(0,Math.min(1,(beat-0.5)/1.1,(4.5-beat)/0.9));
                plank.tilt=-0.57*(1-Math.cos(rise*Math.PI))/2;
            }
        }
        this.passengers.forEach(({boat,offset},i)=>{
            const baby=this.babies[i];
            baby[0]=boat.x+offset;
            baby[1]=this.top(boat,baby[0])-7;
        });
        if (ride) r.y+=this.top(ride,r.x)-before;
        this.riding=null;
        this.previousRide=ride;
    }
    land(oldY) {
        const r=this.run;
        for (const deck of this.decks) {
            if (r.x+5<deck.x || r.x-5>deck.x+deck.width) continue;
            const y=this.top(deck,r.x);
            if ((oldY<=y+0.7 || this.previousRide===deck) && r.y>=y-0.7) {
                r.y=y; r.grounded=true; this.riding=deck;
            }
        }
    }
    readyToJump(plank) { return plank.tilt<=-0.18; }

    step(dt,oldY) {
        const r=this.run, host=r.level.admiral;
        if (!host) return;
        if (this.phase==='waiting' && r.x>=host.start) {
            r.x=host.start;
            if (r.babies.size<3) return;
            r.vx=r.vy=r.jumpBuffer=0;
            this.phase='inspection';
            r.beginChallenge(host,()=>{this.phase='boarding'; this.clock=0;});
        }
        if (this.phase==='boarding') {
            const plank=this.planks[this.stage];
            if (plank) {
                const [x,y,w]=r.level.logs[3+this.stage];
                if (this.riding===plank && this.readyToJump(plank)) this.launchUntil=r.time+0.10;
                if (r.vy<0 && (this.previousRide===plank || r.time<=this.launchUntil)) {
                    this.leaping=r.time<=this.launchUntil || this.readyToJump(plank);
                    this.earlyJump=!this.leaping;
                    this.launchUntil=0;
                }
                if (this.leaping && r.grounded) {
                    this.leaping=false;
                    if (r.x>=x-4 && r.x<=x+w+4 && Math.abs(r.y-y)<3) {
                        plank.tilt=-0.57;
                        this.stage++;this.clock=0;this.earlyJump=false;
                        r.sparks.push({x:r.x,y:r.y-6,life:0.32});
                    }
                }
            }
            if (this.stage===3 && r.x>=1080 && oldY<=27.7 && r.grounded && r.y===27) {
                this.phase='departing'; this.departure=0;
            }
        }
    }
    hint() {
        if (!this.run.level.admiral) return '';
        if (this.phase==='boarding') {
            const plank=this.planks[this.stage];
            if (!plank) return 'Jump onto the whistle lever at the top.';
            let cue='Get on the plank with the yellow flag.';
            if (this.leaping) cue='Land by the striped flag.';
            else if (this.riding===plank) cue=this.readyToJump(plank) ? 'Jump to the striped flag now!' : 'Wait for the yellow flag to lift.';
            else if (this.earlyJump) cue='That was a little early. Go back to the yellow flag.';
            else if (this.run.x>plank.x+plank.width+8) cue='The yellow flag is behind you. Go back to that plank.';
            return cue+' · '+(this.stage+1)+'/3';
        }
        if (this.phase==='waiting' && this.run.x>=830) return 'Go back for the missing ducklings.';
        return '';
    }
}
