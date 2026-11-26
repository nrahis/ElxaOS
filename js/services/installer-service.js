// =================================
// INSTALLER SERVICE - Handle .abby files and program installation (FIXED VERSION)
// =================================
class InstallerService {
    constructor(eventBus, fileSystem, windowManager, osInstance = null, registry = null) {
        this.eventBus = eventBus;
        this.fileSystem = fileSystem;
        this.windowManager = windowManager;
        this.osInstance = osInstance; // Store reference to OS instance
        this.registry = registry;
        this.installedPrograms = new Map();
        this._ready = false;
        this.setupEventHandlers();
        this._setupUserListeners();
    }

    _setupUserListeners() {
        // Load per-user installed programs on login
        this.eventBus.on('registry.userLoaded', async () => {
            await this._loadFromRegistry();
        });

        // Clear runtime state on logout
        this.eventBus.on('login.logout', () => {
            this.installedPrograms.clear();
            this._ready = false;
            // Unregister all installed programs from the OS
            const os = this.osInstance || (typeof elxaOS !== 'undefined' ? elxaOS : null);
            if (os && os.installedPrograms) {
                os.installedPrograms = {};
            }
        });
    }

    /**
     * Called during ElxaOS asyncInit. If a user is already logged in
     * (session restore), load their installed programs.
     */
    async init() {
        if (this.registry && this.registry.isLoggedIn()) {
            await this._loadFromRegistry();
        }
        console.log('\ud83d\udce6 InstallerService ready');
    }

    setupEventHandlers() {
        // Listen for .abby file opens
        this.eventBus.on('installer.run', (data) => {
            this.runInstaller(data.filename, data.path);
        });

        // Listen for uninstall requests
        this.eventBus.on('program.uninstall', (data) => {
            this.uninstallProgram(data.programId);
        });
    }

    async runInstaller(filename, filePath) {
        // Get the .abby file content
        const abbyFile = this.fileSystem.getFile(filePath, filename);
        if (!abbyFile) {
            this.showMessage('Installation file not found!', 'error');
            return;
        }

        try {
            // Parse the .abby file (it should contain JSON with installation info)
            const installData = JSON.parse(abbyFile.content);
            console.log('Installing program:', installData);

            // Show installation dialog and wait for completion
            const result = await this.showInstallationDialog(installData, filename);
            console.log('Installation dialog result:', result);
        } catch (error) {
            console.error('Failed to parse installation file:', error);
            this.showMessage('Invalid installation file!', 'error');
        }
    }

    showInstallationDialog(installData, filename) {
        return new Promise((resolve) => {
            const dialog = document.createElement('div');
            dialog.className = 'system-dialog installer-dialog';
            
            // Force proper sizing with important styles
            dialog.style.setProperty('max-height', '90vh', 'important');
            dialog.style.setProperty('overflow-y', 'auto', 'important');
            dialog.style.setProperty('min-width', '450px', 'important');
            dialog.style.setProperty('max-width', '600px', 'important');
            dialog.style.setProperty('height', 'auto', 'important');
            
            dialog.innerHTML = `
                <div class="dialog-content">
                    <div class="dialog-header">
                        <div class="dialog-title">📦 ElxaOS Installer</div>
                        <div class="dialog-close">×</div>
                    </div>
                    <div class="dialog-body installer-body" style="min-height: 200px; max-height: none; overflow-y: visible;">
                        <div class="install-header">
                            <div class="install-icon">${installData.icon || '🎮'}</div>
                            <div class="install-info">
                                <h3 class="program-name">${installData.name || 'Unknown Program'}</h3>
                                <p class="program-description">${installData.description || 'A fun program for ElxaOS!'}</p>
                                <div class="program-details">
                                    <div class="detail-item">
                                        <strong>Version:</strong> ${installData.version || '1.0'}
                                    </div>
                                    <div class="detail-item">
                                        <strong>Size:</strong> ${this.formatFileSize(filename.length * 100)} 
                                    </div>
                                    <div class="detail-item">
                                        <strong>Author:</strong> ${installData.author || 'ElxaOS Games'}
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <div class="install-progress-container" style="display: none;">
                            <div class="install-status">Installing...</div>
                            <div class="progress-bar">
                                <div class="progress-fill"></div>
                            </div>
                            <div class="install-step"></div>
                        </div>
                        
                        <div class="install-actions">
                            <button class="install-btn">🚀 Install Game!</button>
                            <button class="cancel-btn">❌ Cancel</button>
                        </div>
                        
                        <div class="install-complete" style="display: none;">
                            <div class="success-message" style="text-align: center; padding: 20px;">
                                <div class="success-icon" style="font-size: 48px; margin-bottom: 12px;">🎉</div>
                                <h3 style="color: #008800; margin: 0 0 8px 0; font-size: 16px;">Installation Complete!</h3>
                                <p style="margin: 4px 0; font-size: 12px;">${installData.name} has been installed successfully!</p>
                                <p style="margin: 4px 0 16px 0; font-size: 12px;">You can now find it on your Desktop.</p>
                                <button class="finish-btn" style="background: linear-gradient(to bottom, #4CAF50, #45a049); border: 2px outset #4CAF50; padding: 8px 20px; font-size: 12px; font-weight: bold; color: white; cursor: pointer; border-radius: 4px;">✨ Finish</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Add dialog to DOM first
            document.body.appendChild(dialog);
            
            // Now get references to elements (they exist in DOM now)
            const installBtn = dialog.querySelector('.install-btn');
            const cancelBtn = dialog.querySelector('.cancel-btn');
            const finishBtn = dialog.querySelector('.finish-btn');
            const closeBtn = dialog.querySelector('.dialog-close');
            const progressContainer = dialog.querySelector('.install-progress-container');
            const installActions = dialog.querySelector('.install-actions');
            const installComplete = dialog.querySelector('.install-complete');

            // Cleanup function to ensure dialog is removed and promise resolves
            const cleanup = (result) => {
                console.log('Installer cleanup called with result:', result);
                if (dialog.parentNode) {
                    dialog.remove();
                }
                resolve(result);
            };

            // Handle close button (X)
            closeBtn.addEventListener('click', () => {
                console.log('Close (X) button clicked');
                cleanup(false);
            });

            // Handle install button
            installBtn.addEventListener('click', async () => {
                console.log('Install button clicked');
                try {
                    // Hide install actions, show progress
                    installActions.style.display = 'none';
                    progressContainer.style.display = 'block';
                    
                    // Simulate installation with cute steps
                    await this.simulateInstallation(dialog, installData);
                    
                    // Actually install the program
                    const success = await this.installProgram(installData);
                    
                    if (success) {
                        console.log('Installation successful, showing completion screen');
                        // Show completion
                        progressContainer.style.display = 'none';
                        installComplete.style.display = 'block';
                        
                        // Force dialog to resize properly
                        const dialogBody = dialog.querySelector('.dialog-body');
                        dialog.style.setProperty('height', 'auto', 'important');
                        dialog.style.setProperty('max-height', '90vh', 'important');
                        dialogBody.style.setProperty('height', 'auto', 'important');
                        dialogBody.style.setProperty('max-height', 'none', 'important');
                        
                        // Force reflow
                        dialog.offsetHeight;
                        
                        console.log('Dialog height after success:', dialog.offsetHeight);
                        console.log('Dialog body height after success:', dialogBody.offsetHeight);
                        
                        // Auto-close after 10 seconds as failsafe
                        setTimeout(() => {
                            console.log('Auto-closing installer dialog after 10 seconds');
                            cleanup(true);
                        }, 10000);
                        
                        // Note: Don't resolve here, wait for finish button
                    } else {
                        console.log('Installation failed');
                        this.showMessage('Installation failed!', 'error');
                        cleanup(false);
                    }
                } catch (error) {
                    console.error('Error during installation:', error);
                    this.showMessage('Installation error: ' + error.message, 'error');
                    cleanup(false);
                }
            });

            // Handle cancel button
            cancelBtn.addEventListener('click', () => {
                console.log('Cancel button clicked');
                cleanup(false);
            });

            // Handle finish button
            finishBtn.addEventListener('click', () => {
                console.log('Finish button clicked');
                cleanup(true);
            });

            // Add ESC key handler for emergency exit
            const handleKeydown = (e) => {
                if (e.key === 'Escape') {
                    console.log('ESC pressed, closing installer');
                    document.removeEventListener('keydown', handleKeydown);
                    cleanup(false);
                }
            };
            document.addEventListener('keydown', handleKeydown);

            // Add timeout as failsafe (30 seconds)
            const timeoutId = setTimeout(() => {
                console.warn('Installer dialog timeout - force closing');
                document.removeEventListener('keydown', handleKeydown);
                cleanup(false);
            }, 30000);

            // Clear timeout when dialog resolves normally
            const originalResolve = resolve;
            resolve = (result) => {
                clearTimeout(timeoutId);
                document.removeEventListener('keydown', handleKeydown);
                originalResolve(result);
            };
        });
    }

    async simulateInstallation(dialog, installData) {
        const progressFill = dialog.querySelector('.progress-fill');
        const stepElement = dialog.querySelector('.install-step');
        
        const steps = [
            'Checking system requirements...',
            'Preparing installation files...',
            'Creating desktop shortcut...',
            'Registering program...',
            'Finalizing installation...'
        ];

        for (let i = 0; i < steps.length; i++) {
            stepElement.textContent = steps[i];
            const progress = ((i + 1) / steps.length) * 100;
            progressFill.style.width = progress + '%';
            
            // Wait a bit for dramatic effect
            await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 400));
        }
    }

    async installProgram(installData) {
        try {
            // Generate a unique program ID
            const programId = `installed_${installData.id || installData.name.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`;
            
            // Store program data
            const programInfo = {
                id: programId,
                name: installData.name,
                description: installData.description,
                icon: (typeof ElxaIcons !== 'undefined' && ElxaIcons.programs[installData.id])
                    ? ElxaIcons.render(installData.id, 'desktop')
                    : (installData.icon || '🎮'),
                version: installData.version || '1.0',
                author: installData.author || 'ElxaOS Games',
                source: installData.source || null,
                installDate: new Date(),
                gameData: installData.gameData || {}
            };

            // Add to installed programs
            this.installedPrograms.set(programId, programInfo);
            await this.saveInstalledPrograms();

            // Create a shortcut file in the Desktop folder instead of directly creating DOM
            const shortcutContent = JSON.stringify({
                type: 'program_shortcut',
                programId: programId,
                programInfo: programInfo
            });

            // Create the shortcut file in Desktop folder
            this.fileSystem.createFile(['root', 'Desktop'], `${installData.name}.lnk`, shortcutContent, 'lnk');

            // Register the program with the system
            this.registerProgram(programInfo);

            // Trigger desktop refresh so the icon appears
            this.eventBus.emit('desktop.changed');

            // Place the new icon in a free grid position
            setTimeout(() => {
                if (elxaOS.desktop && elxaOS.desktop.findFreePosition) {
                    const pos = elxaOS.desktop.findFreePosition();
                    const iconKey = programInfo.name; // .lnk files use display name as data-file
                    elxaOS.desktop.iconPositions.set(iconKey + '.lnk', pos);
                    elxaOS.desktop.saveIconPositions();
                    elxaOS.desktop.applyIconPositions();
                }
            }, 200);

            this.showMessage(`${installData.name} installed successfully!`, 'success');
            return true;
        } catch (error) {
            console.error('Installation error:', error);
            return false;
        }
    }

    createDesktopIcon(programInfo) {
        const desktopIcons = document.getElementById('desktopIcons');
        if (!desktopIcons) return;

        // Check if icon already exists
        if (desktopIcons.querySelector(`[data-program="${programInfo.id}"]`)) {
            return; // Don't create duplicate
        }

        const iconElement = document.createElement('div');
        iconElement.className = 'desktop-icon installed-program';
        iconElement.dataset.program = programInfo.id;
        iconElement.dataset.installed = 'true';
        
        iconElement.innerHTML = `
            <div class="desktop-icon-image">${programInfo.icon}</div>
            <div class="desktop-icon-label">${programInfo.name}</div>
        `;

        desktopIcons.appendChild(iconElement);
        
        // Trigger desktop refresh
        this.eventBus.emit('desktop.changed');
    }

    registerProgram(programInfo) {
        // Register the program so it can be launched
        const os = this.osInstance || elxaOS; // Use instance if available, fallback to global
        if (os) {
            if (!os.installedPrograms) {
                os.installedPrograms = {};
            }
            os.installedPrograms[programInfo.id] = programInfo;
        }
    }

    async uninstallProgram(programId) {
        const programInfo = this.installedPrograms.get(programId);
        if (!programInfo) {
            this.showMessage('Program not found!', 'error');
            return;
        }

        // Show confirmation dialog
        const confirmed = confirm(`Are you sure you want to uninstall ${programInfo.name}?`);
        if (!confirmed) return;

        if (await this.removeInstalledPrograms(new Set([programId]))) {
            this.showMessage(`${programInfo.name} has been uninstalled.`, 'success');
        } else {
            this.showMessage('Could not finish uninstalling the program.', 'error');
        }
    }

    async removeInstalledPrograms(programIds) {
        if (!programIds.size) return false;
        const desktop = ['root', 'Desktop'];
        for (const file of this.fileSystem.listContents(desktop)) {
            if (file.type !== 'file' || !file.name.toLowerCase().endsWith('.lnk')) continue;
            let link;
            try {
                link = JSON.parse(file.content);
            } catch {
                continue;
            }
            if (link?.type === 'program_shortcut' && programIds.has(link.programId)) {
                if (!this.fileSystem.deleteItem(desktop, file.name)) return false;
            }
        }
        if (!await this.fileSystem.whenSaved()) return false;

        const removed = new Map();
        for (const id of programIds) {
            if (!this.installedPrograms.has(id)) continue;
            removed.set(id, this.installedPrograms.get(id));
            this.installedPrograms.delete(id);
        }
        if (!await this.saveInstalledPrograms()) {
            for (const [id, info] of removed) this.installedPrograms.set(id, info);
            return false;
        }
        const os = this.osInstance || elxaOS;
        for (const id of programIds) delete os.installedPrograms[id];
        for (const id of removed.keys()) this.eventBus.emit('program.uninstalled', { programId: id });
        this.eventBus.emit('desktop.changed');
        return true;
    }

    async saveInstalledPrograms() {
        try {
            const data = {};
            this.installedPrograms.forEach((value, key) => {
                data[key] = value;
            });
            if (this.registry && this.registry.isLoggedIn()) {
                await this.registry.setState('installedPrograms', data);
            }
            return true;
        } catch (error) {
            console.error('Failed to save installed programs:', error);
            return false;
        }
    }

    async _loadFromRegistry() {
        if (!this.registry || !this.registry.isLoggedIn()) return;

        try {
            let data = await this.registry.getState('installedPrograms');

            // One-time migration from localStorage
            if (!data) {
                const legacyKey = 'elxaOS-installed-programs';
                const legacy = localStorage.getItem(legacyKey);
                if (legacy) {
                    try {
                        data = JSON.parse(legacy);
                        // Save to registry for this user
                        await this.registry.setState('installedPrograms', data);
                        // Remove legacy key so it doesn't re-migrate for other users
                        localStorage.removeItem(legacyKey);
                        console.log('\ud83d\udce6 Migrated installed programs from localStorage to registry');
                    } catch (e) {
                        console.warn('\ud83d\udce6 Failed to migrate legacy installed programs:', e);
                        data = null;
                    }
                }
            }

            this.installedPrograms.clear();

            if (data) {
                Object.entries(data).forEach(([key, value]) => {
                    // Restore date objects
                    if (value.installDate && typeof value.installDate === 'string') {
                        value.installDate = new Date(value.installDate);
                    }
                    this.installedPrograms.set(key, value);
                });

                // Register programs so they can be launched
                // (desktop icons are handled by .lnk files via syncDesktopFiles)
                this.installedPrograms.forEach(programInfo => {
                    this.registerProgram(programInfo);
                });
            }

            this._ready = true;
            const count = this.installedPrograms.size;
            console.log('\ud83d\udce6 Installed programs loaded: ' + count + ' program' + (count === 1 ? '' : 's'));

            // An empty registry also matters: old store shortcuts may still be on disk.
            this.eventBus.emit('desktop.changed');
        } catch (error) {
            console.error('Failed to load installed programs:', error);
        }
    }

    // Legacy wrapper — called by elxaos.js asyncInit for backwards compat
    async loadInstalledPrograms() {
        await this._loadFromRegistry();
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    showMessage(text, type = 'info') {
        ElxaUI.showMessage(text, type);
    }
}

// =================================
// SIMPLE PLACEHOLDER GAME (unchanged)
// =================================
class SimpleGame {
    constructor(windowManager, gameData = {}) {
        this.windowManager = windowManager;
        this.gameData = gameData;
        this.score = 0;
        this.gameActive = false;
    }

    launch(programInfo) {
        // The installer ID also identifies Orbit Adders on older saved shortcuts.
        const gameType = /^installed_orbit_adders_\d+$/.test(programInfo.id)
            ? 'orbit_adders'
            : this.gameData.type || 'target_game';
        
        switch (gameType) {

            case 'snake_deluxe':
                // Launch Snake Deluxe game
                if (typeof SnakeDeluxe !== 'undefined') {
                    const snakeDeluxeGame = new SnakeDeluxe(this.windowManager, this.gameData);
                    return snakeDeluxeGame.launch(programInfo);
                } else {
                    console.error('SnakeDeluxe class not found! Make sure snake-deluxe.js is loaded.');
                    alert('Snake Deluxe not available. Please check if the game files are loaded.');
                    return null;
                }

            case 'snake_game':
                // Launch Snake game
                if (typeof SnakeGame !== 'undefined') {
                    const snakeGame = new SnakeGame(this.windowManager, this.gameData);
                    return snakeGame.launch(programInfo);
                } else {
                    console.error('SnakeGame class not found! Make sure snake-game.js is loaded.');
                    alert('Snake Game not available. Please check if the game files are loaded.');
                    return null;
                }

            case 'mail_room_mayhem':
                // Launch Mail Room Mayhem game
                if (typeof MailRoomMayhem !== 'undefined') {
                    const mailRoomMayhemGame = new MailRoomMayhem(this.windowManager, this.gameData); // Assuming this.gameData is relevant or can be adapted
                    return mailRoomMayhemGame.launch(programInfo);
                } else {
                    console.error('MailRoomMayhem class not found! Make sure mail-room-mayhem.js is loaded.');
                    alert('Mail Room Mayhem not available. Please check if the game files are loaded.');
                    return null;
                }
            
            case 'sussy_cat_game':
                // Launch Sussy Cat Adventure game
                if (typeof SussyCatGame !== 'undefined') {
                    const sussyCatGame = new SussyCatGame(this.windowManager, this.gameData);
                    return sussyCatGame.launch(programInfo);
                } else {
                    console.error('SussyCatGame class not found! Make sure sussy-cat-game.js is loaded.');
                    alert('Sussy Cat Adventure not available. Please check if the game files are loaded.');
                    return null;
                }

            case 'chess':
                // Launch Chess game
                if (typeof ChessGame !== 'undefined') {
                    const chessGame = new ChessGame(this.windowManager, this.gameData);
                    return chessGame.launch(programInfo);
                } else {
                    console.error('ChessGame class not found! Make sure chess-game.js is loaded.');
                    alert('Chess not available. Please check if the game files are loaded.');
                    return null;
                }

            case 'quacker_pond':
                if (typeof QuackerPond !== 'undefined') {
                    const quackerPond = new QuackerPond(this.windowManager, this.gameData);
                    return quackerPond.launch(programInfo);
                } else {
                    console.error('QuackerPond class not found! Make sure quacker-pond.js is loaded.');
                    alert('Quacker Pond not available. Please check if the game files are loaded.');
                    return null;
                }

            case 'scale_sweeper':
                if (typeof ScaleSweeper !== 'undefined') {
                    const scaleSweeper = new ScaleSweeper(this.windowManager, this.gameData);
                    return scaleSweeper.launch(programInfo);
                } else {
                    console.error('ScaleSweeper class not found! Make sure scale-sweeper.js is loaded.');
                    alert('Scale Sweeper not available. Please check if the game files are loaded.');
                    return null;
                }

            case 'orbit_adders':
                return new OrbitAdders(this.windowManager).launch();

            case 'soda_split':
                return new SodaSplit(this.windowManager).launch();

            case 'paddle_panic':
                if (typeof PaddlePanic !== 'undefined') {
                    const paddlePanic = new PaddlePanic(this.windowManager, this.gameData);
                    return paddlePanic.launch(programInfo);
                } else {
                    console.error('PaddlePanic class not found! Make sure paddle-panic.js is loaded.');
                    alert('Paddle Panic not available. Please check if the game files are loaded.');
                    return null;
                }

            case 'snaketunes':
                if (typeof SnakeTunesProgram !== 'undefined') {
                    const snakeTunes = new SnakeTunesProgram(this.windowManager, null, (typeof elxaOS !== 'undefined' ? elxaOS.eventBus : null));
                    return snakeTunes.launch();
                } else {
                    console.error('SnakeTunesProgram class not found!');
                    alert('SnakeTunes not available. Please check if the app files are loaded.');
                    return null;
                }

            case 'after-hours':
                return elxaOS.afterHours.launch();

            case 'melody-studio':
                return new MelodyStudioProgram(elxaOS).launch();

            case 'cursor-workshop':
                return new CursorWorkshopProgram(elxaOS).launch();

            case 'homepage-builder':
                return new HomePageBuilderProgram(elxaOS).launch();

            case 'pixel-studio':
                if (typeof PixelStudioProgram !== 'undefined') {
                    const pixelStudio = new PixelStudioProgram(this.windowManager, (typeof elxaOS !== 'undefined' ? elxaOS.fileSystem : null), (typeof elxaOS !== 'undefined' ? elxaOS.eventBus : null));
                    return pixelStudio.launch();
                } else {
                    console.error('PixelStudioProgram class not found!');
                    alert('Pixel Studio not available. Please check if the app files are loaded.');
                    return null;
                }

            case 'elxacalendar':
                if (typeof ElxaCalendarProgram !== 'undefined') {
                    const calendar = new ElxaCalendarProgram(this.windowManager, (typeof elxaOS !== 'undefined' ? elxaOS.fileSystem : null), (typeof elxaOS !== 'undefined' ? elxaOS.eventBus : null));
                    return calendar.launch();
                } else {
                    console.error('ElxaCalendarProgram class not found!');
                    alert('ElxaCalendar not available. Please check if the app files are loaded.');
                    return null;
                }

            case 'target_game':
                // Launch Target game (existing implementation)
                const windowId = `game-${programInfo.id}-${Date.now()}`;
                const windowContent = this.createGameInterface();
                
                const window = this.windowManager.createWindow(
                    windowId,
                    `🎮 ${programInfo.name}`,
                    windowContent,
                    { width: '500px', height: '400px', x: '200px', y: '150px' }
                );
                
                this.setupGameEvents(windowId);
                return windowId;

            default:
                ElxaUI.showMessage(`This desktop cannot launch ${programInfo.name}. Reload ElxaOS and try again.`, 'error');
                return null;
        }
    }

    createGameInterface() {
        return `
            <div class="simple-game-container">
                <div class="game-header">
                    <div class="game-title">🎯 Click the Targets!</div>
                    <div class="game-score">Score: <span class="score-value">0</span></div>
                    <div class="game-timer">Time: <span class="timer-value">30</span>s</div>
                </div>
                
                <div class="game-area">
                    <div class="game-start-screen">
                        <div class="start-message">
                            <h3>🎮 Welcome to the Target Game!</h3>
                            <p>Click the targets as fast as you can!</p>
                            <p>You have 30 seconds - good luck!</p>
                            <button class="start-game-btn">🚀 Start Game</button>
                        </div>
                    </div>
                    
                    <div class="game-play-area" style="display: none;">
                        <!-- Targets will appear here -->
                    </div>
                    
                    <div class="game-over-screen" style="display: none;">
                        <div class="game-over-message">
                            <h3>🎉 Game Over!</h3>
                            <p>Your Score: <span class="final-score">0</span></p>
                            <p class="score-message"></p>
                            <button class="play-again-btn">🔄 Play Again</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    setupGameEvents(windowId) {
        const window = document.getElementById(`window-${windowId}`);
        const container = window.querySelector('.simple-game-container');
        
        const startBtn = container.querySelector('.start-game-btn');
        const playAgainBtn = container.querySelector('.play-again-btn');
        const gameArea = container.querySelector('.game-play-area');
        const startScreen = container.querySelector('.game-start-screen');
        const gameOverScreen = container.querySelector('.game-over-screen');

        startBtn.addEventListener('click', () => {
            this.startGame(container);
        });

        playAgainBtn.addEventListener('click', () => {
            this.resetGame(container);
        });
    }

    startGame(container) {
        const startScreen = container.querySelector('.game-start-screen');
        const gameArea = container.querySelector('.game-play-area');
        const scoreElement = container.querySelector('.score-value');
        const timerElement = container.querySelector('.timer-value');
        
        // Hide start screen, show game area
        startScreen.style.display = 'none';
        gameArea.style.display = 'block';
        
        // Reset game state
        this.score = 0;
        this.gameActive = true;
        this.timeLeft = 30;
        
        scoreElement.textContent = this.score;
        timerElement.textContent = this.timeLeft;
        
        // Start the timer
        this.gameTimer = setInterval(() => {
            this.timeLeft--;
            timerElement.textContent = this.timeLeft;
            
            if (this.timeLeft <= 0) {
                this.endGame(container);
            }
        }, 1000);
        
        // Start spawning targets
        this.spawnTarget(container);
        this.targetInterval = setInterval(() => {
            if (this.gameActive) {
                this.spawnTarget(container);
            }
        }, 1500);
    }

    spawnTarget(container) {
        const gameArea = container.querySelector('.game-play-area');
        const target = document.createElement('div');
        target.className = 'game-target';
        target.innerHTML = '🎯';
        
        // Random position
        const maxX = gameArea.offsetWidth - 40;
        const maxY = gameArea.offsetHeight - 40;
        target.style.left = Math.random() * maxX + 'px';
        target.style.top = Math.random() * maxY + 'px';
        
        // Target click handler
        target.addEventListener('click', () => {
            if (this.gameActive) {
                this.score += 10;
                container.querySelector('.score-value').textContent = this.score;
                target.remove();
                
                // Visual feedback
                target.innerHTML = '💥';
                setTimeout(() => target.remove(), 200);
            }
        });
        
        gameArea.appendChild(target);
        
        // Remove target after 2 seconds if not clicked
        setTimeout(() => {
            if (target.parentNode) {
                target.remove();
            }
        }, 2000);
    }

    endGame(container) {
        this.gameActive = false;
        clearInterval(this.gameTimer);
        clearInterval(this.targetInterval);
        
        const gameArea = container.querySelector('.game-play-area');
        const gameOverScreen = container.querySelector('.game-over-screen');
        const finalScore = container.querySelector('.final-score');
        const scoreMessage = container.querySelector('.score-message');
        
        // Clear remaining targets
        gameArea.innerHTML = '';
        
        // Show game over screen
        gameArea.style.display = 'none';
        gameOverScreen.style.display = 'block';
        
        finalScore.textContent = this.score;
        
        // Score message
        let message = '';
        if (this.score >= 200) {
            message = "🏆 Amazing! You're a target master!";
        } else if (this.score >= 100) {
            message = "🎉 Great job! Nice shooting!";
        } else if (this.score >= 50) {
            message = "👍 Not bad! Keep practicing!";
        } else {
            message = "🙂 Good try! Play again to improve!";
        }
        
        scoreMessage.textContent = message;
    }

    resetGame(container) {
        const startScreen = container.querySelector('.game-start-screen');
        const gameOverScreen = container.querySelector('.game-over-screen');
        
        gameOverScreen.style.display = 'none';
        startScreen.style.display = 'block';
        
        // Reset score display
        container.querySelector('.score-value').textContent = '0';
        container.querySelector('.timer-value').textContent = '30';
    }
}
