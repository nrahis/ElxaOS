// Classic Snake — Sssteam edition
class SnakeGame {
    constructor(windowManager, gameData = {}) {
        this.windowManager = windowManager;
        const size = Number(gameData.boardSize);
        this.boardSize = Number.isInteger(size) && size >= 2 && size <= 100 ? size : 20;
        this.speed = Number(gameData.speed) > 0 ? Number(gameData.speed) : 150;
        this.cell = 16;
        this.recordKey = 'elxaOS-snake-highscore';
        this.directions = {
            up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
            left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
        };
        this.keys = new Map(Object.entries({
            arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
            arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right'
        }));
    }

    launch(programInfo) {
        this.id = `snake-${programInfo.id}-${Date.now()}`;
        this.win = this.windowManager.createWindow(this.id, `🐍 ${programInfo.name}`, `
            <section class="cs-game" aria-label="Classic Snake">
                <div class="cs-cabinet">
                    <div class="cs-stage">
                        <div class="cs-board">
                            <canvas tabindex="-1" aria-label="Snake playfield. Use the arrow keys, WASD, or swipe to steer."></canvas>
                            <div class="cs-card">
                                <h2 aria-live="polite"></h2>
                                <p></p>
                                <label class="cs-pace">Starting speed
                                    <select>
                                        <option value="1.5">Relaxed</option>
                                        <option value="1" selected>Classic</option>
                                        <option value="0.7">Quick</option>
                                    </select>
                                </label>
                                <button data-action="primary"></button>
                                <button data-action="menu" hidden>Title screen</button>
                            </div>
                        </div>
                    </div>
                    <aside class="cs-panel">
                        <img class="cs-cover" src="assets/interwebs/sssteam/images/classic-snake/hero.webp" alt="Classic Snake">
                        <dl class="cs-display">
                            <div class="cs-main-score"><dt>Score</dt><dd data-score></dd></div>
                            <div><dt>Best</dt><dd data-best></dd></div>
                            <div><dt>Moves/sec</dt><dd data-pace></dd></div>
                        </dl>
                        <div class="cs-pad" aria-label="Steering controls">
                            ${Object.entries({ up: '▲', left: '◀', down: '▼', right: '▶' }).map(([dir, icon]) =>
                                `<button data-dir="${dir}" aria-label="Turn ${dir}">${icon}</button>`).join('')}
                        </div>
                        <div class="cs-switches">
                            <button data-action="pause">Pause</button>
                            <button data-action="restart">Restart</button>
                        </div>
                    </aside>
                    <footer class="cs-legend"><span><b>Arrows / WASD</b> steer</span><span><b>Space</b> pause</span><span><b>R</b> restart</span><span class="cs-touch-hint">Swipe the board to steer</span></footer>
                </div>
            </section>`, { width: 718, height: 524, x: 145, y: 70, storeApp: true });
        this.root = this.win.querySelector('.cs-game');
        this.canvas = this.root.querySelector('canvas');
        this.canvas.width = this.canvas.height = this.boardSize * this.cell;
        this.ctx = this.canvas.getContext('2d');
        this.field = this.drawField();
        this.card = this.root.querySelector('.cs-card');
        this.pacePicker = this.card.querySelector('select');
        this.primary = this.card.querySelector('[data-action="primary"]');
        this.bindControls();
        this.showTitle();
        return this.id;
    }

    bindControls() {
        this.pacePicker.addEventListener('change', () => {
            if (this.state === 'ready') {
                this.delay = this.startingDelay;
                this.updateScore();
            }
        });
        this.root.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button) return;
            if (button.dataset.dir) {
                this.turn(button.dataset.dir);
                this.canvas.focus({ preventScroll: true });
            } else if (button.dataset.action === 'menu') {
                this.showTitle();
            } else if (button.dataset.action === 'pause' || (button === this.primary && this.state === 'paused')) {
                if (this.state === 'paused') this.play();
                else this.pause();
            } else {
                this.start();
            }
        });
        let origin;
        this.canvas.addEventListener('pointerdown', event => {
            if (this.state !== 'playing' || !event.isPrimary || event.button !== 0) return;
            origin = { x: event.clientX, y: event.clientY };
            this.canvas.setPointerCapture(event.pointerId);
        });
        this.canvas.addEventListener('pointerup', event => {
            if (!origin || !event.isPrimary) return;
            const dx = event.clientX - origin.x;
            const dy = event.clientY - origin.y;
            origin = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
            this.turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
        });
        this.canvas.addEventListener('lostpointercapture', () => { origin = null; });

        const listeners = new AbortController();
        const options = { signal: listeners.signal };
        document.addEventListener('keydown', event => {
            if (this.windowManager.activeWindow !== this.id || this.win.style.display === 'none' ||
                event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented ||
                event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
            if (event.target !== document.body && !this.win.contains(event.target)) return;
            const key = event.key.toLowerCase();
            if (this.state === 'playing' && this.keys.has(key)) {
                event.preventDefault();
                if (!event.repeat) this.turn(this.keys.get(key));
            } else if (key === ' ' && ['playing', 'paused'].includes(this.state) && !event.target.closest?.('button')) {
                event.preventDefault();
                if (!event.repeat) this.state === 'playing' ? this.pause() : this.play();
            } else if (key === 'r' && this.state !== 'ready' && !event.repeat) {
                event.preventDefault();
                this.start();
            }
        }, options);
        window.addEventListener('blur', () => this.pause(), options);
        document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); }, options);
        const observer = new MutationObserver(() => {
            if (this.windowManager.activeWindow !== this.id || this.win.style.display === 'none') this.pause();
        });
        observer.observe(this.win, { attributes: true, attributeFilter: ['style', 'class'] });
        this.onClose = ({ id }) => {
            if (id !== this.id) return;
            clearTimeout(this.timer);
            listeners.abort();
            observer.disconnect();
            elxaOS.eventBus.off('window.closed', this.onClose);
        };
        elxaOS.eventBus.on('window.closed', this.onClose);
    }

    get startingDelay() {
        return Math.max(1, Math.round(this.speed * Number(this.pacePicker.value)));
    }

    reset() {
        clearTimeout(this.timer);
        const center = Math.floor(this.boardSize / 2);
        this.snake = Array.from({ length: Math.min(center + 1, 3) }, (_, i) => ({ x: center - i, y: center }));
        this.direction = this.directions.right;
        this.turns = [];
        this.score = 0;
        this.delay = this.startingDelay;
        this.best = Number(localStorage.getItem(this.recordKey)) || 0;
    }

    showTitle() {
        this.reset();
        if (this.boardSize >= 14) {
            // A curled snake on the title screen leaves the lower half for the start prompt.
            const x = Math.floor(this.boardSize / 2) + 2;
            const y = Math.floor(this.boardSize / 3);
            this.snake = [[0,0],[-1,0],[-2,0],[-2,-1],[-3,-1],[-4,-1],[-4,0],[-4,1],[-5,1],[-6,1],[-6,0]]
                .map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
            this.food = { x: x + 2, y };
        } else {
            this.placeApple();
        }
        this.setState('ready', 'Ready to play?', 'Eat the apples. Mind the walls and your tail.', 'Start game');
        this.updateScore();
        this.draw();
        this.primary.focus({ preventScroll: true });
    }

    start() {
        this.reset();
        this.placeApple();
        this.updateScore();
        this.draw();
        this.play();
    }

    play() {
        this.setState('playing');
        this.canvas.focus({ preventScroll: true });
        this.scheduleMove(Math.max(450, this.delay));
    }

    pause() {
        if (this.state !== 'playing') return;
        clearTimeout(this.timer);
        this.turns.length = 0;
        this.setState('paused', 'Paused', 'Your apple can wait.', 'Resume game');
    }

    setState(state, title = '', hint = '', action = '') {
        this.state = state;
        this.root.dataset.state = state;
        this.card.hidden = state === 'playing';
        this.pacePicker.parentElement.hidden = state !== 'ready' && state !== 'over';
        this.card.querySelector('h2').textContent = title;
        this.card.querySelector('p').textContent = hint;
        this.primary.textContent = action;
        this.card.querySelector('[data-action="menu"]').hidden = state !== 'over';
        const pause = this.root.querySelector('[data-action="pause"]');
        pause.textContent = state === 'paused' ? 'Resume' : 'Pause';
        pause.disabled = state !== 'playing' && state !== 'paused';
        this.root.querySelector('[data-action="restart"]').disabled = state === 'ready';
        this.root.querySelectorAll('[data-dir]').forEach(button => { button.disabled = state !== 'playing'; });
    }

    turn(name) {
        if (this.state !== 'playing' || this.turns.length >= 2) return;
        const last = this.turns.at(-1) || this.direction;
        const next = this.directions[name];
        if (last.x * next.x + last.y * next.y === 0) this.turns.push(next);
    }

    scheduleMove(delay) {
        this.timer = setTimeout(() => {
            this.advance();
            if (this.state === 'playing') this.scheduleMove(this.delay);
        }, delay);
    }

    advance() {
        this.direction = this.turns.shift() || this.direction;
        const head = { x: this.snake[0].x + this.direction.x, y: this.snake[0].y + this.direction.y };
        if (head.x < 0 || head.y < 0 || head.x >= this.boardSize || head.y >= this.boardSize) {
            this.finish('Hit the wall');
            return;
        }
        const eating = head.x === this.food.x && head.y === this.food.y;
        const occupied = this.snake.length - (eating ? 0 : 1);
        if (this.snake.some((part, i) => i < occupied && part.x === head.x && part.y === head.y)) {
            this.finish('Tangled up!');
            return;
        }
        if (!eating) this.snake.pop();
        this.snake.unshift(head);
        if (eating) {
            this.score += 10;
            if (this.score % 50 === 0 && this.delay > 80) this.delay = Math.max(80, this.delay - 10);
            this.placeApple();
            this.updateScore();
        }
        this.draw();
        if (!this.food) this.finish('Orchard cleared!');
    }

    placeApple() {
        const cells = this.boardSize ** 2;
        const occupied = new Set(this.snake.map(p => p.y * this.boardSize + p.x));
        let choice = Math.floor(Math.random() * (cells - occupied.size));
        this.food = null;
        for (let i = 0; i < cells && occupied.size < cells; i++) {
            if (occupied.has(i)) continue;
            if (choice-- === 0) {
                this.food = { x: i % this.boardSize, y: Math.floor(i / this.boardSize) };
                return;
            }
        }
    }

    finish(title) {
        this.best = Math.max(this.best, Number(localStorage.getItem(this.recordKey)) || 0);
        const record = this.score > this.best;
        if (record) {
            this.best = this.score;
            localStorage.setItem(this.recordKey, String(this.best));
        }
        this.updateScore();
        this.setState('over', title, `${record ? 'New best' : 'Final score'} · ${this.score} points`, 'Play again');
        this.primary.focus({ preventScroll: true });
    }

    updateScore() {
        this.root.querySelector('[data-score]').textContent = String(this.score).padStart(3, '0');
        this.root.querySelector('[data-best]').textContent = this.best;
        this.root.querySelector('[data-pace]').textContent = (1000 / this.delay).toFixed(1);
    }

    drawField() {
        const field = document.createElement('canvas');
        field.width = field.height = this.canvas.width;
        const ctx = field.getContext('2d');
        const s = this.cell;
        ctx.fillStyle = '#204b37';
        ctx.fillRect(0, 0, field.width, field.height);
        for (let y = 0; y < this.boardSize; y++) {
            for (let x = 0; x < this.boardSize; x++) {
                if ((x + y) % 2) {
                    ctx.fillStyle = '#234f39';
                    ctx.fillRect(x * s, y * s, s, s);
                }
                if ((x * 7 + y * 13) % 31 === 4) {
                    ctx.fillStyle = '#315c40';
                    ctx.fillRect(x * s + 5, y * s + 9, 2, 2);
                    ctx.fillRect(x * s + 7, y * s + 7, 1, 3);
                }
            }
        }
        return field;
    }

    draw() {
        const ctx = this.ctx;
        const s = this.cell;
        ctx.drawImage(this.field, 0, 0);
        // Two stepped strokes make one continuous body around corners.
        ctx.beginPath();
        this.snake.forEach(({ x, y }, i) => {
            if (i === 0) ctx.moveTo(x * s + 8, y * s + 8);
            else ctx.lineTo(x * s + 8, y * s + 8);
        });
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        for (const [width, color] of [[12, '#102f23'], [9, '#b4da47']]) {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.stroke();
        }
        for (let i = 1; i < this.snake.length; i++) {
            const { x, y } = this.snake[i];
            ctx.fillStyle = i % 3 === 0 ? '#eef1a1' : '#80a63f';
            ctx.fillRect(x * s + 5, y * s + 5, 4, 2);
            ctx.fillRect(x * s + 8, y * s + 7, 2, 2);
        }
        const tail = this.snake.at(-1), neighbor = this.snake.at(-2);
        if (neighbor) {
            ctx.drawImage(this.field, tail.x * s, tail.y * s, s, s, tail.x * s, tail.y * s, s, s);
            ctx.save();
            ctx.translate(tail.x * s + 8, tail.y * s + 8);
            ctx.rotate(Math.atan2(tail.y - neighbor.y, tail.x - neighbor.x));
            ctx.fillStyle = '#132f24';
            ctx.fillRect(-8, -6, 6, 12);
            ctx.fillRect(-2, -4, 5, 8);
            ctx.fillRect(3, -2, 4, 4);
            ctx.fillStyle = '#b4da47';
            ctx.fillRect(-8, -4, 6, 8);
            ctx.fillRect(-2, -2, 6, 4);
            ctx.fillRect(4, -1, 3, 2);
            ctx.restore();
        }
        const head = this.snake[0];
        ctx.save();
        ctx.translate(head.x * s + 8, head.y * s + 8);
        ctx.rotate(Math.atan2(this.direction.y, this.direction.x));
        ctx.fillStyle = '#102f23';
        ctx.fillRect(-7, -7, 12, 14);
        ctx.fillRect(4, -4, 4, 9);
        ctx.fillStyle = '#d4ec62';
        ctx.fillRect(-6, -6, 11, 12);
        ctx.fillRect(3, -3, 4, 7);
        ctx.fillStyle = '#fcf3bc';
        ctx.fillRect(-1, -7, 6, 5);
        ctx.fillRect(-1, 2, 6, 5);
        ctx.fillStyle = '#15392a';
        ctx.fillRect(2, -6, 3, 3);
        ctx.fillRect(2, 3, 3, 3);
        ctx.fillStyle = '#fa896a';
        ctx.fillRect(6, 0, 3, 1);
        ctx.restore();
        if (!this.food) return;
        const x = this.food.x * s, y = this.food.y * s;
        ctx.fillStyle = '#132f24';
        ctx.fillRect(x + 1, y + 5, 14, 7);
        ctx.fillRect(x + 3, y + 4, 10, 10);
        ctx.fillRect(x + 5, y + 13, 6, 2);
        ctx.fillStyle = '#b93634';
        ctx.fillRect(x + 2, y + 6, 12, 6);
        ctx.fillRect(x + 4, y + 5, 8, 9);
        ctx.fillStyle = '#f15638';
        ctx.fillRect(x + 2, y + 6, 10, 5);
        ctx.fillRect(x + 4, y + 5, 7, 8);
        ctx.fillStyle = '#ffc99a';
        ctx.fillRect(x + 4, y + 6, 2, 3);
        ctx.fillStyle = '#a8d14b';
        ctx.fillRect(x + 8, y + 2, 2, 3);
        ctx.fillRect(x + 10, y + 1, 3, 2);
    }
}
