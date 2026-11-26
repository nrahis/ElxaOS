class AfterHoursRadio {
    static localStations = [
        {
            id: 'night-shift', name: 'The Night Shift', frequency: 94.3, detail: 'Snakesia',
            url: 'assets/music/after-hours/night-shift.mp3',
            cues: [
                [0, 'Exact Change'], [175.58, 'Leave the Kitchen Light On'], [341.73, 'On air · A request for Rita'],
                [360.15, 'Pato & Sons Auto'], [378.54, 'On the line · Pato Sr.'],
                [390.01, 'She Only Grinds on Left Turns'], [520.28, 'The Long Way Past the Mall']
            ]
        },
        {
            id: 'player-two', name: 'Player Two', frequency: 102.5, detail: 'Remi & Rita · Snakesia',
            url: 'assets/music/after-hours/player-two.mp3',
            cues: [
                [0, 'Can a Duck Beat a Calculator?'], [63.1, 'Duck on the Data Bus'],
                [202, 'Remi & Rita · The high score'], [279.34, 'Three Letters on the High Score Screen'],
                [454.94, 'The Odometer That Says Minus One']
            ]
        },
        {
            id: 'workbench', name: 'Mr. Snake-e’s Workbench', frequency: 106.3, detail: 'Vintage tech · Snakesia',
            url: 'assets/music/after-hours/workbench.mp3',
            cues: [
                [0, 'I Liked It Better on the Phone'], [3.6, 'On the bench · Nokia Lumia 920'],
                [133.82, 'At the desktop · Windows 8 and the Start screen']
            ]
        }
    ];
    static stations = [
        {id: 'jazz24', name: 'Jazz24', detail: 'Jazz · Seattle / Tacoma', url: 'https://knkx-live-a.edge.audiocdn.com/6285_128k', site: 'https://www.jazz24.org/listening'},
        {id: 'wfmu', name: 'WFMU', detail: 'Freeform · New Jersey', url: 'https://stream0.wfmu.org/freeform-128k', site: 'https://www.wfmu.org/audiostream.shtml'},
        {id: 'anti', name: 'Anti Radio', detail: 'Deep house · Baku', embed: 'https://antiradio.net/radio-widget/?layout=bar&theme=dark&accent=ff2e88', site: 'https://antiradio.net/stream/'}
    ];

    constructor(os) {
        this.os = os;
        this.resetProfile();
        const close = () => {
            this.stop('Power off');
            this.os.windowManager.closeWindow('after-hours');
            this.resetProfile();
        };
        os.eventBus.on('login.logout', close);
        os.eventBus.on('system.shutdownConfirmed', close);
        os.eventBus.on('program.uninstalled', ({programId}) => {
            if (programId.startsWith('installed_after-hours_') &&
                ![...os.installerService.installedPrograms.keys()].some(id => id.startsWith('installed_after-hours_'))) close();
        });
        os.eventBus.on('wifi.disconnected', () => {
            if (this.powered && this.band === 'long') this.stop('Connect ElxaOS Wi-Fi, then press Power.');
        });
        os.eventBus.on('window.closed', ({id}) => {
            if (id !== 'after-hours') return;
            this.el = this.ui = null;
            if (this.current.embed || !os.widgetService.hasWidgetOfType('after-hours')) this.stop('Power off');
        });
    }

    resetProfile() {
        this.key = undefined;
        this.band = 'local';
        this.localId = AfterHoursRadio.localStations[0].id;
        this.longId = 'jazz24';
        this.custom = [];
        this.volume = 0.7;
        this.powered = false;
        this.status = 'Power off';
        this.cue = '';
    }

    loadProfile() {
        const user = this.os.loginService.getCurrentUser()?.username;
        const key = user ? 'elxaOS-after-hours:' + user : null;
        if (this.key === key) return;
        this.key = key;
        try { this.custom = this.readPresets(); }
        catch { this.custom = []; this.status = 'Saved presets could not be loaded.'; }
    }

    launch() {
        this.loadProfile();
        const wm = this.os.windowManager;
        const id = 'after-hours';
        if (wm.windows.has(id)) {
            wm.showWindow(id);
            wm.focusWindow(id);
            return;
        }
        const win = wm.createWindow(id, '<span class="mdi mdi-radio elxa-icon-ui"></span> Snakesia After Hours', `
          <section class="after-hours">
            <header class="ah-heading"><h2>Snakesia After Hours</h2><div class="ah-speaker" aria-hidden="true"></div></header>
            <div class="ah-screen">
              <div class="ah-readout"><b data-ui="dial"></b><div><h3 data-ui="name"></h3><span data-ui="info"></span></div></div>
              <div class="ah-scale" aria-hidden="true"><i data-ui="needle"></i></div>
              <div class="ah-foot"><span role="status" data-ui="status">Power off</span><span data-ui="cue"></span></div>
            </div>
            <div class="ah-controls">
              <button data-ui="power" aria-pressed="false"><span aria-hidden="true">⏻</span> Power</button>
              <div class="ah-switch" role="group" aria-label="Radio band"><button data-band="local">Local</button><button data-band="long">Long Distance</button></div>
              <label>Volume <input data-ui="volume" type="range" min="0" max="100" value="70"></label>
            </div>
            <div data-ui="guide" class="ah-guide">
              <div class="ah-stations" data-ui="localStations" role="group" aria-label="Local stations"></div>
              <h3 data-ui="guideTitle"></h3><ol data-ui="lineup"></ol>
            </div>
            <div data-ui="longPanel" class="ah-panel" hidden>
              <div class="ah-toolbar"><h3>Station presets</h3><button data-ui="add" aria-expanded="false">+ Add preset</button></div>
              <div class="ah-stations" data-ui="stations" role="group" aria-label="Long Distance presets"></div>
              <div class="ah-links"><a data-ui="site" target="_blank" rel="noopener noreferrer">Station website ↗</a><button data-ui="remove" hidden>Remove preset</button></div>
              <form data-ui="form" hidden>
                <label>Station name<input name="name" required maxlength="56" autocomplete="off"></label>
                <label>Direct audio stream URL<input name="url" type="url" required placeholder="https://…" autocomplete="off"></label>
                <small>Use the station’s MP3 or AAC stream address.</small>
                <div><button type="submit">Save preset</button> <button type="button" data-ui="cancel">Cancel</button></div>
              </form>
              <div data-ui="widget"></div>
            </div>
          </section>`, {width: '566px', height: '495px', storeApp: true});
        this.el = win.querySelector('.after-hours');
        this.ui = Object.fromEntries([...this.el.querySelectorAll('[data-ui]')].map(el => [el.dataset.ui, el]));
        this.ui.power.onclick = () => this.togglePower();
        this.el.querySelectorAll('[data-band]').forEach(btn => {
            btn.onclick = () => this.select(btn.dataset.band);
        });
        this.ui.volume.oninput = () => this.setVolume(Number(this.ui.volume.value) / 100);
        this.ui.add.onclick = () => this.form(this.ui.form.hidden);
        this.ui.cancel.onclick = () => this.form(false);
        this.ui.form.onsubmit = e => { e.preventDefault(); this.savePreset(); };
        this.ui.remove.onclick = () => this.removePreset();
        for (const [panel, band] of [[this.ui.localStations, 'local'], [this.ui.stations, 'long']]) {
            panel.onclick = e => {
                const button = e.target.closest('[data-station]');
                if (button) this.select(band, button.dataset.station);
            };
        }

        this.draw();
        this.updatePlayback();
        return win;
    }

    static streamUrl(value) {
        try {
            const url = new URL(value);
            if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
            return url.href;
        } catch { return null; }
    }

    readPresets() {
        if (!this.key) return [];
        const saved = JSON.parse(localStorage.getItem(this.key) || '[]');
        return Array.isArray(saved) ? saved.filter(p => p && typeof p.id === 'string' && p.id.startsWith('user-') &&
            typeof p.name === 'string' && AfterHoursRadio.streamUrl(p.url)) : [];
    }

    writePresets(presets) {
        if (!this.key) throw new Error('No active profile');
        localStorage.setItem(this.key, JSON.stringify(presets));
        this.custom = presets;
    }

    get stations() { return [...AfterHoursRadio.stations, ...this.custom]; }
    get current() {
        if (this.band === 'local') return AfterHoursRadio.localStations.find(p => p.id === this.localId);
        return this.stations.find(p => p.id === this.longId) || this.stations[0];
    }

    form(show) {
        this.ui.form.hidden = !show;
        this.ui.add.setAttribute('aria-expanded', String(show));
        this.ui.form.reset();
        this.ui.form.elements.url.setCustomValidity('');
        this.ui.form.elements.name.setCustomValidity('');
        if (show) this.ui.form.elements.name.focus();
    }

    savePreset() {
        const fields = this.ui.form.elements;
        const url = AfterHoursRadio.streamUrl(fields.url.value.trim());
        const name = fields.name.value.trim();
        if (!url || !name || (location.protocol === 'https:' && !url.startsWith('https:'))) {
            const input = !name ? fields.name : fields.url;
            input.setCustomValidity(!name ? 'Enter a station name.' : 'Enter a direct HTTP or HTTPS stream URL. Secure pages require HTTPS.');
            input.reportValidity();
            input.oninput = () => input.setCustomValidity('');
            return;
        }
        try {
            const saved = this.readPresets();
            const same = [...AfterHoursRadio.stations, ...saved].find(p => p.url === url);
            const id = same?.id || 'user-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36));
            if (same) this.custom = saved;
            else this.writePresets([...saved, {id, name, url}]);
            this.form(false);
            this.select('long', id);
            this.draw();
            this.updatePlayback();
        } catch { this.updatePlayback('Could not save this preset in the current profile.'); }
    }

    removePreset() {
        const id = this.current.id;
        if (!this.custom.some(p => p.id === id)) return;
        try { this.writePresets(this.readPresets().filter(p => p.id !== id)); }
        catch { this.updatePlayback('Could not remove this preset.'); return; }
        this.select('long', AfterHoursRadio.stations[0].id);
    }

    select(band, id = band === 'local' ? this.localId : this.longId) {
        if (band === this.band && id === (band === 'local' ? this.localId : this.longId)) return;
        const wasOn = this.powered;
        this.stop('Power off');
        this.band = band;
        if (band === 'local') this.localId = id;
        else this.longId = id;
        if (this.ui) this.form(false);
        this.draw();
        if (wasOn) this.tune(true);
        else this.updatePlayback();
    }

    draw() {
        if (!this.ui) return;
        const station = this.current;
        const local = this.band === 'local';
        const stations = local ? AfterHoursRadio.localStations : this.stations;
        const slot = Math.max(0, stations.findIndex(p => p.id === station.id));
        this.ui.longPanel.hidden = local;
        this.ui.guide.hidden = !local;
        this.ui.dial.textContent = local ? station.frequency : 'P' + String(slot + 1).padStart(2, '0');
        this.ui.name.textContent = station.name;
        this.ui.info.textContent = local ? 'FM · ' + station.detail : station.detail || 'Personal preset';
        this.ui.needle.style.left = (local ? (station.frequency - 88) * 5 : 4 + 92 * slot / Math.max(1, stations.length - 1)) + '%';
        for (const btn of this.el.querySelectorAll('[data-band]')) btn.setAttribute('aria-pressed', String(btn.dataset.band === this.band));
        const presets = local ? this.ui.localStations : this.ui.stations;
        const focused = presets.contains(document.activeElement);
        presets.replaceChildren(...stations.map((p, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.station = p.id;
            btn.setAttribute('aria-pressed', String(p.id === station.id));
            const num = document.createElement('small');
            num.textContent = local ? p.frequency : String(i + 1).padStart(2, '0');
            btn.append(num, document.createTextNode(p.name));
            return btn;
        }));
        if (focused) presets.querySelector('[aria-pressed="true"]')?.focus();
        if (local) {
            this.ui.guideTitle.textContent = 'Tonight on ' + station.frequency;
            this.ui.lineup.replaceChildren(...station.cues.map(([, title]) => {
                const item = document.createElement('li');
                item.textContent = title;
                return item;
            }));
        }
        this.ui.remove.hidden = local || !station.id.startsWith('user-');
        this.ui.site.hidden = !station.site;
        if (station.site) this.ui.site.href = station.site;
        else this.ui.site.removeAttribute('href');
        this.ui.volume.disabled = !!station.embed;
    }

    togglePower() {
        if (this.powered) this.stop('Power off');
        else this.tune();
    }

    setVolume(volume) {
        this.volume = volume;
        if (this.audio) this.audio.volume = volume;
        if (this.staticSound) this.staticSound.volume = volume;
        this.updatePlayback();
    }

    updatePlayback(message = this.status) {
        this.status = message;
        if (this.ui) {
            this.ui.status.textContent = message;
            this.ui.cue.textContent = this.cue;
            this.ui.volume.value = Math.round(this.volume * 100);
            this.ui.power.setAttribute('aria-pressed', String(this.powered));
            this.el.classList.toggle('ah-on', this.powered);
        }
        this.os.eventBus.emit('afterHours.changed');
    }

    stop(message) {
        this.powered = false;
        clearTimeout(this.timeout);
        for (const media of [this.audio, this.staticSound]) {
            if (!media) continue;
            media.pause();
            media.removeAttribute('src');
            media.load();
        }
        this.audio = null;
        this.staticSound = null;
        this.ui?.widget.replaceChildren();
        this.cue = '';
        this.updatePlayback(message);
    }

    tune(withStatic = false) {
        const station = this.current;
        const local = this.band === 'local';
        if (!local && this.os.wifiService?.isConnected === false) {
            this.stop('Connect ElxaOS Wi-Fi, then press Power.');
            return;
        }
        this.powered = true;
        if (withStatic && this.volume > 0) {
            this.staticSound = new Audio('assets/music/after-hours/tuning.wav');
            this.staticSound.volume = this.volume;
            this.staticSound.play().catch(() => {});
        }
        if (station.embed) {
            this.launch();
            const frame = document.createElement('iframe');
            frame.title = 'Anti Radio — live player';
            frame.src = station.embed;
            frame.width = '100%';
            frame.height = '84';
            frame.loading = 'lazy';
            this.ui.widget.replaceChildren(frame);
            this.updatePlayback('Press play in the station player below.');
            return;
        }
        const audio = this.audio = new Audio();
        const current = () => this.audio === audio;
        const lost = () => {
            if (current()) this.stop('Signal unavailable. Press Power to retry.');
        };
        audio.onerror = lost;
        audio.onended = lost;
        audio.onwaiting = () => { if (current()) this.updatePlayback('Buffering…'); };
        audio.onplaying = () => {
            if (!current()) return;
            clearTimeout(this.timeout);
            this.updatePlayback('On air');
        };
        if (local) {
            audio.loop = true;
            audio.onloadedmetadata = () => {
                if (current() && Number.isFinite(audio.duration) && audio.duration > 0) {
                    audio.currentTime = (Date.now() / 1000) % audio.duration;
                }
            };
            audio.ontimeupdate = () => {
                if (!current()) return;
                const cue = station.cues.findLast(([start]) => start <= audio.currentTime);
                if (cue && this.cue !== cue[1]) {
                    this.cue = cue[1];
                    this.updatePlayback();
                }
            };
        }
        this.updatePlayback('Tuning…');
        audio.volume = this.volume;
        audio.src = station.url;
        this.timeout = setTimeout(lost, 20000);
        audio.play().catch(lost);
    }
}
