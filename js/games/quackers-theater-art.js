class QuackersTheaterArt {
    static terrain(g,l) {
        for (const [x,y,w] of l.banks) {
            g.fillStyle='#513b48';g.fillRect(x,y,w,144-y);
            g.fillStyle='#8b5553';g.fillRect(x,y+4,w,8);
            for (let j=2;j<w-8;j+=16) {
                g.fillStyle='#ac7860';g.fillRect(x+j,y+6,9,1);
                g.fillStyle='#694455';g.fillRect(x+j,y+16,7,19);
            }
            g.fillStyle='#e1b787';g.fillRect(x,y,w,2);
        }
        for (const [x,y,w] of l.logs) {
            g.fillStyle='#60484d';g.fillRect(x,y,w,6);
            g.fillStyle=y===134?'#9a8178':'#d8b58b';g.fillRect(x,y,w,2);
            if (y===134) continue;
            for (const post of [x+4,x+w-5]) {
                g.fillStyle='#93735e';g.fillRect(post,y+4,3,27);
                g.fillStyle='#a68c72';g.fillRect(post,y-37,1,37);
            }
        }
    }
    static eyes(g,x,y,dx=0,dy=0,open=true,bright=false) {
        x=Math.round(x);y=Math.round(y);
        for (const offset of [-4,3]) {
            const a=x+offset;
            g.fillStyle=open?(bright?'#ffeabd':'#ece0ce'):'#7e343c';
            g.fillRect(a-2,y,5,1);
            if (!open) continue;
            g.fillRect(a-1,y-1,3,3);
            g.fillStyle='#332d40';g.fillRect(a+Math.sign(dx),y-1+(dy>3?1:0),1,2);
        }
    }
    static prop(g,p,time,mirror=false) {
        const a=p.amount,head=p.steps.at(-1),first=p.steps[0];
        g.save();
        if (mirror) {g.translate(8,8);g.globalAlpha=0.4;}
        const ink='#433443',cloth=mirror?ink:['#ac5f54','#6b7882','#659490','#914e69'][['horse','fan','serpent','robe'].indexOf(p.kind)];
        const gold=mirror?ink:'#edc684',dark=mirror?ink:'#654856';
        const x=Math.round(first.x),y=Math.round(first.y);
        if (p.kind==='horse') {
            // The flat cutout stands up as the ghost takes the reins.
            g.translate(0,y);g.scale(1,0.5+0.5*a);g.translate(0,-y);
            g.fillStyle=cloth;
            g.fillRect(x-16,y,27,9);g.fillRect(x+7,y-7,7,13);
            g.fillRect(x+8,y-10,11,6);g.fillRect(x+16,y-7,7,4);
            g.fillRect(x+9,y-13,2,5);g.fillRect(x+14,y-12,2,4);
            g.fillStyle=dark;g.fillRect(x-21,y+1,6,4);g.fillRect(x-23,y+4,5,8);
            for (let leg=0;leg<4;leg++) {
                const px=x-13+leg*7, stride=p.awake?Math.round(3*Math.sin(time*10+leg*2)):0;
                g.fillStyle=dark;g.fillRect(px,y+8,3,5);g.fillRect(px+stride,y+12,4,3);
            }
            g.fillStyle=gold;g.fillRect(x-7,y+2,11,4);
        } else if (p.kind==='robe') {
            const baseX=p.x-5,baseY=p.y;
            g.strokeStyle=gold;g.beginPath();g.moveTo(baseX,baseY-32);g.lineTo(baseX,baseY-24);g.stroke();
            g.fillStyle=cloth;g.beginPath();g.moveTo(baseX-4,baseY-25);g.lineTo(baseX+4,baseY-25);
            g.lineTo(x+15,y);g.lineTo(x+12,y+7);g.lineTo(baseX+5,baseY-5);
            g.lineTo(baseX+10,baseY+8);g.lineTo(baseX-10,baseY+8);g.lineTo(baseX-7,baseY-6);
            g.lineTo(baseX-18,baseY-1);g.lineTo(baseX-21,baseY-7);g.closePath();g.fill();
            g.strokeStyle=gold;g.beginPath();g.moveTo(baseX-4,baseY-22);g.lineTo(baseX+3,baseY-13);g.lineTo(baseX,baseY+2);g.stroke();
        } else if (p.kind==='fan') {
            for (const s of p.steps) {
                const sx=Math.round(s.x),sy=Math.round(s.y);
                g.fillStyle=cloth;g.beginPath();g.moveTo(p.x-13,p.y+11);g.lineTo(sx-11,sy);g.lineTo(sx+11,sy);g.closePath();g.fill();
                g.strokeStyle=gold;g.beginPath();g.moveTo(p.x-13,p.y+11);g.lineTo(sx+8,sy);g.stroke();
            }
        } else {
            for (const [j,s] of p.steps.entries()) {
                const sx=Math.round(s.x-s.w/2),sy=Math.round(s.y);
                g.fillStyle=cloth;g.fillRect(sx,sy,Math.ceil(s.w)+2,7);
                for (let k=4;k<s.w;k+=9) {
                    g.fillStyle=gold;g.fillRect(sx+k,sy+3,3,2);
                }
                if (j===2){g.fillStyle=cloth;g.fillRect(sx+s.w-6,sy-5,11,10);}
            }
        }
        for (const s of p.steps) {
            g.fillStyle=gold;g.fillRect(Math.round(s.x-s.w/2),Math.round(s.y),Math.ceil(s.w),2);
        }
        if (!mirror) {
            const ex=p.kind==='horse'?x+13:head.x+5,ey=p.kind==='horse'?y-8:head.y+5;
            this.eyes(g,ex,ey,1,0,p.awake,true);
        }
        g.restore();
    }
    static wall(g,r,camera) {
        const t=r.theater,l=r.level,cue=r.challenge?.time||0;
        const focus=t.props[l.vesper.first+Math.min(t.cords,2)].steps[0];
        if (t.phase!=='bow') {
            g.fillStyle='#8e3037';
            for (const side of [-1,1]) g.fillRect(camera+128+side*18-9,54,19,2);
        }
        for (let row=0;row<6;row++) {
            for (let col=0;col<9;col++) {
                const x=camera+12+col*28+(row%2)*9,y=22+row*15+((col*5+row*2)%7);
                const open=t.phase==='challenge' ? cue>row*0.19 && (cue<1.65 || cue>4.15+row*0.13) :
                    t.phase!=='bow' && (r.time+col*0.53+row*0.9)%6>0.2;
                if (y>46 && y<61 && Math.abs(x-camera-128)<38) continue;
                this.eyes(g,x,y,focus.x-x,focus.y-y,open);
            }
        }
    }
    static reveal(scene,r,camera) {
        const g=scene.ctx,x=camera+128,y=53,t=r.theater.clock;
        const hem=Math.min(112,Math.round(t*124));
        g.fillStyle='#9f313e';g.fillRect(camera,0,256,hem);
        for (let j=0;j<256;j+=16) {
            g.fillStyle='#ac3944';g.fillRect(camera+j,0,5,hem);
            g.fillStyle='#842d40';g.fillRect(camera+j+12,0,2,hem);
        }
        g.fillStyle='#d2a16e';g.fillRect(camera,hem,256,2);
        // A last pair of closed lids resolves into the eyeholes of a carved mask.
        g.fillStyle='#943c43';g.beginPath();g.moveTo(x-39,y-18);g.lineTo(x+39,y-18);
        g.lineTo(x+30,y+16);g.lineTo(x,y+34);g.lineTo(x-30,y+16);g.closePath();g.fill();
        for (const side of [-1,1]) {
            const ex=x+side*18;
            g.fillStyle='#e3b27f';g.fillRect(ex-9,y-6,18,2);
            g.fillStyle='#3e3040';g.fillRect(ex-9,y+1,19,t>1.5?13:2);
            if (t>1.5) {
                scene.brood(r.level,side<0?0:1,ex-6,y+(side<0?1+Math.round(Math.sin(t*7)):2));
                if (side>0) {g.fillStyle='#62474d';g.fillRect(ex+1,y+6,3,1);}
            }
        }
        if (t>2) {
            g.fillStyle='#ffe3b2';g.font='bold 7px monospace';
            g.fillText('peep!',x-44,y-10);g.fillText('z',x+29,y-2);
        }
    }
    static moving(scene,r,camera) {
        const g=scene.ctx,t=r.theater,l=r.level,time=r.time+(r.challenge?.time||0);
        if (l.theaterRow===2) {
            const count=1+Math.floor(r.x/l.width*5);
            for (let i=0;i<count;i++) {
                const x=camera+25+41*i,y=61;
                const ajar=(1-Math.cos(time*1.2+i))*0.5;
                g.fillStyle='#392e40';g.fillRect(x-13,y-10,26,20);
                this.eyes(g,x,y,r.x-x,0,ajar>0.24);
                const door=Math.round(12*(1-ajar));
                g.fillStyle='#735158';g.fillRect(x-13,y-10,door,20);g.fillRect(x+13-door,y-10,door,20);
            }
        } else if (!l.vesper) {
            const pairs=1+l.theaterRow*2+Math.floor(r.x/l.width*3);
            for (let n=0;n<pairs;n++) {
                const x=camera+27+(n*53+Math.floor(camera/8))%211,y=27+(n*21)%49;
                this.eyes(g,x,y,r.x-x,0,(time+n*0.67)%5.1>0.3);
            }
        }
        for (let i=0;i<t.props.length;i++) {
            const p=t.props[i];
            if (p.x+p.travel+80<camera || p.x-50>camera+256) continue;
            if (l.theaterRow===1) {
                this.prop(g,p,time,true);
                if (p.kind==='serpent') this.eyes(g,p.steps[1].x+8,p.steps[1].y+12,r.x-p.x,0,true);
            }
            this.prop(g,p,time);
            const royal=l.vesper && i>=l.vesper.first;
            if (!p.awake && p.look<1 && (!royal || t.phase==='performing' && i===l.vesper.first+t.cords)) {
                const prev=royal ? null : t.props[i%2?i-1:i+1];
                const from=prev?.steps.at(-1),dest=p.steps[0],f=Math.max(0,(p.look-0.45)/0.55);
                const ox=from?.x??p.x-33,oy=(from?.y??p.y)-28;
                this.eyes(g,ox+(dest.x-ox)*f,oy+(dest.y-oy)*f-12*Math.sin(Math.PI*f),dest.x-ox,4,true,true);
            }
            if (royal && i-l.vesper.first>=t.cords) {
                const x=p.tassel.x,y=p.tassel.lowered?p.tassel.y:5;
                const active=t.phase==='performing' && i===l.vesper.first+t.cords;
                g.fillStyle=active?'#e6be7a':'#816254';g.fillRect(x,0,1,y);
                g.fillStyle=active?'#583e40':'#816254';g.fillRect(x-4,y-4,9,8);
                g.fillStyle=active?'#ffdf84':'#aa8d78';g.fillRect(x-2,y-3,5,4);
                for (let j=-3;j<=3;j+=3) g.fillRect(x+j,y+1,1,5);
            }
        }
        if (l.vesper && camera>l.vesper.start-240) {
            const vx=l.vesper.start+16,vy=94,cue=r.challenge?.time||0;
            if (t.phase==='challenge' || t.phase==='waiting') {
                const shift=cue>4.15?Math.min(20,(cue-4.15)*23):0;
                g.save();g.translate(vx+10+shift,vy);g.rotate(shift*0.03);
                g.drawImage(scene['vesper-shadow'],-10,-25,25,25);g.restore();
            }
            g.save();g.translate(vx,vy);g.scale(cue>=1.65&&cue<2.9?-1:1,1);
            g.rotate(cue>0&&cue<1.65?0.25*Math.sin(cue*2):0);g.drawImage(scene.vesper,-12,-27,27,27);g.restore();
            if (t.phase==='bow') this.reveal(scene,r,camera);
        }
    }
}
