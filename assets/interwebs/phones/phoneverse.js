(() => {
    const script = document.currentScript;
    const page = script.closest('.pv-page');
    const families = Array.from(page.querySelectorAll('[data-family]'));
    const shelves = Array.from(page.querySelectorAll('[data-shelf]'));
    const pieces = Array.from(page.querySelectorAll('.pv-piece'));
    const label = page.querySelector('[data-caption]');
    const heading = page.querySelector('[data-feature-title]');
    const description = page.querySelector('[data-text]');
    const remiLink = page.querySelector('[data-remi]');
    const results = page.querySelector('.pv-results');
    const form = page.querySelector('form');
    let pending;

    function select(piece) {
        const shelf = piece.closest('[data-shelf]');
        for (const item of shelves) item.hidden = item !== shelf;
        for (const button of families) button.setAttribute('aria-pressed', button.dataset.family === shelf.dataset.shelf);
        for (const item of pieces) item.setAttribute('aria-pressed', item === piece);
        const {release, model, year, feature, note} = piece.dataset;
        label.textContent = model + ' · ' + year + ' · ' + release;
        heading.textContent = feature;
        description.textContent = note;
        remiLink.hidden = release !== 'ElxaPhone OS 3.0';
    }
    for (const shelf of shelves) {
        const family = families.find(button => button.dataset.family === shelf.dataset.shelf);
        family.addEventListener('click', () => select(shelf.querySelector('.pv-piece')));
    }
    for (const piece of pieces) piece.addEventListener('click', () => select(piece));

    function normalize(value) {
        return value.toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim();
    }
    function line(text) {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        results.append(paragraph);
    }
    async function wikiRequest(params, signal) {
        const query = new URLSearchParams({...params, format: 'json', origin: '*'});
        const response = await fetch('https://en.wikipedia.org/w/api.php?' + query, {signal});
        if (!response.ok) throw new Error('Wikipedia request failed');
        const data = await response.json();
        if (data.error) throw new Error('Wikipedia query failed');
        return data;
    }
    async function findModel(term, signal) {
        const data = await wikiRequest({action: 'query', list: 'search', srsearch: term + ' smartphone', srlimit: '1'}, signal);
        const hit = data.query.search[0];
        if (!hit) { results.textContent = 'No matching handset found.'; return; }
        const article = await wikiRequest({action: 'parse', pageid: hit.pageid, prop: 'text'}, signal);
        if (signal.aborted) return;
        const template = document.createElement('template');
        template.innerHTML = article.parse.text['*'];
        const rows = template.content.querySelectorAll('.infobox tr');
        results.replaceChildren();
        line(hit.title + ' · Wikipedia model lookup');
        let found = 0;
        for (const row of rows) {
            const field = row.querySelector('th')?.textContent.trim() ?? '';
            if (!/^(operating system|os|first released|release date)$/i.test(field)) continue;
            const cell = row.querySelector('td');
            if (!cell) continue;
            for (const br of cell.querySelectorAll('br')) br.replaceWith(' · ');
            for (const item of cell.querySelectorAll('li + li, div + div')) item.prepend(' · ');
            const value = cell.textContent.replace(/\[\d+\]/g, '').trim();
            if (value) { line(field + ' · ' + value); found++; }
        }
        if (!found) line('This entry has no indexed OS or release date.');
    }
    function cancelLookup() {
        pending?.abort();
        pending = undefined;
    }
    if (script.snoogleTimers) window.browserPageCleanup.push(cancelLookup);
    form.elements.query.addEventListener('input', () => { cancelLookup(); results.replaceChildren(); });
    form.addEventListener('submit', async event => {
        event.preventDefault();
        cancelLookup();
        results.replaceChildren();
        const term = form.elements.query.value.trim();
        if (!term) return;
        const query = normalize(term);
        const exact = pieces.filter(piece => [piece.dataset.release, piece.dataset.model].some(value => normalize(value) === query));
        const words = query.split(' ').filter(Boolean);
        const matches = exact.length ? exact : pieces.filter(piece => {
            const {release, model, year, feature, note} = piece.dataset;
            const entry = normalize([release, model, year, feature, note].join(' '));
            return words.length && words.every(word => entry.includes(word));
        });
        if (matches.length) {
            select(matches[0]);
            line(matches.length === 1 ? 'One release in the collection.' : matches.length + ' releases in the collection.');
            for (const piece of matches) {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = piece.dataset.model + ' · ' + piece.dataset.release;
                button.addEventListener('click', () => { select(piece); piece.focus(); });
                results.append(button);
            }
            return;
        }
        const controller = new AbortController();
        pending = controller;
        results.textContent = 'Checking Wikipedia for this model…';
        try {
            await findModel(term, controller.signal);
        } catch {
            if (!controller.signal.aborted) results.textContent = 'Wikipedia is unavailable. You can still browse all nine releases here.';
        } finally {
            if (pending === controller) pending = undefined;
        }
    });
})();
