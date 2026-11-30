class QuackersScene {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;
    }

    async load() {
        const assets = ['pond', 'sprites', 'map', 'wordmark', 'cast', 'willow', 'towpath', 'tollbridge',
            'laundry', 'hayfield', 'millhouse', 'regatta', 'downs-map', 'downs-cast',
            'dripstone','corkworks','glowcap','bellows','cavern-map','cavern-cast','kipper','fishmarket','breakwater','paddle-ferry','harbor-map','harbor-cast','bristlebrush',
            'willow-ferry','sweeper','moongate','shortcut','hill-map','hill-cast','wick','grandmother','grandfather',
            'mending-post','swallowtail','cloud-loom','ninth-line','pass-map','pass-cast','tatter',
            'playhouse','paper-screen','wardrobe','red-matinee','theater-map','theater-cast','vesper','vesper-shadow',
            'low-bridge','storehouse','claimants','last-weighing','court-dawn','court-map','court-cast','court-mama','court-baby','rill'];
        await Promise.all(assets.map(async name => {
            const image = new Image();
            image.src = 'assets/games/quackers-platformer/' + name + '.png';
            await image.decode();
            this[name] = image;
        }));
        this.ghost = document.createElement('canvas');
        this.ghost.width = this.ghost.height = 12;
        const g = this.ghost.getContext('2d');
        g.drawImage(this.sprites, 96, 0, 12, 12, 0, 0, 12, 12);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#678275';
        g.fillRect(0, 0, 12, 12);
    }

    sprite(sx, sy, w, h, x, y) {
        this.ctx.drawImage(this.sprites, sx, sy, w, h, Math.round(x), Math.round(y), w, h);
    }

    drawPitBackdrop(g, left, top, width) {
        // A low ridge rises from behind both banks and occludes the pond at the opening.
        for (let x = -52; x < width + 52; x += 2) {
            const inland = Math.min(x + 52, width + 52 - x);
            const ridge = top + 12 - Math.min(32, Math.floor(inland * 0.62))
                + Math.round(2 * Math.sin(x / 9));
            g.fillStyle = '#8c9570';
            g.fillRect(left + x, ridge, 2, 144 - ridge);
            g.fillStyle = '#76735b';
            g.fillRect(left + x, ridge + 4, 2, 144 - ridge - 4);
        }
        // Recessed soil darkens below the lip. Sparse stones avoid suggesting footholds.
        g.fillStyle = '#644b40';
        g.fillRect(left, top, width, 144 - top);
        for (let x = 0; x < width; x += 2) {
            const seam = top + 9 + Math.round(3 * Math.sin(x / 7));
            g.fillStyle = '#503d36';
            g.fillRect(left + x, seam, Math.min(2, width - x), 144 - seam);
            const shade = top + 26 + Math.floor(x / 5);
            g.fillStyle = '#3d302e';
            g.fillRect(left + x, shade, Math.min(2, width - x), 144 - shade);
        }
        for (let y = top + 6; y < 144; y += 11) {
            const x = left + (y * 7) % width;
            g.fillStyle = y < top + 22 ? '#785a47' : '#58443b';
            g.fillRect(x, y, Math.min(2, left + width - x), 1);
        }
    }

    drawRavine(g, left, top, width) {
        const depth = 144 - top;
        for (const edge of [left - 4, left + width]) {
            g.fillStyle = '#805b49';
            g.fillRect(edge, top + 6, 4, depth - 6);
            g.fillStyle = '#bd8c66';
            for (let y = top + 10; y < 144; y += 9) g.fillRect(edge, y, 3, 2);
        }
        // Trail sign: two ledges and a dotted jump arc.
        const x = left - 24, y = top - 20;
        g.fillStyle = '#71543f'; g.fillRect(x + 7, y + 10, 3, 10);
        g.fillStyle = '#5d4939'; g.fillRect(x, y, 18, 12);
        g.fillStyle = '#edcb80'; g.fillRect(x + 1, y + 1, 16, 10);
        g.fillStyle = '#61503c';
        g.fillRect(x + 2, y + 8, 4, 2); g.fillRect(x + 12, y + 8, 4, 2);
        g.fillRect(x + 4, y + 6, 2, 1); g.fillRect(x + 6, y + 4, 2, 1);
        g.fillRect(x + 8, y + 3, 2, 1); g.fillRect(x + 11, y + 4, 2, 1);
        g.fillRect(x + 13, y + 6, 2, 1);
    }

    flag(x, y, raised) {
        const g = this.ctx;
        g.fillStyle = '#574d3d'; g.fillRect(x, y-27, 2, 27);
        g.fillStyle = '#ffd985'; g.fillRect(x-1, y-29, 4, 3);
        const top = y - (raised ? 26 : 17);
        g.fillStyle = raised ? '#21715e' : '#936339';
        g.fillRect(x+2, top, 13, 8);
        g.fillRect(x+15, top+1, 2, 6);
        g.fillStyle = raised ? '#8add9c' : '#edbf75';
        g.fillRect(x+3, top+1, 11, 1);
        // A duck footprint is readable even when the flag is lowered.
        g.fillStyle = '#fff3c8';
        g.fillRect(x+6, top+3, 1, 2); g.fillRect(x+8, top+2, 1, 3);
        g.fillRect(x+10, top+3, 1, 2); g.fillRect(x+7, top+5, 3, 1);
    }

    brood(level, i, x, y, size = 12) {
        if (level.scales) {
            this.ctx.drawImage(this['court-cast'],i*16,level.courtRow*16,16,16,Math.round(x)-2,Math.round(y)-3,size+4,size+4);
            return;
        }
        if (level.props) {
            this.ctx.drawImage(this['theater-cast'],i*16,level.theaterRow*16,16,16,Math.round(x)-2,Math.round(y)-3,size+4,size+4);
            return;
        }
        if (level.kites) {
            this.ctx.drawImage(this['pass-cast'],i*16,level.kiteRow*16,16,16,Math.round(x)-2,Math.round(y)-3,size+4,size+4);
            return;
        }
        if (level.paths) {
            this.ctx.drawImage(this['hill-cast'],i*16,level.hillRow*16,16,16,Math.round(x)-2,Math.round(y)-3,size+4,size+4);
            return;
        }
        if (level.boats) {
            this.ctx.drawImage(this['harbor-cast'],i*16,level.harborRow*16,16,16,Math.round(x)-2,Math.round(y)-3,size+4,size+4);
            return;
        }
        if (level.bells) {
            this.ctx.drawImage(this['cavern-cast'],i*16,level.cavernRow*16,16,16,Math.round(x)-2,Math.round(y)-3,size+4,size+4);
            return;
        }
        const row=QuackersDownsArt.broods[level.art];
        if (row!==undefined) {
            this.ctx.drawImage(this['downs-cast'],i*14,row*14,14,14,Math.round(x)-1,Math.round(y)-1,size+2,size+2);
            return;
        }
        const strip = QuackersScene.broods[level.art];
        this.ctx.drawImage(strip ? this.cast : this.sprites,strip ? strip[0]+12*i : 96,
            strip ? strip[1] : 0,12,12,Math.round(x),Math.round(y),size,size);
    }

    static broods = {willow:[48,0], towpath:[48,52], tollbridge:[88,52]};

    landmarks(g, level) {
        for (const [left,right,y,w] of level.lifts || []) {
            for (const x of [left-34,right+w+34]) {
                g.fillStyle='#8d775e'; g.fillRect(x,y-38,4,76);
                g.fillStyle='#c6a371'; g.fillRect(x-2,y-39,8,4);
            }
            g.fillStyle='#6a6657'; g.fillRect(left-34,y-33,right-left+w+71,1);
        }
        if (level.art === 'willow') {
            for (const [x,y,w] of level.logs) {
                g.fillStyle = '#867958'; g.fillRect(x+w-8,y+4,5,144-y);
                for (let j=5; j<w; j+=9) {
                    g.fillStyle='#65885f'; g.fillRect(x+j,y+5,1,9+j%7);
                    g.fillStyle='#93b36e'; g.fillRect(x+j-1,y+9,3,4);
                }
            }
            const [start,end,bottom] = level.canopy;
            g.fillStyle='#5b7654'; g.fillRect(start,0,end-start,bottom);
            for (let x=start; x<end; x+=4) {
                const length=5+(x-start)*7%15;
                g.fillStyle='#73985e'; g.fillRect(x,bottom-length,3,length);
                g.fillStyle='#aac37a'; g.fillRect(x,bottom-4,2,3);
            }
            g.fillStyle='#655a45'; g.fillRect(start,bottom-3,end-start,3);
        } else if (level.art === 'towpath') {
            for (const [x,y,w] of level.banks) {
                for (let post=x+10;post<x+w-10;post+=30) {
                    g.fillStyle='#a3936f'; g.fillRect(post,y-13,3,13);
                    g.fillStyle='#c4b184'; g.fillRect(post,y-10,Math.min(30,x+w-post),2);
                }
            }
            const x=1194, y=23;
            for (const post of [x+3,x+78]) {
                g.fillStyle='#a88c66'; g.fillRect(post,y+4,3,91);
                for (let j=12;j<86;j+=12) {
                    g.fillStyle='#91a565'; g.fillRect(post-2,y+j,4,3); g.fillRect(post+2,y+j-4,3,2);
                }
            }
        } else if (level.arena) {
            const {left,right,ground} = level.arena;
            for (const x of [left-10,right+9]) {
                g.fillStyle='#8d7c70'; g.fillRect(x-3,ground-53,6,53);
                g.fillStyle='#c1aa88'; g.fillRect(x-4,ground-55,8,4);
                g.fillStyle='#416e5c'; g.fillRect(x-12,ground-48,11,23);
                g.fillStyle='#f0c769'; g.fillRect(x-10,ground-44,7,2); g.fillRect(x-8,ground-40,3,5);
            }
            for (let x=left+6;x<right;x+=22) {
                g.fillStyle='#a18e73'; g.fillRect(x,ground-13,3,13);
                g.fillRect(x,ground-9,Math.min(22,right-x),2);
            }
        }
    }

    terrain(level) {
        this.backdrop ??= document.createElement('canvas');
        this.backdrop.width = 256;
        this.backdrop.height = 144;
        const sky = this.backdrop.getContext('2d');
        sky.drawImage(this[level.art || 'pond'],0,0);
        sky.fillStyle = 'rgba(115, 120, 134, 0.20)';
        sky.fillRect(0,0,256,144);
        const layer = document.createElement('canvas');
        layer.width = level.width;
        layer.height = 144;
        const g = layer.getContext('2d');
        for (const [left,right] of level.roughWater || []) {
            const y = level.water;
            g.fillStyle='#486c76';g.fillRect(left,y,right-left,144-y);
            for (let x=left+4;x<right-8;x+=15) {
                const top=y+2+(x%3);
                g.fillStyle='#d0dbca';g.fillRect(x,top,3,1);g.fillRect(x+3,top-1,3,1);
                g.fillStyle='#83a6a6';g.fillRect(x+1,top+4,7,1);
            }
        }
        if (level.scales) {
            QuackersCourtArt.terrain(g,level);
            this.land=layer;
            return;
        }
        if (level.props) {
            QuackersTheaterArt.terrain(g,level);
            this.land=layer;
            return;
        }
        if (level.kites) {
            QuackersKiteArt.terrain(g,level);
            this.land=layer;
            return;
        }
        if (level.paths) {
            QuackersWillowbankArt.terrain(g,level);
            this.land=layer;
            return;
        }
        if (level.boats) {
            QuackersHarborArt.terrain(g,level);
            this.land=layer;
            return;
        }
        if (level.bells) {
            QuackersCavernArt.terrain(g,level);
            this.land=layer;
            return;
        }
        for (const gap of level.ravines || []) this.drawPitBackdrop(g, ...gap);
        this.landmarks(g,level);
        level.reeds.forEach(([x,y]) => g.drawImage(this.sprites,76,24,24,24,x,y-24,24,24));
        for (const [x,y,width] of level.banks) {
            g.fillStyle = '#a36d50';
            g.fillRect(x,y,width,144-y);
            for (let col = 0; col < width; col += 16) {
                const w = Math.min(16,width-col);
                g.drawImage(this.sprites,32,24,w,16,x+col,y,w,16);
                g.fillStyle = '#c28d62';
                g.fillRect(x+col+2,y+19+col%3,Math.min(3,w),1);
            }
        }
        for (const [left, top, width] of level.ravines || []) this.drawRavine(g, left, top, width);
        for (const [x,y,w] of level.pads) g.drawImage(this.sprites,0,24,32,10,x,y,w,10);
        for (const [x,y,w] of level.logs) {
            g.fillStyle = '#674d3e'; g.fillRect(x,y,w,6);
            g.fillStyle = '#d99e68'; g.fillRect(x+1,y,w-2,2);
            g.fillStyle = '#a87950'; g.fillRect(x+3,y+3,w-6,2);
            for (let n=7; n<w; n+=11) g.fillRect(x+n,y+1,2,1);
        }
        if (level.land) QuackersDownsArt.terrain(g,level);
        this.land = layer;
    }

    drawEncounters(run, camera) {
        const g=this.ctx, {tomatoes,fern}=run.encounters;
        for (const lift of run.lifts) {
            const x=Math.round(lift.x), y=lift.y;
            g.fillStyle='#866d4e';
            for (const post of [x+3,x+lift.width-5]) {
                g.fillRect(post,y-31,1,31);
                g.fillStyle='#625747'; g.fillRect(post-2,y-35,5,4);
                g.fillStyle='#c59d60'; g.fillRect(post,y-34,1,1);
            }
            g.fillStyle='#6d5141'; g.fillRect(x,y,lift.width,5);
            g.fillStyle='#e5ba78'; g.fillRect(x,y,lift.width,2);
            for (let j=4;j<lift.width;j+=7) { g.fillStyle='#937250'; g.fillRect(x+j,y,1,4); }
        }
        for (const t of tomatoes) {
            if (t.x < camera-12 || t.x > camera+268 || (!t.rolling && t.squashed>0.45 && !t.regrows)) continue;
            const frame=t.rolling ? Math.floor(t.x/5)%2 : 2;
            if (run.level.bales) {
                if (t.rolling) g.drawImage(this['downs-cast'],48+frame*16,0,16,16,Math.round(t.x)-8,t.y-16,16,16);
                continue;
            }
            g.drawImage(this.cast,frame*16,0,16,16,Math.round(t.x)-8,t.y-16,16,16);
            if (t.regrows && !t.rolling && t.squashed>1.4) {
                g.fillStyle='#3e804c'; g.fillRect(Math.round(t.x),t.y-8,2,5);
            }
        }
        if (!fern) return;
        const a=run.level.arena, pivot=a.right+32, span=a.bridgeEnd-pivot;
        const angle=fern.state==='open' ? 0 : Math.PI/2*(1-(fern.state==='opening' ? Math.min(1,fern.time) : 0));
        // Stepped wooden deck keeps the lowering bridge on the same pixel grid as the banks.
        for (let k=0;k<span;k+=2) {
            const x=pivot+Math.round(Math.cos(angle)*k), y=a.ground-Math.round(Math.sin(angle)*k);
            g.fillStyle=k%10<2 ? '#835c46' : '#ba8a5b'; g.fillRect(x-1,y,4,5);
            g.fillStyle='#ead098'; g.fillRect(x-1,y,3,1);
        }
        const f=fern, snag=f.state==='snag';
        if (f.hp === 0) {
            // Tip toward the arena so the defeated keeper stays visible at either rail.
            const inward = f.x > (a.left+a.right)/2 ? 1 : -1;
            const fall = f.state === 'defeated' ? Math.min(1,f.time/0.32) : 1;
            g.save();
            g.translate(Math.round(f.x),f.y-Math.round(15*fall));
            g.scale(inward,1);
            g.rotate(-Math.PI/2*fall);
            g.drawImage(this.cast,64,20,32,32,-16,-32,32,32);
            g.restore();
            const head = Math.round(f.x-23*inward);
            g.fillStyle='#85633f'; g.fillRect(head-9,f.y-2,22,2);
            g.fillStyle='#478763'; g.fillRect(head-8,f.y-5,7,4);
            if (fall === 1) {
                for (let i=0;i<3;i++) {
                    const phase=run.time*4+i*2*Math.PI/3;
                    const x=head+Math.round(8*Math.cos(phase)), y=f.y-32+Math.round(3*Math.sin(phase));
                    g.fillStyle='#735a42'; g.fillRect(x-2,y,5,2);
                    g.fillStyle='#ffe48a'; g.fillRect(x-2,y,5,1); g.fillRect(x,y-2,1,5);
                }
            }
            return;
        }
        let pose=f.state==='charge' ? Math.floor(run.time*12)%2 : 0;
        if (snag || f.state==='bow') pose=2;
        const facing=(snag || f.state==='opening' || f.state==='open') ? -f.direction : f.direction;
        g.save(); g.translate(Math.round(f.x),f.y); g.scale(facing,1);
        g.drawImage(this.cast,pose*32,20,32,32,-16,-32,32,32);
        const horizontal=f.state==='signal' || f.state==='charge' || snag || f.state==='turn';
        if (f.state==='challenge') {
            // Fern raises her pennant for inspection, then tips it toward Mama.
            g.translate(10,-12); g.rotate(Math.min(1,(run.challenge?.time || 0)/0.75)*0.65); g.translate(-10,12);
        }
        g.fillStyle='#745939'; g.fillRect(9,horizontal ? -12 : -33,horizontal ? 19 : 2,horizontal ? 2 : 23);
        g.fillStyle=snag ? '#dfa24b' : '#478763';
        g.fillRect(horizontal ? 21 : 10,horizontal ? -10 : -32,8,8);
        g.fillStyle='#f4d57f'; g.fillRect(horizontal ? 23 : 12,horizontal ? -9 : -31,4,2);
        if (snag) { g.fillStyle='#ffe6a3'; g.fillRect(-2,-34,3,1); g.fillRect(-1,-35,1,3); }
        g.restore();
    }

    fernCue(run, camera) {
        const f=run.encounters.fern;
        if (!f || !f.hp) return;
        let text, color='#fff1ca';
        if (f.state==='waiting') {
            if (run.x < run.level.arena.left-24 || run.babies.size === run.level.babies.length) return;
            text='Rescue all 3';
        } else if (f.state==='snag') {
            text='STOMP!';
            color='#ffe078';
        } else if (f.state==='bow') {
            text='HIT! '+f.hp+'/'+QuackersEncounters.fernHealth;
            color='#aeefaa';
        } else if (f.blockedTime>0) text='BLOCKED';
        else if (f.state==='turn') text='TURN!';
        else return;
        const g=this.ctx, target=Math.round(f.x)-camera;
        g.save();
        g.font='bold 8px monospace';
        const halfWidth=Math.ceil(g.measureText(text).width/2);
        const x=Math.max(halfWidth+1,Math.min(254-halfWidth,target)), y=f.y-42;
        g.textAlign='center';
        g.fillStyle='#33453e'; g.fillText(text,x+1,y+1);
        g.fillStyle=color; g.fillText(text,x,y);
        g.restore();
    }

    world(run, showHud = true) {
        const g = this.ctx, level = run.level;
        if (run.court?.phase==='ending') { QuackersCourtArt.ending(this,run); return; }
        if (run.harbor?.phase==='departing') {
            QuackersHarborArt.farewell(this,run);
            return;
        }
        const fern = run.encounters.fern;
        const fighting = fern && !['waiting','opening','open'].includes(fern.state);
        const conducting=run.cavern?.boss && run.cavern.boss.phase!=='waiting';
        const performing=level.vesper && run.theater.phase!=='waiting';
        const hearing=level.rill && run.court.phase!=='waiting';
        const camera = conducting || performing || hearing ? level.width-256 : fighting ? level.arena.left-18 : Math.round(Math.max(0, Math.min(level.width-256, run.x-92)));
        g.drawImage(this.backdrop,0,0);
        g.save();
        g.translate(-camera,0);
        const visibleStart = Math.min(camera, this.land.width-1);
        const visibleWidth = Math.min(256,this.land.width-visibleStart);
        if (level.vesper) QuackersTheaterArt.wall(g,run,camera);
        if (run.cavern) QuackersCavernArt.water(g,run,camera);
        g.drawImage(this.land,visibleStart,0,visibleWidth,144,visibleStart,0,visibleWidth,144);
        if (run.court) QuackersCourtArt.moving(this,run,camera);
        if (run.theater) QuackersTheaterArt.moving(this,run,camera);
        if (run.pass) QuackersKiteArt.moving(this,run,camera);
        if (run.hill) QuackersWillowbankArt.moving(this,run,camera);
        if (run.harbor) QuackersHarborArt.moving(this,run,camera);
        if (run.cavern) QuackersCavernArt.waterworks(g,run,camera,this['cavern-cast']);
        if (level.checkpoint) this.flag(...level.checkpoint, !!run.checkpointPickups);
        level.pellets.forEach(([x,y],i) => {
            if (!run.pellets.has(i) && x >= camera-4 && x <= camera+260) {
                if (level.art==='fishmarket') {
                    g.fillStyle='#b7d4c8';g.fillRect(x-4,y-1,6,3);g.fillRect(x+2,y-2,2,5);
                    g.fillStyle='#455965';g.fillRect(x-3,y,1,1);
                } else this.sprite(64,24,6,6,x-3,y-3);
            }
        });
        if (run.downs) QuackersDownsArt.moving(g,run,camera,this['downs-cast']);
        (run.court?.babies || run.theater?.babies || run.pass?.babies || run.harbor?.babies || run.cavern?.babies || run.downs?.babies || level.babies).forEach(([x,y],i) => {
            if (run.babies.has(i) || (run.cavern && !run.cavern.canRescue(i))) return;
            if (run.court && !run.court.canRescue(i)) return;
            if (run.cavern && y>run.waterY+14) {
                g.save();
                g.globalAlpha=0.55;
                this.brood(level,i,x-6,y-6);
                g.restore();
                g.fillStyle='#d5eee0';
                const bubble=Math.floor(run.time*9+i*3)%10;
                g.fillRect(x+3,y-8-bubble,2,2);g.fillRect(x+5,y-13-bubble,1,1);
                return;
            }
            if (level.sockBaby===i) QuackersDownsArt.sock(g,x,y,run);
            else this.brood(level,i,x-6,y-6-Math.floor(run.time*3+i)%2);
        });
        this.drawEncounters(run,camera);
        g.save();
        g.translate(Math.round(run.x), Math.round(run.y));
        g.scale(run.facing,1);
        const pose = (run.swimming || run.grounded) ? (Math.abs(run.vx)>5 ? 1+Math.floor(run.time*9)%2 : 0) : 3;
        this.sprite(pose*24,0,24,22,-12,-22+(run.swimming?3:0));
        if (run.flapTime>0) {
            const drift=Math.round((0.2-run.flapTime)*36);
            g.fillStyle='#fff2c6'; g.fillRect(-14-drift,-9+drift,4,2); g.fillRect(-9-drift,-5+drift,3,1);
        }
        g.restore();
        if (run.swimming) {
            g.fillStyle='#c8ecdb'; g.fillRect(Math.round(run.x)-12,Math.round(run.y)-1,9,1);
            g.fillRect(Math.round(run.x)+5,Math.round(run.y)-1,8,1);
        }
        g.fillStyle = '#fff4b7';
        for (const {x,y,life} of run.sparks) {
            const t = Math.round((0.32-life)*22);
            for (const side of [-1,1]) {
                g.fillRect(x+side*t,y-t,3,1);
                g.fillRect(x+side*t+1,y-t-1,1,3);
            }
        }
        g.restore();
        if (showHud) {
            this.fernCue(run,camera);
            g.fillStyle='#294a49';
            g.fillRect(4,4,4+15*level.babies.length,17);
            level.babies.forEach((_,i) => {
                if (run.babies.has(i)) this.brood(level,i,7+i*15,6);
                else g.drawImage(this.ghost,7+i*15,6);
            });
        }
    }

    drawMap(levels, index, records, bridgeOpen) {
        const g = this.ctx;
        const downs=!!levels[index].land;
        g.drawImage(levels[index].scales ? this['court-map'] : levels[index].props ? this['theater-map'] : levels[index].kites ? this['pass-map'] : levels[index].paths ? this['hill-map'] : levels[index].boats ? this['harbor-map'] : levels[index].bells ? this['cavern-map'] : downs ? this['downs-map'] : this.map,0,0);
        g.drawImage(this.wordmark,5,5);
        for (let i=1;i<levels.length;i++) {
            const [x,y]=levels[i-1].map, [endX,endY]=levels[i].map;
            for (let t=0;t<1;t+=0.12) {
                g.fillStyle=records[levels[i-1].id] ? '#ffde95' : '#928e69';
                g.fillRect(Math.round(x+(endX-x)*t),Math.round(y+(endY-y)*t),3,2);
            }
        }
        for (let n=0;!downs && n<(bridgeOpen ? 17 : 4);n++) {
            const x=204+n*2,y=89-n*3;
            g.fillStyle='#6f624c'; g.fillRect(x-3,y,10,4);
            g.fillStyle='#d9ba7b'; g.fillRect(x-3,y,9,2);
        }
        const last=levels[levels.length-1];
        if (records[last.id] && last!==QuackersLevels[QuackersLevels.length-1]) {
            if (last.race) {
                g.fillStyle='#967652'; g.fillRect(240,29,16,7); g.fillRect(237,32,9,10);
                g.fillStyle='#e4bc7b'; g.fillRect(239,40,9,3); g.fillRect(246,29,2,7);
            }
            QuackersDownsArt.sign(g,239,36,'→');
        }
        levels.forEach((level,i) => {
            const [x,y] = level.map;
            g.fillStyle='#31534b'; g.fillRect(x-5,y-2,11,5);
            g.fillStyle=i===index?'#ffda7e':(i===0 || records[levels[i-1].id] ? '#e9cb8c' : '#7d8370');
            g.fillRect(x-3,y-2,7,3);
            if (i===index) this.sprite(0,0,24,22,x-12,y-24);
            if (records[level.id]) {
                const start=x-6-(level.babies.length-1)*6;
                level.babies.forEach((_,baby) => this.brood(level,baby,start+baby*12,y+3));
            }
        });
    }

    photo(level) {
        const g=this.ctx;
        const backdrop=level.rill ? this['court-dawn'] : this[level.art || 'pond'];
        g.drawImage(backdrop,0,0);
        // A paper-bordered, enlarged family portrait from the same sprite sheet.
        g.save();
        g.translate(-42,16);
        g.scale(0.84,0.84);
        g.fillStyle='#526f60'; g.fillRect(57,13,146,120);
        g.fillStyle='#fff2d0'; g.fillRect(54,10,146,120);
        g.drawImage(backdrop,35,43,136,95,59,15,136,95);
        g.fillStyle=level.paths ? '#829487' : level.bells ? '#718885' : '#9bbc6d'; g.fillRect(59,86,136,24);
        if (level.vesper) g.drawImage(this.vesper,123,34,32,32);
        if (level.tatter) {
            g.drawImage(this.tatter,123,39,27,27);
            QuackersKiteArt.carp(g,160,32,1,true);
        }
        if (level.wick) {
            g.drawImage(this.grandmother,122,35,28,28);
            g.drawImage(this.wick,150,35,28,28);
            QuackersWillowbankArt.lantern(g,184,37);
        }
        g.drawImage(this.sprites,0,0,24,22,72,43,48,44);
        level.babies.forEach((_,i) => {
            const cols = Math.min(3,level.babies.length);
            const x=121+(i%cols)*21, y=69+Math.floor(i/cols)*13-(i%2)*4;
            this.brood(level,i,x,y,20);
        });
        g.fillStyle='#3f5f51';g.font='bold 8px monospace';
        g.textAlign='center';g.fillText(level.name,127,123);g.textAlign='left';
        g.restore();
    }
}
