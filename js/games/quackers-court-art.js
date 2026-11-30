class QuackersCourtArt {
    static terrain(g,l) {
        for (const [x,y,w] of l.banks) {
            g.fillStyle='#435458';g.fillRect(x,y,w,144-y);
            for (let row=0;y+4+row*7<144;row++) {
                for (let dx=(row%2)*6;dx<w;dx+=15) {
                    g.fillStyle=(row+dx)%3?'#63706b':'#728079';g.fillRect(x+dx,y+4+row*7,Math.min(w-dx,13),5);
                }
            }
            g.fillStyle='#b7ad93';g.fillRect(x,y,w,2);
        }
        for (const [x,y,w] of l.logs) {
            g.fillStyle='#64574f';g.fillRect(x,y,w,5);g.fillStyle='#c5ab80';g.fillRect(x,y,w,2);
            for(let j=5;j<w;j+=22) {g.fillStyle='#777267';g.fillRect(x+j,y+5,3,17);}
        }
        for (const [a,b] of l.scales) {
            g.fillStyle='#70695d';g.fillRect(a-8,14,b-a+16,5);
            g.fillStyle='#c5ad80';g.fillRect(a-8,14,b-a+16,1);
        }
        if (l.courtRow===0) {
            g.fillStyle='#706d5d';g.fillRect(277,61,3,73);
            for(let k=0;k<8;k++){
                g.fillStyle=k===3?'#d8b27e':'#97a198';g.fillRect(274,62+k*9,k===3?9:5,2);
            }
            for (let i=0;i<6;i++) {
                g.fillStyle='#7e8174';g.fillRect(26+i*12,80+i*4,13,4);
                g.fillStyle='#c3b49a';g.fillRect(26+i*12,80+i*4,13,1);
            }
            for (let i=0;i<5;i++) {
                const x=792+i*12,y=73;
                g.fillStyle='#41565b';g.fillRect(x,y-2-(i%2),4,2);g.fillRect(x+3,y-4,2,1);
            }
        }
        if (l.rill) {
            g.fillStyle='#60514b';g.fillRect(852,88,60,8);g.fillRect(858,96,5,29);g.fillRect(901,96,4,29);
            g.fillStyle='#bf9d74';g.fillRect(851,87,62,2);
        }
    }
    static lantern(g,x,y) {
        g.fillStyle='#524b4b';g.fillRect(x-4,y-6,9,2);
        g.fillStyle='#c79b68';g.fillRect(x-4,y-4,9,8);
        g.fillStyle='#ffe0a1';g.fillRect(x-2,y-4,5,7);
        g.fillStyle='#645554';g.fillRect(x-4,y+4,9,2);
    }
    static weight(g,x,y) {
        g.fillStyle='#614f45';g.fillRect(x-3,y-6,6,5);
        g.fillStyle='#bd985e';g.fillRect(x-5,y-2,11,6);
        g.fillStyle='#e5c98c';g.fillRect(x-3,y-2,7,1);g.fillRect(x-1,y-5,2,2);
    }
    static drawer(g,x,y,w) {
        g.fillStyle='#4b4140';g.fillRect(x,y,w,9);
        g.fillStyle='#ae926d';g.fillRect(x,y,w,2);
        if(w>14){g.fillStyle='#ceae79';g.fillRect(x+w-11,y+4,6,2);}
    }
    static balance(g,s) {
        const [a,b]=s.trays;
        g.fillStyle='#d2b887';g.fillRect(a.x,18,b.x-a.x,1);
        for (const t of s.trays) {
            const x=t.x,y=Math.round(t.y);
            g.fillStyle='#a39c86';g.fillRect(x,19,1,y-31);
            for (let j=20;j<y-12;j+=5){g.fillStyle='#d5bf96';g.fillRect(x-1,j,2,2);}
            g.strokeStyle='#afa68e';g.beginPath();g.moveTo(x-17,y);g.lineTo(x,y-14);g.lineTo(x+17,y);g.stroke();
            g.fillStyle='#655547';g.fillRect(x-19,y,38,4);
            g.fillStyle='#ddbd83';g.fillRect(x-19,y,38,2);
            g.fillStyle='#8c775b';g.fillRect(x-13,y+4,26,2);
            g.fillStyle='#655c54';g.fillRect(x-4,15,9,8);
            g.fillStyle='#c9a974';g.fillRect(x-2,17,5,4);
            g.fillStyle='#65564e';g.fillRect(x,18,1,2);
        }
    }
    static moving(scene,r,camera) {
        const g=scene.ctx,c=r.court,l=r.level;
        for (const s of c.scales) {
            if (s.trays[1].x<camera-20 || s.trays[0].x>camera+276) continue;
            this.balance(g,s);
        }
        if (l.courtRow===0) {
            const t=c.scales[0].trays[1],y=Math.round(t.y);
            g.fillStyle='#a8825e';g.fillRect(t.x-10,y-6,21,6);
            g.fillStyle='#d5b481';g.fillRect(t.x-10,y-6,21,1);
            for (let dx=-7;dx<9;dx+=4) g.fillRect(t.x+dx,y-4,1,4);
            if (!c.canRescue(0) && !r.babies.has(0)) {
                g.fillStyle='#72573f';g.fillRect(t.x-11,y-9,23,3);
                g.fillStyle='#f4d38c';g.fillRect(t.x-1,y-8,3,4);
            }
            if (r.time<6) {
                const x=61+Math.min(32,r.time*11),y=86+Math.min(13,r.time*5);
                g.save();g.globalAlpha=Math.max(0,1-Math.max(0,r.time-3)/3);
                g.drawImage(scene['vesper-shadow'],Math.round(x),Math.round(y)-22,20,22);g.restore();
            }
        }
        if (l.drawer) {
            const d=l.drawer;
            this.drawer(g,d.x,d.y,Math.round(c.drawerWidth));
            for (let i=0;i<3;i++) {
                const x=260+i*115,y=36+i%2*21,breath=2+Math.round(Math.sin(r.time*1.5+i)*1.5);
                g.fillStyle='#31383e';g.fillRect(x,y,26,breath);this.drawer(g,x,y+breath,26);
            }
            const kx=560,ky=30;
            g.fillStyle='#343d44';g.beginPath();g.moveTo(kx,ky);g.lineTo(kx+9,ky-6-Math.sin(r.time*2)*3);
            g.lineTo(kx+20,ky-1);g.lineTo(kx+9,ky+9);g.fill();
        }
        if (l.lamp) {
            const t=c.scales[l.lamp.scale].trays[1],x=t.x,y=Math.round(t.y)-12;
            g.fillStyle='rgba(249,213,146,0.19)';g.beginPath();g.moveTo(x,y);g.lineTo(x+103,y-13);g.lineTo(x+103,y+14);g.fill();
            this.lantern(g,x,y);
            if (!c.canRescue(l.lamp.baby) && !r.babies.has(l.lamp.baby)) g.drawImage(scene.ghost,731,43);
            g.drawImage(scene['vesper-shadow'],Math.round(c.shadowX??854)-10,c.shadowX===null?60:Math.round(r.y)-21,20,21);
        }
        const w=c.weight;
        if (w) this.weight(g,Math.round(w.carried?r.x+9:w.tray?.x??w.x),Math.round(w.carried?r.y-13:w.tray?w.tray.y-4:w.y));
        if (l.rill) this.hearing(scene,r,camera);
    }
    static hearing(scene,r,camera) {
        const g=scene.ctx,c=r.court,s=c.scales[1],l=r.level;
        if (c.phase==='waiting') l.babies.forEach(([x,y],i)=>{
            if(r.babies.has(i))g.drawImage(scene['court-baby'],x+8,y-8);
        });
        if (camera<l.rill.start-250) return;
        g.drawImage(scene.rill,873,60,27,28);
        const intro=r.challenge?.time||0;
        g.fillStyle='#393b41';if(c.phase!=='summons' || intro>1.6)g.fillRect(865,86,9,2);
        this.weight(g,866,Math.round(c.phase==='summons'?76+Math.min(7,intro*10):83));
        const source=870,y=53,shutter=s.trays[c.round===2?0:1];
        if (c.phase==='dark') {
            g.fillStyle='rgba(26,32,43,0.68)';g.fillRect(camera,0,256,125);
        } else if (c.phase==='weighing' || c.phase==='restored') {
            const target=c.phase==='restored'?shutter.x:681;
            g.fillStyle='rgba(248,216,148,0.23)';g.beginPath();g.moveTo(source,y);g.lineTo(target,41);g.lineTo(target,67);g.fill();
            g.fillStyle='#635950';g.fillRect(shutter.x-8,Math.round(shutter.y)-17,16,17);
            g.fillStyle='#c4ae87';g.fillRect(shutter.x-8,Math.round(shutter.y)-17,16,2);
            const progress=c.phase==='weighing'?Math.min(1,c.clock/c.limit):0;
            const projected=Math.min(848,r.x+38);
            const sx=Math.round(projected+(685-projected)*progress);
            g.drawImage(scene['court-mama'],sx-9,46,20,16);
            g.fillStyle='#343640';g.fillRect(676,44,21,20);
            this.drawer(g,675,60,c.phase==='restored'?24:14);
        }
        if (c.phase==='weighing') {
            const tray=c.targetTray,tx=tray.x,ty=Math.round(tray.y);
            g.fillStyle='#ffde88';g.fillRect(tx-16,ty-1,32,2);
            const tip=ty-24+Math.round(Math.sin(r.time*3)*2);
            g.fillRect(tx-4,tip-3,9,2);g.fillRect(tx-2,tip-1,5,2);g.fillRect(tx,tip+1,1,1);
        }
        this.lantern(g,source,y);
        for(let i=0;i<3;i++){
            const returned=i<c.round || (i===c.round&&c.phase==='restored');
            const x=returned?r.x-13-i*9:694+29*i;
            const y=returned?r.y-7:38;
            g.drawImage(scene['court-baby'],Math.round(x),Math.round(y),10,9);
            if(c.phase!=='waiting')scene.brood(l,i,Math.round(r.x-18-i*10),Math.round(r.y)-11+(i%2),9);
        }
    }
    static ending(scene,r) {
        const g=scene.ctx,t=r.court.clock;
        if(t<6) {
            g.drawImage(scene['last-weighing'],0,0);
            g.fillStyle='#736f63';for(let i=0;i<7;i++)g.fillRect(161+i*13,107-i*5,14,4);
            g.drawImage(scene.rill,42,66,32,32);g.drawImage(scene.vesper,181,72,26,27);
            const tilt=Math.min(1,t/1.5);
            g.strokeStyle='#c6a779';g.beginPath();g.moveTo(43,103-tilt*5);g.lineTo(89,103+tilt*5);g.stroke();
            g.save();g.globalAlpha=Math.max(0,1-t/2.8);
            g.fillStyle='#eacf96';g.beginPath();g.moveTo(66,82);g.lineTo(159,79);g.lineTo(173,113);g.fill();g.restore();
            const cross=Math.min(1,Math.max(0,(t-2.7)/2.3));
            g.drawImage(scene['vesper-shadow'],Math.round(111+cross*69),Math.round(85-cross*12),26,27);
            return;
        }
        g.drawImage(scene['court-dawn'],0,0);
        const x=43+Math.min(1,(t-6)/4)*135;
        for (let i=0;i<4;i++) {
            const img=i?scene['court-baby']:scene['court-mama'],px=Math.round(x-i*11),py=88-img.height-Math.round(Math.abs(Math.sin(t*7+i))*2);
            g.save();g.translate(px-3,89);g.transform(1,0,-0.45,-0.28,0,0);g.globalAlpha=0.48;g.drawImage(img,0,-img.height);g.restore();
            g.drawImage(img,px,py);
        }
    }
}
