// The same search runs in a worker on hosted desktops and cooperatively on file://.
async function chooseChessReply({ initialFen, movesPlayed, difficulty }, yieldToDesktop) {
    const game = new Chess(initialFen);
    for (const move of movesPlayed) game.move(move);
    const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
    const tables = chessPositionTables();
    const depth = { easy: 1, medium: 2, hard: 3 }[difficulty] || 1;
    let nextBreak = performance.now() + 12;

    function evaluate() {
        let score = 0;
        const board = game.board();

        for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
                const piece = board[r][f];
                if (!piece) continue;

                // Material
                let pieceScore = values[piece.type] || 0;

                // Positional bonus from piece-square tables
                pieceScore += tables[piece.type][piece.color === 'w' ? r : 7 - r][f];

                score += piece.color === 'w' ? pieceScore : -pieceScore;
            }
        }

        return score;
    }

    function orderedMoves() {
        return game.moves({ verbose: true }).sort((a, b) =>
            (values[b.captured] || 0) - (values[a.captured] || 0));
    }

    // Score each position from the perspective of the side about to play.
    async function search(remaining, alpha, beta) {
        if (yieldToDesktop && performance.now() >= nextBreak) {
            await yieldToDesktop();
            nextBreak = performance.now() + 12;
        }
        if (game.in_checkmate()) return -99999 - remaining;
        if (game.in_draw()) return 0;
        if (!remaining) return evaluate() * (game.turn() === 'w' ? 1 : -1);

        let best = -Infinity;
        for (const move of orderedMoves()) {
            game.move(move);
            const score = -await search(remaining - 1, -beta, -alpha);
            game.undo();
            best = Math.max(best, score);
            alpha = Math.max(alpha, score);
            if (alpha >= beta) break;
        }
        return best;
    }

    const moves = orderedMoves();
    if (!moves.length) return null;
    if (difficulty === 'easy' && Math.random() < 0.3) {
        return moves[Math.floor(Math.random() * moves.length)];
    }

    let bestMove = moves[0];
    let bestScore = -Infinity;
    for (const move of moves) {
        game.move(move);
        const score = -await search(depth - 1, -Infinity, -bestScore);
        game.undo();
        if (score > bestScore) {
            bestMove = move;
            bestScore = score;
        }
    }
    return bestMove;
}

if (typeof importScripts === 'function') {
    importScripts('../libs/chess.min.js');
    self.onmessage = async ({ data }) => {
        self.postMessage(await chooseChessReply(data));
    };
}

function chessPositionTables() {
    // Standard piece-square tables (from white's perspective)
    // Index [rank][file] where rank 0 = row 8 (black's back rank)
    return {
        p: [ // Pawn
            [ 0,  0,  0,  0,  0,  0,  0,  0],
            [50, 50, 50, 50, 50, 50, 50, 50],
            [10, 10, 20, 30, 30, 20, 10, 10],
            [ 5,  5, 10, 25, 25, 10,  5,  5],
            [ 0,  0,  0, 20, 20,  0,  0,  0],
            [ 5, -5,-10,  0,  0,-10, -5,  5],
            [ 5, 10, 10,-20,-20, 10, 10,  5],
            [ 0,  0,  0,  0,  0,  0,  0,  0]
        ],
        n: [ // Knight
            [-50,-40,-30,-30,-30,-30,-40,-50],
            [-40,-20,  0,  0,  0,  0,-20,-40],
            [-30,  0, 10, 15, 15, 10,  0,-30],
            [-30,  5, 15, 20, 20, 15,  5,-30],
            [-30,  0, 15, 20, 20, 15,  0,-30],
            [-30,  5, 10, 15, 15, 10,  5,-30],
            [-40,-20,  0,  5,  5,  0,-20,-40],
            [-50,-40,-30,-30,-30,-30,-40,-50]
        ],
        b: [ // Bishop
            [-20,-10,-10,-10,-10,-10,-10,-20],
            [-10,  0,  0,  0,  0,  0,  0,-10],
            [-10,  0, 10, 10, 10, 10,  0,-10],
            [-10,  5,  5, 10, 10,  5,  5,-10],
            [-10,  0,  5, 10, 10,  5,  0,-10],
            [-10, 10, 10, 10, 10, 10, 10,-10],
            [-10,  5,  0,  0,  0,  0,  5,-10],
            [-20,-10,-10,-10,-10,-10,-10,-20]
        ],
        r: [ // Rook
            [ 0,  0,  0,  0,  0,  0,  0,  0],
            [ 5, 10, 10, 10, 10, 10, 10,  5],
            [-5,  0,  0,  0,  0,  0,  0, -5],
            [-5,  0,  0,  0,  0,  0,  0, -5],
            [-5,  0,  0,  0,  0,  0,  0, -5],
            [-5,  0,  0,  0,  0,  0,  0, -5],
            [-5,  0,  0,  0,  0,  0,  0, -5],
            [ 0,  0,  0,  5,  5,  0,  0,  0]
        ],
        q: [ // Queen
            [-20,-10,-10, -5, -5,-10,-10,-20],
            [-10,  0,  0,  0,  0,  0,  0,-10],
            [-10,  0,  5,  5,  5,  5,  0,-10],
            [ -5,  0,  5,  5,  5,  5,  0, -5],
            [  0,  0,  5,  5,  5,  5,  0, -5],
            [-10,  5,  5,  5,  5,  5,  0,-10],
            [-10,  0,  5,  0,  0,  0,  0,-10],
            [-20,-10,-10, -5, -5,-10,-10,-20]
        ],
        k: [ // King (middlegame - encourages castling)
            [-30,-40,-40,-50,-50,-40,-40,-30],
            [-30,-40,-40,-50,-50,-40,-40,-30],
            [-30,-40,-40,-50,-50,-40,-40,-30],
            [-30,-40,-40,-50,-50,-40,-40,-30],
            [-20,-30,-30,-40,-40,-30,-30,-20],
            [-10,-20,-20,-20,-20,-20,-20,-10],
            [ 20, 20,  0,  0,  0,  0, 20, 20],
            [ 20, 30, 10,  0,  0, 10, 30, 20]
        ]
    };
}
