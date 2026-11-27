(function shop(){
    'use strict';
    const root = document.querySelector('.sb-store');
    if (!root) return;
    const main = root.querySelector('.sb-main');
    const nav = root.querySelector('.sb-shelves');
    const imageDir = './assets/interwebs/second-byte/images/';
    const stock = SECOND_BYTE_STOCK;
    const shelves = {
        all: ['All trade-ins', 'storefront-outline'], phones: ['Phones & Pagers', 'cellphone-basic'],
        computers: ['Computers & Handhelds', 'laptop'], games: ['Games & Controllers', 'controller-classic-outline'],
        audio: ['Cameras & Audio', 'camera-outline']
    };
    let shelf = 'all';
    let selected = null;
    let returnTo = null;
    let preview = 'off';
    let traceX = 0;
    let flippedPhoto = false;

    function photo(id, alt, lazy = true) {
        return `<img src="${imageDir}${id}.webp" alt="${alt}" width="360" height="360" decoding="async"${lazy ? ' loading="lazy"' : ''}>`;
    }

    function renderNav() {
        nav.innerHTML = Object.entries(shelves).map(([id, [title, icon]]) =>
            `<button type="button" data-shelf="${id}" ${id === shelf ? 'aria-current="true"' : ''}>
            <span class="mdi mdi-${icon}" aria-hidden="true"></span><span>${title}</span></button>`).join('');
    }

    function tag(item) {
        return `<span class="sb-price" aria-label="${item.price} snakes">§${item.price}</span>`;
    }

    function feature(item) {
        return `<article class="sb-feature">
            <button type="button" class="sb-cover" data-product="${item.id}" aria-label="Inspect ${item.name}">${photo(item.image, 'Closed purple flip phone on the workbench', false)}</button>
            <div class="sb-feature-copy"><span class="sb-kicker">On the counter</span>
            <h1>${item.name}</h1><p>${item.short}</p><div class="sb-feature-actions">${tag(item)}
            <button class="sb-cta" type="button" data-product="${item.id}">Inspect phone <span aria-hidden="true">↗</span></button></div></div></article>`;
    }

    function card(item) {
        return `<button class="sb-card" type="button" data-product="${item.id}">
            <span class="sb-card-pic">${photo(item.image, '')}${tag(item)}</span>
            <span class="sb-card-copy"><strong>${item.name}</strong><span>${item.short}</span></span></button>`;
    }

    function displayShelf(id, focusId) {
        if (!Object.hasOwn(shelves, id)) return;
        shelf = id;
        selected = null;
        renderNav();
        const home = id === 'all';
        const listings = home ? stock.slice(1) : stock.filter(item => item.shelf === id);
        main.innerHTML = `${home ? feature(stock[0]) : ''}
            <div class="sb-heading"><h2>${home ? 'Just traded in' : shelves[id][0]}</h2><span>${listings.length} listings</span></div>
            <div class="sb-grid">${listings.map(card).join('')}</div>`;
        if (focusId) main.querySelector(`[data-product="${focusId}"]`)?.focus();
    }

    function renderPhoto() {
        const area = main.querySelector('.sb-gallery');
        const item = selected;
        const open = preview === 'open' || (preview === 'off' && flippedPhoto);
        const image = open && item.second ? item.second : item.image;
        const alt = open && item.second ? `${item.name} — ${item.secondLabel}` : `${item.name} on the repair mat`;
        let controls = '';
        if (preview === 'off' && item.second) {
            controls = `<button data-action="photo" type="button">${flippedPhoto ? 'Front photo' : item.secondLabel} ↔</button>`;
        }
        area.innerHTML = `${photo(image, alt, false)}<div class="sb-caption"><span>Bench photo ${image === item.image ? '01' : '02'}</span>${controls}</div>`;
    }

    function displayProduct(item, testShot = false) {
        selected = item;
        flippedPhoto = testShot;
        preview = 'off';
        traceX = 0;
        main.innerHTML = `<button class="sb-back" type="button" data-action="back">← Back to ${shelf === 'all' ? 'trade-ins' : shelves[shelf][0]}</button>
            <div class="sb-detail"><div class="sb-gallery"></div>
            <div class="sb-listing"><span class="sb-kicker">${shelves[item.shelf][0]} · ${item.year}</span>
            <h1>${item.name}</h1><p class="sb-spec">${item.spec}</p><p>${item.short}</p>
            <div class="sb-purchase">${tag(item)}<button type="button" data-action="buy" class="sb-cta">Buy this unit</button></div>
            ${item.preview ? '<button type="button" data-action="power" class="sb-power"><span aria-hidden="true">⏻</span> Power it on</button>' : ''}</div></div>
            <section class="sb-demo" hidden></section>
            <section class="sb-slip"><h2>Bench slip</h2><dl><dt>Tested</dt><dd>${item.tested}</dd>
            <dt>Included</dt><dd>${item.included}</dd><dt>Condition</dt><dd>${item.wear}</dd></dl>
            <p>${item.note}</p></section>`;
        renderPhoto();
    }

    function showPreview() {
        const panel = main.querySelector('.sb-demo');
        const power = main.querySelector('[data-action="power"]');
        power.innerHTML = `<span aria-hidden="true">⏻</span> ${preview === 'off' ? 'Power it on' : 'Power off'}`;
        power.setAttribute('aria-expanded', String(preview !== 'off'));
        panel.hidden = preview === 'off';
        renderPhoto();
        if (panel.hidden) {
            panel.replaceChildren();
            return;
        }
        if (selected.preview === 'phone') {
            const open = preview === 'open';
            panel.innerHTML = `<div class="sb-lcd sb-phone-screen"><small>COILTALK • SNAKENET ▰</small>
                <b>${open ? '🦄' : '10:24'}</b><span>${open ? 'Home · Contacts　 Messages' : 'Outer display · Battery full'}</span></div>
                <button type="button" data-action="flip">${open ? 'Close phone' : 'Flip open'} ↔</button>`;
        } else {
            panel.innerHTML = `<div class="sb-calc"><div class="sb-lcd"><small>GRAPHMASTER 88　Y1 = X²</small>
                <canvas width="164" height="77" aria-label="Graph of y equals x squared"></canvas>
                <output aria-live="polite"></output></div><div class="sb-trace">
                <span>Trace</span><button type="button" data-step="-1" aria-label="Trace left">◀</button>
                <button type="button" data-step="1" aria-label="Trace right">▶</button></div></div>`;
            drawGraph();
        }
    }

    function drawGraph() {
        const canvas = main.querySelector('canvas');
        const ctx = canvas.getContext('2d');
        const px = x => 82 + x * 17;
        const py = y => 70 - y * 4;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#607956';
        ctx.fillRect(0, 70, 164, 1);
        ctx.fillRect(82, 0, 1, 77);
        ctx.fillStyle = '#233d2a';
        for (let col = 0; col < canvas.width; col++) {
            const x = (col - 82) / 17;
            ctx.fillRect(col, Math.round(py(x * x)), 2, 2);
        }
        ctx.strokeStyle = '#233d2a';
        ctx.strokeRect(px(traceX) - 3, py(traceX * traceX) - 3, 7, 7);
        main.querySelector('output').textContent = `X=${traceX}   Y=${traceX * traceX}`;
        main.querySelector('[data-step="-1"]').disabled = traceX <= -4;
        main.querySelector('[data-step="1"]').disabled = traceX >= 4;
    }

    function buy(item) {
        const inventory = elxaOS.inventoryService;
        if (!inventory?._ready) {
            ElxaUI.showMessage('Sign in to ElxaOS to buy a trade-in.', 'info');
            return;
        }
        if (window.elxaMockPayment.isOpen) return;
        const usd = item.price / 2;
        window.purchaseProduct({
            name: `Second Byte — ${item.name}`,
            price: `$${usd.toFixed(2)} (§${item.price})`,
            description: item.included,
            onPaid: async () => {
                const result = await inventory.addItems('second-byte-' + item.id, {
                    name: item.name, brand: 'Second Byte', subcategory: 'electronics', unitPrice: usd,
                    giftable: true, image: imageDir + item.image + '.webp',
                    metadata: { productId: item.id, type: item.type, color: item.color, condition: item.wear }
                }, 1);
                if (!result) throw new Error('Inventory unavailable for Second Byte delivery.');
                ElxaUI.showMessage(item.name + ' is in your inventory and ready to send in Messenger.', 'success');
            }
        });
    }

    root.addEventListener('click', event => {
        const btn = event.target.closest('button');
        if (!btn || !root.contains(btn)) return;
        if (btn.dataset.shelf) {
            displayShelf(btn.dataset.shelf);
            main.focus({ preventScroll: true });
            root.closest('#browserPage')?.scrollTo(0, 0);
        } else if (btn.dataset.product) {
            const item = stock.find(entry => entry.id === btn.dataset.product);
            if (!item) return;
            returnTo = item.id;
            displayProduct(item, !!btn.closest('.sb-note'));
            main.focus();
        } else if (btn.dataset.action === 'back') {
            displayShelf(shelf, returnTo);
        } else if (btn.dataset.action === 'buy') buy(selected);
        else if (btn.dataset.action === 'photo') {
            flippedPhoto = !flippedPhoto;
            renderPhoto();
            main.querySelector('[data-action="photo"]').focus({ preventScroll: true });
        } else if (btn.dataset.action === 'power') {
            preview = preview === 'off' ? 'on' : 'off';
            flippedPhoto = false;
            showPreview();
        } else if (btn.dataset.action === 'flip') {
            preview = preview === 'open' ? 'on' : 'open';
            showPreview();
            main.querySelector('[data-action="flip"]').focus({ preventScroll: true });
        } else if (btn.dataset.step) {
            traceX = Math.max(-4, Math.min(4, traceX + Number(btn.dataset.step)));
            drawGraph();
        }
    });

    const linked = stock.find(item => item.id === document.currentScript?.snoogleProduct);
    if (linked) {
        shelf = linked.shelf;
        renderNav();
        displayProduct(linked);
    } else displayShelf('all');
})();
