// Print-style tile illustrations. Cache each symbol at board resolution.
class SnakeDeluxeBoard {
    static size = 15;
    static tile = 40;
    static symbols = new Map();
    static palettes = [
        ['#183c36','#21483d'], ['#20394a','#284352'], ['#294435','#34513d'],
        ['#363d45','#43484d'], ['#253c45','#2e4750'], ['#2f3d50','#38485b'],
        ['#213b36','#27463e'], ['#354043','#424a49'], ['#37343d','#443e46'], ['#353446','#423d50']
    ];

    static symbol(kind) {
        if (this.symbols.has(kind)) return this.symbols.get(kind);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 48;
        const c = canvas.getContext('2d');
        c.scale(2, 2);
        c.lineJoin = 'round';
        c.lineCap = 'round';
        const path = (d, fill, stroke = '#202c28', width = 1.3) => {
            const p = new Path2D(d);
            if (fill) { c.fillStyle = fill; c.fill(p); }
            if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(p); }
        };
        const gold = '#f2be62', white = '#fff0ca', green = '#83baa0', red = '#e57d63';
        switch (kind) {
            case 'coffee':
                path('M15 9 Q23 7 21 13 Q20 16 16 15', null, white, 2);
                path('M4 8 H17 L16 16 Q11 22 5 16 Z', white);
                path('M5 9 Q11 12 16 9', null, '#885435');
                path('M8 6 Q10 4 8 2 M12 6 Q14 4 12 2', null, '#f0c991', 1);
                break;
            case 'disk':
                path('M4 3 H17 L21 7 V21 H4 Z',green);
                path('M8 3 H16 V9 H8 Z',white); path('M7 14 H18 V20 H7 Z',white);
                break;
            case 'flower':
                path('M12 21 V11 M12 19 Q7 19 5 15 Q10 14 12 19',green,'#92ba7b');
                for (let i = 0; i < 5; i++) {
                    c.save(); c.translate(12,9); c.rotate(i * Math.PI * 2 / 5);
                    path('M0 1 C-8 -2 -5 -10 0 -7 C5 -10 7 -2 0 1', '#f3a29c'); c.restore();
                }
                path('M9 9 A3 3 0 1 0 15 9 A3 3 0 1 0 9 9',gold);
                break;
            case 'wrench':
                path('M16 2 Q9 3 11 10 L3 17 Q1 20 4 22 L14 13 Q22 15 22 6 L18 9 L15 6 Z','#c5dce0'); break;
            case 'ticket':
                path('M3 6 H21 V10 Q17 12 21 14 V18 H3 V14 Q7 12 3 10 Z',gold);
                path('M15 8 V16 M7 9 H12 M7 12 H11',null,'#96512e'); break;
            case 'calculator':
                path('M6 2 H18 V22 H6 Z',white); path('M8 5 H16 V9 H8 Z',green);
                path('M8 12 H10 M13 12 H15 M8 15 H10 M13 15 H15 M8 18 H10 M13 18 H15',null,'#585e55',1.7); break;
            case 'chip':
                path('M5 5 H19 V19 H5 Z',green); path('M9 9 H15 V15 H9 Z','#314a41');
                path('M8 2 V5 M12 2 V5 M16 2 V5 M8 19 V22 M12 19 V22 M16 19 V22 M2 8 H5 M2 12 H5 M2 16 H5 M19 8 H22 M19 12 H22 M19 16 H22', null,white); break;
            case 'fish':
                path('M2 12 Q10 1 17 10 L22 6 V18 L17 14 Q10 23 2 12 Z','#9bd1cf');
                path('M7 10 h.4 M11 8 Q14 12 11 16',null,'#335458'); break;
            case 'folder':
                path('M2 6 H9 L12 9 H21 V19 H2 Z',gold); path('M4 8 H17 V16 H4 Z',white);
                path('M2 11 H22 L20 20 H3 Z','#e19b54'); break;
            case 'crown':
                path('M2 6 L8 11 L12 3 L16 11 L22 6 L19 18 H5 Z',gold);
                path('M5 19 H19',null,white,2); path('M10 14 L12 12 L14 14 L12 16 Z',red); break;
            case 'cat':
                path('M3 4 L9 8 Q12 7 15 8 L21 4 L20 15 Q18 22 12 21 Q4 21 3 15 Z','#edaa70');
                path('M6 8 L8 10 M18 8 L16 10 M7 14 L9 13 M15 13 L17 14 M11 16 H13 L12 17 Z',null,'#523b32',1.5); break;
            case 'coin':
                path('M5 12 A7 9 0 1 0 19 12 A7 9 0 1 0 5 12',gold);
                path('M8 12 A4 6 0 1 0 16 12 A4 6 0 1 0 8 12',null,'#ab7035');
                path('M12 8 V16',null,white); break;
            case 'speed': case 'shield': case 'magnet': case 'double': {
                path('M12 1 L23 12 L12 23 L1 12 Z','#307f86','#a9dfdc');
                const marks = {
                    speed:'M13 4 L7 13 H11 L10 20 L17 10 H13 Z',
                    shield:'M12 6 L18 8 Q18 15 12 18 Q6 15 6 8 Z',
                    magnet:'M7 7 V13 Q12 22 17 13 V7 H14 V13 Q12 16 10 13 V7 Z',
                    double:'M7 9 Q8 5 12 7 Q15 9 9 13 L7 16 H14 M16 11 L19 15 M19 11 L16 15'
                };
                path(marks[kind],kind === 'double' ? null : white,white,1.5); break;
            }
        }
        this.symbols.set(kind,canvas);
        return canvas;
    }

    constructor(canvas, courseIndex, walls) {
        const size = SnakeDeluxeBoard.size * SnakeDeluxeBoard.tile;
        canvas.width = canvas.height = size;
        this.ctx = canvas.getContext('2d');
        this.floor = document.createElement('canvas');
        this.floor.width = this.floor.height = size;
        const c = this.floor.getContext('2d');
        const palette = SnakeDeluxeBoard.palettes[courseIndex];
        const tile = SnakeDeluxeBoard.tile;
        for (let row = 0; row < SnakeDeluxeBoard.size; row++) {
            for (let col = 0; col < SnakeDeluxeBoard.size; col++) {
                const x = col * tile, y = row * tile;
                c.fillStyle = palette[(row + col) % 2];
                c.fillRect(x,y,tile,tile);
                c.fillStyle = '#ffffff19';
                c.fillRect(x+2,y+2,2,2);
                if (!walls.has(row * SnakeDeluxeBoard.size + col)) continue;
                c.fillStyle = '#211f22'; c.fillRect(x+1,y+3,38,36);
                c.fillStyle = '#a45a49'; c.fillRect(x+2,y+2,36,32);
                c.fillStyle = '#d59472'; c.fillRect(x+2,y+2,36,3);
                c.fillStyle = '#80493e'; c.fillRect(x+7,y+10,26,15);
                c.fillStyle = '#e2a17c';
                for (let i=0;i<3;i++) c.fillRect(x+10+i*8,y+13,3,9);
            }
        }
    }

    draw(game, fraction = 1) {
        const c = this.ctx, tile = SnakeDeluxeBoard.tile;
        c.drawImage(this.floor,0,0);
        for (const item of game.items) {
            c.drawImage(SnakeDeluxeBoard.symbol(item.kind),item.x*tile+2,item.y*tile+2,tile-4,tile-4);
        }
        const positions = game.snake.map((s,i) => {
            const old = game.previous[i] || s;
            const wrap = Math.abs(old.x-s.x) + Math.abs(old.y-s.y) > 1;
            const f = wrap ? 1 : fraction;
            return {x:(old.x+(s.x-old.x)*f+.5)*tile,y:(old.y+(s.y-old.y)*f+.5)*tile};
        });
        c.lineCap = c.lineJoin = 'round';
        for (const [width,color] of [[27,'#102d26'],[22,game.effects.shield ? '#f4d579':'#94b958'],[7,'#bdd479']]) {
            c.strokeStyle = color; c.lineWidth = width; c.beginPath();
            positions.forEach((p,i) => {
                const last = positions[i-1];
                if (!last || Math.hypot(last.x-p.x,last.y-p.y)>tile*1.6) c.moveTo(p.x,p.y);
                else c.lineTo(p.x,p.y);
            });
            c.stroke();
        }
        const head = positions[0];
        c.save(); c.translate(head.x,head.y); c.rotate(Math.atan2(game.direction.y,game.direction.x));
        c.fillStyle='#f5e6b7'; c.fillRect(-13,-11,6,22);
        c.fillStyle='#da6953'; c.beginPath(); c.moveTo(-10,0); c.lineTo(-18,6); c.lineTo(-12,11); c.closePath(); c.fill();
        c.beginPath(); c.ellipse(2,0,15,12,0,0,2*Math.PI); c.fillStyle='#bad764'; c.fill();
        c.strokeStyle='#233b29'; c.lineWidth=2; c.stroke();
        for (const y of [-6,6]) {
            c.fillStyle='#263529'; c.beginPath(); c.arc(7,y,2.5,0,2*Math.PI); c.fill();
        }
        c.restore();
    }
}
