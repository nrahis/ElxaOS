// Chess for Learners · ElxaOS
class ChessGame {
    constructor(windowManager, gameData = {}) {
        this.windowManager = windowManager;
        this.difficulty = gameData.difficulty || 'easy';
        this.playerColor = 'w';
        this.boardTheme = 'wood';
        this.themes = {
            wood: ['Walnut', '#ead2a3', '#a47753'],
            classic: ['Garden', '#e2e3bd', '#7c997c'],
            mist: ['Mist', '#ece5d7', '#adb8ad'],
            steel: ['Steel', '#dce2de', '#8a9ead'],
            midnight: ['Midnight', '#dad9c7', '#637389'],
            amber: ['Amber', '#f1d293', '#b47660']
        };
        this.pieces = {
            p: ['Pawn', 1, 'Moves one square forward, or two from its starting square. Captures one square diagonally forward.'],
            n: ['Knight', 3, 'Moves two squares in one direction and one to the side. It can jump over other pieces.'],
            b: ['Bishop', 3, 'Slides diagonally until a piece blocks its path. A bishop always stays on its starting color.'],
            r: ['Rook', 5, 'Slides any distance along a rank or file. Leave the path clear between the rook and its destination.'],
            q: ['Queen', 9, 'Slides any distance horizontally, vertically, or diagonally along a clear path.'],
            k: ['King', 0, 'Moves one square in any direction. Its destination must be safe from enemy attacks.']
        };
        this.onClose = ({ id }) => {
            if (id !== this.windowId) return;
            this.cancelReply();
            elxaOS.eventBus.off('window.closed', this.onClose);
        };
    }

    launch() {
        this.windowId = `chess-${Date.now()}`;
        const win = this.windowManager.createWindow(this.windowId, '♟ Chess for Learners',
            '<section class="chess-container" aria-label="Chess for Learners"></section>',
            { width: '724px', height: '562px', x: '120px', y: '60px' });
        this.container = win.querySelector('.chess-container');
        elxaOS.eventBus.on('window.closed', this.onClose);
        this.showCover();
        return this.windowId;
    }

    showCover() {
        this.cancelReply();
        this.container.innerHTML = `<div class="chess-cover">
            <h1>Chess <em>for Learners</em></h1>
            <button class="chess-primary">Set up a game <span aria-hidden="true">→</span></button>
        </div>`;
        this.container.querySelector('.chess-cover').onclick = () => this.showOptions();
    }

    showOptions() {
        this.cancelReply();
        const choice = (key, value, text, active) =>
            `<button type="button" data-${key}="${value}" aria-pressed="${active}">${text}</button>`;
        this.container.innerHTML = `<div class="chess-setup">
            <div class="chess-setup-art" aria-hidden="true"></div>
            <div class="chess-setup-form">
                <h2>Set up a game</h2>
                <fieldset><legend>Difficulty</legend><div class="chess-choices">
                    ${['easy','medium','hard'].map(d => choice('difficulty', d, d, this.difficulty === d)).join('')}
                </div></fieldset>
                <fieldset><legend>Play as</legend><div class="chess-choices">
                    ${choice('side','w','White',this.playerColor === 'w')}${choice('side','b','Black',this.playerColor === 'b')}
                </div></fieldset>
                <fieldset><legend>Board <span class="chess-theme-name">${this.themes[this.boardTheme][0]}</span></legend>
                    <div class="chess-swatches">${Object.entries(this.themes).map(([key,[name,light,dark]]) =>
                        `<button data-theme="${key}" aria-label="${name}" title="${name}" aria-pressed="${key === this.boardTheme}"
                            style="--light:${light};--dark:${dark}"></button>`).join('')}</div>
                </fieldset>
                <button class="chess-primary">Play chess <span aria-hidden="true">→</span></button>
            </div></div>`;
        this.container.querySelector('.chess-setup-form').onclick = ({ target }) => {
            const btn = target.closest('button');
            if (!btn) return;
            if (btn.matches('.chess-primary')) return this.startGame();
            if (btn.dataset.difficulty) this.difficulty = btn.dataset.difficulty;
            if (btn.dataset.side) this.playerColor = btn.dataset.side;
            if (btn.dataset.theme) {
                this.boardTheme = btn.dataset.theme;
                this.container.querySelector('.chess-theme-name').textContent = this.themes[this.boardTheme][0];
            }
            btn.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === btn));
        };
    }

    pieceImage(color, type) {
        return `assets/games/chess/club/${color.toUpperCase()}_${this.pieces[type][0]}.webp`;
    }

    startGame() {
        this.cancelReply();
        this.chess = new Chess();
        this.initialFen = this.chess.fen();
        this.moves = [];
        this.clearSelection();
        const white = this.playerColor === 'w';
        const files = white ? 'abcdefgh' : 'hgfedcba';
        const ranks = white ? '87654321' : '12345678';
        const labels = s => Array.from(s, x => `<span>${x}</span>`).join('');
        const squares = Array.from(ranks, rank => Array.from(files, file => {
            const dark = ('abcdefgh'.indexOf(file) + Number(rank)) % 2 === 1;
            const sq = file + rank;
            return `<button class="chess-square ${dark ? 'dark' : 'light'}" data-square="${sq}" tabindex="${sq === (white ? 'e2' : 'e7') ? 0 : -1}"></button>`;
        }).join('')).join('');
        this.container.innerHTML = `<div class="chess-playing">
            <header><strong>Chess <i>for Learners</i></strong><span class="chess-turn" role="status"></span></header>
            <div class="chess-table">
                <div class="chess-board-space"><div class="chess-frame">
                    <div class="chess-ranks">${labels(ranks)}</div>
                    <div class="chess-board" role="group" aria-label="Chessboard">${squares}</div>
                    <div class="chess-files">${labels(files)}</div>
                </div></div>
                <aside class="chess-notebook">
                    <section class="chess-coach" aria-label="Chess coach">
                        <span class="chess-coach-portrait" aria-hidden="true"></span>
                        <div><strong>Chess coach</strong>
                            <button type="button" data-action="hint" aria-expanded="false">Ask for a hint</button>
                        </div>
                        <div class="chess-coach-note" role="status" aria-live="polite"></div>
                    </section>
                    <section class="chess-guide"><h3>Piece guide</h3>
                        <div class="chess-guide-piece"></div>
                        <p class="chess-guide-desc"></p><p class="chess-guide-hint"></p>
                    </section>
                    <section class="chess-captures"><h3>Captures</h3>
                        ${[['you','Yours'],['opponent','Opponent’s']].map(([id,name]) =>
                            `<div class="chess-tray" data-tray="${id}"><strong>${name}</strong><b></b><div></div></div>`).join('')}
                    </section>
                </aside>
            </div>
            <footer><button data-action="undo">↶ Undo</button>
                <button data-action="theme" title="Cycle board colors"></button>
                <button data-action="new">New game</button></footer>
        </div>`;
        this.applyTheme();
        this.container.querySelector('[data-action="hint"]').onclick = () => this.toggleCoachHint();
        const board = this.container.querySelector('.chess-board');
        board.onclick = e => {
            const square = e.target.closest('[data-square]');
            if (square) this.handleSquare(square.dataset.square);
        };
        board.onmouseover = board.onfocusin = e => {
            const square = e.target.closest('[data-square]');
            if (square) this.showGuide(this.selected || square.dataset.square);
        };
        board.onmouseleave = () => this.showGuide(this.selected);
        board.onkeydown = e => {
            const offsets = { ArrowRight: [1,0], ArrowLeft: [-1,0], ArrowUp: [0,-1], ArrowDown: [0,1] };
            const delta = offsets[e.key];
            const index = Array.prototype.indexOf.call(board.children, e.target);
            if (!delta || index < 0) return;
            e.preventDefault();
            const file = index % 8 + delta[0], rank = Math.floor(index / 8) + delta[1];
            if (file >= 0 && file < 8 && rank >= 0 && rank < 8) board.children[rank * 8 + file].focus();
        };
        board.addEventListener('focusin', e => {
            const old = board.querySelector('[tabindex="0"]');
            if (old) old.tabIndex = -1;
            e.target.tabIndex = 0;
        });
        this.container.querySelector('footer').onclick = e => {
            switch (e.target.closest('button')?.dataset.action) {
                case 'undo': this.undoMove(); break;
                case 'theme': {
                    const keys = Object.keys(this.themes);
                    this.boardTheme = keys[(keys.indexOf(this.boardTheme) + 1) % keys.length];
                    this.applyTheme();
                    break;
                }
                case 'new': this.showOptions(); break;
            }
        };
        this.renderPosition();
        if (!white) this.requestReply();
    }

    applyTheme() {
        const [name, light, dark] = this.themes[this.boardTheme];
        this.container.style.setProperty('--light', light);
        this.container.style.setProperty('--dark', dark);
        this.container.querySelector('[data-action="theme"]').textContent = `Board · ${name}`;
    }

    clearSelection() {
        this.selected = null;
        this.legal = [];
    }

    handleSquare(square) {
        if (this.chess.turn() !== this.playerColor || this.container.querySelector('.chess-overlay')) return;
        const move = this.legal.find(m => m.to === square);
        if (move?.promotion) return this.showPromotion(move);
        if (move) return this.playMove(move);
        const piece = this.chess.get(square);
        if (piece?.color === this.playerColor && this.selected !== square) {
            this.selected = square;
            this.legal = this.chess.moves({ square, verbose: true });
        } else {
            this.clearSelection();
        }
        this.markSquares();
        this.showGuide(this.selected || square);
    }

    markSquares() {
        const last = this.moves.at(-1);
        for (const square of this.container.querySelectorAll('.chess-square')) {
            const name = square.dataset.square;
            const move = this.legal.find(m => m.to === name);
            square.classList.toggle('selected', name === this.selected);
            square.classList.toggle('last', name === last?.from || name === last?.to);
            square.classList.toggle('legal', !!move && !move.captured);
            square.classList.toggle('capture', !!move?.captured);
        }
    }

    renderPosition() {
        const check = this.chess.in_check();
        const turn = this.chess.turn();
        this.hintMove = null;
        this.displayCoachHint(false);
        for (const square of this.container.querySelectorAll('.chess-square')) {
            const name = square.dataset.square;
            const piece = this.chess.get(name);
            const key = piece ? piece.color + piece.type : '';
            if (square.dataset.piece !== key) {
                square.dataset.piece = key;
                const label = piece ? `${piece.color === 'w' ? 'White' : 'Black'} ${this.pieces[piece.type][0]}` : 'empty';
                square.setAttribute('aria-label', `${name}, ${label}`);
                square.innerHTML = piece ? `<img alt="" draggable="false" src="${this.pieceImage(piece.color,piece.type)}">` : '';
            }
            square.classList.toggle('check', check && piece?.type === 'k' && piece.color === turn);
        }
        this.markSquares();
        const last = this.moves.at(-1);
        const turnText = turn === this.playerColor ? 'Your move' : 'Computer’s move';
        const status = this.container.querySelector('.chess-turn');
        status.textContent = `${check ? 'Check · ' : ''}${turnText} · ${turn === 'w' ? 'White' : 'Black'}`;
        if (last) status.title = `Last move: ${last.from} → ${last.to} (${last.san})`;
        else status.removeAttribute('title');
        this.container.querySelector('[data-action="undo"]').disabled = !this.moves.some(m => m.color === this.playerColor);
        this.showGuide(this.selected);
        this.renderCaptures();
    }

    showGuide(square) {
        const piece = square && this.chess.get(square);
        const panel = this.container.querySelector('.chess-guide');
        const key = piece ? piece.color + piece.type : '';
        if (panel.dataset.piece !== key) {
            panel.dataset.piece = key;
            const heading = panel.querySelector('.chess-guide-piece');
            const desc = panel.querySelector('.chess-guide-desc');
            if (piece) {
                const [name, value, rule] = this.pieces[piece.type];
                heading.innerHTML = `<img alt="" src="${this.pieceImage(piece.color,piece.type)}"><div><strong>${name}</strong><small>${value ? value + (value === 1 ? ' point' : ' points') : 'Protect your king'}</small></div>`;
                desc.textContent = rule;
            } else {
                heading.innerHTML = '';
                desc.textContent = 'Select a piece to see how it moves. Dots mark open squares and rings mark captures.';
            }
        }
        let hint = '';
        if (this.selected && !this.legal.length) hint = 'This piece has no legal moves right now.';
        else if (this.legal.some(m => /[kq]/.test(m.flags))) hint = 'To castle, move your king two squares toward the rook.';
        else if (this.legal.some(m => m.flags.includes('e'))) hint = 'En passant is available. Capture the passing pawn diagonally.';
        else if (this.chess.in_check()) hint = 'The next move must get the king out of check.';
        panel.querySelector('.chess-guide-hint').textContent = hint;
    }

    renderCaptures() {
        const totals = { w: 0, b: 0 };
        for (const row of this.chess.board()) {
            for (const p of row) if (p) totals[p.color] += this.pieces[p.type][1];
        }
        for (const tray of this.container.querySelectorAll('.chess-tray')) {
            const yours = tray.dataset.tray === 'you';
            const color = yours ? this.playerColor : (this.playerColor === 'w' ? 'b' : 'w');
            const other = color === 'w' ? 'b' : 'w';
            const taken = this.moves.filter(m => m.color === color && m.captured);
            const lead = totals[color] - totals[other];
            tray.querySelector('b').textContent = lead > 0 ? `+${lead}` : '';
            tray.querySelector('b').title = 'Material advantage on the board';
            tray.querySelector('div').innerHTML = taken.map(m =>
                `<img src="${this.pieceImage(other,m.captured)}" alt="${this.pieces[m.captured][0]}">`).join('') || '—';
        }
    }

    playMove(move) {
        const result = this.chess.move(move);
        if (!result) return;
        if (this.job) this.cancelReply();
        this.moves.push(result);
        this.clearSelection();
        this.renderPosition();
        if (this.chess.game_over()) this.showResult();
        else if (this.chess.turn() !== this.playerColor) this.requestReply();
    }

    undoMove() {
        if (!this.moves.some(m => m.color === this.playerColor)) return;
        this.cancelReply();
        let undone;
        do {
            undone = this.chess.undo();
            this.moves.pop();
        } while (undone.color !== this.playerColor);
        this.clearSelection();
        this.renderPosition();
    }

    showDialog(title, content) {
        const dialog = document.createElement('dialog');
        dialog.className = 'chess-overlay';
        dialog.setAttribute('aria-label', title);
        dialog.innerHTML = `<h2>${title}</h2>${content}`;
        this.container.append(dialog);
        // Keep the modal inside this desktop window, including in multi-window play.
        this.container.querySelector('.chess-playing').inert = true;
        dialog.show();
        dialog.querySelector('button')?.focus();
        return dialog;
    }

    closeDialog(dialog) {
        dialog.remove();
        this.container.querySelector('.chess-playing').inert = false;
        this.container.querySelector('.chess-board [tabindex="0"]')?.focus();
    }

    showPromotion(move) {
        const dialog = this.showDialog('Promote your pawn', `<div class="chess-promotion">${['q','r','b','n'].map(type =>
            `<button data-type="${type}"><img alt="" src="${this.pieceImage(this.playerColor,type)}">${this.pieces[type][0]}</button>`).join('')}</div><button data-cancel>Back to board</button>`);
        dialog.onclick = e => {
            const btn = e.target.closest('button');
            if (!btn) return;
            this.closeDialog(dialog);
            if (btn.dataset.type) this.playMove({ from: move.from, to: move.to, promotion: btn.dataset.type });
        };
    }

    showResult() {
        const mate = this.chess.in_checkmate();
        const title = mate ? (this.chess.turn() === this.playerColor ? 'Computer wins' : 'You win!') : 'Draw';
        let reason = 'Fifty moves by each side without a capture or pawn move.';
        if (mate) reason = 'Checkmate. The king is in check and has no legal escape.';
        else if (this.chess.in_stalemate()) reason = 'Stalemate. The player to move has no legal move and their king is safe.';
        else if (this.chess.insufficient_material()) reason = 'The remaining pieces cannot deliver checkmate.';
        else if (this.chess.in_threefold_repetition()) reason = 'The same position has occurred three times.';
        this.container.querySelector('.chess-turn').textContent = mate ? 'Checkmate' : 'Draw';
        const dialog = this.showDialog(title, `<p>${reason}</p><div class="chess-result-actions">
            <button class="chess-primary" data-again>Play again</button><button data-undo>Undo</button><button data-setup>Game setup</button></div>`);
        dialog.onclick = e => {
            const btn = e.target.closest('button');
            if (!btn) return;
            this.closeDialog(dialog);
            if (btn.hasAttribute('data-again')) this.startGame();
            else if (btn.hasAttribute('data-undo')) this.undoMove();
            else this.showOptions();
        };
    }

    cancelReply() {
        this.job = null;
        this.worker?.terminate();
        this.worker = null;
    }

    requestReply() {
        this.searchMove(this.difficulty, move => this.playMove(move));
    }

    toggleCoachHint() {
        if (this.chess.turn() !== this.playerColor || this.job || this.chess.game_over()) return;
        const button = this.container.querySelector('[data-action="hint"]');
        if (this.hintMove) {
            this.displayCoachHint(button.getAttribute('aria-expanded') !== 'true');
            return;
        }
        button.disabled = true;
        button.textContent = 'Thinking…';
        this.searchMove('hard', move => {
            this.hintMove = move;
            this.displayCoachHint(true);
        });
    }

    displayCoachHint(visible) {
        const button = this.container.querySelector('[data-action="hint"]');
        const note = this.container.querySelector('.chess-coach-note');
        this.container.querySelectorAll('.coach-from, .coach-to').forEach(square =>
            square.classList.remove('coach-from', 'coach-to'));
        button.disabled = this.chess.turn() !== this.playerColor;
        button.setAttribute('aria-expanded', String(visible));
        button.textContent = visible ? 'Hide hint' : 'Ask for a hint';
        note.replaceChildren();
        if (!visible) return;

        const move = this.hintMove;
        const piece = type => this.pieces[type][0].toLowerCase();
        const line = document.createElement('strong');
        line.textContent = `${this.pieces[move.piece][0]} · ${move.from} → ${move.to}`;
        if (move.promotion) line.textContent += ` · ${piece(move.promotion)}`;
        const why = document.createElement('p');
        why.textContent = this.explainCoachMove(move);
        note.append(line, why);
        this.container.querySelector(`[data-square="${move.from}"]`).classList.add('coach-from');
        this.container.querySelector(`[data-square="${move.to}"]`).classList.add('coach-to');
    }

    explainCoachMove(move) {
        const name = type => this.pieces[type][0].toLowerCase();
        const after = new Chess(this.chess.fen());
        after.move(move);
        if (after.in_checkmate()) return 'That’s checkmate! Their king is in check, and every escape is covered.';
        if (move.promotion) return `Your pawn reaches the last rank. Choose the ${name(move.promotion)} in the promotion picker.${after.in_check() ? ' It gives check immediately.' : ' You get a new piece right there on the board.'}`;
        if (move.flags.includes('e')) return `You can take the pawn on ${move.to[0]}${move.from[1]} en passant. This is your one turn to catch it as it passes.`;
        if (move.flags === 'k' || move.flags === 'q') return 'Let’s castle. Your king steps away from the center and brings the rook into play in the same move.';
        if (this.chess.in_check()) {
            if (move.captured) return `You take their ${name(move.captured)} and get your king out of check in one move.`;
            if (move.piece === 'k') return `Your king can step to ${move.to}. Their pieces don’t attack that square.`;
            return `Your ${name(move.piece)} blocks the line of attack on ${move.to}, getting your king out of check.`;
        }
        if (move.captured) {
            const reply = after.moves({ verbose: true }).some(m => m.to === move.to && m.captured);
            if (after.in_check()) return `You take their ${name(move.captured)} with check, so they have to answer the threat to their king.`;
            if (!reply) return `You take their ${name(move.captured)}, and they can’t immediately capture your ${name(move.piece)} on ${move.to}.`;
            if (this.pieces[move.captured][1] > this.pieces[move.piece][1]) return `Their ${name(move.captured)} is worth more than your ${name(move.piece)}. Even if they take back, the trade favors you.`;
            return `You remove their ${name(move.captured)} from ${move.to}. Watch for a recapture on that square.`;
        }
        if (after.in_check()) return 'This gives check. They must move their king, block the check, or capture the checking piece.';
        const beforeTargets = this.coachTargets(this.chess, move.from);
        const targets = this.coachTargets(after, move.to);
        const gained = targets.filter(s => !beforeTargets.includes(s));
        const threatened = gained.filter(s => after.get(s) && after.get(s).color !== move.color);
        threatened.sort((a, b) => this.pieces[after.get(b).type][1] - this.pieces[after.get(a).type][1]);
        if (threatened.length) {
            const target = threatened[0];
            return `From ${move.to}, your ${name(move.piece)} puts pressure on their ${name(after.get(target).type)} on ${target}.`;
        }
        const center = gained.filter(s => ['d4','e4','d5','e5'].includes(s));
        if (center.length) return `From ${move.to}, your ${name(move.piece)} covers ${center.join(' and ')}. That helps you fight for the center.`;
        const defended = gained.find(s => after.get(s)?.color === move.color && after.get(s).type !== 'k');
        if (defended) return `Your ${name(move.piece)} now guards your ${name(after.get(defended).type)} on ${defended}.`;
        if (move.piece === 'p') return `One step closer to promotion! From ${move.to}, your pawn watches ${targets.join(' and ')}.`;
        const coverage = gained.length ? gained : targets;
        return `From ${move.to}, your ${name(move.piece)} covers ${coverage.slice(0, 2).join(' and ')}.`;
    }

    // Include defended pieces and pawn diagonals even when the square is occupied or empty.
    coachTargets(game, square) {
        const { type, color } = game.get(square);
        const diagonals = [[1,1],[1,-1],[-1,1],[-1,-1]];
        const straight = [[1,0],[-1,0],[0,1],[0,-1]];
        const directions = {
            p: [[-1, color === 'w' ? 1 : -1], [1, color === 'w' ? 1 : -1]],
            n: [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]],
            b: diagonals, r: straight, q: [...straight, ...diagonals], k: [...straight, ...diagonals]
        };
        const files = 'abcdefgh';
        const targets = [];
        for (const [dx, dy] of directions[type]) {
            let file = files.indexOf(square[0]) + dx;
            let rank = Number(square[1]) + dy;
            while (file >= 0 && file < 8 && rank >= 1 && rank <= 8) {
                const target = files[file] + rank;
                targets.push(target);
                if (game.get(target) || !'brq'.includes(type)) break;
                file += dx;
                rank += dy;
            }
        }
        return targets;
    }

    searchMove(difficulty, onMove) {
        const job = {};
        this.job = job;
        const data = { initialFen: this.initialFen, movesPlayed: this.moves.map(m => m.san), difficulty };
        const finish = move => {
            if (this.job !== job) return;
            this.job = null;
            if (move) onMove(move);
        };
        const fallback = async () => {
            if (this.job !== job) return;
            this.worker?.terminate();
            this.worker = null;
            try {
                const move = await chooseChessReply(data, async () => {
                    await new Promise(resolve => setTimeout(resolve, 0));
                    if (this.job !== job) throw new DOMException('Game changed', 'AbortError');
                });
                finish(move);
            } catch (err) {
                if (err.name !== 'AbortError') throw err;
            }
        };
        if (location.protocol === 'file:' || typeof Worker === 'undefined') {
            setTimeout(fallback, 0);
            return;
        }
        try {
            this.worker ??= new Worker('js/games/chess-opponent.js');
            this.worker.onmessage = e => finish(e.data);
            this.worker.onerror = e => { e.preventDefault(); fallback(); };
            this.worker.postMessage(data);
        } catch {
            fallback();
        }
    }
}
