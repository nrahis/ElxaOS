class SodaSplitScene {
    // Keep the exponent as the exact game value, even past floating-point range.
    static label(power, decimalLimit = 29) {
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
    }

    setSky(stage) {
        const c = this.sky.getContext('2d');
        const skies = [
            ['#ffd4b7', '#fff1ce', '#fbacae', '#e67e91', '#dd647f'],
            ['#c1ead2', '#fff4be', '#d0df8e', '#a8c67a', '#79b196'],
            ['#c8d8ff', '#ffe2e9', '#b5b1ec', '#958cc7', '#777ab7'],
            ['#b1b8fc', '#ffeedb', '#e0abdf', '#a58ccc', '#766eb1']
        ];
        const [top, bottom, far, near, sprinkles] = skies[stage];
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
        const label = SodaSplitScene.label(power, 19);
        c.font='900 '+(label.length >= 4 ? 26 : label.length === 3 ? 33 : 44)+'px Trebuchet MS, sans-serif';
        c.fillText(label,56,87,75);
        c.fillStyle='#483448'; c.beginPath(); c.arc(39,106,3.3,0,Math.PI*2); c.arc(70,106,3.3,0,Math.PI*2); c.fill();
        c.strokeStyle='#483448'; c.lineWidth=2.5; c.beginPath(); c.arc(55,105,5,0.15,Math.PI-.15); c.stroke();
        c.restore();
        if (this.sprites.size >= 24) this.sprites.delete(this.sprites.keys().next().value);
        this.sprites.set(power,img); return img;
    }

    jelly(lane,z,power,size,pulse=0,squash=0) {
        const c=this.ctx, p=this.point(lane,z), w=size*p.scale;
        c.fillStyle='#79587038'; c.beginPath(); c.ellipse(p.x,p.y,w*.55,w*.13,0,0,Math.PI*2); c.fill();
        if (this.reducedMotion.matches) squash = 0;
        else squash += Math.sin(pulse*Math.PI*2)*pulse*.13;
        const h=w*(1-squash);
        c.drawImage(this.cube(power),p.x-w*(1+squash)/2,p.y-h+3*p.scale,w*(1+squash),h);
    }

    playerJelly(lane, power, size, game) {
        if (!game.mergeTime || this.reducedMotion.matches) {
            this.jelly(lane, 0, power, size, game.bounce);
            return;
        }
        const elapsed = 0.42 - game.mergeTime;
        if (elapsed < 0.14) {
            // The two original faces meet before the doubled number appears.
            const t = elapsed / 0.14;
            const gap = size / 151 * 0.33 * (1 - t);
            const small = size * (0.74 + 0.08 * t);
            this.jelly(lane - gap, 0, power - 1, small, 0, 0.16 * t);
            this.jelly(lane + gap, 0, power - 1, small, 0, 0.16 * t);
        } else {
            const t = (elapsed - 0.14) / 0.28;
            const squash = 0.28 * Math.cos(t * Math.PI * 2) * (1 - t) ** 2;
            this.jelly(lane, 0, power, size, 0, squash);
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

    draw(game) {
        const c=this.ctx, {rows}=game.course;
        c.drawImage(this.sky,0,0);
        this.strip(-1.72,1.72,-.22,80,'#ec6582');
        this.strip(-1.60,1.60,-.22,80,'#fff5d6');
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
            else {this.barrier(-1,z);this.barrier(1,z);}
        }
        if(game.split || game.spread>.08) {
            const size=96-20*game.spread;
            this.playerJelly(-game.spread,game.power-1,size,game);
            this.playerJelly(game.spread,game.power-1,size,game);
        } else this.playerJelly(0,game.power,102,game);
    }
}

