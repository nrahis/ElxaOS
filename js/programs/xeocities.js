// Shared page format, local publishing, and rendering for the editor and Snoogle.
class Xeocities {
    static directoryKey = 'xeocities:directory';
    static key(owner) { return 'xeocities:page:' + owner; }
    static address(slug, path = '') { return slug + '-xeocities.ex' + (path ? '/' + path : ''); }
    static pages(home) { return home ? [home, ...(home.subpages || [])] : []; }
    static pageAt(home, url) {
        return this.pages(home).find(page => this.address(home.slug, page.path) === url);
    }
    static themes = {midnight: 'Midnight stars', arcade: 'Arcade checks', pond: 'Lily pond', notebook: 'Graph paper'};
    static mascots = {duck: 'Spinning duck', planet: 'Orbiting planet', cat: 'Bouncing cat', none: 'None'};
    static fonts = {Georgia: 'Georgia', Verdana: 'Verdana', 'Trebuchet MS': 'Trebuchet MS', 'Courier New': 'Courier New',
        'Comic Sans MS': 'Comic Sans MS', Impact: 'Impact'};
    static colorLabels = {bg: 'Wallpaper base', paper: 'Page paper', ink: 'Body text', accent: 'Headings & banner'};
    static sectionNames = {about: 'About me', story: 'Featured section', album: 'Photo album', links: 'My neighborhood',
        sign: 'Construction sign', book: 'Guestbook'};
    static defaultSections() { return Object.keys(this.sectionNames).map(id => ({id})); }
    static neighbors = {
        'pacman-xeocities.ex': 'PacMan Power!',
        'chi-corner-xeocities.ex': "ChiChi’s Chihuahua Corner",
        'craftzone-xeocities.ex': 'CraftZone',
        'cat-xeocities.ex': 'Whiskers World',
        'ms-xeocities.ex': 'Mrs. Snake-e’s Corner'
    };

    static starter(owner) {
        const slug = owner.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32).replace(/^-|-$/g, '') || 'my-corner';
        return {slug, title: 'My little corner of the ExWeb', about: 'Welcome to my homepage!',
            heading: 'My latest obsession', body: '', theme: 'midnight', mascot: 'duck', count: 1,
            construction: true, guestbook: true, links: [], wallpaperUrl: '', bannerUrl: '', photos: [],
            sections: this.defaultSections(), layout: 'stack', headingFont: '', bodyFont: '', colors: {}};
    }

    static empty() { return {revision: 0, draft: null, published: null, notes: []}; }

    // Reserve addresses and save the page in the same transaction. A signature
    // updates the latest guestbook without touching a draft in another window.
    static change(owner, action, {page, revision, address, note, author, registry} = {}) {
        const needsDirectory = action === 'publish' || action === 'delete';
        return new Promise((resolve, reject) => {
            const tx = elxaDB.db.transaction('keyval', 'readwrite');
            const store = tx.objectStore('keyval');
            const recordRequest = store.get(this.key(owner));
            const directoryRequest = needsDirectory ? store.get(this.directoryKey) : null;
            let result, failure;
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(failure || tx.error || new Error('Could not save the page.'));
            const ready = directoryRequest || recordRequest;
            ready.onsuccess = () => {
                try {
                    const record = recordRequest.result || this.empty();
                    let directory = directoryRequest?.result || [];
                    if (action === 'sign') {
                        if (!this.pageAt(record.published, address)?.guestbook)
                            throw new Error('This guestbook has closed. Refresh the page.');
                        record.notes.unshift({author, text: note});
                        record.notes = record.notes.slice(0, 100);
                    } else {
                        if (record.revision !== revision) throw new Error('This page changed in another window. Reopen the builder to load it.');
                        record.revision = (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random());
                        record.savedAt = Date.now();
                        if (needsDirectory) {
                            directory = directory.filter(entry => entry.owner !== owner);
                            if (action === 'publish') {
                                const url = this.address(page.slug);
                                if (directory.some(entry => entry.url === url) || (registry[url] && registry[url].type !== 'xeocities'))
                                    throw new Error('That address belongs to another site. Try a different name.');
                                for (const entry of this.pages(page)) {
                                    directory.push({owner, url: this.address(page.slug, entry.path), title: entry.title});
                                }
                                record.published = page;
                            }
                            store.put(directory, this.directoryKey);
                        }
                        record.draft = page;
                    }
                    if (action === 'delete') store.delete(this.key(owner));
                    else store.put(record, this.key(owner));
                    result = {record, directory};
                } catch (error) { failure = error; tx.abort(); }
            };
        });
    }

    static imageUrl(value) {
        try {
            const url = new URL(value);
            return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
        } catch { return ''; }
    }

    // Keep image elements mounted while editing text so large pictures and GIFs
    // don't reload or restart on each keystroke.
    static picture(slot, value, alt) {
        const url = this.imageUrl(value);
        slot.hidden = !url;
        if (!url) {
            if (slot.firstChild) slot.replaceChildren();
            return;
        }
        let img = slot.querySelector('img');
        if (!img) {
            img = document.createElement('img');
            img.decoding = 'async';
            img.referrerPolicy = 'no-referrer';
            if (slot.classList.contains('xe-photo')) img.loading = 'lazy';
            const error = document.createElement('small');
            error.className = 'xe-image-error';
            error.textContent = 'Image unavailable. Check the image URL.';
            error.hidden = true;
            img.onload = () => { img.hidden = false; error.hidden = true; };
            img.onerror = () => { img.hidden = true; error.hidden = false; };
            slot.append(img, error);
        }
        img.alt = alt;
        if (img.getAttribute('src') !== url) {
            img.hidden = false;
            img.nextElementSibling.hidden = true;
            img.src = url;
        }
    }

    static render(container, page, notes = [], {preview = false, pages = [page]} = {}) {
        const esc = ElxaUI.escapeText;
        const theme = Object.hasOwn(this.themes, page.theme) ? page.theme : 'midnight';
        const mascot = {duck: '🦆', planet: '🪐', cat: '🐈'}[page.mascot] || '';
        const stamps = mascot ? Array.from({length: Math.min(3, page.count)}, () =>
            '<span class="xe-stamp xe-' + page.mascot + '">' + mascot + '</span>').join('') : '';
        const links = page.links.filter(url => Object.hasOwn(this.neighbors, url)).map(url =>
            '<button type="button" class="xe-link" data-neighbor="' + url + '"' + (preview ? ' disabled' : '') + '>' + esc(this.neighbors[url]) + '</button>');
        const entries = notes.map(note => '<li><b>' + esc(note.author) + '</b><p>' + esc(note.text) + '</p></li>').join('');
        if (!container.querySelector('.xe-page')) container.innerHTML = `<article class="xe-page">
            <div class="xe-wallpaper" hidden></div><div class="xe-paper">
            <header class="xe-mast"><div class="xe-banner" hidden></div><div class="xe-stamps" aria-hidden="true"></div><h1></h1></header>
            <nav class="xe-site-nav" aria-label="Site pages" hidden></nav>
            <div class="xe-copy"><section data-section="about"></section><section data-section="story"></section>
            <section data-section="album" class="xe-gallery" hidden><h2>Photo album</h2><div class="xe-photos"></div></section>
            <section data-section="links"></section><div data-section="sign"></div><div data-section="book"></div>
            </div><footer>✦ &nbsp; A Xeocities homepage &nbsp; ✦</footer></div></article>`;
        const element = container.querySelector('.xe-page');
        element.className = 'xe-page xe-theme-' + theme;
        element.dataset.layout = page.layout === 'columns' ? 'columns' : 'stack';
        for (const key of Object.keys(this.colorLabels)) {
            const color = page.colors?.[key];
            if (/^#[\da-f]{6}$/i.test(color)) element.style.setProperty('--xe-' + key, color);
            else element.style.removeProperty('--xe-' + key);
        }
        for (const [key, value] of [['heading', page.headingFont], ['body', page.bodyFont]]) {
            if (Object.hasOwn(this.fonts, value)) element.style.setProperty('--xe-' + key + '-font', '"' + value + '"');
            else element.style.removeProperty('--xe-' + key + '-font');
        }
        const accent = element.style.getPropertyValue('--xe-accent');
        if (accent) {
            const [r,g,b] = accent.slice(1).match(/../g).map(hex => {
                const n = parseInt(hex,16) / 255;
                return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
            });
            element.style.setProperty('--xe-banner-ink', .2126*r + .7152*g + .0722*b > .179 ? '#101010' : '#ffffff');
        } else element.style.removeProperty('--xe-banner-ink');
        element.querySelector('h1').textContent = page.title || 'My homepage';
        const update = (selector, html) => {
            const node = element.querySelector(selector);
            if (node._xeMarkup !== html) { node.innerHTML = html; node._xeMarkup = html; }
        };
        update('.xe-stamps', stamps);
        const nav = element.querySelector('.xe-site-nav');
        nav.hidden = pages.length < 2;
        update('.xe-site-nav', nav.hidden ? '' : pages.map(item => {
            const path = item.path || '';
            const label = path ? item.title || 'Untitled page' : 'Home';
            const current = path === (page.path || '') ? ' aria-current="page" disabled' : '';
            return '<button type="button" data-site-path="' + esc(path) + '"' + current + '>' + esc(label) + '</button>';
        }).join(''));
        update('[data-section=about]', page.about ? '<h2>About me</h2><p>' + esc(page.about) + '</p>' : '');
        update('[data-section=story]', page.body ? '<h2>' + esc(page.heading || 'My news') + '</h2><p>' + esc(page.body) + '</p>' : '');
        this.picture(element.querySelector('.xe-wallpaper'), page.wallpaperUrl, '');
        this.picture(element.querySelector('.xe-banner'), page.bannerUrl, 'Homepage banner');
        const album = element.querySelector('.xe-photos');
        const photos = (page.photos || []).filter(photo => this.imageUrl(photo.url));
        const existing = new Map(Array.from(album.children, figure => [figure.dataset.id, figure]));
        for (const [i, photo] of photos.entries()) {
            let figure = existing.get(photo.id);
            if (!figure) {
                figure = document.createElement('figure');
                figure.dataset.id = photo.id;
                figure.innerHTML = '<div class="xe-photo"></div><figcaption></figcaption>';
            }
            existing.delete(photo.id);
            if (album.children[i] !== figure) album.insertBefore(figure, album.children[i] || null);
            this.picture(figure.firstElementChild, photo.url, photo.caption || 'Album photo ' + (i + 1));
            figure.lastElementChild.textContent = photo.caption;
            figure.lastElementChild.hidden = !photo.caption;
        }
        for (const figure of existing.values()) figure.remove();
        album.parentElement.hidden = !photos.length;
        update('[data-section=links]', links.length ? '<h2>My neighborhood</h2><div class="xe-links">' + links.join(' · ') + '</div>' : '');
        update('[data-section=sign]', page.construction ? '<div class="xe-work"><span aria-hidden="true">🚧</span> Under construction</div>' : '');
        update('[data-section=book]', page.guestbook ? `<section class="xe-book"><h2>Guestbook</h2>
                        ${entries ? '<ul>' + entries + '</ul>' : '<p>Be the first to sign!</p>'}
                        ${preview ? '' : '<form><label>Leave a note <input name="note" maxlength="180" required autocomplete="off"></label><button>Sign guestbook</button></form><output role="status"></output>'}
                    </section>` : '');
        const copy = element.querySelector('.xe-copy');
        const nodes = new Map(Array.from(copy.children, node => [node.dataset.section, node]));
        const sections = page.sections || this.defaultSections();
        sections.forEach(({id, heading, body}, index) => {
            let node = nodes.get(id);
            if (!node) {
                node = document.createElement('section');
                node.dataset.section = id;
                node.innerHTML = '<h2></h2><p></p>';
            }
            if (!Object.hasOwn(this.sectionNames, id)) {
                node.firstElementChild.textContent = heading || 'Untitled section';
                node.lastElementChild.textContent = body || '';
            }
            if (copy.children[index] !== node) copy.insertBefore(node, copy.children[index] || null);
            nodes.delete(id);
        });
        for (const node of nodes.values()) node.remove();
        return element;
    }

    static async show(browser, url, site) {
        const record = await elxaDB.get(this.key(site.owner));
        if (!browser.isWindowValid() || browser.currentUrl !== url) return;
        const page = this.pageAt(record?.published, url);
        if (!page) {
            await browser.syncXeocities();
            if (browser.currentUrl === url) browser.show404Page(url);
            return;
        }
        browser.setPageContent('');
        const element = this.render(browser.getWindowElement().querySelector('#browserPage'), page, record.notes, {pages: this.pages(record.published)});
        if (elxaOS.loginService.currentUser?.username === site.owner) {
            const installed = Object.values(elxaOS.installedPrograms).find(p => p.gameData?.type === 'homepage-builder');
            if (installed) {
                const edit = document.createElement('button');
                edit.className = 'xe-edit';
                edit.textContent = 'Edit my page';
                edit.onclick = () => new HomePageBuilderProgram(elxaOS).launch(page.path || '');
                element.querySelector('footer').append(edit);
            }
        }
        element.onclick = event => {
            const siteButton = event.target.closest('[data-site-path]');
            if (siteButton) return browser.loadPage(this.address(record.published.slug, siteButton.dataset.sitePath));
            const link = event.target.closest('[data-neighbor]');
            if (link) browser.loadPage(link.dataset.neighbor);
        };
        const form = element.querySelector('form');
        if (form) form.onsubmit = async event => {
            event.preventDefault();
            const note = form.elements.note.value.trim();
            if (!note) return form.elements.note.focus();
            const user = elxaOS.loginService.currentUser;
            if (!user) return;
            const button = form.querySelector('button');
            button.disabled = true;
            try {
                await this.change(site.owner, 'sign', {address: url, author: user.displayName || user.username, note});
                if (element.isConnected && browser.currentUrl === url) {
                    await this.show(browser, url, site);
                    browser.getWindowElement()?.querySelector('.xe-book output')?.append('Thanks for signing!');
                }
            } catch (error) {
                element.querySelector('output').textContent = error.message;
            } finally { button.disabled = false; }
        };
    }
}
