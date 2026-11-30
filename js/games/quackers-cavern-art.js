class QuackersCavernArt {
    static masonry(g,x,y,w,h,edge) {
        g.fillStyle='#354458'; g.fillRect(x,y,w,h);
        for (let row=0;row*9<h;row++) {
            for (let col=(row%2?-9:0);col<w;col+=18) {
                const a=Math.max(0,col), b=Math.min(w,col+17);
                if (b<=a) continue;
                g.fillStyle=(row+col)%3 ? '#53616a' : '#596773';
                g.fillRect(x+a,y+row*9,b-a,Math.min(8,h-row*9));
                g.fillStyle='#6d7779'; g.fillRect(x+a+1,y+row*9,Math.max(1,b-a-3),1);
            }
        }
        if (edge) {
            g.fillStyle='#b0ae97'; g.fillRect(x,y,w,2);
            g.fillStyle='#77877e'; g.fillRect(x,y+2,w,2);
        }
    }

    static terrain(g,level) {
        for (const [x,y,w] of level.banks) this.masonry(g,x,y,w,144-y,true);
        for (const [x,y,w] of level.logs) {
            this.masonry(g,x,y,w,7,true);
            for (const xx of [x+4,x+w-9]) {
                g.fillStyle='#766e6b'; g.fillRect(xx,y+7,4,9); g.fillRect(xx+1,y+16,2,3);
            }
        }
        for (const [a,b,bottom] of level.arches || []) {
            this.masonry(g,a,0,b-a,bottom,false);
            g.fillStyle='#8f8c81'; g.fillRect(a,bottom-3,b-a,3);
            g.fillStyle='#7ea7a0'; g.fillRect(a+3,bottom-6,4,4);
            g.fillStyle='#c9e0bf'; g.fillRect(b-4,bottom-3,2,3);
        }
        for (const [x,y] of level.bells) {
            const gauge=x+18;
            g.fillStyle='#3c4954'; g.fillRect(gauge,53,8,83);
            g.fillStyle='#b5ae8a'; g.fillRect(gauge,54,1,81); g.fillRect(gauge+7,54,1,81);
            for (let k=57;k<=132;k+=15) {
                g.fillStyle=(k===57 || k===132)?'#ffe5a8':'#91a6a0'; g.fillRect(gauge+2,k,4,1);
            }
            g.fillStyle='#846f58';g.fillRect(x-3,0,6,3);
        }
        if (level.bucket) {
            const [x,w]=level.floats[level.bucket.float],y=level.bucket.rim;
            this.masonry(g,x-6,y,5,144-y,true); this.masonry(g,x+w+1,y,5,144-y,true);
            g.fillStyle='#a28b69'; g.fillRect(x-5,26,w+10,3);
            g.fillStyle='#6e6b66'; g.fillRect(x-5,29,2,y-29);
        }
        if (level.conductor) {
            const host=level.conductor;
            for (const x of [host.leftPodium,host.rightPodium]) {
                g.fillStyle='#76634e'; g.fillRect(x-3,112,6,32);
                g.fillStyle='#dbb96e'; g.fillRect(x-6,111,12,3); g.fillRect(x-1,115,2,26);
            }
            const [x,y]=level.babies[2];
            g.fillStyle='#b3a37d'; g.fillRect(x+3,0,2,y+6); g.fillRect(x-5,y+5,12,3);
        }
    }

    static water(g,run,camera) {
        const surface=Math.round(run.waterY);
        g.fillStyle='rgba(59,145,154,.62)'; g.fillRect(camera,surface,256,144-surface);
        g.fillStyle='#83cac3'; g.fillRect(camera,surface,256,1);
        const drift=Math.floor(run.time*9)%26;
        for (let x=camera-camera%26-26+drift; x<camera+256;x+=26) {
            g.fillStyle='#c1e6cf'; g.fillRect(x,surface,8,1);
            g.fillStyle='#72aea8'; g.fillRect(x+13,surface+5,5,1);
        }
    }

    static waterworks(g,run,camera,atlas) {
        const c=run.cavern, l=run.level, surface=Math.round(c.water);
        if (l.prints && surface>109) for (const [a,b] of l.prints) {
            if (a>camera+256 || b<camera) continue;
            const ground=l.banks.find(([x,,w])=>a>=x && a<x+w);
            for (let x=a;x<b;x+=12) {
                const bank=l.banks.find(([left,,w])=>x>=left && x<left+w);
                const y=(bank?.[1] || ground?.[1] || 127)-2-(Math.floor(x/12)%2)*2;
                g.fillStyle='#b59068'; g.fillRect(x,y,3,2); g.fillRect(x,y-2,1,2); g.fillRect(x+2,y-1,1,2);
            }
        }
        if (l.tideGate && l.tideGate>camera-12 && l.tideGate<camera+268) {
            const x=l.tideGate,y=Math.round(c.gateBottom);
            g.fillStyle='#4c4d51';g.fillRect(x-5,0,10,y);
            g.fillStyle='#ba8e60';g.fillRect(x-4,0,2,y);g.fillRect(x+2,0,2,y);
            g.fillStyle='#917656';for (let j=y-10;j>1;j-=10) g.fillRect(x-2,j,4,2);
            g.fillStyle='#ffcf80';g.fillRect(x-6,y-3,12,3);
        }
        l.floats.forEach(([x,w],i)=>{
            if (x>camera+256 || x+w<camera) return;
            const y=Math.round(c.floatTops[i]);
            if (l.bucket?.float===i) {
                g.fillStyle='#c3b08a'; g.fillRect(x+3,29,1,Math.max(0,y-29)); g.fillRect(x+w-4,29,1,Math.max(0,y-29));
                g.fillStyle='#734e47'; g.fillRect(x,y,w,10); g.fillRect(x+2,y+10,w-4,3);
                g.fillStyle='#be9060'; g.fillRect(x+1,y+1,w-2,8);
                for(let u=4;u<w-2;u+=6){ g.fillStyle='#977052'; g.fillRect(x+u,y+2,1,8); }
                g.fillStyle='#c7c2a1'; g.fillRect(x,y,w,2); g.fillRect(x+1,y+8,w-2,2);
                if (!run.babies.has(l.bucket.baby) && !c.canRescue(l.bucket.baby)) {
                    g.fillStyle='#8a7156';g.fillRect(x-3,l.bucket.rim-3,w+6,4);
                    g.fillStyle='#dfbd85';g.fillRect(x-3,l.bucket.rim-3,w+6,1);
                    g.fillStyle='#778183'; for(let k=0;k<w;k+=8)g.fillRect(x+k,l.bucket.rim,2,144-l.bucket.rim);
                }
                return;
            }
            g.fillStyle='#785643'; g.fillRect(x,y,w,10); g.fillRect(x+2,y+10,w-4,2);
            g.fillStyle='#d3a56f'; g.fillRect(x+1,y,w-2,8);
            g.fillStyle='#f0c894'; g.fillRect(x+2,y,w-4,2);
            for (let n=5;n<w-2;n+=7){g.fillStyle='#ac7f57';g.fillRect(x+n,y+3+n%3,3,1);}
            if (l.corkBaby?.float===i) {
                g.fillStyle='#817b72';g.fillRect(x+6,y+2,w-12,5);
                if (!run.babies.has(l.corkBaby.baby) && !c.canRescue(l.corkBaby.baby)) {
                    g.fillStyle='#e59a60';g.fillRect(x+19,y-1,4,2);
                }
            }
        });
        l.bells.forEach(([x],i)=>{
            if (x<camera-28 || x>camera+268) return;
            const y=Math.round(c.bellY(i));
            g.fillStyle='#917b63';g.fillRect(x-1,0,2,y-7);
            const active=c.boss?.phase==='conducting' && i===c.answeringBell;
            const age=run.time-c.ringTime, swung=c.lastBell===i && age<.55;
            const dx=swung ? Math.round(4*Math.sin(age*21)*(1-age/.55)) : 0;
            g.fillStyle='#856044'; g.fillRect(x-6+dx,y-7,12,9); g.fillRect(x-9+dx,y+1,18,4);
            g.fillStyle=active && Math.floor(run.time*5)%2 ? '#fff4b1' : '#e6b96e';
            g.fillRect(x-5+dx,y-7,10,3);g.fillRect(x-7+dx,y-1,14,3);g.fillRect(x-9+dx,y+2,18,2);
            g.fillStyle='#ffe2a0'; g.fillRect(x-4+dx,y-5,2,5);g.fillRect(x-1+dx,y+5,3,3);
            g.fillStyle='#f1c97f';g.fillRect(x+16,surface-2,11,4);
            g.fillStyle='#694b48';g.fillRect(x+19,surface-1,5,1);
            if (active || swung) {
                g.fillStyle='#fff0b6';g.fillRect(x-13,y-6,2,4);g.fillRect(x+12,y-6,2,4);
            }
        });
        if (c.boss) this.conductor(g,run,atlas);
    }

    static conductor(g,r,atlas) {
        const c=r.cavern,b=c.boss,x=c.podiumX,y=Math.round(c.podiumY);
        g.fillStyle='#775147';g.fillRect(x-18,y,36,6);g.fillRect(x-15,y+6,30,3);
        g.fillStyle='#ddb878';g.fillRect(x-18,y,36,2);
        const t=r.challenge?.time ?? b.time;
        const tapping=b.phase==='challenge' && (t<.3 || (t>1.5 && t<1.85));
        const down=tapping || b.phase==='perched' || b.phase==='bow' || b.phase==='won';
        const bow=b.phase==='bow' || b.phase==='won';
        g.drawImage(atlas,down?80:48,0,32,32,x-16,y-(bow?21:30),32,bow?22:32);
        if (b.phase==='challenge') {
            for (let i=0;i<3;i++) {
                const dx=r.level.conductor.start+13+i*14;
                const peep=i<2 && t>(i?2.05:.65) && t<(i?2.7:1.3);
                g.drawImage(atlas,i*16,48,16,16,dx,Math.round(c.water)-15-(peep?3:0),16,16);
                if(peep){g.fillStyle='#ffdf94';g.fillRect(dx+6,c.water-23,2,4);g.fillRect(dx+8,c.water-24,3,1);}
            }
        }
        if (b.wave>=0) {
            const wx=Math.round(b.wave);
            g.fillStyle='#dd975c';g.fillRect(wx-5,c.water-5,10,6);
            g.fillStyle='#ffe099';g.fillRect(wx-3,c.water-8,6,4);
        }
        let cue='';
        if (b.phase==='perched') cue='STOMP!';
        else if(b.phase==='warning') cue=b.hp===2?'WAVE  ←':'→  WAVE';
        else if(b.phase==='hit') cue='ONE HIT!';
        if (b.phase==='warning') {
            const edge=b.hp===2?r.level.width-11:r.level.conductor.start+4;
            const crest=Math.round(c.water)-4-Math.round(b.time*3);
            g.fillStyle='#dd975c';g.fillRect(edge-4,crest,9,Math.round(c.water)-crest+1);
            g.fillStyle='#ffe099';g.fillRect(edge-3,crest-1,6,2);
        }
        if (cue) {
            g.font='bold 8px monospace';g.textAlign='center';g.fillStyle='#343444';g.fillRect(x-23,y-40,46,10);
            g.fillStyle='#ffe199';g.fillText(cue,x,y-32);g.textAlign='left';
        }
    }
}
