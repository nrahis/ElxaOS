// =======================================
// SSSTEAM INSTALLER — Themed Install/Uninstall Dialogs
// Handles game installation directly via installerService
// =======================================
window.SssteamInstaller = {

    // ===== MDI ICON HELPER =====
    _mdi: function(iconClass) {
        return '<span class="mdi ' + iconClass + ' elxa-icon-ui"></span>';
    },

    // ===== GAME-SPECIFIC INSTALL STEPS =====
    _installSteps: {
        snake_game: [
            { text: 'Hatching snake eggs...', mdi: 'mdi-egg-easter' },
            { text: 'Teaching snake to slither...', mdi: 'mdi-sine-wave' },
            { text: 'Scattering delicious food pellets...', mdi: 'mdi-food-apple' },
            { text: 'Calibrating growth hormones...', mdi: 'mdi-ruler' },
            { text: 'Building the arena walls...', mdi: 'mdi-wall' },
            { text: 'Polishing high score table...', mdi: 'mdi-trophy' }
        ],
        target_game: [
            { text: 'Sharpening your aim...', mdi: 'mdi-target' },
            { text: 'Scattering targets across the field...', mdi: 'mdi-flare' },
            { text: 'Winding the countdown clock...', mdi: 'mdi-timer-outline' },
            { text: 'Loading satisfying click sounds...', mdi: 'mdi-volume-high' },
            { text: 'Setting difficulty curve...', mdi: 'mdi-chart-line' }
        ],
        mail_room_mayhem: [
            { text: 'Sorting incoming mail...', mdi: 'mdi-email-multiple' },
            { text: 'Setting up department bins...', mdi: 'mdi-folder-multiple' },
            { text: 'Locating Pushing Cat...', mdi: 'mdi-cat' },
            { text: 'Stacking unread memos...', mdi: 'mdi-note-multiple' },
            { text: 'Training keyboard reflexes...', mdi: 'mdi-keyboard' },
            { text: 'Warning: cat detected near mail room...', mdi: 'mdi-alert' }
        ],
        sussy_cat_game: [
            { text: 'Hiding in the Sussy Lair...', mdi: 'mdi-eye-off' },
            { text: 'Plotting devious plans...', mdi: 'mdi-clipboard-list' },
            { text: 'Concealing stolen items...', mdi: 'mdi-package-variant-closed' },
            { text: 'Calibrating sus-detector...', mdi: 'mdi-radar' },
            { text: 'Scoping out all four rooms...', mdi: 'mdi-home-search' },
            { text: 'Pushing Cat is ready for mischief...', mdi: 'mdi-cat' }
        ],
        snake_deluxe: [
            { text: 'Pressing CEO Snake-E\'s suit...', mdi: 'mdi-hanger' },
            { text: 'Polishing the boardroom table...', mdi: 'mdi-auto-fix' },
            { text: 'Inflating corporate jargon database...', mdi: 'mdi-chart-bar' },
            { text: 'Scheduling executive lunch meetings...', mdi: 'mdi-silverware-fork-knife' },
            { text: 'Loading premium snake physics...', mdi: 'mdi-office-building' },
            { text: 'Filing expense report for game...', mdi: 'mdi-receipt' }
        ],
        chess: [
            { text: 'Carving the chess pieces...', mdi: 'mdi-chess-pawn' },
            { text: 'Polishing the crown jewels...', mdi: 'mdi-crown' },
            { text: 'Teaching AI to overthink moves...', mdi: 'mdi-head-cog' },
            { text: 'Painting the board squares...', mdi: 'mdi-palette' },
            { text: 'Loading opening book strategies...', mdi: 'mdi-book-open-variant' },
            { text: 'Positioning the pawns...', mdi: 'mdi-chess-king' }
        ],
        _default: [
            { text: 'Unpacking game files...', mdi: 'mdi-package-down' },
            { text: 'Loading textures and sprites...', mdi: 'mdi-image' },
            { text: 'Compiling game shaders...', mdi: 'mdi-cog' },
            { text: 'Optimizing for your system...', mdi: 'mdi-wrench' },
            { text: 'Registering with ElxaOS...', mdi: 'mdi-clipboard-check' },
            { text: 'Creating desktop shortcut...', mdi: 'mdi-monitor' }
        ]
    },

    _uninstallSteps: [
        { text: 'Saving your high scores...', mdi: 'mdi-content-save' },
        { text: 'Removing game files...', mdi: 'mdi-delete' },
        { text: 'Cleaning up registry...', mdi: 'mdi-broom' },
        { text: 'Removing desktop shortcut...', mdi: 'mdi-link-off' },
        { text: 'Freeing disk space...', mdi: 'mdi-harddisk' }
    ],

    _getSteps: function(gameType) {
        return this._installSteps[gameType] || this._installSteps._default;
    },

    install(game) {
        if (SssteamStore.isInstalled(game.id)) {
            ElxaUI.showMessage(game.name + ' is already installed.', 'info');
            return;
        }
        this.open(game, false);
    },

    uninstall(game) {
        if (SssteamStore.isInstalled(game.id)) this.open(game, true);
    },

    open(game, removing) {
        const root = document.querySelector('.sssteam-root');
        if (!root || root.querySelector('.sst-inst-dialog')) return;
        const dialog = document.createElement('dialog');
        dialog.className = 'sst-inst-dialog';
        dialog.setAttribute('aria-labelledby', 'sstInstTitle');
        const action = removing ? 'Uninstall' : 'Install';
        dialog.innerHTML = `
            <div class="sst-inst-chrome"><b>SSSTEAM</b><span>Library</span>
                <button type="button" class="sst-inst-close" aria-label="Close">×</button>
            </div>
            <div class="sst-inst-banner">
                <img class="sst-inst-cover" src="${game.screenshots?.[1]?.src || game.screenshots?.[0]?.src || game.heroImage || game.cardImage}" alt="">
                <div class="sst-inst-heading"><span class="sst-inst-icon">${game.icon}</span>
                    <div><h2 id="sstInstTitle">${game.name}</h2><span>${game.author}</span></div>
                </div>
            </div>
            <div class="sst-inst-panel">
                <h3>${removing ? 'Uninstall game' : 'Install game'}</h3>
                ${removing ? '<p>Remove this game from your computer? Your saves and high scores will be kept.</p>' :
                    `<dl><div><dt>Space required</dt><dd>${game.sysReqs.disk}</dd></div>
                         <div><dt>Version</dt><dd>${game.installerData.version}</dd></div>
                         <div><dt>Shortcut</dt><dd>ElxaOS Desktop</dd></div></dl>`}
            </div>
            <div class="sst-inst-actions"><button class="sst-client-btn sst-secondary" data-close>Cancel</button>
                <button class="sst-client-btn" data-start>${action}</button></div>`;
        root.append(dialog);
        dialog.addEventListener('close', () => dialog.remove(), { once: true });
        dialog.addEventListener('click', event => {
            if (dialog.dataset.busy) return;
            if (event.target.closest('[data-close], .sst-inst-close')) dialog.close();
            if (event.target.closest('[data-start]')) this.run(dialog, game, removing);
            if (event.target.closest('[data-play]')) {
                dialog.close();
                SssteamStore.playGame(game.id);
            }
        });
        dialog.addEventListener('cancel', event => {
            if (dialog.dataset.busy) event.preventDefault();
        });
        dialog.showModal();
        dialog.querySelector(removing ? '[data-close]' : '[data-start]').focus();
    },

    async run(dialog, game, removing) {
        dialog.dataset.busy = 'true';
        const close = dialog.querySelector('.sst-inst-close');
        close.disabled = true;
        const panel = dialog.querySelector('.sst-inst-panel');
        const actions = dialog.querySelector('.sst-inst-actions');
        actions.hidden = true;
        const steps = removing ? this._uninstallSteps : this._getSteps(game.installerData.gameData.type);
        panel.innerHTML = `<h3>${removing ? 'Uninstalling' : 'Installing'} game</h3>
            <div class="sst-transfer"><progress value="0" max="${steps.length + 1}" aria-label="Progress"></progress><b>0%</b></div>
            <p class="sst-transfer-step" role="status"></p>`;
        const progress = panel.querySelector('progress');
        const percent = panel.querySelector('b');
        const status = panel.querySelector('p');
        for (const [index, step] of steps.entries()) {
            if (!dialog.isConnected) return;
            progress.value = index + 1;
            percent.textContent = Math.round(100 * progress.value / progress.max) + '%';
            status.innerHTML = this._mdi(step.mdi) + ' ' + step.text;
            await new Promise(resolve => setTimeout(resolve, 520));
        }
        if (!dialog.isConnected) return;
        let success = false;
        let error = 'The installer service could not finish. Please try again.';
        try {
            const service = typeof elxaOS !== 'undefined' && elxaOS.installerService;
            if (removing) {
                const program = SssteamStore.installedProgram(game);
                success = program && await service.removeInstalledPrograms(new Set([program.id]));
            } else if (game.price && !elxaOS.inventoryService?.getGameLicense(game.installerData.id)) {
                error = 'This game needs a license in your library.';
            } else {
                success = await service.installProgram(game.installerData);
            }
        } catch (cause) {
            console.error('[Sssteam] Installer error:', cause);
        }
        if (!dialog.isConnected) return;
        delete dialog.dataset.busy;
        close.disabled = false;
        actions.hidden = false;
        const title = success ? (removing ? 'Uninstalled' : 'Ready to play') : (removing ? 'Uninstall failed' : 'Installation failed');
        const message = success ? (removing ? 'The game has been removed from this computer.' : 'Installation complete. Your desktop shortcut is ready.') : error;
        panel.innerHTML = `<h3>${title}</h3><p role="status">${message}</p>`;
        actions.innerHTML = '<button class="sst-client-btn sst-secondary" data-close>Close</button>' +
            (success && !removing ? '<button class="sst-client-btn sst-positive" data-play>Play now</button>' : '');
        SssteamStore.refreshGame(game);
        (actions.querySelector('[data-play]') || actions.querySelector('[data-close]')).focus();
    }
};
