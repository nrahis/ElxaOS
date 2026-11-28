// =================================
// BOOT SYSTEM - ElxaOS Boot Sequence & BIOS (Enhanced with Startup Sound)
// =================================
class BootSystem {
    static processor = 'Elxa E4-3700';
    static stockClock = 3.7;

    static cpuSummary(clock) {
        const mode = Number(clock) > BootSystem.stockClock ? ' · Overclocked' : '';
        return `${BootSystem.processor} · 4 cores · ${clock} GHz${mode}`;
    }
    // Maximum sustained clock (GHz) at the thermal limit for each cooling profile.
    static coolingLimits = { Quiet: 3.8, Balanced: 4.5, Performance: 5.6 };

    constructor() {
        this.isBooting = false;
        this.biosAccessed = false;
        this.bootKeyPressed = false;
        this.biosSettings = this.loadBiosSettings();
        this.post = new BiosPost();
        this.memory = new BiosMemory();
        this.benchmarkRuns = [];
        try {
            const runs = JSON.parse(localStorage.getItem('elxaOS-cpu-benchmarks'));
            if (Array.isArray(runs)) {
                this.benchmarkRuns = runs.slice(0, 2).filter(run =>
                    Number.isFinite(run?.clock) && run.clock >= 1 && run.clock <= 10 &&
                    Object.hasOwn(BootSystem.coolingLimits, run.profile));
            }
        } catch { /* Diagnostics also work without persistent storage. */ }
        this.setupEventListeners();
    }

    get bootMessages() {
        const settings = this.biosSettings;
        return [
            'ElxaBIOS v3.14 (C) 2024 ElxaCorp',
            `CPU: ${BootSystem.cpuSummary(settings.cpuSpeed)}`,
            `CPU_FAN: ${BiosPost.fanSpeed(settings.fanProfile, settings.fanFailed)} RPM`,
            `Memory Test: ${settings.ramAmount} MB OK · ${BiosMemory.summary(settings.ramSlots)}`,
            `USB storage: ${elxaOS.serviceUsb.connected ? 'ElxaDOS field service USB detected' : 'No media'}`,
            'Hard Drive: ElxaDrive 1TB detected',
            'Graphics: ElxaGraphics HD 2024',
            `Network: ElxaNet adapter ${settings.networkEnabled ? 'found' : 'disabled in setup'}`,
            'Audio: ElxaSound Pro initialized',
            'Keyboard: ElxaKeys v2.0 detected',
            'Mouse: ElxaMouse Pro connected',
            '',
            'F8: One-time boot menu    Shift+B: BIOS Setup',
            'Press any key or click to continue...',
            '',
            'Ready.'
        ];
    }

    // Load saved BIOS settings or use defaults
    loadBiosSettings() {
        let saved;
        try {
            saved = JSON.parse(localStorage.getItem('elxaOS-bios-settings'));
        } catch (error) {
            console.warn('Could not load BIOS settings');
        }
        
        const devices = ['HDD', 'USB', 'Network'];
        const previousOrder = Array.isArray(saved?.bootOrder) ? saved.bootOrder : [];
        const ramSlots = BiosMemory.loadSlots(saved);
        return {
            systemName: 'ElxaOS Computer',
            bootDelay: '3',
            biosPassword: '',
            soundEnabled: true,
            networkEnabled: true,
            fastBoot: false,
            dateTime: new Date().toISOString(),
            colorScheme: 'blue',
            startupSoundEnabled: true,
            ...saved,
            haltOnWarnings: saved?.haltOnWarnings !== false,
            fanFailed: saved?.fanFailed === true,
            chargeLimit: saved?.chargeLimit === 80 ? 80 : 100,
            ramSlots,
            ramAmount: String(BiosMemory.configuration(ramSlots).total * 1024),
            cpuSpeed: Number(saved?.cpuSpeed) >= 1 && Number(saved.cpuSpeed) <= 10
                ? Number(saved.cpuSpeed).toFixed(1) : String(BootSystem.stockClock),
            fanProfile: Object.hasOwn(BootSystem.coolingLimits, saved?.fanProfile) ? saved.fanProfile : 'Balanced',
            bootOrder: [...new Set([...previousOrder.filter(device => devices.includes(device)), ...devices])]
        };
    }

    // Save BIOS settings
    saveBiosSettings() {
        try {
            localStorage.setItem('elxaOS-bios-settings', JSON.stringify(this.biosSettings));
            console.log('💾 BIOS settings saved');
        } catch (error) {
            console.warn('Could not save BIOS settings');
        }
    }

    // Set up keyboard and click event listeners
    setupEventListeners() {
        this.boundKeyHandler = this.handleKeyPress.bind(this);
        this.boundClickHandler = this.handleBootClick.bind(this);
    }

    // Handle click on boot screen (same as pressing a key)
    handleBootClick(event) {
        if (!this.isBooting) return;
        this.post.soundPendingWarning();
        event.preventDefault();
        this.bootKeyPressed = true;
        const action = event.target.closest('button')?.dataset.boot;
        if (action === 'menu') this.showBootMenu();
        else if (action === 'bios') this.enterBios();
        else this.continueBoot();
    }

    // Remove click listener from boot screen
    removeBootClickListener() {
        var bootScreen = document.getElementById('bootScreen');
        if (bootScreen) {
            bootScreen.removeEventListener('click', this.boundClickHandler);
        }
    }

    // Handle keyboard input during boot
    handleKeyPress(event) {
        if (!this.isBooting) return;
        this.post.soundPendingWarning();
        
        if (event.key === 'F8') {
            event.preventDefault();
            this.showBootMenu();
            return;
        }
        if (event.key === 'Tab' || (event.target.closest?.('button') && [' ', 'Enter'].includes(event.key))) return;
        // Check for SHIFT + B combination
        if (event.shiftKey && (event.key === 'B' || event.key === 'b')) {
            event.preventDefault();
            this.bootKeyPressed = true;
            this.enterBios();
        } else if (event.key !== 'Shift') {
            // Any other key continues boot
            this.bootKeyPressed = true;
            this.continueBoot();
        }
    }

    // NEW: Play ElxaOS startup sound
    async playStartupSound(patch) {
        if (!this.biosSettings.soundEnabled || !this.biosSettings.startupSoundEnabled) {
            console.log('🔇 Startup sound disabled');
            return;
        }

        try {
            if (MelodySound.playEvent('startup', patch)) return;
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Create a pleasant startup sound sequence
            const notes = [
                { freq: 523.25, start: 0.0, duration: 0.3 },    // C5
                { freq: 659.25, start: 0.2, duration: 0.3 },    // E5
                { freq: 783.99, start: 0.4, duration: 0.4 },    // G5
                { freq: 1046.50, start: 0.6, duration: 0.6 }    // C6
            ];

            const masterGain = audioContext.createGain();
            masterGain.connect(audioContext.destination);
            masterGain.gain.setValueAtTime(0.3, audioContext.currentTime);

            notes.forEach(note => {
                const oscillator = audioContext.createOscillator();
                const gainNode = audioContext.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(masterGain);
                
                oscillator.frequency.setValueAtTime(note.freq, audioContext.currentTime);
                oscillator.type = 'sine';
                
                // Smooth attack and release
                gainNode.gain.setValueAtTime(0, audioContext.currentTime + note.start);
                gainNode.gain.linearRampToValueAtTime(0.8, audioContext.currentTime + note.start + 0.05);
                gainNode.gain.setValueAtTime(0.8, audioContext.currentTime + note.start + note.duration - 0.1);
                gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + note.start + note.duration);
                
                oscillator.start(audioContext.currentTime + note.start);
                oscillator.stop(audioContext.currentTime + note.start + note.duration);
            });

            console.log('🔊 ElxaOS startup sound played');
            
        } catch (error) {
            console.warn('⚠️ Could not play startup sound:', error);
        }
    }

    // Start the boot sequence
    async startBoot() {
        console.log('🚀 Boot sequence starting...');
        this.isBooting = true;
        this.bootKeyPressed = false;
        this.biosAccessed = false;
        
        try {
            // Hide everything
            this.hideAllUI();
            
            await this.runPost(true);
            
            // Boot screen stays up until user clicks or presses a key
            // The click/keypress handlers will call continueBoot()
        } catch (error) {
            console.error('❌ Error in boot sequence:', error);
            // Fallback to login screen
            this.completeBoot();
        }
    }

    async runPost(showStartupPrompt = false) {
        this.createBootScreen();
        const halted = this.post.check(this.biosSettings,
            () => this.finishPost(false),
            () => {
                this.enterBios();
                this.switchBiosTab('diagnostics');
                document.getElementById('fanSpeed').focus();
            });
        if (!halted) await this.finishPost(showStartupPrompt);
    }

    async finishPost(showStartupPrompt) {
        if (sessionStorage.getItem('elxaOS-once-boot-menu')) {
            sessionStorage.removeItem('elxaOS-once-boot-menu');
            this.showBootMenu();
        } else if (showStartupPrompt) {
            document.addEventListener('keydown', this.boundKeyHandler);
            document.getElementById('bootScreen').addEventListener('click', this.boundClickHandler);
            await this.displayBootMessages();
        } else {
            await this.continueBoot();
        }
    }

    // Hide all UI elements
    hideAllUI() {
        try {
            const desktop = document.getElementById('desktop');
            const taskbar = document.querySelector('.taskbar');
            const loginScreen = document.getElementById('loginScreen');
            
            if (desktop) desktop.style.display = 'none';
            if (taskbar) taskbar.style.display = 'none';
            if (loginScreen) loginScreen.remove();
            
            console.log('🔍 UI elements hidden for boot sequence');
        } catch (error) {
            console.warn('⚠️ Error hiding UI elements:', error);
        }
    }

    // Create the boot screen
    createBootScreen() {
        // Remove any existing boot screen
        const existing = document.getElementById('bootScreen');
        if (existing) existing.remove();
        
        const bootScreen = document.createElement('div');
        bootScreen.id = 'bootScreen';
        bootScreen.className = 'boot-screen';
        
        bootScreen.innerHTML = `
            <div class="boot-content">
                <div class="boot-messages" id="bootMessages"></div>
                <div class="boot-cursor">_</div>
                <nav class="post-actions" aria-label="Startup options"><button data-boot="normal">Continue</button><button data-boot="menu">F8 · Boot menu</button><button data-boot="bios">Shift+B · BIOS setup</button></nav>
            </div>
        `;
        
        document.body.appendChild(bootScreen);
    }

    // Display boot messages one by one
    async displayBootMessages() {
        const messagesContainer = document.getElementById('bootMessages');
        
        const messages = this.bootMessages;
        for (let i = 0; i < messages.length; i++) {
            if (this.bootKeyPressed || !messagesContainer.isConnected) break;
            
            const message = messages[i];
            const messageElement = document.createElement('div');
            messageElement.className = 'boot-message';
            messageElement.textContent = message;
            
            messagesContainer.appendChild(messageElement);
            
            // Scroll to bottom
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
            
            // Wait between messages (faster if fast boot enabled)
            const delay = this.biosSettings.fastBoot ? 200 : 400;
            await this.sleep(delay);
        }
        
        // Boot screen now waits for user interaction (click or keypress)
        // No auto-advance — this guarantees a user gesture before the startup sound
    }

    // Show ElxaOS logo with startup sound
    async showElxaOSLogo() {
        const bootScreen = document.getElementById('bootScreen');
        if (!bootScreen) return;
        
        bootScreen.innerHTML = `
            <div class="elxaos-logo-container">
                <div class="splash-brand"><img src="assets/logo.webp" alt="">ElxaOS</div>
                <div class="splash-center">
                    <img class="splash-art" src="assets/blueberry-badge.webp" width="900" height="705" alt="ElxaOS 6 Blueberry Beta DEV">
                    <p class="splash-status" role="status">Starting ElxaOS…</p>
                    <div class="splash-meter" aria-hidden="true"><i></i></div>
                </div>
                <div class="splash-footer">ElxaOS 6 · Blueberry Beta</div>
            </div>
        `;
        
        // Play the startup sound as logo appears
        this.playStartupSound();
        
        await this.sleep(3000);
    }

    // Continue boot sequence (without BIOS)
    showBootMenu() {
        this.bootKeyPressed = true;
        document.removeEventListener('keydown', this.boundKeyHandler);
        this.removeBootClickListener();
        const screen = document.getElementById('bootScreen');
        const render = () => {
            const usb = elxaOS.serviceUsb;
            screen.innerHTML = `<section class="boot-chooser"><h1>One-time boot menu</h1>
                <button data-device="HDD">C: &nbsp; ElxaDrive · ElxaOS</button>
                <button data-recovery>R: &nbsp; ElxaCorp Factory Recovery</button>
                <button data-device="USB" ${usb.connected ? '' : 'disabled'}>D: &nbsp; ElxaDOS USB · ${usb.connected ? 'Connected' : 'No media'}</button>
                <div><button data-port> ${usb.connected ? 'Eject' : 'Connect'} USB</button><button data-setup>BIOS setup</button></div>
                <p>This choice lasts for one boot.</p></section>`;
            screen.querySelector('[data-device]').focus();
        };
        render();
        screen.onclick = async event => {
            const button = event.target.closest('button');
            if (!button || button.disabled || elxaOS.serviceUsb.changing) return;
            this.post.soundPendingWarning();
            if (button.hasAttribute('data-recovery')) {
                FactoryRecovery.open();
            } else if (button.hasAttribute('data-port')) {
                await elxaOS.serviceUsb.setConnected(!elxaOS.serviceUsb.connected);
                render();
            } else {
                screen.onclick = null;
                if (button.hasAttribute('data-setup')) this.enterBios();
                else this.continueBoot(button.dataset.device);
            }
        };
    }

    async continueBoot(device) {
        document.removeEventListener('keydown', this.boundKeyHandler);
        this.removeBootClickListener();
        this.bootKeyPressed = true;
        const order = device ? [device] : this.biosSettings.bootOrder;
        const attempts = this.biosSettings.fanFailed && !this.biosSettings.haltOnWarnings
            ? ['POST 0511: CPU cooling warning.'] : [];
        for (const target of order) {
            if (target === 'HDD') break;
            if (target === 'USB' && elxaOS.serviceUsb.connected) {
                document.getElementById('bootScreen')?.remove();
                this.isBooting = false;
                new ElxaDOS(elxaOS).start();
                return;
            }
            if (target === 'USB') attempts.push('USB: No media found.');
            else attempts.push(this.biosSettings.networkEnabled ? 'Network: No boot server available.' : 'Network: Adapter disabled in BIOS.');
        }
        if (attempts.length) {
            const screen = document.getElementById('bootScreen');
            screen.textContent = attempts.join(' ') + ' Booting from ElxaDrive…';
            await this.sleep(1000);
        }
        await this.showElxaOSLogo();
        this.completeBoot();
    }

    // Complete the boot and show login
    completeBoot() {
        console.log('✅ Boot sequence complete, checking for setup...');
        this.isBooting = false;
        document.removeEventListener('keydown', this.boundKeyHandler);
        this.removeBootClickListener();
        
        // Remove boot screen
        const bootScreen = document.getElementById('bootScreen');
        if (bootScreen) {
            bootScreen.remove();
        }
        
        // Check if we need to run setup first
        if (window.checkAndRunSetup && window.checkAndRunSetup()) {
            // Setup wizard will handle showing the desktop when complete
            return;
        }
        
        // Otherwise proceed normally
        this.checkForUpdates();
    }

    // Check for updates and show popup if needed
    async checkForUpdates() {
        try {
            const updateShown = await elxaOS.updatePopup.showUpdatePopup();
            
            if (!updateShown) {
                // No update to show, proceed to login
                this.showLoginScreen();
            }
            // If update was shown, the popup will handle showing login after dismissal
            
        } catch (error) {
            console.error('❌ Error checking for updates:', error);
            // Fallback to login screen if update system fails
            this.showLoginScreen();
        }
    }

    // Show login screen (extracted to separate method)
    showLoginScreen() {
        if (elxaOS && elxaOS.loginService) {
            elxaOS.loginService.showLoginScreen();
        } else {
            console.error('❌ ElxaOS or login service not available');
        }
    }

    // Enter BIOS setup
    enterBios() {
        this.savedBios = structuredClone(this.biosSettings);
        this.biosAccessed = true;
        document.removeEventListener('keydown', this.boundKeyHandler);
        this.removeBootClickListener();
        
        // Remove boot screen
        const bootScreen = document.getElementById('bootScreen');
        if (bootScreen) {
            bootScreen.remove();
        }
        
        this.showBiosInterface();
    }

    // Show BIOS interface (Updated to include startup sound option)
    showBiosInterface() {
        const biosScreen = document.createElement('div');
        biosScreen.id = 'biosScreen';
        biosScreen.className = 'bios-screen';
        
        biosScreen.innerHTML = `
            <div class="bios-container">
                <div class="bios-header">
                    <div class="bios-title">ElxaBIOS Setup Utility v3.14</div>
                    <div class="bios-subtitle">Press F10 to save and exit, ESC to exit without saving</div>
                </div>
                
                <div class="bios-content">
                    <div class="bios-tabs">
                        <button class="bios-tab active" data-tab="main">Main</button>
                        <button class="bios-tab" data-tab="advanced">Advanced</button>
                        <button class="bios-tab" data-tab="boot">Boot</button>
                        <button class="bios-tab" data-tab="diagnostics">Diagnostics</button>
                    </div>
                    
                    <div class="bios-panels">
                        <!-- Main Panel -->
                        <div class="bios-panel active" id="mainPanel">
                            <div class="bios-section">
                                <div class="section-title">System Information</div>
                                <div class="bios-item">
                                    <span class="item-label">System Name:</span>
                                    <input type="text" class="bios-input" id="systemName" value="${this.biosSettings.systemName}" maxlength="30">
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">Processor:</span>
                                    <span>${BootSystem.cpuSummary(this.biosSettings.cpuSpeed)}</span>
                                    <button type="button" class="fun-button" id="openOverclock">Overclock…</button>
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">Date & Time:</span>
                                    <input type="datetime-local" class="bios-input" id="dateTime" value="${new Date().toISOString().slice(0, 16)}">
                                </div>
                            </div>
                            ${this.memory.section(this.biosSettings.ramSlots)}
                        </div>
                        
                        <!-- Advanced Panel -->
                        <div class="bios-panel" id="advancedPanel">
                            <div class="bios-section">
                                <div class="section-title">Hardware Settings</div>
                                <div class="bios-item">
                                    <span class="item-label">Sound:</span>
                                    <select class="bios-select" id="soundEnabled">
                                        <option value="true" ${this.biosSettings.soundEnabled ? 'selected' : ''}>Enabled</option>
                                        <option value="false" ${!this.biosSettings.soundEnabled ? 'selected' : ''}>Disabled</option>
                                    </select>
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">Startup Sound:</span>
                                    <select class="bios-select" id="startupSoundEnabled">
                                        <option value="true" ${this.biosSettings.startupSoundEnabled !== false ? 'selected' : ''}>Enabled</option>
                                        <option value="false" ${this.biosSettings.startupSoundEnabled === false ? 'selected' : ''}>Disabled</option>
                                    </select>
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">Network:</span>
                                    <select class="bios-select" id="networkEnabled">
                                        <option value="true" ${this.biosSettings.networkEnabled ? 'selected' : ''}>Enabled</option>
                                        <option value="false" ${!this.biosSettings.networkEnabled ? 'selected' : ''}>Disabled</option>
                                    </select>
                                </div>
                                <div class="bios-item">
                                    <label class="item-label" for="chargeLimit">Battery charge limit:</label>
                                    <select class="bios-select" id="chargeLimit">
                                        <option value="100" ${this.biosSettings.chargeLimit === 100 ? 'selected' : ''}>100% · Full charge</option>
                                        <option value="80" ${this.biosSettings.chargeLimit === 80 ? 'selected' : ''}>80% · Limited charge</option>
                                    </select>
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">BIOS Password:</span>
                                    <input autocomplete="off" type="password" class="bios-input" id="biosPassword" value="${this.biosSettings.biosPassword}" placeholder="Leave empty for no password">
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">Color Scheme:</span>
                                    <select class="bios-select" id="colorScheme">
                                        <option value="blue" ${this.biosSettings.colorScheme === 'blue' ? 'selected' : ''}>Classic Blue</option>
                                        <option value="green" ${this.biosSettings.colorScheme === 'green' ? 'selected' : ''}>Matrix Green</option>
                                        <option value="amber" ${this.biosSettings.colorScheme === 'amber' ? 'selected' : ''}>Retro Amber</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        
                        <!-- Boot Panel -->
                        <div class="bios-panel" id="bootPanel">
                            <div class="bios-section">
                                <div class="section-title">Boot Configuration</div>
                                <div class="bios-item">
                                    <label class="item-label" for="haltOnWarnings">Halt on boot warnings:</label>
                                    <select class="bios-select" id="haltOnWarnings">
                                        <option value="true" ${this.biosSettings.haltOnWarnings ? 'selected' : ''}>Enabled · Wait for F1</option>
                                        <option value="false" ${this.biosSettings.haltOnWarnings ? '' : 'selected'}>Disabled · Continue</option>
                                    </select>
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">Fast Boot:</span>
                                    <select class="bios-select" id="fastBoot">
                                        <option value="false" ${!this.biosSettings.fastBoot ? 'selected' : ''}>Disabled (Show all messages)</option>
                                        <option value="true" ${this.biosSettings.fastBoot ? 'selected' : ''}>Enabled (Quick boot)</option>
                                    </select>
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">Boot Delay:</span>
                                    <input type="number" class="bios-input" id="bootDelay" value="${this.biosSettings.bootDelay}" min="1" max="10"> seconds
                                </div>
                                <div class="bios-item">
                                    <span class="item-label">Boot Order:</span>
                                    <div class="boot-order-list" id="bootOrderList">
                                        ${this.biosSettings.bootOrder.map((device, index) => `
                                            <div class="boot-device" data-device="${device}">
                                                ${index + 1}. ${device}
                                                <button class="move-up" onclick="elxaOS.bootSystem.moveBootDevice('${device}', -1)" ${index === 0 ? 'disabled' : ''}>↑</button>
                                                <button class="move-down" onclick="elxaOS.bootSystem.moveBootDevice('${device}', 1)" ${index === this.biosSettings.bootOrder.length - 1 ? 'disabled' : ''}>↓</button>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <div class="bios-panel" id="diagnosticsPanel">
                            <div class="bios-section">
                                <div class="section-title">Hardware monitor</div>
                                <div class="bios-item">
                                    <span class="item-label">CPU_FAN tachometer</span>
                                    <output id="fanSpeed" tabindex="-1" aria-live="polite"></output>
                                </div>
                                <div class="bios-item">
                                    <button class="fun-button" id="toggleFan" data-failed="${this.biosSettings.fanFailed}"></button>
                                    <span class="fun-description">F10 saves the simulated connection and runs POST again.</span>
                                </div>
                            </div>
                            <div class="bios-section">
                                <div class="section-title">CPU overclocking · ${BootSystem.processor}</div>
                                <div class="bios-item">
                                    <label class="item-label" for="clockPreset">Clock preset</label>
                                    <select class="bios-select" id="clockPreset">
                                        <option value="${BootSystem.stockClock}">Stock · ${BootSystem.stockClock} GHz</option>
                                        <option value="4.2">Overclock 1 · 4.2 GHz</option>
                                        <option value="5.2">Overclock 2 · 5.2 GHz</option>
                                        <option value="custom">Custom clock</option>
                                    </select>
                                </div>
                                <div class="bios-item">
                                    <label class="item-label" for="cpuSpeed">Target clock (GHz)</label>
                                    <input type="number" class="bios-input" id="cpuSpeed" value="${this.biosSettings.cpuSpeed}" min="1" max="10" step="0.1" aria-describedby="clockReadout" required>
                                </div>
                                <div class="bios-item"><span class="item-label">Clock multiplier</span><output id="clockReadout" for="cpuSpeed"></output></div>
                                <div class="bios-item">
                                    <label class="item-label" for="fanProfile">Fan profile</label>
                                    <select class="bios-select" id="fanProfile">
                                        ${Object.keys(BootSystem.coolingLimits).map(profile =>
                                            `<option ${this.biosSettings.fanProfile === profile ? 'selected' : ''}>${profile}</option>`).join('')}
                                    </select>
                                </div>
                                <div class="bios-item">
                                    <button class="fun-button" id="runBenchmark" onclick="elxaOS.bootSystem.runCPUTest()">Run benchmark</button>
                                    <span class="fun-description">Simulated all-core load using the selected clock and fan profile.</span>
                                </div>
                                <div id="benchmarkResults" aria-live="polite"></div>
                            </div>
                            <div class="bios-section">
                                <div class="section-title">Hardware diagnostics</div>
                                <div class="bios-item">
                                    <button class="fun-button" onclick="elxaOS.bootSystem.switchBiosTab('main'); document.getElementById('dimm0').focus()">Memory benchmark</button>
                                    <span class="fun-description">Configure the DIMMs and compare read bandwidth.</span>
                                </div>
                                <div class="bios-item">
                                    <button class="fun-button" onclick="elxaOS.bootSystem.runMemoryTest()">Memory test</button>
                                    <span class="fun-description">Run address and pattern checks.</span>
                                </div>
                                <div class="bios-item">
                                    <button class="fun-button" onclick="elxaOS.bootSystem.showSystemStats()">System information</button>
                                    <span class="fun-description">View the active hardware configuration.</span>
                                </div>
                                <div class="bios-item">
                                    <button class="fun-button" onclick="elxaOS.bootSystem.playBiosSound()">Speaker test</button>
                                    <span class="fun-description">Sound the firmware speaker.</span>
                                </div>
                                <div class="bios-item">
                                    <button class="fun-button" onclick="elxaOS.bootSystem.testStartupSound()">Startup audio test</button>
                                    <span class="fun-description">Preview the configured startup sound.</span>
                                </div>
                                <div class="bios-item">
                                    <button class="fun-button" onclick="elxaOS.bootSystem.showEasterEgg()">Firmware extras</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="bios-footer">
                    <div class="bios-help">
                        <button onclick="elxaOS.bootSystem.saveBiosAndExit()">F10: Save &amp; Exit</button>
                        <button onclick="elxaOS.bootSystem.exitBiosWithoutSaving()">Esc: Discard &amp; Exit</button>
                        <span>F9: Reset to Defaults</span>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(biosScreen);
        const toggleFan = document.getElementById('toggleFan');
        toggleFan.onclick = () => {
            toggleFan.dataset.failed = String(toggleFan.dataset.failed !== 'true');
            this.updateFanMonitor();
        };
        document.getElementById('fanProfile').onchange = () => this.updateFanMonitor();
        this.bindOverclockControls();
        this.updateFanMonitor();
        this.memory.bind();
        this.renderBenchmarkResults();
        this.setupBiosEvents();
        this.applyBiosColorScheme();
    }

    // NEW: Test startup sound function for BIOS
    testStartupSound() {
        this.playStartupSound();
        this.showMessage('🎵 Playing ElxaOS startup sound!', 'success');
    }

    // Set up BIOS event listeners
    setupBiosEvents() {
        // Tab switching
        document.querySelectorAll('.bios-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                this.switchBiosTab(e.target.dataset.tab);
            });
        });
        
        // Keyboard shortcuts
        this.biosKeys?.abort();
        this.biosKeys = new AbortController();
        document.addEventListener('keydown', (e) => {
            if (e.key === 'F10') {
                e.preventDefault();
                this.saveBiosAndExit();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.exitBiosWithoutSaving();
            } else if (e.key === 'F9') {
                e.preventDefault();
                this.resetBiosDefaults();
            }
        }, { signal: this.biosKeys.signal });
        
        // Color scheme change
        const colorSchemeSelect = document.getElementById('colorScheme');
        if (colorSchemeSelect) {
            colorSchemeSelect.addEventListener('change', () => {
                this.applyBiosColorScheme(colorSchemeSelect.value);
            });
        }
    }

    // Switch BIOS tabs
    switchBiosTab(tabName) {
        // Hide all panels and tabs
        document.querySelectorAll('.bios-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.bios-panel').forEach(panel => {
            panel.classList.remove('active');
        });
        
        // Show selected tab and panel
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
        document.getElementById(`${tabName}Panel`).classList.add('active');
    }

    // Apply BIOS color scheme
    applyBiosColorScheme(scheme = null) {
        const biosScreen = document.getElementById('biosScreen');
        if (!biosScreen) return;
        
        const currentScheme = scheme || this.biosSettings.colorScheme;
        
        // Remove existing scheme classes
        biosScreen.classList.remove('blue-scheme', 'green-scheme', 'amber-scheme');
        
        // Apply new scheme
        biosScreen.classList.add(`${currentScheme}-scheme`);
    }

    // Move boot device in order
    moveBootDevice(device, direction) {
        const currentIndex = this.biosSettings.bootOrder.indexOf(device);
        const newIndex = currentIndex + direction;
        
        if (newIndex >= 0 && newIndex < this.biosSettings.bootOrder.length) {
            // Swap devices
            [this.biosSettings.bootOrder[currentIndex], this.biosSettings.bootOrder[newIndex]] = 
            [this.biosSettings.bootOrder[newIndex], this.biosSettings.bootOrder[currentIndex]];
            
            // Refresh the boot order display
            this.refreshBootOrderDisplay();
        }
    }

    // Refresh boot order display
    refreshBootOrderDisplay() {
        const bootOrderList = document.getElementById('bootOrderList');
        if (!bootOrderList) return;
        
        bootOrderList.innerHTML = this.biosSettings.bootOrder.map((device, index) => `
            <div class="boot-device" data-device="${device}">
                ${index + 1}. ${device}
                <button class="move-up" onclick="elxaOS.bootSystem.moveBootDevice('${device}', -1)" ${index === 0 ? 'disabled' : ''}>↑</button>
                <button class="move-down" onclick="elxaOS.bootSystem.moveBootDevice('${device}', 1)" ${index === this.biosSettings.bootOrder.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
        `).join('');
    }

    bindOverclockControls() {
        const input = document.getElementById('cpuSpeed');
        const preset = document.getElementById('clockPreset');
        const readout = document.getElementById('clockReadout');
        const update = () => {
            const clock = input.valueAsNumber;
            preset.value = [...preset.options].find(option => Number(option.value) === clock)?.value ?? 'custom';
            if (!input.validity.valid) {
                readout.textContent = 'Enter 1.0–10.0 GHz in steps of 0.1.';
                return;
            }
            const delta = Math.round((clock / BootSystem.stockClock - 1) * 100);
            const comparison = delta === 0 ? 'Stock clock' : `${Math.abs(delta)}% ${delta > 0 ? 'above' : 'below'} stock`;
            readout.textContent = `${Math.round(clock * 10)} × 100 MHz · ${comparison}`;
        };
        input.oninput = update;
        preset.onchange = () => {
            if (preset.value === 'custom') {
                input.focus();
                input.select();
            } else {
                input.value = preset.value;
                update();
            }
        };
        document.getElementById('openOverclock').onclick = () => {
            this.switchBiosTab('diagnostics');
            preset.focus();
        };
        update();
    }

    updateFanMonitor() {
        const toggle = document.getElementById('toggleFan');
        const failed = toggle.dataset.failed === 'true';
        const rpm = BiosPost.fanSpeed(document.getElementById('fanProfile').value, failed);
        document.getElementById('fanSpeed').textContent = failed
            ? '0 RPM · No tachometer signal · POST 0511' : rpm + ' RPM · OK';
        toggle.textContent = failed ? 'Reconnect CPU fan' : 'Simulate fan failure';
    }

    async runCPUTest() {
        const input = document.getElementById('cpuSpeed');
        const button = document.getElementById('runBenchmark');
        if (button.disabled || !input.reportValidity()) return;
        if (document.getElementById('toggleFan').dataset.failed === 'true') {
            this.showMessage('Benchmark unavailable: CPU_FAN has no tachometer signal.', 'warning');
            return;
        }
        const run = { clock: input.valueAsNumber, profile: document.getElementById('fanProfile').value };
        button.disabled = true;
        button.textContent = 'Running benchmark…';
        await this.sleep(650);
        if (!button.isConnected) return;
        this.benchmarkRuns = [run, ...this.benchmarkRuns].slice(0, 2);
        try {
            localStorage.setItem('elxaOS-cpu-benchmarks', JSON.stringify(this.benchmarkRuns));
        } catch { /* Keep the comparison available for this session. */ }
        this.renderBenchmarkResults();
        button.textContent = 'Run benchmark';
        button.disabled = false;
    }

    benchmarkMetrics({ clock, profile }) {
        const limit = BootSystem.coolingLimits[profile];
        let sustained = clock;
        let temperature = 32;
        let peak = temperature;
        let throttled = false;
        // Model one minute of load. The governor holds a cooler clock after a thermal trip.
        for (let second = 0; second < 60; second++) {
            const equilibrium = 32 + 58 * (sustained / limit) ** 2;
            temperature += Math.min(6, (equilibrium - temperature) * 0.16);
            peak = Math.max(temperature, peak);
            if (!throttled && temperature >= 90) {
                throttled = true;
                sustained = Math.floor(limit * 0.95 * 10) / 10;
            }
        }
        const gain = Math.round((sustained / BootSystem.stockClock - 1) * 100);
        return [`${clock.toFixed(1)} GHz`, profile, `${sustained.toFixed(1)} GHz`,
            `${peak.toFixed(1)} °C`, throttled ? 'Throttled' : 'Stable', Math.round(sustained * 400),
            `${gain > 0 ? '+' : ''}${gain}%`];
    }

    renderBenchmarkResults() {
        if (!this.benchmarkRuns.length) return;
        const columns = this.benchmarkRuns.map(run => this.benchmarkMetrics(run));
        const labels = ['Target clock', 'Fan profile', 'Sustained clock', 'Peak temperature', 'Thermal status', 'Score (points)', 'Score vs. stock'];
        BootSystem.renderComparison('benchmarkResults', labels, columns);
    }

    static renderComparison(targetId, labels, columns) {
        const table = document.createElement('table');
        table.className = 'bios-benchmark-table';
        table.innerHTML = '<thead><tr><th>Measurement</th><th>Latest run</th><th>Previous run</th></tr></thead>';
        const body = table.createTBody();
        labels.forEach((label, index) => {
            const row = body.insertRow();
            const heading = document.createElement('th');
            heading.scope = 'row';
            heading.textContent = label;
            row.append(heading);
            row.insertCell().textContent = columns[0][index];
            row.insertCell().textContent = columns[1]?.[index] ?? '—';
        });
        document.getElementById(targetId).replaceChildren(table);
    }

    runMemoryTest() {
        const slots = this.memory.selectedSlots;
        if (!BiosMemory.validSlots(slots)) {
            this.showMessage('Install a DIMM on the Main tab to test memory.', 'warning');
            return;
        }
        this.showTestDialog('Memory Test', BiosMemory.summary(slots), [
            'Testing address 0x00000000... OK',
            'Testing address 0x10000000... OK',
            'Testing address 0x20000000... OK',
            'Testing address 0x30000000... OK',
            'Pattern test: 0xAAAA5555... OK',
            'Random pattern test... OK',
            `${BiosMemory.configuration(slots).total * 1024} MB checked · Pass`
        ]);
    }

    showSystemStats() {
        const stats = [
            `Computer Name: ${this.biosSettings.systemName}`,
            `CPU: ${BootSystem.cpuSummary(this.biosSettings.cpuSpeed)}`,
            `Fan profile: ${this.biosSettings.fanProfile}`,
            `CPU_FAN: ${BiosPost.fanSpeed(this.biosSettings.fanProfile, this.biosSettings.fanFailed)} RPM`,
            `RAM: ${BiosMemory.summary(this.biosSettings.ramSlots)}`,
            `Graphics: ElxaGraphics HD 2024`,
            `Storage: 1TB ElxaDrive SSD`,
            `Network: ElxaNet Gigabit (${this.biosSettings.networkEnabled ? 'enabled' : 'disabled in BIOS'})`,
            `USB Ports: 4 available`,
            `Operating System: ElxaOS`
        ];
        
        this.showTestDialog('System Information', 'Active configuration', stats);
    }

    playBiosSound() {
        const played = this.post.playTones(1);
        this.showMessage(played ? 'Firmware speaker test.' : 'Speaker audio unavailable.', 'info');
    }

    showEasterEgg() {
        const easterEggs = [
            '🐱 Meow! A wild cat appeared in your computer!',
            '🦆 Quack! The DUCK Console sends its regards!',
            '🥚 You found the secret egg! You are now a certified computer expert!',
            '🎮 Achievement unlocked: BIOS Master!',
            '🌟 Fun fact: The first computer was as big as a room!',
            '🤖 Beep boop! I am a friendly computer robot!',
            '🎯 Did you know? ElxaOS was designed by someone who loves math and cats!',
            '🐍 Greetings from the land of Snakesia! Mr. Snake-e says hello!',
            '😸 Pushing Cat is hiding in the BIOS! Very sus indeed...'
        ];
        
        const randomEgg = easterEggs[Math.floor(Math.random() * easterEggs.length)];
        this.showMessage(randomEgg, 'success');
    }

    // Show test dialog with animated results
    showTestDialog(title, subtitle, results) {
        const dialog = document.createElement('div');
        dialog.className = 'test-dialog';
        dialog.innerHTML = `
            <div class="test-content">
                <div class="test-header">
                    <h3>${title}</h3>
                    <p>${subtitle}</p>
                </div>
                <div class="test-results" id="testResults"></div>
                <button onclick="this.parentElement.parentElement.remove()" class="test-close">Close</button>
            </div>
        `;
        
        document.body.appendChild(dialog);
        
        // Animate results
        const resultsContainer = document.getElementById('testResults');
        let index = 0;
        
        const showNextResult = () => {
            if (index < results.length) {
                const resultDiv = document.createElement('div');
                resultDiv.className = 'test-result';
                resultDiv.textContent = results[index];
                resultsContainer.appendChild(resultDiv);
                index++;
                setTimeout(showNextResult, 500);
            }
        };
        
        setTimeout(showNextResult, 500);
    }

    // Save BIOS settings and exit (Updated to include startup sound)
    saveBiosAndExit() {
        // Collect all settings from the form
        const systemName = document.getElementById('systemName')?.value || this.biosSettings.systemName;
        const clockInput = document.getElementById('cpuSpeed');
        if (!clockInput.validity.valid) {
            this.switchBiosTab('diagnostics');
            clockInput.reportValidity();
            return;
        }
        const cpuSpeed = clockInput.valueAsNumber.toFixed(1);
        const fanProfile = document.getElementById('fanProfile').value;
        const ramSlots = this.memory.selectedSlots;
        if (!BiosMemory.validSlots(ramSlots)) {
            this.switchBiosTab('main');
            document.getElementById('dimm0').focus();
            this.showMessage('Install at least one DIMM before saving.', 'warning');
            return;
        }
        const ramAmount = String(BiosMemory.configuration(ramSlots).total * 1024);
        const dateTime = document.getElementById('dateTime')?.value || this.biosSettings.dateTime;
        const soundEnabled = document.getElementById('soundEnabled')?.value === 'true';
        const startupSoundEnabled = document.getElementById('startupSoundEnabled')?.value === 'true';
        const networkEnabled = document.getElementById('networkEnabled')?.value === 'true';
        const biosPassword = document.getElementById('biosPassword')?.value || this.biosSettings.biosPassword;
        const colorScheme = document.getElementById('colorScheme')?.value || this.biosSettings.colorScheme;
        const fastBoot = document.getElementById('fastBoot')?.value === 'true';
        const bootDelay = document.getElementById('bootDelay')?.value || this.biosSettings.bootDelay;
        
        // Update settings
        this.biosSettings = {
            systemName,
            cpuSpeed,
            fanProfile,
            fanFailed: document.getElementById('toggleFan').dataset.failed === 'true',
            haltOnWarnings: document.getElementById('haltOnWarnings').value === 'true',
            ramSlots,
            ramAmount,
            dateTime,
            soundEnabled,
            startupSoundEnabled,
            networkEnabled,
            chargeLimit: Number(document.getElementById('chargeLimit').value),
            biosPassword,
            colorScheme,
            fastBoot,
            bootDelay,
            bootOrder: this.biosSettings.bootOrder
        };
        
        // Save to storage
        this.saveBiosSettings();
        elxaOS.wifiService.setAdapterEnabled(networkEnabled);
        elxaOS.batteryService.setChargeLimit(this.biosSettings.chargeLimit);
        
        // Show save message
        this.showMessage('💾 BIOS settings saved successfully!', 'success');
        
        // Continue boot
        this.exitBiosAndContinue();
    }

    // Exit BIOS without saving
    exitBiosWithoutSaving() {
        this.biosSettings = this.savedBios;
        this.showMessage('🚫 Exiting BIOS without saving changes', 'info');
        this.exitBiosAndContinue();
    }

    // Reset BIOS to defaults (Updated to include startup sound)
    resetBiosDefaults() {
        if (confirm('Reset all BIOS settings to defaults?')) {
            this.biosSettings = {
                systemName: 'ElxaOS Computer',
                cpuSpeed: String(BootSystem.stockClock),
                fanProfile: 'Balanced',
                fanFailed: false,
                haltOnWarnings: true,
                ramSlots: [8, 0],
                ramAmount: '8192',
                bootDelay: '3',
                biosPassword: '',
                soundEnabled: true,
                startupSoundEnabled: true,
                networkEnabled: true,
                chargeLimit: 100,
                fastBoot: false,
                bootOrder: ['HDD', 'USB', 'Network'],
                dateTime: new Date().toISOString(),
                colorScheme: 'blue'
            };
            
            this.showMessage('🔄 BIOS settings reset to defaults', 'info');
            
            // Refresh the interface
            document.getElementById('biosScreen').remove();
            this.showBiosInterface();
        }
    }

    // Exit BIOS and continue boot
    exitBiosAndContinue() {
        // Remove BIOS screen
        const biosScreen = document.getElementById('biosScreen');
        if (biosScreen) {
            biosScreen.remove();
        }
        
        this.biosKeys?.abort();
        this.runPost();
    }

    // Show message
    showMessage(text, type = 'info') {
        const message = document.createElement('div');
        message.className = `bios-message ${type}`;
        message.textContent = text;
        
        const colors = {
            info: { bg: '#add8e6', color: 'black' },
            success: { bg: '#00ff00', color: 'black' },
            warning: { bg: '#ffff00', color: 'black' },
            error: { bg: '#ff0000', color: 'white' }
        };
        
        message.style.cssText = `
            position: fixed;
            top: 50px;
            right: 20px;
            background: ${colors[type].bg};
            color: ${colors[type].color};
            padding: 8px 16px;
            border: 2px outset #c0c0c0;
            z-index: 10000;
            font-weight: bold;
            font-size: 11px;
            border-radius: 4px;
        `;

        document.body.appendChild(message);

        setTimeout(() => {
            message.remove();
        }, 3000);
    }

    // Utility function for delays
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // API method to start boot from shutdown
    startFromShutdown() {
        console.log('🔌 Starting boot sequence from shutdown...');
        setTimeout(() => {
            try {
                this.startBoot();
            } catch (error) {
                console.error('❌ Error starting boot from shutdown:', error);
                // Fallback to page reload
                location.reload();
            }
        }, 2000); // Wait for shutdown animation
    }
}
