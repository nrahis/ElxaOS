(function () {
    'use strict';
    const root = document.querySelector('.scale-mail');
    if (!root) return;
    const counter = root.querySelector('.sm-counter');
    const shelf = root.querySelector('.sm-shelf');
    const imageDir = './assets/interwebs/scale-mail/';
    const stock = [
        { id: 'flower-card', name: 'Pressed-Flower Card', label: 'Flower card', price: 2, type: 'greeting card', color: 'pink',
            description: 'One pink cosmos, pressed flat between the pages of our old address book. Comes with a rose envelope.',
            detail: 'Blank inside. Send it on its own or tuck it into a gift in Messenger.',
            alt: 'A pressed pink cosmos on a cream card with a rose envelope' },
        { id: 'unicorn-stickers', name: 'Purple Unicorn Stickers', label: 'Unicorn stickers', price: 4, type: 'stickers', color: 'purple',
            description: 'A whole little herd for the cover of a notebook. Tilt the sheet in the light and the silver stars catch it.',
            detail: 'One kiss-cut sheet with a peel-off backing.',
            alt: 'A lilac sticker sheet covered with purple unicorns and little stars' },
        { id: 'executive-pen', name: 'The Aggressively Executive Pen', label: 'Executive pen', price: 16, type: 'fountain pen', color: 'blue',
            description: 'A midnight-blue fountain pen with enough gold trim to call a board meeting. Even a grocery list looks binding.',
            detail: 'Medium nib. Blue ink cartridge included.',
            alt: 'A midnight-blue fountain pen and cap with gold trim on ledger paper' }
    ];
    const photo = item => imageDir + item.id + '.webp';
    let selected;

    function display(item) {
        selected = item;
        for (const button of shelf.children) {
            button.setAttribute('aria-pressed', String(button.dataset.product === item.id));
        }
        counter.innerHTML = `<div class="sm-photo"><img src="${photo(item)}" alt="${item.alt}" width="400" height="400"></div>
            <div class="sm-listing"><h2>${item.name}</h2><p>${item.description}</p>
            <p class="sm-spec">${item.detail}</p>
            <button class="sm-buy" type="button">Buy for §${item.price}</button></div>`;
    }

    function buy(item) {
        const inventory = elxaOS.inventoryService;
        if (!inventory?._ready) {
            ElxaUI.showMessage('Sign in to ElxaOS to shop at Scale Mail.', 'info');
            return;
        }
        if (window.elxaMockPayment.isOpen) return;
        const usd = item.price / 2;
        window.purchaseProduct({
            name: 'Scale Mail Stationery — ' + item.name,
            price: `$${usd.toFixed(2)} (§${item.price})`, description: item.detail,
            onPaid: async () => {
                const delivered = await inventory.addItems('scale-mail-' + item.id, {
                    name: item.name, brand: 'Scale Mail Stationery', subcategory: 'stationery',
                    unitPrice: usd, image: photo(item), giftable: true,
                    metadata: {productId: item.id, type: item.type, color: item.color}
                });
                if (!delivered) throw new Error('Scale Mail inventory delivery failed.');
                ElxaUI.showMessage(item.name + ' is ready to send in Messenger.', 'success');
            }
        });
    }

    shelf.innerHTML = stock.map(item => `<button data-product="${item.id}" type="button">
        <img src="${photo(item)}" alt="" width="54" height="62"><span>${item.label}<small>§${item.price}</small></span></button>`).join('');
    shelf.addEventListener('click', event => {
        const button = event.target.closest('[data-product]');
        if (button) display(stock.find(item => item.id === button.dataset.product));
    });
    counter.addEventListener('click', event => {
        if (event.target.closest('.sm-buy')) buy(selected);
    });
    display(stock.find(item => item.id === document.currentScript?.snoogleProduct) || stock[0]);
})();
