// The camera only composites the scenery and sprite layers when the shutter fires.
class PondPhotography {
    constructor(pond) {
        this.pond = pond;
        this.capacity = 24;
        this.assignments = [
            { title: 'Meet the flock', brief: 'Frame a portrait of any duck.', fee: 20,
                matches: ducks => ducks.length > 0 },
            { title: 'Water sports', brief: 'Catch a duck beside the floating beach ball.', fee: 45,
                matches: (ducks, ball) => ball && ducks.some(d => Math.hypot(d.x - ball.x, d.y - ball.y) <= 100) },
            { title: 'Lunch break', brief: 'Catch a duck mid-bite.', fee: 35,
                matches: ducks => ducks.some(d => d.eating) },
            { title: 'Afternoon float', brief: 'Photograph two ducks together in the water.', fee: 45,
                matches: ducks => ducks.filter(d => d.zone === 'water').length >= 2 },
            { title: 'Dozing duo', brief: 'Find two ducks napping side by side.', fee: 75,
                matches: ducks => ducks.some((d, i) => d.sleeping && ducks.slice(i + 1).some(other =>
                    other.sleeping && Math.hypot(d.x - other.x, d.y - other.y) <= 165)) }
        ];
        this.reset();
    }

    reset() {
        this.photos = [];
        this.assignment = 0;
        this.index = 0;
        this.draft = null;
        this.isOpen = false;
        if (this.tip) this.showFinder(this.pond.activeTool === 'camera');
    }

    savedState() {
        return { photos: this.photos.slice(), assignment: this.assignment };
    }

    restore(saved) {
        if (!saved) return;
        this.photos = Array.isArray(saved.photos) ? saved.photos.slice(0, this.capacity) : [];
        if (this.assignments[saved.assignment]) this.assignment = saved.assignment;
    }

    markup() {
        return `<div class="qp-photo-overlay" hidden>
            <section class="qp-photo-book" role="dialog" aria-modal="true" aria-label="Pond photography">
                <header><h2>Photo album</h2><button data-photo="close" aria-label="Close and return to pond">×</button></header>
                <div class="qp-photo-page">
                    <div class="qp-photo-print">
                        <img alt="Pond photograph" hidden>
                        <p class="qp-photo-empty">Your first pond photo goes here.</p>
                        <input maxlength="90" aria-label="Photo caption" placeholder="Write a caption…" hidden>
                        <small class="qp-photo-credit"></small>
                    </div>
                    <aside class="qp-gazette"><h3>Snakesia Gazette</h3>
                        <small>PHOTO ASSIGNMENT</small><h4></h4><p></p><b></b>
                        <button data-photo="skip">Change assignment</button>
                    </aside>
                </div>
                <p class="qp-photo-status" role="status"></p>
                <footer>
                    <button data-photo="prev" aria-label="Previous photo">‹</button><span class="qp-photo-count"></span>
                    <button data-photo="next" aria-label="Next photo">›</button>
                    <button data-photo="remove">Remove photo</button>
                    <button data-photo="discard">Retake</button>
                    <button data-photo="keep">Keep photo</button>
                    <button data-photo="shoot">Take photo</button>
                </footer>
            </section>
        </div>`;
    }

    bind(root) {
        this.root = root;
        this.finder = root.querySelector('.qp-viewfinder');
        this.tip = root.querySelector('.qp-camera-tip');
        this.overlay = root.querySelector('.qp-photo-overlay');
        this.caption = this.overlay.querySelector('input');
        this.status = this.overlay.querySelector('[role="status"]');
        const canvas = root.querySelector('canvas');
        root.querySelector('.qp-album-open').onclick = () => {
            if (this.pond.running) this.open(false);
        };
        canvas.addEventListener('pointermove', e => {
            if (this.pond.activeTool !== 'camera' || this.isOpen) return;
            const rect = canvas.getBoundingClientRect();
            this.aim((e.clientX - rect.left) / this.pond.scaleX, (e.clientY - rect.top) / this.pond.scaleY);
        });
        this.caption.addEventListener('input', () => {
            const photo = this.draft || this.photos[this.index];
            if (photo) photo.caption = this.caption.value;
        });
        this.caption.addEventListener('change', () => {
            if (!this.draft) this.pond.saveState();
        });
        this.overlay.addEventListener('click', e => {
            const action = e.target.closest('[data-photo]')?.dataset.photo;
            if (action) this.handleAction(action);
        });
        this.overlay.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.stopPropagation(); this.close(); }
            if (e.key !== 'Tab') return;
            const controls = [...this.overlay.querySelectorAll('button,input')].filter(el => !el.hidden && !el.disabled);
            const first = controls[0], last = controls[controls.length - 1];
            if (e.shiftKey && e.target === first) { e.preventDefault(); last.focus(); }
            if (!e.shiftKey && e.target === last) { e.preventDefault(); first.focus(); }
        });
    }

    showFinder(visible) {
        this.finder.hidden = this.tip.hidden = !visible;
        if (!visible) return;
        const job = this.assignments[this.assignment];
        this.tip.querySelector('span').textContent = job.brief + ' · §' + job.fee;
        this.aim();
    }

    aim(x = this.pond.NATIVE_W / 2, y = this.pond.NATIVE_H / 2) {
        const { canvas, NATIVE_W, NATIVE_H, scaleX, scaleY } = this.pond;
        if (!canvas || !scaleX) return;
        const w = NATIVE_W * 0.36, h = NATIVE_H * 0.48;
        const left = Math.max(0, Math.min(NATIVE_W - w, x - w / 2));
        const top = Math.max(0, Math.min(NATIVE_H - h, y - h / 2));
        Object.assign(this.finder.style, {
            left: (canvas.offsetLeft + left * scaleX) + 'px', top: (canvas.offsetTop + top * scaleY) + 'px',
            width: w * scaleX + 'px', height: h * scaleY + 'px'
        });
        return { left, top, w, h };
    }

    capture(x, y) {
        const p = this.pond;
        if (!p.running || this.isOpen) return;
        if (this.photos.length >= this.capacity) {
            this.open(false);
            this.status.textContent = 'Album full. Remove a photo to make room.';
            return;
        }
        const { left, top, w, h } = this.aim(x, y);
        const inside = (x, y) => x >= left && x <= left + w && y >= top && y <= top + h;
        const ducks = p.ducks.filter(d => inside(d.x, d.y - 35));
        const ball = p.beachBall;
        const framedBall = ball && ball.age >= 0.5 && inside(ball.x, ball.y - 18) ? ball : null;
        const print = document.createElement('canvas');
        print.width = 400;
        print.height = 300;
        const ctx = print.getContext('2d');
        const bg = p.assets.backdrop;
        const sx = bg.naturalWidth / p.NATIVE_W, sy = bg.naturalHeight / p.NATIVE_H;
        ctx.drawImage(bg, left * sx, top * sy, w * sx, h * sy, 0, 0, 400, 300);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(p.canvas, left * p.scaleX, top * p.scaleY, w * p.scaleX, h * p.scaleY, 0, 0, 400, 300);
        const job = this.assignments[this.assignment];
        this.draft = { image: print.toDataURL('image/webp', 0.83), caption: '',
            subjects: ducks.map(d => d.name).join(', '), published: job.matches(ducks, framedBall) ? job.title : '' };
        p.playClick();
        this.open(true);
    }

    open(preview) {
        if (!preview) this.draft = null;
        this.isOpen = true;
        this.overlay.hidden = false;
        this.renderPage();
        this.overlay.querySelector(preview ? 'input' : '[data-photo="close"]').focus();
    }

    close() {
        this.draft = null;
        this.isOpen = false;
        this.overlay.hidden = true;
        this.root.querySelector(this.pond.activeTool === 'camera' ? '[data-tool="camera"]' : '.qp-album-open').focus();
    }

    handleAction(action) {
        if (action === 'close' || action === 'discard') return this.close();
        if (action === 'shoot') {
            if (this.pond.activeTool !== 'camera') this.pond.setActiveTool('camera');
            this.close();
            return;
        }
        if (action === 'prev') this.index = Math.max(0, this.index - 1);
        if (action === 'next') this.index = Math.min(this.photos.length - 1, this.index + 1);
        let message = '';
        if (action === 'keep' && this.draft) {
            this.photos.unshift(this.draft);
            this.index = 0;
            if (this.draft.published) {
                const job = this.assignments[this.assignment];
                this.pond.earnCoins(job.fee);
                this.pond.stats.totalEarnings += job.fee;
                this.pond.updateStatsPanel();
                this.advanceAssignment();
                message = 'Published in the Gazette! You earned §' + job.fee + '.';
            } else message = 'Added to your album.';
            this.draft = null;
        }
        if (action === 'skip' && !this.draft) this.advanceAssignment();
        if (action === 'remove' && this.photos.length) {
            if (!this.confirmRemove) {
                this.confirmRemove = true;
                this.button('remove').textContent = 'Confirm removal';
                this.status.textContent = 'Remove this photo from the album?';
                return;
            }
            this.photos.splice(this.index, 1);
            this.index = Math.max(0, Math.min(this.index, this.photos.length - 1));
        }
        if (['keep', 'remove', 'skip'].includes(action)) this.pond.saveState();
        this.renderPage();
        if (message) this.status.textContent = message;
        if (action === 'keep') this.button('shoot').focus();
    }

    advanceAssignment() {
        this.assignment = (this.assignment + 1) % this.assignments.length;
        this.showFinder(this.pond.activeTool === 'camera');
    }

    button(action) { return this.overlay.querySelector('[data-photo="' + action + '"]'); }

    renderPage() {
        this.confirmRemove = false;
        const preview = !!this.draft;
        const photo = this.draft || this.photos[this.index];
        const job = this.assignments[this.assignment];
        this.overlay.querySelector('h2').textContent = preview ? 'Fresh from the pond' : 'Photo album';
        this.overlay.querySelector('h4').textContent = job.title;
        this.overlay.querySelector('.qp-gazette p').textContent = job.brief;
        this.overlay.querySelector('.qp-gazette b').textContent = 'Photo fee · §' + job.fee;
        const img = this.overlay.querySelector('img');
        img.hidden = this.caption.hidden = !photo;
        if (photo) {
            img.src = photo.image;
            img.alt = photo.subjects ? 'Pond photograph featuring ' + photo.subjects : 'Pond scenery';
            this.caption.value = photo.caption;
        } else img.removeAttribute('src');
        this.overlay.querySelector('.qp-photo-empty').hidden = !!photo;
        this.overlay.querySelector('.qp-photo-credit').textContent =
            !preview && photo?.published ? 'Gazette clipping · ' + photo.published : photo?.subjects || '';
        this.overlay.querySelector('.qp-photo-count').textContent = preview ? '' :
            (photo ? (this.index + 1) + ' / ' + this.photos.length : '0 photos');
        this.button('keep').hidden = this.button('discard').hidden = !preview;
        this.button('keep').textContent = this.draft?.published ? 'Keep & publish · §' + job.fee : 'Keep photo';
        this.button('skip').hidden = this.button('shoot').hidden = preview;
        this.button('remove').hidden = preview || !photo;
        this.button('remove').textContent = 'Remove photo';
        this.button('prev').hidden = this.button('next').hidden = preview || this.photos.length < 2;
        this.button('prev').disabled = this.index === 0;
        this.button('next').disabled = this.index >= this.photos.length - 1;
        this.status.textContent = preview && this.draft.published ? 'This shot fits the Gazette assignment.' : '';
    }
}
