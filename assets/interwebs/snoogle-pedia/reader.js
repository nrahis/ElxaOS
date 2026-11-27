(() => {
    const root = document.currentScript.closest('.spd');
    const home = root.querySelector('[data-home]');
    const reader = root.querySelector('.spd-reader');
    const content = reader.querySelector('.spd-content');
    const heading = reader.querySelector('h1');
    const toc = reader.querySelector('.spd-toc');
    const credit = reader.querySelector('[data-credit]');
    const locationLabel = root.querySelector('[data-location]');
    const status = root.querySelector('.spd-status');
    const back = root.querySelector('[data-back]');
    const form = root.querySelector('form');
    const entries = Array.from(root.querySelectorAll('template[data-title]'));
    const trail = [];
    let current = null;
    let pending;

    function normalize(value) {
        return value.toLowerCase().replace(/[^a-z0-9]/g, '');
    }
    const localEntries = new Map(entries.map(entry => [normalize(entry.dataset.title), entry]));
    localEntries.set('snakee', localEntries.get('mrsnakee'));
    localEntries.set('elxacorp', localEntries.get('elxacorporation'));

    function message(text = '') {
        status.textContent = text;
        status.hidden = !text;
    }

    function jump(id) {
        const target = content.querySelector('#' + CSS.escape(id));
        if (target) target.scrollIntoView({ block: 'start' });
    }

    function returnHome() {
        pending?.abort();
        current = null;
        trail.length = 0;
        reader.hidden = back.hidden = true;
        home.hidden = false;
        content.replaceChildren();
        form.elements.query.value = '';
        locationLabel.textContent = 'Snakesian collection';
        message();
        root.scrollIntoView({ block: 'start' });
    }

    function render(title, fragment, wiki, anchor, remember) {
        if (remember && current && (current.title !== title || current.wiki !== wiki)) {
            trail.push(current);
            if (trail.length > 25) trail.shift();
        }
        current = { title, wiki };
        back.hidden = !trail.length;
        heading.textContent = title;
        reader.querySelector('[data-source]').textContent = wiki ? 'English Wikipedia' : 'Snakesian collection';
        locationLabel.textContent = title;
        content.replaceChildren(fragment);

        const list = toc.querySelector('ol');
        list.replaceChildren();
        content.querySelectorAll('h2').forEach((section, index) => {
            const id = section.id || section.querySelector('[id]')?.id || 'spd-section-' + index;
            if (!section.querySelector('[id]') && !section.id) section.id = id;
            const link = document.createElement('a');
            link.href = '#' + encodeURIComponent(id);
            link.textContent = section.textContent;
            list.appendChild(document.createElement('li')).append(link);
        });
        toc.hidden = !list.children.length;
        toc.open = false;
        credit.hidden = !wiki;
        if (wiki) {
            const source = document.createElement('a');
            source.href = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_'));
            source.target = '_blank';
            source.rel = 'noopener noreferrer';
            source.textContent = title + ' on English Wikipedia';
            credit.replaceChildren('Source: ', source, ' · Wikipedia contributors');
        }
        home.hidden = true;
        reader.hidden = false;
        message();
        heading.focus({ preventScroll: true });
        root.scrollIntoView({ block: 'start' });
        if (anchor) jump(anchor);
    }

    const wikiBase = 'https://en.wikipedia.org';
    function safeUrl(raw, base) {
        try {
            const url = new URL(raw, base);
            return ['https:', 'http:'].includes(url.protocol) ? url : null;
        } catch { return null; }
    }
    function decode(value) {
        try { return decodeURIComponent(value); } catch { return value; }
    }
    function articleLink(link, raw, base) {
        const url = raw && safeUrl(raw, base);
        if (!url) return;
        if (url.origin === wikiBase && url.pathname === base.pathname && url.hash) {
            link.setAttribute('href', url.hash);
        } else if (url.origin === wikiBase && url.pathname.startsWith('/wiki/') && !url.search) {
            link.href = url.href;
            link.dataset.wiki = decode(url.pathname.slice(6)).replaceAll('_', ' ');
            link.dataset.anchor = decode(url.hash.slice(1));
        } else {
            link.href = url.href;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
    }

    // Process the inert template before any fetched markup enters the desktop.
    function wikipediaFragment(html, title) {
        const template = document.createElement('template');
        template.innerHTML = html;
        const fragment = template.content;
        fragment.querySelectorAll('script,style,link,iframe,object,embed,form,svg,video,audio,.mw-editsection,.navbox,.metadata,.ambox,.mw-empty-elt,.toc').forEach(el => el.remove());
        const allowed = new Set('a abbr b blockquote br caption cite code dd del div dl dt em figcaption figure h2 h3 h4 h5 h6 hr i img kbd li mark ol p pre q s samp section small span strong sub sup table tbody td th thead tr u ul var'.split(' '));
        const base = new URL('/wiki/' + encodeURIComponent(title.replaceAll(' ', '_')), wikiBase);
        for (const el of fragment.querySelectorAll('*')) {
            const tag = el.localName;
            if (!allowed.has(tag) || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
                el.replaceWith(...el.childNodes);
                continue;
            }
            const href = el.getAttribute('href');
            const src = el.getAttribute('src');
            for (const attr of Array.from(el.attributes)) {
                if (!['id','alt','width','height','colspan','rowspan','lang','dir','start'].includes(attr.name)) el.removeAttribute(attr.name);
            }
            if (tag === 'a') articleLink(el, href, base);
            if (tag === 'img') {
                const url = src && safeUrl(src, base);
                if (url?.hostname !== 'upload.wikimedia.org') { el.remove(); continue; }
                el.loading = 'lazy';
                el.decoding = 'async';
                el.src = url.href;
            }
        }
        return fragment;
    }

    async function request(params, signal) {
        const query = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params });
        const response = await fetch(wikiBase + '/w/api.php?' + query, { signal });
        if (!response.ok) throw new Error('Request failed');
        const data = await response.json();
        if (data.error) throw new Error(data.error.code);
        return data;
    }

    async function openArticle(term, { wiki = false, exact = false, anchor = '', remember = true } = {}) {
        pending?.abort();
        const entry = !wiki && localEntries.get(normalize(term));
        if (entry) {
            render(entry.dataset.title, entry.content.cloneNode(true), false, anchor, remember);
            return true;
        }
        pending = new AbortController();
        const { signal } = pending;
        message('Looking up “' + term + '” on Wikipedia…');
        try {
            let page = { page: term };
            if (!exact) {
                const data = await request({ action: 'query', list: 'search', srsearch: term, srlimit: '1', srprop: '' }, signal);
                if (!data.query.search.length) {
                    message('No article found for “' + term + '”. Try another spelling or a broader topic.');
                    return false;
                }
                page = { pageid: data.query.search[0].pageid };
            }
            const { parse } = await request({ action: 'parse', ...page, redirects: '1', prop: 'text', disableeditsection: '1' }, signal);
            if (signal.aborted || !root.isConnected) return false;
            render(parse.title, wikipediaFragment(parse.text, parse.title), true, anchor, remember);
            return true;
        } catch {
            if (!signal.aborted && root.isConnected) message('Couldn’t load “' + term + '” from Wikipedia. Try searching again or open the Snakesian collection.');
            return false;
        }
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        const term = form.elements.query.value.trim();
        if (term) openArticle(term);
    });
    back.addEventListener('click', async () => {
        const previous = trail.at(-1);
        if (previous && await openArticle(previous.title, { wiki: previous.wiki, exact: true, remember: false })) {
            trail.pop();
            back.hidden = !trail.length;
        }
    });
    root.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (!link) return;
        event.stopPropagation();
        if (link.target === '_blank') return;
        event.preventDefault();
        const href = link.getAttribute('href');
        if (link.dataset.wiki) openArticle(link.dataset.wiki, { wiki: true, exact: true, anchor: link.dataset.anchor });
        else if (href === '#main-page') returnHome();
        else if (href.startsWith('#article/')) openArticle(decode(href.slice(9)));
        else if (href.startsWith('#') && href.length > 1) jump(decode(href.slice(1)));
    });
    window.browserPageCleanup?.push(() => pending?.abort());
})();
