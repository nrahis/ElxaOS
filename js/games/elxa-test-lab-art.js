class ElxaTestLabArt {
    constructor(canvas) {
        this.ctx = canvas.getContext('2d');
        this.backdrop = document.createElement('canvas');
        this.backdrop.width = canvas.width;
        this.backdrop.height = canvas.height;
        this.paintRoom(this.backdrop.getContext('2d'));
    }

    rect(c, x, y, w, h, radius, fill, stroke) {
        c.beginPath();
        c.roundRect(x, y, w, h, radius);
        c.fillStyle = fill;
        c.fill();
        if (stroke) { c.strokeStyle = stroke; c.stroke(); }
    }

    shape(c, points, fill, stroke) {
        c.beginPath();
        points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        c.closePath();
        c.fillStyle = fill;
        c.fill();
        if (stroke) { c.strokeStyle = stroke; c.stroke(); }
    }

    paintRoom(c) {
        const wall = c.createLinearGradient(0, 0, 0, 374);
        wall.addColorStop(0, '#d8deca');
        wall.addColorStop(.7, '#bdcfba');
        wall.addColorStop(1, '#9fb4a0');
        c.fillStyle = wall;
        c.fillRect(0, 0, 800, 416);
        // Painted measuring grid, shared by the stationary wall and its ruler.
        c.lineWidth = 1;
        c.beginPath();
        for (let x = 59; x < 770; x += 28) { c.moveTo(x, 23); c.lineTo(x, 370); }
        for (let y = 38; y < 374; y += 28) { c.moveTo(42, y); c.lineTo(770, y); }
        c.strokeStyle = '#718e7840'; c.stroke();
        c.fillStyle = '#708b7d'; c.fillRect(25, 20, 2, 354);
        c.font = 'bold 10px Consolas, monospace';
        for (let i = 0; i <= 24; i++) {
            const y = 374 - i * 14;
            c.fillRect(25, y, i % 4 ? 6 : 13, 1);
            if (i % 4 === 0) c.fillText(String(i / 4), 13, y + 3);
        }
        // Riveted ceiling rail and a warm strip light.
        c.fillStyle = '#527469'; c.fillRect(0, 0, 800, 12);
        c.fillStyle = '#8da69a'; c.fillRect(0, 12, 800, 5);
        for (let x = 20; x < 800; x += 78) { c.fillStyle = '#243f39'; c.fillRect(x, 4, 3, 3); }
        this.rect(c, 267, 5, 237, 12, 3, '#60776a');
        this.rect(c, 273, 5, 225, 7, 3, '#fff4cf');
        // Recessed service panel with louvres and a conduit.
        this.rect(c, 651, 73, 113, 75, 4, '#b3c1ac', '#859b89');
        this.rect(c, 658, 81, 99, 57, 3, '#9fb29e');
        for (let y = 88; y < 132; y += 8) {
            c.fillStyle = '#788f7f'; c.fillRect(666, y, 82, 2);
            c.fillStyle = '#ced8c4'; c.fillRect(666, y + 2, 82, 1);
        }
        c.fillStyle = '#819a8a'; c.fillRect(764, 107, 36, 5);
        c.fillStyle = '#90a795'; c.fillRect(0, 347, 800, 27);
        for (let x = 12; x < 800; x += 90) { c.fillStyle = '#698576'; c.fillRect(x, 355, 3, 3); }
        c.fillStyle = '#3f5c53'; c.fillRect(0, 374, 800, 42);
        c.fillStyle = '#789588'; c.fillRect(0, 375, 800, 3);
        c.fillStyle = '#2f4943'; c.fillRect(0, 400, 800, 16);
        for (let x = 0; x < 800; x += 36) {
            this.shape(c, [[x,400],[x+13,400],[x+1,416],[x-12,416]], '#bc9e64');
        }
    }

    crt(c,crack) {
        c.lineWidth = 2.4;
        this.rect(c, -31, 28, 66, 9, 3, '#9d9a82', '#474d43');
        this.rect(c, -49, -36, 98, 65, 8, '#d4c9a6', '#414b43');
        this.rect(c, -46, -33, 91, 58, 6, '#e7dcba');
        this.rect(c, -42, -28, 68, 48, 7, '#939780', '#636b5c');
        this.rect(c, -37, -23, 58, 37, 7, '#274e48', '#414f44');
        c.save();
        c.beginPath(); c.roundRect(-36,-22,56,35,6); c.clip();
        if (crack?.shattered) {
            c.fillStyle = '#172b2a'; c.fillRect(-37,-23,58,37);
            this.shape(c,[[-37,-23],[20,-23],[10,-18],[3,-20],[-5,-11],[-7,-16],[-19,-9],[-24,-17],[-37,-8]],'#598478','#a7cbaf');
            this.shape(c,[[20,14],[-36,14],[-29,8],[-23,11],[-14,4],[-16,12],[-4,9],[2,12],[14,3]],'#345850','#83ae9d');
        } else {
            this.screenTrace(c,crack);
        }
        c.restore();
        c.fillStyle = '#736f5b';
        for (let y = -20; y < -2; y += 4) c.fillRect(31, y, 9, 1.8);
        this.rect(c, 30, 6, 10, 7, 2, '#a9a48c', '#7f806b');
        c.fillStyle = '#429366'; c.fillRect(33, 17, 4, 2);
        c.fillStyle = '#837e69'; c.fillRect(-32, 23, 16, 2);
    }

    screenTrace(c,crack) {
        for (let y = -20; y < 15; y += 4) {
            c.fillStyle = '#b4dfb51a'; c.fillRect(-37, y, 58, 1);
        }
        c.strokeStyle = '#bfe3b0'; c.lineWidth = 1.8; c.beginPath();
        [[-32,0],[-22,0],[-18,-4],[-14,5],[-9,-14],[-4,3],[0,-2],[5,0],[16,0]].forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y)); c.stroke();
        if (crack) {
            c.translate(crack.x,crack.y);
            c.beginPath();
            c.moveTo(-58,-21); c.lineTo(-14,-8); c.lineTo(-10,-3); c.lineTo(0,0);
            c.lineTo(6,-8); c.lineTo(11,-10); c.lineTo(20,-36);
            c.moveTo(0,0); c.lineTo(9,4); c.lineTo(15,2); c.lineTo(56,16);
            c.moveTo(0,0); c.lineTo(-5,8); c.lineTo(-4,12); c.lineTo(-21,36);
            c.moveTo(-10,-3); c.lineTo(-13,1); c.lineTo(-20,3);
            c.moveTo(9,4); c.lineTo(12,9);
            c.strokeStyle = '#182e2e'; c.lineWidth = 2.6; c.stroke();
            c.strokeStyle = '#e1f2dc'; c.lineWidth = 1; c.stroke();
        }
    }

    duck(c,air = 1,punctureSide = 0,squash = 0) {
        const flat = 1-air;
        c.save();
        c.translate(0,14*squash);
        c.scale(1+.12*flat+.45*squash,1-.74*flat-squash);
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(-21, -2);
        c.quadraticCurveTo(-14, 4, -5, -2);
        c.bezierCurveTo(-9,-19,6,-25,14,-16);
        c.quadraticCurveTo(19,-9,13,-4);
        c.bezierCurveTo(25,10,8,18,-8,14);
        c.quadraticCurveTo(-21,13,-21,-2); c.closePath();
        c.fillStyle = '#ffd253'; c.strokeStyle = '#695435'; c.fill(); c.stroke();
        this.shape(c, [[13,-10],[24,-7],[20,-4],[13,-4]], '#ef8845', '#885133');
        c.fillStyle = '#343e35'; c.beginPath(); c.arc(8,-12,2,0,Math.PI*2); c.fill();
        c.strokeStyle = '#d79739'; c.beginPath(); c.moveTo(-12,6); c.quadraticCurveTo(-4,12,4,5); c.stroke();
        if (punctureSide) {
            c.strokeStyle = '#916326'; c.lineWidth = 1.8;
            c.beginPath(); c.moveTo(punctureSide*14,3); c.lineTo(punctureSide*10,6); c.lineTo(punctureSide*12,9); c.stroke();
            c.globalAlpha = flat;
            c.beginPath(); c.moveTo(-11,1); c.quadraticCurveTo(-4,6,0,2);
            c.quadraticCurveTo(4,-2,8,1); c.stroke();
        }
        c.restore();
        if (punctureSide && air > 0) {
            c.save(); c.scale(punctureSide,1); c.globalAlpha = Math.min(1,air*4);
            c.lineWidth = 1.5; c.strokeStyle = '#f2fff0';
            const puff = (flat*5 % 1)*6;
            c.beginPath(); c.moveTo(20+puff,1); c.lineTo(26+puff,-2);
            c.moveTo(20+puff,5); c.lineTo(29+puff,6); c.stroke(); c.restore();
        }
    }

    glass(c, body) {
        c.beginPath();
        body.vertices.forEach(({x,y}, i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
        c.closePath(); c.fillStyle = body.label === 'shard' ? body.render.fillStyle : '#83d9d4';
        c.fill(); c.lineWidth = 2; c.strokeStyle = '#376e70'; c.stroke();
        c.save(); c.clip(); c.translate(body.position.x, body.position.y); c.rotate(body.angle);
        c.strokeStyle = '#e2fff1'; c.lineWidth = 4; c.beginPath();
        for (let x = -153; x < 160; x += 43) { c.moveTo(x,-9); c.lineTo(x-16,8); }
        c.stroke();
        if (body.label==='glass' && body.damage) {
            c.translate(body.crackX,0);
            c.beginPath(); c.moveTo(-25,-7); c.lineTo(-15,-3); c.lineTo(-10,-4); c.lineTo(0,0);
            c.lineTo(8,-5); c.lineTo(16,-7); c.moveTo(-7,-3); c.lineTo(-14,7);
            c.moveTo(0,0); c.lineTo(4,4); c.lineTo(14,7);
            if (body.damage===2) {
                c.moveTo(-134,2); c.lineTo(-81,-4); c.lineTo(-61,1); c.lineTo(-37,-2); c.lineTo(-15,-3);
                c.moveTo(0,0); c.lineTo(19,2); c.lineTo(34,-3); c.lineTo(60,3); c.lineTo(80,-2); c.lineTo(134,4);
            }
            c.lineWidth=2; c.strokeStyle='#315c61'; c.stroke();
            c.lineWidth=.7; c.strokeStyle='#edfff7'; c.stroke();
        }
        c.restore();
    }

    disk(c,x,y,r,fill,stroke) {
        c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill; c.fill();
        if (stroke) { c.strokeStyle=stroke; c.stroke(); }
    }

    fan(c,b) {
        c.lineWidth=2;
        this.rect(c,-21,12,42,8,3,'#52847d','#344f4b');
        this.rect(c,-4,2,8,12,2,'#87b2a2','#344f4b');
        c.translate(0,-9); c.rotate(b.aim);
        this.disk(c,0,0,18,'#c0d4b6','#354e49');
        c.save(); c.rotate(b.phase);
        for (let i=0;i<3;i++) {
            c.rotate(2*Math.PI/3); c.beginPath(); c.ellipse(0,-8,5,8,.5,0,Math.PI*2);
            c.fillStyle='#437d73'; c.fill();
        }
        c.restore(); this.disk(c,0,0,3,'#efbc6d','#344f4b');
        c.lineWidth=1; c.beginPath(); c.arc(0,0,13,0,Math.PI*2); c.strokeStyle='#627a6a'; c.stroke();
        this.shape(c,[[12,-4],[21,0],[12,4]],'#e6a34e','#614f35');
        if (b.damage) {
            c.strokeStyle='#405d54'; c.lineWidth=2; c.beginPath(); c.moveTo(-15,-9);
            c.lineTo(-5,-4); c.lineTo(-3,-10); c.lineTo(2,-8); c.lineTo(7,-16); c.stroke();
        }
        if (b.on && b.damage!==2 && (!b.damage || b.phase<Math.PI*.85)) {
            c.strokeStyle='#ebfff3'; c.lineWidth=1.5; c.beginPath();
            const drift=b.phase/Math.PI;
            for (const y of [-8,0,8]) { c.moveTo(23+drift,y); c.quadraticCurveTo(30,y-2,36+drift,y); }
            c.stroke();
        }
    }

    wagon(c,b) {
        c.lineWidth=1.7;
        for (const wheel of b.wheels) {
            const p=ElxaTestLabMachines.localPoint(b,wheel.position);
            c.save(); c.translate(p.x,p.y); c.rotate(wheel.angle-b.angle);
            this.wheel(c,wheel); c.restore();
        }
        this.rect(c,-55,-1,110,8,3,'#bb4940','#743c32');
        for (const x of [-55,49]) this.rect(c,x,-16,6,20,2,'#da6651','#743c32');
        c.strokeStyle='#e69a72'; c.beginPath(); c.moveTo(-47,1); c.lineTo(47,1); c.stroke();
    }

    wheel(c,wheel) {
        this.disk(c,0,0,9,'#35403c','#23332f');
        const hub=wheel.damage ? 3.5 : 0;
        this.disk(c,0,hub,4,wheel.damage ? '#e59e59' : '#e2bf80','#776644');
        c.beginPath(); c.moveTo(0,hub); c.lineTo(3,hub); c.stroke();
    }

    box(c,b) {
        c.lineWidth=1.7;
        const corners=(b.outline || [{x:-36,y:-24},{x:36,y:-24},{x:36,y:24},{x:-36,y:24}]).map(p=>[p.x,p.y]);
        this.shape(c,corners,'#c8965d','#704d36');
        c.save(); c.clip();
        if (!b.damage) {
            c.fillStyle='#e0bc86'; c.fillRect(-5,-24,10,48);
            c.fillStyle='#755135'; c.font='bold 9px monospace'; c.fillText('↑↑',-30,-9);
            c.fillStyle='#ead9af'; c.fillRect(10,6,20,11);
            c.fillStyle='#715b45';
            for (const x of [12,15,16,20,23,25]) c.fillRect(x,8,1,6);
        } else {
            c.scale(b.damageSide,b.crushFace);
            c.strokeStyle='#875f40'; c.lineWidth=1; c.beginPath();
            if (b.damage===1) {
                c.moveTo(-34,-15); c.lineTo(4,9); c.lineTo(20,11); c.lineTo(34,17);
                c.moveTo(-34,18); c.lineTo(-9,3); c.lineTo(4,9);
            } else {
                c.moveTo(-47,3); c.lineTo(47,2);
                for (let x=-36;x<36;x+=6) { c.moveTo(x,1); c.lineTo(x+3,-2); c.lineTo(x+6,1); }
            }
            c.stroke();
        }
        c.restore();
    }

    pad(c,b) {
        const base=8, top=-9+15*b.compression, coils=3;
        const lean=b.damage===1 ? 5.5*b.damageSide : 0;
        c.lineWidth=2; this.rect(c,-42,7,84,7,2,'#556b5d','#34473c');
        for (const x of [-24,24]) {
            const end=base;
            this.rect(c,x-6,base-3,12,5,2,'#bd8d58','#665843');
            const springTop=top+lean*x/42;
            c.beginPath(); c.moveTo(x,springTop);
            for(let i=1;i<=coils*2;i++) c.lineTo(x+(i%2 ? -7 : 7),springTop+(end-springTop)*i/(coils*2+1));
            c.lineTo(x,end); c.strokeStyle='#39524e'; c.stroke();
        }
        c.transform(1,lean/42,0,1,0,0);
        this.rect(c,-42,top-5,84,6,2,b.damage===2?'#cc9354':'#edb257','#685338');
        c.fillStyle='#8b713e';
        for(let x=-32;x<=32;x+=12) c.fillRect(x,top-4,5,3);
    }

    drawStrip(c,s) {
        const a=ElxaTestLabMachines.worldPoint(s.a,s.localA), b=ElxaTestLabMachines.worldPoint(s.b,s.localB);
        const length=Math.hypot(b.x-a.x,b.y-a.y);
        c.save(); c.translate(a.x,a.y); c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
        const stretch=Math.max(0,length-s.joint.length);
        const h=Math.max(3,7-stretch*.13);
        this.rect(c,-3,-h/2,length+6,h,1,stretch>7?'#d8b58b':'#a8aeb1','#697574');
        c.strokeStyle='#d1d5d0'; c.lineWidth=1; c.beginPath();
        for(let x=1;x<length;x+=9){ c.moveTo(x,-h/2+1); c.lineTo(x+2,h/2-1); } c.stroke(); c.restore();
    }

    drawProp(c,body) {
        c.save(); c.lineJoin = 'round';
        if (body.label === 'glass' || body.label === 'shard') this.glass(c, body);
        else {
            c.translate(body.position.x, body.position.y); c.rotate(body.angle);
            if (body.label==='fan') this.fan(c,body);
            if (body.label==='pad') this.pad(c,body);
            if (body.label==='wagon') this.wagon(c,body);
            if (body.label==='wheel') this.wheel(c,body);
            if (body.label==='box') this.box(c,body);
            if (body.label==='ball') {
                c.lineWidth=2;
                this.disk(c,0,0,19,'#584765','#352f40');
                c.strokeStyle='#aa8caa'; c.beginPath(); c.arc(-1,0,15,3.5,4.65); c.stroke();
                for (const [x,y] of [[2,-6],[8,-4],[3,2]]) this.disk(c,x,y,2.4,'#292a34');
            }
            if (body.label==='tape') {
                c.lineWidth=1.6; this.disk(c,0,0,14,'#a9b2ae','#56615c');
                this.disk(c,0,0,7,'#b99c74','#70614d'); this.disk(c,0,0,4,'#4d5d51');
                this.shape(c,[[8,-10],[14,-7],[12,-1],[8,-3]],'#d4d7cc','#7a847e');
            }
            if (body.label === 'crt') this.crt(c,body.screenCrack);
            if (body.label === 'duck') this.duck(c,body.air,body.punctureSide,body.squash);
            if (body.label === 'support') {
                c.lineWidth = 2;
                for (const s of body.sections || ElxaTestLabSession.legSections) {
                    c.save(); c.translate(s.x || 0,s.y); c.rotate(s.angle || 0);
                    this.rect(c,-s.width/2,-s.height/2,s.width,s.height,2,s.fill,'#384e46');
                    c.restore();
                }
                if (!body.damage) {
                    c.fillStyle = '#90ab94'; c.fillRect(-4,-45,3,88);
                    c.fillStyle = '#e6bb64'; c.fillRect(-6,30,12,5);
                } else {
                    this.disk(c,body.sections[1].x*2-body.sections[0].x,0,4,'#e2ac5e','#715b43');
                }
            }
        }
        c.restore();
    }

    draw(lab) {
        const c = this.ctx;
        c.drawImage(this.backdrop, 0, 0);
        for (const body of lab.props) {
            this.drawProp(c,body);
            if (body === lab.selection) {
                const b = body.bounds;
                c.save(); c.strokeStyle = '#946521'; c.setLineDash([4,4]); c.strokeRect(b.min.x-4,b.min.y-4,b.max.x-b.min.x+8,b.max.y-b.min.y+8); c.restore();
            }
        }
        for (const strip of lab.machines.strips) this.drawStrip(c,strip);
        if (lab.tapeStart) {
            const p=ElxaTestLabMachines.worldPoint(lab.tapeStart.body,lab.tapeStart.local);
            c.save(); this.disk(c,p.x,p.y,4,'#ffcf73','#5e523d'); c.restore();
        }
        if (lab.preview) {
            c.save(); c.globalAlpha = .52;
            this.drawProp(c,lab.preview);
            c.restore();
        }
        for (const p of lab.effects) {
            c.save(); c.globalAlpha = Math.min(1, p.life * 3); c.translate(p.x,p.y);
            c.rotate(p.life*6); this.shape(c,[[0,-4],[2,0],[0,5],[-2,0]],'#ebfff2');
            c.restore();
        }
    }
}

