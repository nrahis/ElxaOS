// =================================
// ENHANCED SHUTDOWN SYSTEM - ElxaOS Shutdown with Sound & Power Button
// =================================

class ShutdownManager {
    static actions = {
        logout: {label: 'Log out', detail: 'Return to the sign-in screen.', phase: 'Logging out', icon: 'M11 4H5v16h6M10 12h11m-4-4 4 4-4 4'},
        restart: {label: 'Restart', detail: 'Close apps and start ElxaOS again.', phase: 'Restarting', icon: 'M20 4v6h-6M19 10a7.5 7.5 0 1 0 .2 5'},
        shutdown: {label: 'Shut down', detail: 'Close apps and turn off ElxaOS.', phase: 'Shutting down', icon: 'M12 3v9M6.6 5.9a8 8 0 1 0 10.8 0'}
    };

    constructor(os) {
        this.os = os;
        this.shutdownSoundEnabled = true;
    }

    // Play shutdown sound
    async playShutdownSound(patch) {
        if (!this.shutdownSoundEnabled || this.os.bootSystem?.biosSettings.soundEnabled === false) {
            console.log('🔇 Shutdown sound disabled');
            return;
        }

        try {
            if (MelodySound.playEvent('shutdown', patch)) return;
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Create a gentle descending shutdown sound (opposite of startup)
            const notes = [
                { freq: 1046.50, start: 0.0, duration: 0.4 },    // C6
                { freq: 783.99, start: 0.3, duration: 0.4 },     // G5
                { freq: 659.25, start: 0.6, duration: 0.4 },     // E5
                { freq: 523.25, start: 0.9, duration: 0.6 }      // C5
            ];

            const masterGain = audioContext.createGain();
            masterGain.connect(audioContext.destination);
            masterGain.gain.setValueAtTime(0.25, audioContext.currentTime);

            notes.forEach(note => {
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(masterGain);
                
                oscillator.frequency.setValueAtTime(note.freq, audioContext.currentTime);
                oscillator.type = 'sine';
                
                // Smooth attack and release
                gainNode.gain.setValueAtTime(0, audioContext.currentTime + note.start);
                gainNode.gain.linearRampToValueAtTime(0.7, audioContext.currentTime + note.start + 0.05);
                gainNode.gain.setValueAtTime(0.7, audioContext.currentTime + note.start + note.duration - 0.15);
                gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + note.start + note.duration);
                
                oscillator.start(audioContext.currentTime + note.start);
                oscillator.stop(audioContext.currentTime + note.start + note.duration);
            });

            console.log('🔊 ElxaOS shutdown sound played');
            
        } catch (error) {
            console.warn('⚠️ Could not play shutdown sound:', error);
        }
    }

    open(action) {
        if (this.dialog?.open) return;
        const dialog = this.dialog = document.createElement('dialog');
        dialog.className = 'session-screen';
        dialog.setAttribute('aria-labelledby','sessionTitle');
        dialog.innerHTML = `<header><div class="build-label"><span class="version-text"></span><small class="build-text"></small></div></header>
            <div class="center"></div>`;
        this.os.loginService.fillVersionLabel(dialog);
        document.body.append(dialog);
        this.panel = dialog.querySelector('.center');
        this.fromMenu = !action;
        this.busy = false;
        dialog.oncancel = event => {
            event.preventDefault();
            if (!this.busy) this.back();
        };
        dialog.onclose = () => dialog.remove();
        if (action) this.confirm(action);
        else this.menu();
        dialog.showModal();
    }

    back() {
        if (this.action && this.fromMenu) this.menu();
        else this.dialog.close();
    }

    card(title, content, footer) {
        this.panel.innerHTML = `<section class="card"><div class="card-main"><h1 id="sessionTitle">${title}</h1>${content}</div>
            <div class="card-foot"><button class="btn" data-cancel>Cancel</button>${footer}</div></section>`;
        this.panel.querySelector('[data-cancel]').onclick = () => this.back();
    }

    menu() {
        this.action = null;
        const actions = Object.entries(ShutdownManager.actions).filter(([key]) => key !== 'logout' || this.os.loginService.isLoggedIn);
        const choices = actions.map(([key, item]) => `<button class="power-choice" data-power="${key}">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${item.icon}"/></svg>
            <span>${item.label}<small>${item.detail}</small></span></button>`).join('');
        this.card('Power options','<div class="power-list">' + choices + '</div>','');
        for (const button of this.panel.querySelectorAll('[data-power]')) {
            button.onclick = () => this.confirm(button.dataset.power);
        }
        this.panel.querySelector('[data-power]').focus();
    }

    confirm(action) {
        this.action = action;
        const {label} = ShutdownManager.actions[action];
        this.card(label + '?', '<p>Save your work before you continue.</p>', `<button class="btn primary" data-confirm>${label}</button>`);
        this.panel.querySelector('[data-confirm]').onclick = () => this.perform(action);
        this.panel.querySelector('[data-cancel]').focus();
    }

    phase(title, content = '<span class="ring" aria-hidden="true"></span>', controls = '') {
        this.panel.innerHTML = `<div class="phase">${content}<h1 id="sessionTitle" tabindex="-1">${title}</h1>${controls}</div>`;
        this.panel.querySelector('h1').focus();
    }

    async perform(action) {
        if (this.busy) return;
        this.busy = true;
        this.phase(ShutdownManager.actions[action].phase + '…');
        try {
            if (!await this.os.fileSystem.whenSaved()) throw new Error('There are unsaved filesystem changes.');
            window.conversationHistoryManager?._flushSave();
            await this.os.registry.forceSave();
        } catch (err) {
            this.busy = false;
            this.card('Couldn’t finish ' + ShutdownManager.actions[action].label.toLowerCase(), '<p role="alert"></p>', '');
            this.panel.querySelector('p').textContent = err.message || 'Your changes could not be saved.';
            this.panel.querySelector('[data-cancel]').focus();
            return;
        }
        if (action !== 'logout') {
            this.os.eventBus.emit('system.shutdownConfirmed');
            this.os.batteryService.stopBatteryDrain();
            this.os.loginService.hideDesktop();
            this.os.loginService.hideLoginScreen();
        }
        if (action === 'shutdown') this.playShutdownSound();
        await new Promise(resolve => setTimeout(resolve,action === 'shutdown' ? 1500 : 750));
        if (action === 'logout') {
            this.dialog.close();
            this.os.loginService.finishLogout();
        } else if (action === 'restart') {
            location.reload();
        } else {
            this.phase('Ready to power off','', '<p>It’s now safe to turn off your computer.</p><button class="iconbtn">Power off</button>');
            this.panel.querySelector('button').onclick = () => {
                MelodySound.stopEvent();
                this.phase('Powered off','', '<button class="iconbtn">Start ElxaOS</button>');
                this.panel.querySelector('button').onclick = () => location.reload();
            };
        }
    }
}
