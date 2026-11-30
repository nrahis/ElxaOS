class QuackersDownsArt {
    static broods = {laundry:0, hayfield:1, millhouse:2, regatta:3};

    static sign(g,x,y,text) {
        g.fillStyle='#765b48'; g.fillRect(x-1,y+2,3,10); g.fillRect(x-8,y-6,17,10);
        g.fillStyle='#ffe7a9'; g.font='bold 10px monospace'; g.fillText(text,x-4,y+2);
    }

    static terrain(g,level) {
        const colors={laundry:['#ad6b5a','#e9c791'],hayfield:['#a76d44','#cf9c5c'],
            millhouse:['#776773','#ceae8e'],regatta:['#817471','#d9b992']};
        const [roof,wall]=colors[level.art];
        for (const [x,y,w] of level.logs) {
            if (level.race) {
                for (const post of [x+3,x+w-7]) {
                    g.fillStyle='#886f57'; g.fillRect(post,y+5,4,111-y);
                    g.fillStyle='#e8c993'; g.fillRect(post,y+5,1,111-y);
                }
                g.fillStyle='#f2d395'; g.fillRect(x,y,w,2);
                continue;
            }
            const bottom=level.banks.find(([a,,width]) => x+w/2>=a && x+w/2<a+width)?.[1] ?? 123;
            g.fillStyle=wall; g.fillRect(x+4,y+4,w-8,bottom-y-4);
            g.fillStyle=roof; g.fillRect(x+2,y+3,w-4,5);
            g.fillStyle='#71594f'; g.fillRect(x+7,y+8,2,bottom-y-8); g.fillRect(x+w-10,y+8,2,bottom-y-8);
            for (let wx=x+15; wx<x+w-11; wx+=18) {
                g.fillStyle=level.art==='hayfield' ? '#8d6445' : '#73686a';
                g.fillRect(wx,y+14,7,10);
                g.fillStyle=level.art==='hayfield' ? '#e2b765' : '#d4b99a';
                g.fillRect(wx,y+18,7,1); g.fillRect(wx+3,y+14,1,10);
            }
            if (level.art==='hayfield') {
                const door=x+Math.floor(w/2)-8;
                g.fillStyle='#9d6949'; g.fillRect(door,bottom-22,17,22);
                g.fillStyle='#deb679'; g.fillRect(door+8,bottom-22,1,22);
                for (let n=0;n<15;n++) {
                    g.fillRect(door+1+n,bottom-21+n,1,2); g.fillRect(door+1+n,bottom-7-n,1,2);
                }
                for (let n=0;n<3;n++) {
                    const bx=x+9+n*7, by=bottom-5-(n===1?4:0);
                    g.fillStyle='#af8145'; g.fillRect(bx,by,9,5);
                    g.fillStyle='#e8c470'; g.fillRect(bx,by,9,2);
                    g.fillStyle='#937347'; g.fillRect(bx+3,by,1,5);
                }
            } else if (level.art==='laundry') {
                for (let wx=x+15;wx<x+w-11;wx+=18) {
                    g.fillStyle='#68908a'; g.fillRect(wx-3,y+14,2,10); g.fillRect(wx+8,y+14,2,10);
                    g.fillStyle='#ae7658'; g.fillRect(wx-1,y+24,10,3);
                    g.fillStyle='#ae6b70'; g.fillRect(wx+1,y+22,2,2); g.fillRect(wx+5,y+21,2,3);
                }
            }
            g.fillStyle=roof; g.fillRect(x,y,w,4);
            g.fillStyle='#ffdfa0'; g.fillRect(x,y,w,1);
            for (let tile=x+3; tile<x+w-4; tile+=7) {g.fillStyle='#c78a6c'; g.fillRect(tile,y+2,4,1);}
        }
        if (level.art==='laundry') {
            for (const [a,b,y] of [[286,390,63],[595,701,61],[896,1003,46],[1324,1448,26]]) {
                g.fillStyle='#826653'; g.fillRect(a,y-2,2,22); g.fillRect(b,y-2,2,22);
                for (let x=a;x<=b;x++) {
                    const sag=Math.round(4*Math.sin(Math.PI*(x-a)/(b-a)));
                    g.fillStyle='#7a6c60'; g.fillRect(x,y+sag,1,1);
                    if ((x-a)%18===12 && x<b-9 && Math.abs(x-1411)>13) {
                        g.fillStyle=['#d79379','#faf0c6','#89aaa4'][Math.floor((x-a)/18)%3];
                        g.fillRect(x,y+sag+1,8,8); g.fillRect(x-1,y+sag+1,10,3);
                        g.fillStyle='#c29565'; g.fillRect(x+1,y+sag-1,1,3);
                    }
                }
            }
            for (let x=236;x<410;x+=10) {
                const h=4+Math.round(3*Math.sin(x));
                g.fillStyle='#dfb460'; g.fillRect(x,123-h,10,h);
                g.fillStyle='#f6d88d'; g.fillRect(x+2,121-h,3,3);
            }
        }
        if (level.bales) {
            for (const [x,,y] of level.bales) {
                g.fillStyle='#a87947'; g.fillRect(x-13,y-13,13,13);
                g.fillStyle='#e2b967'; g.fillRect(x-13,y-13,13,8);
                g.fillStyle='#95704a'; g.fillRect(x-10,y-13,1,13); g.fillRect(x-4,y-13,1,13);
            }
        }
        for (const [x,y] of level.gusts) {
            g.fillStyle='#765e4e'; g.fillRect(x,y-32,2,32);
            g.fillStyle='#ffdc99'; g.fillRect(x-1,y-34,4,3);
        }
        for (const [x,y,radius] of level.wheels || []) {
            const base=Math.round(radius*.32);
            for (let h=y-12; h<144; h++) {
                const width=base+Math.floor((h-y)*.1);
                g.fillStyle=h%8===0?'#b09381':'#d1b596'; g.fillRect(x-width,h,width*2,1);
            }
            g.fillStyle='#81675f'; g.fillRect(x-base-2,y-14,base*2+5,6);
            g.fillStyle='#735e60'; g.fillRect(x-3,y+21,7,12);
        }
        if (level.race) {
            for (const [a,b] of level.race.sand) {
                g.fillStyle='#d4a86e'; g.fillRect(a,111,b-a,15);
                for (let x=a+2; x<b-4; x+=6) {
                    g.fillStyle='#f2cf94'; g.fillRect(x,112+x%5,4,2);
                }
            }
            this.bunting(g,level.race.start,111,'#4d8e83');
            this.bunting(g,level.race.finish,level.race.ribbonY,'#c96558');
            const x=level.race.bridge;
            g.fillStyle='#916f57'; g.fillRect(x-15,79,3,32); g.fillRect(x+11,79,3,32);
            g.fillStyle='#966b5a'; g.fillRect(x-20,72,39,7);
            g.fillStyle='#ebc38b'; g.fillRect(x-20,73,39,2);
        }
    }

    static bunting(g,x,y,color) {
        for (const side of [-19,19]) {
            g.fillStyle='#715949'; g.fillRect(x+side,y-29,2,29);
            g.fillStyle='#edc16e'; g.fillRect(x+side-1,y-31,4,3);
        }
        g.fillStyle='#725f50'; g.fillRect(x-19,y-25,40,1);
        for (let n=0;n<6;n++) {
            const tip=x-17+n*6;
            g.fillStyle=n%2?'#ffedc0':color;
            g.fillRect(tip,y-24,5,3); g.fillRect(tip+1,y-21,3,2); g.fillRect(tip+2,y-19,1,1);
        }
    }

    static sock(g,x,y,run) {
        const kick=Math.abs(run.x-x)<85 ? Math.floor(run.time*8)%2 : 0;
        g.fillStyle='#6e5449'; g.fillRect(x-4,y-9,8,12); g.fillRect(x-6,y-1,8,5);
        g.fillStyle='#ba665d'; g.fillRect(x-3,y-8,6,10); g.fillRect(x-5,y,6,3);
        g.fillStyle='#ffdfa9'; g.fillRect(x-3,y-6,6,2); g.fillRect(x-3,y-2,6,2);
        g.fillStyle='#e99741'; g.fillRect(x-4,y+3+kick,3,2); g.fillRect(x+2,y+4-kick,3,2);
        g.fillStyle='#b58a59'; g.fillRect(x-1,y-11,2,4);
    }

    static moving(g,run,camera,atlas) {
        const downs=run.downs;
        for (const wind of downs.gusts) {
            if (wind.x>camera+256 || wind.x+wind.reach<camera) continue;
            const {x,y,phase}=wind, active=phase>=1.15 && phase<3.65;
            const rise=active ? 1 : phase<1.15 ? phase/1.15 : Math.max(0,1-(phase-3.65)*2);
            for (let i=0;i<5;i++) {
                const dx=Math.round(i*(1+2*rise)), dy=Math.round(i*(1-rise)*2+Math.sin(run.time*8+i)*rise);
                g.fillStyle=i%2 ? '#ffebc4' : '#bd6159';
                g.fillRect(x+2+dx,y-31+dy,active?4:3,Math.max(2,6-i));
            }
            if (active) for (let n=0;n<10;n++) {
                const dx=Math.floor((run.time*86+n*37)%wind.reach);
                const py=y-13-(n*13)%62-Math.round(dx*.05);
                g.fillStyle=n%2?'#fff1c5':'#e6dbad';
                g.fillRect(x+dx,py,5+n%5,1); g.fillRect(x+dx+5+n%5,py-1,2,1);
            }
        }
        for (const wheel of downs.wheels) {
            if (wheel.x+wheel.radius+12<camera || wheel.x-wheel.radius-12>camera+256) continue;
            for (const tip of wheel.tips) {
                const dx=tip.x-wheel.x, dy=tip.y-wheel.y;
                g.save();
                g.transform(dx/wheel.radius,dy/wheel.radius,-dy/wheel.radius,dx/wheel.radius,wheel.x,wheel.y);
                const inner=Math.round(wheel.radius*.36), outer=wheel.radius-3;
                g.fillStyle='#f5deb0'; g.fillRect(inner,1,outer-inner,6);
                g.fillStyle='#be9f7a';
                for (let n=inner;n<outer;n+=8) g.fillRect(n,1,1,6);
                g.fillStyle='#876950'; g.fillRect(0,0,wheel.radius,2);
                g.restore();
                const x=Math.round(tip.x),y=Math.round(tip.y);
                g.fillStyle='#775740'; g.fillRect(x-11,y,22,4); g.fillStyle='#f4c988'; g.fillRect(x-11,y,22,1);
            }
            g.fillStyle='#87644c'; g.fillRect(wheel.x-3,wheel.y-3,7,7);
            g.fillStyle='#efc883'; g.fillRect(wheel.x-1,wheel.y-1,3,3);
        }
        if (downs.race) {
            const b=downs.race;
            if (b.x>camera-36 && b.x<camera+290) {
                // Gustave rolls up beside Mama and hoists his oversized sail for the challenge.
                const intro=b.phase==='challenge' ? run.challenge.time : null;
                const entrance=intro===null ? 0 : 21+Math.round(30*Math.max(0,1-intro/.75));
                const mastDown=intro===null ? b.folded && b.timer>0 : intro<.65;
                g.drawImage(atlas,mastDown ? 78 : 46,20,32,32,Math.round(b.x)+entrance-13,82,32,32);
            }
        }
    }
}
