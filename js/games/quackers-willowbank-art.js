class QuackersWillowbankArt {
    static lantern(g,x,y,lit=true) {
        g.fillStyle='#524754';g.fillRect(x-2,y-5,5,2);
        g.fillStyle=lit?'#e69a65':'#826863';g.fillRect(x-4,y-3,9,7);
        g.fillStyle=lit?'#ffe9a3':'#b2987b';g.fillRect(x-2,y-3,5,7);
        g.fillStyle='#74515a';g.fillRect(x-2,y+4,5,1);
        g.fillStyle='#d5a274';g.fillRect(x,y+5,1,3);
    }
    static roof(g,x,y,w) {
        g.fillStyle='#384752';g.beginPath();g.moveTo(x,y-5);g.lineTo(x+5,y-2);
        g.lineTo(x+w/2,y-14);g.lineTo(x+w-6,y-2);g.lineTo(x+w,y-5);
        g.lineTo(x+w-4,y+3);g.lineTo(x+4,y+3);g.fill();
        g.fillStyle='#bca485';g.fillRect(x+4,y+2,w-8,1);
    }
    static terrain(g,l) {
        if (l.wick) {
            // Wick follows the longer paved ramp behind the old staircase.
            for (let i=0;i<38;i++) {
                const x=l.wick.start+18+12*i,y=105-Math.round(i*1.53);
                g.fillStyle='#797a76';g.fillRect(x,y,12,3);
                g.fillStyle='#a69e8a';g.fillRect(x,y,12,1);
                if (i%4===0) {g.fillStyle='#8b8076';g.fillRect(x,y-7,2,7);}
            }
        }
        if (l.hillRow===2) {
            const x=722,y=51;
            g.fillStyle='#c2b6a0';g.fillRect(x-42,y-31,84,80);
            g.save();g.globalCompositeOperation='destination-out';
            g.beginPath();g.arc(x,y,24,0,Math.PI*2);g.fill();g.restore();
            g.strokeStyle='#72807b';g.lineWidth=3;g.beginPath();g.arc(x,y,25,0,Math.PI*2);g.stroke();
            g.fillStyle='#475963';g.fillRect(x-45,y-34,90,4);
        }
        for (const [x,y,w] of l.banks) {
            g.fillStyle='#576762';g.fillRect(x,y,w,144-y);
            g.fillStyle='#a4a789';g.fillRect(x,y,w,3);
            for (let row=0;y+4+row*7<144;row++) {
                for (let j=0;j<w;j+=13) {
                    const dx=j+(row%2)*4;
                    g.fillStyle=(j+row)%3?'#788179':'#8b9080';
                    if (dx<w) g.fillRect(x+dx,y+4+row*7,Math.min(11,w-dx),5);
                }
            }
            if (l.hillRow===1) {
                const a=x+w-32;
                g.strokeStyle='#9da799';g.lineWidth=3;g.beginPath();
                g.ellipse(a,y-1,23,15,0,Math.PI,Math.PI*2);g.stroke();
                g.fillStyle='#788a83';g.fillRect(a-6,y-19,12,19);
                g.fillStyle='#c1ba9d';g.fillRect(a-7,y-19,14,2);
                g.fillStyle='#546866';g.fillRect(a-1,y-12,2,6);
            }
        }
        for (const [x,y,w] of l.logs) {
            g.fillStyle='#687973';g.fillRect(x+4,y+4,4,27);g.fillRect(x+w-8,y+4,4,27);
            g.fillStyle='#526763';g.fillRect(x,y,w,6);
            g.fillStyle='#c6b99b';g.fillRect(x,y,w,2);
        }
        if (l.hillRow===0) {
            g.fillStyle='#805b4e';g.fillRect(15,106,114,8);
            for (const x of [20,115]) g.fillRect(x,109,4,25);
            g.fillStyle='#c6a377';g.fillRect(56,90,3,13);
            g.beginPath();g.moveTo(63,92);g.lineTo(85,85);g.lineTo(105,92);g.fill();
            g.fillRect(75,92,19,13);
        }
        if (l.wick) {
            const x=l.wick.finish;
            for (const post of [x-30,x+28]) {
                g.fillStyle='#815b5c';g.fillRect(post,19,4,31);
                g.fillStyle='#c4a184';g.fillRect(post+1,20,1,29);
            }
            this.roof(g,x-39,18,78);
        }
    }
    static portrait(g,img,x,y,w=20) {
        g.drawImage(img,Math.round(x-w/2),Math.round(y-w),w,w);
    }
    static moving(scene,r,camera) {
        const g=scene.ctx,h=r.hill,l=r.level;
        for (const [index,p] of h.paths.entries()) {
            if (p.x+p.count*29<camera || p.x>camera+256) continue;
            const royal=l.wick && index>=2;
            if (royal && h.phase==='waiting') continue;
            for (let i=0;i<p.count;i++) {
                const stone=p.stones[i],[x,y,w]=stone;
                const lit=i<=p.reach || h.riding===stone;
                if (lit) {
                    g.fillStyle='#586b71';g.fillRect(x,y,w,5);
                    g.fillStyle='#e4bd80';g.fillRect(x,y,w,2);
                    g.fillStyle='#91a79c';g.fillRect(x+3,y+3,w-7,1);
                } else {
                    g.fillStyle='#9aa9a7';
                    for (let j=0;j<w;j+=6) g.fillRect(x+j,y,3,1);
                }
            }
            const pos=Math.max(0,p.reach);
            const bx=Math.round(p.x+pos*29+10),by=Math.round(p.y-pos*p.rise);
            if (!royal || index===2 && h.clock<4 || index===3 && h.clock>=4) {
                g.save();g.globalAlpha=0.83;
                this.portrait(g,royal?scene.grandmother:index%2?scene.grandfather:scene.grandmother,bx,by);
                g.restore();this.lantern(g,bx+9,by-7);
            }
            if (royal) {
                const [x,y]=p.stones[p.count-1];
                g.fillStyle='#514c53';g.fillRect(x+16,y-23,2,23);g.fillRect(x+7,y-23,11,2);
                this.lantern(g,x+8,y-16,h.lamps>index-2 || h.lamps===index-2 && Math.floor(r.time*3)%2===0);
            }
        }
        if (l.hillRow===0 && camera<135) {
            this.portrait(g,scene.grandfather,34,105);
            this.portrait(g,scene.grandmother,50,105);
            for (let i=0;i<4;i++) this.lantern(g,120+i*21,84-i*10,r.time>(3-i)*0.55);
        }
        if (l.hillRow===1) for (const [i,[x,y]] of l.babies.entries()) {
            if (r.babies.has(i)) continue;
            g.fillStyle='#b68858';g.fillRect(x-11,y+4,5,2);g.fillRect(x+6,y+5,5,2);
        }
        if (l.wick) {
            const travel=h.phase==='procession'||h.phase==='won' ? Math.min(1,h.clock/22) : 0;
            const x=l.wick.start+18+travel*(l.wick.finish-l.wick.start-18),y=105-55*travel;
            this.portrait(g,scene.wick,x,y,27);
            if (r.challenge) {
                const width=Math.min(29,3+Math.round(r.challenge.time*16));
                g.fillStyle='#e9d3a3';g.fillRect(Math.round(x)-width,y-11,width,7);
                this.portrait(g,scene.grandmother,l.wick.start+63,83);
            }
            this.lantern(g,l.wick.finish,31,h.phase==='won' || h.lamps===2);
        }
    }
}
