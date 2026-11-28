// ============================================
//  QUACKER POND — Duck Management Sim
//  Phase 1: Scene & Sprite Engine
//  Phase 2: Egg Hatching & Naming
//  Phase 3: Feeding & Cleaning
//  Phase 4: Breeding & Color Mixing
//  Phase 5: Selling, Releasing & Economy
// ============================================

class QuackerPond {
    constructor(windowManager, gameData = {}) {
        this.windowManager = windowManager;
        this.gameData = gameData;

        // Stable world coordinates shared by saves, movement and hit testing.
        this.NATIVE_W = 1408;
        this.NATIVE_H = 768;

        // Assets
        this.assets = {
            backdrop: null, spriteSheet: null, splash: null, egg: null,
            food: null, treat1: null, treat2: null, shovel: null, poop: null
        };
        this.assetsLoaded = false;

        // Game state
        this.ducks = [];
        this.friendships = [];
        this.friendshipTimer = 0;
        this.FRIENDSHIP_VISITS = 6;
        this.selectedDuck = null;
        this.running = false;
        this.animFrameId = null;
        this.lastTime = 0;

        // --- Phase 2: Egg state ---
        this.incubatingEgg = null;
        this.DUCK_CAP = 8;
        this.EGG_INCUBATION_TIME = 60;
        this.NEST_POS = { x: 150, y: 660 };
        this.STARTER_COLORS = ['white', 'yellow', 'brown'];

        // --- Phase 3: Feeding & Cleaning ---
        this.activeTool = null;
        this.beachBall = null;
        this.photography = new PondPhotography(this);
        this.hatchery = new PondHatchery(this);
        this.flockBook = new PondFlockBook(this);
        this.foodItems = [];           // { id, x, y, type, assetKey }
        this.messes = [];              // { id, x, y }

        // Food config: type -> { costSnakes, hungerRestore, happinessBoost, assetKey }
        this.FOOD_CONFIG = {
            food:   { costSnakes: 10, hungerRestore: 30, happinessBoost: 5,  assetKey: 'food' },
            treat1: { costSnakes: 20, hungerRestore: 50, happinessBoost: 15, assetKey: 'treat1' },
            treat2: { costSnakes: 25, hungerRestore: 50, happinessBoost: 25, assetKey: 'treat2' }
        };

        // Timing (seconds)
        this.HUNGER_TICK = 45;
        this.HUNGER_AMOUNT = 10;
        this.MESS_TICK = 45;
        this.EAT_DURATION = 2;
        this.FOOD_SEEK_RANGE = 250;
        this.FOOD_REACH_RANGE = 20;
        this.MESS_UNHAPPY_THRESHOLD = 5;
        this.STARVE_FLEE_TIME = 30;
        this.MESS_CAP = 10;

        // --- Phase 4: Breeding & Color Mixing ---
        this.breedMode = false;
        this.breedDuck1 = null;        // first selected duck for breeding
        // Color mixing table: sorted key "colorA|colorB" -> result color
        this.COLOR_MIX_TABLE = {
            'white|yellow': 'cream',
            'brown|white': 'tan',
            'red|white': 'pink',
            'blue|white': 'lightblue',
            'red|yellow': 'orange',
            'blue|yellow': 'green',
            'brown|yellow': 'olive',
            'blue|red': 'purple',
            'brown|red': 'maroon',
            'blue|brown': 'slate',
            'orange|pink': 'red',
            'lightblue|lightblue': 'blue',
            'pink|pink': 'red'
        };

        // Each plumage occupies four adjacent frame columns in duck-flock.webp.
        this.PLUMAGE_COLUMN = {
            white: 0, yellow: 4, brown: 8, cream: 12, tan: 16, pink: 20,
            lightblue: 24, olive: 28, red: 32, blue: 36, orange: 40, green: 44,
            maroon: 48, slate: 52, purple: 56, speckled: 60, golden: 64
        };

        // Color rarity for sell prices (Phase 5) and mutation checks
        this.COLOR_RARITY = {
            white: 'common', yellow: 'common', brown: 'common',
            cream: 'uncommon', tan: 'uncommon', pink: 'uncommon',
            lightblue: 'uncommon', olive: 'uncommon',
            red: 'rare', blue: 'rare', orange: 'rare', green: 'rare',
            maroon: 'rare', slate: 'rare',
            purple: 'epic', speckled: 'epic',
            golden: 'legendary'
        };

        // --- Phase 5: Selling, Releasing & Economy ---
        this.SELL_PRICES = {
            white: 20, yellow: 25, brown: 25,
            cream: 40, tan: 40, pink: 50, lightblue: 50, olive: 45,
            red: 80, blue: 80, orange: 100, green: 100, maroon: 120, slate: 120,
            purple: 200, speckled: 300, golden: 1000
        };
        this.stats = { totalHatched: 0, totalSold: 0, totalReleased: 0, totalEarnings: 0 };

        // --- Phase 7: Trait System ---
        this.TRAITS = {
            zoomies:    { name: 'Zoomies',    rarity: 'common',   emoji: '\uD83D\uDCA8',  sellBonus: 5  },
            sleepyhead: { name: 'Sleepyhead', rarity: 'common',   emoji: '\uD83D\uDCA4',  sellBonus: 5  },
            quacky:     { name: 'Quacky',     rarity: 'common',   emoji: '',               sellBonus: 5  },
            chonky:     { name: 'Chonky',     rarity: 'common',   emoji: '',               sellBonus: 5  },
            tiny:       { name: 'Tiny',       rarity: 'common',   emoji: '',               sellBonus: 5  },
            friendly:   { name: 'Friendly',   rarity: 'uncommon', emoji: '\uD83D\uDC9B',   sellBonus: 15 },
            splashy:    { name: 'Splashy',    rarity: 'uncommon', emoji: '\uD83D\uDCA6',   sellBonus: 15 },
            dancer:     { name: 'Dancer',     rarity: 'uncommon', emoji: '\uD83C\uDFB5',   sellBonus: 15 },
            hungryboy:  { name: 'Hungry Boy', rarity: 'uncommon', emoji: '',               sellBonus: 15 },
            brave:      { name: 'Brave',      rarity: 'uncommon', emoji: '',               sellBonus: 15 },
            sparkly:    { name: 'Sparkly',    rarity: 'rare',     emoji: '\u2728',         sellBonus: 50 },
            charming:   { name: 'Charming',   rarity: 'rare',     emoji: '\uD83D\uDC95',   sellBonus: 50 },
            lucky:      { name: 'Lucky',      rarity: 'rare',     emoji: '\uD83C\uDF40',   sellBonus: 50 },
            immortal:   { name: 'Immortal',   rarity: 'rare',     emoji: '',               sellBonus: 50 }
        };
        this.TRAIT_POOLS = {
            common:   ['zoomies', 'sleepyhead', 'quacky', 'chonky', 'tiny'],
            uncommon: ['friendly', 'splashy', 'dancer', 'hungryboy', 'brave'],
            rare:     ['sparkly', 'charming', 'lucky', 'immortal']
        };
        this.QUACK_MESSAGES = [
            'QUACK', 'quack!', 'wak', '???', '*angry duck noises*',
            'henlo', ':3', 'quak', '*waddle waddle*', 'honk?',
            'QUAAACK', 'meow-- wait', ':D', '*splash*', 'bread pls'
        ];
        this._pendingSellDuck = null;
        this._pendingReleaseDuck = null;

        // --- In-game currency (NOT tied to bank) ---
        this.coins = 500;  // Starting pocket money (in snakes §)
        this.DAILY_BONUS = 50;  // §50 daily bonus
        this.lastDailyBonus = null;  // timestamp of last daily bonus claim

        // --- Audio ---
        this.clickSfx = null;
        this.bgMusic = null;

        // --- Persistence ---
        this.autoSaveInterval = null;
        this.AUTOSAVE_TICK = 30;  // seconds between auto-saves
        this._stateLoaded = false;

        // Sprite sheet config
        this.FRAME_W = 32;
        this.FRAME_H = 32;

        this.ANIMS = {
            walkDown:   { row: 0, frames: 4 },
            walkLeft:   { row: 1, frames: 4 },
            walkRight:  { row: 2, frames: 4 },
            walkUp:     { row: 3, frames: 4 },
            swimDown:   { row: 4, frames: 4 },
            swimLeft:   { row: 5, frames: 4 },
            swimRight:  { row: 6, frames: 4 },
            swimUp:     { row: 7, frames: 4 },
            idle:       { row: 8, frames: 4 },
            eat:        { row: 9, frames: 4 },
            sleep:      { row: 10, frames: 4 }
        };

        this.zones = {
            hatchery: { x: 465, y: 98, w: 467, h: 247 },
            waterCenter: { x: 695, y: 551 },
            shoreline: [
                [769, 375], [1017, 363], [1128, 368], [1173, 386], [1153, 404], [1112, 414],
                [1044, 438], [1006, 456], [1023, 482], [1107, 504], [1176, 523], [1255, 554],
                [1288, 577], [1282, 602], [1233, 619], [1167, 633], [1099, 662], [977, 689],
                [834, 706], [759, 717], [696, 704], [615, 692], [526, 697], [463, 677],
                [383, 662], [309, 648], [274, 625], [216, 607], [160, 584], [142, 561],
                [150, 541], [186, 520], [240, 500], [316, 482], [404, 462], [488, 442],
                [577, 425], [678, 420], [753, 417], [787, 411], [782, 388]
            ],
            bounds: { x: 32, y: 288, w: 1344, h: 452 }
        };

        this.DUCK_RENDER_SCALE = 2.5;
        this.DUCK_SPEED = 60;
    }

    // =========================================
    //  LAUNCH
    // =========================================
    launch(programInfo) {
        var windowId = 'quacker-pond-' + Date.now();
        var content = this.createInterface(windowId);

        this.windowManager.createWindow(
            windowId,
            (programInfo && programInfo.icon ? programInfo.icon + ' ' : '\uD83E\uDD86 ') +
                (programInfo && programInfo.name ? programInfo.name : 'Quacker Pond'),
            content,
            { width: '1000px', height: '688px', x: '80px', y: '40px' }
        );

        this.windowId = windowId;
        this.setupEventHandlers(windowId);
        this.hatchery.bind(document.getElementById('qp-' + windowId));
        this.flockBook.bind(document.getElementById('qp-' + windowId));
        this.photography.bind(document.getElementById('qp-' + windowId));
        this.loadAssets(windowId);
        return windowId;
    }

    // =========================================
    //  CREATE INTERFACE
    // =========================================
    createInterface(windowId) {
        const tools = [
            ['food', 'Feed', 'food_full'], ['treat1', 'Treat 1', 'treat_1'],
            ['treat2', 'Treat 2', 'treat_2'], ['shovel', 'Clean', 'shovel'],
            ['ball', 'Ball', 'beach-ball']
        ];
        const toolButtons = tools.map(([tool, label, icon]) => {
            const food = this.FOOD_CONFIG[tool];
            const price = food ? `<small>§${food.costSnakes}</small>` : '';
            const hint = tool === 'ball' ? ' title="Toss the beach ball into the water"' : '';
            return `<button class="qp-hud-btn" id="qp-tool-${tool}-${windowId}" data-tool="${tool}" aria-pressed="false"${hint}>
                <img src="./assets/games/quackers/game/${icon}.webp" alt=""> ${label} ${price}</button>`;
        }).join('');
        return `<div class="qp-container" id="qp-${windowId}">
            <header class="qp-hud">
                <strong class="qp-title">Quacker Pond</strong>
                <span>Flock <b id="qp-duck-count-${windowId}">0</b>/8</span>
                <span class="qp-wallet">§ <b id="qp-balance-${windowId}">—</b></span>
                <button class="qp-album-open" title="Open photo album">Album</button>
                <button class="qp-flock-open" title="Open the flock book">Flock book</button>
                <div class="qp-settings-wrap">
                    <button class="qp-settings-btn" id="qp-settings-btn-${windowId}" aria-label="Pond settings" title="Pond settings">⚙</button>
                    <div class="qp-settings-menu" id="qp-settings-menu-${windowId}">
                        <button class="qp-settings-item" data-action="stats">📊 Stats</button>
                        <button class="qp-settings-item" data-action="reset">↻ Reset Pond</button>
                    </div>
                </div>
            </header>
            <div class="qp-field"><canvas class="qp-canvas" id="qp-canvas-${windowId}"></canvas>
                <div class="qp-viewfinder" hidden></div>
                <div class="qp-camera-tip" hidden><b>Snakesia Gazette</b> <span></span></div>
            </div>
            <aside class="qp-duck-info" id="qp-info-${windowId}">
                <button class="qp-info-close" id="qp-info-close-${windowId}" aria-label="Close duck details">×</button>
                <div class="qp-duck-info-name" id="qp-info-name-${windowId}"></div>
                <div class="qp-info-meta"><span id="qp-info-color-${windowId}"></span> · Gen <span id="qp-info-gen-${windowId}"></span></div>
                <div class="qp-duck-info-row"><span>Hunger</span><div class="qp-info-bar"><div class="qp-info-bar-fill qp-bar-hunger" id="qp-info-hunger-${windowId}"></div></div></div>
                <div class="qp-duck-info-row"><span>Happiness</span><div class="qp-info-bar"><div class="qp-info-bar-fill qp-bar-happy" id="qp-info-happy-${windowId}"></div></div></div>
                <div class="qp-duck-info-row qp-info-traits-row"><span>Traits</span><b id="qp-info-traits-${windowId}"></b></div>
                <div class="qp-friend-note" id="qp-info-friend-${windowId}" hidden></div>
                <div class="qp-duck-info-row"><span>Value</span><b id="qp-info-value-${windowId}"></b></div>
                <button class="qp-duck-book-link">View in flock book</button>
                <div class="qp-duck-info-actions">
                    <button id="qp-sell-btn-${windowId}">Sell</button>
                    <button id="qp-release-btn-${windowId}">Release</button>
                </div>
            </aside>
            <div class="qp-hud-tools" id="qp-hud-${windowId}" role="group" aria-label="Pond care tools">
                ${toolButtons}
                <button class="qp-hud-btn" data-tool="camera" aria-pressed="false" title="Aim and click the pond to take a photo">📷 Camera</button>
                <button class="qp-hud-btn" data-tool="breed" id="qp-tool-breed-${windowId}" aria-pressed="false"><span class="qp-heart">♥</span> Breed</button>
            </div>
            ${this.hatchery.markup(windowId)}${this.photography.markup()}${this.flockBook.markup()}` +
            '<div class="qp-dialog-overlay" id="qp-buy-overlay-' + windowId + '">' +
                '<div class="qp-dialog qp-pixel-box">' +
                    '<div class="qp-dialog-title">Hatchery</div>' +
                    '<div class="qp-dialog-body">' +
                        '<img class="qp-dialog-egg-img" src="./assets/games/quackers/game/hatchery-egg.webp" alt="egg" />' +
                        '<div class="qp-dialog-text">Buy an egg?</div>' +
                        '<div class="qp-dialog-price">\u00A750</div>' +
                    '</div>' +
                    '<div class="qp-dialog-buttons">' +
                        '<button class="qp-pixel-btn qp-btn-confirm" id="qp-buy-yes-' + windowId + '">BUY</button>' +
                        '<button class="qp-pixel-btn qp-btn-cancel" id="qp-buy-no-' + windowId + '">CANCEL</button>' +
                    '</div>' +
                    '<div class="qp-dialog-error" id="qp-buy-error-' + windowId + '"></div>' +
                '</div>' +
            '</div>' +
            '<div class="qp-dialog-overlay" id="qp-sell-overlay-' + windowId + '">' +
                '<div class="qp-dialog qp-pixel-box">' +
                    '<div class="qp-dialog-title">Sell Duck</div>' +
                    '<div class="qp-dialog-body">' +
                        '<div class="qp-dialog-text" id="qp-sell-msg-' + windowId + '"></div>' +
                        '<div class="qp-dialog-price" id="qp-sell-price-' + windowId + '"></div>' +
                    '</div>' +
                    '<div class="qp-dialog-buttons">' +
                        '<button class="qp-pixel-btn qp-btn-confirm" id="qp-sell-yes-' + windowId + '">SELL</button>' +
                        '<button class="qp-pixel-btn qp-btn-cancel" id="qp-sell-no-' + windowId + '">KEEP</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="qp-dialog-overlay" id="qp-release-overlay-' + windowId + '">' +
                '<div class="qp-dialog qp-pixel-box">' +
                    '<div class="qp-dialog-title">Release Duck</div>' +
                    '<div class="qp-dialog-body">' +
                        '<div class="qp-dialog-text" id="qp-release-msg-' + windowId + '"></div>' +
                    '</div>' +
                    '<div class="qp-dialog-buttons">' +
                        '<button class="qp-pixel-btn qp-btn-cancel" id="qp-release-yes-' + windowId + '">SET FREE</button>' +
                        '<button class="qp-pixel-btn qp-btn-confirm" id="qp-release-no-' + windowId + '">KEEP</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="qp-dialog-overlay" id="qp-reset-overlay-' + windowId + '">' +
                '<div class="qp-dialog qp-pixel-box">' +
                    '<div class="qp-dialog-title">Reset Pond</div>' +
                    '<div class="qp-dialog-body">' +
                        '<div class="qp-dialog-text">Reset everything?\nAll ducks, stats, and progress\nwill be lost. You will start\nfresh with \u00A7500.</div>' +
                    '</div>' +
                    '<div class="qp-dialog-buttons">' +
                        '<button class="qp-pixel-btn qp-btn-cancel" id="qp-reset-yes-' + windowId + '">RESET</button>' +
                        '<button class="qp-pixel-btn qp-btn-confirm" id="qp-reset-no-' + windowId + '">KEEP</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="qp-dialog-overlay" id="qp-bonus-overlay-' + windowId + '">' +
                '<div class="qp-dialog qp-pixel-box">' +
                    '<div class="qp-dialog-title">Daily Bonus!</div>' +
                    '<div class="qp-dialog-body">' +
                        '<div class="qp-dialog-text">\uD83E\uDD86 Welcome back!\nHere are some pocket snakes\nfor taking care of your ducks!</div>' +
                        '<div class="qp-dialog-price">+\u00A750</div>' +
                    '</div>' +
                    '<div class="qp-dialog-buttons">' +
                        '<button class="qp-pixel-btn qp-btn-confirm" id="qp-bonus-ok-' + windowId + '">THANKS!</button>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="qp-stats-panel qp-pixel-box" id="qp-stats-' + windowId + '" style="display:none;">' +
                '<div class="qp-stats-header">' +
                    '<span class="qp-stats-title">\uD83D\uDCCA Stats</span>' +
                    '<button class="qp-stats-close" id="qp-stats-close-' + windowId + '">\u00D7</button>' +
                '</div>' +
                '<div class="qp-stats-row"><span>Hatched</span><span id="qp-stat-hatched-' + windowId + '">0</span></div>' +
                '<div class="qp-stats-row"><span>Sold</span><span id="qp-stat-sold-' + windowId + '">0</span></div>' +
                '<div class="qp-stats-row"><span>Released</span><span id="qp-stat-released-' + windowId + '">0</span></div>' +
                '<div class="qp-stats-row"><span>Earnings</span><span id="qp-stat-earnings-' + windowId + '">\u00A70</span></div>' +
            '</div>' +
            '<div class="qp-breed-prompt" id="qp-breed-prompt-' + windowId + '"></div>' +
            '<div class="qp-splash" id="qp-splash-' + windowId + '" style="display:none;">' +
                '<div class="qp-splash-art" aria-label="Quacker Pond by Kit Remy" role="group">' +
                    '<button class="qp-splash-btn" id="qp-splash-btn-' + windowId + '">Start game</button>' +
                '</div>' +
            '</div>' +
            '<div class="qp-loading" id="qp-loading-' + windowId + '">' +
                '<div class="qp-loading-text">Loading Quacker Pond...</div>' +
                '<div class="qp-loading-bar"><div class="qp-loading-bar-fill" ' +
                    'id="qp-load-fill-' + windowId + '"></div></div>' +
            '</div>' +
        '</div>';
    }

    // =========================================
    //  ASSET LOADING
    // =========================================
    loadAssets(windowId) {
        var self = this;
        var loaded = 0;
        var total = 10;
        var fillEl = document.getElementById('qp-load-fill-' + windowId);

        function onLoad() {
            loaded++;
            if (fillEl) fillEl.style.width = Math.round((loaded / total) * 100) + '%';
            if (loaded >= total) {
                self.assetsLoaded = true;
                var loadingEl = document.getElementById('qp-loading-' + windowId);
                if (loadingEl) loadingEl.style.display = 'none';
                self.initGame(windowId);
            }
        }

        function loadImg(key, path) {
            var img = new Image();
            img.onload = onLoad;
            img.onerror = function() { console.error('Failed to load: ' + path); onLoad(); };
            img.src = path;
            self.assets[key] = img;
        }

        loadImg('backdrop',    './assets/games/quackers/game/hatchery-pond.webp');
        loadImg('spriteSheet', './assets/games/quackers/game/duck-flock.webp');
        loadImg('splash',      './assets/games/quackers/game/title-pond.webp');
        loadImg('egg',         './assets/games/quackers/game/hatchery-egg.webp');
        loadImg('food',        './assets/games/quackers/game/food_full.webp');
        loadImg('treat1',      './assets/games/quackers/game/treat_1.webp');
        loadImg('treat2',      './assets/games/quackers/game/treat_2.webp');
        loadImg('shovel',      './assets/games/quackers/game/shovel.webp');
        loadImg('poop',        './assets/games/quackers/game/poop.webp');
        loadImg('ball',        './assets/games/quackers/game/beach-ball.webp');
    }

    // =========================================
    //  AUDIO
    // =========================================
    loadAudio() {
        try {
            this.clickSfx = new Audio('./assets/games/quackers/click.wav');
            this.clickSfx.volume = 0.5;
        } catch (e) { /* silent fail */ }
        try {
            this.bgMusic = new Audio('./assets/games/quackers/What-the-Cluck.mp3');
            this.bgMusic.loop = true;
            this.bgMusic.volume = 0.3;
        } catch (e) { /* silent fail */ }
    }

    playClick() {
        if (!this.clickSfx) return;
        try {
            this.clickSfx.currentTime = 0;
            this.clickSfx.play().catch(function() {});
        } catch (e) { /* silent fail */ }
    }

    startMusic() {
        if (!this.bgMusic) return;
        try {
            this.bgMusic.play().catch(function() {});
        } catch (e) { /* silent fail */ }
    }

    stopMusic() {
        if (!this.bgMusic) return;
        try {
            this.bgMusic.pause();
            this.bgMusic.currentTime = 0;
        } catch (e) { /* silent fail */ }
    }

    // =========================================
    //  INIT / SPLASH / START
    // =========================================
    initGame(windowId) {
        var canvas = document.getElementById('qp-canvas-' + windowId);
        if (!canvas) return;
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.loadAudio();
        this.canvas.style.backgroundImage = 'url("' + this.assets.backdrop.src + '")';
        this.showSplash(windowId);
    }

    showSplash(windowId) {
        var splashEl = document.getElementById('qp-splash-' + windowId);
        if (splashEl) {
            splashEl.querySelector('.qp-splash-art').style.backgroundImage = 'url(' + this.assets.splash.src + ')';
            splashEl.style.display = '';
            this.resizeCanvas();
        }
        var self = this;
        var btn = document.getElementById('qp-splash-btn-' + windowId);
        if (btn) btn.addEventListener('click', function() { self.dismissSplash(windowId); });
    }

    dismissSplash(windowId) {
        var splashEl = document.getElementById('qp-splash-' + windowId);
        if (splashEl) splashEl.style.display = 'none';
        this.resizeCanvas();
        this.playClick();
        this.startMusic();
        this.startGame();
    }

    startGame() {
        var self = this;
        const pondWindow = this.windowManager.windows.get(this.windowId);
        // Load saved state, then start game loop
        this.loadState().then(function(loaded) {
            if (!pondWindow || self.windowManager.windows.get(self.windowId) !== pondWindow) return;
            self.updateBalance();
            self.updateDuckCount();
            self.updateStatsPanel();
            self.checkDailyBonus();
            self.running = true;
            self.lastTime = performance.now();
            let nextInfoUpdate = 0;
            self.animFrameId = requestAnimationFrame(function tick(now) {
                if (!self.running) return;
                if (self.photography.isOpen || self.flockBook.isOpen) {
                    self.lastTime = now;
                    self.animFrameId = requestAnimationFrame(tick);
                    return;
                }
                const page = self.hatchery.page;
                if (!page || page === 'peek' || page === 'greeting') self.update(now);
                else self.lastTime = now;
                if (!pondWindow.minimized && !document.hidden) {
                    if (self.hatchery.page) self.hatchery.animate(now);
                    else self.render();
                    if (self.selectedDuck && now >= nextInfoUpdate) {
                        self.updateDuckInfoPanel();
                        nextInfoUpdate = now + 250;
                    }
                }
                self.animFrameId = requestAnimationFrame(tick);
            });
            // Auto-save every 30 seconds
            self.autoSaveInterval = setInterval(function() {
                if (self.running) self.saveState();
            }, self.AUTOSAVE_TICK * 1000);
        });
    }

    // =========================================
    //  BALANCE HELPERS (in-game currency only)
    // =========================================
    updateBalance() {
        var el = document.getElementById('qp-balance-' + this.windowId);
        if (el) el.textContent = this.coins;
    }

    canAfford(snakes) {
        return this.coins >= snakes;
    }

    spendCoins(amount) {
        if (this.coins < amount) return false;
        this.coins -= amount;
        this.updateBalance();
        return true;
    }

    earnCoins(amount) {
        this.coins += amount;
        this.updateBalance();
    }

    resizeCanvas() {
        if (!this.canvas) return;
        var container = this.canvas.parentElement;
        if (!container) return;
        const fieldHeight = container.clientHeight;
        if (!fieldHeight) return;
        const root = container.parentElement;
        const frame = this.windowManager.windows.get(this.windowId)?.element;
        if (frame) {
            // Limit the window itself, so the title bar and shelf end at the artwork.
            const borderWidth = frame.offsetWidth - root.offsetWidth;
            const splash = document.getElementById('qp-splash-' + this.windowId);
            const titleVisible = splash && splash.style.display !== 'none';
            const artWidth = titleVisible ? root.clientHeight * 3 / 2 : fieldHeight * 16 / 9;
            const maxWidth = 'min(100%, ' + (Math.round(artWidth) + borderWidth) + 'px)';
            if (frame.style.maxWidth !== maxWidth) frame.style.maxWidth = maxWidth;
        }
        const width = Math.min(container.clientWidth, fieldHeight * 16 / 9);
        const w = Math.round(width);
        const h = Math.round(width * 9 / 16);
        if (w <= 0 || h <= 0 || (w === this.canvas.width && h === this.canvas.height && this.scaleX)) return;
        this.canvas.width = w;
        this.canvas.height = h;
        this.ctx.imageSmoothingEnabled = false;
        this.scaleX = w / this.NATIVE_W;
        this.scaleY = h / this.NATIVE_H;
        if (this.activeTool === 'camera') this.photography.aim();
    }

    // =========================================
    //  DUCK SPAWNING
    // =========================================
    spawnDuck(name, color, x, y, generation, parents, traits) {
        var duck = {
            id: globalThis.crypto?.randomUUID?.() || 'duck_' + Date.now() + '_' + Math.random().toString(36).slice(2),
            name: name, color: color,
            generation: generation || 1,
            parents: parents || null,
            traits: traits || [],
            x: x, y: y,
            direction: 'down', animFrame: 0, animTimer: 0, zone: 'land',
            wanderDirX: 0, wanderDirY: 0, wanderTimer: 0, wanderPause: false,
            hunger: 100, happiness: 80,
            hungerTimer: 0, messTimer: 0,
            eatTarget: null, eating: false, eatTimer: 0,
            starveTimer: 0,
            sleeping: false, sleepTimer: 0,
            // Trait animation state (transient — not saved)
            sprintTimer: 8 + Math.random() * 10,
            sprinting: false, sprintDuration: 0,
            quackTimer: 6 + Math.random() * 10,
            quackMsg: '', quackShowTimer: 0,
            danceTimer: 15 + Math.random() * 20,
            dancing: false, danceAngle: 0,
            splashTimer: 0,
            sparkles: [],
            hearts: []
        };
        this.ducks.push(duck);
        this.updateDuckCount();
        return duck;
    }

    updateDuckCount() {
        var el = document.getElementById('qp-duck-count-' + this.windowId);
        if (el) el.textContent = this.ducks.length;
    }

    // =========================================
    //  ZONE HELPERS
    // =========================================
    pointInRect(px, py, r) {
        return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    isInWater(x, y) {
        // Crossings of a horizontal ray through the shoreline polygon.
        const shore = this.zones.shoreline;
        let inside = false;
        for (let i = 0, j = shore.length - 1; i < shore.length; j = i++) {
            const [ax, ay] = shore[i];
            const [bx, by] = shore[j];
            if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
        }
        return inside;
    }

    isInHatchery(x, y) { return this.pointInRect(x, y, this.zones.hatchery); }

    isWalkable(x, y) {
        if (!this.pointInRect(x, y, this.zones.bounds)) return false;
        if (this.isInHatchery(x, y)) return false;
        return true;
    }

    isOnLand(x, y) { return this.isWalkable(x, y) && !this.isInWater(x, y); }

    // =========================================
    //  TRAIT SYSTEM
    // =========================================
    hasTrait(duck, traitId) {
        return duck.traits && duck.traits.indexOf(traitId) !== -1;
    }

    rollEggTraits() {
        var roll = Math.random();
        if (roll < 0.50) return [];                   // 50% no traits
        var pool = this.TRAIT_POOLS.common;
        if (roll < 0.90) {                            // 40% one common trait
            return [pool[Math.floor(Math.random() * pool.length)]];
        }
        // 10% two common traits
        var t1 = pool[Math.floor(Math.random() * pool.length)];
        var t2 = t1;
        var safety = 0;
        while (t2 === t1 && safety < 20) {
            t2 = pool[Math.floor(Math.random() * pool.length)];
            safety++;
        }
        return [t1, t2];
    }

    rollBredTraits(parent1, parent2) {
        var inherited = [];
        var i, t;

        // Check each parent's traits for inheritance
        var p1Traits = parent1.traits || [];
        var p2Traits = parent2.traits || [];

        for (i = 0; i < p1Traits.length; i++) {
            t = p1Traits[i];
            // If both parents share this trait: 80% chance
            var shared = p2Traits.indexOf(t) !== -1;
            var chance = shared ? 0.80 : 0.45;
            if (Math.random() < chance && inherited.indexOf(t) === -1) {
                inherited.push(t);
            }
        }
        for (i = 0; i < p2Traits.length; i++) {
            t = p2Traits[i];
            if (inherited.indexOf(t) !== -1) continue;  // already inherited
            if (Math.random() < 0.45) {
                inherited.push(t);
            }
        }

        // 12% chance of random mutation trait
        if (Math.random() < 0.12) {
            var mutRoll = Math.random();
            var mutPool;
            if (mutRoll < 0.60) mutPool = this.TRAIT_POOLS.common;
            else if (mutRoll < 0.90) mutPool = this.TRAIT_POOLS.uncommon;
            else mutPool = this.TRAIT_POOLS.rare;
            var mutTrait = mutPool[Math.floor(Math.random() * mutPool.length)];
            if (inherited.indexOf(mutTrait) === -1) inherited.push(mutTrait);
        }

        // Cap at 2 traits — keep the rarest
        if (inherited.length > 2) {
            var self = this;
            var rarityOrder = { rare: 0, uncommon: 1, common: 2 };
            inherited.sort(function(a, b) {
                var ra = self.TRAITS[a] ? rarityOrder[self.TRAITS[a].rarity] ?? 2 : 2;
                var rb = self.TRAITS[b] ? rarityOrder[self.TRAITS[b].rarity] ?? 2 : 2;
                return ra - rb;
            });
            inherited = inherited.slice(0, 2);
        }

        return inherited;
    }

    getTraitDisplayName(traitId) {
        var t = this.TRAITS[traitId];
        if (!t) return traitId;
        if (t.rarity === 'rare') return '\u2728 ' + t.name;
        return t.name;
    }

    bestFriendOf(duck) {
        const pair = this.friendships.find(pair => pair.visits === this.FRIENDSHIP_VISITS &&
            (pair.first === duck.id || pair.second === duck.id));
        if (!pair) return null;
        const id = pair.first === duck.id ? pair.second : pair.first;
        return this.ducks.find(other => other.id === id && !other.releasing);
    }

    forgetFriendships(id) {
        this.friendships = this.friendships.filter(pair => pair.first !== id && pair.second !== id);
    }

    noticeCompanions() {
        // Count time spent together once every three seconds of pond time.
        const pairedIds = new Set(this.friendships.filter(pair => pair.visits === this.FRIENDSHIP_VISITS).flatMap(pair => [pair.first, pair.second]));
        const singles = this.ducks.filter(duck => !duck.releasing && !pairedIds.has(duck.id));
        for (let i = 0; i < singles.length; i++) {
            const duck = singles[i];
            for (let j = i + 1; j < singles.length; j++) {
                const other = singles[j];
                if ((duck.x - other.x) ** 2 + (duck.y - other.y) ** 2 > 150 ** 2) continue;
                let pair = this.friendships.find(pair => pair.first === duck.id && pair.second === other.id ||
                    pair.first === other.id && pair.second === duck.id);
                if (!pair) {
                    pair = { first: duck.id, second: other.id, visits: 0 };
                    this.friendships.push(pair);
                }
                if (++pair.visits === this.FRIENDSHIP_VISITS) {
                    // Both ducks now have a favorite. Retire their other tentative bonds.
                    this.forgetFriendships(duck.id);
                    this.forgetFriendships(other.id);
                    this.friendships.push(pair);
                    singles.splice(j, 1);
                    break;
                }
            }
        }
    }

    wanderWithCompanion(duck, friend) {
        const friendly = this.hasTrait(duck, 'friendly');
        if (Math.random() >= (friendly ? 0.70 : friend ? 0.55 : 0.20)) return;
        let companion = friend;
        if (!companion) {
            let nearest = Infinity;
            for (const other of this.ducks) {
                if (other === duck || other.releasing) continue;
                const distance = (other.x - duck.x) ** 2 + (other.y - duck.y) ** 2;
                if (distance < nearest) {
                    nearest = distance;
                    companion = other;
                }
            }
        }
        if (!companion) return;
        const dx = companion.x - duck.x;
        const dy = companion.y - duck.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= 64) return;
        duck.wanderDirX = dx / distance;
        duck.wanderDirY = dy / distance;
        if (this.isInHatchery(duck.x + duck.wanderDirX * 24, duck.y + duck.wanderDirY * 24)) {
            duck.wanderDirX = 0;
            duck.wanderDirY = 1;
        }
        duck.wanderTimer = Math.min(duck.wanderTimer, (distance - 48) / this.DUCK_SPEED);
    }

    // =========================================
    //  UPDATE
    // =========================================
    update(now) {
        var dt = (now - this.lastTime) / 1000;
        this.lastTime = now;
        if (dt > 0.2) dt = 0.2;

        this.friendshipTimer += dt;
        if (this.friendshipTimer >= 3) {
            this.friendshipTimer -= 3;
            this.noticeCompanions();
        }
        if (this.beachBall) this.updateBeachBall(dt);
        for (var i = this.ducks.length - 1; i >= 0; i--) {
            this.updateDuck(this.ducks[i], dt, i);
        }

        this.updateEggIncubation(dt);
    }

    updateDuck(duck, dt, index) {
        // --- Releasing: walk off-screen ---
        if (duck.releasing) {
            duck.animTimer += dt;
            if (duck.animTimer >= 0.18) { duck.animTimer = 0; duck.animFrame++; }
            var speed = this.DUCK_SPEED * 1.5;
            duck.x += duck.wanderDirX * speed * dt;
            duck.direction = duck.wanderDirX > 0 ? 'right' : 'left';
            if (duck.x < -50 || duck.x > this.NATIVE_W + 50) {
                this.ducks.splice(index, 1);
                this.updateDuckCount();
            }
            return;
        }

        duck.animTimer += dt;
        if (duck.animTimer >= 0.18) { duck.animTimer = 0; duck.animFrame++; }

        // --- Hunger decay ---
        duck.hungerTimer += dt;
        if (duck.hungerTimer >= this.HUNGER_TICK) {
            duck.hungerTimer = 0;
            var hungerFloor = this.hasTrait(duck, 'immortal') ? 10 : 0;
            duck.hunger = Math.max(hungerFloor, duck.hunger - this.HUNGER_AMOUNT);
        }

        // --- Happiness drift ---
        var happyTarget = 80;
        if (duck.hunger < 30) happyTarget -= 30;
        else if (duck.hunger < 60) happyTarget -= 10;
        var messCount = this.messes.length;
        if (messCount > this.MESS_UNHAPPY_THRESHOLD) {
            happyTarget -= (messCount - this.MESS_UNHAPPY_THRESHOLD) * 5;
        }
        if (happyTarget < 0) happyTarget = 0;
        if (duck.happiness > happyTarget) {
            duck.happiness = Math.max(happyTarget, duck.happiness - 2 * dt);
        } else if (duck.happiness < happyTarget) {
            duck.happiness = Math.min(happyTarget, duck.happiness + 1 * dt);
        }

        // --- Starvation ---
        if (duck.hunger <= 0) {
            duck.starveTimer += dt;
            if (duck.starveTimer >= this.STARVE_FLEE_TIME) {
                this.forgetFriendships(duck.id);
                this.ducks.splice(index, 1);
                this.updateDuckCount();
                if (this.selectedDuck && this.selectedDuck.id === duck.id) {
                    this.selectedDuck = null;
                    this.updateDuckInfoPanel();
                }
                return;
            }
        } else {
            duck.starveTimer = 0;
        }

        // --- Mess generation ---
        if (!duck.eating) {
            duck.messTimer += dt;
            if (duck.messTimer >= this.MESS_TICK) {
                duck.messTimer = 0;
                if (this.messes.length < this.MESS_CAP && !this.isInWater(duck.x, duck.y)) {
                    this.messes.push({
                        id: 'mess_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                        x: duck.x + (Math.random() - 0.5) * 20,
                        y: duck.y + (Math.random() - 0.5) * 10
                    });
                }
            }
        }

        // --- Eating ---
        if (duck.eating) {
            duck.eatTimer -= dt;
            duck.wanderDirX = 0;
            duck.wanderDirY = 0;
            if (duck.eatTimer <= 0) { duck.eating = false; duck.eatTarget = null; }
            return;
        }

        // --- Sleeping ---
        if (duck.sleeping) {
            if (this.beachBall?.chaser === duck && Math.hypot(this.beachBall.x - duck.x, this.beachBall.y - duck.y) <= 32) {
                this.bumpBeachBall(duck);
            }
            duck.sleepTimer -= dt;
            duck.wanderDirX = 0;
            duck.wanderDirY = 0;
            // Wake up if starving or timer expired
            if (duck.sleepTimer <= 0 || duck.hunger < 15) {
                duck.sleeping = false;
                duck.wanderPause = false;
                duck.wanderTimer = 0.5 + Math.random() * 1.0;
                // Pick a new direction on wake
                var wakeAngle = Math.random() * Math.PI * 2;
                duck.wanderDirX = Math.cos(wakeAngle);
                duck.wanderDirY = Math.sin(wakeAngle);
            }
            return;
        }

        // --- Trait behaviors ---
        // Zoomies: sprint burst
        if (this.hasTrait(duck, 'zoomies')) {
            if (duck.sprinting) {
                duck.sprintDuration -= dt;
                if (duck.sprintDuration <= 0) {
                    duck.sprinting = false;
                    duck.sprintTimer = 10 + Math.random() * 15;
                }
            } else {
                duck.sprintTimer -= dt;
                if (duck.sprintTimer <= 0 && !duck.eating && !duck.sleeping) {
                    duck.sprinting = true;
                    duck.sprintDuration = 2 + Math.random();
                    // Random zig-zag direction
                    var za = Math.random() * Math.PI * 2;
                    duck.wanderDirX = Math.cos(za);
                    duck.wanderDirY = Math.sin(za);
                    duck.wanderPause = false;
                    duck.wanderTimer = duck.sprintDuration;
                }
            }
        }

        // Dancer: periodic spin
        if (this.hasTrait(duck, 'dancer') && !duck.eating && !duck.sleeping) {
            if (duck.dancing) {
                duck.danceAngle += dt * Math.PI * 2;  // full rotation in ~1s
                if (duck.danceAngle >= Math.PI * 2) {
                    duck.dancing = false;
                    duck.danceAngle = 0;
                    duck.danceTimer = 20 + Math.random() * 15;
                }
                duck.wanderDirX = 0;
                duck.wanderDirY = 0;
            } else {
                duck.danceTimer -= dt;
                if (duck.danceTimer <= 0 && duck.wanderPause) {
                    duck.dancing = true;
                    duck.danceAngle = 0;
                }
            }
        }

        // Quacky: speech bubbles
        if (this.hasTrait(duck, 'quacky')) {
            if (duck.quackShowTimer > 0) {
                duck.quackShowTimer -= dt;
            } else {
                duck.quackTimer -= dt;
                if (duck.quackTimer <= 0) {
                    duck.quackMsg = this.QUACK_MESSAGES[Math.floor(Math.random() * this.QUACK_MESSAGES.length)];
                    duck.quackShowTimer = 2.5;
                    duck.quackTimer = 8 + Math.random() * 10;
                }
            }
        }

        // Splashy: splash VFX timer countdown
        if (duck.splashTimer > 0) duck.splashTimer -= dt;

        // Sparkly: manage sparkle particles
        if (this.hasTrait(duck, 'sparkly')) {
            // Add new sparkles
            if (duck.sparkles.length < 3 && Math.random() < dt * 2) {
                duck.sparkles.push({
                    ox: (Math.random() - 0.5) * 40,
                    oy: -10 - Math.random() * 50,
                    life: 0.8 + Math.random() * 0.6
                });
            }
            // Update sparkles
            for (var si = duck.sparkles.length - 1; si >= 0; si--) {
                duck.sparkles[si].life -= dt;
                duck.sparkles[si].oy -= dt * 15;
                if (duck.sparkles[si].life <= 0) duck.sparkles.splice(si, 1);
            }
        }

        // Charming: hearts near other ducks
        if (this.hasTrait(duck, 'charming')) {
            var nearDuck = false;
            for (var ci = 0; ci < this.ducks.length; ci++) {
                if (this.ducks[ci].id === duck.id) continue;
                var cdx = this.ducks[ci].x - duck.x;
                var cdy = this.ducks[ci].y - duck.y;
                if (cdx * cdx + cdy * cdy < 80 * 80) { nearDuck = true; break; }
            }
            if (nearDuck && duck.hearts.length < 2 && Math.random() < dt * 1.5) {
                duck.hearts.push({
                    ox: (Math.random() - 0.5) * 30,
                    oy: -20 - Math.random() * 20,
                    life: 1.0 + Math.random() * 0.5
                });
            }
            for (var hi = duck.hearts.length - 1; hi >= 0; hi--) {
                duck.hearts[hi].life -= dt;
                duck.hearts[hi].oy -= dt * 25;
                if (duck.hearts[hi].life <= 0) duck.hearts.splice(hi, 1);
            }
        }

        // --- Food seeking ---
        if (duck.hunger < 80 && this.foodItems.length > 0 && !duck.eatTarget) {
            var seekRange = this.hasTrait(duck, 'hungryboy') ? this.FOOD_SEEK_RANGE * 2 : this.FOOD_SEEK_RANGE;
            var nearest = null;
            var nearestDist = seekRange;
            for (var f = 0; f < this.foodItems.length; f++) {
                var food = this.foodItems[f];
                var fdx = food.x - duck.x;
                var fdy = food.y - duck.y;
                var dist = Math.sqrt(fdx * fdx + fdy * fdy);
                if (dist < nearestDist) { nearest = food; nearestDist = dist; }
            }
            if (nearest) duck.eatTarget = nearest.id;
        }

        // --- Walk toward food ---
        if (duck.eatTarget) {
            var targetFood = null;
            for (var fi = 0; fi < this.foodItems.length; fi++) {
                if (this.foodItems[fi].id === duck.eatTarget) { targetFood = this.foodItems[fi]; break; }
            }
            if (!targetFood) {
                duck.eatTarget = null;
            } else {
                var tdx = targetFood.x - duck.x;
                var tdy = targetFood.y - duck.y;
                var tDist = Math.sqrt(tdx * tdx + tdy * tdy);
                if (tDist < this.FOOD_REACH_RANGE) {
                    duck.eating = true;
                    duck.eatTimer = this.hasTrait(duck, 'hungryboy')
                        ? this.EAT_DURATION * 1.5 : this.EAT_DURATION;
                    duck.wanderDirX = 0;
                    duck.wanderDirY = 0;
                    var cfg = this.FOOD_CONFIG[targetFood.type];
                    duck.hunger = Math.min(100, duck.hunger + (cfg ? cfg.hungerRestore : 30));
                    duck.happiness = Math.min(100, duck.happiness + (cfg ? cfg.happinessBoost : 5));
                    for (var ri = this.foodItems.length - 1; ri >= 0; ri--) {
                        if (this.foodItems[ri].id === targetFood.id) { this.foodItems.splice(ri, 1); break; }
                    }
                    return;
                } else {
                    duck.wanderDirX = tdx / tDist;
                    duck.wanderDirY = tdy / tDist;
                    duck.wanderPause = false;
                    duck.wanderTimer = 1;
                }
            }
        }

        // --- Normal wander ---
        if (!duck.eatTarget && this.beachBall?.chaser === duck && !duck.dancing && duck.hunger >= 30) {
            const dx = this.beachBall.x - duck.x;
            const dy = this.beachBall.y - duck.y;
            const distance = Math.hypot(dx, dy);
            if (distance <= 32) {
                this.bumpBeachBall(duck);
            } else {
                duck.wanderPause = false;
                duck.wanderDirX = dx / distance;
                duck.wanderDirY = dy / distance;
                // Ducks beside the hatchery must clear its front corner first.
                if (this.isInHatchery(duck.x + duck.wanderDirX * 24, duck.y + duck.wanderDirY * 24)) {
                    duck.wanderDirX = 0;
                    duck.wanderDirY = 1;
                }
                duck.wanderTimer = 0.3;
            }
        } else if (!duck.eatTarget) {
            duck.wanderTimer -= dt;
            if (duck.wanderTimer <= 0) {
                const friend = this.bestFriendOf(duck);
                if (friend?.sleeping && friend.sleepTimer > 1 && duck.zone === 'land' &&
                    duck.hunger > 20 && !duck.dancing && !duck.sprinting &&
                    Math.hypot(duck.x - friend.x, duck.y - friend.y) <= 95) {
                    duck.sleeping = true;
                    duck.sleepTimer = friend.sleepTimer;
                    duck.wanderDirX = 0;
                    duck.wanderDirY = 0;
                } else if (duck.wanderPause) {
                    var angle = Math.random() * Math.PI * 2;
                    duck.wanderDirX = Math.cos(angle);
                    duck.wanderDirY = Math.sin(angle);

                    // Splashy: bias toward water center (70% chance)
                    if (this.hasTrait(duck, 'splashy') && duck.zone === 'land' && Math.random() < 0.70) {
                        var twx = this.zones.waterCenter.x - duck.x;
                        var twy = this.zones.waterCenter.y - duck.y;
                        var twLen = Math.sqrt(twx * twx + twy * twy);
                        if (twLen > 0) {
                            duck.wanderDirX = twx / twLen;
                            duck.wanderDirY = twy / twLen;
                        }
                    }

                    duck.wanderPause = false;
                    duck.wanderTimer = 1.5 + Math.random() * 2.5;
                    this.wanderWithCompanion(duck, friend);
                } else {
                    duck.wanderDirX = 0;
                    duck.wanderDirY = 0;
                    duck.wanderPause = true;
                    duck.wanderTimer = 0.5 + Math.random() * 1.5;
                    // Sleep chance: Sleepyhead trait = 40%, normal = 15%
                    var sleepChance = this.hasTrait(duck, 'sleepyhead') ? 0.40 : 0.15;
                    if (duck.zone === 'land' && duck.hunger > 20 && Math.random() < sleepChance) {
                        duck.sleeping = true;
                        duck.sleepTimer = this.hasTrait(duck, 'sleepyhead')
                            ? (5 + Math.random() * 7)    // 5-12 seconds
                            : (3 + Math.random() * 5);   // 3-8 seconds
                    }
                }
            }
        }

        // --- Movement ---
        if (duck.wanderDirX !== 0 || duck.wanderDirY !== 0) {
            var speed = this.DUCK_SPEED;
            if (duck.zone === 'water') speed *= 0.6;
            if (duck.hunger < 20) speed *= 0.5;
            // Zoomies sprint boost
            if (duck.sprinting) speed *= 2;

            var newX = duck.x + duck.wanderDirX * speed * dt;
            var newY = duck.y + duck.wanderDirY * speed * dt;

            if (this.isWalkable(newX, newY)) {
                // Splashy: detect water entry
                var wasInWater = duck.zone === 'water';
                duck.x = newX;
                duck.y = newY;
                // Splashy: trigger splash on water entry
                if (this.hasTrait(duck, 'splashy') && !wasInWater && this.isInWater(newX, newY)) {
                    duck.splashTimer = 0.6;
                }
            } else {
                duck.wanderDirX = -duck.wanderDirX + (Math.random() - 0.5) * 0.5;
                duck.wanderDirY = -duck.wanderDirY + (Math.random() - 0.5) * 0.5;
                var len = Math.sqrt(duck.wanderDirX * duck.wanderDirX + duck.wanderDirY * duck.wanderDirY);
                if (len > 0) { duck.wanderDirX /= len; duck.wanderDirY /= len; }
                if (duck.eatTarget) duck.eatTarget = null;
            }

            if (Math.abs(duck.wanderDirX) > Math.abs(duck.wanderDirY)) {
                duck.direction = duck.wanderDirX > 0 ? 'right' : 'left';
            } else {
                duck.direction = duck.wanderDirY > 0 ? 'down' : 'up';
            }
        }

        duck.zone = this.isInWater(duck.x, duck.y) ? 'water' : 'land';
    }

    // =========================================
    //  EGG INCUBATION
    // =========================================
    updateEggIncubation(dt) {
        if (!this.incubatingEgg) return;
        this.incubatingEgg.elapsed += dt;
        if (this.incubatingEgg.elapsed >= this.EGG_INCUBATION_TIME &&
            !this.hatchery.root.querySelector('.qp-dialog-overlay.visible')) this.hatchery.open('hatch');
    }

    tossBeachBall(x, y) {
        if (!this.isInWater(x, y)) return;
        this.beachBall = {
            x, y, tossX: x, tossY: y, vx: 0, vy: 0, age: 0, ripple: 0,
            chaser: null, chooseIn: 0, lastDuck: null, rest: 0
        };
        this.playClick();
    }

    updateBeachBall(dt) {
        const ball = this.beachBall;
        const airborne = ball.age < 0.5;
        ball.age += dt;
        if (ball.age < 0.5) return;
        if (airborne) ball.ripple = 0.7;
        ball.ripple = Math.max(0, ball.ripple - dt);
        ball.rest -= dt;

        if (ball.vx || ball.vy) {
            const x = ball.x + ball.vx * dt;
            const y = ball.y + ball.vy * dt;
            if (this.isInWater(x, y)) {
                const drag = Math.exp(-1.45 * dt);
                ball.x = x;
                ball.y = y;
                ball.vx *= drag;
                ball.vy *= drag;
            } else {
                // Send it gently back off the bank.
                ball.vx *= -0.45;
                ball.vy *= -0.45;
            }
            if (Math.abs(ball.vx) + Math.abs(ball.vy) < 3) ball.vx = ball.vy = 0;
        }

        ball.chooseIn -= dt;
        if (ball.chooseIn > 0) return;
        ball.chooseIn = 0.25;
        ball.chaser = null;
        let nearest = Infinity;
        for (const duck of this.ducks) {
            if (duck.releasing || duck.eating || duck.eatTarget || duck.dancing || duck.hunger < 30) continue;
            if (duck === ball.lastDuck && ball.rest > 0) continue;
            const distance = Math.hypot(duck.x - ball.x, duck.y - ball.y);
            if (duck.sleeping && distance > 32) continue;
            if (distance < nearest) {
                ball.chaser = duck;
                nearest = distance;
            }
        }
    }

    bumpBeachBall(duck) {
        const ball = this.beachBall;
        let dx = ball.x - duck.x;
        let dy = ball.y - duck.y;
        if (this.hasTrait(duck, 'friendly') && Math.hypot(ball.x - ball.tossX, ball.y - ball.tossY) > 32) {
            dx = ball.tossX - ball.x;
            dy = ball.tossY - ball.y;
        }
        const angle = dx || dy ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
        let speed = this.hasTrait(duck, 'zoomies') ? 360 : 155;
        if (duck.sleeping) {
            speed = 52;
            duck.ballPeekUntil = ball.age + 0.55;
        }
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        ball.ripple = 0.7;
        ball.lastDuck = duck;
        ball.rest = 4;
        ball.chaser = null;
        ball.chooseIn = 0.45;
        const faceX = ball.x - duck.x;
        const faceY = ball.y - duck.y;
        duck.direction = Math.abs(faceX) > Math.abs(faceY) ? (faceX > 0 ? 'right' : 'left') : (faceY > 0 ? 'down' : 'up');
        duck.wanderDirX = duck.wanderDirY = 0;
        duck.wanderPause = true;
        duck.wanderTimer = 0.55;
    }

    // =========================================
    //  TOOL SYSTEM
    // =========================================
    setActiveTool(tool) {
        if (tool === 'breed') {
            if (this.breedMode) {
                this.cancelBreedMode();
            } else {
                this.hatchery.open(this.incubatingEgg ? 'peek' : 'pair');
            }
            return;
        }
        if (this.breedMode) this.cancelBreedMode();
        this.activeTool = (this.activeTool === tool) ? null : tool;
        this.updateToolButtons();
        var container = document.getElementById('qp-' + this.windowId);
        if (container) container.style.cursor = this.activeTool ? 'crosshair' : 'default';
    }

    updateToolButtons() {
        this.photography.showFinder(this.activeTool === 'camera');
        const shelf = document.getElementById('qp-hud-' + this.windowId);
        if (!shelf) return;
        for (const button of shelf.querySelectorAll('[data-tool]')) {
            const tool = button.dataset.tool;
            button.setAttribute('aria-pressed', tool === 'breed' ? this.breedMode : this.activeTool === tool);
        }
    }
    // =========================================
    //  FOOD PLACEMENT
    // =========================================
    placeFood(type, nativeX, nativeY) {
        var cfg = this.FOOD_CONFIG[type];
        if (!cfg) return;
        if (!this.isOnLand(nativeX, nativeY)) return;
        if (!this.canAfford(cfg.costSnakes)) return;

        if (this.spendCoins(cfg.costSnakes)) {
            this._addFoodItem(type, nativeX, nativeY, cfg.assetKey);
            this.activeTool = null;
            this.updateToolButtons();
            var c = document.getElementById('qp-' + this.windowId);
            if (c) c.style.cursor = 'default';
        }
    }

    _addFoodItem(type, x, y, assetKey) {
        this.foodItems.push({
            id: 'food_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            x: x, y: y, type: type, assetKey: assetKey
        });
    }

    // =========================================
    //  MESS CLEANING
    // =========================================
    cleanMess(nativeX, nativeY) {
        var hitRadius = 60;
        var cleaned = 0;
        for (var i = this.messes.length - 1; i >= 0; i--) {
            var m = this.messes[i];
            var dx = nativeX - m.x;
            var dy = nativeY - m.y;
            if (dx * dx + dy * dy < hitRadius * hitRadius) {
                this.messes.splice(i, 1);
                cleaned++;
            }
        }
        return cleaned;
    }

    // =========================================
    //  BREEDING SYSTEM
    // =========================================
    startBreedMode() {
        this.breedMode = true;
        this.breedDuck1 = null;
        this.activeTool = null;
        this.updateToolButtons();
        this.showBreedPrompt('Click the first duck to breed...');
        var container = document.getElementById('qp-' + this.windowId);
        if (container) container.style.cursor = 'pointer';
    }

    cancelBreedMode() {
        this.breedMode = false;
        this.breedDuck1 = null;
        this.showBreedPrompt('');
        var container = document.getElementById('qp-' + this.windowId);
        if (container) container.style.cursor = 'default';
        var btn = document.getElementById('qp-tool-breed-' + this.windowId);
        if (btn) btn.setAttribute('aria-pressed', 'false');
    }

    handleBreedClick(nativeX, nativeY) {
        var found = this.duckAt(nativeX, nativeY);
        if (!found) return;

        if (!this.breedDuck1) {
            this.breedDuck1 = found;
            this.showBreedPrompt('Now pick a companion for ' + found.name + '.');
        } else if (found !== this.breedDuck1) {
            const ids = [this.breedDuck1.id, found.id];
            this.cancelBreedMode();
            this.hatchery.open('pair', ids);
        }
    }

    getBreedColor(color1, color2, hasLucky) {
        var luckyBoost = hasLucky ? 0.05 : 0;
        // Same color parents
        if (color1 === color2) {
            var r1 = this.COLOR_RARITY[color1] || 'common';
            if (r1 === 'rare' && Math.random() < (0.10 + luckyBoost)) return 'speckled';
            if (r1 === 'epic' && Math.random() < (0.05 + luckyBoost)) return 'golden';
            if (Math.random() < (0.8 - luckyBoost * 2)) {
                return this.COLOR_MIX_TABLE[color1 + '|' + color2] || color1;
            }
            // Random variant: pick a random uncommon
            var uncommons = ['cream', 'tan', 'pink', 'lightblue', 'olive'];
            return uncommons[Math.floor(Math.random() * uncommons.length)];
        }

        // Check mixing table (sorted key)
        var sorted = [color1, color2].sort();
        var key = sorted[0] + '|' + sorted[1];
        var mixed = this.COLOR_MIX_TABLE[key];

        if (mixed) {
            // Cross-rarity mutation checks
            var ra = this.COLOR_RARITY[color1] || 'common';
            var rb = this.COLOR_RARITY[color2] || 'common';
            if ((ra === 'rare' && rb === 'rare') && Math.random() < (0.10 + luckyBoost)) return 'speckled';
            if ((ra === 'epic' && rb === 'epic') && Math.random() < (0.05 + luckyBoost)) return 'golden';
            return mixed;
        }

        // No table entry — random result weighted toward parents
        if (Math.random() < 0.5) return color1;
        return color2;
    }

    showBreedPrompt(text) {
        var el = document.getElementById('qp-breed-prompt-' + this.windowId);
        if (!el) return;
        if (!text) { el.style.display = 'none'; return; }
        el.textContent = text;
        el.style.display = 'block';
    }

    // =========================================
    //  PHASE 5: SELLING & RELEASING
    // =========================================
    calculateSellPrice(duck) {
        var basePrice = this.SELL_PRICES[duck.color] || 20;
        var genBonus = 0;
        if (duck.generation > 1) genBonus = Math.floor(basePrice * 0.10 * (duck.generation - 1));
        var happyBonus = 0;
        if (duck.happiness >= 70) happyBonus = Math.floor(basePrice * 0.20);
        // Trait bonuses
        var traitBonus = 0;
        if (duck.traits) {
            for (var ti = 0; ti < duck.traits.length; ti++) {
                var traitDef = this.TRAITS[duck.traits[ti]];
                if (traitDef) traitBonus += traitDef.sellBonus;
            }
        }
        return basePrice + genBonus + happyBonus + traitBonus;
    }

    showSellDialog(duck) {
        this._pendingSellDuck = duck;
        var price = this.calculateSellPrice(duck);
        var msgEl = document.getElementById('qp-sell-msg-' + this.windowId);
        var priceEl = document.getElementById('qp-sell-price-' + this.windowId);
        var overlay = document.getElementById('qp-sell-overlay-' + this.windowId);

        var breakdown = 'Sell ' + duck.name + '?';
        var rarity = this.COLOR_RARITY[duck.color] || 'common';
        breakdown += '\n(' + rarity.charAt(0).toUpperCase() + rarity.slice(1);
        breakdown += ' ' + duck.color.charAt(0).toUpperCase() + duck.color.slice(1);
        if (duck.generation > 1) breakdown += ', Gen ' + duck.generation;
        if (duck.happiness >= 70) breakdown += ', Happy!';
        breakdown += ')';
        if (duck.traits && duck.traits.length > 0) {
            var sellTraitNames = [];
            for (var sti = 0; sti < duck.traits.length; sti++) {
                sellTraitNames.push(this.getTraitDisplayName(duck.traits[sti]));
            }
            breakdown += '\nTraits: ' + sellTraitNames.join(', ');
        }

        if (msgEl) msgEl.textContent = breakdown;
        if (priceEl) priceEl.textContent = '\u00A7' + price;
        if (overlay) overlay.classList.add('visible');
    }

    hideSellDialog() {
        var overlay = document.getElementById('qp-sell-overlay-' + this.windowId);
        if (overlay) overlay.classList.remove('visible');
        this._pendingSellDuck = null;
    }

    confirmSell() {
        var duck = this._pendingSellDuck;
        if (!duck) { this.hideSellDialog(); return; }

        var price = this.calculateSellPrice(duck);

        // Remove duck from array
        this.forgetFriendships(duck.id);
        for (var i = this.ducks.length - 1; i >= 0; i--) {
            if (this.ducks[i].id === duck.id) { this.ducks.splice(i, 1); break; }
        }
        if (this.selectedDuck && this.selectedDuck.id === duck.id) {
            this.selectedDuck = null;
            this.updateDuckInfoPanel();
        }
        this.updateDuckCount();

        // Earn in-game coins
        this.earnCoins(price);

        this.stats.totalSold++;
        this.stats.totalEarnings += price;
        this.updateStatsPanel();
        this.hideSellDialog();
    }

    showReleaseDialog(duck) {
        this._pendingReleaseDuck = duck;
        var msgEl = document.getElementById('qp-release-msg-' + this.windowId);
        var overlay = document.getElementById('qp-release-overlay-' + this.windowId);

        var msg = 'Release ' + duck.name + ' into the wild?\nThey will waddle away forever.';
        if (msgEl) msgEl.textContent = msg;
        if (overlay) overlay.classList.add('visible');
    }

    hideReleaseDialog() {
        var overlay = document.getElementById('qp-release-overlay-' + this.windowId);
        if (overlay) overlay.classList.remove('visible');
        this._pendingReleaseDuck = null;
    }

    confirmRelease() {
        var duck = this._pendingReleaseDuck;
        if (!duck) { this.hideReleaseDialog(); return; }

        // Mark duck as releasing — it will walk off-screen in updateDuck
        duck.releasing = true;
        this.forgetFriendships(duck.id);
        duck.eatTarget = null;
        duck.eating = false;

        // Pick nearest edge (left or right)
        var midX = this.NATIVE_W / 2;
        if (duck.x < midX) {
            duck.wanderDirX = -1;
        } else {
            duck.wanderDirX = 1;
        }
        duck.wanderDirY = 0;

        if (this.selectedDuck && this.selectedDuck.id === duck.id) {
            this.selectedDuck = null;
            this.updateDuckInfoPanel();
        }

        this.stats.totalReleased++;
        this.updateStatsPanel();
        this.hideReleaseDialog();
    }

    // =========================================
    //  HATCHERY / EGG PURCHASE
    // =========================================
    showPurchaseDialog() {
        if (this.incubatingEgg) { this.showBuyError('An egg is already incubating!'); return; }
        if (this.ducks.length >= this.DUCK_CAP) { this.showBuyError('Pond is full! (8/8)'); return; }
        var overlay = document.getElementById('qp-buy-overlay-' + this.windowId);
        // Check for softlock: 0 ducks and can't afford an egg
        var isFreeEgg = (this.ducks.length === 0 && this.coins < 50);
        var priceEl = overlay ? overlay.querySelector('.qp-dialog-price') : null;
        var textEl = overlay ? overlay.querySelector('.qp-dialog-text') : null;
        if (priceEl) priceEl.textContent = isFreeEgg ? 'FREE!' : '\u00A750';
        if (textEl) textEl.textContent = isFreeEgg ? 'Oh no, your pond is empty!\nHere, have a free egg!' : 'Buy an egg?';
        this._freeEgg = isFreeEgg;
        if (overlay) overlay.classList.add('visible');
        this.showBuyError('');
    }

    hidePurchaseDialog() {
        var overlay = document.getElementById('qp-buy-overlay-' + this.windowId);
        if (overlay) overlay.classList.remove('visible');
        this._freeEgg = false;
    }

    showBuyError(msg) {
        var el = document.getElementById('qp-buy-error-' + this.windowId);
        if (el) el.textContent = msg;
    }

    buyEgg() {
        if (this.incubatingEgg || this.ducks.length >= this.DUCK_CAP) { this.hidePurchaseDialog(); return; }
        if (this._freeEgg) {
            // Free egg for softlocked players
            this._freeEgg = false;
            this.hidePurchaseDialog();
            this.startIncubation();
            return;
        }
        if (!this.canAfford(50)) { this.showBuyError('Not enough snakes!'); return; }
        if (this.spendCoins(50)) {
            this.hidePurchaseDialog();
            this.startIncubation();
        } else {
            this.showBuyError('Transaction failed!');
        }
    }

    startIncubation() {
        var color = this.STARTER_COLORS[Math.floor(Math.random() * this.STARTER_COLORS.length)];
        var traits = this.rollEggTraits();
        this.incubatingEgg = { color, elapsed: 0, traits };
        this.saveState();
    }

    // =========================================
    //  RENDER
    // =========================================
    render() {
        var ctx = this.ctx;
        if (!ctx) return;
        var canvas = this.canvas;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        this.renderMesses();
        this.renderFoodItems();
        this.renderEgg();

        for (var i = 0; i < this.ducks.length; i++) this.renderDuck(this.ducks[i]);
        if (this.beachBall) this.renderBeachBall();

    }

    renderBeachBall() {
        const ball = this.beachBall;
        const sprite = this.assets.ball;
        if (!sprite?.naturalWidth) return;
        const ctx = this.ctx;
        ctx.save();
        ctx.scale(this.scaleX, this.scaleY);
        ctx.translate(ball.x, ball.y);
        ctx.fillStyle = 'rgba(30, 66, 71, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (ball.ripple > 0) {
            const spread = 1 - ball.ripple / 0.7;
            ctx.strokeStyle = 'rgba(255, 249, 222, ' + (1 - spread) * 0.8 + ')';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, 19 + spread * 20, 5 + spread * 9, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        const flight = Math.max(0, 1 - ball.age / 0.5);
        const lift = flight ? Math.sin(flight * Math.PI * 0.7) * 95 : Math.sin((ball.age - 0.5) * 3) * 2;
        ctx.drawImage(sprite, -19 - flight * 36, -35 - lift, 38, 38);
        ctx.restore();
    }

    renderMesses() {
        var ctx = this.ctx;
        var poopImg = this.assets.poop;
        for (var i = 0; i < this.messes.length; i++) {
            var m = this.messes[i];
            var mx = m.x * this.scaleX;
            var my = m.y * this.scaleY;
            var size = 48 * this.scaleX;
            if (poopImg && poopImg.complete) {
                ctx.drawImage(poopImg, mx - size / 2, my - size / 2, size, size);
            } else {
                ctx.fillStyle = '#6B4226';
                ctx.beginPath();
                ctx.ellipse(mx, my, 10 * this.scaleX, 7 * this.scaleY, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    renderFoodItems() {
        var ctx = this.ctx;
        for (var i = 0; i < this.foodItems.length; i++) {
            var f = this.foodItems[i];
            var img = this.assets[f.assetKey];
            if (!img || !img.complete) continue;
            var fx = f.x * this.scaleX;
            var fy = f.y * this.scaleY;
            var fSize = 28 * this.scaleX;
            ctx.drawImage(img, fx - fSize / 2, fy - fSize / 2, fSize, fSize);
        }
    }

    renderEgg() {
        if (!this.incubatingEgg) return;
        var eggImg = this.assets.egg;
        if (!eggImg || !eggImg.complete) return;
        var ctx = this.ctx;
        var nx = this.NEST_POS.x * this.scaleX;
        var ny = this.NEST_POS.y * this.scaleY;
        var eggW = 40 * this.scaleX;
        var eggH = 48 * this.scaleY;

        var progress = this.incubatingEgg.elapsed / this.EGG_INCUBATION_TIME;
        var wobbleAmp = progress * 0.15;
        var wobbleSpeed = 3 + progress * 8;
        var wobble = Math.sin(performance.now() / 1000 * wobbleSpeed) * wobbleAmp;

        ctx.save();
        ctx.translate(nx, ny);
        ctx.rotate(wobble);
        ctx.drawImage(eggImg, -eggW / 2, -eggH, eggW, eggH);
        ctx.restore();

        var barW = 50 * this.scaleX;
        var barH = 5 * this.scaleY;
        var barX = nx - barW / 2;
        var barY = ny + 4 * this.scaleY;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = progress < 0.5 ? '#4caf50' : (progress < 0.85 ? '#ffc107' : '#ff5722');
        ctx.fillRect(barX, barY, barW * Math.min(progress, 1), barH);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barW, barH);

        var remaining = Math.max(0, Math.ceil(this.EGG_INCUBATION_TIME - this.incubatingEgg.elapsed));
        ctx.font = Math.round(10 * this.scaleX) + 'px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(remaining + 's', nx, barY + barH + 12 * this.scaleY);
        ctx.textAlign = 'left';
    }

    renderDuck(duck) {
        var ctx = this.ctx;
        var sheet = this.assets.spriteSheet;
        if (!sheet || !sheet.naturalWidth) return;

        var animKey;
        var isMoving = (duck.wanderDirX !== 0 || duck.wanderDirY !== 0);
        if (duck.sleeping) animKey = this.beachBall?.lastDuck === duck && this.beachBall.age < duck.ballPeekUntil ? 'idle' : 'sleep';
        else if (duck.eating) animKey = 'eat';
        else if (duck.zone === 'water') animKey = 'swim' + duck.direction.charAt(0).toUpperCase() + duck.direction.slice(1);
        else if (isMoving) animKey = 'walk' + duck.direction.charAt(0).toUpperCase() + duck.direction.slice(1);
        else animKey = 'idle';

        var anim = this.ANIMS[animKey] || this.ANIMS.idle;
        const cadence = duck.sleeping ? 3 : animKey === 'idle' ? 2 : 1;
        const frameIndex = Math.floor(duck.animFrame / cadence) % anim.frames;
        const colorColumn = this.PLUMAGE_COLUMN[duck.color] ?? this.PLUMAGE_COLUMN.white;
        var srcX = (colorColumn + frameIndex) * this.FRAME_W;
        var srcY = anim.row * this.FRAME_H;

        var duckScale = this.DUCK_RENDER_SCALE;
        if (this.hasTrait(duck, 'chonky')) duckScale *= 1.2;
        if (this.hasTrait(duck, 'tiny')) duckScale *= 0.75;
        var renderW = this.FRAME_W * duckScale * this.scaleX;
        var renderH = this.FRAME_H * duckScale * this.scaleY;
        var destX = duck.x * this.scaleX - renderW / 2;
        var destY = duck.y * this.scaleY - renderH;

        // Immortal: golden glow behind duck
        if (this.hasTrait(duck, 'immortal')) {
            ctx.save();
            ctx.globalAlpha = 0.35 + Math.sin(performance.now() / 400) * 0.15;
            ctx.fillStyle = '#ffd700';
            ctx.beginPath();
            ctx.ellipse(duck.x * this.scaleX, duck.y * this.scaleY - renderH * 0.3,
                renderW * 0.5, renderH * 0.45, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        const mirrorPose = duck.direction === 'right' && (animKey === 'idle' || animKey === 'eat' || animKey === 'sleep');
        const transformPose = duck.dancing || mirrorPose;
        let spriteX = destX, spriteY = destY;
        if (transformPose) {
            ctx.save();
            ctx.translate(destX + renderW / 2, destY + renderH / 2);
            if (duck.dancing) ctx.rotate(duck.danceAngle);
            if (mirrorPose) ctx.scale(-1, 1);
            spriteX = -renderW / 2;
            spriteY = -renderH / 2;
        }
        ctx.drawImage(sheet, srcX, srcY, this.FRAME_W, this.FRAME_H, spriteX, spriteY, renderW, renderH);
        if (transformPose) ctx.restore();

        // Sparkly: twinkle particles
        if (this.hasTrait(duck, 'sparkly')) {
            for (var sp = 0; sp < duck.sparkles.length; sp++) {
                var s = duck.sparkles[sp];
                var sx = (duck.x + s.ox) * this.scaleX;
                var sy = (duck.y + s.oy) * this.scaleY;
                ctx.globalAlpha = Math.min(s.life, 0.8);
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(sx, sy, 2.5 * this.scaleX, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 1.0;
            }
        }

        // Charming: heart particles
        if (duck.hearts && duck.hearts.length > 0) {
            ctx.font = Math.round(12 * this.scaleX) + 'px sans-serif';
            ctx.textAlign = 'center';
            for (var hp = 0; hp < duck.hearts.length; hp++) {
                var h = duck.hearts[hp];
                ctx.globalAlpha = Math.min(h.life, 0.9);
                ctx.fillText('\u2764', (duck.x + h.ox) * this.scaleX, (duck.y + h.oy) * this.scaleY);
            }
            ctx.globalAlpha = 1.0;
            ctx.textAlign = 'left';
        }

        // Splashy: splash effect
        if (duck.splashTimer > 0) {
            var splAlpha = duck.splashTimer / 0.6;
            var splR = (1 - splAlpha) * 30 * this.scaleX + 10;
            ctx.save();
            ctx.globalAlpha = splAlpha * 0.5;
            ctx.strokeStyle = '#87ceeb';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(duck.x * this.scaleX, duck.y * this.scaleY, splR, splR * 0.4, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        if (this.selectedDuck && this.selectedDuck.id === duck.id) {
            ctx.strokeStyle = '#fff2ad';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(duck.x * this.scaleX, duck.y * this.scaleY, renderW * 0.4, renderH * 0.15, 0, 0, Math.PI * 2);
            ctx.stroke();
        }

        if (this.breedMode && this.breedDuck1 && this.breedDuck1.id === duck.id) {
            ctx.strokeStyle = '#ff69b4';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(duck.x * this.scaleX, duck.y * this.scaleY, renderW * 0.45, renderH * 0.18, 0, 0, Math.PI * 2);
            ctx.stroke();
        }

        var labelX = duck.x * this.scaleX;
        var labelY = destY - 4;
        var hungerIcon = '';
        if (duck.hunger <= 0) hungerIcon = ' \u2620';
        else if (duck.hunger < 30) hungerIcon = ' \u2757';
        var sleepIcon = duck.sleeping ? (this.hasTrait(duck, 'sleepyhead') ? ' \uD83D\uDCA4\uD83D\uDCA4' : ' \uD83D\uDCA4') : '';
        var traitIcons = '';
        if (duck.sprinting) traitIcons += ' \uD83D\uDCA8';
        if (this.hasTrait(duck, 'sparkly')) traitIcons += ' \u2728';
        if (this.hasTrait(duck, 'lucky')) traitIcons += ' \uD83C\uDF40';
        if (duck.dancing) traitIcons += ' \uD83C\uDFB5';
        ctx.font = '11px Segoe UI, Tahoma, sans-serif';
        ctx.textAlign = 'center';
        var label = duck.name + hungerIcon + sleepIcon + traitIcons;
        ctx.fillStyle = '#224c40';
        var textW = ctx.measureText(label).width;
        ctx.fillRect(labelX - textW / 2 - 3, labelY - 11, textW + 6, 14);
        ctx.fillStyle = duck.hunger < 30 ? '#ff6b6b' : '#fff';
        ctx.fillText(label, labelX, labelY);
        ctx.textAlign = 'left';

        // Quacky: speech bubble
        if (duck.quackShowTimer > 0 && duck.quackMsg) {
            var bubbleX = duck.x * this.scaleX;
            var bubbleY = destY - 22;
            ctx.font = 'bold ' + Math.round(10 * this.scaleX) + 'px "Courier New", monospace';
            ctx.textAlign = 'center';
            var bw = ctx.measureText(duck.quackMsg).width + 10;
            var bh = 16 * this.scaleY;
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            // Rounded rect for bubble
            var bx = bubbleX - bw / 2;
            var by = bubbleY - bh;
            var br = 4;
            ctx.moveTo(bx + br, by);
            ctx.lineTo(bx + bw - br, by);
            ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + br);
            ctx.lineTo(bx + bw, by + bh - br);
            ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - br, by + bh);
            ctx.lineTo(bx + br, by + bh);
            ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - br);
            ctx.lineTo(bx, by + br);
            ctx.quadraticCurveTo(bx, by, bx + br, by);
            ctx.fill();
            ctx.strokeStyle = '#333';
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = '#333';
            ctx.fillText(duck.quackMsg, bubbleX, bubbleY - 3);
            ctx.textAlign = 'left';
        }
    }

    // =========================================
    //  EVENT HANDLERS
    // =========================================
    setupEventHandlers(windowId) {
        var self = this;
        var canvas = document.getElementById('qp-canvas-' + windowId);
        if (canvas) canvas.addEventListener('click', function(e) { self.handleCanvasClick(e); });

        var buyYes = document.getElementById('qp-buy-yes-' + windowId);
        var buyNo = document.getElementById('qp-buy-no-' + windowId);
        if (buyYes) buyYes.addEventListener('click', function() { self.playClick(); self.buyEgg(); });
        if (buyNo) buyNo.addEventListener('click', function() { self.playClick(); self.hidePurchaseDialog(); });

        document.getElementById('qp-info-close-' + windowId).addEventListener('click', function() {
            self.selectedDuck = null;
            self.updateDuckInfoPanel();
        });

        // Sell/release buttons in info panel
        var sellBtn = document.getElementById('qp-sell-btn-' + windowId);
        if (sellBtn) sellBtn.addEventListener('click', function() {
            if (self.selectedDuck && !self.selectedDuck.releasing) { self.playClick(); self.showSellDialog(self.selectedDuck); }
        });
        var releaseBtn = document.getElementById('qp-release-btn-' + windowId);
        if (releaseBtn) releaseBtn.addEventListener('click', function() {
            if (self.selectedDuck && !self.selectedDuck.releasing) { self.playClick(); self.showReleaseDialog(self.selectedDuck); }
        });

        // Sell dialog buttons
        var sellYes = document.getElementById('qp-sell-yes-' + windowId);
        var sellNo = document.getElementById('qp-sell-no-' + windowId);
        if (sellYes) sellYes.addEventListener('click', function() { self.playClick(); self.confirmSell(); });
        if (sellNo) sellNo.addEventListener('click', function() { self.playClick(); self.hideSellDialog(); });

        // Release dialog buttons
        var releaseYes = document.getElementById('qp-release-yes-' + windowId);
        var releaseNo = document.getElementById('qp-release-no-' + windowId);
        if (releaseYes) releaseYes.addEventListener('click', function() { self.playClick(); self.confirmRelease(); });
        if (releaseNo) releaseNo.addEventListener('click', function() { self.playClick(); self.hideReleaseDialog(); });

        // Reset dialog buttons
        var resetYes = document.getElementById('qp-reset-yes-' + windowId);
        var resetNo = document.getElementById('qp-reset-no-' + windowId);
        if (resetYes) resetYes.addEventListener('click', function() { self.playClick(); self.confirmResetPond(); });
        if (resetNo) resetNo.addEventListener('click', function() { self.playClick(); self.hideResetDialog(); });

        // Daily bonus dialog
        var bonusOk = document.getElementById('qp-bonus-ok-' + windowId);
        if (bonusOk) bonusOk.addEventListener('click', function() { self.playClick(); self.hideBonusDialog(); });

        var hud = document.getElementById('qp-hud-' + windowId);
        if (hud) {
            hud.addEventListener('click', function(e) {
                var btn = e.target.closest('.qp-hud-btn');
                if (btn && btn.dataset.tool) { self.playClick(); self.setActiveTool(btn.dataset.tool); }
            });
        }

        // Settings gear menu
        var settingsBtn = document.getElementById('qp-settings-btn-' + windowId);
        var settingsMenu = document.getElementById('qp-settings-menu-' + windowId);
        if (settingsBtn && settingsMenu) {
            settingsBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                self.playClick();
                settingsMenu.classList.toggle('visible');
            });
            settingsMenu.addEventListener('click', function(e) {
                var item = e.target.closest('.qp-settings-item');
                if (!item) return;
                self.playClick();
                settingsMenu.classList.remove('visible');
                var action = item.dataset.action;
                if (action === 'stats') self.toggleStatsPanel();
                if (action === 'reset') self.showResetDialog();
            });
        }

        // Stats close button
        var statsClose = document.getElementById('qp-stats-close-' + windowId);
        if (statsClose) {
            statsClose.addEventListener('click', function() { self.playClick(); self.hideStatsPanel(); });
        }

        // Close settings menu on outside click + ResizeObserver
        var container = document.getElementById('qp-' + windowId);
        if (container) {
            container.addEventListener('click', function() {
                if (settingsMenu) settingsMenu.classList.remove('visible');
            });
            if (typeof ResizeObserver !== 'undefined') {
                this._resizeObserver = new ResizeObserver(function() { self.resizeCanvas(); });
                this._resizeObserver.observe(canvas.parentElement);
            }
        }

        if (typeof elxaOS !== 'undefined' && elxaOS.eventBus) {
            this._onWindowClosed = function(data) { if (data && data.id === windowId) self.destroy(); };
            elxaOS.eventBus.on('window.closed', this._onWindowClosed);
        }
    }

    duckAt(x, y) {
        for (let i = this.ducks.length - 1; i >= 0; i--) {
            const duck = this.ducks[i];
            if (duck.releasing) continue;
            const width = this.hasTrait(duck, 'chonky') ? 38 : 32;
            if (Math.abs(x - duck.x) <= width && y >= duck.y - 60 && y <= duck.y + 10) return duck;
        }
        return null;
    }

    handleCanvasClick(e) {
        var canvas = this.canvas;
        if (!canvas) return;
        var rect = canvas.getBoundingClientRect();
        var clickX = (e.clientX - rect.left) / this.scaleX;
        var clickY = (e.clientY - rect.top) / this.scaleY;

        if (this.activeTool === 'camera') {
            this.photography.capture(clickX, clickY);
            return;
        }

        if (this.activeTool === 'food' || this.activeTool === 'treat1' || this.activeTool === 'treat2') {
            this.placeFood(this.activeTool, clickX, clickY);
            return;
        }
        if (this.activeTool === 'ball') {
            this.tossBeachBall(clickX, clickY);
            return;
        }
        if (this.activeTool === 'shovel') {
            var cleaned = this.cleanMess(clickX, clickY);
            if (cleaned > 0) {
                this.earnCoins(cleaned);  // §1 per poop cleaned
                this.stats.totalEarnings += cleaned;
                this.updateStatsPanel();
            }
            return;
        }
        if (this.breedMode) {
            this.handleBreedClick(clickX, clickY);
            return;
        }
        const nest = this.NEST_POS;
        if (this.incubatingEgg && Math.abs(clickX - nest.x) < 35 && clickY > nest.y - 60 && clickY < nest.y + 18) {
            this.hatchery.open('peek');
            return;
        }
        if (this.isInHatchery(clickX, clickY)) {
            this.hatchery.open(this.incubatingEgg ? 'peek' : 'pair');
            return;
        }

        this.selectedDuck = this.duckAt(clickX, clickY);
        this.updateDuckInfoPanel();
    }

    updateDuckInfoPanel() {
        var infoEl = document.getElementById('qp-info-' + this.windowId);
        if (!infoEl) return;
        if (!this.selectedDuck) { infoEl.classList.remove('visible'); return; }
        infoEl.classList.add('visible');
        var duck = this.selectedDuck;
        const friendNote = document.getElementById('qp-info-friend-' + this.windowId);
        if (friendNote) {
            const friend = this.bestFriendOf(duck);
            friendNote.hidden = !friend;
            friendNote.textContent = friend ? 'Usually found with ' + friend.name : '';
        }
        var nameEl = document.getElementById('qp-info-name-' + this.windowId);
        var colorEl = document.getElementById('qp-info-color-' + this.windowId);
        var hungerBar = document.getElementById('qp-info-hunger-' + this.windowId);
        var happyBar = document.getElementById('qp-info-happy-' + this.windowId);
        if (nameEl) nameEl.textContent = duck.name;
        if (colorEl) colorEl.textContent = duck.color.charAt(0).toUpperCase() + duck.color.slice(1);
        var genEl = document.getElementById('qp-info-gen-' + this.windowId);
        if (genEl) genEl.textContent = duck.generation || 1;
        if (hungerBar) hungerBar.style.width = Math.round(duck.hunger) + '%';
        if (happyBar) happyBar.style.width = Math.round(duck.happiness) + '%';
        var valueEl = document.getElementById('qp-info-value-' + this.windowId);
        if (valueEl) valueEl.textContent = '\u00A7' + this.calculateSellPrice(duck);
        // Traits display
        var traitsEl = document.getElementById('qp-info-traits-' + this.windowId);
        var traitsRow = traitsEl ? traitsEl.closest('.qp-info-traits-row') : null;
        if (traitsEl && duck.traits && duck.traits.length > 0) {
            var tNames = [];
            for (var tn = 0; tn < duck.traits.length; tn++) {
                tNames.push(this.getTraitDisplayName(duck.traits[tn]));
            }
            traitsEl.textContent = tNames.join(', ');
            if (traitsRow) traitsRow.style.display = '';
        } else if (traitsRow) {
            traitsRow.style.display = 'none';
        }
        // Hide sell/release for releasing ducks
        var sellBtn = document.getElementById('qp-sell-btn-' + this.windowId);
        var releaseBtn = document.getElementById('qp-release-btn-' + this.windowId);
        if (sellBtn) sellBtn.style.display = duck.releasing ? 'none' : '';
        if (releaseBtn) releaseBtn.style.display = duck.releasing ? 'none' : '';
    }

    // =========================================
    //  RESET POND
    // =========================================
    showResetDialog() {
        var overlay = document.getElementById('qp-reset-overlay-' + this.windowId);
        if (overlay) overlay.classList.add('visible');
    }

    hideResetDialog() {
        var overlay = document.getElementById('qp-reset-overlay-' + this.windowId);
        if (overlay) overlay.classList.remove('visible');
    }

    confirmResetPond() {
        this.hideResetDialog();
        this.photography.reset();
        this.hatchery.reset();
        this.flockBook.reset();
        this.friendships = [];
        this.friendshipTimer = 0;
        // Wipe everything
        this.beachBall = null;
        this.ducks = [];
        this.foodItems = [];
        this.messes = [];
        this.incubatingEgg = null;
        this.selectedDuck = null;
        this.breedMode = false;
        this.breedDuck1 = null;
        this.coins = 500;
        this.lastDailyBonus = null;
        this.stats = { totalHatched: 0, totalSold: 0, totalReleased: 0, totalEarnings: 0 };
        this._pendingSellDuck = null;
        this._pendingReleaseDuck = null;
        this.updateBalance();
        this.updateDuckCount();
        this.updateDuckInfoPanel();
        this.updateStatsPanel();
        this.saveState();
    }

    // =========================================
    //  DAILY BONUS
    // =========================================
    checkDailyBonus() {
        var now = new Date();
        var todayKey = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
        if (this.lastDailyBonus === todayKey) return;  // already claimed today
        this.lastDailyBonus = todayKey;
        this.earnCoins(this.DAILY_BONUS);
        this.showBonusDialog();
        this.saveState();
    }

    showBonusDialog() {
        var overlay = document.getElementById('qp-bonus-overlay-' + this.windowId);
        if (overlay) overlay.classList.add('visible');
    }

    hideBonusDialog() {
        var overlay = document.getElementById('qp-bonus-overlay-' + this.windowId);
        if (overlay) overlay.classList.remove('visible');
    }

    // =========================================
    //  STATS PANEL
    // =========================================
    toggleStatsPanel() {
        var el = document.getElementById('qp-stats-' + this.windowId);
        if (!el) return;
        var showing = el.style.display === 'none' || !el.style.display;
        el.style.display = showing ? 'block' : 'none';
        if (showing) this.updateStatsPanel();
    }

    hideStatsPanel() {
        var el = document.getElementById('qp-stats-' + this.windowId);
        if (el) el.style.display = 'none';
    }

    updateStatsPanel() {
        var hEl = document.getElementById('qp-stat-hatched-' + this.windowId);
        var sEl = document.getElementById('qp-stat-sold-' + this.windowId);
        var rEl = document.getElementById('qp-stat-released-' + this.windowId);
        var eEl = document.getElementById('qp-stat-earnings-' + this.windowId);
        if (hEl) hEl.textContent = this.stats.totalHatched;
        if (sEl) sEl.textContent = this.stats.totalSold;
        if (rEl) rEl.textContent = this.stats.totalReleased;
        if (eEl) eEl.textContent = '\u00A7' + this.stats.totalEarnings;
    }

    // =========================================
    //  PERSISTENCE (save/load via registry)
    // =========================================
    savedDuck(d) {
        return { id:d.id, name:d.name, color:d.color, generation:d.generation, parents:d.parents,
            traits:d.traits || [], x:Math.round(d.x), y:Math.round(d.y), direction:d.direction,
            hunger:Math.round(d.hunger * 10) / 10, happiness:Math.round(d.happiness * 10) / 10 };
    }

    restoreDuck(sd) {
        var duck = this.spawnDuck(
            sd.name, sd.color, sd.x, sd.y,
            sd.generation || 1, sd.parents || null,
            sd.traits || []
        );
        duck.id = sd.id;
        duck.direction = sd.direction || 'down';
        // A duck saved on the old map may now be inside the building.
        duck.y = Math.max(duck.y, this.zones.bounds.y);
        if (this.isInHatchery(duck.x, duck.y)) {
            duck.y = this.zones.hatchery.y + this.zones.hatchery.h + 12;
        }
        duck.zone = this.isInWater(duck.x, duck.y) ? 'water' : 'land';
        duck.hunger = (typeof sd.hunger === 'number') ? sd.hunger : 80;
        duck.happiness = (typeof sd.happiness === 'number') ? sd.happiness : 80;
    }

    async saveState() {
        if (typeof elxaOS === 'undefined' || !elxaOS.registry) return;
        if (!elxaOS.registry.isLoggedIn()) return;

        var state = {
            ducks: this.ducks.filter(d => !d.releasing).map(d => this.savedDuck(d)),
            hatcheryYard: this.hatchery.yard.slice(),
            hatchRecords: { ...this.hatchery.records },
            hatchedColors: [...this.hatchery.colors],
            friendships: this.friendships.map(pair => ({ ...pair })),
            photography: this.photography.savedState(),
            flockBook: this.flockBook.savedState(),
            coins: this.coins,
            lastDailyBonus: this.lastDailyBonus,
            stats: {
                totalHatched: this.stats.totalHatched,
                totalSold: this.stats.totalSold,
                totalReleased: this.stats.totalReleased,
                totalEarnings: this.stats.totalEarnings
            },
            messes: this.messes.slice(),
            incubatingEgg: this.incubatingEgg ? { ...this.incubatingEgg } : null
        };

        try {
            await elxaOS.registry.setState('quackerPond', state);
        } catch (e) {
            console.error('Quacker Pond: save failed', e);
        }
    }

    async loadState() {
        if (typeof elxaOS === 'undefined' || !elxaOS.registry) return false;
        if (!elxaOS.registry.isLoggedIn()) return false;

        try {
            var state = await elxaOS.registry.getState('quackerPond');
            if (!state || !state.ducks) return false;
            this.photography.restore(state.photography);

            // Restore coins
            if (typeof state.coins === 'number') this.coins = state.coins;

            // Restore daily bonus tracking
            if (state.lastDailyBonus) this.lastDailyBonus = state.lastDailyBonus;

            // Restore stats
            if (state.stats) {
                this.stats.totalHatched = state.stats.totalHatched || 0;
                this.stats.totalSold = state.stats.totalSold || 0;
                this.stats.totalReleased = state.stats.totalReleased || 0;
                this.stats.totalEarnings = state.stats.totalEarnings || 0;
            }

            // Restore messes
            if (state.messes && state.messes.length > 0) {
                this.messes = state.messes;
            }

            for (const duck of state.ducks) this.restoreDuck(duck);
            this.hatchery.restore(state);
            this.flockBook.restore(state);
            const flockIds = new Set([...this.ducks, ...this.hatchery.yard].map(duck => duck.id));
            this.friendships = (Array.isArray(state.friendships) ? state.friendships : []).filter(pair =>
                pair && flockIds.has(pair.first) && flockIds.has(pair.second) && pair.first !== pair.second &&
                Number.isInteger(pair.visits) && pair.visits > 0 && pair.visits <= this.FRIENDSHIP_VISITS);

            // Restore incubating egg
            if (state.incubatingEgg) {
                this.incubatingEgg = { elapsed: 0, traits: [], ...state.incubatingEgg };
                if (!this.incubatingEgg.family && this.incubatingEgg.parents) {
                    const flock = [...this.ducks, ...this.hatchery.yard];
                    const parents = this.incubatingEgg.parents.map(id => flock.find(d => d.id === id));
                    if (parents.length === 2 && parents.every(Boolean)) this.incubatingEgg.family =
                        parents.map(d => ({ name:d.name, color:d.color, traits:d.traits || [] }));
                }
            }

            this._stateLoaded = true;
            return true;
        } catch (e) {
            console.error('Quacker Pond: load failed', e);
            return false;
        }
    }

    // =========================================
    //  CLEANUP
    // =========================================
    destroy() {
        this.running = false;
        // Save state before cleanup
        this.saveState();
        this.stopMusic();
        if (this.autoSaveInterval) { clearInterval(this.autoSaveInterval); this.autoSaveInterval = null; }
        if (this.animFrameId) { cancelAnimationFrame(this.animFrameId); this.animFrameId = null; }
        if (this._resizeObserver) { this._resizeObserver.disconnect(); this._resizeObserver = null; }
        if (this._onWindowClosed && typeof elxaOS !== 'undefined' && elxaOS.eventBus) {
            elxaOS.eventBus.off('window.closed', this._onWindowClosed);
        }
        this.ducks = [];
        this.foodItems = [];
        this.messes = [];
        this.incubatingEgg = null;
        this.breedMode = false;
        this.breedDuck1 = null;
        this._pendingSellDuck = null;
        this._pendingReleaseDuck = null;
        this.canvas = null;
        this.ctx = null;
        this.beachBall = null;
    }
}
