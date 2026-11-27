// =======================================
// ELXASTORE — ElxaCorp App Marketplace
// Depends on: appstore-catalog.js
// =======================================
(function() {
    'use strict';
    const formatSnakes = value => '§' + (value * 2).toFixed(2);

    // ===== MDI HELPER =====
    function mdi(name) {
        return '<span class="mdi mdi-' + name + ' elxa-icon-ui"></span>';
    }
    function mdiRaw(cls) {
        return '<span class="mdi ' + cls + ' elxa-icon-ui"></span>';
    }

    function appIcon(app) {
        if (typeof ElxaIcons !== 'undefined' && ElxaIcons.customIcons[app.id]) {
            return ElxaIcons.render(app.id, 'desktop');
        }
        return '<span class="mdi ' + app.icon + '"></span>';
    }

    // ===== CATEGORIES =====
    var CATEGORIES = [
        { id: 'all', label: 'All Apps', icon: 'mdi-apps' },
        { id: 'Productivity', label: 'Productivity', icon: 'mdi-briefcase' },
        { id: 'Utilities', label: 'Utilities', icon: 'mdi-wrench' },
        { id: 'Creative', label: 'Creative', icon: 'mdi-palette' },
        { id: 'Education', label: 'Education', icon: 'mdi-school' },
        { id: 'Social', label: 'Social', icon: 'mdi-account-group' },
        { id: 'Business', label: 'Business', icon: 'mdi-chart-line' },
        { id: 'Entertainment', label: 'Entertainment', icon: 'mdi-movie-open' }
    ];

    var store = {
        currentView: 'store',
        currentCategory: 'all',
        searchQuery: '',
        libraryQuery: '',
        libraryFilter: 'all',
        _currentDetailId: null,

        // ===== INIT =====
        init: function() {
            this.renderStore();
            this.renderWallet();
            this._bindSearch();
            const library = document.getElementById('esLibraryView');
            library.addEventListener('click', event => this._onLibraryClick(event));
            library.addEventListener('keydown', event => {
                const menu = library.querySelector('details[open]');
                if (event.key === 'Escape' && menu) {
                    menu.open = false;
                    menu.querySelector('summary').focus();
                }
            });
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
            var el = document.getElementById('esWallet');
            if (!el) return;
            var balance = this.getWalletBalance();
            if (balance !== null) {
                el.textContent = 'Wallet · ' + formatSnakes(balance);
                el.style.display = 'flex';
            } else {
                el.style.display = 'none';
            }
        },

        // ===== CATALOG HELPERS =====
        getCatalog: function() {
            return window.ELXASTORE_CATALOG || [];
        },
        getComingSoon: function() {
            return window.ELXASTORE_COMING_SOON || [];
        },
        getApp: function(id) {
            return this.getCatalog().find(function(a) { return a.id === id; });
        },
        getFilteredApps: function() {
            var cat = this.currentCategory;
            var q = this.searchQuery.toLowerCase().trim();
            return this.getCatalog().filter(function(app) {
                if (cat !== 'all' && app.category !== cat) return false;
                if (q) {
                    var searchable = (app.name + ' ' + app.shortDesc + ' ' + app.description + ' ' + app.tags.join(' ')).toLowerCase();
                    if (searchable.indexOf(q) === -1) return false;
                }
                return true;
            });
        },

        // ===== OWNERSHIP =====
        installedIds: function(app) {
            var ids = new Set();
            if (!app || !this._installerReady()) return ids;
            var type = app.installerData.gameData.type;
            for (var [id, info] of elxaOS.installerService.installedPrograms) {
                if (info.gameData?.type === type && (!info.source || info.source === 'elxastore')) ids.add(id);
            }
            return ids;
        },
        isInstalled: function(appId) {
            return this.installedIds(this.getApp(appId)).size > 0;
        },
        isOwned: function(appId) {
            var app = this.getApp(appId);
            if (!app) return false;
            if (this._inventoryReady()) {
                try {
                    var license = elxaOS.inventoryService.getGameLicense(app.installerData.id);
                    if (license) return true;
                } catch (e) { /* fall through */ }
            }
            return this.isInstalled(appId);
        },
        getOwnershipStatus: function(appId) {
            if (this.isInstalled(appId)) return 'installed';
            if (this.isOwned(appId)) return 'owned';
            var app = this.getApp(appId);
            if (app && app.price === 0) return 'free';
            return 'not_owned';
        },

        // ===== NAVIGATION =====
        showStore: function() {
            this.currentView = 'store';
            this._currentDetailId = null;
            document.getElementById('esStoreView').style.display = '';
            document.getElementById('esDetailView').style.display = 'none';
            document.getElementById('esLibraryView').style.display = 'none';
            this._setActiveNav('store');
            this.renderStore();
        },
        showLibrary: function() {
            this.currentView = 'library';
            this._currentDetailId = null;
            document.getElementById('esStoreView').style.display = 'none';
            document.getElementById('esDetailView').style.display = 'none';
            document.getElementById('esLibraryView').style.display = '';
            this._setActiveNav('library');
            this.renderLibrary();
        },
        showDetail: function(appId) {
            this._currentDetailId = appId;
            document.getElementById('esStoreView').style.display = 'none';
            document.getElementById('esDetailView').style.display = '';
            document.getElementById('esLibraryView').style.display = 'none';
            this.renderDetail(appId);
        },
        _setActiveNav: function(view) {
            const search = document.getElementById('esSearch');
            search.value = view === 'library' ? this.libraryQuery : this.searchQuery;
            search.placeholder = view === 'library' ? 'Search my apps' : 'Search apps';
            search.setAttribute('aria-label', search.placeholder);
            var links = document.querySelectorAll('.es-nav-link');
            links.forEach(function(l) {
                l.classList.toggle('active', l.dataset.view === view);
            });
        },

        // ===== SEARCH =====
        _bindSearch: function() {
            var self = this;
            var input = document.getElementById('esSearch');
            if (!input) return;
            input.addEventListener('input', function() {
                if (self.currentView === 'library') {
                    self.libraryQuery = this.value;
                    self.showLibrary();
                } else {
                    self.searchQuery = this.value;
                    self.showStore();
                }
            });
        },

        // ===== RENDER: STORE =====
        renderStore: function() {
            var container = document.getElementById('esStoreView');
            if (!container) return;
            var apps = this.getFilteredApps();
            var comingSoon = this.getComingSoon();
            var html = '';

            const featured = this.getApp('pixel-studio');
            if (featured && this.currentCategory === 'all' && !this.searchQuery) {
                html += `<div class="es-feature">
                    <img class="es-feature-art" src="./assets/interwebs/elxastore/pixel-studio-feature.webp" alt="">
                    <div class="es-feature-copy"><span>Featured app</span>
                    <h1>${featured.name}</h1><p>Draw your own pixel-art wallpaper.</p>
                    <button type="button" class="es-feature-link" data-id="${featured.id}">View app</button></div>
                </div>`;
            }
            const categories = CATEGORIES.filter(cat => cat.id === 'all' ||
                [...this.getCatalog(), ...comingSoon].some(app => app.category === cat.id));
            html += `<div class="es-browse-tools"><h2>${this.searchQuery ? 'Search results' : 'Apps'}</h2>
                <select class="es-category-select" aria-label="Filter apps by category">
                ${categories.map(cat => `<option value="${cat.id}" ${this.currentCategory === cat.id ? 'selected' : ''}>${cat.label}</option>`).join('')}
                </select></div>`;

            // App grid
            if (apps.length > 0) {
                // Separate free and paid
                var free = apps.filter(function(a) { return a.price === 0; });
                var paid = apps.filter(function(a) { return a.price > 0; });

                if (free.length > 0) {
                    html += '<div class="es-section-header">Free apps</div>';
                    html += '<div class="es-app-grid">';
                    for (var j = 0; j < free.length; j++) html += this._renderCard(free[j]);
                    html += '</div>';
                }
                if (paid.length > 0) {
                    html += '<div class="es-section-header">Paid apps</div>';
                    html += '<div class="es-app-grid">';
                    for (var k = 0; k < paid.length; k++) html += this._renderCard(paid[k]);
                    html += '</div>';
                }
            } else if (this.searchQuery) {
                html += '<div class="es-empty">' + mdi('magnify-close') + ' No apps match your search.</div>';
            } else {
                html += '<div class="es-empty">' + mdi('package-variant') + ' No apps in this category yet.</div>';
            }

            // Coming Soon
            if (this.currentCategory === 'all' && !this.searchQuery && comingSoon.length > 0) {
                html += '<div class="es-section-header">Coming soon</div>';
                html += '<div class="es-app-grid">';
                for (var m = 0; m < comingSoon.length; m++) {
                    html += this._renderComingSoonCard(comingSoon[m]);
                }
                html += '</div>';
            } else if (apps.length === 0 && !this.searchQuery) {
                // Show coming soon in empty categories too
                var catCS = comingSoon.filter(function(c) { return c.category === store.currentCategory; });
                if (catCS.length > 0) {
                    html += '<div class="es-section-header">Coming soon</div>';
                    html += '<div class="es-app-grid">';
                    for (var n = 0; n < catCS.length; n++) {
                        html += this._renderComingSoonCard(catCS[n]);
                    }
                    html += '</div>';
                }
            }

            container.innerHTML = html;

            var self = this;
            container.querySelector('.es-category-select').onchange = event => {
                this.currentCategory = event.target.value;
                this.renderStore();
                container.querySelector('.es-category-select').focus({ preventScroll: true });
            };

            // Bind card clicks
            container.querySelectorAll('button[data-id]').forEach(function(card) {
                card.addEventListener('click', function() {
                    var id = this.dataset.id;
                    if (id) self.showDetail(id);
                });
            });
        },

        _renderCard: function(app) {
            var status = this.getOwnershipStatus(app.id);
            const price = status === 'installed' ? 'Installed' : status === 'owned' ? 'Owned' : app.price ? formatSnakes(app.price) : 'Free';
            return `<button type="button" class="es-app-card" data-id="${app.id}">
                <span class="es-card-icon">${appIcon(app)}</span>
                <span class="es-card-info"><strong class="es-card-name">${app.name}</strong>
                <span class="es-card-meta">${app.category} · ${app.rating.toFixed(1)} <span aria-label="stars">★</span></span>
                <span class="es-price">${price}</span></span></button>`;
        },

        _renderComingSoonCard: function(app) {
            return '<div class="es-app-card es-coming-soon">' +
                '<div class="es-card-icon" style="--es-app-color:' + (app.heroColor || '#666') + '">' +
                    appIcon(app) +
                '</div>' +
                '<div class="es-card-info">' +
                    '<div class="es-card-name">' + app.name + ' <span class="es-badge es-badge-soon">' + '' + 'Coming soon</span></div>' +
                    '<div class="es-card-author">' + app.author + '</div>' +
                    '<div class="es-card-desc">' + app.shortDesc + '</div>' +
                '</div>' +
            '</div>';
        },

        _renderStars: function(rating) {
            var html = '';
            for (var i = 1; i <= 5; i++) {
                if (rating >= i) html += '<span class="es-star full">' + mdi('star') + '</span>';
                else if (rating >= i - 0.5) html += '<span class="es-star half">' + mdi('star-half-full') + '</span>';
                else html += '<span class="es-star empty">' + mdi('star-outline') + '</span>';
            }
            return html;
        },

        // ===== RENDER: DETAIL =====
        renderDetail: function(appId) {
            var container = document.getElementById('esDetailView');
            var app = this.getApp(appId);
            if (!container || !app) return;

            var status = this.getOwnershipStatus(appId);
            var actionBtn = this._getActionButton(app, status);
            var stars = this._renderStars(app.rating);

            var html = '';
            // Back button
            html += '<button class="es-back-btn" id="esBackBtn">' + mdi('arrow-left') + (this.currentView === 'library' ? ' Back to My apps' : ' Back to Store') + '</button>';

            // Hero
            html += '<div class="es-detail-hero" style="--es-app-color:' + (app.heroColor || '#1a73e8') + '">' +
                '<div class="es-detail-hero-icon">' + appIcon(app) + '</div>' +
                '<div class="es-detail-hero-info">' +
                    '<h1 class="es-detail-name">' + app.name + '</h1>' +
                    '<div class="es-detail-author">' + app.author + '</div>' +
                    '<div class="es-detail-meta">' +
                        '<span>v' + app.version + '</span>' +
                        '<span>' + app.category + '</span>' +
                        '<span>' + stars + ' ' + app.rating + ' (' + app.reviewCount + ' reviews)</span>' +
                    '</div>' +
                    '<div class="es-detail-actions">' + actionBtn + '</div>' +
                '</div>' +
            '</div>';

            // Body
            html += '<div class="es-detail-body">';

            // Description
            html += '<div class="es-detail-section">' +
                '<h2>About This App</h2>' +
                '<p>' + app.description + '</p>' +
            '</div>';

            // Features
            if (app.features && app.features.length) {
                html += '<div class="es-detail-section">' +
                    '<h2>Features</h2><ul class="es-feature-list">';
                for (var i = 0; i < app.features.length; i++) {
                    html += '<li>' + mdi('check') + ' ' + app.features[i] + '</li>';
                }
                html += '</ul></div>';
            }

            // Tags
            if (app.tags && app.tags.length) {
                html += '<div class="es-detail-section"><h2>Tags</h2><div class="es-tags">';
                for (var t = 0; t < app.tags.length; t++) {
                    html += '<span class="es-tag">' + app.tags[t] + '</span>';
                }
                html += '</div></div>';
            }

            // Reviews
            if (app.reviews && app.reviews.length) {
                html += '<div class="es-detail-section"><h2>User Reviews</h2>';
                for (var r = 0; r < app.reviews.length; r++) {
                    var rev = app.reviews[r];
                    html += '<div class="es-review">' +
                        '<div class="es-review-header">' +
                            '<strong>' + rev.author + '</strong> ' + this._renderStars(rev.rating) +
                        '</div>' +
                        '<p>' + rev.text + '</p>' +
                        '<div class="es-review-helpful">' + mdi('thumb-up-outline') + ' ' + rev.helpful + ' found this helpful</div>' +
                    '</div>';
                }
                html += '</div>';
            }

            html += '</div>'; // end detail-body

            container.innerHTML = html;

            // Bind back button
            var self = this;
            document.getElementById('esBackBtn').addEventListener('click', function() {
                if (self.currentView === 'library') self.showLibrary();
                else self.showStore();
            });

            // Bind action buttons
            this._bindDetailActions(container, app);
        },

        _getActionButton: function(app, status) {

            switch (status) {
                case 'installed':
                    return '<button class="es-btn es-btn-install" data-action="open">Open</button>' +
                           '<button class="es-btn es-btn-uninstall" data-action="uninstall">' + mdi('delete') + ' Uninstall</button>';
                case 'owned':
                    return '<button class="es-btn es-btn-install" data-action="install">' + mdi('download') + ' Install</button>';
                case 'free':
                    return '<button class="es-btn es-btn-install" data-action="install">' + mdi('download') + ' Install — Free</button>';
                default:
                    return '<button class="es-btn es-btn-buy" data-action="buy">' + 'Buy · ' + formatSnakes(app.price) + '</button>';
            }
        },

        _bindDetailActions: function(container, app) {
            var self = this;
            container.querySelectorAll('[data-action]').forEach(function(btn) {
                btn.addEventListener('click', function() {
                    var action = this.dataset.action;
                    if (action === 'open') self.openApp(app);
                    else if (action === 'install') self.installApp(app);
                    else if (action === 'buy') self.buyApp(app);
                    else if (action === 'uninstall') self.uninstallApp(app);
                });
            });
        },

        // ===== RENDER: LIBRARY =====
        openApp(app) {
            const programId = this.installedIds(app).values().next().value;
            if (programId) elxaOS.launchProgram(programId);
            else if (this._currentDetailId) this.renderDetail(app.id);
            else this.renderLibrary();
        },

        _onLibraryClick(event) {
            const container = event.currentTarget;
            const openMenu = container.querySelector('details[open]');
            if (openMenu && !event.target.closest('summary')) openMenu.open = false;
            const filter = event.target.closest('[data-library-filter]');
            if (filter) {
                this.libraryFilter = filter.dataset.libraryFilter;
                this.renderLibrary();
                container.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
                return;
            }
            const button = event.target.closest('button[data-action]');
            if (!button) return;
            if (button.dataset.action === 'browse') return this.showStore();
            const app = this.getApp(button.closest('[data-app]').dataset.app);
            switch (button.dataset.action) {
                case 'detail': this.showDetail(app.id); break;
                case 'open': this.openApp(app); break;
                case 'install': this.installApp(app); break;
                case 'uninstall': this.uninstallApp(app); break;
            }
        },

        renderLibrary() {
            const container = document.getElementById('esLibraryView');
            if (!container) return;
            const library = this.getCatalog().map(app => ({ app, status: this.getOwnershipStatus(app.id) }))
                .filter(entry => entry.status === 'installed' || entry.status === 'owned')
                .sort((a, b) => a.app.name.localeCompare(b.app.name));
            const heading = '<h1 class="es-library-heading">My apps</h1>';
            if (!library.length) {
                container.innerHTML = heading + `<div class="es-library-empty">
                    <img src="./assets/interwebs/elxastore/icon.svg" alt="">
                    <h2>Your library is empty</h2><p>Apps you get from ElxaStore appear here.</p>
                    <button class="es-btn es-btn-install" data-action="browse">Browse the store</button></div>`;
                return;
            }
            const count = library.filter(entry => entry.status === 'installed').length;
            const filters = [
                ['all', 'All apps', library.length], ['installed', 'Installed', count], ['owned', 'Ready to install', library.length - count]
            ];
            const query = this.libraryQuery.trim().toLowerCase();
            const visible = library.filter(({ app, status }) =>
                (this.libraryFilter === 'all' || status === this.libraryFilter) &&
                (app.name + ' ' + app.author + ' ' + app.category).toLowerCase().includes(query));
            const rows = visible.map(({ app, status }) => {
                const installed = status === 'installed';
                return `<li class="es-library-row" data-app="${app.id}">
                    <button class="es-library-product" data-action="detail" aria-label="View ${app.name} details">
                        <span class="es-library-icon" aria-hidden="true">${appIcon(app)}</span>
                        <span class="es-library-info"><strong>${app.name}</strong><small>${app.author}</small></span></button>
                    <div class="es-library-edition">${app.category}<small>Version ${app.version}</small></div>
                    <button class="es-library-action" data-action="${installed ? 'open' : 'install'}"
                        aria-label="${installed ? 'Open' : 'Install'} ${app.name}">${installed ? 'Open' : 'Install'}</button>
                    <details class="es-library-more" name="es-library-options">
                        <summary aria-label="More options for ${app.name}" title="More options">···</summary>
                        <div><button data-action="detail">View details</button>
                            ${installed ? '<button data-action="uninstall">Uninstall</button>' : ''}</div>
                    </details></li>`;
            }).join('');
            container.innerHTML = heading + `<div class="es-library-filters" role="group" aria-label="Filter your apps">
                ${filters.map(([id, label, n]) => `<button data-library-filter="${id}" aria-pressed="${this.libraryFilter === id}">${label} <span>${n}</span></button>`).join('')}
                </div>` + (rows ? `<ul class="es-library-list">${rows}</ul>` :
                    `<p class="es-library-empty-filter">${query ? 'No matching apps.' : this.libraryFilter === 'installed' ? 'No apps installed.' : 'All your apps are installed.'}</p>`);
        },

        // ===== PURCHASE =====
        buyApp: function(app) {
            if (window.elxaMockPayment?.isOpen || this.isOwned(app.id)) return;
            if (!this._financeReady() || !this._inventoryReady()) {
                ElxaUI.showMessage('Sign in to ElxaOS to purchase an app.', 'info');
                return;
            }
            const storeRoot = document.querySelector('.elxastore-root');
            purchaseProduct({
                name: app.name,
                price: formatSnakes(app.price),
                priceValue: app.price,
                formatBalance: formatSnakes,
                onCheckoutReady: modal => {
                    modal.classList.add('es-checkout');
                    const brand = modal.querySelector('.elxa-payment-wordmark');
                    brand.removeAttribute('aria-label');
                    brand.innerHTML = '<img src="./assets/interwebs/elxastore/icon.svg" alt="">ElxaStore';
                    modal.querySelector('#elxa-checkout-title').textContent = 'Confirm purchase';
                    const summary = modal.querySelector('.elxa-payment-order-summary');
                    summary.querySelector('h3').remove();
                    summary.insertAdjacentHTML('afterbegin', `<div class="es-checkout-icon">${appIcon(app)}</div>`);
                    summary.querySelector('.elxa-payment-product-name').insertAdjacentHTML('afterend', `<div class="es-checkout-publisher">${app.author}</div>`);
                    modal.querySelector('.elxa-payment-btn-primary').textContent = 'Buy for ' + formatSnakes(app.price);
                },
                onPaid: async () => {
                    const saved = await elxaOS.inventoryService.addGameLicense(app.installerData.id, {
                        name: app.name, purchasePrice: app.price
                    });
                    if (!saved) throw new Error('App license could not be saved.');
                    if (storeRoot.isConnected) {
                        this.renderWallet();
                        if (this._currentDetailId === app.id) this.renderDetail(app.id);
                        else if (this.currentView === 'library') this.renderLibrary();
                    }
                },
                onReceiptReady: (receipt, delivered) => {
                    receipt.querySelector('.elxa-payment-success-icon').outerHTML = `<div class="es-checkout-icon">${appIcon(app)}</div>`;
                    receipt.querySelector('h2').textContent = app.name;
                    receipt.querySelector('h2 + p').textContent = delivered ? 'Added to My apps' : 'Payment received';
                    const message = receipt.querySelector('.elxa-payment-success-message');
                    if (delivered) message.remove();
                    else message.textContent = 'The app license could not be saved.';
                    if (delivered && storeRoot.isConnected) {
                        const install = document.createElement('button');
                        install.className = 'elxa-payment-btn elxa-payment-btn-primary';
                        install.textContent = 'Install app';
                        install.onclick = () => {
                            window.elxaMockPayment.closePaymentDialog();
                            this.installApp(app);
                        };
                        const close = receipt.querySelector('button');
                        close.classList.remove('elxa-payment-btn-primary');
                        close.after(install);
                    }
                }
            });
        },

        // ===== INSTALL =====
        installApp: function(app) {
            if (this.isInstalled(app.id)) {
                ElxaUI.showMessage(app.name + ' is already installed!', 'info');
                return;
            }
            this._showInstallDialog(app);
        },

        _installSteps: {
            _default: [
                { text: 'Downloading app package...', mdi: 'mdi-cloud-download' },
                { text: 'Verifying integrity...', mdi: 'mdi-shield-check' },
                { text: 'Extracting files...', mdi: 'mdi-package-down' },
                { text: 'Configuring preferences...', mdi: 'mdi-cog' },
                { text: 'Registering with ElxaOS...', mdi: 'mdi-clipboard-check' },
                { text: 'Creating desktop shortcut...', mdi: 'mdi-monitor' }
            ]
        },

        addInstallSteps: function(appType, steps) {
            this._installSteps[appType] = steps;
        },

        _getInstallSteps: function(appType) {
            return this._installSteps[appType] || this._installSteps._default;
        },

        _showInstallDialog: function(app) {
            var self = this;
            var appType = app.installerData.gameData.type;
            var iconDisplay = appIcon(app);

            var overlay = document.createElement('div');
            overlay.className = 'es-inst-overlay';
            overlay.innerHTML =
                '<div class="es-inst-dialog">' +
                    '<div class="es-inst-header">' +
                        '<div class="es-inst-header-icon">' + mdi('package-down') + '</div>' +
                        '<div class="es-inst-header-text">ElxaStore · Install app</div>' +
                        '<button aria-label="Close" class="es-inst-close" id="esInstClose">&times;</button>' +
                    '</div>' +
                    '<div class="es-inst-body" id="esInstBody">' +
                        '<div class="es-inst-info">' +
                            '<div class="es-inst-app-icon" style="--es-app-color:' + (app.heroColor || '#1a73e8') + '">' + iconDisplay + '</div>' +
                            '<div class="es-inst-app-details">' +
                                '<div class="es-inst-app-name">' + app.name + '</div>' +
                                '<div class="es-inst-app-meta">' +
                                    '<span>v' + app.installerData.version + '</span>' +
                                    '<span>' + app.installerData.author + '</span>' +
                                '</div>' +
                                '<div class="es-inst-app-desc">' + app.installerData.description + '</div>' +
                            '</div>' +
                        '</div>' +
                        '<div class="es-inst-actions">' +
                            '<button class="es-inst-btn es-inst-btn-go" id="esInstGo">' + mdi('download') + ' Install Now</button>' +
                            '<button class="es-inst-btn es-inst-btn-cancel" id="esInstCancel">Cancel</button>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            document.body.appendChild(overlay);
            overlay.offsetHeight;
            overlay.classList.add('es-inst-visible');

            var close = function() {
                overlay.classList.remove('es-inst-visible');
                setTimeout(function() { overlay.remove(); }, 300);
            };

            overlay.querySelector('#esInstClose').addEventListener('click', close);
            overlay.querySelector('#esInstCancel').addEventListener('click', close);
            overlay.addEventListener('click', function(e) { if (e.target === overlay) close(); });
            overlay.querySelector('#esInstGo').addEventListener('click', function() {
                self._runInstall(overlay, app);
            });
        },

        _runInstall: function(overlay, app) {
            var self = this;
            var appType = app.installerData.gameData.type;
            var steps = this._getInstallSteps(appType);
            var body = overlay.querySelector('#esInstBody');

            body.innerHTML =
                '<div class="es-inst-progress">' +
                    '<div class="es-inst-progress-title">Installing ' + app.name + '...</div>' +
                    '<div class="es-inst-bar-track"><div class="es-inst-bar-fill" id="esInstFill"></div></div>' +
                    '<div class="es-inst-bar-pct" id="esInstPct">0%</div>' +
                    '<div class="es-inst-step" id="esInstStep">' +
                        '<span class="es-inst-step-icon">' + mdiRaw(steps[0].mdi) + '</span> ' +
                        '<span class="es-inst-step-text">' + steps[0].text + '</span>' +
                    '</div>' +
                '</div>';

            var fill = overlay.querySelector('#esInstFill');
            var pct = overlay.querySelector('#esInstPct');
            var stepIcon = overlay.querySelector('.es-inst-step-icon');
            var stepText = overlay.querySelector('.es-inst-step-text');
            var currentStep = 0;

            var advanceStep = function() {
                if (currentStep >= steps.length) {
                    self._doInstall(overlay, app);
                    return;
                }
                var progress = ((currentStep + 1) / steps.length) * 100;
                fill.style.width = progress + '%';
                pct.textContent = Math.round(progress) + '%';
                stepIcon.innerHTML = mdiRaw(steps[currentStep].mdi);
                stepText.textContent = steps[currentStep].text;
                currentStep++;
                setTimeout(advanceStep, 600 + Math.random() * 800);
            };
            setTimeout(advanceStep, 400);
        },

        _doInstall: async function(overlay, app) {
            var self = this;
            var success = false;

            if (typeof elxaOS !== 'undefined' && elxaOS.installerService) {
                try {
                    success = this.isInstalled(app.id) || await elxaOS.installerService.installProgram(app.installerData);
                } catch (e) {
                    console.error('[ElxaStore] Install error:', e);
                }
            }

            if (success) {
                var iconDisplay = appIcon(app);
                var body = overlay.querySelector('#esInstBody');
                body.innerHTML =
                    '<div class="es-inst-success">' +
                        '<div class="es-inst-success-icon">' + mdi('check-circle') + '</div>' +
                        '<div class="es-inst-success-title">Installation Complete!</div>' +
                        '<div class="es-inst-success-app">' + iconDisplay + ' ' + app.name + '</div>' +
                        '<div class="es-inst-success-msg">You can find <strong>' + app.name + '</strong> on your Desktop.</div>' +
                        '<div class="es-inst-success-tip">' + mdi('lightbulb-on-outline') + ' Double-click the desktop shortcut to open!</div>' +
                        '<div class="es-inst-actions">' +
                            '<button class="es-inst-btn es-inst-btn-go" id="esInstDone">' + mdi('check') + ' Done</button>' +
                        '</div>' +
                    '</div>';

                self.renderWallet();
                setTimeout(function() {
                    if (self._currentDetailId) self.renderDetail(self._currentDetailId);
                    if (self.currentView === 'library') self.renderLibrary();
                }, 300);

                var close = function() {
                    overlay.classList.remove('es-inst-visible');
                    setTimeout(function() { overlay.remove(); }, 300);
                    if (self._currentDetailId) self.renderDetail(self._currentDetailId);
                };
                overlay.querySelector('#esInstDone').addEventListener('click', close);
                overlay.querySelector('.es-inst-close').addEventListener('click', close);
                setTimeout(close, 15000);
            } else {
                var body2 = overlay.querySelector('#esInstBody');
                body2.innerHTML =
                    '<div class="es-inst-error">' +
                        '<div class="es-inst-error-icon">' + mdi('close-circle') + '</div>' +
                        '<div class="es-inst-error-title">Installation Failed</div>' +
                        '<div class="es-inst-error-msg">Could not install ' + app.name + '.</div>' +
                        '<div class="es-inst-actions">' +
                            '<button class="es-inst-btn es-inst-btn-cancel" id="esInstErrClose">Close</button>' +
                        '</div>' +
                    '</div>';
                var closeErr = function() {
                    overlay.classList.remove('es-inst-visible');
                    setTimeout(function() { overlay.remove(); }, 300);
                };
                overlay.querySelector('#esInstErrClose').addEventListener('click', closeErr);
                overlay.querySelector('.es-inst-close').addEventListener('click', closeErr);
            }
        },

        // ===== UNINSTALL =====
        uninstallApp: function(app) {
            if (!this.isInstalled(app.id)) {
                ElxaUI.showMessage(app.name + ' is not installed.', 'info');
                return;
            }
            this._showUninstallDialog(app);
        },

        _showUninstallDialog: function(app) {
            var self = this;
            var iconDisplay = appIcon(app);

            var overlay = document.createElement('div');
            overlay.className = 'es-inst-overlay';
            overlay.innerHTML =
                '<div class="es-inst-dialog es-inst-dialog-sm">' +
                    '<div class="es-inst-header es-inst-header-danger">' +
                        '<div class="es-inst-header-icon">' + mdi('delete') + '</div>' +
                        '<div class="es-inst-header-text">UNINSTALL</div>' +
                        '<button aria-label="Close" class="es-inst-close" id="esUninstClose">&times;</button>' +
                    '</div>' +
                    '<div class="es-inst-body" id="esUninstBody">' +
                        '<div class="es-inst-uninstall-confirm">' +
                            '<div class="es-inst-uninstall-icon" style="--es-app-color:' + (app.heroColor || '#1a73e8') + '">' + iconDisplay + '</div>' +
                            '<div class="es-inst-uninstall-msg">Are you sure you want to uninstall <strong>' + app.name + '</strong>?</div>' +
                            '<div class="es-inst-uninstall-note">Your data will be preserved.</div>' +
                        '</div>' +
                        '<div class="es-inst-actions">' +
                            '<button class="es-inst-btn es-inst-btn-danger" id="esUninstGo">' + mdi('delete') + ' Uninstall</button>' +
                            '<button class="es-inst-btn es-inst-btn-cancel" id="esUninstCancel">Keep App</button>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            document.body.appendChild(overlay);
            overlay.offsetHeight;
            overlay.classList.add('es-inst-visible');

            var close = function() {
                overlay.classList.remove('es-inst-visible');
                setTimeout(function() { overlay.remove(); }, 300);
            };
            overlay.querySelector('#esUninstClose').addEventListener('click', close);
            overlay.querySelector('#esUninstCancel').addEventListener('click', close);
            overlay.querySelector('#esUninstGo').addEventListener('click', function() {
                self._doUninstall(overlay, app);
            });
        },

        _doUninstall: async function(overlay, app) {
            var self = this;
            var success = false;
            overlay.querySelector('#esUninstGo').disabled = true;

            if (this._installerReady()) {
                try {
                    success = await elxaOS.installerService.removeInstalledPrograms(this.installedIds(app));
                } catch (e) {
                    console.error('[ElxaStore] Uninstall error:', e);
                }
            }

            var body = overlay.querySelector('#esUninstBody');
            if (success) {
                body.innerHTML =
                    '<div class="es-inst-success">' +
                        '<div class="es-inst-success-icon" style="font-size:40px">' + mdi('check-circle') + '</div>' +
                        '<div class="es-inst-success-title">App Removed</div>' +
                        '<div class="es-inst-success-msg"><strong>' + app.name + '</strong> has been uninstalled.</div>' +
                        '<div class="es-inst-success-tip">' + mdi('information-outline') + ' You can reinstall anytime from the Store!</div>' +
                        '<div class="es-inst-actions"><button class="es-inst-btn es-inst-btn-cancel" id="esUninstDone">Got it</button></div>' +
                    '</div>';
                setTimeout(function() {
                    if (self.currentView === 'library') self.renderLibrary();
                    if (self._currentDetailId) self.renderDetail(self._currentDetailId);
                }, 200);
            } else {
                body.innerHTML =
                    '<div class="es-inst-error">' +
                        '<div class="es-inst-error-icon">' + mdi('close-circle') + '</div>' +
                        '<div class="es-inst-error-title">Uninstall Failed</div>' +
                        '<div class="es-inst-error-msg">Could not finish removing the app. Please try again.</div>' +
                        '<div class="es-inst-actions"><button class="es-inst-btn es-inst-btn-cancel" id="esUninstDone">Close</button></div>' +
                    '</div>';
            }

            var close = function() {
                overlay.classList.remove('es-inst-visible');
                setTimeout(function() { overlay.remove(); }, 300);
            };
            overlay.querySelector('#esUninstDone').addEventListener('click', close);
            overlay.querySelector('.es-inst-close').addEventListener('click', close);
            if (success) setTimeout(close, 10000);
        }
    };

    // ===== EXPOSE GLOBALLY =====
    window.ElxaStore = store;

    store.init();
})();
