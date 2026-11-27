// Archive just the identity and ancestry of each duck. Portraits use the existing atlas.
class PondFlockBook {
    constructor(pond) {
        this.pond = pond;
        this.reset();
    }

    reset() {
        if (this.isOpen) this.close();
        this.entries = new Map();
        this.byColor = new Map();
        this.earlyNotes = {};
        this.color = null;
        this.isOpen = false;
    }

    remember(duck, first = false) {
        if (!duck?.id || !Object.hasOwn(this.pond.PLUMAGE_COLUMN, duck.color) || this.entries.has(duck.id)) return;
        const entry = { id: duck.id, name: duck.name, color: duck.color, generation: duck.generation || null,
            parents: duck.parents?.slice(0, 2) || [], traits: [...(duck.traits || [])], first };
        this.entries.set(entry.id, entry);
        if (!this.byColor.has(entry.color)) this.byColor.set(entry.color, []);
        this.byColor.get(entry.color).push(entry);
    }

    recordHatch(duck, egg) {
        // A parent might already have left while an egg from an older save was incubating.
        egg.family?.forEach((parent, i) => this.remember({ ...parent, id: egg.parents?.[i] }));
        this.remember(duck, !this.pond.hatchery.colors.has(duck.color) && !this.byColor.has(duck.color));
    }

    restore(state) {
        this.reset();
        const saved = state.flockBook;
        this.earlyNotes = { ...saved?.earlyNotes };
        for (const entry of saved?.entries || []) this.remember(entry, entry.first === true);
        for (const d of [...state.ducks, ...this.pond.hatchery.yard]) this.remember(d);
        if (!saved) {
            // Older hatchery notes contain names and colors, but no individual IDs or hatch order.
            for (const record of Object.values(state.hatchRecords || {})) {
                if (!record?.name || !Object.hasOwn(this.pond.PLUMAGE_COLUMN, record.color)) continue;
                const names = this.earlyNotes[record.color] ||= [];
                if (!names.includes(record.name)) names.push(record.name);
                this.pond.hatchery.colors.add(record.color);
            }
        }
    }

    savedState() {
        return { entries: [...this.entries.values()], earlyNotes: this.earlyNotes };
    }

    markup() {
        return `<div class="qp-flock-overlay" hidden>
            <section class="qp-flock-book" role="dialog" aria-modal="true" aria-label="Flock book">
                <header><div><h2>Flock book</h2><small class="qp-flock-count"></small></div>
                    <button data-flock-close aria-label="Close flock book">×</button></header>
                <div class="qp-flock-spread">
                    <nav aria-label="Plumage pages" class="qp-flock-index"></nav>
                    <article class="qp-flock-page" aria-label="Plumage record"></article>
                </div>
            </section></div>`;
    }

    bind(root) {
        this.overlay = root.querySelector('.qp-flock-overlay');
        this.opener = root.querySelector('.qp-flock-open');
        this.index = this.overlay.querySelector('nav');
        this.page = this.overlay.querySelector('article');
        this.opener.onclick = () => { if (this.pond.running) this.open(); };
        const careLink = root.querySelector('.qp-duck-book-link');
        careLink.onclick = () => {
            if (this.pond.selectedDuck) this.open(this.pond.selectedDuck, careLink);
        };
        this.overlay.querySelector('[data-flock-close]').onclick = () => this.close();
        this.index.onclick = e => {
            const button = e.target.closest('[data-color]');
            if (button) {
                this.trail = [];
                this.show(button.dataset.color);
            }
        };
        this.overlay.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); }
            if (e.key !== 'Tab') return;
            const controls = this.overlay.querySelectorAll('button:not(:disabled), select');
            if (e.shiftKey && e.target === controls[0]) { e.preventDefault(); controls[controls.length-1].focus(); }
            if (!e.shiftKey && e.target === controls[controls.length-1]) { e.preventDefault(); controls[0].focus(); }
        });
    }

    title(color) {
        const name = this.pond.hatchery.colorName(color);
        return name[0].toUpperCase() + name.slice(1);
    }

    known(color) {
        return this.byColor.has(color) || this.pond.hatchery.colors.has(color);
    }

    portrait(duck, size) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        canvas.setAttribute('aria-hidden','true');
        this.pond.hatchery.sprite(canvas.getContext('2d'), duck,
            duck.traits?.includes('sleepyhead') ? 'sleep' : 'idle', 0, size / 2, size, size);
        return canvas;
    }

    open(duck, trigger = this.opener) {
        const colors = Object.keys(this.pond.PLUMAGE_COLUMN);
        this.trail = [];
        this.trigger = trigger;
        this.isOpen = true;
        this.overlay.hidden = false;
        this.background = [...this.overlay.parentElement.children].filter(el => el !== this.overlay && !el.inert);
        this.background.forEach(el => { el.inert = true; });
        this.index.replaceChildren();
        this.overlay.querySelector('.qp-flock-count').textContent =
            colors.filter(c => this.known(c)).length + ' of ' + colors.length + ' plumages discovered';
        for (const [i,color] of colors.entries()) {
            const button = document.createElement('button');
            button.dataset.color = color;
            const known = this.known(color);
            button.setAttribute('aria-label', known ? this.title(color) : 'Undiscovered plumage, page ' + (i+1));
            button.title = button.getAttribute('aria-label');
            if (known) button.append(this.portrait({color}, 36));
            else button.textContent = '?';
            this.index.append(button);
        }
        this.show(duck?.color || this.color || colors.find(c => this.known(c)) || colors[0], duck?.id);
        this.index.querySelector('[aria-current="page"]').focus();
    }

    close() {
        this.isOpen = false;
        this.overlay.hidden = true;
        this.background.forEach(el => { el.inert = false; });
        this.trigger.focus();
    }

    line(tag, text, parent = this.page) {
        const el = document.createElement(tag);
        el.textContent = text;
        parent.append(el);
        return el;
    }

    show(color, id) {
        this.color = color;
        for (const button of this.index.children) {
            if (button.dataset.color === color) button.setAttribute('aria-current','page');
            else button.removeAttribute('aria-current');
        }
        this.page.replaceChildren();
        if (this.trail.length) {
            const previous = this.trail[this.trail.length - 1];
            const back = this.line('button', '‹ Back to ' + previous.name);
            back.className = 'qp-flock-back';
            back.onclick = () => {
                this.trail.pop();
                this.show(previous.color, previous.id);
                this.focusPage();
            };
        }
        const known = this.known(color);
        this.line('h3', known ? this.title(color) : 'Undiscovered plumage');
        if (!known) {
            this.line('p','The first duck you raise with this plumage will fill this page.');
            return;
        }
        const group = this.byColor.get(color) || [];
        const first = group.find(d => d.first);
        const duck = this.entries.get(id) || first || group[0];
        if (duck) {
            const panel = document.createElement('div');
            panel.className = 'qp-flock-portrait';
            panel.append(this.portrait(duck, 76));
            const info = document.createElement('div');
            this.line('strong', duck.name, info);
            const location = this.pond.ducks.some(d => d.id === duck.id && !d.releasing) ? 'At the pond' :
                this.pond.hatchery.yard.some(d => d.id === duck.id) ? 'In the hatchery yard' : 'Pond history';
            this.line('small', [duck.generation && 'Gen ' + duck.generation, location].filter(Boolean).join(' · '), info);
            if (duck.traits.length) this.line('small', duck.traits.map(t => this.pond.getTraitDisplayName(t)).join(' · '), info);
            panel.append(info);
            this.page.append(panel);
        } else this.page.append(this.portrait({color}, 60));
        if (first) this.line('p', first.name + ' was your first recorded ' + this.pond.hatchery.colorName(color) + ' duckling.');
        else this.line('p','Discovered before the flock book. The first hatch was not recorded.');
        if (this.earlyNotes[color]?.length) this.line('p','Earlier hatchery notes · ' + this.earlyNotes[color].join(', '));
        if (group.length > 1) {
            const select = document.createElement('select');
            select.setAttribute('aria-label','Browse ducks with this plumage');
            for (const d of group) select.add(new Option(d.name + (d.generation ? ' · Gen ' + d.generation : ''),d.id));
            select.value = duck.id;
            select.onchange = () => { this.show(color,select.value); this.page.querySelector('select').focus(); };
            this.page.append(select);
        }
        if (!duck) return;
        this.line('h4','Family tree');
        if (!duck.parents.length) {
            this.line('p',duck.generation === 1 ? 'First generation · no recorded parents.' : 'Parentage was not recorded.');
            return;
        }
        const tree = document.createElement('div');
        tree.className = 'qp-flock-tree';
        for (const parentId of duck.parents) {
            const branch = document.createElement('section');
            this.line('small','Parent',branch);
            const parent = this.relative(parentId, branch, duck);
            if (parent?.parents.length) {
                this.line('small','Grandparents',branch);
                for (const id of parent.parents) this.relative(id, branch, duck);
            }
            tree.append(branch);
        }
        this.page.append(tree);
    }

    focusPage() {
        const heading = this.page.querySelector('h3');
        heading.tabIndex = -1;
        heading.focus();
    }

    relative(id, branch, origin) {
        const duck = this.entries.get(id);
        if (!duck) {
            this.line('span','Unknown duck',branch);
            return;
        }
        const button = document.createElement('button');
        button.textContent = duck.name + ' · ' + this.pond.hatchery.colorName(duck.color);
        button.onclick = () => {
            this.trail.push(origin);
            this.show(duck.color, duck.id);
            this.focusPage();
        };
        branch.append(button);
        return duck;
    }
}
