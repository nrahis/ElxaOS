class SodaSplitScene {
    // Keep the exponent as the exact game value, even past floating-point range.
    static label(power, decimalLimit = 29, mode = 'powers') {
        if (mode === 'exponent') return String(power);
        if (mode === 'letters') {
            if (power < 14) return String(2 ** power);
            let group = Math.floor((power - 14) / 14) + 1;
            let suffix = '';
            while (group > 0) {
                group--;
                suffix = String.fromCharCode(97 + group % 26) + suffix;
                group = Math.floor(group / 26);
            }
            return String(2 ** ((power - 14) % 14)) + suffix;
        }
        if (power <= decimalLimit) return String(2 ** power);
        return '2' + String(power).replace(/\d/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]);
    }

    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        this.sky = document.createElement('canvas');
        this.sky.width = canvas.width;
        this.sky.height = canvas.height;
        this.sprites = new Map();
        this.labelMode = 'powers';
        this.capSprite = this.makeCap();
        this.hazards = new Map();
    }

    makeCap() {
        const sprite = document.createElement('canvas');
        sprite.width = sprite.height = 80;
        const c = sprite.getContext('2d');
        c.translate(40, 40);
        c.beginPath();
        for (let i = 0; i < 32; i++) {
            const a = Math.PI * i / 16, r = i % 2 ? 30 : 36;
            const x = Math.cos(a) * r, y = Math.sin(a) * r;
            if (i === 0) c.moveTo(x, y);
            else c.lineTo(x, y);
        }
        c.closePath();
        c.lineJoin = 'round'; c.lineWidth = 3;
        c.fillStyle = '#ffc74e'; c.fill();
        c.strokeStyle = '#793f32'; c.stroke();
        c.beginPath(); c.arc(0, 0, 24, 0, Math.PI * 2);
        c.fillStyle = '#fff3a5'; c.fill(); c.stroke();
        c.beginPath(); c.moveTo(6, -19); c.lineTo(-13, 3); c.lineTo(-2, 3);
        c.lineTo(-6, 18); c.lineTo(14, -5); c.lineTo(3, -5); c.closePath();
        c.fillStyle = '#ac4b2c'; c.fill();
        return sprite;
    }

    bottleCap(lane, z) {
        const c = this.ctx, p = this.point(lane, z);
        const size = 58 * p.scale;
        c.fillStyle = '#7e522d40'; c.beginPath();
        c.ellipse(p.x, p.y, size * .35, size * .10, 0, 0, Math.PI * 2); c.fill();
        c.drawImage(this.capSprite, p.x - size / 2, p.y - size * 1.13, size, size);
    }

    fizzTrail(lane, distance) {
        const c = this.ctx, p = this.point(lane, 0);
        const phase = this.reducedMotion.matches ? 0 : distance * 2;
        c.beginPath();
        for (let i = 0; i < 10; i++) {
            const t = (i / 10 + phase) - Math.floor(i / 10 + phase);
            const x = p.x + (i % 2 ? 1 : -1) * (10 + t * 35);
            const y = p.y + 60 * t;
            const r = 2 + (1 - t) * 5;
            c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2);
        }
        c.fillStyle = '#ffdd65'; c.fill();
        c.lineWidth = 1.5; c.strokeStyle = '#bc7839'; c.stroke();
    }

    setSky(stage) {
        const c = this.sky.getContext('2d');
        const skies = [
            ['#ffd4b7', '#fff1ce', '#fbacae', '#e67e91', '#dd647f'],
            ['#c1ead2', '#fff4be', '#d0df8e', '#a8c67a', '#79b196'],
            ['#c8d8ff', '#ffe2e9', '#b5b1ec', '#958cc7', '#777ab7'],
            ['#ffc68c', '#ffebaa', '#e6a05e', '#c4774d', '#974f38'],
            ['#a4e5ec', '#effff1', '#a8d7d5', '#81becb', '#e4fff4'],
            ['#ffa8a4', '#ffe2bd', '#cb888d', '#a26478', '#854857'],
            ['#ffd0b2', '#fff2c7', '#edaa83', '#d98c74', '#ffd5ad'],
            ['#b4e7c4', '#f0ffe2', '#8dbda8', '#659b96', '#c9fce2'],
            ['#f3b6d1', '#ffe9db', '#d18aa4', '#a56584', '#ffcfb9'],
            ['#ffc587', '#fff5cb', '#e3b16b', '#c48b65', '#ffe4b1'],
            ['#433e64', '#b387ab', '#73618c', '#554a76', '#dcb4d6'],
            ['#c2dbf9', '#ffe5ce', '#c1afe0', '#9d88bd', '#ffcfdf'],
            ['#b1b8fc', '#ffeedb', '#e0abdf', '#a58ccc', '#766eb1']
        ];
        const [top, bottom, far, near, sprinkles] = skies[stage] || skies.at(-1);
        const gradient = c.createLinearGradient(0, 0, 0, 315);
        gradient.addColorStop(0, top); gradient.addColorStop(1, bottom);
        c.fillStyle = gradient; c.fillRect(0, 0, 760, 446);
        c.fillStyle = '#fff5c6'; c.beginPath(); c.arc(568, 84, 43, 0, 2 * Math.PI); c.fill();
        for (const [x,y,s] of [[47,58,1],[274,62,.55],[632,46,.8],[477,82,.52]]) {
            c.save(); c.translate(x,y); c.scale(s,s); c.fillStyle = '#fff8e3';
            c.beginPath(); c.moveTo(0,7); c.bezierCurveTo(-8,-3,6,-12,17,-8);
            c.bezierCurveTo(21,-26,48,-25,54,-7); c.bezierCurveTo(79,-12,87,9,71,10);
            c.closePath(); c.fill(); c.restore();
        }
        const hills = (base, color, bumps) => {
            c.fillStyle = color; c.beginPath(); c.moveTo(-50,446); c.lineTo(-50,base);
            for (const [cx, cy, x, y] of bumps) c.quadraticCurveTo(cx,cy,x,y);
            c.lineTo(810,446); c.closePath(); c.fill();
        };
        hills(156,far,[[60,40,135,136],[230,57,299,139],[384,88,452,141],[550,51,628,130],[750,45,815,140]]);
        // Course landmarks are baked into the sky once per selection.
        if (stage === 3 || stage === 6) {
            for (const [x, y, w] of [[22,91,113],[119,114,83],[554,103,122],[687,77,70]]) {
                c.fillStyle = near; c.beginPath(); c.moveTo(x-15,168);
                c.lineTo(x+8,y+8); c.lineTo(x+12,y); c.lineTo(x+w-12,y);
                c.lineTo(x+w,y+33); c.lineTo(x+w+12,168); c.fill();
                c.fillStyle = '#edab6b'; c.fillRect(x+12,y,w-24,7);
            }
        } else if (stage === 4 || stage === 7 || stage === 9) {
            for (const [x,y,w] of [[78,42,115],[191,76,90],[570,58,125],[719,32,110]]) {
                c.fillStyle = near; c.beginPath(); c.moveTo(x-w,174); c.lineTo(x,y); c.lineTo(x+w,174); c.fill();
                c.fillStyle = '#edfff8'; c.beginPath(); c.moveTo(x-w*.4,y+(174-y)*.4); c.lineTo(x,y);
                c.lineTo(x+w*.4,y+(174-y)*.4); c.lineTo(x+6,y+24); c.lineTo(x-10,y+32); c.fill();
            }
        } else if (stage === 5 || stage === 8) {
            for (const [x,y] of [[18,91],[109,102],[590,88],[681,108]]) {
                c.fillStyle = '#94566c'; c.fillRect(x,y,66,76); c.fillRect(x+11,y-34,12,34);
                c.fillStyle = '#6e465f'; c.fillRect(x+8,y-35,18,5); c.fillRect(x-3,y,72,6);
                c.fillStyle = '#ffe4a2'; for (let i=0;i<4;i++) c.fillRect(x+7+i*14,y+14,8,12);
            }
        } else if (stage === 10) {
            c.fillStyle = '#fff1ce';
            for (let i=0;i<24;i++) {
                const x=(i*179+19)%760, y=16+(i*43)%96;
                c.beginPath(); c.arc(x,y,i%3 ? 1.5 : 2.5,0,Math.PI*2); c.fill();
            }
            c.strokeStyle = '#ffe4c6'; c.lineWidth = 4;
            c.beginPath(); c.moveTo(74,36); c.quadraticCurveTo(135,41,179,78); c.stroke();
            c.beginPath(); c.arc(179,78,8,0,Math.PI*2); c.fill();
        } else if (stage === 11) {
            for (const [i,color] of ['#f393a5','#f4bb72','#f4dc91','#91ceba','#9dbaed'].entries()) {
                c.strokeStyle=color; c.lineWidth=12;
                c.beginPath(); c.arc(380,185,145-i*12,Math.PI,0); c.stroke();
            }
            for (const x of [45,135,625,715]) {
                c.fillStyle = '#fff2c8'; c.fillRect(x,98,4,85);
                c.fillStyle = x%3 ? '#e77f9d' : '#8cc8b8';
                c.beginPath(); c.moveTo(x+4,98); c.lineTo(x+40,111); c.lineTo(x+4,124); c.fill();
            }
        }
        hills(189,near,[[55,74,130,166],[229,126,312,163],[427,123,530,167],[644,74,718,155],[771,108,814,150]]);
        c.lineWidth = 3; c.lineCap = 'round';
        for (let i=0;i<68;i++) {
            const x=(i*191+13)%760, y=184+(i*117)%249;
            c.strokeStyle=i%4 ? sprinkles : bottom; c.beginPath(); c.moveTo(x,y); c.lineTo(x+4,y-2); c.stroke();
        }
    }

    // z is measured in gates ahead. Objects and the runway share one vanishing point.
    point(lane, z) {
        const scale = 1 / (1 + Math.max(-0.22, z) * 1.12);
        return { x: 380 + lane * 151 * scale, y: 104 + 261 * scale, scale };
    }

    path(points, color) {
        const c = this.ctx;
        c.beginPath(); c.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y);
        c.closePath(); c.fillStyle = color; c.fill();
    }

    strip(left, right, near, far, color) {
        this.path([this.point(left,near),this.point(right,near),this.point(right,far),this.point(left,far)],color);
    }

    cube(power) {
        if (this.sprites.has(power)) return this.sprites.get(power);
        const img = document.createElement('canvas'); img.width = 144; img.height = 146;
        const c = img.getContext('2d');
        const palette = [
            ['#f9e48e','#ffc64e','#ef9846'], ['#ffbdc2','#ff829c','#e85078'],
            ['#b2efcc','#5ed5b5','#229c92'], ['#ffe4a0','#ffb64d','#e77b45'],
            ['#ded0ff','#ae94ed','#8069c9'], ['#b5ecfa','#66c6ec','#398ebc']
        ];
        const [light,mid,dark] = palette[power % palette.length];
        c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#623c57';
        c.beginPath(); c.moveTo(11,42); c.quadraticCurveTo(10,33,21,29); c.lineTo(51,13);
        c.quadraticCurveTo(56,11,67,13); c.lineTo(126,25); c.quadraticCurveTo(136,27,135,39);
        c.lineTo(132,103); c.quadraticCurveTo(131,112,122,117); c.lineTo(99,132);
        c.quadraticCurveTo(92,137,81,135); c.lineTo(21,125); c.quadraticCurveTo(9,123,9,110); c.closePath();
        c.fillStyle=mid; c.fill(); c.stroke();
        c.fillStyle=dark; c.beginPath(); c.moveTo(99,49); c.lineTo(132,32); c.lineTo(129,104);
        c.quadraticCurveTo(129,110,120,115); c.lineTo(96,130); c.closePath(); c.fill();
        c.fillStyle=light; c.beginPath(); c.moveTo(14,36); c.lineTo(54,15); c.lineTo(128,28);
        c.lineTo(98,47); c.quadraticCurveTo(91,50,86,48); c.closePath(); c.fill();
        c.strokeStyle='#fff9e4'; c.lineWidth=5; c.lineCap='round';
        c.beginPath(); c.moveTo(20,46); c.lineTo(20,60); c.moveTo(28,32); c.lineTo(51,21); c.stroke();
        c.save(); c.transform(1,.14,-.02,1,0,-6);
        c.textAlign='center'; c.textBaseline='middle'; c.fillStyle='#3f3048';
        const label = SodaSplitScene.label(power, 19, this.labelMode);
        c.font='900 '+(label.length >= 4 ? 26 : label.length === 3 ? 33 : 44)+'px Trebuchet MS, sans-serif';
        c.fillText(label,56,87,75);
        c.fillStyle='#483448'; c.beginPath(); c.arc(39,106,3.3,0,Math.PI*2); c.arc(70,106,3.3,0,Math.PI*2); c.fill();
        c.strokeStyle='#483448'; c.lineWidth=2.5; c.beginPath(); c.arc(55,105,5,0.15,Math.PI-.15); c.stroke();
        c.restore();
        if (this.sprites.size >= 24) this.sprites.delete(this.sprites.keys().next().value);
        this.sprites.set(power,img); return img;
    }

    jelly(lane,z,power,size,pulse=0,squash=0,lift=0) {
        const c=this.ctx, p=this.point(lane,z), w=size*p.scale;
        c.fillStyle='#79587038'; c.beginPath(); c.ellipse(p.x,p.y,w*.55,w*.13,0,0,Math.PI*2); c.fill();
        if (this.reducedMotion.matches) squash = 0;
        else squash += Math.sin(pulse*Math.PI*2)*pulse*.13;
        const h=w*(1-squash);
        c.drawImage(this.cube(power),p.x-w*(1+squash)/2,p.y-h+3*p.scale-lift,w*(1+squash),h);
    }

    playerJelly(lane, power, size, game) {
        const lift = game.course.jump ? game.jumpHeight() * (this.reducedMotion.matches ? 48 : 86) : 0;
        if (!game.mergeTime || this.reducedMotion.matches) {
            this.jelly(lane, 0, power, size, game.bounce, 0, lift);
            return;
        }
        const elapsed = 0.42 - game.mergeTime;
        if (elapsed < 0.14) {
            // The two original faces meet before the doubled number appears.
            const t = elapsed / 0.14;
            const gap = size / 151 * 0.33 * (1 - t);
            const small = size * (0.74 + 0.08 * t);
            this.jelly(lane - gap, 0, power - 1, small, 0, 0.16 * t, lift);
            this.jelly(lane + gap, 0, power - 1, small, 0, 0.16 * t);
        } else {
            const t = (elapsed - 0.14) / 0.28;
            const squash = 0.28 * Math.cos(t * Math.PI * 2) * (1 - t) ** 2;
            this.jelly(lane, 0, power, size, 0, squash, lift);
        }
    }

    barrier(lane,z) {
        const c=this.ctx, p=this.point(lane,z);
        c.save(); c.translate(p.x,p.y); c.scale(p.scale,p.scale);
        c.fillStyle='#79587040'; c.beginPath(); c.ellipse(0,0,49,10,0,0,Math.PI*2); c.fill();
        c.fillStyle='#714859'; c.fillRect(-32,-18,9,18); c.fillRect(23,-18,9,18);
        c.beginPath(); c.roundRect(-46,-51,92,40,6); c.fillStyle='#fff0b6'; c.fill();
        c.save(); c.clip(); c.strokeStyle='#b94d63'; c.lineWidth=12;
        for(let x=-60;x<70;x+=25){c.beginPath(); c.moveTo(x,-10);c.lineTo(x+24,-52);c.stroke();}
        c.restore(); c.strokeStyle='#713f53'; c.lineWidth=3;c.beginPath();c.roundRect(-46,-51,92,40,6);c.stroke();c.restore();
    }

    hazardSprite(kind) {
        if (this.hazards.has(kind)) return this.hazards.get(kind);
        const img = document.createElement('canvas');
        img.width = 120; img.height = 100;
        const c = img.getContext('2d');
        c.translate(60,85);
        c.lineWidth = 3; c.lineJoin = 'round';
        const oval = (x,y,rx,ry,fill,stroke) => {
            c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
            c.fillStyle = fill; c.fill();
            if (stroke) { c.strokeStyle = stroke; c.stroke(); }
        };
        if (kind === 'ice') {
            oval(0,0,46,9,'#548b9d66');
            for (const [x,h,w] of [[-24,40,18],[21,47,20],[0,70,24]]) {
                c.beginPath(); c.moveTo(x-w,-3); c.lineTo(x+4,-h); c.lineTo(x+w,-3);
                c.closePath(); c.fillStyle='#cbfff7'; c.fill(); c.strokeStyle='#366a82'; c.stroke();
                c.beginPath(); c.moveTo(x+4,-h+6); c.lineTo(x+w-3,-4); c.lineTo(x+3,-6);
                c.fillStyle='#69bbcf'; c.fill();
            }
        } else if (kind === 'vent') {
            oval(0,0,55,12,'#b3663f','#713e34');
            oval(0,-4,48,8,'#753f34');
            for (const [x,h,r] of [[-22,24,12],[0,42,15],[22,30,10]]) {
                oval(x,-h/2-5,r,h/2+1,'#ffb646');
                oval(x-3,-h-14,5,6,'#ffdc77','#aa622c');
                oval(x-2,-h/2-8,3,h/3,'#fff0a4');
            }
        } else {
            oval(0,-1,51,13,'#814558','#57374b');
            oval(0,-8,48,14,'#d24b65','#67344c');
            oval(0,-10,36,9,'#ffac9d');
            c.fillStyle='#6e344a'; c.font='bold 15px Trebuchet MS, sans-serif';
            c.textAlign='center'; c.fillText(kind === 'plate1' ? '1' : '2',0,-5);
        }
        this.hazards.set(kind,img);
        return img;
    }

    hazard(kind,lane,z) {
        const p = this.point(lane,z), s = p.scale;
        this.ctx.drawImage(this.hazardSprite(kind), p.x-60*s, p.y-85*s, 120*s, 100*s);
    }

    plates(split,z,kind) {
        if (z < -.2) return;
        if (split) { this.hazard(kind,-1,z); this.hazard(kind,1,z); }
        else this.hazard(kind,0,z);
    }

    drawObstacle(obstacle,z,engaged) {
        const entry = z - SodaSplit.entryLead;
        if (obstacle.family === 'jump') {
            this.strip(-1.55,1.55,z-.07,z+.06,'#945132');
            for (let lane=-1;lane<=1;lane++) this.hazard('vent',lane,z);
            for (let i=0;i<3;i++) this.strip(-1.55,1.55,entry+i*.09,entry+i*.09+.045,'#e8ad32');
        } else if (obstacle.family === 'ice') {
            this.strip(-1.56,1.56,entry,z+.06,'#aedfe7');
            this.strip(-1.56,1.56,entry,entry+.035,'#478397');
            for (const lane of [-1,0,1]) {
                if ((lane !== 0) === obstacle.split) this.strip(lane-.035,lane+.035,entry,z,'#fff');
                else this.hazard('ice',lane,z);
            }
        } else {
            const light = engaged ? '#ffb83d' : '#914d5f';
            this.strip(-1.5,-1.44,entry,z,light); this.strip(1.44,1.5,entry,z,light);
            this.plates(obstacle.split,z,'plate2');
            this.plates(!obstacle.split,entry,'plate1');
        }
    }

    draw(game) {
        const c=this.ctx, {rows}=game.course;
        c.drawImage(this.sky,0,0);
        this.strip(-1.72,1.72,-.22,80,game.rush ? '#df922a' : '#ec6582');
        this.strip(-1.60,1.60,-.22,80,game.rush ? '#ffe6a0' : '#fff5d6');
        this.strip(-.51,-.49,-.22,80,'#ead9bd'); this.strip(.49,.51,-.22,80,'#ead9bd');
        const scroll = game.distance * 4;
        for (let i=0;i<=32;i++) {
            const z=(i-(scroll-Math.floor(scroll)))*.25;
            if (z<-.21 || (i+Math.floor(scroll))%2===0) continue;
            this.strip(-1.72,-1.60,z,z+.24,'#fff3d6');this.strip(1.60,1.72,z,z+.24,'#fff3d6');
        }
        const finish=rows.length-game.distance;
        if(!game.endless && finish<5 && finish>=-.2) {
            for(let i=0;i<12;i++) for(let j=0;j<2;j++)
                this.strip(-1.6+i*3.2/12,-1.6+(i+1)*3.2/12,finish+j*.055,finish+(j+1)*.055,(i+j)%2?'#715168':'#fffdf2');
        }
        // Future labels reflect consecutive doubles along this course.
        let expected=game.power;
        const visible=[];
        for(let i=game.row;i<rows.length && i-game.distance<4.3;i++) {
            const kind=rows[i], z=i-game.distance;
            visible.push({kind,z,power:expected});
            if(kind==='one'||kind==='pair') expected++;
        }
        for(let i=visible.length-1;i>=0;i--) {
            const {kind,z,power}=visible[i];
            if(kind==='one') this.jelly(0,z,power,84);
            else if(kind==='pair') {this.jelly(-1,z,power-1,68);this.jelly(1,z,power-1,68);}
            else if(kind==='fork') this.barrier(0,z);
            else if(kind==='narrow') {this.barrier(-1,z);this.barrier(1,z);}
            else this.drawObstacle(SodaSplit.obstacles[kind],z,i === 0 && game.entered && game.state !== 'retry');
            const lane = game.capLane(game.row + i);
            if (lane != null && (i > 0 || !game.capPassed)) this.bottleCap(lane, z - .5);
        }
        if (game.rush) {
            this.fizzTrail(-game.spread, game.distance);
            if (game.spread > .08) this.fizzTrail(game.spread, game.distance);
        }
        if(game.split || game.spread>.08) {
            const size=96-20*game.spread;
            this.playerJelly(-game.spread,game.power-1,size,game);
            this.playerJelly(game.spread,game.power-1,size,game);
        } else this.playerJelly(0,game.power,102,game);
    }
}

