class HomePageBuilderProgram {
    constructor(os) { this.os = os; }

    async launch(path) {
        const id = 'homepage-builder';
        const wm = this.os.windowManager;
        if (wm.windows.has(id)) {
            wm.showWindow(id);
            wm.focusWindow(id);
            if (path !== undefined) wm.windows.get(id).element.dispatchEvent(new CustomEvent('homepage-edit', {detail: path}));
            return;
        }
        this.owner = this.os.loginService.currentUser?.username;
        if (!this.owner) return ElxaUI.showMessage('Sign in to create your homepage.', 'info');
        const options = items => Object.entries(items).map(([value, label]) =>
            '<option value="' + value + '">' + ElxaUI.escapeText(label) + '</option>').join('');
        const win = wm.createWindow(id, ElxaIcons.render(id, 'ui') + ' HomePage Builder', `
            <section class="hp-builder" data-view="edit">
                <header class="hp-toolbar"><strong><span aria-hidden="true">✦</span> Xeocities</strong>
                    <output class="hp-save-state" aria-live="polite">Opening…</output>
                    <button data-act="save">Save draft</button><button class="hp-publish" data-act="publish">Publish site</button>
                    <button data-act="visit">Visit in Snoogle ↗</button></header>
                <div class="hp-pagebar"><label>Editing page <select data-pages></select></label>
                    <button data-site-action="add">+ Add page</button>
                    <div class="hp-view-switch" aria-label="Workspace view" role="group">
                        <button data-view="edit" aria-pressed="true">Editor</button><button data-view="preview" aria-pressed="false">Preview</button>
                    </div></div>
                <div class="hp-workbench"><section class="hp-editor" aria-label="Page editor">
                    <nav aria-label="Editor sections"><button data-tab="content" aria-pressed="true">Content</button>
                        <button data-tab="design" aria-pressed="false">Design</button>
                        <button data-tab="site" aria-pressed="false">Site</button></nav>
                    <div class="hp-editor-scroll"><div class="hp-fields" data-panel="content">
                        <label>Page title<input name="title" maxlength="70"></label>
                        <div class="hp-section-picker"><label>Editing section<select data-sections></select></label>
                            <button data-section-action="add">+ Text section</button></div>
                        <label data-inspector="about">About me<textarea name="about" rows="5" maxlength="1600"></textarea></label>
                        <div class="hp-group" data-inspector="story">
                            <label>Section heading<input name="heading" maxlength="70"></label>
                            <label>Section text<textarea name="body" rows="5" maxlength="2400" placeholder="Add news, a high score, or something you made."></textarea></label></div>
                        <div class="hp-group" data-inspector="custom">
                            <label>Section heading<input data-section-field="heading" maxlength="70"></label>
                            <label>Section text<textarea data-section-field="body" rows="5" maxlength="2400"></textarea></label>
                            <button class="hp-danger" data-section-action="remove">Remove text section…</button></div>
                        <label data-inspector="sign" class="hp-check"><input name="construction" type="checkbox"> Show under construction sign</label>
                        <label data-inspector="book" class="hp-check"><input name="guestbook" type="checkbox"> Open guestbook</label>
                        <fieldset data-inspector="links"><legend>Neighborhood links</legend>
                            ${Object.entries(Xeocities.neighbors).map(([url, label]) => '<label class="hp-check"><input type="checkbox" data-link="' + url + '"> ' + ElxaUI.escapeText(label) + '</label>').join('')}
                        </fieldset>
                        <fieldset class="hp-album" data-inspector="album"><legend>Photo album</legend>
                            <div class="hp-photo-list"></div><button data-photo-action="add">+ Add photo</button>
                        </fieldset>
                        <details class="hp-arrange"><summary>Arrange sections</summary>
                            <ol class="hp-section-list"></ol>
                            <div class="hp-move-section"><button data-section-action="up">↑ Move up</button><button data-section-action="down">↓ Move down</button></div>
                        </details>
                    </div>
                    <div class="hp-fields" data-panel="design" hidden>
                        <label>Wallpaper theme<select name="theme">${options(Xeocities.themes)}</select></label>
                        <label>Page layout<select name="layout"><option value="stack">Single column</option><option value="columns">Two columns</option></select></label>
                        <fieldset><legend>Page images</legend>
                            <label>Banner image URL<input type="url" name="bannerUrl" placeholder="https://…" spellcheck="false"></label>
                            <label>Wallpaper image URL<input type="url" name="wallpaperUrl" placeholder="https://…" spellcheck="false"></label>
                        </fieldset>
                        <fieldset class="hp-type"><legend>Fonts &amp; colors</legend>
                            <label>Heading font<select name="headingFont"><option value="">Theme default</option>${options(Xeocities.fonts)}</select></label>
                            <label>Body font<select name="bodyFont"><option value="">Theme default</option>${options(Xeocities.fonts)}</select></label>
                            ${Object.entries(Xeocities.colorLabels).map(([key, label]) => '<label class="hp-color"><input type="color" data-color="' + key + '">' + label + '</label>').join('')}
                            <button data-section-action="resetColors">Use theme colors</button>
                        </fieldset>
                        <div class="hp-mascots"><label>Page mascot<select name="mascot">${options(Xeocities.mascots)}</select></label>
                            <label>Count<select name="count"><option>1</option><option>2</option><option>3</option></select></label></div>
                    </div>
                    <div class="hp-fields" data-panel="site" hidden>
                        <label>Site address<span class="hp-address"><input name="slug" maxlength="32" spellcheck="false" aria-label="Xeocities address"><span>-xeocities.ex</span></span></label>
                        <fieldset><legend>Manage pages</legend>
                            <button class="hp-danger" data-site-action="remove">Remove current page…</button>
                            <button class="hp-danger" data-act="delete">Delete entire site…</button></fieldset>
                    </div></div>
                </section>
                <section class="hp-preview" aria-label="Live preview"><header><span>Live preview</span><small></small></header>
                    <div class="hp-screen"></div><div class="hp-preview-hint">Click a section in the preview to edit it.</div></section></div><footer role="status">Opening your homepage…</footer>
            </section>`, {width: '960px', height: '670px', storeApp: true,
                beforeClose: () => this.leaving || (!this.busy && (!this.dirty() || window.confirm('Close without saving your homepage edits?')))});
        this.el = win.querySelector('.hp-builder');
        win.addEventListener('homepage-edit', event => {
            if (this.pages && !this.busy) this.switchPage(event.detail);
            else path = event.detail;
        });
        this.el.inert = true;
        const logout = () => { this.leaving = true; wm.closeWindow(id); };
        const closed = data => {
            if (data.id !== id) return;
            cancelAnimationFrame(this.frame);
            clearTimeout(this.imageTimer);
            this.os.eventBus.off('login.logout', logout);
            this.os.eventBus.off('window.closed', closed);
        };
        this.os.eventBus.on('login.logout', logout);
        this.os.eventBus.on('window.closed', closed);
        this.fields = [...this.el.querySelectorAll('[name]')];
        this.browser = this.os.programs.browser;
        try {
            const record = await elxaDB.get(Xeocities.key(this.owner)) || Xeocities.empty();
            this.load(record, path);
            this.el.querySelector('[data-pages]').onchange = event => this.switchPage(event.target.value);
            this.el.querySelector('[data-sections]').onchange = event => this.selectSection(event.target.value);
            this.el.oninput = e => this.edit(e.target);
            this.el.onkeydown = event => {
                if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && !event.altKey && !event.shiftKey) {
                    event.preventDefault();
                    if (!event.repeat) this.act('save');
                }
            };
            this.el.onclick = e => {
                const btn = e.target.closest('button');
                if (btn?.hasAttribute('data-site-path')) this.switchPage(btn.dataset.sitePath);
                if (btn?.dataset.view) this.showView(btn.dataset.view);
                const target = e.target.closest('.xe-mast, .xe-copy > [data-section]');
                if (target) this.editPreview(target);
                if (btn?.dataset.siteAction) this.managePage(btn.dataset.siteAction);
                if (btn?.dataset.tab) this.showTab(btn.dataset.tab);
                if (btn?.dataset.photoAction) this.albumAction(btn);
                if (btn?.dataset.sectionId) {
                    this.selectSection(btn.dataset.sectionId);
                    this.el.querySelector('.hp-section-list [aria-pressed=true]').focus({preventScroll: true});
                }
                if (btn?.dataset.sectionAction) this.sectionAction(btn.dataset.sectionAction);
                if (btn?.dataset.act) this.act(btn.dataset.act);
            };
            this.bindSectionDrag();
        } catch { this.status('Could not open your saved homepage. Close the builder and try again.'); }
        this.el.inert = false;
    }

    load(record, path = this.page?.path) {
        this.revision = record.revision;
        this.published = record.published;
        this.notes = record.notes;
        const {subpages = [], ...home} = structuredClone(record.draft || record.published || {});
        this.pages = [home, ...subpages].map(page => ({...Xeocities.starter(this.owner), path: '', ...page}));
        this.savedPages = new Map(this.pages.map(page => [page.path, JSON.stringify(page)]));
        this.savedOrder = this.pages.map(page => page.path);
        this.changedPaths = new Set();
        this.savedAt = record.savedAt;
        this.switchPage(path || '');
        this.status(this.published ? 'Published at ' + Xeocities.address(this.published.slug) : record.draft ? 'Site draft saved on this computer.' : 'Make your homepage, then publish it to the local ExWeb.');
    }

    switchPage(path) {
        const page = this.pages.find(page => page.path === path) || this.pages[0];
        const differentPage = page.path !== this.page?.path;
        this.page = page;
        const picker = this.el.querySelector('[data-pages]');
        picker.replaceChildren(...this.pages.map(page => new Option(page.path ? page.title || 'Untitled page' : 'Home', page.path)));
        picker.value = this.page.path;
        this.el.querySelector('[data-site-action=remove]').disabled = !this.page.path;
        for (const field of this.fields) {
            if (field.type === 'checkbox') field.checked = this.page[field.name];
            else if (field.name === 'slug') field.value = this.pages[0].slug;
            else field.value = this.page[field.name];
            field.removeAttribute('aria-invalid');
        }
        for (const box of this.el.querySelectorAll('[data-link]')) box.checked = this.page.links.includes(box.dataset.link);
        this.albumFields();
        this.selectSection(!differentPage && this.page.sections.some(s => s.id === this.selectedSection) ? this.selectedSection : this.page.sections[0].id);
        if (differentPage) {
            this.el.querySelector('.hp-screen').scrollTop = 0;
            this.el.querySelector('.hp-editor-scroll').scrollTop = 0;
        }
        this.render();
        this.feedback(this.dirty() ? 'dirty' : this.revision ? 'saved' : 'new');
    }

    async managePage(action) {
        if (this.busy) return;
        this.busy = true;
        try {
            if (action === 'add') {
                const answer = await ElxaUI.showInputDialog({title: 'Add a page', label: 'Page name', placeholder: 'Games', confirmText: 'Add page'});
                if (!answer || !this.el.isConnected) return;
                const title = answer.slice(0, 70);
                const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 38).replace(/^-|-$/g, '') || 'page';
                const paths = new Set(this.pages.map(page => page.path));
                let path = base;
                for (let i = 2; paths.has(path); i++) path = base + '-' + i;
                const page = Xeocities.starter(this.owner);
                const home = this.pages[0];
                Object.assign(page, {path, title, about: '', heading: '', construction: false, guestbook: false,
                    theme: home.theme, colors: {...home.colors}, headingFont: home.headingFont, bodyFont: home.bodyFont, layout: home.layout});
                this.pages.push(page);
                this.switchPage(path);
                this.showTab('content');
                this.el.querySelector('[name=title]').focus();
            } else {
                if (!this.page.path) return;
                const ok = await ElxaUI.showConfirmDialog({title: 'Remove this page?', message: 'Remove this page from the draft? Publishing the site will also remove its live address and navigation button.',
                    confirmText: 'Remove page', cancelText: 'Keep page'});
                if (!ok || !this.el.isConnected) return;
                this.changedPaths.delete(this.page.path);
                this.pages.splice(this.pages.indexOf(this.page), 1);
                this.switchPage('');
            }
            this.changed();
        } finally { this.busy = false; }
    }

    dirty() {
        return this.pages && (this.changedPaths.size > 0 || this.pages.length !== this.savedOrder.length ||
            this.pages.some((page, i) => page.path !== this.savedOrder[i]));
    }
    status(text) { this.el.querySelector('footer[role=status]').textContent = text; }

    feedback(state, message) {
        const bar = this.el.querySelector('.hp-toolbar');
        const save = bar.querySelector('[data-act=save]');
        const publish = bar.querySelector('[data-act=publish]');
        bar.dataset.state = state;
        save.textContent = ({saving: 'Saving…', saved: '✓ Saved', published: '✓ Saved'})[state] || 'Save draft';
        publish.textContent = ({publishing: 'Publishing…', published: '✓ Published'})[state] || 'Publish site';
        const time = this.savedAt && new Date(this.savedAt).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
        const text = message || ({new: 'New draft', dirty: 'Unsaved changes', saving: 'Saving draft…', publishing: 'Publishing page…',
            saved: time ? 'Saved at ' + time : 'Draft saved', published: 'Published at ' + time})[state];
        const output = bar.querySelector('output');
        if (output.textContent !== text) output.textContent = text;
    }

    albumFields() {
        const esc = ElxaUI.escapeText;
        this.el.querySelector('.hp-photo-list').innerHTML = this.page.photos.map((photo, i, photos) => `
            <fieldset class="hp-photo-row" data-index="${i}"><legend>Photo ${i + 1}</legend>
                <label>Image URL<input type="url" data-photo-field="url" value="${esc(photo.url)}" spellcheck="false" placeholder="https://…"></label>
                <label>Caption<input data-photo-field="caption" value="${esc(photo.caption)}" maxlength="180"></label>
                <div class="hp-photo-actions"><button data-photo-action="up" aria-label="Move photo ${i + 1} up" ${i ? '' : 'disabled'}>↑</button>
                    <button data-photo-action="down" aria-label="Move photo ${i + 1} down" ${i + 1 < photos.length ? '' : 'disabled'}>↓</button>
                    <button data-photo-action="remove">Remove</button></div>
            </fieldset>`).join('');
    }

    albumAction(button) {
        const photos = this.page.photos;
        let index = Number(button.closest('[data-index]')?.dataset.index);
        switch (button.dataset.photoAction) {
            case 'add':
                index = photos.length;
                photos.push({id: globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random(), url: '', caption: ''});
                break;
            case 'remove': photos.splice(index, 1); break;
            case 'up': case 'down': {
                const dest = index + (button.dataset.photoAction === 'up' ? -1 : 1);
                photos.splice(dest, 0, photos.splice(index, 1)[0]);
                index = dest;
                break;
            }
        }
        this.albumFields();
        const next = this.el.querySelector(`[data-index="${Math.min(index, photos.length - 1)}"] [data-photo-field=url]`);
        (next || this.el.querySelector('[data-photo-action=add]')).focus();
        this.changed();
    }

    showTab(tab) {
        this.showView('edit');
        for (const btn of this.el.querySelectorAll('[data-tab]')) btn.setAttribute('aria-pressed', btn.dataset.tab === tab);
        for (const panel of this.el.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== tab;
        this.el.querySelector('.hp-editor-scroll').scrollTop = 0;
    }

    showView(view) {
        this.el.dataset.view = view;
        for (const btn of this.el.querySelectorAll('button[data-view]')) btn.setAttribute('aria-pressed', btn.dataset.view === view);
    }

    editPreview(target) {
        this.showTab('content');
        const id = target.dataset.section;
        if (!id) {
            this.el.querySelector('[name=title]').focus();
            return;
        }
        this.selectSection(id);
        this.el.querySelector('[data-inspector]:not([hidden]) :is(input, textarea, button):not(:disabled)').focus();
    }

    sectionTitle(section) {
        if (section.id === 'story') return this.page.heading || Xeocities.sectionNames.story;
        return Xeocities.sectionNames[section.id] || section.heading || 'Untitled section';
    }

    selectSection(id) {
        const index = this.page.sections.findIndex(section => section.id === id);
        const section = this.page.sections[index];
        this.selectedSection = id;
        const picker = this.el.querySelector('[data-sections]');
        picker.replaceChildren(...this.page.sections.map(item => new Option(this.sectionTitle(item), item.id)));
        picker.value = id;
        const list = this.el.querySelector('.hp-section-list');
        list.replaceChildren(...this.page.sections.map(item => {
            const row = document.createElement('li');
            const button = document.createElement('button');
            button.dataset.sectionId = item.id;
            button.textContent = this.sectionTitle(item);
            button.setAttribute('aria-pressed', item.id === id);
            const grip = document.createElement('span');
            grip.className = 'hp-grip';
            grip.title = 'Drag to move this section';
            grip.setAttribute('aria-hidden', 'true');
            grip.textContent = '⠿';
            row.append(grip, button);
            return row;
        }));
        const inspector = Object.hasOwn(Xeocities.sectionNames, id) ? id : 'custom';
        for (const group of this.el.querySelectorAll('[data-inspector]')) group.hidden = group.dataset.inspector !== inspector;
        this.el.querySelector('[data-section-action=up]').disabled = index === 0;
        this.el.querySelector('[data-section-action=down]').disabled = index === this.page.sections.length - 1;
        for (const field of this.el.querySelectorAll('[data-section-field]')) field.value = section[field.dataset.sectionField] || '';
    }

    bindSectionDrag() {
        const list = this.el.querySelector('.hp-section-list');
        let drag, marked;
        const clear = () => {
            if (marked) delete marked.dataset.drop;
            marked = null;
        };
        list.onpointerdown = event => {
            if (event.button !== 0 || drag || !event.target.closest('.hp-grip')) return;
            event.preventDefault();
            drag = {pointer: event.pointerId, id: event.target.closest('li').querySelector('button').dataset.sectionId};
            list.setPointerCapture(event.pointerId);
        };
        function markTarget(event) {
            clear();
            const row = document.elementFromPoint(event.clientX, event.clientY)?.closest('li');
            if (row?.parentElement !== list) return;
            marked = row;
            const rect = row.getBoundingClientRect();
            row.dataset.drop = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
        }
        list.onpointermove = event => {
            if (drag?.pointer === event.pointerId) markTarget(event);
        };
        list.onpointerup = event => {
            if (drag?.pointer !== event.pointerId) return;
            markTarget(event);
            if (!marked) return;
            const sections = this.page.sections;
            const from = sections.findIndex(s => s.id === drag.id);
            const target = sections.findIndex(s => s.id === marked.querySelector('button').dataset.sectionId);
            const slot = target + Number(marked.dataset.drop === 'after');
            const to = slot > from ? slot - 1 : slot;
            clear();
            if (from >= 0 && from !== to) {
                sections.splice(to, 0, sections.splice(from, 1)[0]);
                this.selectSection(drag.id);
                this.changed();
            }
        };
        list.onlostpointercapture = () => { clear(); drag = null; };
    }

    sectionAction(action) {
        const sections = this.page.sections;
        const index = sections.findIndex(s => s.id === this.selectedSection);
        let next = index;
        if (action === 'resetColors') {
            this.page.colors = {};
            this.changed();
            return;
        }
        if (action === 'add') {
            next = index + 1;
            sections.splice(next, 0, {id: 'custom-' + (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random()), heading: 'New section', body: ''});
        } else if (action === 'remove') {
            const current = sections[index];
            if (Object.hasOwn(Xeocities.sectionNames, current.id)) return;
            if ((current.body || current.heading !== 'New section') && !window.confirm('Remove this section and its text?')) return;
            sections.splice(index, 1);
            next = Math.min(index, sections.length - 1);
        } else if (action === 'up' || action === 'down') {
            next = index + (action === 'up' ? -1 : 1);
            if (next < 0 || next >= sections.length) return;
            sections.splice(next, 0, sections.splice(index, 1)[0]);
        }
        this.selectSection(sections[next].id);
        this.changed();
        if (action === 'add') {
            const title = this.el.querySelector('[data-section-field=heading]');
            title.focus();
            title.select();
        } else if (action === 'remove') this.el.querySelector('[data-sections]').focus();
        else this.el.querySelector('.hp-section-list [aria-pressed=true]').focus();
    }

    edit(field) {
        if (field.dataset.sectionField) {
            const section = this.page.sections.find(s => s.id === this.selectedSection);
            section[field.dataset.sectionField] = field.value;
        } else if (field.dataset.color) this.page.colors[field.dataset.color] = field.value;
        else if (field.dataset.photoField) this.page.photos[field.closest('[data-index]').dataset.index][field.dataset.photoField] = field.value;
        else if (field.dataset.link) this.page.links = [...this.el.querySelectorAll('[data-link]:checked')].map(box => box.dataset.link);
        else if (field.name === 'slug') this.pages[0].slug = field.value;
        else if (field.name === 'count') this.page.count = Number(field.value);
        else if (field.name) this.page[field.name] = field.type === 'checkbox' ? field.checked : field.value;
        else return;
        if (field.name === 'heading' || field.dataset.sectionField === 'heading') {
            const section = this.page.sections.find(item => item.id === this.selectedSection);
            const label = this.sectionTitle(section);
            this.el.querySelector('.hp-section-list [aria-pressed=true]').textContent = label;
            this.el.querySelector('[data-sections]').selectedOptions[0].textContent = label;
        }
        if (field.name === 'title' && this.page.path) this.el.querySelector('[data-pages]').selectedOptions[0].textContent = field.value || 'Untitled page';
        field.removeAttribute('aria-invalid');
        this.changed(field.type === 'url', field.name === 'slug' ? this.pages[0] : this.page);
    }

    changed(editingUrl = false, page = this.page) {
        if (JSON.stringify(page) === this.savedPages.get(page.path)) this.changedPaths.delete(page.path);
        else this.changedPaths.add(page.path);
        const dirty = this.dirty();
        this.feedback(dirty ? 'dirty' : this.revision ? 'saved' : 'new');
        this.status(dirty ? 'Draft has unsaved changes.' : 'No unsaved changes.');
        clearTimeout(this.imageTimer);
        cancelAnimationFrame(this.frame);
        if (editingUrl) this.imageTimer = setTimeout(() => this.render(), 450);
        else this.frame = requestAnimationFrame(() => this.render());
    }

    render() {
        const preview = Xeocities.render(this.el.querySelector('.hp-screen'), this.page, this.notes, {preview: true, pages: this.pages});
        const palette = this.page.theme + JSON.stringify(this.page.colors);
        if (palette !== this.palette) {
            const styles = getComputedStyle(preview);
            for (const picker of this.el.querySelectorAll('[data-color]')) picker.value = styles.getPropertyValue('--xe-' + picker.dataset.color).trim();
            this.palette = palette;
        }
        this.el.querySelector('.hp-preview small').textContent = Xeocities.address(this.pages[0].slug.trim() || 'your-name', this.page.path);
        this.el.querySelector('[name=count]').disabled = this.page.mascot === 'none';
        this.el.querySelector('[data-act=visit]').disabled = !Xeocities.pages(this.published).some(p => (p.path || '') === this.page.path);
        this.el.querySelector('[data-act=delete]').disabled = !this.revision && !this.dirty();
    }

    async act(action) {
        if (this.busy) return;
        const home = this.pages[0];
        if (action === 'visit') return this.browser.launch(Xeocities.address(this.published.slug, this.page.path));
        if (action === 'publish') {
            const slug = home.slug.trim().toLowerCase();
            const missingTitle = this.pages.find(page => !page.title.trim());
            if (missingTitle || !/^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(slug)) {
                this.switchPage(missingTitle?.path || '');
                this.showTab(missingTitle ? 'content' : 'site');
                const field = this.el.querySelector(missingTitle ? '[name=title]' : '[name=slug]');
                field.setAttribute('aria-invalid', 'true');
                field.focus();
                this.status(missingTitle ? 'Give this page a title before publishing.' : 'Use 1–32 letters, numbers, or middle hyphens for your site address.');
                this.feedback('error', missingTitle ? 'Page title needed' : 'Check your site address');
                return;
            }
            const badImages = this.pages.find(page => [page.bannerUrl, page.wallpaperUrl].some(url => url.trim() && !Xeocities.imageUrl(url)) ||
                page.photos.some(photo => !Xeocities.imageUrl(photo.url)));
            if (badImages) {
                this.switchPage(badImages.path);
                const imageField = ['bannerUrl', 'wallpaperUrl'].find(key => badImages[key].trim() && !Xeocities.imageUrl(badImages[key]));
                this.showTab(imageField ? 'design' : 'content');
                if (!imageField) this.selectSection('album');
                const invalid = imageField ? this.el.querySelector('[name="' + imageField + '"]') :
                    [...this.el.querySelectorAll('[data-photo-field=url]')].find(input => !Xeocities.imageUrl(input.value));
                invalid.setAttribute('aria-invalid', 'true');
                invalid.focus();
                this.feedback('error', 'Check the image URL');
                this.status('Enter a full http or https image URL, or remove the unused photo.');
                return;
            }
        }
        this.busy = true;
        const workbench = this.el.querySelector('.hp-workbench');
        const pagebar = this.el.querySelector('.hp-pagebar');
        const button = this.el.querySelector('[data-act="' + action + '"]');
        workbench.inert = true;
        pagebar.inert = true;
        button.setAttribute('aria-busy', 'true');
        try {
            if (action === 'save' || action === 'publish') this.feedback(action === 'save' ? 'saving' : 'publishing');
            if (action === 'delete') {
                const confirmed = await ElxaUI.showConfirmDialog({title: 'Delete your entire site?',
                    message: 'Remove the homepage, every other page, all drafts, and the guestbook from this ElxaOS computer?',
                    confirmText: 'Delete site', cancelText: 'Keep site', confirmClass: 'elxa-dialog-btn-danger'});
                if (!confirmed || !this.el.isConnected) return;
            }
            if (action === 'publish') await this.browser.registryReady;
            const oldUrl = this.published && Xeocities.address(this.published.slug);
            const site = {...home, subpages: this.pages.slice(1)};
            if (action === 'publish') site.slug = site.slug.trim().toLowerCase();
            const result = await Xeocities.change(this.owner, action, {page: site,
                revision: this.revision, registry: this.browser.websiteRegistry});
            if (action !== 'save') {
                this.browser.setXeocitiesDirectory(result.directory);
                if (this.browser.isWindowValid() && (this.browser.currentUrl.split('/')[0] === oldUrl || this.browser.currentUrl === 'directory' || this.browser.currentUrl.startsWith('search:')))
                    this.browser.refresh();
            }
            if (!this.el.isConnected) return;
            this.load(action === 'delete' ? Xeocities.empty() : result.record);
            if (action === 'publish') this.feedback('published');
            if (action !== 'delete' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
                this.el.querySelector('[data-act="' + action + '"]').animate(
                    [{boxShadow: '0 0 0 3px #b5f2cd'}, {boxShadow: '0 0 0 0 transparent'}], {duration: 650});
            }
            if (action === 'delete') this.status('Site deleted. You can start a new one here.');
            if (action === 'save') this.status(this.published ? 'Draft saved. Publish when you want visitors to see these edits.' : 'Draft saved on this computer.');
        } catch (error) {
            this.feedback('error', action === 'delete' ? 'Delete failed' : action === 'publish' ? 'Publish failed' : 'Save failed');
            this.status(error.message || 'Could not save. Your edits are still here.');
        }
        finally { workbench.inert = false; pagebar.inert = false; button.removeAttribute('aria-busy'); this.busy = false; }
    }
}
