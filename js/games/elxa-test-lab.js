class ElxaTestLab {
    constructor(windowManager) { this.wm = windowManager; }

    launch() {
        const id = 'elxa-test-lab';
        if (this.wm.windows.has(id)) {
            this.wm.showWindow(id);
            this.wm.focusWindow(id);
            return id;
        }
        const win = this.wm.createWindow(id, 'Elxa Test Lab', '<section class="etl"><header><h2>Elxa Test Lab</h2><span class="etl-status" role="status">Opening workshop…</span></header></section>', {
            width: '774px', height: '560px', x: '92px', y: '52px'
        });
        const onClose = event => {
            if (event.id !== id) return;
            elxaOS.eventBus.off('window.closed', onClose);
            this.session?.close();
        };
        elxaOS.eventBus.on('window.closed', onClose);
        Promise.all([
            SimpleGame.loadResource('js/libs/matter-0.20.0.min.js'),
            SimpleGame.loadResource('js/games/elxa-test-lab-art.js'),
            SimpleGame.loadResource('js/games/elxa-test-lab-props.js'),
            SimpleGame.loadResource('js/games/elxa-test-lab-machines.js'),
            SimpleGame.loadResource('js/games/elxa-test-lab-damage.js'),
            SimpleGame.loadResource('js/games/elxa-test-lab-session.js')
        ]).then(() => {
            if (win.isConnected) this.session = new ElxaTestLabSession(win);
        }).catch(error => {
            win.querySelector('.etl-status').textContent = 'Workshop could not open. Close it and try again.';
            console.error('Elxa Test Lab:', error);
        });
        return id;
    }
}

