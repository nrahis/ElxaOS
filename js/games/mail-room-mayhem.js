// Mail Room Mayhem — ElxaCorp's Snakesian sorting desk.
class MailRoomMayhem {
    constructor(windowManager, gameData = {}) {
        this.windowManager = windowManager;
        this.gameData = gameData;
        this.musicEnabled = true;
        this.music = null;
        this.timer = null;
        this.routes = [
            { name: 'Executive', color: '#375574', stamp: 0, address: 'Office of Mr. Snake-e', letters: [['ElxaBank', 'Quarterly dividend report'], ["Snake-e’s Accountant", 'Country club dues']] },
            { name: 'Tech', color: '#287873', stamp: 1, address: 'ElxaCorp Support Desk', letters: [['Rita', 'ElxaPhone screen repair'], ['Remi Marway', 'Minecraft server logs']] },
            { name: 'Snakesia', color: '#a84931', stamp: 2, address: 'Snakesia Civic Hall', letters: [['Garden Club', 'Flower show permit'], ['Snakesia Post', 'New street names']] },
            { name: 'Recycle', color: '#536e42', stamp: 3, address: 'Paper Recovery', letters: [['Print Room', 'Outdated catalogs'], ['ElxaCorp Legal', 'Shredded copies']] },
            { name: 'Classified', color: '#68527e', stamp: 0, address: 'Secure Records Office', letters: [['Agent Cobra', 'Sealed field report'], ['Mystery Sender', 'Eyes only']] },
            { name: 'VIP', color: '#956520', stamp: 2, address: 'Snake-e’s Personal Desk', letters: [['Mrs. Snake-e', 'Family dinner plans'], ['Country Club', 'Private invitation']] },
            { name: 'Return', color: '#8b4d45', stamp: 1, address: 'Return to Sender', letters: [['Dead Letter Office', 'Addressee moved'], ['Snakesia Post', 'No such street']] }
        ];
        this.onKey = event => this.handleKey(event);
        this.onClose = ({ id }) => { if (id === this.windowId) this.destroy(); };
        this.onVisibility = () => { if (document.hidden && this.screen === 'playing') this.pause(); };
    }

    launch(programInfo) {
        this.windowId = `mail-room-mayhem-${programInfo.id}-${Date.now()}`;
        const win = this.windowManager.createWindow(this.windowId,
            `<span class="mdi mdi-mailbox-open-outline"></span> ${programInfo.name}`,
            '<section class="mrm" aria-label="Mail Room Mayhem"></section>',
            { width: '790px', height: '610px', x: '110px', y: '46px' });
        this.root = win.querySelector('.mrm');
        this.root.addEventListener('click', event => this.handleClick(event));
        document.addEventListener('keydown', this.onKey);
        document.addEventListener('visibilitychange', this.onVisibility);
        elxaOS.eventBus.on('window.closed', this.onClose);
        this.showMenu();
        return this.windowId;
    }

    recordKey(mode) {
        return mode === 'dispatch' ? 'elxaOS-mrm-dispatch-best' : 'elxaOS-mrm-highscore';
    }

    best(mode) {
        return Number(localStorage.getItem(this.recordKey(mode))) || 0;
    }

    showMenu() {
        this.stopClock();
        this.music?.pause();
        this.screen = 'menu';
        this.root.innerHTML = `
            <div class="mrm-menu">
                <div class="mrm-poster">
                    <div class="mrm-title-slip">
                        <div class="mrm-imprint">ElxaCorp · Games Division</div>
                        <h1>Mail Room<br><em>Mayhem</em></h1>
                        <span class="mrm-postmark">Snakesia Post</span>
                    </div>
                </div>
                <div class="mrm-shift-menu">
                    <h2>Choose your shift</h2>
                    <div class="mrm-shifts">
                        <button data-mode="dispatch"><span class="mrm-choice-name">Last Pickup <b>→</b></span><small>Seal 3 bags of 6 before the 90-second pickup.</small></button>
                        <button data-mode="endless"><span class="mrm-choice-name">Endless Shift <b>→</b></span><small>Keep sorting as new departments open.</small></button>
                    </div>
                    <div class="mrm-menu-foot"><span>Match each envelope’s route to a pigeonhole.</span><button data-action="help">Clerk’s guide</button></div>
                </div>
            </div>`;
        this.root.querySelector('[data-mode="dispatch"]').focus({ preventScroll: true });
    }

    showHelp() {
        this.screen = 'help';
        this.showDialog('Clerk’s guide', `
            <p>Read the route on the selected envelope. Click the matching pigeonhole or press its number. Each delivery earns 10 points. Express mail earns 25 and expires sooner.</p>
            <p>Some later letters list only a recipient. Check the addresses on the pigeonholes. Five clean deliveries in a row earn a 20-point bonus.</p>
            <p>Click an incoming ticket or use ← → to change letters. Hold one with Space to stop its timer while you sort another.</p>
            <p>Five lost or misrouted letters end the shift. Pushing Cat slows the mail. Let him help, or shoo him with C for 5 points.</p>`,
            '<button data-action="menu">Back to shifts</button>');
    }

    showDialog(title, body, buttons) {
        this.root.querySelector('.mrm-curtain')?.remove();
        this.root.insertAdjacentHTML('beforeend', `<div class="mrm-curtain"><section class="mrm-slip" role="dialog" aria-modal="true" aria-label="${title}">
            <div class="mrm-imprint">ElxaCorp Mail Division</div><h2>${title}</h2>${body}
            <div class="mrm-dialog-buttons">${buttons}</div></section></div>`);
        this.root.firstElementChild.inert = true;
        this.root.querySelector('.mrm-dialog-buttons button').focus({ preventScroll: true });
    }

    startGame(mode) {
        this.stopClock();
        this.mode = mode;
        this.score = 0;
        this.lives = 5;
        this.sorted = 0;
        this.streak = 0;
        this.bestStreak = 0;
        this.level = 1;
        this.destinations = this.routes.slice(0, 4);
        this.newRoute = null;
        this.swapIndex = 0;
        this.queue = [];
        this.nextId = 1;
        this.selected = null;
        this.held = null;
        this.elapsed = 0;
        this.nextMail = 3;
        this.nextCat = 13 + Math.random() * 6;
        this.catUntil = 0;
        this.screen = 'playing';
        this.root.innerHTML = `
            <div class="mrm-desk">
                <header class="mrm-mast"><div><div class="mrm-imprint">ElxaCorp · Snakesia Post</div><h2>Sorting Office</h2></div>
                    <div class="mrm-tools"><button data-action="music" aria-label="Toggle music"></button><button data-action="pause">Ⅱ Pause</button></div></header>
                <div class="mrm-ledger"><div><small>Score</small><b data-val="score"></b></div><div><small>Lives</small><b data-val="lives"></b></div>
                    <div><small>${mode === 'dispatch' ? 'Mailbag' : 'Level'}</small><b data-val="level"></b></div>
                    <div><small>${mode === 'dispatch' ? 'Pickup in' : 'Streak'}</small><b data-val="clock"></b></div></div>
                <div class="mrm-counter">
                    <section class="mrm-paper-area"><div class="mrm-section-title">On the counter</div><div class="mrm-current"></div></section>
                    <section class="mrm-rack"><div class="mrm-section-title">Incoming tray <span data-val="count"></span></div><div class="mrm-tickets"></div>
                    <button class="mrm-cat" data-action="shoo" hidden><img src="assets/games/mail-room-mayhem/clerk-cat.webp" alt=""><span><strong>Pushing Cat!</strong><small>Shoo · C · +5</small></span></button></section>
                </div>
                <div class="mrm-dispatch-strip"><strong data-val="goal"></strong><span class="mrm-feedback" role="status"></span></div>
                <section class="mrm-cabinet"><div class="mrm-section-title">Routing pigeonholes</div><div class="mrm-bins"></div></section>
                <footer class="mrm-keys"><span>← → Select</span><span>Number keys route mail</span><button data-action="hold">Space · Hold</button></footer>
            </div>`;
        this.values = Object.fromEntries(Array.from(this.root.querySelectorAll('[data-val]'), el => [el.dataset.val, el]));
        this.ticketList = this.root.querySelector('.mrm-tickets');
        this.catButton = this.root.querySelector('.mrm-cat');
        this.currentCard = this.root.querySelector('.mrm-current');
        this.feedback = this.root.querySelector('.mrm-feedback');
        this.renderBins();
        this.addMail();
        this.addMail();
        this.renderQueue();
        this.updateStats();
        this.feedback.textContent = 'Match the route to a pigeonhole.';
        this.updateMusicButton();
        if (this.music) this.music.currentTime = 0;
        this.playMusic();
        this.startClock();
    }

    addMail() {
        if (this.queue.length >= 4) return;
        const route = this.newRoute || this.destinations[Math.floor(Math.random() * this.destinations.length)];
        this.newRoute = null;
        const [sender, subject] = route.letters[Math.floor(Math.random() * route.letters.length)];
        const express = Math.random() < 0.2;
        const lifetime = Math.max(6, 16 - (this.level - 1) * 0.75) * (express ? 0.7 : 1);
        // Alternate addressed and pre-routed mail as the clerk learns the directory.
        const addressOnly = this.level >= (this.mode === 'dispatch' ? 2 : 3) && this.nextId % 2 === 0;
        const mail = { id: this.nextId++, route, sender, subject, express, addressOnly, lifetime, left: lifetime };
        this.queue.push(mail);
        if (this.selected === null) this.selected = mail.id;
    }

    renderBins() {
        this.root.querySelector('.mrm-bins').innerHTML = this.destinations.map((route, i) =>
            `<button class="mrm-bin" data-bin="${i}" style="--route:${route.color}"><b>${i + 1}</b><span>${route.name}</span><small>${route.address}</small></button>`).join('');
    }

    renderEnvelope(current) {
        this.currentCard.innerHTML = `<article class="mrm-envelope" style="--route:${current.route.color}">
            <div class="mrm-letter-top"><div class="mrm-class ${current.express ? 'mrm-express' : ''}">${current.express ? 'Express post' : 'Letter post'}</div><div class="mrm-stamp mrm-stamp-${current.route.stamp}"></div></div>
            <small>${current.addressOnly ? 'Addressed to' : 'Route to'}</small>
            <h3 class="${current.addressOnly ? 'mrm-recipient' : ''}">${current.addressOnly ? current.route.address : current.route.name}</h3>
            <div class="mrm-address">${current.addressOnly ? 'Check the pigeonhole directory below.' : current.route.address}</div>
            <div class="mrm-correspondence"><b>${current.subject}</b><span>From ${current.sender}</span></div>
            </article>`;
        this.currentCard.dataset.mail = current.id;
    }

    renderQueue() {
        const current = this.queue.find(mail => mail.id === this.selected);
        if (current && Number(this.currentCard.dataset.mail) !== current.id) this.renderEnvelope(current);
        this.ticketList.innerHTML = this.queue.map(mail => `<button class="mrm-ticket" data-mail="${mail.id}" aria-pressed="${this.selected === mail.id}" style="--route:${mail.route.color}">
            <span><b>${mail.addressOnly ? mail.sender : mail.route.name}</b><small>${mail.id === this.held ? 'HELD' : mail.express ? 'EXPRESS' : 'LETTER'}</small></span>
            <i><i style="transform:scaleX(${mail.left / mail.lifetime})"></i></i></button>`).join('');
        this.meters = Array.from(this.ticketList.querySelectorAll('i > i'));
        this.root.querySelector('[data-action="hold"]').textContent = this.selected === this.held ? 'Space · Release' : 'Space · Hold';
        this.values.count.textContent = `${this.queue.length} / 4`;
    }

    updateStats() {
        this.values.score.textContent = this.score;
        this.values.lives.textContent = this.lives + ' / 5';
        this.values.level.textContent = this.mode === 'dispatch' ? Math.min(3, this.level) + ' / 3' : this.level;
        this.values.goal.textContent = this.mode === 'dispatch'
            ? `Last Pickup · ${Math.min(this.sorted, 18)} / 18 routed` : `Endless Shift · ${this.sorted} routed`;
        this.updateClockDisplay();
    }

    updateClockDisplay() {
        const left = Math.max(0, Math.ceil(90 - this.elapsed));
        const display = this.mode === 'dispatch'
            ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : String(this.streak);
        if (this.values.clock.textContent !== display) this.values.clock.textContent = display;
    }

    startClock() {
        this.lastTick = performance.now();
        this.timer = setInterval(() => this.tick(), 200);
    }

    stopClock() {
        clearInterval(this.timer);
        this.timer = null;
    }

    tick() {
        if (this.windowManager.activeWindow !== this.windowId || this.windowManager.windows.get(this.windowId)?.minimized || document.hidden) {
            this.pause();
            return;
        }
        const now = performance.now();
        const dt = (now - this.lastTick) / 1000;
        this.lastTick = now;
        this.elapsed += dt;
        if (this.mode === 'dispatch' && this.elapsed >= 90) { this.finish('Pickup departed'); return; }

        let expired = 0;
        this.queue.forEach((mail, i) => {
            if (mail.id === this.held) return;
            mail.left -= dt * (this.catUntil ? 0.4 : 1);
            if (mail.left <= 0) expired++;
            else this.meters[i].style.transform = `scaleX(${mail.left / mail.lifetime})`;
        });
        if (expired) {
            this.queue = this.queue.filter(mail => mail.left > 0);
            this.lives = Math.max(0, this.lives - expired);
            this.streak = 0;
            this.feedback.textContent = expired === 1 ? 'One letter missed pickup.' : `${expired} letters missed pickup.`;
            if (!this.lives) { this.finish('Shift complete'); return; }
            this.updateStats();
        }
        const arrived = this.elapsed >= this.nextMail && this.queue.length < 4;
        if (arrived || !this.queue.length) {
            this.addMail();
            this.nextMail = this.elapsed + Math.max(1.2, 3.4 - this.level * 0.18);
        }
        if (expired || arrived) { this.ensureSelection(); this.renderQueue(); }

        if (this.catUntil && this.elapsed >= this.catUntil) this.dismissCat(false);
        else if (!this.catUntil && this.elapsed >= this.nextCat) {
            this.catUntil = this.elapsed + 6;
            this.catButton.hidden = false;
        }
        this.updateClockDisplay();
    }

    ensureSelection() {
        if (!this.queue.some(mail => mail.id === this.selected)) this.selected = this.queue[0]?.id ?? null;
    }

    routeMail(index) {
        const mail = this.queue.find(item => item.id === this.selected);
        const bin = this.destinations[index];
        if (!mail || !bin) return;
        const correct = bin === mail.route;
        const button = this.root.querySelector(`[data-bin="${index}"]`);
        button.animate?.([{ backgroundColor: correct ? '#a3dca2' : '#ff9b8c' }, { backgroundColor: '#f6e7c3' }], 320);
        if (correct) {
            this.sorted++;
            this.streak++;
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            const bonus = this.streak % 5 === 0 ? 20 : 0;
            const points = (mail.express ? 25 : 10) + bonus;
            this.score += points;
            this.feedback.textContent = bonus ? `${this.streak} clean! +${points} incl. bonus` : `${mail.route.name} delivered · +${points}`;
        } else {
            this.lives--;
            this.streak = 0;
            this.feedback.textContent = `Misrouted · needed ${mail.route.name}.`;
        }
        if (!this.lives) { this.finish('Shift complete'); return; }
        if (this.mode === 'dispatch' && this.sorted === 18) { this.finish('Pickup made!'); return; }
        if (mail.id === this.held) this.held = null;
        this.queue = this.queue.filter(item => item !== mail);
        if (correct) this.advanceShift();
        if (!this.queue.length) { this.addMail(); this.nextMail = this.elapsed + 2.5; }
        this.ensureSelection();
        this.renderQueue();
        this.updateStats();
    }

    advanceShift() {
        const next = this.mode === 'dispatch' ? 1 + Math.floor(this.sorted / 6)
            : this.score < 80 ? 1 : 2 + Math.floor((this.score - 80) / 60);
        if (next <= this.level) return;
        this.level = next;
        const unlocks = this.mode === 'dispatch' ? [2, 3] : [10, 15, 20];
        if (unlocks.includes(next)) {
            const route = this.routes[this.destinations.length];
            this.destinations.push(route);
            this.newRoute = route;
            this.renderBins();
            this.feedback.textContent = (this.mode === 'dispatch' ? 'Bag sealed! ' : '') + route.name + ' opens.';
        } else if (next === 12 || next === 17 || (next >= 22 && next % 2 === 0)) {
            const swaps = [[0, 1], [2, 3], [1, 2], [0, 3]];
            const [a, b] = swaps[this.swapIndex++ % swaps.length];
            [this.destinations[a], this.destinations[b]] = [this.destinations[b], this.destinations[a]];
            this.renderBins();
            this.feedback.textContent = `Bins moved · ${this.destinations[a].name} ↔ ${this.destinations[b].name}`;
        } else {
            this.feedback.textContent = `Level ${next} · incoming mail speeds up.`;
        }
    }

    hold() {
        this.held = this.held === this.selected ? null : this.selected;
        this.renderQueue();
    }

    dismissCat(shoo) {
        if (!this.catUntil) return;
        this.catUntil = 0;
        this.nextCat = this.elapsed + 15 + Math.random() * 10;
        this.catButton.hidden = true;
        if (shoo) {
            this.score += 5;
            this.feedback.textContent = 'Pushing Cat clocked out. +5';
            this.advanceShift();
            this.updateStats();
        }
    }

    playMusic() {
        if (!this.musicEnabled) return;
        if (!this.music) {
            this.music = new Audio('assets/games/mail-room-mayhem/chaoticperiods.wav');
            this.music.loop = true;
            this.music.volume = 0.25;
        }
        this.music.play().catch(() => {});
    }

    updateMusicButton() {
        const btn = this.root.querySelector('[data-action="music"]');
        btn.textContent = this.musicEnabled ? '♫ On' : '♫ Off';
        btn.setAttribute('aria-pressed', String(this.musicEnabled));
    }

    pause() {
        if (this.screen !== 'playing') return;
        this.screen = 'paused';
        this.stopClock();
        this.music?.pause();
        this.showDialog('On break', '<p>Your place at the counter is saved for this shift.</p>',
            '<button data-action="resume">Resume sorting</button><button data-action="finish">End shift</button>');
    }

    resume() {
        this.root.querySelector('.mrm-curtain')?.remove();
        this.root.firstElementChild.inert = false;
        this.screen = 'playing';
        this.playMusic();
        this.startClock();
    }

    finish(title) {
        this.stopClock();
        this.music?.pause();
        this.screen = 'finished';
        const previous = this.best(this.mode);
        const record = Math.max(previous, this.score);
        if (record > previous) localStorage.setItem(this.recordKey(this.mode), String(record));
        const recap = this.mode === 'dispatch'
            ? `${Math.floor(this.sorted / 6)} of 3 bags sealed for the mail truck.` : `Reached level ${this.level} at the sorting office.`;
        this.showDialog(title, `<p>${recap}</p><dl class="mrm-review"><dt>Letters routed</dt><dd>${this.sorted}</dd><dt>Longest clean streak</dt><dd>${this.bestStreak}</dd>
            <dt>Shift score</dt><dd>${this.score}</dd><dt>${record > previous ? 'New personal best' : 'Personal best'}</dt><dd data-record>${record}</dd></dl>`,
            '<button data-action="retry">Play again</button><button data-action="menu">Choose shift</button><button class="mrm-reset" data-action="reset">Reset best</button>');
    }

    handleClick(event) {
        const btn = event.target.closest('button');
        if (!btn || btn.closest('[inert]')) return;
        if (btn.dataset.mode) { this.startGame(btn.dataset.mode); return; }
        if (this.screen === 'playing') {
            if (btn.hasAttribute('data-bin')) { this.routeMail(Number(btn.dataset.bin)); return; }
            if (btn.hasAttribute('data-mail')) { this.selected = Number(btn.dataset.mail); this.renderQueue(); return; }
        }
        switch (btn.dataset.action) {
            case 'help': this.showHelp(); break;
            case 'menu': this.showMenu(); break;
            case 'hold': this.hold(); break;
            case 'shoo': this.dismissCat(true); break;
            case 'pause': this.pause(); break;
            case 'resume': this.resume(); break;
            case 'finish': this.finish('Shift complete'); break;
            case 'retry': this.startGame(this.mode); break;
            case 'reset':
                localStorage.removeItem(this.recordKey(this.mode));
                this.root.querySelector('[data-record]').textContent = '0';
                btn.disabled = true;
                break;
            case 'music':
                this.musicEnabled = !this.musicEnabled;
                if (this.musicEnabled) this.playMusic(); else this.music?.pause();
                this.updateMusicButton();
                break;
        }
    }

    handleKey(event) {
        if (this.windowManager.activeWindow !== this.windowId || this.windowManager.windows.get(this.windowId)?.minimized ||
            event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
        const key = event.key.toLowerCase();
        if (this.screen === 'paused' && (key === 'escape' || key === 'p') && !event.repeat) {
            event.preventDefault(); this.resume(); return;
        }
        if (this.screen === 'help' && key === 'escape') { event.preventDefault(); this.showMenu(); return; }
        if (this.screen !== 'playing') return;
        if (!['arrowleft', 'arrowright', ' ', 'escape', 'p', 'm', 'q', 'c'].includes(key) && !/^[1-7]$/.test(key)) return;
        event.preventDefault();
        if (event.repeat) return;
        if (key === 'arrowleft' || key === 'arrowright') {
            const i = this.queue.findIndex(mail => mail.id === this.selected);
            this.selected = this.queue[(i + (key === 'arrowright' ? 1 : -1) + this.queue.length) % this.queue.length].id;
            this.renderQueue();
        } else if (key === ' ') this.hold();
        else if (key === 'p' || key === 'escape') this.pause();
        else if (key === 'q') this.finish('Shift complete');
        else if (key === 'm') this.root.querySelector('[data-action="music"]').click();
        else if (key === 'c') this.dismissCat(true);
        else this.routeMail(Number(key) - 1);
    }

    destroy() {
        this.stopClock();
        document.removeEventListener('keydown', this.onKey);
        document.removeEventListener('visibilitychange', this.onVisibility);
        elxaOS.eventBus.off('window.closed', this.onClose);
        if (this.music) {
            this.music.pause();
            this.music.removeAttribute('src');
            this.music.load();
            this.music = null;
        }
    }
}
