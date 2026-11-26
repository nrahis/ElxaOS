// The desktop uses native image cursors. Nothing tracks the mouse outside the editor.
class CursorTheme {
    static size = 24;
    static roles = ['normal', 'link', 'text'];
    static colors = [null, '#192b33', '#ffffff', '#ffd454', '#df7927', '#f18da7', '#c64d65',
        '#a93d35', '#78503f', '#81904b', '#3f9f86', '#6fd6c6', '#5198d0', '#385898', '#986ab5', '#b7c7ce'];

    constructor(bus) {
        this.user = null;
        bus.on('login.success', ({user}) => this.switchUser(user));
        bus.on('login.guest', () => this.switchUser('guest'));
        bus.on('login.logout', () => this.switchUser(null));
    }

    switchUser(user) {
        this.user = user;
        let applied = null;
        try {
            if (user) applied = this.read().applied;
        } catch (error) {
            console.warn('Could not load saved cursors.', error);
        }
        this.display(applied);
    }

    read() {
        if (!this.user) throw new Error('Sign in to save cursors.');
        const raw = localStorage.getItem('elxaOS-cursor-workshop:' + this.user);
        return raw ? JSON.parse(raw) : {sets: [], applied: null};
    }

    write(state) {
        if (!this.user) throw new Error('Sign in to save cursors.');
        localStorage.setItem('elxaOS-cursor-workshop:' + this.user, JSON.stringify(state));
    }

    static blank() {
        return {pixels: '0'.repeat(this.size ** 2), x: 0, y: 0};
    }

    static duck() {
        const rows = [
            '......11111', '.....1333331', '....133233331', '....133313331',
            '..11133333331', '1444433333331', '.14443333331', '...111333331',
            '.....133333311.....11', '.....1333333331111131', '....13333333333333331',
            '....13333333333333331', '....1333334443333331', '.....13333333433331',
            '......133333333331', '.......1111111111'
        ];
        const pixels = [...this.blank().pixels];
        rows.forEach((row, y) => [...row].forEach((c, x) => {
            if (c !== '.') pixels[(y + 3) * this.size + x + 1] = c;
        }));
        return {pixels: pixels.join(''), x: 1, y: 8};
    }

    static valid(drawing) {
        return drawing && typeof drawing.pixels === 'string' && drawing.pixels.length === this.size ** 2
            && /^[0-9a-f]+$/.test(drawing.pixels) && /[1-9a-f]/.test(drawing.pixels)
            && [drawing.x, drawing.y].every(n => Number.isInteger(n) && n >= 0 && n < this.size);
    }

    static paint(canvas, drawing) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, this.size, this.size);
        for (let i = 0; i < drawing.pixels.length; i++) {
            if (drawing.pixels[i] === '0') continue;
            ctx.fillStyle = this.colors[parseInt(drawing.pixels[i], 16)];
            ctx.fillRect(i % this.size, Math.floor(i / this.size), 1, 1);
        }
    }

    static cursors(roles) {
        const values = {};
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = this.size;
        for (const role of this.roles) {
            const drawing = roles?.[role];
            if (this.valid(drawing)) {
                this.paint(canvas, drawing);
                values[role] = 'url("' + canvas.toDataURL() + '") ' + drawing.x + ' ' + drawing.y;
            }
        }
        return values;
    }

    display(set) {
        const root = document.documentElement;
        const values = set ? CursorTheme.cursors(set.roles) : {};
        root.classList.toggle('cw-custom', Boolean(values.normal));
        for (const role of CursorTheme.roles) {
            const value = values[role] || values.normal;
            if (value) root.style.setProperty('--cw-' + role, value);
            else root.style.removeProperty('--cw-' + role);
        }
    }
}
