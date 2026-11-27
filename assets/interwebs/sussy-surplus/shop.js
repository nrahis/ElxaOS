(function () {
    'use strict';
    const root = document.querySelector('.surplus-store');
    if (!root) return;
    const main = root.querySelector('.sur-main');
    const dir = './assets/interwebs/sussy-surplus/';
    const stock = {
        'small-box': {name: 'Small Cardboard Box', price: 2, category: 'household', type: 'cardboard box', size: 'Small',
            detail: 'One shoebox, slightly warm. When we measured the inside, the end of the tape measure came back with a little sandwich.',
            review: 'i have a kitchen in here.', by: 'just_a_tenant', reviews: 418},
        'medium-box': {name: 'Medium Cardboard Box', price: 4, category: 'household', type: 'cardboard box', size: 'Medium',
            detail: 'One stripe of packing tape. Two side flaps meet in the middle to make an excellent little service window.',
            review: 'opened a post office in this. first letter was addressed to the small box.', by: 'postal_employee_4', reviews: 206},
        'large-box': {name: 'Large Cardboard Box', price: 6, category: 'household', type: 'cardboard box', size: 'Large',
            detail: 'A tall double-walled carton with two green bands. The previous tenant left a square of carpet and a forwarding address.',
            review: 'very good neighborhood. could see the small box from my porch.', by: 'normal_homeowner', reviews: 113},
        sardines: {name: 'Suspiciously Good Sardines in Oil', price: 6, category: 'groceries', type: 'sardines',
            detail: 'Actual little fish in olive oil. The packing slip says twelve tins. Three arrived. The driver would like to speak to a lawyer.',
            review: 'lovely fish. took one star off because i could still see the bottom of the tin.', by: 'independent_fish_expert', reviews: 9, stars: 4},
        pigeon: {name: 'Desk Pigeon', price: 8, category: 'household', type: 'desk pigeon',
            detail: 'A ceramic pigeon with tiny felt feet. Our supplier recommends placing it in the middle of a desk. Our tester has requested a second opinion.',
            review: 'beautiful craftsmanship. excellent noise all the way down.', by: 'gravity_department', reviews: 7},
        wrap: {name: 'Emergency Bubble Wrap', price: 2, category: 'household', type: 'bubble wrap',
            detail: 'Twelve bubbles per sample. Packing staff have signed a very serious agreement to leave at least eleven intact.',
            review: 'my parcel arrived extremely calm. i understand why now.', by: 'recipient_38', reviews: 11},
        badge: {name: 'Honorary Night Clerk Badge', price: 2, category: 'accessories', type: 'clerk badge',
            detail: 'A paw-stamped night shift badge. Good for one title, zero wages and unlimited access to the chair with the warm dent.',
            review: 'promoted myself twice with this.', by: 'acting_deputy_manager', reviews: 1}
    };
    const boxIds = ['small-box', 'medium-box', 'large-box'];
    const shelf = ['small-box', 'sardines', 'pigeon', 'wrap'];
    const slips = [
        {parcel: 'One tin of sardines', clue: '“leave it where the plates live. if anyone asks, it is plates.”', answer: 'Kitchen'},
        {parcel: 'One sun-warmed cushion', clue: '“deliver to the long skinny shelf where i can yell at birds through the glass.”', answer: 'Windowsill'},
        {parcel: 'One very small front door', clue: '“take it to my headquarters. knock twice on the shoebox under the bed.”', answer: 'Sussy Lair'}
    ];
    const destinations = ['Kitchen', 'Windowsill', 'Sussy Lair'];
    const bellLines = ['Ring once for assistance.', 'ding. A drawer slides shut. Someone inside whispers “act natural.”',
        'ding. ding. A paw pushes a sign across the counter. It says “back in one nap.”',
        'A night-shift pouch drops through the mail slot. Three parcels inside.'];
    const boxReports = {
        'small-box': 'Inside: one kitchen, a breakfast nook and a tenant who insists the spare room is spoken for.',
        'medium-box': 'Inside: one postal counter. A paw sells you a stamp through the gap between the flaps.',
        'large-box': 'Inside: a doormat and a sign reading “Small Box Visitor Parking.”'
    };
    let rings = 0;
    let shift = 0;
    let certified = false;
    let current = null;
    let nudges = 0;
    const registry = window.elxaOS?.registry;

    function art(id) {
        return id === 'badge' ? './assets/games/sussycat/icon.png' : dir + id + '.webp';
    }
    function moveToTop() {
        root.closest('#browserPage')?.scrollTo(0, 0);
        main.focus({preventScroll: true});
    }
    function showHome() {
        current = null;
        main.innerHTML = `<section class="sur-hero">
            <img class="sur-warehouse" src="${dir}counter.webp" width="1100" height="480" alt="Pushing Cat peeking over a carton behind the service bell">
            <div class="sur-hero-copy"><p>Snake Valley · Receiving dock</p><h1>The Sussy<br><em>Surplus</em></h1></div>
        </section>
        <section class="sur-bell"><div><h2>Service window</h2><p aria-live="polite" class="sur-bell-message">${bellLines[rings]}</p></div>
            <div class="sur-bell-actions"><button type="button" data-bell>Ring bell</button>
            <button type="button" data-shift ${rings < 3 && !certified ? 'hidden' : ''}>${certified ? 'Night clerk desk' : 'Open dispatch pouch'} →</button></div></section>
        <section class="sur-shelves"><h2>Warehouse shelves</h2><div class="sur-grid">${shelf.map(id => {
            const item = stock[id];
            return `<button type="button" class="sur-tile" data-item="${id}"><img src="${art(id)}" width="240" height="200" alt="">
                <span class="sur-tile-info"><b>${item.size ? 'Empty Box Department' : item.name}</b><small>${item.size ? '§2–6 · Three sizes' : '§' + item.price}</small></span></button>`;
        }).join('')}</div></section>`;
    }
    function lab(id) {
        if (stock[id].size) return `<h3>Box fitting counter</h3><button type="button" data-inspect aria-expanded="false">Look inside</button><p class="sur-reading" role="status"></p>`;
        if (id === 'pigeon') return `<h3>Desk-edge test</h3><div class="sur-desk" aria-hidden="true"><img src="${dir}pigeon.webp" alt=""><i></i></div>
            <button type="button" data-nudge>Give it a nudge</button><p class="sur-reading" role="status">The pigeon is sitting exactly where you left it.</p>`;
        if (id === 'wrap') return `<h3>Packing sample</h3><div class="sur-bubbles">${Array.from({length:12}, (_, i) =>
            `<button type="button" data-bubble="${i + 1}" aria-label="Pop bubble ${i + 1}" aria-pressed="false"></button>`).join('')}</div>
            <p class="sur-reading" role="status">12 bubbles. You can have the first pop.</p><button type="button" data-fresh hidden>Fresh sheet</button>`;
        if (id === 'sardines') return '<h3>Receiving ledger</h3><button type="button" data-ledger>Check the missing tins</button><p class="sur-reading" role="status"></p>';
        return '';
    }
    function showItem(id, scroll = true) {
        const item = stock[id];
        if (!item || (id === 'badge' && !certified)) return;
        current = id;
        nudges = 0;
        const labHtml = lab(id);
        main.innerHTML = `<section class="sur-detail">
            <button type="button" class="sur-back" data-home>← All warehouse stock</button>
            <div class="sur-product"><div class="sur-product-art"><img src="${art(id)}" alt="${item.name}" width="400" height="400"></div>
            <div class="sur-product-copy"><h1>${item.name}</h1><p>${item.detail}</p>
            ${item.size ? `<div class="sur-sizes" role="group" aria-label="Box size">${boxIds.map(key =>
                `<button type="button" data-size="${key}" aria-pressed="${id === key}">${stock[key].size}</button>`).join('')}</div>` : ''}
            <button class="sur-buy" type="button" data-buy>Buy for §${item.price}</button></div></div>
            ${labHtml ? '<div class="sur-lab">' + labHtml + '</div>' : ''}
            <div class="sur-review"><small>Customer reviews · ${item.reviews} on file</small>
            <span class="sur-stars" aria-label="${item.stars || 5} out of 5 stars">${'★'.repeat(item.stars || 5)}${item.stars ? '☆' : ''}</span>
            <blockquote>“${item.review}”</blockquote><cite>— ${item.by}</cite></div></section>`;
        if (scroll) moveToTop();
    }
    function showShift() {
        current = null;
        if (shift === slips.length) {
            main.innerHTML = `<section class="sur-shift"><button type="button" class="sur-back" data-home>← Receiving dock</button>
                <div class="sur-shift-slip"><img class="sur-shift-paw" src="${art('badge')}" alt=""><p>All parcels accounted for</p><h1>Night shift complete.</h1>
                <blockquote>“you’re on the schedule. pencil me in for a nap.”</blockquote><p>A small paw has signed your timecard.</p>
                <div class="sur-destinations"><button type="button" data-item="badge">Inspect your clerk badge →</button>
                <button type="button" data-replay>Work another shift</button></div></div></section>`;
        } else {
            const slip = slips[shift];
            main.innerHTML = `<section class="sur-shift"><button type="button" class="sur-back" data-home>← Receiving dock</button>
                <div class="sur-shift-slip"><p>After-hours dispatch · Parcel ${shift + 1} of ${slips.length}</p>
                <h1>${slip.parcel}</h1><blockquote>${slip.clue}</blockquote><h2>Choose a delivery stop</h2>
                <div class="sur-destinations">${destinations.map(place => `<button type="button" data-place="${place}">${place}</button>`).join('')}</div>
                <p class="sur-reading" role="status"></p></div></section>`;
        }
        moveToTop();
    }
    function buy(id) {
        const item = stock[id];
        const inventory = elxaOS.inventoryService;
        if (!inventory?._ready) {
            ElxaUI.showMessage('Sign in to ElxaOS to order at the receiving dock.', 'info');
            return;
        }
        if (window.elxaMockPayment.isOpen) return;
        const usd = item.price / 2;
        window.purchaseProduct({
            name: 'The Sussy Surplus — ' + item.name, price: `$${usd.toFixed(2)} (§${item.price})`,
            description: item.detail,
            onPaid: async () => {
                const delivered = await inventory.addItems('sussy-surplus-' + id, {
                    name: item.name, brand: 'The Sussy Surplus', subcategory: item.category,
                    unitPrice: usd, image: art(id), giftable: true,
                    metadata: {productId: id, type: item.type}
                });
                if (!delivered) throw new Error('Sussy Surplus inventory delivery failed.');
                ElxaUI.showMessage(item.name + ' is in your inventory. The packing slip is signed with a paw.', 'success');
            }
        });
    }
    function nudge(button, reading) {
        nudges = (nudges + 1) % 4;
        main.querySelector('.sur-desk').dataset.step = nudges;
        reading.textContent = ['The pigeon is back. It looks a little wiser.', 'One felt foot is hanging over the edge.',
            'The other foot has filed a formal complaint.', 'clonk. From under the desk: “again.”'][nudges];
        button.textContent = nudges === 3 ? 'Put the pigeon back' : 'Give it a nudge';
    }
    function popBubble(button, reading) {
        if (button.getAttribute('aria-pressed') === 'true') return;
        button.setAttribute('aria-pressed', 'true');
        button.setAttribute('aria-label', 'Bubble ' + button.dataset.bubble + ', popped');
        const left = main.querySelectorAll('[data-bubble][aria-pressed="false"]').length;
        reading.textContent = left ? 'Pop! ' + left + (left === 1 ? ' bubble left.' : ' bubbles left.') :
            'Quality control complete. A paw pushes a fresh sheet under the door.';
        main.querySelector('[data-fresh]').hidden = left !== 0;
    }
    root.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || !root.contains(button)) return;
        const d = button.dataset;
        const reading = main.querySelector('.sur-reading');
        if ('home' in d) { showHome(); moveToTop(); }
        else if ('bell' in d) {
            rings = Math.min(rings + 1, bellLines.length - 1);
            main.querySelector('.sur-bell-message').textContent = bellLines[rings];
            main.querySelector('[data-shift]').hidden = rings < 3 && !certified;
        } else if ('shift' in d) showShift();
        else if ('replay' in d) { shift = 0; showShift(); }
        else if (d.place) {
            if (slips[shift].answer !== d.place) reading.textContent = 'The label printer spits it back. Read the paw-written address again.';
            else {
                shift++;
                if (shift === slips.length && !certified) {
                    certified = true;
                    if (registry?.isLoggedIn()) registry.setState('sussySurplusNightClerk', true)
                        .catch(error => console.warn('Could not save the night shift:', error));
                }
                showShift();
            }
        } else if (d.item) showItem(d.item);
        else if (d.size) {
            showItem(d.size, false);
            main.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
        } else if ('buy' in d) buy(current);
        else if ('inspect' in d) {
            const open = button.getAttribute('aria-expanded') !== 'true';
            button.setAttribute('aria-expanded', String(open));
            button.textContent = open ? 'Close the flaps' : 'Look inside';
            reading.textContent = open ? boxReports[current] : '';
            if (open) {
                const picture = document.createElement('img');
                picture.className = 'sur-cutaway';
                picture.src = dir + current + '-inside.webp';
                picture.alt = 'Inside the ' + stock[current].name.toLowerCase();
                reading.after(picture);
            } else main.querySelector('.sur-cutaway')?.remove();
        }
        else if ('ledger' in d) reading.textContent = '12 tins received. 3 on shelf. 9 signed out to “forklift.” The forklift has whiskers in its ID photo.';
        else if ('nudge' in d) nudge(button, reading);
        else if ('bubble' in d) popBubble(button, reading);
        else if ('fresh' in d) {
            main.querySelector('.sur-lab').innerHTML = lab('wrap');
            main.querySelector('[data-bubble]').focus();
        }
    });
    const linked = document.currentScript?.snoogleProduct;
    async function openCounter() {
        if (registry?.isLoggedIn()) {
            try { certified = Boolean(await registry.getState('sussySurplusNightClerk')); }
            catch (error) { console.warn('Could not read the night shift:', error); }
        }
        if (!root.isConnected) return;
        if (certified) shift = slips.length;
        if (Object.hasOwn(stock, linked) && (linked !== 'badge' || certified)) showItem(linked);
        else showHome();
    }
    openCounter();
})();
