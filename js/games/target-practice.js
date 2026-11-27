class TargetPractice {
    constructor(windowManager) {
        this.wm = windowManager;
        this.mode = 'classic';
        this.state = 'ready';
    }

    launch() {
        this.id = `target-practice-${Date.now()}`;
        this.win = this.wm.createWindow(this.id, '🎯 Target Practice', `
            <section class="tp-game" data-state="ready" aria-label="Target Practice">
                <header class="tp-marquee">
                    <span class="tp-brand"><i aria-hidden="true"></i><span data-booth-name>Boardwalk Arcade</span></span>
                    <span class="tp-record">Best <b data-best>0</b></span>
                    <button class="tp-pause" type="button" hidden>Pause</button>
                </header>
                <div class="tp-scene" tabindex="-1" aria-label="Target field">
                    <div class="tp-exhibit" aria-hidden="true"><i class="tp-disc"></i><i class="tp-disc tp-gold"></i></div>
                    <div class="tp-field" hidden>
                        <div class="tp-tracks" aria-hidden="true"><i></i><i></i><i></i></div>
                        <div class="tp-carrier"><div class="tp-target tp-disc"><b></b></div></div>
                    </div>
                    <div class="tp-ticket">
                        <div class="tp-kicker"></div><h2></h2>
                        <div class="tp-round">
                            <label for="${this.id}-round">Round</label>
                            <select id="${this.id}-round"><option value="classic">Classic Pop-Up</option><option value="rails">Midway Rails</option></select>
                        </div>
                        <p></p>
                        <button class="tp-action" type="button"></button>
                    </div>
                </div>
                <footer class="tp-counter">
                    <div><span>Score</span><b data-score>0</b></div>
                    <div><span>Time</span><b><span data-seconds>30</span><small>s</small></b></div>
                    <div><span>Streak</span><b><span data-streak>0</span><small>×</small></b></div>
                </footer>
            </section>`, { width: 720, height: 520, x: 110, y: 72 });
        this.root = this.win.querySelector('.tp-game');
        const find = selector => this.root.querySelector(selector);
        this.scene = find('.tp-scene');
        this.field = find('.tp-field');
        this.carrier = find('.tp-carrier');
        this.target = find('.tp-target');
        this.number = find('.tp-target b');
        this.ticket = find('.tp-ticket');
        this.action = find('.tp-action');
        this.pauseButton = find('.tp-pause');
        this.scoreLabel = find('[data-score]');
        this.timeLabel = find('[data-seconds]');
        this.streakLabel = find('[data-streak]');
        this.bestLabel = find('[data-best]');
        this.roundSelect = find('.tp-round select');
        this.roundSelect.addEventListener('change', () => this.selectRound());
        this.selectRound();

        this.action.addEventListener('click', () => this.state === 'paused' ? this.resume() : this.start());
        this.pauseButton.addEventListener('click', () => this.pause());
        this.scene.addEventListener('pointerdown', event => {
            if (this.state === 'playing' && event.isPrimary && event.button === 0) {
                this.attempt(this.target.contains(event.target));
            }
        });
        this.onKey = event => {
            if (this.wm.activeWindow !== this.id || this.wm.windows.get(this.id)?.minimized ||
                event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
            if (this.state === 'playing' && /^[1-9]$/.test(event.key)) {
                event.preventDefault();
                this.attempt(Number(event.key) === this.slot + 1);
            } else if (event.key.toLowerCase() === 'p') {
                if (this.state === 'playing') this.pause();
                else if (this.state === 'paused') this.resume();
            }
        };
        this.onVisibility = () => { if (document.hidden) this.pause(); };
        this.onClose = ({ id }) => {
            if (id !== this.id) return;
            clearTimeout(this.timer);
            this.ride?.cancel();
            this.observer.disconnect();
            document.removeEventListener('keydown', this.onKey);
            document.removeEventListener('visibilitychange', this.onVisibility);
            elxaOS.eventBus.off('window.closed', this.onClose);
        };
        this.observer = new MutationObserver(() => {
            if (this.win.style.display === 'none') this.pause();
        });
        this.observer.observe(this.win, { attributes: true, attributeFilter: ['style'] });
        document.addEventListener('keydown', this.onKey);
        document.addEventListener('visibilitychange', this.onVisibility);
        elxaOS.eventBus.on('window.closed', this.onClose);
        return this.id;
    }

    get recordKey() {
        return this.mode === 'rails' ? 'elxaOS-target-practice-rails-best' : 'elxaOS-target-practice-best';
    }

    selectRound() {
        this.mode = this.root.dataset.mode = this.roundSelect.value;
        this.state = 'ready';
        this.scoreLabel.textContent = this.streakLabel.textContent = '0';
        this.timeLabel.textContent = '30';
        this.bestLabel.textContent = this.readBest();
        const onRails = this.mode === 'rails';
        this.root.querySelector('[data-booth-name]').textContent = onRails ? 'Midway Rails' : 'Boardwalk Arcade';
        const instructions = onRails ? 'Tap a tin duck or press the number on its side. Every fifth straight hit brings out a golden duck.' :
            'Tap the bullseye or press its number. Every fifth straight hit earns a gold bonus.';
        this.showTicket('Snakesia Pier', 'Target Practice', instructions, 'Play 30 seconds');
    }

    readBest() {
        return Number(localStorage.getItem(this.recordKey)) || 0;
    }

    showTicket(label, title, description, action) {
        this.root.dataset.state = this.state;
        this.field.hidden = true;
        this.pauseButton.hidden = true;
        this.ticket.hidden = false;
        this.roundSelect.parentElement.hidden = this.state === 'paused';
        this.ticket.querySelector('.tp-kicker').textContent = label;
        this.ticket.querySelector('h2').textContent = title;
        this.ticket.querySelector('p').textContent = description;
        this.action.textContent = action;
    }

    start() {
        this.score = this.streak = this.longest = this.hits = 0;
        this.slot = -1;
        this.fromLeft = true;
        this.scoreLabel.textContent = this.streakLabel.textContent = '0';
        this.remaining = 30000;
        this.spawn();
        this.resume();
    }

    resume() {
        const now = performance.now();
        this.endAt = now + this.remaining;
        this.expiresAt = now + this.targetRemaining;
        this.root.dataset.state = this.state = 'playing';
        this.field.hidden = false;
        this.ticket.hidden = true;
        this.pauseButton.hidden = false;
        this.ride?.play();
        this.scene.focus({ preventScroll: true });
        this.tick();
    }

    pause() {
        if (this.state !== 'playing') return;
        const now = performance.now();
        if (now >= this.endAt) return this.finish();
        clearTimeout(this.timer);
        this.remaining = this.endAt - now;
        this.targetRemaining = Math.max(0, this.expiresAt - now);
        this.ride?.pause();
        this.state = 'paused';
        this.showTicket('Intermission', 'Round paused', 'Your time and streak are on hold.', 'Resume round');
        if (!document.hidden && this.win.style.display !== 'none') this.action.focus();
    }

    spawn() {
        // Draw a different slot each time so a held pointer cannot farm one spot.
        let slot = Math.floor(Math.random() * (this.slot < 0 ? 9 : 8));
        if (this.slot >= 0 && slot >= this.slot) slot++;
        this.slot = slot;
        if (this.mode === 'rails') {
            this.targetRemaining = Math.max(1900, 3700 - this.streak * 120);
            this.carrier.style.top = (22 + Math.floor(slot / 3) * 28) + '%';
            this.target.style.left = '50%';
            const start = this.fromLeft ? '-43%' : '43%';
            const end = this.fromLeft ? '43%' : '-43%';
            this.target.classList.toggle('tp-facing-left', !this.fromLeft);
            this.fromLeft = !this.fromLeft;
            this.ride?.cancel();
            this.ride = this.carrier.animate([
                { transform: 'translateX(' + start + ')' },
                { transform: 'translateX(' + end + ')' }
            ], { duration: this.targetRemaining, fill: 'both' });
        } else {
            this.targetRemaining = Math.max(1050, 2200 - this.streak * 65);
            this.carrier.style.top = (15 + Math.floor(slot / 3) * 32 + Math.random() * 7) + '%';
            this.target.style.left = (12 + (slot % 3) * 33 + Math.random() * 10) + '%';
        }
        this.gold = this.streak % 5 === 4;
        this.target.classList.toggle('tp-gold', this.gold);
        this.number.textContent = slot + 1;
        this.expiresAt = performance.now() + this.targetRemaining;
    }

    tick() {
        clearTimeout(this.timer);
        const now = performance.now();
        const left = this.endAt - now;
        if (left <= 0) return this.finish();
        if (now >= this.expiresAt) {
            this.resetStreak();
            this.spawn();
        }
        const seconds = Math.ceil(left / 1000);
        this.timeLabel.textContent = seconds;
        this.root.classList.toggle('tp-last-seconds', seconds <= 5);
        this.timer = setTimeout(() => this.tick(),
            Math.ceil(Math.min(left - (seconds - 1) * 1000, this.expiresAt - now)));
    }

    resetStreak() {
        this.streak = 0;
        this.streakLabel.textContent = '0';
    }

    attempt(hit) {
        const now = performance.now();
        if (now >= this.endAt || now >= this.expiresAt) return this.tick();
        const points = this.gold ? 30 : 10;
        if (hit) {
            this.hits++;
            this.streak++;
            this.longest = Math.max(this.longest, this.streak);
            this.score += points;
            this.scoreLabel.textContent = this.score;
            this.streakLabel.textContent = this.streak;
        } else {
            this.resetStreak();
        }
        const feedback = document.createElement('span');
        feedback.className = 'tp-feedback';
        feedback.textContent = hit ? '+' + points : 'Miss';
        if (this.mode === 'rails') {
            const marking = this.number.getBoundingClientRect();
            const field = this.field.getBoundingClientRect();
            feedback.style.left = (marking.left + marking.width / 2 - field.left) + 'px';
            feedback.style.top = (marking.top + marking.height / 2 - field.top) + 'px';
        } else {
            feedback.style.left = this.target.style.left;
            feedback.style.top = this.carrier.style.top;
        }
        this.field.append(feedback);
        feedback.addEventListener('animationend', () => feedback.remove(), { once: true });
        this.spawn();
        this.tick();
    }

    finish() {
        clearTimeout(this.timer);
        this.ride?.cancel();
        this.ride = null;
        const best = this.readBest();
        if (this.score > best) localStorage.setItem(this.recordKey, String(this.score));
        this.bestLabel.textContent = Math.max(this.score, best);
        this.timeLabel.textContent = '0';
        this.root.classList.remove('tp-last-seconds');
        this.field.querySelectorAll('.tp-feedback').forEach(label => label.remove());
        this.state = 'finished';
        this.showTicket(this.score > best ? 'New personal best' : 'Score ticket',
            this.score + ' points', `${this.hits} targets hit · Longest streak ${this.longest}`, 'Play again');
        if (this.wm.activeWindow === this.id) this.action.focus({ preventScroll: true });
    }
}
