class QuackersKiteArt {
    static terrain(g,l) {
        for (const [x,y,w] of l.banks) {
            g.fillStyle='#53646a';g.fillRect(x,y,w,144-y);
            for (let i=0;i<w;i+=9) {
                const depth=Math.min(144-y,6+(i*11)%26);
                g.fillStyle=i%2?'#78837b':'#879082';g.fillRect(x+i,y,Math.min(w-i,8),depth);
                g.fillStyle='#667773';g.fillRect(x+i,y+depth,Math.min(w-i,4),6);
            }
            g.fillStyle='#b9b196';g.fillRect(x,y,w,3);
            g.fillStyle='#909e81';g.fillRect(x+2,y+3,w-4,2);
        }
        for (const [x,y,w] of l.logs) {
            if (y===130) {
                g.fillStyle='#d3bb90';g.fillRect(x,y,w,1);
                g.strokeStyle='#9d8979';g.beginPath();
                for (let i=0;i<w;i+=8) {
                    g.moveTo(x+i,y+1);g.lineTo(x+i+4,y+7);g.lineTo(x+Math.min(i+8,w),y+1);
                }
                g.stroke();
            } else {
                g.fillStyle='#836951';g.fillRect(x+4,y+3,4,25);g.fillRect(x+w-8,y+3,4,25);
                g.fillStyle='#755d4e';g.fillRect(x,y,w,6);
                g.fillStyle='#e1c18a';g.fillRect(x,y,w,2);
                for (let j=7;j<w-2;j+=12) {g.fillStyle='#a38964';g.fillRect(x+j,y,2,6);}
            }
        }
        for (const [x,y] of l.kites) {
            g.fillStyle='#755f52';g.fillRect(x-21,y-7,4,24);
            g.fillStyle='#c49569';g.fillRect(x-27,y-6,15,7);
            g.fillStyle='#5a5553';g.fillRect(x-27,y-8,2,11);g.fillRect(x-13,y-8,2,11);
        }
    }
    static frame(g,k,index,row,time) {
        const x=Math.round(k.x),y=Math.round(k.y),anchor=k.lowX-19;
        g.strokeStyle='#735e62';g.beginPath();g.moveTo(anchor,k.lowY-3);
        g.quadraticCurveTo((anchor+x)/2,(k.lowY+y)/2+18*(1-k.lift),x,y);g.stroke();
        const drift=Math.round(4*Math.sin(time*3+index));
        g.strokeStyle='#b57866';g.beginPath();g.moveTo(x,y+10);g.quadraticCurveTo(x-5,y+22,x-13+drift,y+24);g.stroke();
        g.fillStyle='#e1af74';g.fillRect(x-13+drift,y+22,5,3);
        const swallow=row===1, paper=['#b86867','#526f91','#648c88','#a55c68'][row];
        g.fillStyle=paper;g.beginPath();g.moveTo(x-22,y);g.lineTo(x-5,y-12);g.lineTo(x,y-17);
        g.lineTo(x+6,y-12);g.lineTo(x+22,y);
        if (swallow) {g.lineTo(x+9,y+15);g.lineTo(x,y+7);g.lineTo(x-10,y+16);}
        else g.lineTo(x,y+14);
        g.closePath();g.fill();
        g.fillStyle='#f6d49a';g.fillRect(x-1,y-14,2,27);
        for (const side of [-1,1]) {
            g.fillStyle='#e5b887';g.fillRect(x+side*9-2,y-5,5,2);
            g.fillStyle='#fbd785';g.fillRect(x+side*6-2,y+3,5,5);
            g.fillStyle='#ab735e';g.fillRect(x+side*6,y+4,1,2);
        }
        g.fillStyle='#4f5147';g.fillRect(x-20,y+1,41,3);
        g.fillStyle='#ffdb90';g.fillRect(x-20,y,41,2);
    }
    static carp(g,x,y,time,free) {
        g.save();g.translate(Math.round(x),Math.round(y));
        // The tail and fins emerge from the bank of mist as the ribbons come loose.
        const flick=Math.round(Math.sin(time*4)*3);
        g.fillStyle=free?'#da9c83':'#a79fa5';g.beginPath();g.moveTo(-19,1);
        g.lineTo(-34,-10+flick);g.lineTo(-31,1+flick);g.lineTo(-35,10+flick);g.closePath();g.fill();
        g.fillStyle=free?'#edc0a0':'#b7b3b5';g.beginPath();g.ellipse(0,0,25,10,0,0,Math.PI*2);g.fill();
        g.fillStyle=free?'#c98776':'#a5a2ac';g.beginPath();g.moveTo(-10,-7);g.lineTo(-5,-15);g.lineTo(6,-9);g.fill();
        for (let j=0;j<5;j++) g.fillRect(-15+j*5,(j%2)*3,3,1);
        g.fillStyle='#534e60';g.fillRect(15,-4,4,time%2.8<0.35?1:4);
        g.fillStyle='#f9deb8';g.fillRect(16,-4,1,1);g.fillRect(21,2,9,1);g.fillRect(29,0,2,2);
        g.restore();
    }
    static moving(scene,r,camera) {
        const g=scene.ctx,l=r.level,flight=r.pass;
        if (l.tatter && camera>l.tatter.start-254) {
            const cx=flight.phase==='free' ? Math.min(l.width-53,r.x+24)+flight.releaseTime*19 :
                Math.min(l.width-47,Math.max(l.tatter.start+94,r.x+53));
            const cy=32+Math.sin(r.time*2)*2-flight.releaseTime*9;
            if (flight.phase!=='free') {
                const reelX=l.tatter.start+12;
                g.strokeStyle='#a07874';g.beginPath();g.moveTo(reelX,86);
                g.quadraticCurveTo((reelX+cx)/2,94,cx-14,cy+3);g.stroke();
                g.fillStyle='#805e50';g.fillRect(reelX-5,85,10,7);
                g.fillStyle='#e4bd84';g.fillRect(reelX-3,86,6,4);
            }
            this.carp(g,cx,cy,r.time+(r.challenge?.time||0),flight.phase==='free');
            if (flight.phase!=='free') {
                const left=Math.round(cx)-36,top=Math.round(cy);
                // First only an eye peers out. The first loose ribbon uncovers the tail.
                const offset=flight.knots ? 14 : 0;
                g.fillStyle='#c3bbbc';g.fillRect(left+offset,top-9,47-offset,15);
                g.fillRect(left+7+offset,top-13,28-offset,6);
                g.fillStyle='#d5c9c2';g.fillRect(left+2+offset,top-7,28-offset,3);
                g.fillRect(left+12,top+4,42,4);
            }
            g.drawImage(scene.tatter,l.tatter.start-5,65,27,27);
        }
        flight.kites.forEach((k,i)=>{
            if (k.highX+28<camera || k.lowX-28>camera+256) return;
            const active=flight.phase==='untying' && flight.knots===i;
            this.frame(g,k,i,l.kiteRow,r.time);
            if (active) {
                const kx=Math.round(k.x),ky=Math.round(k.y);
                g.fillStyle='#fff0b5';g.fillRect(kx-6,ky-3,13,2);
                g.fillStyle='#ae394b';g.fillRect(kx-5,ky+3,4,5);g.fillRect(kx+1,ky+3,4,5);
                const {x,y,loose}=k.bow;
                if (!loose) {
                    g.fillStyle='#b45a60';g.fillRect(x-3,0,7,4);
                    return;
                }
                g.strokeStyle='#f2d68f';g.beginPath();g.moveTo(x,0);g.lineTo(x,y);g.stroke();
                g.fillStyle='#fff0b5';g.fillRect(x-9,y-5,19,10);
                g.fillStyle='#af374d';g.fillRect(x-8,y-4,6,7);g.fillRect(x+3,y-4,6,7);
                g.fillRect(x-2,y-2,5,4);g.fillRect(x-4,y+2,2,5);g.fillRect(x+3,y+2,2,4);
            }
        });
        if (l.kiteRow===0 && camera<87) {
            g.drawImage(scene.grandmother,48,78,25,25);
            g.fillStyle='#bd796a';g.beginPath();g.moveTo(67,97);g.lineTo(76,89);g.lineTo(88,98);
            g.lineTo(79,96);g.lineTo(77,103);g.closePath();g.fill();
            g.fillStyle='#f2d8a1';g.fillRect(67,96,19,1);
        }
    }
}
