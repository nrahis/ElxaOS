class OrbitAdders {
    constructor(windowManager) {
        this.windowManager = windowManager;
        this.width = 5;
        this.height = 5;
        this.mode = 'doubles';
        this.fibonacci = [1, 2];
        while (Number.isSafeInteger(this.fibonacci.at(-1) + this.fibonacci.at(-2))) {
            this.fibonacci.push(this.fibonacci.at(-1) + this.fibonacci.at(-2));
        }
    }

    launch() {
        const id = 'orbit-adders-game';
        if (this.windowManager.windows.has(id)) {
            this.windowManager.showWindow(id);
            this.windowManager.focusWindow(id);
            return id;
        }
        const user = elxaOS.loginService?.getCurrentUser()?.username || 'guest';
        this.key = 'elxaOS-orbit-adders:' + user + ':';
        try {
            if (localStorage.getItem(this.key + 'mode') === 'fibonacci') this.mode = 'fibonacci';
        } catch { /* Play in memory when storage is unavailable. */ }
        this.boards = {};
        this.loadMode(this.mode);
        const win = this.windowManager.createWindow(id, 'Orbit Adders', this.interface(), {
            width: '680px', height: '595px', x: '145px', y: '58px'
        });
        this.root = win.querySelector('.oa-game');
        this.lanes = [...this.root.querySelectorAll('.oa-lane')];
        this.root.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button) return;
            if (button.dataset.lane !== undefined) this.drop(Number(button.dataset.lane));
            if (button.dataset.mode && button.dataset.mode !== this.mode) {
                this.loadMode(button.dataset.mode);
                this.save();
                this.render();
            }
            switch (button.dataset.action) {
                case 'undo':
                    if (this.undo) {
                        this.board = this.undo;
                        this.undo = null;
                        this.notice = 'Move undone. Try another lane.';
                        this.save();
                        this.render();
                    }
                    break;
                case 'new':
                    this.confirming = true;
                    this.render();
                    this.root.querySelector('[data-action="cancel"]').focus();
                    break;
                case 'cancel':
                case 'restart':
                    if (button.dataset.action === 'restart') {
                        this.board = this.freshBoard();
                        this.undo = null;
                        this.notice = '';
                        this.save();
                    }
                    this.confirming = false;
                    this.render();
                    this.lanes[0].focus();
                    break;
            }
        });
        this.root.addEventListener('keydown', event => {
            const lane = event.target.closest('.oa-lane');
            if (!lane || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            const step = event.key === 'ArrowLeft' ? -1 : 1;
            this.lanes[(Number(lane.dataset.lane) + step + this.width) % this.width].focus();
        });
        this.render();
        this.lanes[1].focus({ preventScroll: true });
        return id;
    }

    freshBoard() {
        return { lanes: [[], [1], [this.mode === 'doubles' ? 2 : 3], [], []],
            current: 1, next: 1, score: 0, peak: this.mode === 'doubles' ? 2 : 3, chain: [] };
    }

    rank(n) {
        return this.mode === 'doubles' ? Math.log2(n) : this.fibonacci.indexOf(n);
    }

    validTile(n) {
        return Number.isSafeInteger(n) && n > 0 && this.rank(n) >= 0 && Number.isInteger(this.rank(n));
    }

    validBoard(b) {
        return b && Array.isArray(b.lanes) && b.lanes.length === this.width &&
            b.lanes.every(lane => Array.isArray(lane) && lane.length <= this.height &&
                lane.every(n => this.validTile(n) && n <= b.peak)) &&
            [b.current, b.next, b.peak].every(n => this.validTile(n)) &&
            Number.isSafeInteger(b.score) && b.score >= 0 && Array.isArray(b.chain) &&
            b.chain.every(pair => Array.isArray(pair) && pair.length === 2 &&
                pair.every(n => this.validTile(n)) && this.canMerge(...pair));
    }

    loadMode(mode) {
        this.mode = mode;
        let saved = this.boards[mode];
        if (!saved) {
            try { saved = JSON.parse(localStorage.getItem(this.key + mode)); } catch { /* Fresh board. */ }
        }
        this.board = this.validBoard(saved?.board) ? saved.board : this.freshBoard();
        this.best = Math.max(this.board.score, Number.isSafeInteger(saved?.best) ? saved.best : 0);
        this.undo = null;
        this.confirming = false;
        this.notice = '';
    }

    save() {
        const data = { board: this.board, best: this.best };
        this.boards[this.mode] = data;
        try {
            localStorage.setItem(this.key + this.mode, JSON.stringify(data));
            localStorage.setItem(this.key + 'mode', this.mode);
        } catch { /* Keep the active session playable. */ }
    }

    canMerge(a, b) {
        if (!b || !Number.isSafeInteger(a + b)) return false;
        if (this.mode === 'doubles') return a === b;
        return (a === 1 && b === 1) || Math.abs(this.rank(a) - this.rank(b)) === 1;
    }

    drop(col) {
        const b = this.board;
        const lane = b.lanes[col];
        if (this.confirming || lane.length >= this.height) return;
        this.undo = structuredClone(b);
        this.notice = '';
        b.chain = [];
        lane.push(b.current);
        // Only the dropped tile is active. Other columns settle when it takes a neighbor.
        while (true) {
            const row = lane.length - 1;
            const tile = lane[row];
            const match = [[col, row - 1], [col - 1, row], [col + 1, row]]
                .find(([x, y]) => this.canMerge(tile, b.lanes[x]?.[y]));
            if (!match) break;
            const [x, y] = match;
            const [neighbor] = b.lanes[x].splice(y, 1);
            const sum = tile + neighbor;
            lane[lane.length - 1] = sum;
            b.chain.push([tile, neighbor]);
            b.score += sum;
            b.peak = Math.max(b.peak, sum);
        }
        b.current = b.next;
        const roll = Math.random();
        b.next = roll < 0.50 ? 1 : 2;
        if (b.peak >= 8 && roll > 0.85) b.next = this.mode === 'doubles' ? 4 : 3;
        this.best = Math.max(this.best, b.score);
        this.save();
        this.render(col);
    }

    interface() {
        const lanes = Array.from({ length: this.width }, (_, i) =>
            '<button type="button" class="oa-lane" data-lane="' + i + '"></button>').join('');
        return `<section class="oa-game" aria-label="Orbit Adders game">
            <header class="oa-header"><img src="./assets/games/orbit-adders/icon.png" alt="">
                <h1>Orbit <i>Adders</i></h1>
                <div class="oa-scores"><div>Score<strong data-field="score"></strong></div>
                    <div>Best<strong data-field="best"></strong></div></div>
            </header>
            <div class="oa-toolbar"><div class="oa-modes" role="group" aria-label="Merge rule">
                <button data-mode="doubles">Doubles</button><button data-mode="fibonacci">Fibonacci</button>
            </div><div class="oa-actions"><button data-action="undo">Undo</button>
                <button data-action="new">New board</button></div></div>
            <div class="oa-layout"><div class="oa-board-area">
                <div class="oa-board" role="group" aria-label="Drop lanes">${lanes}</div>
                <p class="oa-instruction">Pick a lane to drop your number.</p>
            </div><aside class="oa-panel">
                <div class="oa-dock"><div><h2>Dropping</h2><b data-field="current"></b></div>
                    <div><h2>Up next</h2><b data-field="next"></b></div></div>
                <div class="oa-rule"><h2>Merge rule</h2><p data-field="rule"></p>
                    <small>Checks below, then left, then right.</small></div>
                <div class="oa-log" role="status" aria-live="polite"><h2>Flight log</h2>
                    <div data-field="log"></div></div>
            </aside></div>
            <div class="oa-confirm" hidden role="group" aria-label="Confirm new board">
                <strong>Start a new board?</strong><span>Your best score stays.</span>
                <button data-action="cancel">Keep playing</button><button data-action="restart">Start over</button>
            </div>
        </section>`;
    }

    render(lastCol = -1) {
        const b = this.board;
        const field = name => this.root.querySelector('[data-field="' + name + '"]');
        const setTile = (el, value) => {
            el.textContent = value;
            el.dataset.color = this.rank(value) % 8;
            el.classList.toggle('oa-small-number', String(value).length > 3);
        };
        this.lanes.forEach((button, col) => {
            const lane = b.lanes[col];
            button.setAttribute('aria-disabled', this.confirming || lane.length === this.height);
            button.setAttribute('aria-label', 'Lane ' + (col + 1) + ', ' +
                (lane.length ? 'bottom to top ' + lane.join(', ') : 'empty') +
                (lane.length === this.height ? ', full' : ', drop ' + b.current));
            const cells = document.createDocumentFragment();
            const label = document.createElement('span');
            label.className = 'oa-lane-label';
            label.textContent = '▾ ' + (col + 1);
            cells.append(label);
            for (let row = this.height - 1; row >= 0; row--) {
                const cell = document.createElement('span');
                cell.className = 'oa-cell';
                if (row < lane.length) {
                    setTile(cell, lane[row]);
                    if (col === lastCol && row === lane.length - 1) cell.classList.add('oa-landed');
                }
                cells.append(cell);
            }
            button.replaceChildren(cells);
        });
        field('score').textContent = b.score.toLocaleString();
        field('best').textContent = this.best.toLocaleString();
        setTile(field('current'), b.current);
        setTile(field('next'), b.next);
        field('rule').textContent = this.mode === 'doubles' ? 'Match twins to double them. 4 + 4 = 8.' :
            'Pair neighbors in 1, 2, 3, 5, 8, 13… Two 1s also make 2.';
        const lines = b.chain.map(([a, n]) => a + ' + ' + n + ' = ' + (a + n));
        if (!lines.length) lines.push(b.score || b.lanes.flat().length > 2 ?
            'Ready for the next drop.' : 'Try lane 2 for your first chain.');
        if (this.notice) lines.unshift(this.notice);
        if (b.lanes.every(lane => lane.length === this.height)) {
            lines.unshift(this.undo ? 'Board full! Undo or start a new board.' : 'Board full! Start a new board to play again.');
        }
        field('log').replaceChildren(...lines.map(line => {
            const p = document.createElement('p');
            p.textContent = line;
            return p;
        }));
        this.root.querySelectorAll('[data-mode]').forEach(button =>
            button.setAttribute('aria-pressed', button.dataset.mode === this.mode));
        this.root.querySelector('[data-action="undo"]').disabled = !this.undo || this.confirming;
        this.root.querySelector('.oa-confirm').hidden = !this.confirming;
        for (const group of ['.oa-toolbar', '.oa-layout']) this.root.querySelector(group).inert = this.confirming;
    }
}

