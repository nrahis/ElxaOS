// Built-in personal homepages keep their guestbooks on this computer.
(() => {
    const book = document.currentScript.closest('[data-xe-book]');
    if (!book) return;
    const key = 'xeocities:guestbook:' + book.dataset.xeBook;
    const form = book.querySelector('form');
    const entries = book.querySelector('[data-notes]');
    const status = book.querySelector('output');
    function readNotes() {
        const saved = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(saved) ? saved : [];
    }
    function render(notes) {
        entries.replaceChildren();
        for (const entry of notes.slice(-30).reverse()) {
            if (!entry || typeof entry.note !== 'string' || typeof entry.name !== 'string') continue;
            const line = document.createElement('p');
            const author = document.createElement('strong');
            author.textContent = entry.name;
            line.append(author, ' — ', entry.note);
            entries.append(line);
        }
    }
    let notes = [];
    try { notes = readNotes(); } catch { /* A standalone preview can lack browser storage. */ }
    render(notes);
    form.addEventListener('submit', event => {
        event.preventDefault();
        const name = form.elements.nickname.value.trim();
        const note = form.elements.note.value.trim();
        if (!name || !note) {
            status.textContent = 'Enter a name and a note to sign.';
            return;
        }
        const entry = {name, note};
        try {
            const updated = [...readNotes(), entry].slice(-30);
            localStorage.setItem(key, JSON.stringify(updated));
            notes = updated;
            status.textContent = 'Signed! Your note is saved on this computer.';
        } catch {
            notes = [...notes, entry].slice(-30);
            status.textContent = 'Signed for this visit. Persistent storage is unavailable.';
        }
        render(notes);
        form.elements.note.value = '';
    });
})();
