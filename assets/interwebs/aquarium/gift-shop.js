(function aquariumGiftShop() {
    'use strict';
    const shop = document.querySelector('.aq-shop');
    if (!shop) return;
    const dir = './assets/interwebs/aquarium/shop-images/';
    const exhibits = {
        reef: 'Coral Reef Experience', jellies: 'Jellyfish Gallery', sharks: 'Shark Encounter',
        penguins: 'Penguin Cove', tidepool: 'Tide Pool Touch Tank', discovery: 'Marine Discovery Center'
    };
    const stock = {
        plush: {name: 'Snakesian Blue Bell Jelly Plush', price: 24, exhibit: 'jellies', type: 'animals', color: 'purple', detail: 'A soft blue bell with lavender ribbon tentacles, glow-in-the-dark spots and a fold-out exhibit tag.'},
        magnet: {name: 'Penguin Cove Feeding-Time Magnet', price: 6, exhibit: 'penguins', type: 'animals', detail: 'A tilt-picture magnet of the colony at lunchtime. Feeding times on the back: 11 AM and 3 PM.'},
        postcard: {name: '“I Walked Under a Hammerhead” Postcard', price: 2, exhibit: 'sharks', type: 'postcard', detail: 'The view looking straight up from the shark tunnel. Write on the back when you send it in Messenger.'},
        cutters: {name: 'Tide Pool Cookie Cutters', price: 14, exhibit: 'tidepool', type: 'baking', detail: 'Three tin cutters tucked into one little tide pool: sea star, hermit crab and horseshoe crab.'},
        gummies: {name: 'Shark Teeth Sour Gummies', price: 5, exhibit: 'sharks', type: 'candy', detail: 'Sugar-dusted sour teeth in a specimen pouch. Identify each shape on the chart before you eat it.'},
        lens: {name: 'Marine Discovery Pocket Lens', price: 12, exhibit: 'discovery', type: 'pocket lens', color: 'blue', detail: 'A folding blue field lens with a sea-star specimen card. Open the lens for a closer look.'},
        sardines: {name: 'Chocolate Sardines in a Tin', price: 8, exhibit: 'penguins', type: 'fish', detail: 'Three silver-foil chocolate fish packed nose to tail in a keepsake tin.'},
        viewer: {name: 'Snakesian Barrier Reef Viewer', price: 16, exhibit: 'reef', type: 'reef viewer', color: 'blue', detail: 'A blue pocket viewer with a six-picture reel from the Snakesian Barrier Reef.'}
    };
    const slides = [
        ['Clownfish & anemone', 'A clownfish shelters among the anemone’s pale tentacles.'],
        ['Blue tang', 'Follow the bright yellow tail through the coral branches.'],
        ['Regal angelfish', 'Alternating bands of blue, white and gold run down its sides.'],
        ['Seahorse & sea fan', 'Look at the curled tail gripping a branch of the sea fan.'],
        ['Blue sea star', 'Five blue arms stretch across a sunlit ledge.'],
        ['Giant clam', 'The rippled blue mantle peeks out between the two halves of its shell.']
    ];
    const designs = {jelly: 'Blue bell jelly', hammerhead: 'Hammerhead', rockhopper: 'Rockhopper'};
    const station = shop.querySelector('.aq-station');
    let currentStation = 'viewer';
    let slide = 0;
    let design = 'jelly';
    let degrees = 0;
    let drag = null;
    let skipClick = false;

    function memberDiscount() {
        const sub = elxaOS.inventoryService?.getActiveSubscriptions().find(s => s.provider === 'Snake Valley Aquarium');
        return !!sub && (sub.tierLevel ?? (sub.monthlyRate >= 100 ? 1 : 0)) >= 1;
    }
    function priceInSnakes(item) {
        return Math.round(item.price * (memberDiscount() ? 90 : 100)) / 100;
    }
    function amount(n) {
        return '§' + (Number.isInteger(n) ? n : n.toFixed(2));
    }
    function priceTag(item) {
        const price = priceInSnakes(item);
        return (price < item.price ? `<del>${amount(item.price)}</del> ` : '') + `<b>${amount(price)}</b>`;
    }
    function exhibitLink(key) {
        return `<a class="aq-exhibit-link" href="aquarium.ex#exhibit-${key}">${exhibits[key]} ↗</a>`;
    }
    function image(id, alt, lazy = true) {
        return `<img ${lazy ? 'loading="lazy"' : ''} decoding="async" width="360" height="360" src="${dir}${id}.webp" alt="${alt}">`;
    }
    function buyButton(id, item, label = 'Buy') {
        return `<button class="aq-buy" type="button" data-buy="${id}" aria-label="${label} ${item.name} for ${amount(priceInSnakes(item))}">${label} · ${priceTag(item)}</button>`;
    }
    function coin() {
        return {name: designs[design] + ' Pressed Coin', exhibit: design === 'jelly' ? 'jellies' : (design === 'hammerhead' ? 'sharks' : 'penguins'), price: 1, type: 'pressed coin'};
    }
    function buy(id, item) {
        const inventory = elxaOS.inventoryService;
        if (!inventory?._ready) {
            ElxaUI.showMessage('Sign in to ElxaOS to take a souvenir home.', 'info');
            return;
        }
        if (window.elxaMockPayment.isOpen) return;
        const snakes = priceInSnakes(item);
        const usd = Math.round(snakes * 50) / 100;
        window.purchaseProduct({
            name: `Aquarium Gift Shop — ${item.name}`, price: `$${usd.toFixed(2)} (${amount(snakes)})`,
            description: item.detail || 'An elongated copper coin stamped at Snake Valley Aquarium.',
            onPaid: async () => {
                const saved = await inventory.addItems('sva-' + id, {
                    name: item.name, subcategory: 'souvenirs', unitPrice: usd, brand: 'Snake Valley Aquarium',
                    image: dir + id + '.webp', giftable: true,
                    metadata: {productId: id, type: item.type, color: item.color || null}
                }, 1);
                if (!saved) throw new Error('Aquarium souvenir could not be delivered.');
                if (id === 'coin-' + design && degrees === 360) {
                    degrees = 0;
                    if (shop.isConnected && currentStation === 'press') renderStation();
                }
                ElxaUI.showMessage(item.name + ' is in your inventory, ready for Messenger.', 'success');
            }
        });
    }

    function renderShelves() {
        shop.querySelector('.aq-shelf-grid').innerHTML = Object.entries(stock).filter(([id]) => id !== 'viewer').map(([id,item]) =>
            `<article class="aq-souvenir" id="aq-item-${id}" tabindex="-1">
                ${image(id, item.name)}
                <div class="aq-card-info">${exhibitLink(item.exhibit)}<h3>${item.name}</h3><p>${item.detail}</p>
                ${id === 'lens' ? '<details class="aq-lens-card"><summary>Look through the lens</summary>' + image('reef-5','Five arms of a blue sea star on the specimen card') + '</details>' : ''}
                ${buyButton(id,item)}</div></article>`).join('');
    }
    function renderViewer() {
        station.innerHTML = `<div class="aq-viewer-box">
            <div class="aq-viewer-device"><div class="aq-device-mark">SVA • REEF REEL</div>
            <div class="aq-eyepieces"><div></div><div></div></div>
            <button class="aq-lever" type="button" data-next aria-label="Pull lever for the next reef photo">Pull lever <span aria-hidden="true">▾</span></button></div>
            </div><div class="aq-station-copy"><div class="aq-station-photo">${image('viewer','Blue pocket viewer with removable reef reel')}</div>${exhibitLink('reef')}<h3>Snakesian Barrier<br>Reef Viewer</h3>
            <div class="aq-slide-caption" aria-live="polite"><small></small><h4></h4><p></p></div>
            ${buyButton('viewer',stock.viewer,'Buy viewer')}</div>`;
        showSlide();
    }
    function showSlide() {
        const [name, description] = slides[slide];
        station.style.setProperty('--aq-slide', `url("${dir}reef-${slide + 1}.webp")`);
        station.querySelector('.aq-slide-caption small').textContent = `Reel 01 · Frame 0${slide + 1} / 06`;
        station.querySelector('.aq-slide-caption h4').textContent = name;
        station.querySelector('.aq-slide-caption p').textContent = description;
    }
    function renderPress() {
        station.innerHTML = `<div class="aq-press-box">
            <div class="aq-press-face"><div class="aq-device-mark">SNAKE VALLEY • COIN WORKS</div>
            <div class="aq-machine-parts"><div class="aq-coin-window" aria-hidden="true"></div>
            <button class="aq-crank" type="button" data-crank aria-label="Turn crank one quarter clockwise"><span class="aq-arm"></span></button></div>
            <div class="aq-press-meter"><i></i></div><div class="aq-press-status" aria-live="polite"></div></div></div>
            <div class="aq-station-copy"><div class="aq-station-photo">${image('press','Brass and teal penny press from the aquarium counter')}</div><h3>Souvenir Coin Press</h3><p>Pick a die, then drag the crank clockwise or click it four times. Keep the coin for ${priceTag(coin())}.</p>
            <div class="aq-dies" role="group" aria-label="Coin design">${Object.entries(designs).map(([key,label]) =>
            `<button type="button" data-die="${key}" aria-pressed="${key === design}">${label}</button>`).join('')}</div>
            <div class="aq-keep">${buyButton('coin-' + design, coin(), 'Keep coin')}</div></div>`;
        updatePress();
    }
    function updatePress() {
        const done = degrees >= 360;
        const crank = station.querySelector('[data-crank]');
        crank.style.setProperty('--turn', degrees + 'deg');
        crank.disabled = done;
        station.querySelector('.aq-press-meter i').style.transform = `scaleX(${degrees / 360})`;
        const status = done ? 'Stamped! ' + designs[design] : `Quarter turns: ${Math.floor(degrees / 90)} of 4`;
        const output = station.querySelector('.aq-press-status');
        if (output.textContent !== status) output.textContent = status;
        const windowEl = station.querySelector('.aq-coin-window');
        windowEl.classList.toggle('stamped', done);
        if (done && !windowEl.firstChild) windowEl.innerHTML = image('coin-' + design, '');
        station.querySelector('.aq-keep button').disabled = !done;
    }
    function renderStation() {
        drag = null;
        skipClick = false;
        for (const btn of shop.querySelectorAll('[data-station]')) btn.setAttribute('aria-pressed', String(btn.dataset.station === currentStation));
        if (currentStation === 'viewer') renderViewer();
        else renderPress();
    }

    shop.addEventListener('click', event => {
        const btn = event.target.closest('button');
        if (!btn) return;
        if (btn.dataset.station) {
            currentStation = btn.dataset.station;
            renderStation();
        } else if (btn.hasAttribute('data-next')) {
            slide = (slide + 1) % slides.length;
            showSlide();
        } else if (btn.dataset.die) {
            if (design === btn.dataset.die) return;
            design = btn.dataset.die;
            degrees = 0;
            renderPress();
            station.querySelector(`[data-die="${design}"]`).focus({preventScroll: true});
        } else if (btn.hasAttribute('data-crank')) {
            if (skipClick && event.detail) { skipClick = false; return; }
            degrees = Math.min(360, degrees + 90);
            updatePress();
        } else if (btn.dataset.buy) {
            if (btn.dataset.buy === 'coin-' + design && degrees === 360) buy(btn.dataset.buy, coin());
            else if (stock[btn.dataset.buy]) buy(btn.dataset.buy, stock[btn.dataset.buy]);
        }
    });
    station.addEventListener('pointerdown', event => {
        const crank = event.target.closest('[data-crank]');
        if (!crank || crank.disabled || !event.isPrimary || event.button !== 0) return;
        const rect = crank.getBoundingClientRect();
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        drag = {x, y, angle: Math.atan2(event.clientY - y, event.clientX - x), travel: 0, pending: 0, id: event.pointerId};
        skipClick = false;
        crank.setPointerCapture(event.pointerId);
    });
    station.addEventListener('pointermove', event => {
        if (!drag || event.pointerId !== drag.id || degrees >= 360) return;
        const angle = Math.atan2(event.clientY - drag.y, event.clientX - drag.x);
        const delta = ((angle - drag.angle) * 180 / Math.PI + 540) % 360 - 180;
        drag.angle = angle;
        drag.travel += Math.abs(delta);
        drag.pending += delta;
        if (drag.travel > 5) {
            skipClick = true;
            degrees = Math.max(0, Math.min(360, degrees + drag.pending));
            drag.pending = 0;
            if (degrees > 359) degrees = 360;
            updatePress();
        }
    });
    station.addEventListener('lostpointercapture', () => { drag = null; });
    const benefit = shop.querySelector('.aq-shop-benefit');
    if (memberDiscount()) {
        benefit.hidden = false;
        benefit.textContent = 'Your aquarium membership takes 10% off every shelf price, including pressed coins.';
    }
    const linked = document.currentScript?.snoogleProduct;
    if (linked === 'press' || linked?.startsWith('coin-')) {
        currentStation = 'press';
        if (Object.hasOwn(designs, linked.slice(5))) design = linked.slice(5);
    }
    renderShelves();
    renderStation();
    if (linked) {
        const target = shop.querySelector(`#aq-item-${CSS.escape(linked)}`) || shop.querySelector('#aq-counter');
        target.scrollIntoView({block:'start'});
    }
})();
