// =================================
// ELXAOS SETUP WIZARD
// =================================
class ElxaOSSetupWizard {
    constructor() {
        this.currentStep = 0;
        this.setupData = {
            userName: '',
            userAvatar: 'sprite:smiley',
            userPassword: '',
            confirmPassword: '',
            timeZone: 'Snakesia (GMT-3:01)',
            theme: 'classic',
            wallpaper: 'default',
            language: 'English (Snakesia)',
            acceptedLicense: false
        };
        
        this.steps = [
            { id: 'welcome', title: 'Welcome to ElxaOS', handler: 'renderWelcome' },
            { id: 'license', title: 'License Agreement', handler: 'renderLicense' },
            { id: 'userAccount', title: 'Create Your Account', handler: 'renderUserAccount' },
            { id: 'personalization', title: 'Personalize Your Experience', handler: 'renderPersonalization' },
            { id: 'installation', title: 'Setting Up ElxaOS', handler: 'renderInstallation' },
            { id: 'complete', title: 'Setup Complete', handler: 'renderComplete' }
        ];
        
        // Avatars now use sprite system from avatar-sprites.js
        this.programsToInstall = [
            { name: 'ElxaOS Shell', iconId: 'computer' },
            { name: 'File Manager', iconId: 'fileManager' },
            { name: 'Notepad', iconId: 'notepad' },
            { name: 'Paint', iconId: 'paint' },
            { name: 'Calculator', iconId: 'calculator' },
            { name: 'ElxaCode', iconId: 'elxacode' },
            { name: 'Snoogle Browser', iconId: 'browser' },
            { name: 'ElxaGuard Antivirus', iconId: 'antivirus' },
            { name: 'ElxaMail', iconId: 'email' },
            { name: 'Snakesia Messenger', iconId: 'messenger' }
        ];
        
        this.installationStep = 0;
        this.installationTimer = null;
    }

    setupIcon(id) {
        return `<svg class="setup-icon" aria-hidden="true"><use href="#setup-icon-${id}"/></svg>`;
    }

    // Check if setup should run
    shouldRunSetup() {
        try {
            // Check if login service has any users (other than default user)
            const loginUsers = localStorage.getItem('elxaOS-users');
            if (loginUsers) {
                const users = JSON.parse(loginUsers);
                // If there are users other than default user, or user has been customized
                const userCount = Object.keys(users).length;
                const defaultUser = users.user;
                
                if (userCount > 1 || (defaultUser && defaultUser.loginCount > 0)) {
                    return false; // Setup already completed
                }
            }
            
            // Check for setup completion flag
            const setupComplete = localStorage.getItem('elxaOS-setup-complete');
            if (setupComplete === 'true') {
                return false;
            }
            
            // If no users or setup data exists, we need setup
            return true;
        } catch (error) {
            console.log('Error checking setup status:', error);
            return true; // Default to running setup if we can't check
        }
    }

    // Start the setup wizard
    async startSetup() {
        console.log('\ud83d\ude80 Starting ElxaOS Setup Wizard...');
        
        // Hide everything else
        this.hideAllUI();
        
        // Create setup container
        this.createSetupUI();
        
        // Start with first step
        this.currentStep = 0;
        this.renderCurrentStep();
        
        // Play setup sound if available
        this.playSetupSound();
    }

    hideAllUI() {
        try {
            const elements = [
                document.getElementById('desktop'),
                document.querySelector('.taskbar'),
                document.getElementById('loginScreen'),
                document.getElementById('bootScreen')
            ];
            
            elements.forEach(el => {
                if (el) el.style.display = 'none';
            });
            
            console.log('\ud83d\udd0d UI hidden for setup wizard');
        } catch (error) {
            console.warn('\u26a0\ufe0f Error hiding UI elements:', error);
        }
    }

    createSetupUI() {
        // Remove any existing setup screen
        const existing = document.getElementById('elxaosSetup');
        if (existing) existing.remove();
        
        const setupContainer = document.createElement('div');
        setupContainer.id = 'elxaosSetup';
        setupContainer.className = 'elxaos-setup-container';
        
        setupContainer.innerHTML = `
            <svg width="0" height="0" aria-hidden="true" class="setup-symbols">
              <symbol id="setup-icon-computer" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M12 18v3m-5 0h10"/></symbol>
              <symbol id="setup-icon-browser" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></symbol>
              <symbol id="setup-icon-messenger" viewBox="0 0 24 24"><path d="M3 4h15v10H9l-5 4v-4H3zM18 8h3v12l-4-3h-5"/></symbol>
              <symbol id="setup-icon-gamepad" viewBox="0 0 24 24"><path d="M7 7h10c2 0 3 2 4 8 1 5-3 5-6 0H9c-3 5-7 5-6 0 1-6 2-8 4-8Z M6 11h5m-2.5-2.5v5 M16 10h.1m2 2h.1"/></symbol>
              <symbol id="setup-icon-fileManager" viewBox="0 0 24 24"><path d="M2 7V5h8l2 3h10v11H2z"/></symbol>
              <symbol id="setup-icon-notepad" viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="1"/><path d="M8 8h8m-8 4h8m-8 4h5"/></symbol>
              <symbol id="setup-icon-paint" viewBox="0 0 24 24"><path d="m9 15 10-12 2 2-11 12M10 17c0 4-5 5-8 3 3 0 2-3 4-4 2-1 3 0 4 1Z"/></symbol>
              <symbol id="setup-icon-calculator" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h2m4 0h2m-8 4h2m4 0h2m-8 4h2m4 0h2"/></symbol>
              <symbol id="setup-icon-elxacode" viewBox="0 0 24 24"><path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-3 16"/></symbol>
              <symbol id="setup-icon-antivirus" viewBox="0 0 24 24"><path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5z"/></symbol>
              <symbol id="setup-icon-email" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="1"/><path d="m3 6 9 7 9-7"/></symbol>
            </svg>
            <div class="setup-window" role="region" aria-label="ElxaOS Setup">
                <header class="setup-header">
                    <strong class="setup-brand">${this.setupIcon('computer')} ElxaOS Setup</strong>
                    <span id="progressText">Step 1 of ${this.steps.length}</span>
                </header>
                <div class="setup-content" id="setupContent"></div>
                <footer class="setup-footer">
                    <small>© 2024 ElxaCorp Technologies, Snakesia</small>
                    <div class="setup-buttons">
                        <button class="setup-btn" id="backBtn" disabled>Back</button>
                        <button class="setup-btn primary" id="nextBtn">Next →</button>
                    </div>
                </footer>
            </div>
        `;

        addDevelopmentBuildLabel(setupContainer, 'top-left');
        document.body.appendChild(setupContainer);
        
        // Setup event listeners
        this.setupEventListeners();
    }

    setupEventListeners() {
        const nextBtn = document.getElementById('nextBtn');
        const backBtn = document.getElementById('backBtn');
        
        if (nextBtn) {
            nextBtn.addEventListener('click', () => this.nextStep());
        }
        
        if (backBtn) {
            backBtn.addEventListener('click', () => this.previousStep());
        }
        
        // Keyboard navigation
        const screen = document.getElementById('elxaosSetup');
        screen.tabIndex = -1;
        screen.focus();
        screen.addEventListener('keydown', (e) => {
            if (e.defaultPrevented || e.repeat || e.isComposing) return;
            if (e.key === 'Enter' && e.target.closest('button, select, textarea')) return;
            
            if (e.key === 'Enter' && !nextBtn.disabled) {
                e.preventDefault();
                this.nextStep();
            } else if (e.key === 'Escape' && !backBtn.disabled) {
                this.previousStep();
            }
        });
    }

    renderCurrentStep() {
        const step = this.steps[this.currentStep];
        if (!step) return;
        
        clearTimeout(this.installationTimer);
        document.getElementById('progressText').textContent = `Step ${this.currentStep + 1} of ${this.steps.length}`;
        document.getElementById('setupContent').scrollTop = 0;

        // Render step content
        this[step.handler]();
        
        // Update navigation buttons
        this.updateNavigationButtons();
    }

    updateNavigationButtons() {
        const nextBtn = document.getElementById('nextBtn');
        const backBtn = document.getElementById('backBtn');
        
        if (backBtn) {
            backBtn.disabled = this.currentStep <= 0;
        }
        
        if (nextBtn) {
            if (this.currentStep >= this.steps.length - 1) {
                nextBtn.textContent = 'Finish';
                nextBtn.className = 'setup-btn finish';
            } else {
                nextBtn.textContent = 'Next →';
                nextBtn.className = 'setup-btn primary';
            }
            
            // Disable next button based on current step validation
            nextBtn.disabled = !this.validateCurrentStep();
        }
    }

    validateCurrentStep() {
        switch (this.currentStep) {
            case 1: // License
                return this.setupData.acceptedLicense;
            case 2: // User Account
                return this.setupData.userName.trim().length > 0 && 
                       this.setupData.userPassword.length > 0 && 
                       this.setupData.userPassword === this.setupData.confirmPassword;
            case 4: // Installation
                return this.installationStep >= this.programsToInstall.length;
            default:
                return true;
        }
    }

    validatePasswords() {
        const passwordHelp = document.getElementById('passwordHelp');
        const userPassword = this.setupData.userPassword;
        const confirmPassword = this.setupData.confirmPassword;
        
        if (!passwordHelp) return;
        
        if (userPassword.length === 0) {
            passwordHelp.textContent = 'Please enter a password';
            passwordHelp.style.color = '#666666';
        } else if (confirmPassword.length === 0) {
            passwordHelp.textContent = 'Please confirm your password';
            passwordHelp.style.color = '#666666';
        } else if (userPassword === confirmPassword) {
            passwordHelp.innerHTML = ElxaIcons.renderAction('check-circle') + ' Passwords match!';
            passwordHelp.style.color = '#00aa00';
        } else {
            passwordHelp.innerHTML = '<span class="mdi mdi-close-circle elxa-icon-ui" style="color:#ff0000"></span> Passwords do not match';
            passwordHelp.style.color = '#ff0000';
        }
    }

    // Step rendering methods
    renderWelcome() {
        const content = document.getElementById('setupContent');
        content.innerHTML = `
            <div class="setup-hero">
                <div>
                    <h1>Welcome to ElxaOS!</h1>
                    <p>Set up your account, choose your desktop, and install your programs.</p>
                </div>
                <img src="assets/blueberry-badge.webp" alt="ElxaOS 6 Blueberry Beta">
            </div>
            <div class="setup-features">
                <div class="setup-feature">
                    ${this.setupIcon('computer')}
                    <div><b>Full Desktop Experience</b><p>Windows, a taskbar, and a file manager.</p></div>
                </div>
                <div class="setup-feature">
                    ${this.setupIcon('browser')}
                    <div><b>Snoogle Browser</b><p>Browse the Snakesian internet.</p></div>
                </div>
                <div class="setup-feature">
                    ${this.setupIcon('messenger')}
                    <div><b>Communication Suite</b><p>ElxaMail and Snakesia Messenger.</p></div>
                </div>
                <div class="setup-feature">
                    ${this.setupIcon('gamepad')}
                    <div><b>Entertainment &amp; Games</b><p>Get games from the Snakesian app store.</p></div>
                </div>
            </div>
        `;
    }

    renderLicense() {
        const content = document.getElementById('setupContent');
        content.innerHTML = `
            <div class="setup-step license-step">
                <h2>ElxaOS License Agreement</h2>
                <div class="license-text">
                    <div class="license-header">
                        <strong>ELXACORP TECHNOLOGIES END USER LICENSE AGREEMENT</strong>
                        <br><em>For ElxaOS Professional Edition</em>
                    </div>
                    
                    <div class="license-content">
                        <h3>${ElxaIcons.renderAction('flag')} Welcome to Snakesia!</h3>
                        <p>By using ElxaOS, you agree to have the most amazing computer experience ever! This operating system was lovingly crafted by Mr. Snake-e and the talented team at ElxaCorp.</p>
                        
                        <h3>${ElxaIcons.renderAction('file-document')} Terms of Awesomeness:</h3>
                        <ul>
                            <li>${ElxaIcons.renderAction('check')} You may use ElxaOS to create, play, and explore to your heart's content</li>
                            <li>${ElxaIcons.renderAction('check')} You are encouraged to try all the programs and games</li>
                            <li>${ElxaIcons.renderAction('check')} Pushing Cat is allowed in the system, but please keep an eye on them</li>
                            <li>${ElxaIcons.renderAction('check')} All virtual currency (Snakes &sect;) has no real-world value but infinite fun value</li>
                            <li>${ElxaIcons.renderAction('check')} Rita and Remi are available for tech support via messenger</li>
                            <li>${ElxaIcons.renderAction('check')} Mrs. Snake-e's garden tips are included free of charge</li>
                        </ul>
                        
                        <h3>${ElxaIcons.renderAction('alert')} Please Don't:</h3>
                        <ul>
                            <li><span class="mdi mdi-close-circle elxa-icon-ui"></span> Try to make real money from virtual Snakes</li>
                            <li><span class="mdi mdi-close-circle elxa-icon-ui"></span> Feed the computer actual food (it prefers data)</li>
                            <li><span class="mdi mdi-close-circle elxa-icon-ui"></span> Let Pushing Cat access the Sussy Lair settings</li>
                        </ul>
                        
                        <h3><span class="mdi mdi-heart elxa-icon-ui"></span> Special Thanks:</h3>
                        <p>This system exists to make computing fun and spark your imagination! Mr. Snake-e wants you to know that learning about computers should be an adventure.</p>
                        
                        <div class="license-footer">
                            <em>ElxaCorp Technologies - "Making Technology Magical Since 2024"</em><br>
                            <em>Headquartered in Beautiful Snakesia ${ElxaIcons.renderAction('office-building')}</em>
                        </div>
                    </div>
                </div>
                
                <div class="license-agreement">
                    <label class="checkbox-container">
                        <input type="checkbox" id="acceptLicense" ${this.setupData.acceptedLicense ? 'checked' : ''}>
                        <span class="checkmark"></span>
                        <span class="checkbox-text">I accept the terms of this agreement and am ready for an awesome ElxaOS experience! ${ElxaIcons.renderAction('check-circle')}</span>
                    </label>
                </div>
            </div>
        `;
        
        // Setup license checkbox
        const checkbox = document.getElementById('acceptLicense');
        if (checkbox) {
            checkbox.addEventListener('change', (e) => {
                this.setupData.acceptedLicense = e.target.checked;
                this.updateNavigationButtons();
            });
        }
    }

    renderUserAccount() {
        const content = document.getElementById('setupContent');
        
        // Build avatar picker HTML using sprite system
        const avatarPickerHTML = buildAvatarPicker(this.setupData.userAvatar, 'setupAvatar');
        
        content.innerHTML = `
            <div class="setup-step user-account-step">
                <h2>Create Your User Account</h2>
                <p class="step-description">Tell us a bit about yourself so we can personalize your ElxaOS experience!</p>
                
                <div class="account-form">
                    <div class="form-group">
                        <label for="userName">What should we call you?</label>
                        <input autocomplete="off" type="text" id="userName" class="setup-input" placeholder="Enter your name" 
                               value="${this.setupData.userName}" maxlength="50">
                        <div class="input-help">This will appear on your desktop and in programs</div>
                    </div>
                    
                    <div class="form-group">
                        ${avatarPickerHTML}
                    </div>
                    
                    <div class="form-group">
                        <label for="userPassword">Create a password:</label>
                        <input autocomplete="off" type="password" id="userPassword" class="setup-input" placeholder="Enter password" 
                               value="${this.setupData.userPassword}" maxlength="50">
                        <div class="input-help">Keep it simple and memorable!</div>
                    </div>
                    
                    <div class="form-group">
                        <label for="confirmPassword">Confirm your password:</label>
                        <input autocomplete="off" type="password" id="confirmPassword" class="setup-input" placeholder="Enter password again" 
                               value="${this.setupData.confirmPassword}" maxlength="50">
                        <div class="input-help" id="passwordHelp">Passwords must match</div>
                    </div>
                    
                    <div class="form-group">
                        <label for="timeZone">Time Zone:</label>
                        <select id="timeZone" class="setup-select">
                            <option value="Snakesia (GMT-3:01)" ${this.setupData.timeZone === 'Snakesia (GMT-3:01)' ? 'selected' : ''}>
                                Snakesia (GMT-3:01) - Recommended
                            </option>
                            <option value="Eastern (GMT-5:00)" ${this.setupData.timeZone === 'Eastern (GMT-5:00)' ? 'selected' : ''}>
                                Eastern Time (GMT-5:00)
                            </option>
                            <option value="Central (GMT-6:00)" ${this.setupData.timeZone === 'Central (GMT-6:00)' ? 'selected' : ''}>
                                Central Time (GMT-6:00)
                            </option>
                            <option value="Pacific (GMT-8:00)" ${this.setupData.timeZone === 'Pacific (GMT-8:00)' ? 'selected' : ''}>
                                Pacific Time (GMT-8:00)
                            </option>
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label for="language">Language:</label>
                        <select id="language" class="setup-select">
                            <option value="English (Snakesia)">English (Snakesia)</option>
                            <option value="English (US)">English (United States)</option>
                            <option value="Snakesian">Snakesian (Advanced)</option>
                        </select>
                    </div>
                </div>
                
                <div class="account-preview">
                    <div class="preview-card">
                        <div class="preview-avatar">${renderAvatar(this.setupData.userAvatar)}</div>
                        <div class="preview-info">
                            <div class="preview-name">${this.setupData.userName || 'Your Name'}</div>
                            <div class="preview-location">${this.setupData.timeZone}</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Setup event handlers
        const userNameInput = document.getElementById('userName');
        const userPasswordInput = document.getElementById('userPassword');
        const confirmPasswordInput = document.getElementById('confirmPassword');
        const timeZoneSelect = document.getElementById('timeZone');
        const languageSelect = document.getElementById('language');
        
        if (userNameInput) {
            userNameInput.addEventListener('input', (e) => {
                this.setupData.userName = e.target.value;
                this.updateAccountPreview();
                this.updateNavigationButtons();
            });
            
            // Focus the input
            setTimeout(() => userNameInput.focus(), 100);
        }
        
        if (userPasswordInput) {
            userPasswordInput.addEventListener('input', (e) => {
                this.setupData.userPassword = e.target.value;
                this.validatePasswords();
                this.updateNavigationButtons();
            });
        }
        
        if (confirmPasswordInput) {
            confirmPasswordInput.addEventListener('input', (e) => {
                this.setupData.confirmPassword = e.target.value;
                this.validatePasswords();
                this.updateNavigationButtons();
            });
        }
        
        if (timeZoneSelect) {
            timeZoneSelect.addEventListener('change', (e) => {
                this.setupData.timeZone = e.target.value;
                this.updateAccountPreview();
            });
        }
        
        if (languageSelect) {
            languageSelect.addEventListener('change', (e) => {
                this.setupData.language = e.target.value;
            });
        }
        
        // Avatar picker (sprite system from avatar-sprites.js)
        setupAvatarPicker(content, 'setupAvatar');
        
        // Sync avatar picker changes back to setupData
        var avatarHiddenInput = document.getElementById('setupAvatar');
        content.addEventListener('click', (e) => {
            var option = e.target.closest('.avatar-picker-option');
            if (option) {
                setTimeout(() => {
                    this.setupData.userAvatar = avatarHiddenInput.value;
                    this.updateAccountPreview();
                }, 0);
            }
        });
        var customAvatarInput = document.getElementById('setupAvatarCustom');
        if (customAvatarInput) {
            customAvatarInput.addEventListener('input', () => {
                setTimeout(() => {
                    this.setupData.userAvatar = avatarHiddenInput.value;
                    this.updateAccountPreview();
                }, 0);
            });
        }
    }

    updateAccountPreview() {
        const previewName = document.querySelector('.preview-name');
        const previewAvatar = document.querySelector('.preview-avatar');
        const previewLocation = document.querySelector('.preview-location');
        
        if (previewName) previewName.textContent = this.setupData.userName || 'Your Name';
        if (previewAvatar) previewAvatar.innerHTML = renderAvatar(this.setupData.userAvatar);
        if (previewLocation) previewLocation.textContent = this.setupData.timeZone;
    }

    renderPersonalization() {
        const content = document.getElementById('setupContent');
        
        // Get available themes and wallpapers
        const themes = elxaOS?.themeService?.themes || {
            classic: { name: 'Classic', colors: {} },
            luna: { name: 'Luna Blue', colors: {} },
            bubblegum: { name: 'Bubblegum', colors: {} }
        };
        
        const wallpapers = elxaOS?.themeService?.wallpapers || {
            default: { name: 'Default Gradient', type: 'gradient' },
            bliss: { name: 'Bliss', type: 'gradient' },
            ocean: { name: 'Ocean', type: 'gradient' }
        };
        
        // Build theme options HTML
        const themeOptionsHTML = Object.entries(themes).map(([key, theme]) => {
            const isSelected = this.setupData.theme === key ? 'selected' : '';
            const windowBg = theme.colors?.windowBg || '#c0c0c0';
            const windowBorder = theme.colors?.windowBorder || '#808080';
            const titlebarBg = theme.colors?.titlebarBg || 'linear-gradient(to right, #0000ff, #4080ff)';
            
            return `
                <div class="theme-option ${isSelected}" data-theme="${key}">
                    <div class="theme-preview">
                        <div class="theme-window" style="background: ${windowBg}; border-color: ${windowBorder};">
                            <div class="theme-titlebar" style="background: ${titlebarBg};"></div>
                        </div>
                    </div>
                    <div class="theme-name">${theme.name}</div>
                </div>
            `;
        }).join('');
        
        // Build wallpaper options HTML
        const wallpaperOptionsHTML = Object.entries(wallpapers).slice(0, 7).map(([key, wallpaper]) => {
            const isSelected = this.setupData.wallpaper === key ? 'selected' : '';
            const bgValue = this.wallpaperPreviewStyle(wallpaper);
            
            return `
                <div class="wallpaper-option ${isSelected}" data-wallpaper="${key}">
                    <div class="wallpaper-preview" style="background: ${bgValue};"></div>
                    <div class="wallpaper-name">${wallpaper.name}</div>
                </div>
            `;
        }).join('');
        
        content.innerHTML = `
            <div class="setup-step personalization-step">
                <h2>Personalize Your Experience</h2>
                <p class="step-description">Choose how you want ElxaOS to look and feel!</p>
                
                <div class="personalization-content">
                    <div class="theme-section">
                        <h3>${ElxaIcons.renderAction('personalize')} Color Theme</h3>
                        <div class="theme-options">
                            ${themeOptionsHTML}
                        </div>
                    </div>
                    
                    <div class="wallpaper-section">
                        <h3>${ElxaIcons.renderAction('image')} Desktop Background</h3>
                        <div class="wallpaper-options">
                            ${wallpaperOptionsHTML}
                        </div>
                    </div>
                    
                    <div class="preview-section">
                        <h3>${ElxaIcons.renderAction('eye')} Preview</h3>
                        <div class="desktop-preview">
                            <div class="preview-desktop" id="desktopPreview">
                                <div class="preview-icons">
                                    <div class="preview-icon">${ElxaIcons.render('computer', 'ui')}<br><span>My Computer</span></div>
                                    <div class="preview-icon">${ElxaIcons.render('recycle-bin', 'ui')}<br><span>Recycle Bin</span></div>
                                    <div class="preview-icon">${ElxaIcons.renderAction('file-document')}<br><span>Document</span></div>
                                </div>
                                <div class="preview-taskbar" id="taskbarPreview">
                                    <div class="preview-start">Start</div>
                                    <div class="preview-clock">12:34 PM</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Setup theme selection
        document.querySelectorAll('.theme-option').forEach(option => {
            option.addEventListener('click', () => {
                document.querySelectorAll('.theme-option').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
                this.setupData.theme = option.dataset.theme;
                this.updatePersonalizationPreview();
            });
        });
        
        // Setup wallpaper selection
        document.querySelectorAll('.wallpaper-option').forEach(option => {
            option.addEventListener('click', () => {
                document.querySelectorAll('.wallpaper-option').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
                this.setupData.wallpaper = option.dataset.wallpaper;
                this.updatePersonalizationPreview();
            });
        });
        
        // Initial preview update
        this.updatePersonalizationPreview();
    }

    updatePersonalizationPreview() {
        const desktopPreview = document.getElementById('desktopPreview');
        const taskbarPreview = document.getElementById('taskbarPreview');
        
        if (!desktopPreview || !taskbarPreview) return;
        
        const themes = elxaOS?.themeService?.themes || {};
        const wallpapers = elxaOS?.themeService?.wallpapers || {};
        
        const currentTheme = themes[this.setupData.theme] || themes.classic;
        const currentWallpaper = wallpapers[this.setupData.wallpaper] || wallpapers.default;
        
        // Update desktop background
        if (currentWallpaper.value) {
            desktopPreview.style.background = this.wallpaperPreviewStyle(currentWallpaper);
        }
        
        // Update taskbar colors
        if (currentTheme.colors) {
            taskbarPreview.style.background = currentTheme.colors.taskbarBg || '#c0c0c0';
            taskbarPreview.style.borderColor = currentTheme.colors.taskbarBorder || '#ffffff';
        }
    }

    wallpaperPreviewStyle(wallpaper) {
        return wallpaper.type === 'image' ? `url('${wallpaper.thumbnail || wallpaper.value}') center / cover no-repeat` : wallpaper.value || '#008080';
    }

    renderInstallation() {
        const content = document.getElementById('setupContent');
        
        const rows = this.programsToInstall.map((program, index) => `
            <li class="program-item" id="program-${index}">
                ${this.setupIcon(program.iconId)}
                <span>${program.name}</span>
                <span class="program-status">Waiting</span>
            </li>`).join('');

        content.innerHTML = `
            <section class="installation-step">
                <h2>Setting Up ElxaOS</h2>
                <p class="step-description">Please wait while we install and configure your programs.</p>
                <div class="setup-progress-label">
                    <span id="installationStatus" role="status">Preparing installation…</span>
                    <span id="overallProgressText">0%</span>
                </div>
                <progress id="overallProgress" value="0" max="${this.programsToInstall.length}"
                          aria-label="Overall installation progress"></progress>
                <ol class="program-list" tabindex="0" aria-label="Program installation status">${rows}</ol>
                <dl class="setup-details">
                    <div><dt>Installing to</dt><dd>C:\\ElxaOS\\</dd></div>
                    <div><dt>User</dt><dd id="setupInstallUser"></dd></div>
                    <div><dt>Time zone</dt><dd id="setupInstallZone"></dd></div>
                </dl>
            </section>`;
        content.querySelector('#setupInstallUser').textContent = this.setupData.userName;
        content.querySelector('#setupInstallZone').textContent = this.setupData.timeZone;
        this.installationStep = 0;
        this.installPrograms();
    }

    installPrograms() {
        const status = document.getElementById('installationStatus');
        const program = this.programsToInstall[this.installationStep];
        if (!program) {
            status.textContent = 'Installation complete!';
            this.updateNavigationButtons();
            this.installationTimer = setTimeout(() => this.nextStep(), 2000);
            return;
        }

        const row = document.getElementById(`program-${this.installationStep}`);
        const label = row.querySelector('.program-status');
        row.classList.add('installing');
        label.textContent = 'Installing…';
        status.textContent = `Installing ${program.name}…`;

        // Only the overall meter is displayed, so update it once per completed program.
        this.installationTimer = setTimeout(() => {
            if (!row.isConnected) return;
            row.classList.replace('installing', 'complete');
            label.textContent = '✓  Complete';
            this.installationStep++;
            document.getElementById('overallProgress').value = this.installationStep;
            const percent = Math.round(100 * this.installationStep / this.programsToInstall.length);
            document.getElementById('overallProgressText').textContent = `${percent}%`;
            this.installPrograms();
        }, 900 + Math.random() * 800);
    }

    renderComplete() {
        const content = document.getElementById('setupContent');
        content.innerHTML = `
            <div class="setup-step complete-step">
                <div class="complete-hero">
                    <div class="complete-icon">${ElxaIcons.renderAction('check-circle')}</div>
                    <h1>Welcome to ElxaOS!</h1>
                    <p class="complete-subtitle">Setup is now complete</p>
                </div>
                
                <div class="complete-content">
                    <div class="welcome-message">
                        <h3>Hello, ${this.setupData.userName}! <span class="mdi mdi-hand-wave elxa-icon-ui"></span></h3>
                        <p>Your ElxaOS system is ready to use. Here's what we've set up for you:</p>
                    </div>
                    
                    <div class="setup-summary">
                        <div class="summary-grid">
                            <div class="summary-item">
                                <div class="summary-icon">${renderAvatar(this.setupData.userAvatar)}</div>
                                <div class="summary-text">
                                    <strong>Your Account</strong>
                                    <div>${this.setupData.userName}</div>
                                </div>
                            </div>
                            <div class="summary-item">
                                <div class="summary-icon">${ElxaIcons.renderAction('globe')}</div>
                                <div class="summary-text">
                                    <strong>Location</strong>
                                    <div>${this.setupData.timeZone}</div>
                                </div>
                            </div>
                            <div class="summary-item">
                                <div class="summary-icon">${ElxaIcons.renderAction('personalize')}</div>
                                <div class="summary-text">
                                    <strong>Theme</strong>
                                    <div>${elxaOS?.themeService?.themes[this.setupData.theme]?.name || 'Classic'}</div>
                                </div>
                            </div>
                            <div class="summary-item">
                                <div class="summary-icon">${ElxaIcons.renderAction('install')}</div>
                                <div class="summary-text">
                                    <strong>Programs</strong>
                                    <div>${this.programsToInstall.length} installed</div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="getting-started">
                        <h3>${ElxaIcons.renderAction('rocket')} Getting Started</h3>
                        <div class="tips-grid">
                            <div class="tip-item">
                                <div class="tip-icon"><span class="mdi mdi-cursor-default elxa-icon-ui"></span></div>
                                <div class="tip-text">
                                    <strong>Desktop</strong>
                                    <p>Right-click the desktop to personalize themes and wallpapers</p>
                                </div>
                            </div>
                            <div class="tip-item">
                                <div class="tip-icon">${ElxaIcons.render('fileManager', 'ui')}</div>
                                <div class="tip-text">
                                    <strong>File Manager</strong>
                                    <p>Double-click "My Computer" to explore your files</p>
                                </div>
                            </div>
                            <div class="tip-item">
                                <div class="tip-icon">${ElxaIcons.render('browser', 'ui')}</div>
                                <div class="tip-text">
                                    <strong>Internet</strong>
                                    <p>Use Snoogle Browser to explore Snakesian websites</p>
                                </div>
                            </div>
                            <div class="tip-item">
                                <div class="tip-icon">${ElxaIcons.renderAction('gamepad')}</div>
                                <div class="tip-text">
                                    <strong>Games</strong>
                                    <p>Visit the Snakesian app store to download and install games</p>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div class="complete-footer">
                        <div class="thank-you">
                            <p>Thank you for choosing ElxaOS! We hope you have an amazing experience.</p>
                            <p class="signature">&mdash; Mr. Snake-e and the ElxaCorp Team ${ElxaIcons.renderAction('flag')}</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // Navigation methods
    nextStep() {
        if (this.currentStep >= this.steps.length - 1) {
            this.completeSetup();
            return;
        }
        
        if (!this.validateCurrentStep()) {
            this.showValidationError();
            return;
        }
        
        this.currentStep++;
        this.renderCurrentStep();
    }

    previousStep() {
        if (this.currentStep <= 0) return;
        
        this.currentStep--;
        this.renderCurrentStep();
    }

    showValidationError() {
        const errorMessages = {
            1: 'Please accept the license agreement to continue.',
            2: (() => {
                if (!this.setupData.userName.trim()) return 'Please enter your name to continue.';
                if (!this.setupData.userPassword) return 'Please create a password to continue.';
                if (this.setupData.userPassword !== this.setupData.confirmPassword) return 'Passwords do not match. Please check and try again.';
                return 'Please complete all fields to continue.';
            })()
        };
        
        const message = errorMessages[this.currentStep] || 'Please complete this step to continue.';
        this.showMessage(message, 'warning');
    }

    async completeSetup() {
        console.log('\ud83c\udfaf Completing ElxaOS setup...');
        
        // Save user data and create account
        this.saveSetupData();
        
        // Apply theme settings
        this.applySettings();
        
        // Initialize file system with defaults
        this.initializeFileSystem();
        
        // Show completion message
        this.showMessage('ElxaOS setup complete! Welcome!', 'success');
        
        // Remove setup UI and transition to login
        setTimeout(() => {
            this.removeSetupUI();
            this.transitionToLogin();
        }, 2000);
    }

    async transitionToLogin() {
        try {
            // Check if login service is available
            if (typeof elxaOS !== 'undefined' && elxaOS.loginService) {
                console.log('\ud83d\udd11 Transitioning to login service...');
                
                // Force reload the users in the login service
                if (elxaOS.loginService.loadSavedUsers) {
                    await elxaOS.loginService.loadSavedUsers();
                }
                
                // Show login screen
                elxaOS.loginService.showLoginScreen();
                
                // Show welcome message for the new user
                setTimeout(() => {
                    const username = localStorage.getItem('elxaOS-setup-user');
                    this.showMessage(`Setup complete! Welcome, ${this.setupData.userName}! Your username is "${username}"`, 'success');
                }, 1500);
                
            } else {
                // Fallback: show desktop directly
                console.log('\u26a0\ufe0f Login service not available, showing desktop directly');
                this.launchElxaOS();
            }
        } catch (error) {
            console.error('\u274c Failed to transition to login:', error);
            this.launchElxaOS(); // Fallback
        }
    }

    saveSetupData() {
        try {
            // Generate a safe username
            let username = this.setupData.userName.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (!username || username.length < 2) {
                username = 'user' + Math.floor(Math.random() * 1000); // Fallback username
            }
            
            // Create user in login service format
            const newUser = {
                username: username,
                password: this.setupData.userPassword, // Use the user's chosen password
                displayName: this.setupData.userName,
                avatar: this.setupData.userAvatar,
                created: new Date(),
                lastLogin: null,
                loginCount: 0,
                timeZone: this.setupData.timeZone,
                language: this.setupData.language,
                isSetupUser: true
            };
            
            // Start with default login service structure
            const users = {
                // Keep a default user but mark it as inactive
                user: {
                    username: 'user',
                    password: '3722',
                    displayName: 'Default User',
                    avatar: '\ud83d\udc64',
                    created: new Date(),
                    lastLogin: null,
                    loginCount: 0,
                    isDefault: true,
                    isActive: false
                }
            };
            
            // Add the new user and make them the primary user
            users[username] = newUser;
            
            // Save users to localStorage
            localStorage.setItem('elxaOS-users', JSON.stringify(users));
            
            // Mark setup as complete and set primary user
            localStorage.setItem('elxaOS-setup-complete', 'true');
            localStorage.setItem('elxaOS-setup-user', username);
            localStorage.setItem('elxaOS-primary-user', username);
            
            // Save theme preferences
            const themeSettings = {
                currentTheme: this.setupData.theme,
                currentWallpaper: this.setupData.wallpaper,
                customThemes: {}
            };
            localStorage.setItem('elxaOS-theme-settings', JSON.stringify(themeSettings));
            
            console.log('\ud83d\udcbe Setup data saved, user created:', username);
            
        } catch (error) {
            console.error('\u274c Failed to save setup data:', error);
        }
    }

    applySettings() {
        try {
            // Apply theme and wallpaper if theme service is available
            if (elxaOS && elxaOS.themeService) {
                elxaOS.themeService.setTheme(this.setupData.theme);
                elxaOS.themeService.setWallpaper(this.setupData.wallpaper);
                console.log('\ud83c\udfa8 Theme settings applied');
            }
        } catch (error) {
            console.error('\u274c Failed to apply settings:', error);
        }
    }

    initializeFileSystem() {
        // The file system will be initialized by the main ElxaOS system
        // We just need to make sure it has the default structure
        console.log('\ud83d\udcc1 File system will be initialized by ElxaOS');
    }

    removeSetupUI() {
        const setupContainer = document.getElementById('elxaosSetup');
        if (setupContainer) {
            setupContainer.remove();
        }
    }

    launchElxaOS() {
        // Show the desktop and taskbar
        try {
            const desktop = document.getElementById('desktop');
            const taskbar = document.querySelector('.taskbar');
            
            if (desktop) desktop.style.display = 'block';
            if (taskbar) taskbar.style.display = 'flex';
            
            console.log('\ud83d\ude80 ElxaOS launched successfully!');
            
            // Show welcome message
            setTimeout(() => {
                this.showMessage(`Welcome to ElxaOS, ${this.setupData.userName}!`, 'success');
            }, 1000);
            
        } catch (error) {
            console.error('\u274c Failed to launch ElxaOS:', error);
        }
    }

    // Utility methods
    playSetupSound() {
        // Play Windows startup-style sound if available
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            // Play a nice startup chord
            oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5
            oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1); // E5
            oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2); // G5
            
            gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 1);
            
        } catch (error) {
            // Sound not available, continue silently
            console.log('\ud83d\udd07 Setup sound not available');
        }
    }

    showMessage(text, type = 'info') {
        ElxaUI.showMessage(text, type);
    }
}

// Initialize setup wizard
document.addEventListener('DOMContentLoaded', () => {
    // Create global instance
    window.elxaOSSetup = new ElxaOSSetupWizard();
    
    // Function to check and run setup
    window.checkAndRunSetup = () => {
        if (window.elxaOSSetup && window.elxaOSSetup.shouldRunSetup()) {
            console.log('\ud83d\ude80 First time setup detected - launching setup wizard');
            window.elxaOSSetup.startSetup();
            return true;
        }
        return false;
    };
    
    // Function for Task Manager to trigger setup after data clear
    window.triggerElxaOSSetup = () => {
        if (window.elxaOSSetup) {
            window.elxaOSSetup.triggerSetupAfterClear();
        }
    };
    
    console.log('\u2705 ElxaOS Setup Wizard ready');
});
