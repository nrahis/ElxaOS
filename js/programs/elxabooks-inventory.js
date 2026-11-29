class ElxaBooksInventory {
    constructor(books, pane, windowId) {
        this.books = books;
        this.pane = pane;
        this.windowId = windowId;
        this.page = 0;
        this.pageSize = 24;
        this.historyPage = 0;
        this.entries = [];
        this.labels = {items:'Purchased goods', games:'Software gift copies', tickets:'Tickets'};
        this.symbols = {items:'📦', games:'🎮', tickets:'🎟️', groceries:'🛒', electronics:'📻', fashion:'👕', stationery:'✉️'};
        this.onUpdate = ({key}) => { if (key === 'inventory' && !this.showHistory) this.scheduleRefresh(); };
        this.onLoad = () => { if (!this.showHistory) this.scheduleRefresh(); };
        this.onGiftChange = () => { if (this.showHistory) this.scheduleRefresh(); };
        this.onLogout = () => this.scheduleRefresh();
        this.onClose = ({id}) => { if (id === windowId) this.stop(); };
        pane.addEventListener('click', e => this.click(e));
        pane.addEventListener('input', e => {
            if (e.target.matches('input[type=search]')) this.resetPage();
        });
        pane.addEventListener('change', e => {
            if (e.target === this.recipient) {
                this.historyPage = 0;
                this.drawHistory();
            } else if (e.target.matches('select')) this.resetPage();
        });
        pane.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.hidden = true; }, true);
        const sections = '<div class="eb-catalog-switch" role="group" aria-label="Inventory views">'
            + '<button class="eb-filter" data-cab="catalog" aria-pressed="true">Item catalog</button>'
            + '<button class="eb-filter" data-cab="history" aria-pressed="false">Gift history</button></div>';
        pane.innerHTML = books.registerHeading('Inventory', sections) + `<div class="eb-catalog-body"><div class="eb-cabinet-controls">
            <label>Find an item<input type="search" placeholder="Name, shop, or collection"></label>
            <label>Category<select class="eb-kind"></select></label><label>Shelf<select class="eb-shelf"></select></label>
            <button class="eb-filter eb-favorites" data-cab="favorites" aria-pressed="false">☆ Favorites</button></div>
            <div class="eb-cabinet-layout"><section class="eb-panel"><h3 class="eb-panel-title eb-cabinet-heading">Item catalog <span></span></h3>
            <div class="eb-cabinet-gallery"></div><div class="eb-cabinet-pages"></div></section>
            <aside class="eb-cabinet-detail"></aside></div></div>
            <section class="eb-gift-history" hidden>
                <div class="eb-cabinet-controls"><label>Recipient<select class="eb-history-recipient"></select></label></div>
                <div class="eb-panel"><h3 class="eb-panel-title eb-cabinet-heading">Sent gifts <span></span></h3>
                <div class="eb-history-rows"></div><div class="eb-cabinet-pages"></div></div>
            </section>`;
        this.search = pane.querySelector('input[type=search]');
        this.kind = pane.querySelector('.eb-kind');
        this.shelf = pane.querySelector('.eb-shelf');
        this.gallery = pane.querySelector('.eb-cabinet-gallery');
        this.detail = pane.querySelector('.eb-cabinet-detail');
        this.history = pane.querySelector('.eb-gift-history');
        this.recipient = this.history.querySelector('select');
    }

    start() {
        if (!this.watching) {
            this.books.eventBus.on('registry.stateUpdated', this.onUpdate);
            this.books.eventBus.on('inventory.loaded', this.onLoad);
            this.books.eventBus.on('bond.giftSent', this.onGiftChange);
            this.books.eventBus.on('bond.loaded', this.onGiftChange);
            this.books.eventBus.on('login.logout', this.onLogout);
            this.books.eventBus.on('window.closed', this.onClose);
            this.watching = true;
        }
        this.refresh();
    }

    stop() {
        if (!this.watching) return;
        this.books.eventBus.off('registry.stateUpdated', this.onUpdate);
        this.books.eventBus.off('inventory.loaded', this.onLoad);
        this.books.eventBus.off('bond.giftSent', this.onGiftChange);
        this.books.eventBus.off('bond.loaded', this.onGiftChange);
        this.books.eventBus.off('login.logout', this.onLogout);
        this.books.eventBus.off('window.closed', this.onClose);
        this.watching = false;
        cancelAnimationFrame(this.frame);
        this.frame = 0;
    }

    scheduleRefresh() {
        if (!this.watching || this.frame) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = 0;
            this.refresh();
        });
    }

    options(select, values) {
        const previous = select.value;
        select.replaceChildren(...values.map(([key, label]) => new Option(label, key)));
        if (values.some(([key]) => key === previous)) select.value = previous;
    }

    refresh() {
        if (this.showHistory) {
            this.refreshHistory();
            return;
        }
        const inventory = this.books.inv;
        this.entries = [];
        const kinds = [['', 'All categories']];
        const shelves = new Set();
        for (const [category, label] of Object.entries(this.labels)) {
            const records = inventory?._ready ? inventory.getItems(category) : [];
            const subtypes = new Set();
            let count = 0;
            for (const record of records) {
                if (category === 'items' && record.subcategory === 'music') continue;
                const gift = elxaOS.programs.messenger.giftFromRecord(category, record, true);
                if (!gift) continue;
                const entry = {category, record, name: gift.name || record.itemId || record.id, quantity: gift.quantity};
                this.entries.push(entry);
                if (record.inventoryShelf) shelves.add(record.inventoryShelf);
                if (category === 'items' && record.subcategory) subtypes.add(record.subcategory);
                count++;
            }
            if (count) kinds.push([category, label]);
            for (const type of [...subtypes].sort()) kinds.push(['items/' + type, '　' + this.displayLabel(type)]);
        }
        this.entries.sort((a,b) => String(a.name).localeCompare(String(b.name)));
        this.options(this.kind, kinds);
        this.options(this.shelf, [['', 'All shelves'], ['unfiled','Unfiled'], ...[...shelves].sort().map(s => ['shelf/' + s, s])]);
        this.draw();
    }

    displayLabel(value) {
        const label = String(value || '').replace(/[-_]+/g,' ');
        return label.charAt(0).toUpperCase() + label.slice(1);
    }

    resetPage() {
        this.page = 0;
        this.draw();
    }

    switchSection(history) {
        this.showHistory = history;
        this.pane.querySelector('.eb-catalog-body').hidden = history;
        this.history.hidden = !history;
        this.pane.querySelector('[data-cab="catalog"]').setAttribute('aria-pressed', String(!history));
        this.pane.querySelector('[data-cab="history"]').setAttribute('aria-pressed', String(history));
        this.refresh();
    }

    refreshHistory() {
        this.gifts = elxaOS.bondService?.getGiftHistory();
        const contacts = new Map((elxaOS.programs?.messenger?.contacts || []).map(c => [c.id, c.name]));
        const characters = elxaOS.registry?.getCharacters?.() || {};
        this.recipientNames = new Map();
        for (const {contactId} of this.gifts || []) {
            if (this.recipientNames.has(contactId)) continue;
            const character = characters[contactId];
            const name = contacts.get(contactId) || character?.fullName || character?.name || this.displayLabel(contactId);
            this.recipientNames.set(contactId, name);
        }
        const recipients = [...this.recipientNames].sort((a,b) => a[1].localeCompare(b[1]));
        this.options(this.recipient, [['', 'All recipients'], ...recipients]);
        this.drawHistory();
    }

    drawHistory() {
        const recipient = this.recipient.value;
        const gifts = recipient ? this.gifts.filter(g => g.contactId === recipient) : (this.gifts || []);
        const pages = Math.max(1, Math.ceil(gifts.length / this.pageSize));
        this.historyPage = Math.max(0, Math.min(this.historyPage, pages - 1));
        const start = this.historyPage * this.pageSize;
        const escape = value => this.books.escapeText(value);
        const dateFormat = new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric', year:'numeric'});
        const rows = gifts.slice(start, start + this.pageSize).map(gift => {
            const date = new Date(gift.sentAt || (gift.date + 'T12:00:00'));
            const dateText = Number.isFinite(date.getTime()) ? dateFormat.format(date) : '—';
            return `<tr><td>${dateText}</td><td>${escape(this.recipientNames.get(gift.contactId))}</td>
                <td><strong>${escape(gift.itemName)}</strong>
                ${gift.enclosureName ? `<small>Enclosed: ${escape(gift.enclosureName)}</small>` : ''}
                ${gift.wasRequest ? '<small>Fulfilled a request</small>' : ''}</td></tr>`;
        }).join('');
        this.history.querySelector('h3 span').textContent = this.gifts ? `${gifts.length} ${gifts.length === 1 ? 'gift' : 'gifts'}` : '';
        this.history.querySelector('.eb-history-rows').innerHTML = rows
            ? `<table class="eb-ledger eb-finance-ledger"><thead><tr><th>Date sent</th><th>Recipient</th><th>Gift</th></tr></thead><tbody>${rows}</tbody></table>`
            : `<div class="eb-office-empty">${this.gifts ? 'Gifts you send from Inventory or Messenger will appear here.' : 'Loading gift history…'}</div>`;
        this.history.querySelector('.eb-cabinet-pages').innerHTML = pages === 1 ? '' : `
            <button class="eb-btn-sm eb-btn-gray" data-cab="history-prev" ${this.historyPage === 0 ? 'disabled' : ''}>Previous</button>
            <span>Page ${this.historyPage + 1} of ${pages}</span>
            <button class="eb-btn-sm eb-btn-gray" data-cab="history-next" ${this.historyPage === pages - 1 ? 'disabled' : ''}>Next</button>`;
    }

    photo({category, record:r}, large) {
        const art = ELXABOOKS_CATALOG_ART;
        let path = r.image;
        if (category === 'items') {
            if (r.subcategory === 'fashion' && art.fashion[r.itemId]) {
                path = 'assets/interwebs/fashionco/images/' + (large ? '' : 'swatches/') + art.fashion[r.itemId];
            } else if (r.subcategory === 'electronics' && art.electronics[r.itemId]) {
                const thumbnail = art.electronics[r.itemId];
                path = 'assets/interwebs/elxatech/' + (large ? thumbnail.replace('images/thumbnails/', 'images/') : thumbnail);
            } else if (r.brand === 'ElxaCorp' && /^images\//.test(path || '')) {
                path = 'assets/interwebs/elxatech/' + path;
            } else if (!path && r.subcategory === 'groceries' && /^[\w-]+$/.test(r.itemId)) {
                path = 'assets/interwebs/squiggly/products/' + r.itemId + '.webp';
            }
        } else if (!path && category === 'games') {
            path = art.games[r.gameId];
        }
        if (typeof path !== 'string' || !/^(?:\.\/)?assets\//.test(path)) return '';
        return `<img src="${this.books.escapeAttribute(path)}" loading="lazy" decoding="async" alt="">`;
    }

    picture(entry, large = false) {
        const glyph = this.symbols[entry.record.subcategory] || this.symbols[entry.category];
        return `<span class="eb-cabinet-photo" aria-hidden="true"><span>${glyph}</span>${this.photo(entry,large)}</span>`;
    }

    draw() {
        const query = this.search.value.toLocaleLowerCase().trim();
        const kind = this.kind.value, shelf = this.shelf.value;
        this.matches = this.entries.filter(({name,category,record:r}) => {
            if (kind && kind !== category && kind !== `${category}/${r.subcategory}`) return false;
            if (this.favorites && !r.inventoryFavorite) return false;
            if (shelf === 'unfiled' && r.inventoryShelf) return false;
            if (shelf.startsWith('shelf/') && r.inventoryShelf !== shelf.slice(6)) return false;
            return !query || [name,r.brand,r.provider,r.subcategory,r.rarity,r.seriesId,r.ticker,r.venue,r.neighborhood,r.inventoryShelf,this.labels[category]].some(v => v && String(v).toLocaleLowerCase().includes(query));
        });
        const count = this.matches.length;
        const pages = Math.max(1, Math.ceil(count / this.pageSize));
        this.page = Math.min(this.page,pages-1);
        const start = this.page * this.pageSize;
        this.visible = this.matches.slice(start,start + this.pageSize);
        this.selected = this.visible.find(e => e.category === this.selected?.category && e.record.id === this.selected?.record.id) || this.visible[0];
        const escape = value => this.books.escapeText(value);
        this.gallery.innerHTML = this.visible.map((entry,i) => {
            const {record:r, name, quantity} = entry;
            return `<button class="eb-cabinet-tile" data-cab="select" data-index="${i}" aria-pressed="${entry === this.selected}">
                ${this.picture(entry)}<span class="eb-tile-name">${escape(name)}</span>
                <span class="eb-tile-caption">${escape(this.displayLabel(r.subcategory) || this.labels[entry.category])}</span>
                ${quantity > 1 ? `<span class="eb-tile-qty">×${escape(quantity)}</span>` : ''}
                ${r.inventoryFavorite ? '<span class="eb-tile-star" aria-label="Favorite">★</span>' : ''}</button>`;
        }).join('') || `<div class="eb-office-empty">${this.books.inv?._ready ? (this.entries.length ? 'No matching items. Try another search or filter.' : 'Items you can send as gifts will appear here.') : 'Inventory is waiting for your account to load.'}</div>`;
        this.pane.querySelector('.eb-cabinet-heading span').textContent = `${count} ${count === 1 ? 'record' : 'records'}`;
        this.pane.querySelector('.eb-cabinet-pages').innerHTML = pages === 1 ? '' : `<button data-cab="prev" class="eb-btn-sm eb-btn-gray" ${this.page ? '' : 'disabled'}>Previous</button>
            <span>Page ${this.page+1} of ${pages}</span><button data-cab="next" class="eb-btn-sm eb-btn-gray" ${this.page+1 < pages ? '' : 'disabled'}>Next</button>`;
        this.drawDetail();
    }

    drawDetail() {
        this.detail.hidden = !this.selected;
        if (!this.selected) { this.detail.replaceChildren(); return; }
        const {category,record:r,name,quantity} = this.selected;
        const rows = [];
        const add = (key, value) => { if (value !== undefined && value !== null && value !== '') rows.push([key,value]); };
        const price = (key, amount) => { if (typeof amount === 'number') add(key,this.books.registerAmount(amount)); };
        add(category === 'games' ? 'Gift copies' : 'Quantity', quantity);
        add('Category', this.displayLabel(r.subcategory) || this.labels[category]);
        add('Brand',r.brand); add('Provider',r.provider); add('Venue',r.venue);
        add('Color',r.metadata?.color || r.color); add('Condition',r.metadata?.condition);
        add('Rarity',this.displayLabel(r.rarity)); add('Ticker',r.ticker);
        add('Status',this.displayLabel(r.status || r.ownership));
        price('Unit price',r.unitPrice); price('Purchase price',r.purchasePrice); price('Market value',r.currentValue);
        price('Monthly rate',r.monthlyRate); price('Average share cost',r.avgCostBasis);
        add('Acquired',r.purchaseDate || r.acquiredDate || r.startDate || r.firstPurchaseDate);
        add('Shelf',r.inventoryShelf || 'Unfiled');
        const escape = value => this.books.escapeText(value);
        this.detail.innerHTML = `<div class="eb-paper-brand">Inventory record</div>${this.picture(this.selected,true)}
            <h3>${escape(name)}</h3>
            <div class="eb-cabinet-actions"><button class="eb-btn-sm eb-btn-green" data-cab="gift">Send as gift…</button>
            <button class="eb-btn-sm eb-btn-gray" data-cab="file">File on shelf…</button>
            <button class="eb-btn-sm eb-btn-gray" data-cab="star" aria-pressed="${!!r.inventoryFavorite}">${r.inventoryFavorite ? '★ Favorited' : '☆ Favorite'}</button></div>
            <dl>${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl>
            ${category === 'items' && r.itemId && r.subcategory && r.subcategory !== 'music' ? '<button class="eb-text-btn eb-discard" data-cab="discard">Discard one…</button>' : ''}`;
    }

    async discard({record}) {
        const inventory = this.books.inv;
        const confirmed = await ElxaUI.showConfirmDialog({
            title: 'Discard one item',
            message: `Remove one <strong>${this.books.escapeText(record.name || record.itemId)}</strong> from your inventory? This cannot be undone.`,
            confirmText: 'Discard one',
            confirmClass: 'elxa-dialog-btn-danger'
        });
        if (!confirmed) return;
        if (inventory.getItem('items', record.id) !== record || !(record.quantity > 0)) {
            ElxaUI.showMessage('This item is no longer available.', 'info');
            this.scheduleRefresh();
            return;
        }
        try {
            await inventory.removeItems(record.itemId, record.subcategory, 1, 'discarded');
        } catch {
            ElxaUI.showMessage('Could not save the inventory change.', 'error');
        }
        this.scheduleRefresh();
    }

    async update(entry, fields) {
        const {category, record} = entry;
        try {
            const updated = await this.books.inv.updateItem(category, record.id, fields);
            if (!updated) ElxaUI.showMessage('That item is no longer in your inventory.', 'info');
        } catch {
            ElxaUI.showMessage('Could not save the inventory change.', 'error');
        }
        this.scheduleRefresh();
    }

    file(entry) {
        const esc = v => this.books.escapeAttribute(v);
        const names = Array.from(this.shelf.options).filter(o => o.value.startsWith('shelf/'));
        const listId = 'eb-shelves-' + this.windowId;
        const dialog = ElxaUI.createDialog({
            title: 'File on shelf',
            body: `<form class="eb-file-form"><label>Shelf for ${this.books.escapeText(entry.name)}
                <input class="eb-input" maxlength="60" placeholder="Unfiled" list="${listId}" value="${esc(entry.record.inventoryShelf || '')}"></label>
                <datalist id="${listId}">${names.map(o=>`<option value="${esc(o.text)}"></option>`).join('')}</datalist>
                <small>Choose a shelf or type a new name. Leave blank to unfile.</small></form>`,
            buttons: [{text:'Cancel',onClick:'close'}, {text:'Save',className:'elxa-dialog-btn-primary',onClick:()=>save()}]
        });
        const field = dialog.dialog.querySelector('input');
        const save = () => {
            const label = field.value.trim();
            dialog.close();
            this.update(entry, {inventoryShelf:label});
        };
        field.form.addEventListener('submit',e=>{e.preventDefault();save();});
        field.focus(); field.select();
    }

    click(event) {
        const btn = event.target.closest('[data-cab]');
        if (!btn) return;
        switch (btn.dataset.cab) {
            case 'catalog': this.switchSection(false); break;
            case 'history': this.switchSection(true); break;
            case 'history-prev': this.historyPage--; this.drawHistory(); break;
            case 'history-next': this.historyPage++; this.drawHistory(); break;
            case 'select': {
                const next = this.visible[Number(btn.dataset.index)];
                if (!next) return;
                this.selected = next;
                this.gallery.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
                btn.setAttribute('aria-pressed','true');
                this.drawDetail();
                if (this.detail.offsetTop > this.gallery.offsetTop + this.gallery.offsetHeight) this.detail.scrollIntoView({block:'nearest'});
                break;
            }
            case 'favorites':
                this.favorites = !this.favorites;
                btn.setAttribute('aria-pressed', String(this.favorites));
                btn.textContent = this.favorites ? '★ Favorites' : '☆ Favorites';
                this.resetPage();
                break;
            case 'prev': this.page--; this.draw(); break;
            case 'next': this.page++; this.draw(); break;
            case 'star': this.update(this.selected, {inventoryFavorite: !this.selected.record.inventoryFavorite}); break;
            case 'file': this.file(this.selected); break;
            case 'gift': {
                const messenger = elxaOS.programs.messenger;
                const {category, record} = this.selected;
                const gift = messenger.giftFromRecord(category, record, true);
                if (gift) messenger.chooseGiftRecipient(gift);
                else this.scheduleRefresh();
                break;
            }
            case 'discard': this.discard(this.selected); break;
        }
    }
}

// Artwork for purchase records that originally stored only a catalog ID.
const ELXABOOKS_CATALOG_ART = {
    "fashion": {
        "weekend-tee-purple": "shirt - tee - style A - plain - neutral - purple.jpg",
        "weekend-tee-green": "shirt - tee - style A - patterned - white - green.jpg",
        "weekend-tee-animals": "shirt - tee - style A - patterned - white - blue - brown - animals.jpg",
        "weekend-tee-unicorns": "shirt - tee - style A - patterned - purple - rainbows - unicorns.jpg",
        "weekend-tee-butterflies": "shirt - tee - style A - patterned - bright - purple - rainbows - butterflies.jpg",
        "weekend-tee-space": "shirt - tee - style A - patterned - bright - blue - space.jpg",
        "weekend-tee-pink-blue": "shirt- tee - style A patterned - pink - blue.jpg",
        "fairway-polo-pastel-blue": "shirt - polo - style A - plain - pastel - blue.jpg",
        "fairway-polo-bright-blue": "shirt - polo - style A - plain - bright - blue.jpg",
        "fairway-polo-gray": "shirt - polo  - style A - plain - neutral - gray.jpg",
        "fairway-polo-birds": "shirt - polo - style A - patterned - stripes - bright - blue  - yellow - green - birds.jpg",
        "daydream-tunic-green": "shirt - tunic - style A - plain - neutral - green.jpg",
        "daydream-tunic-pink-animals": "shirt - tunic - style A - patterned - pink - animals.jpg",
        "daydream-tunic-green-animals": "shirt - tunic - style A - patterned - bright - green - animals.jpg",
        "daydream-tunic-mermaids": "shirt - tunic - style A - patterned - bright - blue - mermaids.jpg",
        "overcast-tunic-purple": "shirt - tunic - style B - plain - pastel - purple.jpg",
        "overcast-tunic-white": "shirt - tunic - style B - plain - neutral - white.jpg",
        "overcast-tunic-yellow": "shirt - tunic - style B - plain - bright - yellow.jpg",
        "overcast-tunic-pink-yellow-blue": "shirt - tunic - style B - patterned - bright - pink  - yellow - blue.jpg",
        "overcast-tunic-multi": "shirt - tunic - style B - patterned - bright - blue - red - green - purple.jpg",
        "morning-light-blouse-white": "shirt - blouse - style A - plain - neutral -  white.jpg",
        "morning-light-blouse-sweets": "shirt - blouse - style A - patterned - white - pink - blue - sweets.jpg",
        "morning-light-blouse-blue-brown": "shirt - blouse - style A - patterned - white - blue - brown.jpg",
        "morning-light-blouse-yellow": "shirt - blouse - style A - patterned - bright - yellow.jpg",
        "morning-light-blouse-unicorns": "shirt - blouse - style A - patterned - bright - white - unicorns.jpg",
        "storybook-dress-sweets": "dress - style A - patterned - stripes - neutral - black - white - red - sweets.jpg",
        "storybook-dress-rainbows": "dress - style A - patterned - pink - rainbows.jpg",
        "candy-stripe-pink": "dress - style B - patterned - stripes - pink.jpg",
        "twilight-ruffle-purple": "dress - style C - patterned - purple.jpg",
        "twilight-ruffle-white-flowers": "dress - style C - patterned - neutral - white - flowers.jpg",
        "carousel-dress-pink-yellow-blue": "dress - style D - patterned - pink - yellow - blue.jpg",
        "carousel-dress-multi": "dress - style D - patterned - bright - green - blue - yellow - orange - purple.jpg",
        "carousel-dress-blue-flowers": "dress - style D - patterned - blue - flowers.jpg",
        "carousel-dress-denim": "dress - style D - jeans - patterned - neutral - blue.jpg",
        "meadow-dress-purple-flowers": "dress - style E - patterned - white - purple - flowers.jpg",
        "meadow-dress-unicorns": "dress - style E - patterned - white - pink - unicorns - rainbows.jpg",
        "meadow-dress-pink-yellow-flowers": "dress - style E - patterned - neutral - pink - yellow - white - flowers.jpg",
        "polka-dot-yellow-flowers": "dress - style F - patterned - yellow - flowers.jpg",
        "polka-dot-red": "dress - style F - patterned - dots - red.jpg",
        "polka-dot-blue": "dress - style F - patterned - dots - neutral - blue.jpg",
        "flutter-dress-purple": "dress - style G - patterned - purple.jpg",
        "flutter-dress-pink": "dress - style G - patterned - pink.jpg",
        "flutter-dress-neutral-pink": "dress - style G - patterned - neutral - pink.jpg",
        "flutter-dress-butterflies": "dress - style G - patterned - blue - butterflies.jpg",
        "kickflip-shorts-black": "shorts - style A - plain - neutral - black.jpg",
        "kickflip-shorts-blue": "shorts - style A - patterned - blue.jpg",
        "kickflip-shorts-white-blue": "shorts - style A - patterned - white - blue.jpg",
        "kickflip-shorts-skateboards": "shorts - style A - patterned - pink - blue - skateboards.jpg",
        "kickflip-shorts-yellow-skates": "shorts - style A - patterned - bright - yellow - skates - stars.jpg",
        "kickflip-shorts-pink-sweets": "shorts - style A -  patterned - pink - sweets.jpg",
        "kickflip-shorts-denim": "shorts - style A - jeans - patterned - bright - blue - skateboards.jpg",
        "easy-stride-flowers": "pants - style A - patterned - pink - yellow - flowers.jpg",
        "easy-stride-orange": "pants - style A - patterned - orange.jpg",
        "easy-stride-orange-flowers": "pants - style A - patterned - orange - flowers.jpg",
        "easy-stride-dino": "pants - style A - patterned - bright - orange - dinosaurs.jpg",
        "easy-stride-jeans": "pants - style A - jeans - plain - neutral - blue.jpg",
        "easy-stride-jeans-flowers": "pants - style A - jeans - patterned - bright - blue- flowers.jpg",
        "sunday-skirt-yellow-orange": "skirt - style A - plain - neutral - yellow - orange.jpg",
        "sunday-skirt-green-flowers": "skirt - style A - patterned - green - flowers.jpg",
        "sunday-skirt-dots": "skirt - style A - patterned - dots - bright - blue - red - yellow.jpg",
        "sunday-skirt-pink-blue-flowers": "skirt - style A - patterned - bright - pink - blue -- flowers.jpg",
        "coastline-trunk-pastel-green": "swim - style A - plain - pastel - green.jpg",
        "coastline-trunk-brown": "swim - style A- plain - neutral - brown.jpg",
        "coastline-trunk-orange": "swim - style A- plain - bright - orange.jpg",
        "coastline-trunk-beach-blue-orange": "swim - style A -patterned - bright - blue - orange - beach.jpg",
        "coastline-trunk-beach-blue-green": "swim - style A - patterned - bright - blue - green - beach.jpg",
        "splash-zone-pastel-purple": "swim - style B - plain - pastel - purple.jpg",
        "splash-zone-green": "swim - style B - plain - neutral - green.jpg",
        "splash-zone-pink-orange": "swim - style B - plain - bright - pink - orange.jpg",
        "splash-zone-flowers-pink-yellow-blue": "swim - style B - patterned - bright - pink  - yellow - blue - flowers.jpg",
        "splash-zone-flowers-blue-pink-orange": "swim - style B - patterned - bright - blue - pink - orange- flowers.jpg",
        "power-blazer-pastel-blue": "blazer - style A - plain - pastel - blue.jpg",
        "power-blazer-navy": "blazer - style A - plain - neutral - blue.jpg",
        "power-blazer-green-pink": "blazer - style A - plain - bright - green - pink.jpg",
        "power-blazer-birds-space": "blazer - style A - patterned - bright - blue - red - yellow - green -- birds - space.jpg",
        "classic-knot-red-pink": "tie - plain - pastel - red - pink.jpg",
        "classic-knot-black": "tie - plain - neutral - black.jpg",
        "classic-knot-green": "tie - plain - bright - green.jpg",
        "classic-knot-purple": "tie - patterned - bright - purple.jpg"
    },
    "electronics": {
        "elxaphone-se": "images/thumbnails/cheap phone.jpg",
        "elxaphone-6": "images/thumbnails/mid phone.jpg",
        "elxaphone-6-pro": "images/thumbnails/high phone.jpg",
        "elxatab-se": "images/thumbnails/cheap tablet.jpg",
        "elxatab-6": "images/thumbnails/mid tablet.jpg",
        "elxatab-6-pro": "images/thumbnails/high tablet.jpg",
        "elxabook-air": "images/thumbnails/cheap laptop.jpg",
        "elxabook": "images/thumbnails/mid laptop.jpg",
        "elxabook-pro": "images/thumbnails/high laptop.jpg",
        "elxawatch": "images/thumbnails/smart watch.jpg",
        "elxapods": "images/thumbnails/earpods.jpg"
    },
    "games": {
        "quackers": "assets/interwebs/sssteam/images/quackers/cover.webp",
        "snake_game": "assets/interwebs/sssteam/images/classic-snake/card.webp",
        "target_game": "assets/interwebs/sssteam/images/target-practice/card.webp",
        "mail_room_mayhem": "assets/interwebs/sssteam/images/mrm/card.webp",
        "sussy_cat_adventure": "assets/interwebs/sssteam/images/sussy-cat/key-heist-card.webp",
        "snake_deluxe": "assets/games/snake-deluxe/training-room.webp",
        "chess": "assets/interwebs/sssteam/images/chess/card.webp",
        "quacker_pond": "assets/interwebs/sssteam/images/quacker/card.webp",
        "scale_sweeper": "assets/interwebs/sssteam/images/scale-sweeper/card.webp",
        "orbit_adders": "assets/interwebs/sssteam/images/orbit-adders/cover.png",
        "soda_split": "assets/interwebs/sssteam/images/soda-split/card.webp",
        "paddle_panic": "assets/interwebs/sssteam/images/paddle-panic/card.webp"
    }
};
