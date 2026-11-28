// =================================
// MAIN SYSTEM INITIALIZATION
// =================================
class ElxaOS {
    constructor() {
        this.eventBus = new EventBus();
        this.windowManager = new WindowManager();
        this.fileSystem = new FileSystem();
        this.desktop = new Desktop();
        this.taskbar = new Taskbar();
        this.clockSystem = new ClockSystem(this.eventBus, this.windowManager);
        this.bootSystem = new BootSystem();
        this.batteryService = new BatteryService(this.eventBus, this.bootSystem.biosSettings.chargeLimit);
        this.wifiService = new WiFiService(this.eventBus, this.bootSystem.biosSettings.networkEnabled);
        this.themeService = new ThemeService(this.eventBus);
        this.loginService = new LoginService(this.eventBus);
        this.shutdownManager = new ShutdownManager(this);
        this.registry = new ElxaRegistry(this.eventBus);
        this.cursorTheme = new CursorTheme(this.eventBus);
        this.financeService = new FinanceService(this.eventBus, this.registry);
        this.inventoryService = new InventoryService(this.eventBus, this.registry);
        this.stockService = new StockService(this.eventBus, this.registry, this.financeService, this.inventoryService);
        this.notificationService = new NotificationService(this.eventBus, this.registry);
        this.financeNotificationService = new FinanceNotificationService(this.eventBus);
        this.employmentService = new EmploymentService(this.eventBus, this.registry);
        this.installerService = new InstallerService(this.eventBus, this.fileSystem, this.windowManager, this, this.registry);
        this.sssteamActivity = null;
        this.adService = AdService;
        AdService.init(this.eventBus);
        this.musicService = null;
        this.afterHours = null;
        this.widgetService = new WidgetService(this.eventBus);
        this.bondService = new BondService(this.eventBus, this.registry);
        this.serviceUsb = new ServiceUsb(this);
        this.updatePopup = new UpdatePopup();

        // Initialize virus system BEFORE programs that might need it
        this.virusSystem = new VirusSystem(this.eventBus);
        
        // Initialize programs
        this.programs = {
            notepad: new NotepadProgram(this.windowManager, this.fileSystem, this.eventBus),
            fileManager: new FileManagerProgram(this.windowManager, this.fileSystem, this.eventBus),
            calculator: new CalculatorProgram(this.windowManager, this.fileSystem, this.eventBus),
            elxacode: new ElxaCodeProgram(this.windowManager, this.fileSystem, this.eventBus),
            elxabooks: new ElxaBooksProgram(this.windowManager, this.fileSystem, this.eventBus),
            browser: new BrowserProgram(this.windowManager, this.fileSystem, this.eventBus),
            messenger: new MessengerProgram(this.windowManager, this.fileSystem, this.eventBus),
            antivirus: new AntivirusProgram(this.windowManager, this.fileSystem, this.eventBus),
            viruslab: new VirusLabProgram(this.windowManager, this.fileSystem, this.eventBus),
            help: new HelpProgram(this.windowManager, this.fileSystem, this.eventBus),
            settings: new SettingsProgram(this.windowManager, this.fileSystem, this.eventBus)
        };

        // Initialize installed programs storage
        this.installedPrograms = {};
        this.openingPrograms = new Set();

        // Build program registry for launch routing
        this.buildProgramRegistry();

        // Initialize System 0 AFTER everything else is set up
        this.system0 = new System0(this.eventBus);
        console.log('🔴 System 0 initialized and listening for commands...');
        
        this.setupEventHandlers();

        // Kick off async initialization (DB open → filesystem load → boot)
        this.asyncInit();
    }

    async asyncInit() {
        try {
            // 1. Open IndexedDB
            await elxaDB.open();

            // 2. Initialize the central registry (loads world context)
            await this.registry.init();

            // 2.5. Load login service data from IndexedDB
            await this.loginService.init();

            // 2.6. Initialize finance service (loads/migrates financial data)
            await this.financeService.init();

            // 2.65. Initialize employment service (processes missed paychecks)
            await this.employmentService.init();

            // 2.7. Initialize inventory service (loads ownership data)
            await this.inventoryService.init();

            // 2.73. Initialize stock service (loads stock data, processes elapsed months)
            await this.stockService.init();

            // 2.75. Initialize context builder (reads world context + user state)
            if (window.ContextBuilderService) {
                this.contextBuilder = new ContextBuilderService();
                await this.contextBuilder.init();
            }

            // 2.77. Initialize bond service (relationship tracking + gift preferences)
            await this.bondService.init();

            // 2.8. Initialize notification service (loads notification data)
            await this.notificationService.init();

            // 2.9. Initialize finance notification service (event→email/notification bridge)
            this.financeNotificationService.init();

            // 3. Connect conversation history manager to registry
            if (window.conversationHistoryManager) {
                await window.conversationHistoryManager.init();
            }

            this.eventBus.on('registry.userLoaded', () => ElxaMailReplies.schedule());
            this.eventBus.on('login.logout', () => ElxaMailReplies.stop());
            if (this.registry.isLoggedIn()) ElxaMailReplies.schedule();

            // 4. Load filesystem from IndexedDB (or migrate from localStorage)
            await this.fileSystem.loadFromStorage();
            this.serviceUsb.initialize();

            // 5. Now that the filesystem is ready, proceed with normal init
            this.initialize();
        } catch (error) {
            console.error('❌ Failed to initialize ElxaOS storage:', error);
            // Proceed anyway with in-memory defaults so the OS still boots
            this.initialize();
        }
    }

    setupEventHandlers() {
        // Program launch handler
        this.eventBus.on('program.launch', (data) => {
            this.launchProgram(data.program, data.args);
        });

        // System handlers
        this.eventBus.on('login.logout', () => MelodySound.stopEvent());
        this.eventBus.on('system.shutdownConfirmed', () => MelodySound.stopEvent());
        this.eventBus.on('system.shutdown', () => {
            this.shutdown();
        });

        // Desktop sync handler
        this.eventBus.on('desktop.changed', () => {
            this.refreshDesktop();
        });
    }

    buildProgramRegistry() {
        // Registry maps program IDs to launch functions.
        // To add a new program, just add one line here.
        this.programRegistry = {
            'notepad':      (args) => this.programs.notepad.launch(),
            'paint': args => this.launchBuiltIn('paint', () => PaintProgram, args),
            'calculator':   (args) => this.programs.calculator.launch(),
            'elxacode':     (args) => this.programs.elxacode.launch(),
            'elxabooks':    (args) => this.programs.elxabooks.launch(args),
            'elxastore':    () => this.openMarketplace('elxastore'),
            'browser':      (args) => this.programs.browser.launch(args),
            'messenger':    (args) => this.programs.messenger.launch(),
            'duck-console': args => this.launchBuiltIn('duck-console', () => DuckConsoleProgram, args),
            'antivirus':    (args) => this.programs.antivirus.launch(),
            'elxaguard':    (args) => this.programs.antivirus.launch(),
            'viruslab':     (args) => this.programs.viruslab.launch(),
            'computer':     (args) => this.programs.fileManager.launch(['root']),
            'recycle-bin':  (args) => this.programs.fileManager.launch(['root', 'RecycleBin']),
            'fileManager':  (args) => this.programs.fileManager.launch(args || ['root']),
            'folder':       (args) => this.programs.fileManager.launch(args || ['root']),
            'snakesian-cards': (args) => this.programs.browser.launch(args || 'snakesian-cards.ex'),
            'elxamail':     (args) => this.programs.browser.launch(args || 'elxamail.ex'),
            'employee-portal': () => this.openEmployeePortal(),
            'sssteam':      (product) => this.openMarketplace('sssteam', product),
            'elxasheets': args => this.launchBuiltIn('elxasheets', () => ElxaSheetsProgram, args),
        'help':         (args) => this.programs.help.launch(args),
        'settings':     (args) => this.programs.settings.launch(args),
        };
    }

    // Register an installed program (called by InstallerService)
    registerProgram(id, launchFn) {
        this.programRegistry[id] = launchFn;
    }

    launchProgram(programId, args = null) {
        console.log('Launching program:', programId, 'with args:', args);

        // Check registry first (covers built-in + installed programs)
        const launcher = this.programRegistry[programId];
        if (launcher) {
            launcher(args);
            return;
        }

        // Fallback for legacy installed_ prefix programs
        if (programId && programId.startsWith('installed_')) {
            const programInfo = this.installedPrograms[programId];
            if (programInfo) {
                return this.launchInstalledProgram(programInfo, args);
            }
        }

        console.warn('Unknown program:', programId);
    }

    async launchBuiltIn(id, getClass, args) {
        const key = id === 'duck-console' ? 'duckConsole' : id;
        try {
            if (!this.programs[key]) {
                const username = this.registry.getCurrentUsername();
                await SimpleGame.loadResources([`css/programs/${id}.css`, `js/programs/${id}.js`]);
                if (username !== this.registry.getCurrentUsername()) return;
                const Program = getClass();
                this.programs[key] ??= new Program(this.windowManager, this.fileSystem, this.eventBus);
            }
            const program = this.programs[key];
            if (id === 'paint' && Array.isArray(args) && args.length) {
                return program.openFile(args.at(-1), args.slice(0, -1));
            }
            return await program.launch(args);
        } catch (error) {
            console.error('Could not open ' + id, error);
            ElxaUI.showMessage('The program could not open. Please try again.', 'error');
        }
    }

    openEmployeePortal() {
        const id = 'employee-portal';
        if (this.windowManager.windows.has(id)) {
            this.windowManager.focusWindow(id);
            return;
        }
        this.windowManager.createWindow(id, 'ElxaCorp Employee Portal',
            '<iframe title="Employee Portal" src="assets/interwebs/snake-e-corp/employee-portal.html"></iframe>',
            { width: 960, height: 680 });
    }

    async openMarketplace(id, product) {
        const games = id === 'sssteam';
        const title = games ? 'Sssteam' : 'ElxaStore';
        const existing = this.windowManager.windows.get(id);
        if (existing) {
            this.windowManager.focusWindow(id);
            if (games && product) {
                existing.element.dataset.product = product;
                if (existing.element.querySelector('.sssteam-root') && SssteamStore.getGame(product)) {
                    SssteamStore.showDetail(product);
                }
            }
            return;
        }
        const win = this.windowManager.createWindow(id, title, 'Loading ' + title + '…', {
            width: 960, height: 650, storeApp: true
        });
        if (games && product) win.dataset.product = product;
        const base = 'assets/interwebs/' + id + '/';
        const files = games ? ['styles.css', 'sssteam-catalog.js', 'sssteam-installer.js', 'sssteam.js']
            : ['styles.css', 'appstore-catalog.js', 'appstore.js'];
        try {
            const [markup] = await Promise.all([
                fetch(base + 'index.html').then(response => {
                    if (!response.ok) throw new Error('Could not load ' + title);
                    return response.text();
                }),
                SimpleGame.loadResources(files.map(file => base + file))
            ]);
            if (!win.isConnected) return;
            win.querySelector('.window-content').innerHTML = markup;
            if (games) {
                SssteamStore.init(win.dataset.product);
            } else {
                window.ElxaStore = createElxaStore();
                window.ElxaStore.init();
            }
        } catch (error) {
            console.error(title + ' launch failed', error);
            win.querySelector('.window-content').textContent = title + ' could not load. Close the window and reopen it to try again.';
        }
    }

    openStoreApp(type, args = null) {
        const program = Object.values(this.installedPrograms).find(info => info.gameData?.type === type);
        if (program) return this.launchInstalledProgram(program, args);
        ElxaUI.showMessage(type === 'melody-studio'
            ? 'Install Melody Studio from the ElxaStore to open this patch.'
            : 'Install this app from the ElxaStore to open it.');
    }

    async loadAfterHours() {
        await SimpleGame.loadResources(['css/programs/after-hours.css', 'js/programs/after-hours.js']);
        this.afterHours ??= new AfterHoursRadio(this);
    }

    async loadSnakeTunesPlayback() {
        await SimpleGame.loadResources([
            'js/services/music-service.js?v=late-init-1',
            'js/programs/snaketunes-catalog.js?v=20261128-cover-jpeg'
        ]);
        if (!this.musicService) {
            this.musicService = new MusicService(this.eventBus);
            this.musicService.init();
        }
    }

    async loadSssteamActivity() {
        if (!this.sssteamActivity) {
            await SimpleGame.loadResource('js/services/sssteam-activity.js');
            this.sssteamActivity ??= new SssteamActivity(this.eventBus, this.registry);
        }
        return this.sssteamActivity;
    }

    async launchInstalledProgram(programInfo, args = null) {
        // Distinct files or editor subpages can be opened while the app is loading.
        if (args === null) {
            if (this.openingPrograms.has(programInfo)) return;
            this.openingPrograms.add(programInfo);
        }
        const username = this.registry.getCurrentUsername();
        try {
            const game = new SimpleGame(this.windowManager, programInfo);
            const loads = [SimpleGame.loadResources(game.arcade?.assets || game.app?.assets || [])];
            if (game.app?.prepare) loads.push(game.app.prepare(this));
            if (game.arcade || programInfo.source === 'sssteam') {
                loads.push(this.loadSssteamActivity().catch(error => console.warn('Play history unavailable:', error)));
            }
            await Promise.all(loads);
            if (this.installedPrograms[programInfo.id] !== programInfo ||
                this.registry.getCurrentUsername() !== username) return;
            const windowId = await game.launch(programInfo, args);
            if (windowId && this.windowManager.windows.has(windowId)) {
                this.sssteamActivity?.trackLaunch(programInfo, windowId);
            }
        } catch (error) {
            console.error('Failed to open installed program:', programInfo.id, error);
            ElxaUI.showMessage('Could not open ' + programInfo.name + '. Try opening it again.', 'error');
        } finally {
            if (args === null) this.openingPrograms.delete(programInfo);
        }
    }

    shutdown() {
        this.shutdownManager.open('shutdown');
    }

    initialize() {
        console.log('ElxaOS initialized successfully!');

        // Create default folders (skip any that already exist)
        for (const folder of ELXAOS_DEFAULT_FOLDERS) {
            const contents = this.fileSystem.listContents(folder.path);
            if (!contents.some(item => item.name === folder.name)) {
                this.fileSystem.createFolder(folder.path, folder.name);
            }
        }

        // Create default files (skip any that already exist)
        for (const file of ELXAOS_DEFAULT_FILES) {
            const contents = this.fileSystem.listContents(file.path);
            if (!contents.some(item => item.name === file.name)) {
                this.fileSystem.createFile(file.path, file.name, file.content);
            }
        }
        
        // Sync desktop icons
        if (this.programs.fileManager) {
            this.programs.fileManager.syncDesktopFiles();
        }

        // Load installed programs after everything is set up
        this.installerService.init();

        // Initialize widget service (after installer, so it can check app install status)
        this.widgetService.init();


        
        // Start boot sequence
        console.log('🚀 Checking boot system:', this.bootSystem);
        if (this.bootSystem && typeof this.bootSystem.startBoot === 'function') {
            console.log('🚀 Starting boot sequence...');
            this.bootSystem.startBoot();
        } else {
            console.error('❌ Boot system not found, falling back to login');
            this.loginService.initialize();
        }
        document.documentElement.classList.remove('boot-pending');
    }

    refreshDesktop() {
        if (this.programs.fileManager) {
            this.programs.fileManager.syncDesktopFiles();
        }
    }
}

// Initialize ElxaOS when page loads
var elxaOS;
document.addEventListener('DOMContentLoaded', () => {
    if (FactoryRecovery.bootIfPending()) return;
    elxaOS = new ElxaOS();
});
