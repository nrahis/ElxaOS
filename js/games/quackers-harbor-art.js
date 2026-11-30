class QuackersHarborArt {
    static terrain(g,l) {
        const market=l.harborRow===1, wall=l.harborRow===2;
        for (const [x,y,w] of l.banks) {
            if (wall) {
                g.fillStyle='#5b6873'; g.fillRect(x,y,w,144-y);
                for (let row=y;row<144;row+=7) for (let j=x;j<x+w;j+=17) {
                    const offset=(row-y)%2 ? 5:0;
                    g.fillStyle=(j+row)%3 ? '#7c8487':'#91918c';
                    g.fillRect(j+offset,row+1,Math.max(0,Math.min(15,x+w-j-offset)),5);
                }
            } else {
                for (let j=x+4;j<x+w-3;j+=22) {
                    g.fillStyle='#775749'; g.fillRect(j,y,5,144-y);
                    g.fillStyle='#bb976c'; g.fillRect(j,y,1,144-y);
                    g.fillStyle='#5e7871'; g.fillRect(j,131,5,13);
                }
            }
            g.fillStyle='#584e46'; g.fillRect(x,y,w,7);
            g.fillStyle=wall?'#b7b5a5':'#d9ab73'; g.fillRect(x,y,w,2);
            g.fillStyle='#a07f62';
            for (let j=x+3;j<x+w;j+=9) g.fillRect(j,y+2,1,3);
        }
        for (const [x,y,w] of l.logs) {
            g.fillStyle='#7c6151';g.fillRect(x+4,y+4,3,30);g.fillRect(x+w-7,y+4,3,30);
            g.fillStyle='#785647';g.fillRect(x,y,w,5);
            if (market) {
                for (let j=0;j<w;j+=6) {
                    g.fillStyle=j%12 ? '#ffe3ac':'#b95250';
                    g.fillRect(x+j,y,Math.min(6,w-j),j%12?5:7);
                }
            } else {
                g.fillStyle=wall?'#b6afb0':'#e6bb80';g.fillRect(x,y,w,2);
                g.fillStyle='#b08a68';g.fillRect(x+2,y+3,w-4,1);
            }
        }
        if (market) {
            g.fillStyle='#bf8868';g.fillRect(402,16,65,61);
            g.fillStyle='#714f49';g.fillRect(398,13,74,4);
            for (let y=20;y<74;y+=7) {g.fillStyle='#ae795e';g.fillRect(403,y,63,1);}
            g.fillStyle='#455c63';g.fillRect(416,20,40,25);
            g.fillStyle='#f2bd88';g.fillRect(434,20,2,23);
            const [sill,top,width]=l.logs[1];
            g.fillStyle='#715247';g.fillRect(sill,top,width,5);
            g.fillStyle='#ffdd9b';g.fillRect(sill,top,width,2);
            g.fillStyle='#8d7264';g.fillRect(549,77,7,20);
            g.fillStyle='#d8cfb2';g.fillRect(542,77,22,3);
        }
        for (const [x,y] of l.gusts || []) {
            g.fillStyle='#bdad89';g.fillRect(x,y-32,2,32);
        }
        if (l.admiral) {
            g.fillStyle='#315663';g.fillRect(736,118,384,26);
            g.fillStyle='#b96553';g.fillRect(736,123,384,4);
            for (let x=748;x<1115;x+=22) {
                g.fillStyle='#dbb880';g.fillRect(x,130,9,7);
                g.fillStyle='#688992';g.fillRect(x+2,131,5,5);
            }
            g.fillStyle='#b48b55';g.fillRect(1085,22,4,5);
            g.fillStyle='#ffdb79';g.fillRect(1079,20,19,3);
        }
    }
    static moving(scene,r,camera) {
        const g=scene.ctx,h=r.harbor;
        for (const deck of h.decks) {
            if (deck.x>camera+256 || deck.x+deck.width<camera) continue;
            const boat=deck.offset!==undefined;
            for (let n=0;n<deck.width;n+=2) {
                const y=Math.round(h.top(deck,deck.x+n));
                const depth=boat ? Math.min(12,3+Math.min(n,deck.width-n)) : 4;
                g.fillStyle=boat?'#405d66':'#755844';g.fillRect(deck.x+n,y,2,depth);
                g.fillStyle='#e5bb83';g.fillRect(deck.x+n,y,2,2);
                if (boat && depth>7) {
                    g.fillStyle='#c57559';g.fillRect(deck.x+n,y+4,2,2);
                }
            }
            if (boat) {
                const x=deck.x+11,y=Math.round(h.top(deck,x));
                g.fillStyle='#886a50';g.fillRect(x,y-15,2,15);
                g.fillStyle='#e3bf83';g.fillRect(x+2,y-15,7,3);
            }
        }
        if (r.level.harborRow===1) {
            for (const lift of r.lifts) {
                const x=Math.round(lift.x),y=lift.y+4;
                g.fillStyle='#936848';g.fillRect(x+1,y,lift.width-2,10);
                g.fillStyle='#e3b981';g.fillRect(x+2,y+2,lift.width-4,2);
                g.fillRect(x+3,y,2,10);g.fillRect(x+lift.width-5,y,2,10);
            }
            const needle=Math.round(Math.sin(r.time*5)*2);
            g.fillStyle='#e8d7ac';g.fillRect(547,81,13,10);
            g.fillStyle='#a45648';g.fillRect(553+needle,82,1,5);
        }
        if (!r.level.admiral) return;
        const deck=h.planks[h.stage];
        if (deck && h.phase==='boarding') {
            const x=deck.x+28,y=Math.round(h.top(deck,x));
            g.fillStyle='#614d42';g.fillRect(x,y-19,1,19);
            const up=h.readyToJump(deck);
            g.fillStyle='#ffcf68';g.fillRect(x+1,y-(up?19:12),up?10:4,up?5:8);
            g.fillStyle='#ffedac';g.fillRect(x+1,y-(up?19:12),up?10:4,1);
        }
        g.drawImage(scene.bristlebrush,890,82,32,32);
        if (deck && h.phase==='boarding') {
            const [ledge,top]=r.level.logs[3+h.stage];
            g.fillStyle='#634948';g.fillRect(ledge+12,top-12,1,12);
            g.fillStyle='#fff0ae';g.fillRect(ledge+13,top-12,9,4);
            g.fillStyle='#ac4850';g.fillRect(ledge+16,top-12,3,4);
            const raised=h.readyToJump(deck) ? 6 : 0;
            g.fillStyle='#614d42';g.fillRect(918,84-raised,2,17);
            g.fillStyle='#ffcf68';g.fillRect(920,84-raised,9,6);
            g.fillStyle='#934c47';g.fillRect(922,85-raised,2,4);
        }
        if (r.challenge) {
            const len=Math.min(47,Math.round(r.challenge.time*24));
            g.fillStyle='#f7e3bc';g.fillRect(892-len,103,len,5);
            for (let j=4;j<len;j+=5) {g.fillStyle='#ad9478';g.fillRect(892-j,104,1,2);}
            if (r.challenge.time>3) for (let i=0;i<3;i++) scene.brood(r.level,i,892+i*8,75-i%2,8);
        }
    }
    static farewell(scene,run) {
        const g=scene.ctx,t=run.harbor.departure;
        g.drawImage(scene['paddle-ferry'],0,0);
        const pan=Math.min(1,t/7)*488;
        g.save();g.translate(-Math.round(pan),0);
        g.fillStyle='#7e6052';g.fillRect(0,99,700,5);
        for (let x=6;x<700;x+=22) g.fillRect(x,104,3,22);
        const last=QuackersLevels.indexOf(run.level);
        for (let n=0;n<=last;n++) {
            const l=QuackersLevels[n];
            if (!run.wavingBroods?.has(l.id) && l!==run.level) continue;
            const x=12+n*41;
            l.babies.forEach((_,i)=>scene.brood(l,i,x+i*11,86-Math.round(Math.abs(Math.sin(t*4+i+n))*3)));
        }
        g.restore();
        g.fillStyle='#2e5461';g.fillRect(60,128,141,16);
        g.fillStyle='#e8bb7e';g.fillRect(57,125,148,4);
        g.drawImage(scene.bristlebrush,157,96,28,29);
        scene.sprite(0,0,24,22,106,104);
        for (let i=0;i<3;i++) scene.brood(run.level,i,124+i*10,114);
    }
}
