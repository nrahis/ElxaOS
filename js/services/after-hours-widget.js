class AfterHoursWidget {
    constructor() {
        this.id = this.appId = 'after-hours';
        this.name = 'Snakesia After Hours';
        this.description = 'Play the radio and tune stations from your desktop.';
        this.icon = 'mdi-radio';
        this.sizes = ['small', 'medium'];
        this.defaultSize = 'medium';
    }

    render() {
        const radio = elxaOS.afterHours;
        radio.loadProfile();
        const root = document.createElement('section');
        root.className = 'ah-mini';
        root.innerHTML = `
            <div class="ah-mini-screen">
                <strong class="ah-mini-dial"></strong>
                <div class="ah-scale" aria-hidden="true"><i></i></div>
                <div class="ah-mini-status" role="status"></div>
                <div class="ah-mini-cue"></div>
            </div>
            <select aria-label="Radio station"></select>
            <div class="ah-mini-transport">
                <button type="button" data-step="-1" aria-label="Previous station" title="Previous station">◀</button>
                <button type="button" class="ah-mini-power"></button>
                <button type="button" data-step="1" aria-label="Next station" title="Next station">▶</button>
            </div>
            <div class="ah-mini-bottom">
                <label>Vol <input type="range" aria-label="Radio volume" min="0" max="100"></label>
                <button type="button" class="ah-mini-open" title="Open Snakesia After Hours">Open ↗</button>
            </div>`;
        const picker = root.querySelector('select');
        const tune = option => radio.select(option.parentElement.dataset.band, option.value);
        picker.onchange = () => tune(picker.selectedOptions[0]);
        for (const button of root.querySelectorAll('[data-step]')) {
            button.onclick = () => {
                const selected = picker.selectedOptions[0];
                const band = [...selected.parentElement.children];
                tune(band[(band.indexOf(selected) + Number(button.dataset.step) + band.length) % band.length]);
            };
        }
        root.querySelector('.ah-mini-power').onclick = () => radio.togglePower();
        root.querySelector('input').oninput = e => radio.setVolume(Number(e.target.value) / 100);
        root.querySelector('.ah-mini-open').onclick = () => radio.launch();
        this.update(root);
        return root;
    }

    update(root) {
        const radio = elxaOS.afterHours;
        const station = radio.current;
        const local = radio.band === 'local';
        const picker = root.querySelector('select');
        if (!picker.length || this.presets !== radio.custom) {
            this.presets = radio.custom;
            picker.replaceChildren();
            for (const [band, label, list] of [
                ['local', 'Local FM', AfterHoursRadio.localStations],
                ['long', 'Long Distance', radio.stations]
            ]) {
                const group = document.createElement('optgroup');
                group.dataset.band = band;
                group.label = label;
                for (const preset of list) group.append(new Option(preset.name, preset.id));
                picker.append(group);
            }
        }
        picker.value = station.id;
        picker.title = station.name;
        const presets = picker.selectedOptions[0].parentElement.children;
        const index = [...presets].indexOf(picker.selectedOptions[0]);
        root.querySelector('.ah-mini-dial').textContent = local ? station.frequency + ' FM' : 'Preset ' + (index + 1);
        const needle = local ? (station.frequency - 88) * 5 : 4 + 92 * index / Math.max(1, presets.length - 1);
        root.querySelector('.ah-scale i').style.left = needle + '%';
        root.querySelector('.ah-mini-status').textContent = station.embed && radio.powered ? 'Use the player in After Hours' : radio.status;
        root.querySelector('.ah-mini-cue').textContent = radio.cue;
        root.querySelector('.ah-mini-power').textContent = radio.powered ? 'Stop' : 'Play';
        const volume = root.querySelector('input');
        volume.value = Math.round(radio.volume * 100);
        volume.disabled = !!station.embed;
    }

    subscribe(instance) {
        const update = () => {
            const root = document.getElementById(instance.instanceId)?.querySelector('.ah-mini');
            if (root) this.update(root);
        };
        elxaOS.eventBus.on('afterHours.changed', update);
        return () => {
            elxaOS.eventBus.off('afterHours.changed', update);
            if (!elxaOS.afterHours.ui) elxaOS.afterHours.stop('Power off');
            this.presets = null;
        };
    }
}
