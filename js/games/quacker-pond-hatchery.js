// The hatchery keeps its UI work off the pond's normal rendering path.
class PondHatchery {
    constructor(pond) {
        this.pond = pond;
        this.reset();
    }

    reset() {
        this.yard = [];
        this.records = {};
        this.colors = new Set();
        this.page = '';
        this.ids = ['', ''];
        if (this.overlay) this.overlay.hidden = true;
    }

    markup(windowId) {
        return `<div class="qp-hatch-overlay" hidden>
            <section class="qp-hatch-book" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="qp-hatch-title-${windowId}">
                <header><h2 id="qp-hatch-title-${windowId}">Hatchery</h2><button data-hatch="close" aria-label="Return to pond">×</button></header>
                <nav aria-label="Hatchery"><button data-hatch="pair">Pair ducks</button><button data-hatch="yard">Hatchery yard</button><button data-hatch="peek">Egg lamp</button></nav>
                <div class="qp-hatch-content"></div>
            </section>
        </div>`;
    }

    bind(root) {
        this.root = root;
        this.overlay = root.querySelector('.qp-hatch-overlay');
        this.content = this.overlay.querySelector('.qp-hatch-content');
        this.overlay.addEventListener('click', e => {
            const btn = e.target.closest('[data-hatch]');
            if (btn && !btn.disabled) this.act(btn.dataset.hatch, btn);
        });
        this.overlay.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                if (this.page !== 'hatch') this.close();
            }
            if (e.key !== 'Tab') return;
            const controls = [...this.overlay.querySelectorAll('button,select,input')].filter(el => !el.disabled && el.offsetWidth);
            if (!controls.length) return;
            if (e.shiftKey && e.target === controls[0]) { e.preventDefault(); controls.at(-1).focus(); }
            if (!e.shiftKey && e.target === controls.at(-1)) { e.preventDefault(); controls[0].focus(); }
        });
    }

    open(page = 'pair', ids) {
        const p = this.pond;
        if (!p.running) return;
        if (ids) this.ids = ids;
        if (page === 'peek' && !p.incubatingEgg) page = 'pair';
        if (!this.page) this.returnFocus = document.activeElement;
        this.page = page;
        this.overlay.hidden = false;
        this.overlay.querySelector('h2').textContent = { pair:'Hatchery', yard:'Hatchery yard', peek:'Egg lamp', greeting:'At the nest', hatch:'Hatching day' }[page];
        this.overlay.querySelector('nav').hidden = ['greeting','hatch'].includes(page);
        this.overlay.querySelector('[data-hatch="close"]').hidden = page === 'hatch';
        for (const tab of this.overlay.querySelectorAll('nav button')) {
            tab.disabled = tab.dataset.hatch === 'peek' && !p.incubatingEgg;
            tab.setAttribute('aria-pressed', String(tab.dataset.hatch === page));
        }
        this.content.replaceChildren();
        this.scene = null;
        this.stage = -1;
        this.openedAt = performance.now();
        this.nextFrame = 0;
        if (page === 'pair') this.renderPair();
        else if (page === 'yard') this.renderYard();
        else this.renderScene();
        const focus = this.overlay.querySelector('nav:not([hidden]) [aria-pressed="true"], [data-hatch="back"]');
        (focus || this.overlay.querySelector('section')).focus();
    }

    close() {
        this.page = '';
        this.scene = null;
        this.overlay.hidden = true;
        if (this.returnFocus?.isConnected) this.returnFocus.focus();
    }

    pairKey(colors) { return [...colors].sort().join('|'); }
    colorName(color) { return color === 'lightblue' ? 'light blue' : color; }

    readiness(pair) {
        const p = this.pond;
        if (p.incubatingEgg) return 'An egg is already in the nest.';
        if (p.ducks.length >= p.DUCK_CAP) return 'Move a duck into the yard to make room for the duckling.';
        if (!pair[0] || !pair[1]) return 'Choose two pond ducks.';
        if (pair[0] === pair[1]) return 'Choose two different ducks.';
        const hungry = pair.filter(d => d.hunger < 50);
        if (hungry.length) return 'Feed ' + hungry.map(d => d.name).join(' and ') + ' before nesting.';
        return '';
    }

    selectedPair() {
        return this.ids.map(id => this.pond.ducks.find(d => d.id === id && !d.releasing));
    }

    sprite(ctx, duck, action, frame, x, y, size) {
        const p = this.pond;
        const sheet = p.assets.spriteSheet;
        if (!sheet?.naturalWidth) return;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sheet, ((p.PLUMAGE_COLUMN[duck.color] ?? 0) + frame % 4) * 32,
            p.ANIMS[action].row * 32, 32, 32, x - size / 2, y - size, size, size);
    }

    renderPair() {
        const p = this.pond;
        this.content.innerHTML = `<div class="qp-parent-pair"></div><p class="qp-pair-note"></p>
            <p class="qp-hatch-status" role="status"></p><footer><button data-hatch="buy">Buy an egg · §50</button>
            <button data-hatch="pick">Pick in pond</button><button class="qp-hatch-primary" data-hatch="nest">Nest together</button></footer>`;
        for (let i = 0; i < 2; i++) {
            const card = document.createElement('label');
            card.innerHTML = '<canvas width="64" height="58" aria-hidden="true"></canvas><select></select><small></small>';
            this.content.querySelector('.qp-parent-pair').append(card);
            const select = card.querySelector('select');
            select.setAttribute('aria-label', i ? 'Second parent' : 'First parent');
            select.add(new Option('Choose a duck…',''));
            for (const d of p.ducks) if (!d.releasing) select.add(new Option(d.name, d.id));
            select.value = this.ids[i];
            select.onchange = () => { this.ids[i] = select.value; this.updatePreview(); };
        }
        const buy = this.content.querySelector('[data-hatch="buy"]');
        this.content.querySelector('[data-hatch="pick"]').disabled = p.ducks.filter(d => !d.releasing).length < 2 || !!p.incubatingEgg;
        buy.disabled = !!p.incubatingEgg || p.ducks.length >= p.DUCK_CAP;
        if (!p.ducks.length && p.coins < 50) buy.textContent = 'Collect a free egg';
        this.updatePreview();
    }

    updatePreview() {
        const p = this.pond, pair = this.selectedPair();
        this.content.querySelectorAll('.qp-parent-pair label').forEach((card,i) => {
            const d = pair[i];
            const ctx = card.querySelector('canvas').getContext('2d');
            ctx.clearRect(0,0,64,58);
            if (d) this.sprite(ctx,d,'idle',0,32,61,64);
            card.querySelector('small').textContent = d ? [this.colorName(d.color), ...d.traits.map(t => p.getTraitDisplayName(t))].join(' · ') : '';
            for (const option of card.querySelector('select').options) option.disabled = !!option.value && option.value === this.ids[1-i];
        });
        const issue = this.readiness(pair);
        let note = '';
        if (pair[0] && pair[1] && pair[0] !== pair[1]) {
            const last = this.records[this.pairKey(pair.map(d => d.color))];
            note = last ? 'Last time these colors hatched ' + last.name + ', a ' + this.colorName(last.color) + ' duckling.' :
                'No hatch recorded for these colors yet.';
            if (p.bestFriendOf(pair[0]) === pair[1]) note += ' These two are best friends.';
        }
        this.content.querySelector('.qp-pair-note').textContent = note;
        this.content.querySelector('.qp-hatch-status').textContent = issue || 'Both ducks are ready.';
        this.content.querySelector('[data-hatch="nest"]').disabled = !!issue;
    }

    renderYard() {
        const p = this.pond;
        const room = p.ducks.length + Number(!!p.incubatingEgg) < p.DUCK_CAP;
        this.content.innerHTML = '<p>Ducks rest in the yard until you bring them back.</p><div class="qp-yard-lists"></div>';
        for (const [title,ducks,action] of [['Pond',p.ducks,'rest'],['Yard',this.yard,'return']]) {
            const section = document.createElement('section');
            const heading = document.createElement('h3');
            heading.textContent = title + ' · ' + ducks.length;
            section.append(heading);
            for (const duck of ducks) {
                if (duck.releasing) continue;
                const row = document.createElement('div');
                const name = document.createElement('span');
                name.textContent = duck.name;
                const btn = document.createElement('button');
                btn.textContent = action === 'rest' ? 'To yard' : 'To pond';
                btn.dataset.hatch = action;
                btn.dataset.duck = duck.id;
                btn.disabled = action === 'return' && !room;
                row.append(name,btn);
                section.append(row);
            }
            this.content.querySelector('.qp-yard-lists').append(section);
        }
        if (!room) this.content.insertAdjacentHTML('beforeend','<p class="qp-hatch-status">The pond is full, counting any egg in the nest.</p>');
    }

    transfer(id, toYard) {
        const p = this.pond;
        const source = toYard ? p.ducks : this.yard;
        const i = source.findIndex(d => d.id === id && !d.releasing);
        if (i < 0 || (!toYard && p.ducks.length + Number(!!p.incubatingEgg) >= p.DUCK_CAP)) return;
        const [duck] = source.splice(i,1);
        if (toYard) {
            this.yard.push(p.savedDuck(duck));
            if (p.selectedDuck === duck) { p.selectedDuck = null; p.updateDuckInfoPanel(); }
            if (p.beachBall?.chaser === duck) p.beachBall.chaser = null;
        } else p.restoreDuck(duck);
        p.updateDuckCount();
        this.renderYard();
        p.saveState();
    }

    act(action, btn) {
        const p = this.pond;
        if (action === 'close' || action === 'back') return this.close();
        if (['pair','yard','peek'].includes(action)) return this.open(action);
        if (action === 'rest' || action === 'return') return this.transfer(btn.dataset.duck, action === 'rest');
        if (action === 'buy') { this.close(); p.showPurchaseDialog(); return; }
        if (action === 'pick') { this.close(); p.startBreedMode(); return; }
        if (action === 'nest') {
            const pair = this.selectedPair();
            if (this.readiness(pair)) { this.updatePreview(); return; }
            const [a,b] = pair;
            p.incubatingEgg = {
                color:p.getBreedColor(a.color,b.color,p.hasTrait(a,'lucky') || p.hasTrait(b,'lucky')),
                traits:p.rollBredTraits(a,b), parents:[a.id,b.id],
                family:pair.map(d => ({ name:d.name, color:d.color, traits:d.traits.slice() })),
                generation:Math.max(a.generation,b.generation)+1, elapsed:0,
                friends:p.bestFriendOf(a) === b
            };
            this.open('greeting');
            p.saveState();
        }
        if (action === 'photo') this.keepPortrait();
        if (action === 'name') this.admit();
    }

    renderScene() {
        const egg = this.pond.incubatingEgg;
        if (!egg) { this.close(); return; }
        this.content.innerHTML = '<canvas class="qp-hatch-scene" width="360" height="126" aria-hidden="true"></canvas><p class="qp-pair-note" role="status"></p><footer></footer>';
        this.scene = this.content.querySelector('canvas');
        const footer = this.content.querySelector('footer');
        if (this.page === 'greeting') {
            const [a,b] = egg.family;
            this.note(egg.friends ? a.name + ' and ' + b.name + ' greet each other with their familiar double quack.' :
                a.name + ' stops to peck at a bug. ' + b.name + ' doubles back before they settle at the nest.');
            footer.innerHTML = '<button data-hatch="back">Back to pond</button><button data-hatch="peek">Peek at the egg</button>';
        } else if (this.page === 'hatch') {
            footer.innerHTML = '<input maxlength="16" aria-label="Duckling name" placeholder="Name your duckling" autocomplete="off"><button data-hatch="photo">Keep first photo</button><button class="qp-hatch-primary" data-hatch="name">Join the pond</button>';
            footer.querySelector('input').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) this.admit(); };
            this.updatePhotoButton();
            footer.hidden = true;
            this.note('A crack in the shell…');
        } else footer.innerHTML = '<button data-hatch="back">Back to pond</button>';
        this.animate(performance.now());
    }

    note(text) { this.content.querySelector('.qp-pair-note').textContent = text; }

    hatchNote(egg) {
        const color = this.colorName(egg.color);
        const details = (egg.traits || []).map(trait => {
            const parents = (egg.family || []).filter(d => d.traits.includes(trait));
            return this.pond.getTraitDisplayName(trait) + (parents.length ? ' from ' + parents.map(d => d.name).join(' and ') : ' · a surprise');
        });
        return [this.colors.has(egg.color) ? 'A ' + color + ' duckling!' : 'Your first recorded ' + color + ' duckling!',
            egg.family?.map(d => d.name).join(' & '), ...details].filter(Boolean).join(' · ');
    }

    updatePhotoButton() {
        const btn = this.content.querySelector('[data-hatch="photo"]');
        const album = this.pond.photography;
        const taken = this.pond.incubatingEgg.photoTaken;
        btn.disabled = !!taken || album.photos.length >= album.capacity;
        btn.textContent = taken ? 'Photo in album' : btn.disabled ? 'Album full' : 'Keep first photo';
    }

    keepPortrait() {
        const p = this.pond, egg = p.incubatingEgg, album = p.photography;
        if (!egg || egg.photoTaken || album.photos.length >= album.capacity) return;
        const print = document.createElement('canvas');
        print.width = 360; print.height = 270;
        const ctx = print.getContext('2d');
        this.bank(ctx,360,270);
        this.sprite(ctx,egg,'idle',0,180,210,136);
        egg.portraitId = 'hatch-' + Date.now();
        album.photos.unshift({ id:egg.portraitId, image:print.toDataURL('image/webp',0.83), caption:'Hatching day',
            subjects:this.colorName(egg.color) + ' duckling', published:'' });
        album.index = 0;
        egg.photoTaken = true;
        this.updatePhotoButton();
        p.saveState();
    }

    admit() {
        const p = this.pond, egg = p.incubatingEgg;
        if (!egg || this.page !== 'hatch') return;
        const defaults = ['Quackers','Puddles','Nibbles','Sunny','Pebble','Biscuit'];
        const name = this.content.querySelector('input').value.trim() || defaults[Math.floor(Math.random()*defaults.length)];
        if (egg.portraitId) {
            const photo = p.photography.photos.find(item => item.id === egg.portraitId);
            if (photo) photo.subjects = name;
        }
        const duck = p.spawnDuck(name,egg.color,p.NEST_POS.x+44,p.NEST_POS.y,egg.generation,egg.parents,egg.traits);
        p.flockBook.recordHatch(duck, egg);
        this.colors.add(egg.color);
        if (egg.family?.length === 2) this.records[this.pairKey(egg.family.map(d => d.color))] = { name, color:egg.color };
        p.stats.totalHatched++;
        p.incubatingEgg = null;
        this.close();
        p.updateStatsPanel();
        p.saveState();
    }

    bank(ctx,w,h) {
        const bg = this.pond.assets.backdrop;
        const sx = bg.naturalWidth / this.pond.NATIVE_W, sy = bg.naturalHeight / this.pond.NATIVE_H;
        ctx.drawImage(bg,35*sx,(735-h)*sy,w*sx,h*sy,0,0,w,h);
    }

    animate(now) {
        if (!this.scene || now < this.nextFrame) return;
        this.nextFrame = now + 100;
        const p = this.pond, egg = p.incubatingEgg;
        if (!egg) return;
        const ctx = this.scene.getContext('2d'), t = (now-this.openedAt)/1000;
        const frame = Math.floor(t*6);
        const shell = p.assets.egg;
        if (this.page === 'hatch' && t >= 1.35 && this.stage < 0) {
            this.stage = 0;
            this.note(this.hatchNote(egg));
            this.content.querySelector('footer').hidden = false;
            this.content.querySelector('input').focus();
        }
        if (!shell?.naturalWidth || !p.assets.backdrop?.naturalWidth) return;
        ctx.imageSmoothingEnabled = false;
        if (this.page === 'peek') {
            const stage = Math.min(2, Math.floor(3*egg.elapsed/p.EGG_INCUBATION_TIME));
            const kick = stage === 2 && egg.traits?.includes('zoomies');
            if (stage !== this.stage) {
                this.stage = stage;
                this.note(['Hold it up to the light. A small, curled shadow stirs.', 'A little bill! The duckling shifts under the shell.',
                    kick ? 'Three quick kicks send the egg rocking sideways.' : 'Tap, tap. The duckling is testing the shell.'][stage]);
            }
            ctx.fillStyle = '#283f38'; ctx.fillRect(0,0,360,126);
            const halo = ctx.createRadialGradient(180,73,6,180,73,105);
            halo.addColorStop(0,'#ffd777'); halo.addColorStop(1,'#283f38'); ctx.fillStyle=halo;ctx.fillRect(0,0,360,126);
            ctx.save(); ctx.translate(180,108); ctx.rotate(Math.sin(t*(kick?12:3))*(stage+1)*0.025);
            ctx.drawImage(shell,-31,-88,62,82);
            ctx.globalAlpha = .30 + stage*.13;
            ctx.filter = 'brightness(.12) sepia(1)';
            this.sprite(ctx,egg,stage ? 'idle' : 'sleep',frame,0,-15,40+stage*5);
            ctx.restore();
            return;
        }
        this.bank(ctx,360,126);
        if (this.page === 'greeting') {
            const [a,b] = egg.family;
            const step = Math.min(1,t/2.8);
            const pause = !egg.friends && t>.65 && t<1.3;
            const walkingTime = t - Math.max(0, Math.min(.65, t-.65));
            const ax = 42 + 106*(egg.friends ? step : Math.min(1,walkingTime/2.15));
            const bx = 320 - 109*step + (pause ? Math.sin((t-.65)*5)*10 : 0);
            this.sprite(ctx,a,pause ? 'eat' : step<1 ? 'walkRight':'idle',frame,ax,97,66);
            this.sprite(ctx,b,step<1 ? 'walkLeft':'idle',frame,bx,97,66);
            if (egg.friends && t > 2 && t < 4) {
                ctx.fillStyle = '#973f47';
                ctx.font = 'bold 15px Georgia';
                ctx.fillText('♥', t < 3 ? ax : bx, 42 - Math.sin(t*Math.PI*2)*3);
            }
            if (step >= 1) ctx.drawImage(shell,168,78,24,30);
            return;
        }
        const jump = Math.min(1,Math.max(0,(t-.65)/.65));
        const shift = Math.min(1,Math.max(0,t-.65));
        const quick = egg.traits?.includes('zoomies');
        const sleepy = egg.traits?.includes('sleepyhead') && t>2.7;
        const bob = Math.sin(jump*Math.PI)*24;
        const x = 180 + Math.min(1,Math.max(0,t-1.2))*(quick?53:23);
        if (jump>0) this.sprite(ctx,egg,sleepy?'sleep':t<2.5?'walkRight':'idle',frame,x,103-bob,55);
        const split=shell.naturalHeight*.53;
        ctx.save();
        ctx.translate(180,101);
        ctx.rotate(t<.65?Math.sin(t*32)*.09:0);
        ctx.drawImage(shell,0,0,shell.naturalWidth,split,-22-shift*42,-54-22*Math.sin(shift*Math.PI)+shift*31,44,29);
        ctx.drawImage(shell,0,split,shell.naturalWidth,shell.naturalHeight-split,-22-shift*11,-25+shift*5,44,25);
        ctx.restore();
    }

    restore(state) {
        this.yard = Array.isArray(state.hatcheryYard) ? state.hatcheryYard.slice() : [];
        this.records = {...state.hatchRecords};
        const flock = [...state.ducks,...this.yard];
        this.colors = new Set([...(state.hatchedColors || []), ...flock.map(d => d.color)]);
        const byId = new Map(flock.map(d => [d.id,d]));
        for (const duck of flock) {
            const parents = duck.parents?.map(id => byId.get(id));
            if (parents?.length !== 2 || !parents.every(Boolean)) continue;
            const key = this.pairKey(parents.map(d => d.color));
            if (!this.records[key]) this.records[key] = { name:duck.name,color:duck.color };
        }
    }
}
