class BiosPost {
    static fanSpeed(profile, failed) {
        return failed ? 0 : { Quiet: 900, Balanced: 1500, Performance: 2400 }[profile];
    }

    // Use the firmware speaker for POST independently of the OS startup chime.
    playTones(count) {
        try {
            this.audio ??= new (window.AudioContext || window.webkitAudioContext)();
            const audio = this.audio;
            if (audio.state !== 'running') {
                if (!navigator.userActivation?.hasBeenActive) return false;
                audio.resume().catch(() => {});
            }
            for (let i = 0; i < count; i++) {
                const start = audio.currentTime + i * 0.23;
                const duration = count === 1 ? 0.45 : 0.12;
                const tone = audio.createOscillator();
                const gain = audio.createGain();
                tone.frequency.value = 800;
                tone.connect(gain);
                gain.connect(audio.destination);
                gain.gain.setValueAtTime(0, start);
                gain.gain.linearRampToValueAtTime(0.14, start + 0.008);
                gain.gain.linearRampToValueAtTime(0, start + duration);
                tone.start(start);
                tone.stop(start + duration);
                tone.onended = () => { tone.disconnect(); gain.disconnect(); };
            }
            return true;
        } catch {
            return false;
        }
    }

    soundPendingWarning() {
        if (this.pendingBeep && this.playTones(3)) this.pendingBeep = false;
    }

    check(settings, onContinue, onSetup) {
        this.keys?.abort();
        this.pendingBeep = settings.fanFailed && settings.soundEnabled;
        if (!settings.fanFailed) return false;
        this.soundPendingWarning();
        const screen = document.getElementById('bootScreen');
        if (!settings.haltOnWarnings) {
            const notice = document.createElement('p');
            notice.textContent = 'POST 0511 · CPU cooling warning · Halt on warnings disabled';
            screen.querySelector('.boot-content').prepend(notice);
            return false;
        }

        screen.innerHTML = `<section class="boot-chooser" aria-labelledby="postWarning">
            <h1 id="postWarning" tabindex="-1">POST 0511 · Hardware warning</h1>
            <p>Cooling monitor outside operating range. Inspect CPU_FAN in BIOS Diagnostics.</p>
            <p>Speaker code: three short beeps${settings.soundEnabled ? '' : ' (sound disabled in BIOS)'}.</p>
            <button data-post="setup">Shift+B · Open BIOS Diagnostics</button>
            <button data-post="continue">F1 · Continue this boot</button>
            <button data-post="replay" ${settings.soundEnabled ? '' : 'disabled'}>Replay beep code</button>
        </section>`;
        screen.querySelector('h1').focus();
        this.keys = new AbortController();
        const options = { signal: this.keys.signal };
        const act = action => {
            if (action === 'replay') {
                this.pendingBeep = !this.playTones(3);
                return;
            }
            this.keys.abort();
            this.soundPendingWarning();
            if (action === 'setup') onSetup();
            else onContinue();
        };
        screen.addEventListener('click', event => {
            const button = event.target.closest('button[data-post]');
            if (button && !button.disabled) act(button.dataset.post);
        }, options);
        document.addEventListener('keydown', event => {
            if (event.key === 'F1' || (event.shiftKey && event.key.toLowerCase() === 'b')) {
                event.preventDefault();
                if (!event.repeat) act(event.key === 'F1' ? 'continue' : 'setup');
            }
        }, options);
        return true;
    }
}
