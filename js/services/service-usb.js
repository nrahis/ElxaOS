class ServiceUsb {
    constructor(os) {
        this.os = os;
        this.fs = os.fileSystem;
        this.name = 'ElxaDOS USB';
        this.button = document.getElementById('serviceUsbIcon');
        this.button.addEventListener('click', () => this.showPort());
    }

    initialize() {
        const existing = Object.values(this.fs.root.children).find(entry => entry.serviceUsb);
        this.name = existing?.name || this.fs.uniqueName(this.fs.root, this.name);
        this.fs.usbConnected = !!existing && localStorage.getItem('elxaOS-usb-connected') === '1';
        this.updateIndicator();
    }

    get connected() {
        return !!this.fs.usbConnected;
    }

    updateIndicator() {
        this.button.classList.toggle('connected', this.connected);
        this.button.title = this.connected ? 'ElxaDOS USB connected' : 'ElxaDOS USB port';
    }

    seed() {
        const fs = this.fs;
        this.name = fs.uniqueName(fs.root, 'ElxaDOS USB');
        fs.createFolder(['root'], this.name);
        const path = ['root', this.name];
        fs.getFolder(path).serviceUsb = true;
        const contents = {
            'AUTOEXEC.BAT': 'REM Runs each time this USB boots.\nECHO Welcome to ElxaDOS.\nREM To start a game automatically, add SNAKE on a new line.',
            'README.TXT': 'ELXACORP FIELD SERVICE USB\n\nRestart and choose this stick from the F8 Boot Menu. Use Shift+B to change the permanent boot order.\n\nC: is the internal ElxaDrive. D: is this USB. Try DIR, EDIT HELLO.TXT, or MENU.\n\nOpen AUTOEXEC.BAT in Notepad or EDIT. Try ECHO Welcome back, boss or add SNAKE on its own line.\n\nTechnician memo: Pushing Cat has been removed from memory-upgrade duty. Packing foam does not count as additional RAM.\n  - Mr. Snake-e',
            'SNAKE.EXE': 'ElxaDOS built-in program: SNAKE'
        };
        for (const [name, content] of Object.entries(contents)) {
            fs.createFile(path, name, content, name.split('.').pop().toLowerCase());
        }
    }

    async setConnected(value) {
        if (this.changing) return false;
        if (this.connected === value) return true;
        this.changing = true;
        try {
            if (!this.fs.ready || !await this.fs.whenSaved()) throw new Error('Save the filesystem before changing media.');
            if (value && !this.fs.root.children[this.name]?.serviceUsb) {
                this.fs.usbConnected = true;
                this.seed();
                if (!await this.fs.whenSaved()) throw new Error('Could not save the USB files.');
            }
            localStorage.setItem('elxaOS-usb-connected', value ? '1' : '0');
            this.fs.usbConnected = value;
            this.updateIndicator();
            this.os.eventBus.emit('filesystem.changed', [['root', this.name]]);
            return true;
        } catch (error) {
            this.fs.usbConnected = !value;
            ElxaUI.showMessage(error.message, 'error');
            return false;
        } finally {
            this.changing = false;
        }
    }

    showPort() {
        const dialog = document.createElement('dialog');
        dialog.className = 'usb-port-dialog';
        dialog.setAttribute('aria-label', 'Elxa computer USB port');
        dialog.innerHTML = `<header>ElxaCorp <span>Front USB port</span></header>
            <div class="usb-hardware"><div class="usb-socket"></div>
            <button class="usb-stick" type="button"><i></i><b>ElxaDOS</b><small>FIELD SERVICE USB</small></button></div>
            <p class="usb-status" role="status"></p>
            <footer><button data-port="connect"></button><button data-port="restart">Restart…</button><button data-port="close">Close</button></footer>`;
        const update = () => {
            dialog.classList.toggle('connected', this.connected);
            const label = this.connected ? 'Eject USB' : 'Connect USB';
            dialog.querySelector('.usb-stick').setAttribute('aria-label', label);
            dialog.querySelector('[data-port=connect]').textContent = label;
            dialog.querySelector('.usb-status').textContent = this.connected ? 'Connected · Available in My Computer' : 'Disconnected · Port empty';
        };
        update();
        dialog.addEventListener('click', async event => {
            const btn = event.target.closest('button');
            if (!btn || this.changing) return;
            if (btn.dataset.port === 'close') dialog.close();
            else if (btn.dataset.port === 'restart') {
                if (confirm('Restart ElxaOS and open the boot menu? Save any open documents first.')) await this.restart(true);
            } else {
                await this.setConnected(!this.connected);
                update();
            }
        });
        dialog.addEventListener('close', () => dialog.remove(), { once: true });
        document.body.append(dialog);
        dialog.showModal();
    }

    async restart(openMenu = false) {
        if (!await this.fs.whenSaved()) return;
        await this.os.registry.forceSave();
        window.conversationHistoryManager?._flushSave();
        this.os.virusSystem.saveForReboot();
        if (openMenu) sessionStorage.setItem('elxaOS-once-boot-menu', '1');
        location.reload();
    }
}
