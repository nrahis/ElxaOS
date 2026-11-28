// =======================================
// SSSTEAM STORE APP
// Depends on: sssteam-catalog.js, sssteam-installer.js
// =======================================

window.SssteamStore = {
    currentView: 'store',
    featuredGameId: 'sussy_cat',
    _currentDetailId: null,
    // Snoogle runs this script inline at the ElxaOS root. A standalone page uses its own script URL.
    libraryUrl: new URL('sssteam-library.js', document.currentScript?.src ||
        new URL('./assets/interwebs/sssteam/', document.baseURI)).href,
    libraryReady: false,

    init: function() {
        const productId = document.currentScript?.snoogleProduct;
        this.renderStore();
        if (productId && this.getGame(productId)) this.showDetail(productId);
        this.renderWallet();
    },

    // ===== SERVICE HELPERS =====

    _financeReady: function() {
        return typeof elxaOS !== 'undefined' &&
               elxaOS.financeService &&
               elxaOS.financeService.isReady();
    },

    _inventoryReady: function() {
        return typeof elxaOS !== 'undefined' &&
               elxaOS.inventoryService &&
               elxaOS.inventoryService._ready;
    },

    _installerReady: function() {
        return typeof elxaOS !== 'undefined' &&
               elxaOS.installerService &&
               elxaOS.installerService.installedPrograms;
    },

    getWalletBalance: function() {
        if (!this._financeReady()) return null;
        try {
            var balances = elxaOS.financeService.getAccountBalancesSync();
            return balances.checking;
        } catch (e) { return null; }
    },

    renderWallet: function() {
        var walletEl = document.getElementById('sstWallet');
        if (!walletEl) return;

        var balance = this.getWalletBalance();
        if (balance !== null) {
            var snakes = (balance * 2).toFixed(2);
            walletEl.innerHTML = 'Wallet <span class="sst-wallet-amount">' + snakes + ' snakes</span>';
            walletEl.style.display = 'flex';
        } else {
            walletEl.style.display = 'none';
        }
    },

    // ===== OWNERSHIP & INSTALLATION =====

    installedProgram(game) {
        const programs = window.elxaOS?.installerService?.installedPrograms;
        if (!programs || !game) return null;
        for (const program of programs.values()) {
            const type = program.id?.startsWith('installed_orbit_adders_') ? 'orbit_adders' : program.gameData?.type;
            if (type === game.installerData.gameData.type) return program;
        }
        return null;
    },

    playGame(gameId) {
        const game = this.getGame(gameId);
        if (!game) return;
        const active = window.elxaOS?.sssteamActivity?.openWindow(game.installerData.gameData.type);
        if (active && elxaOS.windowManager.windows.has(active)) {
            elxaOS.windowManager.showWindow(active);
            elxaOS.windowManager.focusWindow(active);
            return;
        }
        const program = this.installedProgram(game);
        if (program) elxaOS.launchProgram(program.id);
    },

    isInstalled: function(gameId) {
        var game = this.getGame(gameId);
        if (!game) return false;
        var gameType = game.installerData.gameData.type;

        if (this._installerReady()) return !!this.installedProgram(game);

        // Fallback: localStorage
        try {
            var saved = localStorage.getItem('elxaOS-installed-programs');
            if (!saved) return false;
            var data = JSON.parse(saved);
            return Object.values(data).some(function(p) {
                return p.gameData && p.gameData.type === gameType;
            });
        } catch (e) { return false; }
    },

    isOwned: function(gameId) {
        var game = this.getGame(gameId);
        if (!game) return false;

        if (this._inventoryReady()) {
            try {
                var license = elxaOS.inventoryService.getGameLicense(game.installerData.id);
                if (license) return true;
            } catch (e) { /* fall through */ }
        }

        return this.isInstalled(gameId);
    },

    getOwnershipStatus: function(gameId) {
        if (this.isInstalled(gameId)) return 'installed';
        if (this.isOwned(gameId)) return 'owned';
        return 'not-owned';
    },

    // ===== NAVIGATION =====

    setActiveNav: function(view) {
        document.querySelectorAll('.sst-nav-link').forEach(function(link) {
            link.classList.toggle('active', link.dataset.view === view);
        });
        document.querySelector('.sssteam-root').dataset.view = view;
        this.currentView = view;
    },

    showStore: function() {
        this.setActiveNav('store');
        this._currentDetailId = null;
        document.getElementById('sstStoreView').style.display = 'block';
        document.getElementById('sstDetailView').style.display = 'none';
        document.getElementById('sstLibraryView').style.display = 'none';
        this.renderWallet();
    },

    showDetail: function(gameId) {
        this.setActiveNav('store');
        this._currentDetailId = gameId;
        document.getElementById('sstStoreView').style.display = 'none';
        document.getElementById('sstDetailView').style.display = 'block';
        document.getElementById('sstLibraryView').style.display = 'none';
        this.renderDetail(gameId);
        this.renderWallet();
    },

    showLibrary: function() {
        this.setActiveNav('library');
        this._currentDetailId = null;
        document.getElementById('sstStoreView').style.display = 'none';
        document.getElementById('sstDetailView').style.display = 'none';
        document.getElementById('sstLibraryView').style.display = 'block';
        this.renderLibrary();
        this.renderWallet();
    },

    // ===== HELPERS =====

    getGame: function(id) {
        return SSSTEAM_CATALOG.find(function(g) { return g.id === id; });
    },

    renderStars: function(rating) {
        var full = Math.floor(rating);
        var half = rating % 1 >= 0.5 ? 1 : 0;
        var empty = 5 - full - half;
        return '\u2605'.repeat(full) + (half ? '\u00BD' : '') + '\u2606'.repeat(empty);
    },

    // ===== RENDER STORE =====

    renderCatalogueCover: function(game) {
        var image = game.cardImage || game.heroImage;
        return image ? '<img src="' + image + '" alt="' + game.name + '">' : game.icon;
    },

    renderStore: function() {
        var self = this;

        // Featured game
        var featured = this.getGame(this.featuredGameId);
        var featuredEl = document.getElementById('sstFeatured');
        if (featured) {
            featuredEl.innerHTML =
                '<div class="sst-featured" onclick="SssteamStore.showDetail(\'' + featured.id + '\')">' +
                    '<div class="sst-featured-img" style="background: linear-gradient(135deg, ' + featured.heroColor + ', #0d1b2a);">' +
                        this.renderCatalogueCover(featured) +
                    '</div>' +
                    '<div class="sst-featured-info">' +
                        '<div class="sst-featured-title">' + featured.name + '</div>' +
                        '<div class="sst-featured-desc">' + featured.shortDesc + '</div>' +
                        '<div class="sst-featured-tags">' +
                            featured.tags.map(function(t) { return '<span class="sst-tag">' + t + '</span>'; }).join('') +
                        '</div>' +
                        '<div class="sst-featured-price ' + (featured.price === 0 ? 'sst-price-free' : 'sst-price') + '">' + featured.priceDisplay + '</div>' +
                    '</div>' +
                '</div>';
        }

        // Free games
        var freeGames = SSSTEAM_CATALOG.filter(function(g) { return g.price === 0; });
        document.getElementById('sstFreeGames').innerHTML = freeGames.map(function(g) { return self.renderCard(g); }).join('');

        // Paid games
        var paidGames = SSSTEAM_CATALOG.filter(function(g) { return g.price > 0; });
        document.getElementById('sstPaidGames').innerHTML = paidGames.map(function(g) { return self.renderCard(g); }).join('');
    },

    renderCard: function(game) {
        return '' +
            '<div class="sst-game-card" onclick="SssteamStore.showDetail(\'' + game.id + '\')">' +
                '<div class="sst-card-img" style="background: linear-gradient(135deg, ' + game.heroColor + ', #16202c);">' +
                    this.renderCatalogueCover(game) +
                '</div>' +
                '<div class="sst-card-body">' +
                    '<div class="sst-card-title">' + game.name + '</div>' +
                    '<div class="sst-card-tags">' +
                        game.tags.slice(0, 3).map(function(t) { return '<span class="sst-tag">' + t + '</span>'; }).join('') +
                    '</div>' +
                    '<div class="sst-card-bottom">' +
                        '<span class="sst-card-rating">' + this.renderStars(game.rating) + ' ' + game.rating + '</span>' +
                        '<span class="' + (game.price === 0 ? 'sst-price-free' : 'sst-price') + '">' + game.priceDisplay + '</span>' +
                    '</div>' +
                '</div>' +
            '</div>';
    },

    // ===== RENDER DETAIL =====

    renderDetail: function(gameId) {
        var game = this.getGame(gameId);
        if (!game) return;
        this._currentDetailId = gameId;

        var status = this.getOwnershipStatus(gameId);
        var heroContent = game.heroImage
            ? '<img src="' + game.heroImage + '" alt="' + game.name + '">'
            : game.icon;

        // Buy/Install/Uninstall buttons based on ownership status
        const action = status === 'installed' ? 'playGame' :
            status === 'owned' || game.price === 0 ? 'installGame' : 'buyGame';
        const label = { playGame: 'Play', installGame: 'Install', buyGame: 'Purchase' }[action];
        const heading = status === 'not-owned' ? (game.price ? 'Buy ' : 'Play ') + game.name : game.name;
        const canGift = game.price === 0 || status !== 'not-owned';
        const purchasePanel = `
            <div class="sst-acquire">
                <div class="sst-acquire-main">
                    <h2>${heading}</h2>
                    <div class="sst-acquire-controls">
                        <span>${status === 'installed' ? 'Installed' : status === 'owned' ? 'In your library' : game.priceDisplay}</span>
                        <button class="sst-client-btn ${action === 'installGame' ? '' : 'sst-positive'}" onclick="SssteamStore.${action}('${game.id}')">${label}</button>
                    </div>
                </div>
                ${canGift ? `<div class="sst-acquire-extra">
                    <button onclick="SssteamStore.buyGame('${game.id}')">${game.price ? 'Buy a gift copy · ' + game.priceDisplay : 'Get a free gift copy'}</button>
                    ${status === 'installed' ? `<button onclick="SssteamStore.uninstallGame('${game.id}')">Uninstall</button>` : ''}
                </div>` : ''}
            </div>`;

        // Screenshots
        var screenshotsHTML = '';
        if (game.screenshots && game.screenshots.length > 0) {
            screenshotsHTML =
                '<div class="sst-screenshots">' +
                    '<h3>Screenshots</h3>' +
                    '<div class="sst-screenshot-grid">' +
                        game.screenshots.map(function(s) {
                            return '<div class="sst-screenshot-thumb">' +
                                '<img src="' + s.src + '" alt="' + s.caption + '" title="' + s.caption + '">' +
                            '</div>';
                        }).join('') +
                    '</div>' +
                '</div>';
        }

        // Reviews
        var self = this;
        var reviewsHTML = game.reviews.map(function(r) {
            return '' +
                '<div class="sst-review">' +
                    '<div class="sst-review-header">' +
                        '<span class="sst-review-author">' + r.author + '</span>' +
                        '<span class="sst-review-rating">' + self.renderStars(r.rating) + '</span>' +
                    '</div>' +
                    '<div class="sst-review-text">' + r.text + '</div>' +
                    '<div class="sst-review-helpful">' + r.helpful + ' people found this helpful</div>' +
                '</div>';
        }).join('');

        document.getElementById('sstDetailView').innerHTML =
            '<button class="sst-back-btn" onclick="SssteamStore.showStore()">\u2190 Back to Store</button>' +

            '<div class="sst-detail-header">' +
                '<div class="sst-detail-hero" style="background: linear-gradient(135deg, ' + game.heroColor + ', #0d1b2a);">' +
                    heroContent +
                '</div>' +
                '<div class="sst-detail-sidebar">' +
                    '<div class="sst-detail-title">' + game.name + '</div>' +
                    '<div class="sst-detail-meta">' +
                        '<span>Developer: ' + game.author + '</span>' +
                        '<span>Version: ' + game.version + '</span>' +
                    '</div>' +
                    '<div class="sst-detail-tags">' +
                        game.tags.map(function(t) { return '<span class="sst-tag">' + t + '</span>'; }).join('') +
                    '</div>' +
                    '<div class="sst-detail-rating">' +
                        '<span class="sst-stars">' + this.renderStars(game.rating) + '</span>' +
                        '<span class="sst-rating-text">' + game.rating + '/5 (' + game.reviewCount.toLocaleString() + ' reviews)</span>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            purchasePanel +

            screenshotsHTML +

            '<div class="sst-detail-body">' +
                '<div>' +
                    '<div class="sst-detail-desc">' +
                        '<h3>About This Game</h3>' +
                        '<p>' + game.description + '</p>' +
                        '<h3>Features</h3>' +
                        '<ul class="sst-features-list">' +
                            game.features.map(function(f) { return '<li>' + f + '</li>'; }).join('') +
                        '</ul>' +
                    '</div>' +
                    '<div class="sst-reviews">' +
                        '<div class="sst-section-header">User Reviews</div>' +
                        reviewsHTML +
                    '</div>' +
                '</div>' +
                '<div class="sst-sysreq">' +
                    '<h3>System Requirements</h3>' +
                    '<div class="sst-sysreq-item">' +
                        '<span class="sst-sysreq-label">OS</span>' +
                        '<span class="sst-sysreq-value">' + game.sysReqs.os + '</span>' +
                    '</div>' +
                    '<div class="sst-sysreq-item">' +
                        '<span class="sst-sysreq-label">Memory</span>' +
                        '<span class="sst-sysreq-value">' + game.sysReqs.ram + '</span>' +
                    '</div>' +
                    '<div class="sst-sysreq-item">' +
                        '<span class="sst-sysreq-label">Storage</span>' +
                        '<span class="sst-sysreq-value">' + game.sysReqs.disk + '</span>' +
                    '</div>' +
                    '<div class="sst-sysreq-item">' +
                        '<span class="sst-sysreq-label">Display</span>' +
                        '<span class="sst-sysreq-value">' + game.sysReqs.display + '</span>' +
                    '</div>' +
                '</div>' +
            '</div>';
    },

    // ===== ACTIONS =====

    installGame: function(gameId) {
        var game = this.getGame(gameId);
        if (!game) return;

        // Add free game license if not already owned
        if (game.price === 0 && this._inventoryReady() &&
            (!this.isOwned(gameId) || elxaOS.inventoryService.getGameLicense(game.installerData.id)?.giftOnly)) {
            try {
                elxaOS.inventoryService.addGameLicense(game.installerData.id, {
                    name: game.name,
                    purchasePrice: 0
                });
            } catch (e) {
                console.warn('[Sssteam] Could not add free game license:', e);
            }
        }

        // Launch the themed installer
        SssteamInstaller.install(game);
    },

    uninstallGame: function(gameId) {
        var game = this.getGame(gameId);
        if (!game) return;
        SssteamInstaller.uninstall(game);
    },

    async addPurchasedCopy(game, giftCopy) {
        const inventory = elxaOS.inventoryService;
        const data = { name: game.name, purchasePrice: game.price };
        // Some older installations predate inventory licenses.
        if (this.isInstalled(game.id) && !inventory.getGameLicense(game.installerData.id)) {
            await inventory.addGameLicense(game.installerData.id, data);
        }
        if (!await inventory.addGameLicense(game.installerData.id, {...data, giftCopy})) throw new Error('Game license was not saved.');
    },

    buyGame: async function(gameId) {
        var game = this.getGame(gameId);
        if (!game || !this._inventoryReady() || window.elxaMockPayment?.isOpen) return;
        if (game.price === 0) {
            await this.addPurchasedCopy(game, true);
            ElxaUI.showMessage(game.name + ' is ready to send in Messenger.', 'success');
            if (this._currentDetailId === game.id) this.renderDetail(game.id);
            return;
        }

        const gift = this.isOwned(game.id);
        const storeRoot = document.querySelector('.sssteam-root');
        purchaseProduct({
            name: game.name,
            price: game.priceDisplay,
            description: game.shortDesc,
            onPaid: async () => {
                await this.addPurchasedCopy(game, gift);
                if (storeRoot?.isConnected) this.refreshGame(game);
            },
            onCheckoutReady: modal => {
                modal.classList.add('sst-checkout');
                const brand = modal.querySelector('.elxa-payment-wordmark');
                brand.textContent = 'SSSTEAM';
                brand.setAttribute('aria-label', 'Sssteam');
                modal.querySelector('.elxa-payment-order-summary').insertAdjacentHTML('afterbegin', this.renderCatalogueCover(game));
                modal.querySelector('.elxa-payment-order-summary h3').textContent = gift ? 'Gift copy' : 'Your game';
                modal.querySelector('.elxa-payment-btn-primary').textContent = 'Purchase ' + game.priceDisplay;
            },
            onReceiptReady: (receipt, delivered) => {
                receipt.querySelector('.elxa-payment-success-icon').outerHTML = this.renderCatalogueCover(game);
                receipt.querySelector('.elxa-payment-success-message').textContent = delivered
                    ? (gift ? 'Your gift copy is ready to send in Messenger.' : game.name + ' is now in your library.')
                    : 'Payment received. The game license could not be saved.';
                if (delivered && !gift && storeRoot?.isConnected) {
                    const install = document.createElement('button');
                    install.className = 'sst-client-btn';
                    install.textContent = 'Install game';
                    install.onclick = () => {
                        window.elxaMockPayment.closePaymentDialog();
                        this.installGame(game.id);
                    };
                    receipt.querySelector('.elxa-payment-btn').after(install);
                }
            }
        });
    },

    refreshGame(game) {
        this.renderWallet();
        if (this.currentView === 'library') this.renderLibrary();
        else if (this._currentDetailId === game.id) this.renderDetail(game.id);
    },

    // ===== RENDER LIBRARY =====

    async renderLibrary() {
        const root = document.getElementById('sstLibraryView');
        if (!this.libraryReady) {
            root.textContent = 'Loading your library…';
            try {
                await Promise.all([
                    window.SssteamLibrary || import(this.libraryUrl),
                    window.elxaOS?.loadSssteamActivity?.()
                ]);
            } catch (error) {
                if (root.isConnected) root.textContent = 'Your library could not load. Select Library to try again.';
                console.error('Could not load the Sssteam library', error);
                return;
            }
        }
        if (!root.isConnected || this.currentView !== 'library') return;
        if (!this.libraryReady) {
            SssteamLibrary.init();
            this.libraryReady = true;
        }
        SssteamLibrary.render();
    }
};

// Initialize on load
window.SssteamStore.init();
