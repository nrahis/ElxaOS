// ============================================================
// ElxaTech Store — Shop Logic
// ElxaCorp's consumer electronics store
// ============================================================

var ElxaTechStore = (function() {
    'use strict';
    const pageTimers = document.currentScript?.snoogleTimers || window;

    var _currentCategory = null;
    var _currentProductId = null;
    var _view = 'home'; // 'home' | 'category' | 'detail' | 'mydevices'

    // ===== HELPERS =====

    function _inventoryReady() {
        return typeof elxaOS !== 'undefined' && elxaOS.inventoryService &&
               typeof elxaOS.inventoryService.addItems === 'function';
    }

    function _getOwnedProducts() {
        if (!_inventoryReady()) return [];
        try {
            var items = elxaOS.inventoryService.getItemsBySubcategory('electronics');
            return items || [];
        } catch (e) {
            return [];
        }
    }

    function _ownsProduct(productId) {
        var owned = _getOwnedProducts();
        for (var i = 0; i < owned.length; i++) {
            if (owned[i].itemId === productId) return true;
        }
        return false;
    }

    // ===== NAVIGATION =====

    function navigate(view, data) {
        const container = document.getElementById('etContent');
        if (!container) return;
        _view = view;
        let categoryId;
        switch (view) {
            case 'home':
                renderHome(container);
                break;
            case 'category':
                _currentCategory = categoryId = data;
                renderCategory(container, data);
                break;
            case 'detail':
                _currentProductId = data;
                categoryId = ELXATECH_PRODUCTS.find(product => product.id === data)?.category;
                renderDetail(container, data);
                break;
            case 'mydevices':
                renderMyDevices(container);
                break;
        }
        const root = container.closest('.et-root');
        for (const button of root.querySelectorAll('.et-header button')) {
            const active = categoryId ? button.dataset.cat === categoryId : button.dataset.action === view;
            if (active) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        }
        const page = root.closest('.browser-page') || document.scrollingElement;
        if (page) page.scrollTop = 0;
    }

    const imageBase = './assets/interwebs/elxatech/';

    function renderHome(container) {
        const hero = ELXATECH_PRODUCTS.find(product => product.id === 'elxaphone-6-pro');
        const families = ELXATECH_CATEGORIES.map(category => {
            const models = ELXATECH_PRODUCTS.filter(product => product.category === category.id);
            const featured = models.find(product => product.tier === 'mid') || models[0];
            const lowest = models.reduce((a, b) => a.price < b.price ? a : b);
            return `<button class="et-family" data-action="category" data-cat="${category.id}">
                <img src="${imageBase}${featured.thumbnail}" alt="" loading="lazy" decoding="async">
                <span class="et-family-name">${category.name}<span aria-hidden="true">↗</span></span>
                <span class="et-start">From ${lowest.priceDisplay}</span>
            </button>`;
        }).join('');
        container.innerHTML = `<section class="et-launch">
            <div class="et-launch-copy">
                <h1>${hero.name}</h1>
                <p>A 108 MP triple camera and a 120 Hz OLED display, powered by the ${hero.specs.chip} chip.</p>
                <span class="et-launch-price">${hero.priceDisplay}</span>
                <button class="et-btn et-launch-btn" data-action="detail" data-id="${hero.id}">Explore 6 Pro <span aria-hidden="true">→</span></button>
            </div>
            <img class="et-launch-art" src="${imageBase}images/phone-6-pro-launch.webp" alt="Champagne ElxaPhone 6 Pro shown from the front and back">
        </section>
        <section class="et-lineup"><h2>Shop the lineup</h2><div class="et-families">${families}</div></section>`;
    }

    function breadcrumb(current, category) {
        const parent = category ? `<button data-action="category" data-cat="${category.id}">${category.name}</button><i aria-hidden="true">/</i>` : '';
        return `<nav class="et-breadcrumb" aria-label="Breadcrumb"><button data-action="home">Store</button><i aria-hidden="true">/</i>${parent}<span>${current}</span></nav>`;
    }

    function productCard(product, owned) {
        const spec = product.specs;
        const highlights = [spec.chip || spec.driver, spec.storage || spec.battery].join(' · ');
        return `<button class="et-product-card" data-action="detail" data-id="${product.id}">
            <img src="${imageBase}${product.thumbnail}" loading="lazy" decoding="async" alt="">
            <span class="et-card-content">
                ${owned || product.badge ? `<span class="et-badge">${owned ? 'Owned' : product.badge}</span>` : ''}
                <strong>${product.name}</strong>
                <span class="et-highlights">${highlights}</span>
                <span class="et-card-bottom"><b>${product.priceDisplay}</b><span aria-hidden="true">→</span></span>
            </span>
        </button>`;
    }

    function renderCategory(container, categoryId) {
        const category = ELXATECH_CATEGORIES.find(c => c.id === categoryId);
        if (!category) { navigate('home'); return; }
        const models = ELXATECH_PRODUCTS.filter(product => product.category === categoryId);
        const owned = new Set(_getOwnedProducts().map(item => item.itemId));
        container.innerHTML = breadcrumb(category.name) + `<h1 class="et-title">${category.name}</h1>
            <div class="et-product-grid">${models.map(product => productCard(product, owned.has(product.id))).join('')}</div>`;
    }

    function renderDetail(container, productId) {
        const product = ELXATECH_PRODUCTS.find(p => p.id === productId);
        if (!product) { navigate('home'); return; }
        const category = ELXATECH_CATEGORIES.find(c => c.id === product.category);
        const specLabels = { os: 'Operating system', anc: 'Noise cancellation' };
        const specs = Object.entries(product.specs).map(([key, value]) => {
            const label = specLabels[key] || key[0].toUpperCase() + key.slice(1);
            return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
        }).join('');
        const buy = _ownsProduct(product.id)
            ? '<button class="et-btn" disabled>You own this device</button>'
            : `<button class="et-btn" data-action="buy" data-id="${product.id}">Buy now</button>`;
        container.innerHTML = breadcrumb(product.name, category) + `
            <section class="et-detail">
                <img src="${imageBase}${product.image}" alt="${product.name}" decoding="async">
                <div class="et-detail-copy">
                    ${product.badge ? `<span class="et-badge">${product.badge}</span>` : ''}
                    <h1 class="et-title">${product.name}</h1>
                    <p>${product.description}</p>
                    <div class="et-purchase"><strong>${product.priceDisplay}</strong>${buy}</div>
                </div>
            </section><section class="et-specs"><h2>Technical specifications</h2><dl>${specs}</dl></section>`;
    }

    function renderMyDevices(container) {
        const items = _getOwnedProducts();
        container.innerHTML = breadcrumb('My devices') + '<h1 class="et-title">My devices</h1>';
        if (!items.length) {
            container.insertAdjacentHTML('beforeend', `<div class="et-empty"><p>Your ElxaTech purchases will appear here.</p>
                <button class="et-btn" data-action="home">Browse the store</button></div>`);
            return;
        }
        const grid = document.createElement('div');
        grid.className = 'et-product-grid';
        for (const item of items) {
            const model = ELXATECH_PRODUCTS.find(p => p.id === item.itemId);
            if (model) grid.insertAdjacentHTML('beforeend', productCard(model, true));
            else {
                const legacy = document.createElement('div');
                legacy.className = 'et-legacy-device';
                legacy.textContent = item.name || 'Unknown device';
                grid.append(legacy);
            }
        }
        container.append(grid);
    }


    // ===== PURCHASE FLOW =====

    function buyProduct(productId) {
        var product = ELXATECH_PRODUCTS.find(function(p) { return p.id === productId; });
        if (!product) return;

        if (_ownsProduct(productId)) {
            if (typeof ElxaUI !== 'undefined') {
                ElxaUI.showMessage('You already own the ' + product.name + '!', 'info');
            }
            return;
        }

        // Set up payment listener
        _setupPaymentListener(product);

        // Open the payment dialog
        purchaseProduct({
            name: product.name,
            price: product.priceDisplay,
            priceValue: product.price,
            description: product.tagline
        });
    }

    function _setupPaymentListener(product) {
        var handler = function(e) {
            if (e.detail && e.detail.productName === product.name) {
                document.removeEventListener('elxa-payment-complete', handler);

                // Add to inventory
                if (_inventoryReady()) {
                    try {
                        elxaOS.inventoryService.addItems(product.id, {
                            name: product.name,
                            subcategory: 'electronics',
                            unitPrice: product.price,
                            brand: 'ElxaCorp',
                            giftable: true,
                            image: product.image
                        }, 1);
                        console.log('[ElxaTech] Added to inventory:', product.name);
                    } catch (err) {
                        console.warn('[ElxaTech] Could not add to inventory:', err);
                    }
                }

                // Show success message
                if (typeof ElxaUI !== 'undefined') {
                    ElxaUI.showMessage('Thank you for purchasing the ' + product.name + '!', 'success');
                }

                // Emit purchase event for email receipt
                if (typeof elxaOS !== 'undefined' && elxaOS.eventBus) {
                    elxaOS.eventBus.emit('elxatech.purchase', {
                        productId: product.id,
                        productName: product.name,
                        price: product.price,
                        priceDisplay: product.priceDisplay
                    });
                }

                // Refresh current view to show owned status
                pageTimers.setTimeout(function() {
                    if (_view === 'detail' && _currentProductId === product.id) {
                        navigate('detail', product.id);
                    } else if (_view === 'category') {
                        navigate('category', _currentCategory);
                    }
                }, 300);
            }
        };
        document.addEventListener('elxa-payment-complete', handler);
    }

    // ===== EVENT DELEGATION =====

    function _handleClick(e) {
        var target = e.target.closest('[data-action]');
        if (!target) return;

        var action = target.getAttribute('data-action');

        switch (action) {
            case 'home':
                navigate('home');
                break;
            case 'category':
                var cat = target.getAttribute('data-cat');
                if (cat) navigate('category', cat);
                break;
            case 'detail':
                var id = target.getAttribute('data-id');
                if (id) navigate('detail', id);
                break;
            case 'buy':
                var buyId = target.getAttribute('data-id');
                if (buyId) buyProduct(buyId);
                break;
            case 'mydevices':
                navigate('mydevices');
                break;
        }
    }

    // ===== INIT =====

    function init() {
        var root = document.querySelector('.et-root');
        if (!root) return;

        // Event delegation on root
        root.addEventListener('click', _handleClick);

        const productId = document.currentScript?.snoogleProduct;
        if (ELXATECH_PRODUCTS.some(product => product.id === productId)) navigate('detail', productId);
        else navigate('home');
    }

    // Auto-init
    init();

    // Public API
    return {
        navigate: navigate,
        buyProduct: buyProduct
    };

})();
