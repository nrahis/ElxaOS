// =================================
// SNOOGLE BROWSER WITH WIFI INTEGRATION
// =================================
class BrowserProgram {
    static xeocitiesDirectoryKey = 'xeocities:directory';

    static loadXeocities() {
        return SimpleGame.loadResources(['css/programs/xeocities.css', 'js/programs/xeocities.js?v=shared-reader-1']);
    }

    constructor(windowManager, fileSystem, eventBus) {
        this.windowManager = windowManager;
        this.fileSystem = fileSystem;
        this.eventBus = eventBus;
        this.windowId = null;
        this.currentUrl = '';
        this.pageVersion = 0;
        this.history = [];
        this.currentHistoryIndex = -1;
        this.favorites = [];
        this.isConnected = false;
        this.websiteRegistry = {};
        this.registryRequest = null;
        this.visitorCount = this.getVisitorCount();
        this.documentClickHandler = null; // Track document-level listener for cleanup

        this.setupEventListeners();
        this.loadUserData();
    }

    // Check if the browser window is still valid
    isWindowValid() {
        return this.windowId && this.windowManager.windows.has(this.windowId);
    }

    // Safe method to get window element with validation
    getWindowElement() {
        if (!this.isWindowValid()) {
            return null;
        }
        return this.windowManager.windows.get(this.windowId).element;
    }

    getVisitorCount() {
        // Generate a fake but consistent visitor count
        const base = 2847;
        const today = new Date().toDateString();
        const hash = today.split('').reduce((a, b) => {
            a = ((a << 5) - a) + b.charCodeAt(0);
            return a & a;
        }, 0);
        return base + Math.abs(hash % 1000);
    }

    // Shared by the browser and the homepage editor's publish check.
    get registryReady() {
        return this.registryRequest ??= this.loadWebsiteRegistry();
    }

    async loadWebsiteRegistry() {
        try {
            console.log('📁 Loading website registry from JSON...');

            // Try multiple possible paths
            const possiblePaths = [
                './js/programs/website-registry.json',
                './website-registry.json',
                'js/programs/website-registry.json',
                '/js/programs/website-registry.json'
            ];

            let data = null;
            let successfulPath = null;

            for (const path of possiblePaths) {
                try {
                    console.log(`🔍 Trying path: ${path}`);
                    const response = await fetch(path, { cache: 'no-cache' });
                    if (response.ok) {
                        data = await response.json();
                        successfulPath = path;
                        console.log(`✅ Successfully loaded from: ${path}`);
                        break;
                    } else {
                        console.log(`❌ Path failed with status: ${response.status}`);
                    }
                } catch (pathError) {
                    console.log(`❌ Path ${path} failed:`, pathError.message);
                }
            }

            if (!data) {
                throw new Error('Could not load website registry from any path');
            }

            // Check if data has websites property or is the websites object directly
            if (data.websites) {
                this.websiteRegistry = data.websites;
                console.log(`✅ Loaded ${Object.keys(this.websiteRegistry).length} websites from data.websites`);
            } else if (typeof data === 'object' && Object.keys(data).length > 0) {
                this.websiteRegistry = data;
                console.log(`✅ Loaded ${Object.keys(this.websiteRegistry).length} websites directly from data`);
            } else {
                throw new Error('JSON data does not contain valid website registry');
            }

        } catch (error) {
            this.registryRequest = null; // Retry on the next open after a failed fetch.
            console.error('❌ Failed to load website registry:', error);
            console.log('🔧 Using fallback website registry');
            this.websiteRegistry = {
                'snoogle.ex': {
                    title: 'Snoogle - Search the ExWeb',
                    type: 'homepage',
                    searchData: {
                        keywords: ['search', 'home', 'snoogle'],
                        description: 'Search the ExWeb and discover amazing websites!',
                        category: 'Search'
                    }
                },
                'elxamail.ex': {
                    title: 'ElxaMail - Your Gateway to the ExWeb',
                    type: 'file',
                    path: './assets/interwebs/exmail/index.html',
                    searchData: {
                        keywords: ['email', 'mail', 'messaging'],
                        description: 'Snakesia\'s premier email service.',
                        category: 'Utilities'
                    }
                }
            };
            console.log('✅ Fallback registry loaded with', Object.keys(this.websiteRegistry).length, 'websites');
        }
    }

    setupEventListeners() {
        // WiFi listeners — kept alive for the lifetime of the program object.
        // Each handler guards itself with isWindowValid() so they're safe when
        // no browser window is open.
        this.eventBus.on('wifi.connected', (data) => {
            console.log('🌐 Browser: WiFi connected', data);
            this.isConnected = true;
            this.updateConnectionStatus();
            this.refreshCurrentPageSafe();
        });

        this.eventBus.on('wifi.disconnected', () => {
            console.log('🌐 Browser: WiFi disconnected');
            this.isConnected = false;
            this.updateConnectionStatus();
            this.refreshCurrentPageSafe();
        });

        // Window close — clean up DOM-specific listeners
        this.eventBus.on('window.closed', (data) => {
            if (data.id === this.windowId) {
                console.log('🌐 Browser: Window closed, cleaning up...');
                this.clearPageScripts();
                this.cleanupDocumentListeners();
                this.windowId = null;
            }
        });
    }

    // Remove document-level listeners that were added in setupBrowserEvents
    cleanupDocumentListeners() {
        if (this.documentClickHandler) {
            document.removeEventListener('click', this.documentClickHandler);
            this.documentClickHandler = null;
        }
    }

    // Safe version of refreshCurrentPage that checks window validity
    refreshCurrentPageSafe() {
        if (!this.isWindowValid()) {
            console.log('🌐 Browser: Skipping refresh - window no longer valid');
            return;
        }
        this.refreshCurrentPage();
    }

    // Update connection status in the browser UI
    updateConnectionStatus() {
        if (!this.isWindowValid()) return;

        const win = this.getWindowElement();
        if (!win) return;

        const toolbar = win.querySelector('.browser-toolbar');
        if (!toolbar) return;

        // Remove existing connection indicator
        const existingIndicator = toolbar.querySelector('.connection-status');
        if (existingIndicator) {
            existingIndicator.remove();
        }

        // Build new connection indicator
        const indicator = document.createElement('div');

        if (this.isConnected) {
            indicator.className = 'connection-status connection-online';
            const connectionInfo = elxaOS.wifiService?.getConnectionInfo();
            if (connectionInfo) {
                indicator.innerHTML = `${ElxaIcons.renderAction('wifi')} ${connectionInfo.network} (${Math.round(connectionInfo.signalStrength)}/5)`;
                indicator.title = `Connected to ${connectionInfo.network}\nSecurity: ${connectionInfo.security}\nFrequency: ${connectionInfo.frequency}`;
            } else {
                indicator.innerHTML = `${ElxaIcons.renderAction('wifi')} Online`;
            }
        } else {
            indicator.className = 'connection-status connection-offline';
            indicator.innerHTML = `${ElxaIcons.renderAction('wifi-off')} Offline`;
            indicator.title = 'No internet connection - Click to connect to WiFi';
            indicator.style.cursor = 'pointer';
            indicator.addEventListener('click', () => {
                if (elxaOS.wifiService) {
                    elxaOS.wifiService.showWiFiDialog();
                }
            });
        }

        // Insert before the browser actions
        const actions = toolbar.querySelector('.browser-actions');
        if (actions) {
            toolbar.insertBefore(indicator, actions);
        } else {
            toolbar.appendChild(indicator);
        }
    }

    async syncXeocities() {
        await this.registryReady;
        this.setXeocitiesDirectory(await elxaDB.get(BrowserProgram.xeocitiesDirectoryKey) || []);
    }

    setXeocitiesDirectory(directory) {
        for (const url of this.xeocitiesUrls || []) delete this.websiteRegistry[url];
        this.xeocitiesUrls = [];
        for (const {owner, url, title} of directory) {
            if (!/^[a-z0-9-]{1,32}-xeocities\.ex(?:\/[a-z0-9-]{1,48})?$/.test(url) || this.websiteRegistry[url]) continue;
            this.websiteRegistry[url] = {type: 'xeocities', owner, title,
                searchData: {keywords: ['xeocities', 'homepage', url], category: 'Personal', description: 'A personal homepage made in HomePage Builder.'}};
            this.xeocitiesUrls.push(url);
        }
    }

    openDesktopAppUrl(url) {
        if (typeof url !== 'string') return false;
        if (/^(?:https?:\/\/)?snake-e\.corp\.ex\/portal\/?(?:[?#].*)?$/i.test(url.trim())) {
            elxaOS.launchProgram('employee-portal');
            return true;
        }
        const match = /^(?:https?:\/\/)?(elxastore|sssteam)\.ex\/?(?:#product=([\w-]+))?$/i.exec(url.trim());
        if (!match) return false;
        elxaOS.launchProgram(match[1].toLowerCase(), match[2]);
        return true;
    }

    async launch(startUrl) {
        if (this.openDesktopAppUrl(startUrl)) return;
        await this.syncXeocities();
        if (this.windowId && this.windowManager.windows.has(this.windowId)) {
            this.windowManager.showWindow(this.windowId);
            this.windowManager.focusWindow(this.windowId);
            // If a URL was requested, navigate to it in the existing window
            if (startUrl) this.loadPage(startUrl);
            return;
        }

        // Ensure website registry is loaded before launching
        if (Object.keys(this.websiteRegistry).length === 0) {
            await this.loadWebsiteRegistry();
        }

        // Check current WiFi status
        if (elxaOS.wifiService) {
            this.isConnected = elxaOS.wifiService.isOnline();
        }

        this.windowId = `browser-${Date.now()}`;

        const browserHtml = this.createBrowserHTML();

        const win = this.windowManager.createWindow(
            this.windowId,
            `${ElxaIcons.render('browser', 'ui')} Snoogle Browser`,
            browserHtml,
            {
                width: '800px',
                height: '600px',
                x: '50px',
                y: '50px'
            }
        );

        win.classList.add('browser-window');
        this.setupBrowserEvents();

        // Update connection status indicator
        this.updateConnectionStatus();

        // Update extensions button (shows shield if NoAds Pro is active)
        this.updateExtensionsButton();

        // Load requested URL or homepage
        if (startUrl) {
            this.loadPage(startUrl);
        } else {
            this.navigateToHome();
        }
    }

    createBrowserHTML() {
        return `
            <div class="browser-toolbar">
                <button class="nav-button" id="backBtn" title="Back" disabled>${ElxaIcons.renderAction('back')}</button>
                <button class="nav-button" id="forwardBtn" title="Forward" disabled>${ElxaIcons.renderAction('forward')}</button>
                <button class="nav-button" id="refreshBtn" title="Refresh">${ElxaIcons.renderAction('refresh')}</button>
                <div class="address-bar">
                    <input type="text" class="url-input" id="urlInput" placeholder="Enter URL or search...">
                    <button class="go-button" id="goBtn">Go</button>
                </div>
                <div class="browser-actions">
                    <button class="home-button" id="homeBtn" title="Home">${ElxaIcons.renderAction('home')}</button>
                    <button class="favorite-button" id="favoriteBtn" title="Add to Favorites">${ElxaIcons.renderAction('star-outline')}</button>
                    <button class="nav-button" id="wifiBtn" title="WiFi Settings">${ElxaIcons.renderAction('wifi')}</button>
                    <button class="nav-button" id="extensionsBtn" title="Extensions">${ElxaIcons.renderAction('puzzle')}</button>
                    <button class="nav-button" id="menuBtn" title="Menu">${ElxaIcons.renderAction('menu')}</button>
                </div>
            </div>
            <div class="browser-content">
                <div class="browser-sidebar" id="browserSidebar">
                    <div class="sidebar-tabs">
                        <button class="sidebar-tab active" data-tab="favorites">${ElxaIcons.renderAction('star')} Favorites</button>
                        <button class="sidebar-tab" data-tab="history">${ElxaIcons.renderAction('history')} History</button>
                    </div>
                    <div class="sidebar-content" id="sidebarContent">
                        <!-- Sidebar content will be populated dynamically -->
                    </div>
                </div>
                <div class="browser-viewport">
                    <div class="browser-page" id="browserPage">
                        <div class="browser-loading" id="browserLoading" style="display: none;"></div>
                    </div>
                </div>
            </div>
            <div class="browser-menu" id="browserMenu" style="display: none;">
                <div class="browser-menu-item" data-action="favorites">${ElxaIcons.renderAction('star')} Show Favorites</div>
                <div class="browser-menu-item" data-action="history">${ElxaIcons.renderAction('history')} Show History</div>
                <div class="browser-menu-separator"></div>
                <div class="browser-menu-item" data-action="clearHistory">${ElxaIcons.renderAction('delete')} Clear History</div>
                <div class="browser-menu-item" data-action="clearFavorites">${ElxaIcons.renderAction('close')} Clear Favorites</div>
                <div class="browser-menu-separator"></div>
                <div class="browser-menu-item" data-action="wifiSettings">${ElxaIcons.renderAction('wifi')} WiFi Settings</div>
            </div>
            <div class="extensions-panel" id="extensionsPanel" style="display: none;"></div>
        `;
    }

    setupBrowserEvents() {
        const win = this.getWindowElement();
        if (!win) return;

        // Navigation buttons
        win.querySelector('#backBtn').addEventListener('click', () => this.goBack());
        win.querySelector('#forwardBtn').addEventListener('click', () => this.goForward());
        win.querySelector('#refreshBtn').addEventListener('click', () => this.refresh());
        win.querySelector('#homeBtn').addEventListener('click', () => this.navigateToHome());

        // WiFi button
        win.querySelector('#wifiBtn').addEventListener('click', () => {
            if (elxaOS.wifiService) {
                elxaOS.wifiService.showWiFiDialog();
            }
        });

        // URL input and Go button
        const urlInput = win.querySelector('#urlInput');
        const goBtn = win.querySelector('#goBtn');

        urlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.navigate(urlInput.value);
            }
        });

        goBtn.addEventListener('click', () => {
            this.navigate(urlInput.value);
        });

        // Favorite button
        win.querySelector('#favoriteBtn').addEventListener('click', () => this.toggleFavorite());

        // Extensions button
        const extensionsBtn = win.querySelector('#extensionsBtn');
        const extensionsPanel = win.querySelector('#extensionsPanel');
        extensionsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (extensionsPanel.style.display === 'none') {
                this.showExtensionsPanel();
            } else {
                extensionsPanel.style.display = 'none';
            }
        });

        // Menu button
        const menuBtn = win.querySelector('#menuBtn');
        const menu = win.querySelector('#browserMenu');

        menuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
        });

        // Close menu when clicking elsewhere — store ref for cleanup
        this.cleanupDocumentListeners(); // Remove any stale handler first
        this.documentClickHandler = () => {
            menu.style.display = 'none';
            extensionsPanel.style.display = 'none';
        };
        document.addEventListener('click', this.documentClickHandler);

        // Menu actions
        menu.addEventListener('click', (e) => {
            const action = e.target.closest('.browser-menu-item')?.dataset.action;
            if (action) {
                this.handleMenuAction(action);
                menu.style.display = 'none';
            }
        });

        // Sidebar tabs
        const sidebarTabs = win.querySelectorAll('.sidebar-tab');
        sidebarTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                sidebarTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.updateSidebar(tab.dataset.tab);
            });
        });

        this.updateSidebar('favorites');
    }

    navigate(input) {
        if (this.openDesktopAppUrl(input)) return;
        if (!input.trim()) {
            this.loadPage('snoogle.ex');
            return;
        }

        this.clearPageScripts();
        this.showLoading();

        // Simulate loading time
        this.navigationTimer = setTimeout(() => {
            this.hideLoading();

            // Check if it's a search query or URL
            if (input.includes('.ex') || input === 'directory' || this.websiteRegistry[input]) {
                this.loadPage(input);
            } else {
                this.performSearch(input);
            }
        }, 500);
    }

    async loadPage(url, options) {
        if (this.openDesktopAppUrl(url)) return;
        const page = this.getWindowElement()?.querySelector('#browserPage');
        if (!page) return;
        if (page.snoogleVisit?.historyItem) {
            page.snoogleVisit.historyItem.scrollTop = page.scrollTop;
        }
        // A file can still be loading when another navigation starts.
        const visit = {};
        page.snoogleVisit = visit;
        this.clearPageScripts();
        this.hideLoading();
        if (!this.isConnected) {
            this.showNoInternetPage();
            return;
        }

        const skipHistory = options && options.skipHistory;

        console.log(`🌐 Loading page: ${url}`);

        if (!skipHistory) {
            this.addToHistory(url);
        }
        const historyItem = this.history[this.currentHistoryIndex];
        const scrollTop = skipHistory ? historyItem?.scrollTop : undefined;
        this.currentUrl = url;
        this.updateAddressBar();
        this.updateNavigationButtons();
        this.updateFavoriteButton();

        switch (url) {
            case 'snoogle.ex':
            case '':
                this.showSnoogleHomepage();
                break;
            case 'directory':
                this.showSiteDirectory();
                break;
            default:
                if (url.includes('search:')) {
                    const query = url.replace('search:', '');
                    this.showSearchResults(query);
                } else {
                    await this.loadWebsite(url, scrollTop, options?.revalidate);
                }
                break;
        }
        if (page.snoogleVisit !== visit) return;
        if (scrollTop != null) page.scrollTo({ top: scrollTop, behavior: 'instant' });
        visit.historyItem = historyItem;
    }

    showSnoogleHomepage() {
        const totalSites = Object.keys(this.websiteRegistry).length - 2;

        const content = `
            <div class="snoogle-homepage">
                <div class="snoogle-header">
                    <div class="snoogle-logo">
                        <span class="letter-s1">S</span><span class="letter-n1">n</span><span class="letter-o1">o</span><span class="letter-o2">o</span><span class="letter-g1">g</span><span class="letter-l1">l</span><span class="letter-e1">e</span>
                    </div>
                    <div class="snoogle-tagline">Search the ExWeb</div>
                </div>

                <div class="snoogle-search-container">
                    <div class="snoogle-search">
                        <input type="text" class="search-input" id="snoogleSearchInput" placeholder="Search">
                        <button class="search-button" id="snoogleSearchBtn">Snoogle Search</button>
                    </div>
                    <div class="snoogle-buttons">
                        <button class="snoogle-btn" id="directoryBtn">Browse Directory</button>
                        <button class="snoogle-btn" id="randomBtn">I'm Feeling Lucky</button>
                    </div>
                </div>

                <div class="snoogle-stats">
                    <table class="stats-table">
                        <tr>
                            <td>ExWeb pages indexed:</td>
                            <td class="stats-number">${totalSites}</td>
                        </tr>
                        <tr>
                            <td>Active sites:</td>
                            <td class="stats-number">${totalSites}</td>
                        </tr>
                        <tr>
                            <td>Visitors today:</td>
                            <td class="stats-number">${this.visitorCount}</td>
                        </tr>
                    </table>
                    <p style="margin-top: 15px; font-size: 10px;">
                        &copy; 1997 Snoogle Corp. |
                        <a href="#" style="color: #0066cc;" onclick="elxaOS.programs.browser.loadPage('directory')">Browse Sites</a> |
                        About Snoogle
                    </p>
                </div>
            </div>
        `;

        this.setPageContent(content);
        this.setupSnoogleEvents();
    }

    setupSnoogleEvents() {
        const win = this.getWindowElement();
        if (!win) return;

        const searchInput = win.querySelector('#snoogleSearchInput');
        const searchBtn = win.querySelector('#snoogleSearchBtn');
        const directoryBtn = win.querySelector('#directoryBtn');
        const randomBtn = win.querySelector('#randomBtn');

        if (searchInput && searchBtn) {
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.performSearch(searchInput.value);
                }
            });

            searchBtn.addEventListener('click', () => {
                this.performSearch(searchInput.value);
            });
        }

        if (directoryBtn) {
            directoryBtn.addEventListener('click', () => {
                this.loadPage('directory');
            });
        }

        if (randomBtn) {
            randomBtn.addEventListener('click', () => {
                const mainSites = Object.keys(this.websiteRegistry).filter(url =>
                    (!url.includes('/') || this.websiteRegistry[url].type === 'external') &&
                    url !== 'directory' &&
                    this.websiteRegistry[url].type !== 'homepage'
                );

                if (mainSites.length > 0) {
                    const randomSite = mainSites[Math.floor(Math.random() * mainSites.length)];
                    this.loadPage(randomSite);
                }
            });
        }
    }

    setupPageLinkHandling() {
        const win = this.getWindowElement();
        if (!win) return;

        const browserPage = win.querySelector('#browserPage');

        // Remove any existing listeners to avoid duplicates
        if (this.linkClickHandler) {
            browserPage.removeEventListener('click', this.linkClickHandler);
        }

        // Create the link click handler
        this.linkClickHandler = (e) => {
            const link = e.target.closest('a');
            if (link && (link.href || link.getAttribute('href'))) {
                e.preventDefault();

                const href = link.getAttribute('href') || link.href;

                if (href.startsWith('#')) {
                    this.handleAnchorLink(href);
                } else if (href.startsWith('http://') || href.startsWith('https://')) {
                    console.log(`🌐 External link clicked: ${href} (ignoring silently)`);
                } else if (href.startsWith('mailto:') || href.startsWith('tel:')) {
                    console.log(`📧 Special link clicked: ${href} (ignoring silently)`);
                } else if (href.startsWith('javascript:')) {
                    console.log('🚫 Ignoring JavaScript link');
                    return;
                } else if (href === '/' || href === './index.html' || href === 'index.html' || href === './') {
                    this.navigateToSiteHome();
                } else {
                    this.handleRelativeLink(href);
                }
            }
        };

        browserPage.addEventListener('click', this.linkClickHandler);
    }

    handleAnchorLink(href) {
        const win = this.getWindowElement();
        if (!win) return;

        const browserPage = win.querySelector('#browserPage');
        const targetId = href.substring(1);
        if (!targetId) return;
        const targetElement = browserPage.querySelector('#' + CSS.escape(targetId));

        if (targetElement) {
            targetElement.scrollIntoView({ behavior: 'smooth' });
        }
    }

    navigateToSiteHome() {
        const baseUrl = this.getCurrentSiteBaseUrl();
        if (baseUrl) {
            console.log(`🏠 Navigating to site home: ${baseUrl}`);
            this.loadPage(baseUrl);
        }
    }

    getCurrentSiteBaseUrl() {
        if (this.currentUrl.includes('/')) {
            return this.currentUrl.split('/')[0];
        }
        return this.currentUrl.split('#')[0];
    }

    handleRelativeLink(href) {
        console.log(`🔗 handleRelativeLink called:`, {
            href: href,
            currentUrl: this.currentUrl,
            availableUrls: Object.keys(this.websiteRegistry).filter(url => url.startsWith(this.getCurrentSiteBaseUrl()))
        });

        let targetUrl;
        const baseUrl = this.getCurrentSiteBaseUrl();
        console.log(`🏠 Base URL: ${baseUrl}`);

        // Clean up the href
        let cleanPath = href;
        if (cleanPath.startsWith('./')) {
            cleanPath = cleanPath.substring(2);
        }
        if (cleanPath.startsWith('/')) {
            cleanPath = cleanPath.substring(1);
        }
        if (cleanPath.endsWith('.html')) {
            cleanPath = cleanPath.replace('.html', '');
        }

        console.log(`🧹 Clean path: ${cleanPath}`);

        if (this.websiteRegistry[cleanPath.split('#')[0]]) {
            console.log(`✅ Clean path is already a complete URL: ${cleanPath}`);
            targetUrl = cleanPath;
        } else if (cleanPath === 'index' || cleanPath === '') {
            targetUrl = baseUrl;
        } else {
            targetUrl = `${baseUrl}/${cleanPath}`;
        }

        console.log(`🎯 Target URL constructed: ${targetUrl}`);

        if (this.websiteRegistry[targetUrl.split('#')[0]]) {
            console.log(`✅ URL exists in registry, navigating...`);
            this.loadPage(targetUrl);
        } else {
            console.log(`❌ URL not found in registry`);
            console.log(`📋 Available URLs for this site:`,
                Object.keys(this.websiteRegistry).filter(url => url.startsWith(baseUrl))
            );

            // Try some common variations
            const variations = [
                `${baseUrl}/${cleanPath.toLowerCase()}`,
                `${baseUrl}/${cleanPath.toUpperCase()}`,
                `${baseUrl}/${cleanPath.charAt(0).toUpperCase() + cleanPath.slice(1)}`
            ];

            let foundVariation = null;
            for (const variation of variations) {
                if (this.websiteRegistry[variation]) {
                    foundVariation = variation;
                    break;
                }
            }

            if (foundVariation) {
                console.log(`✅ Found variation: ${foundVariation}`);
                this.loadPage(foundVariation);
            } else {
                console.log(`🚫 Page "${targetUrl}" not found, ignoring silently`);
            }
        }
    }

    performSearch(query) {
        if (!query.trim()) return;
        this.loadPage(`search:${query}`);
    }

    // Sanitize user input for safe HTML insertion
    escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    showSearchResults(query) {
        const results = this.searchWebsites(query);
        const resultCount = results.length;
        const safeQuery = this.escapeHtml(query);

        let content = `
            <div class="search-results-page">
                <div class="search-header">
                    <div class="search-logo">Snoogle</div>
                    <div class="search-stats">Results 1-${Math.min(10, resultCount)} of about ${resultCount} for <b>${safeQuery}</b> (0.${Math.floor(Math.random() * 89) + 10} seconds)</div>
                </div>
        `;

        if (results.length > 0) {
            results.slice(0, 10).forEach(site => {
                const isExternal = site.type === 'external';
                const isYouTube = isExternal && site.url.startsWith('youtube.com/');
                const urlDisplay = isExternal ? site.externalUrl.replace('https://', '').replace('www.', '') : `elxaos.interwebs/${site.url}`;
                let badges = '';
                if (isExternal) {
                    badges += `<span style="
                        display: inline-block; background: #e8f0fe; color: #1a73e8; font-size: 10px;
                        padding: 1px 6px; border-radius: 3px; margin-left: 6px; font-weight: 600;
                        vertical-align: middle;
                    ">${ElxaIcons.render('mdi-open-in-new', { size: 10, color: '#1a73e8' })} External Web</span>`;
                }
                if (isYouTube) {
                    badges += `<span style="
                        display: inline-block; background: #fce8e8; color: #cc0000; font-size: 10px;
                        padding: 1px 6px; border-radius: 3px; margin-left: 3px; font-weight: 600;
                        vertical-align: middle;
                    ">${ElxaIcons.render('mdi-youtube', { size: 10, color: '#cc0000' })} YouTube</span>`;
                }
                content += `
                    <div class="search-result">
                        <div class="result-url">${urlDisplay}</div>
                        <div class="result-title" onclick="elxaOS.programs.browser.loadPage('${site.url}')">${ElxaUI.escapeText(site.title)}${badges}</div>
                        <div class="result-description">${site.searchData.description}</div>
                    </div>
                `;
            });

            if (results.length > 10) {
                content += `
                    <div style="text-align: center; margin-top: 30px; padding-top: 15px; border-top: 1px solid #ccc;">
                        <div style="font-size: 11px; color: #666;">
                            Result Page: <b>1</b> 2 3 4 5 6 7 8 9 10 <a href="#" style="color: #0000ee;">Next</a>
                        </div>
                    </div>
                `;
            }
        } else {
            content += `
                <div class="no-results">
                    <h3>Your search - <b>${safeQuery}</b> - did not match any documents.</h3>
                    <p>Suggestions:</p>
                    <ul style="text-align: left; display: inline-block;">
                        <li>Make sure all words are spelled correctly.</li>
                        <li>Try different keywords.</li>
                        <li>Try more general keywords.</li>
                        <li>Browse our <a href="#" style="color: #0000ee;" onclick="elxaOS.programs.browser.loadPage('directory')">directory</a> instead.</li>
                    </ul>
                </div>
            `;
        }

        content += '</div>';
        this.setPageContent(content);
    }

    searchWebsites(query) {
        const keywords = query.toLowerCase().split(' ');
        const results = new Set();

        Object.entries(this.websiteRegistry).forEach(([url, site]) => {
            if (!site.searchData) return;
            if (url === 'directory' || site.type === 'homepage') return;

            const keywordMatch = site.searchData.keywords.some(keyword =>
                keywords.some(searchTerm => keyword.toLowerCase().includes(searchTerm))
            );
            const titleMatch = keywords.some(searchTerm =>
                site.title.toLowerCase().includes(searchTerm)
            );
            const descMatch = keywords.some(searchTerm =>
                site.searchData.description.toLowerCase().includes(searchTerm)
            );

            if (keywordMatch || titleMatch || descMatch) {
                results.add({
                    url,
                    site,
                    relevance: this.calculateRelevance(query, site)
                });
            }
        });

        return Array.from(results)
            .sort((a, b) => b.relevance - a.relevance)
            .map(result => ({ url: result.url, ...result.site }));
    }

    calculateRelevance(query, site) {
        let relevance = 0;
        const queryLower = query.toLowerCase();

        if (site.title.toLowerCase().includes(queryLower)) {
            relevance += 10;
        }

        site.searchData.keywords.forEach(keyword => {
            if (keyword.toLowerCase() === queryLower) {
                relevance += 5;
            } else if (keyword.toLowerCase().includes(queryLower)) {
                relevance += 2;
            }
        });

        if (site.searchData.description.toLowerCase().includes(queryLower)) {
            relevance += 1;
        }

        return relevance;
    }

    showSiteDirectory() {
        const categories = {
            'Government': 'Government',
            'Business': 'Business and Economy',
            'Shopping': 'Shopping',
            'Social': 'Society and Culture',
            'Gaming': 'Recreation and Games',
            'Science': 'Science and Nature',
            'History': 'History',
            'Education': 'Education',
            'Technology': 'Computers and Internet',
            'Personal': 'Regional and Personal',
            'Utilities': 'Reference',
            'Charity': 'Charity and Nonprofit'
        };

        const categorizedSites = {};
        Object.entries(this.websiteRegistry)
            .filter(([url, site]) => {
                return (!url.includes('/') || site.type === 'external') && url !== 'directory' && site.type !== 'homepage';
            })
            .forEach(([url, site]) => {
                const category = site.searchData.category;
                if (!categorizedSites[category]) {
                    categorizedSites[category] = [];
                }
                categorizedSites[category].push({ url, site });
            });

        // Build quick-nav links (only for categories that have sites)
        const navLinks = Object.entries(categories)
            .filter(([category]) => categorizedSites[category] && categorizedSites[category].length > 0)
            .map(([category, displayName]) =>
                `<a href="#" class="directory-nav-link" data-category="${category}">${displayName}</a>`
            ).join(' | ');

        const categoryHTML = Object.entries(categories)
            .map(([category, displayName]) => {
                if (!categorizedSites[category] || categorizedSites[category].length === 0) {
                    return '';
                }

                const sitesHTML = categorizedSites[category]
                    .sort((a, b) => a.site.title.localeCompare(b.site.title))
                    .map(({ url, site }) => {
                        const isExternal = site.type === 'external';
                        const isYouTube = isExternal && url.startsWith('youtube.com/');
                        let badges = '';
                        if (isExternal) {
                            badges += ` <span style="
                                display: inline-block; background: #e8f0fe; color: #1a73e8; font-size: 10px;
                                padding: 1px 5px; border-radius: 3px; margin-left: 4px; font-weight: 600;
                                vertical-align: middle;
                            ">${ElxaIcons.render('mdi-open-in-new', { size: 10, color: '#1a73e8' })} External Web</span>`;
                        }
                        if (isYouTube) {
                            badges += `<span style="
                                display: inline-block; background: #fce8e8; color: #cc0000; font-size: 10px;
                                padding: 1px 5px; border-radius: 3px; margin-left: 3px; font-weight: 600;
                                vertical-align: middle;
                            ">${ElxaIcons.render('mdi-youtube', { size: 10, color: '#cc0000' })} YouTube</span>`;
                        }
                        return `
                        <tr class="directory-site-row" data-title="${ElxaUI.escapeText(site.title.toLowerCase())}" data-desc="${ElxaUI.escapeText(site.searchData.description.toLowerCase())}" data-keywords="${ElxaUI.escapeText(site.searchData.keywords.join(' ').toLowerCase())}">
                            <td style="width: 20px;">&bull;</td>
                            <td>
                                <div class="site-link" onclick="elxaOS.programs.browser.loadPage('${url}')">${ElxaUI.escapeText(site.title)}${badges}</div>
                                <div class="site-description">${site.searchData.description}</div>
                            </td>
                        </tr>
                    `;}).join('');

                return `
                    <div class="category-section" id="dir-cat-${category}">
                        <h2>${displayName}</h2>
                        <table class="site-category-table">
                            ${sitesHTML}
                        </table>
                    </div>
                `;
            }).join('');

        const totalSites = Object.keys(this.websiteRegistry).length - 2;

        const content = `
            <div class="site-directory">
                <div class="directory-header">
                    <div class="directory-title">ExWeb Directory</div>
                    <div class="directory-subtitle">A guide to ${totalSites} useful and interesting sites</div>
                </div>
                <div class="directory-toolbar">
                    <div class="directory-search-box">
                        <input type="text" class="directory-search-input" id="directorySearchInput" placeholder="Filter sites...">
                    </div>
                    <div class="directory-nav">
                        ${navLinks}
                    </div>
                </div>
                <div id="directoryNoResults" class="directory-no-results" style="display:none;">No sites match your filter.</div>
                ${categoryHTML}
                <div class="directory-footer">
                    ${totalSites} sites listed &bull; Last updated: ${new Date().toLocaleDateString()}<br>
                    &copy; 1997 ElxaCorp &bull; <a href="#" style="color: #0066cc;" onclick="elxaOS.programs.browser.navigateToHome()">Back to Snoogle</a>
                </div>
            </div>
        `;

        this.setPageContent(content);
        this.setupDirectoryEvents();
    }

    setupDirectoryEvents() {
        const win = this.getWindowElement();
        if (!win) return;

        // Category quick-nav links
        const navLinks = win.querySelectorAll('.directory-nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const category = link.dataset.category;
                const target = win.querySelector(`#dir-cat-${category}`);
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });

        // Search/filter
        const searchInput = win.querySelector('#directorySearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                const query = searchInput.value.toLowerCase().trim();
                const rows = win.querySelectorAll('.directory-site-row');
                const sections = win.querySelectorAll('.category-section');
                const noResults = win.querySelector('#directoryNoResults');

                if (!query) {
                    // Show everything
                    rows.forEach(row => row.style.display = '');
                    sections.forEach(sec => sec.style.display = '');
                    if (noResults) noResults.style.display = 'none';
                    return;
                }

                let anyVisible = false;
                rows.forEach(row => {
                    const title = row.dataset.title || '';
                    const desc = row.dataset.desc || '';
                    const keywords = row.dataset.keywords || '';
                    const match = title.includes(query) || desc.includes(query) || keywords.includes(query);
                    row.style.display = match ? '' : 'none';
                    if (match) anyVisible = true;
                });

                // Hide category sections that have no visible rows
                sections.forEach(sec => {
                    const visibleRows = sec.querySelectorAll('.directory-site-row:not([style*="display: none"])');
                    sec.style.display = visibleRows.length > 0 ? '' : 'none';
                });

                if (noResults) noResults.style.display = anyVisible ? 'none' : 'block';
            });
        }
    }

    async loadSiteScripts(groups = []) {
        for (const urls of groups) await SimpleGame.loadResources(urls);
    }

    async loadWebsite(url, scrollTop, revalidate = false) {
        const site = this.websiteRegistry[url.split('#')[0]];
        if (!site) {
            return this.show404Page(url);
        }

        if (site.type === 'xeocities') {
            try {
                await BrowserProgram.loadXeocities();
            } catch (error) {
                console.warn('Could not load the Xeocities reader:', error);
                if (this.isWindowValid() && this.currentUrl === url) {
                    this.setPageContent('<p>The homepage reader could not load. Refresh this page to try again.</p>');
                }
                return;
            }
            if (this.isWindowValid() && this.currentUrl === url) return Xeocities.show(this, url, site);
            return;
        }

        if (site.type === 'homepage') {
            this.showSnoogleHomepage();
            return;
        }

        if (site.type === 'directory') {
            this.showSiteDirectory();
            return;
        }

        if (site.type === 'external') {
            this.showExternalLandingPage(url, site);
            return;
        }

        if (site.type === 'file') {
            const navigation = this.pageVersion;
            console.log(`📄 Loading website file: ${site.path}`);
            this.showLoading();

            try {
                const options = { cache: revalidate ? 'no-cache' : 'default' };
                const cssPaths = site.css ? [].concat(site.css) : [];
                const styles = cssPaths.map(async path => {
                    try {
                        const response = await fetch(path, options);
                        return response.ok ? await response.text() : '';
                    } catch (error) {
                        console.warn('Could not load site stylesheet:', path, error);
                        return '';
                    }
                });
                const [html, sheets] = await Promise.all([
                    fetch(site.path, options).then(response => {
                        if (!response.ok) throw new Error('HTTP ' + response.status);
                        return response.text();
                    }),
                    Promise.all(styles),
                    this.loadSiteScripts(site.scriptGroups)
                ]);
                const css = sheets.join('\n');
                const content = css ? `<style>${css}</style>${html}` : html;
                if (navigation !== this.pageVersion) return;
                this.setPageContent(content);
                const pageVersion = this.pageVersion;
                this.hideLoading();

                // Execute any scripts in the loaded content
                await this.executePageScripts(options);
                if (pageVersion !== this.pageVersion) return;

                // Set up link handling for this page
                this.setupPageLinkHandling();

                const fragment = url.split('#')[1];
                if (scrollTop == null && fragment && !fragment.startsWith('product=')) this.handleAnchorLink('#' + fragment);

                // Inject ad overlay (if ad blocker is not active)
                const adTarget = this.getWindowElement()?.querySelector('#browserPage');
                if (adTarget && typeof AdService !== 'undefined') {
                    AdService.injectAd(adTarget);
                }
            } catch (error) {
                if (navigation !== this.pageVersion) return;
                console.error('Error loading website:', error);
                this.hideLoading();
                this.showFileNotFoundPage(site, url);
            }
        }
    }

    showExternalLandingPage(url, site) {
        const externalUrl = site.externalUrl;
        const content = `
            <div style="
                display: flex; flex-direction: column; align-items: center; justify-content: center;
                min-height: 400px; padding: 40px 20px; text-align: center;
                font-family: 'Segoe UI', Tahoma, sans-serif; background: linear-gradient(135deg, #f0f4ff 0%, #e8f0fe 100%);
            ">
                <div style="
                    background: white; border-radius: 12px; padding: 40px 50px; box-shadow: 0 4px 20px rgba(0,0,0,0.1);
                    max-width: 500px; width: 100%;
                ">
                    <div style="font-size: 40px; margin-bottom: 16px;">
                        ${ElxaIcons.render('mdi-open-in-new', { size: 40, color: '#4285f4' })}
                    </div>
                    <div style="font-size: 20px; font-weight: 600; color: #333; margin-bottom: 8px;">
                        Leaving the ExWeb
                    </div>
                    <div style="font-size: 14px; color: #666; margin-bottom: 20px;">
                        Opening <b>${site.title}</b> in a new browser tab
                    </div>
                    <div style="
                        background: #f8f9fa; border-radius: 8px; padding: 12px 16px; margin-bottom: 24px;
                        font-family: monospace; font-size: 13px; color: #1a73e8; word-break: break-all;
                    ">
                        ${externalUrl}
                    </div>
                    <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
                        <button onclick="window.open('${externalUrl}', '_blank')" style="
                            background: #4285f4; color: white; border: none; padding: 10px 24px;
                            border-radius: 6px; font-size: 14px; cursor: pointer; font-weight: 500;
                        ">
                            ${ElxaIcons.render('mdi-open-in-new', { size: 16, color: '#fff' })} Open Site
                        </button>
                        <button onclick="elxaOS.programs.browser.navigateToHome()" style="
                            background: #f1f3f4; color: #333; border: none; padding: 10px 24px;
                            border-radius: 6px; font-size: 14px; cursor: pointer; font-weight: 500;
                        ">
                            Back to Snoogle
                        </button>
                    </div>
                    <div style="font-size: 11px; color: #999; margin-top: 20px;">
                        This site is on the real internet and is not part of the ExWeb.<br>
                        Popup blocker active? Click "Open Site" above.
                    </div>
                </div>
            </div>
        `;

        this.setPageContent(content);

        // Auto-open the external URL in a new tab
        window.open(externalUrl, '_blank');
    }

    async executePageScripts(options) {
        const container = this.getWindowElement()?.querySelector('#browserPage');
        if (!container) return;

        const scripts = Array.from(container.getElementsByTagName('script'));
        if (scripts.length === 0) return;

        const pageVersion = this.pageVersion;
        const timers = new Set();
        const clear = id => {
            if (!timers.delete(id)) return;
            clearTimeout(id); // DOM intervals and timeouts share their ID pool.
        };
        const pageTimers = {
            setTimeout: (callback, delay, ...args) => {
                if (this.pageVersion !== pageVersion) return;
                const id = setTimeout(() => {
                    timers.delete(id);
                    callback.apply(window, args);
                }, delay);
                timers.add(id);
                return id;
            },
            setInterval: (callback, delay, ...args) => {
                if (this.pageVersion !== pageVersion) return;
                const id = setInterval(callback, delay, ...args);
                timers.add(id);
                return id;
            },
            clearTimeout: clear,
            clearInterval: clear
        };
        (window.browserPageCleanup ??= []).push(() => timers.forEach(clear));

        // Execute each script in global scope — classes/functions survive
        // across scripts (no try-block wrapping that kills block-scoped decls)
        for (const script of scripts) {
            if (pageVersion !== this.pageVersion) return;
            try {
                let scriptCode = script.textContent;
                const srcAttr = script.getAttribute('src');

                if (srcAttr) {
                    try {
                        // Resolve relative paths using URL API for proper ../  handling
                        let fetchUrl = srcAttr;
                        if (!srcAttr.startsWith('http') && !srcAttr.startsWith('/')) {
                            const site = this.websiteRegistry[this.currentUrl.split('#')[0]];
                            if (site && site.path) {
                                const basePath = site.path.substring(0, site.path.lastIndexOf('/') + 1);
                                fetchUrl = new URL(basePath + srcAttr, window.location.href).href;
                            }
                        }
                        const srcResponse = await fetch(fetchUrl, options);
                        if (srcResponse.ok) {
                            scriptCode = await srcResponse.text();
                        } else {
                            console.warn('Failed to load script: ' + fetchUrl + ' (HTTP ' + srcResponse.status + ')');
                            continue;
                        }
                    } catch (e) {
                        console.warn('Failed to fetch script src: ' + srcAttr, e);
                        continue;
                    }
                }

                // Create a fresh script element with the fetched code — runs
                // in global scope so class/let/const declarations are visible
                // to subsequent scripts
                const newScript = document.createElement('script');
                if (pageVersion !== this.pageVersion || !script.isConnected) return;
                // Sites capture these for page UI timers. Desktop services use native timers.
                newScript.snoogleTimers = pageTimers;
                newScript.snoogleProduct = this.currentUrl.split('#product=')[1] || '';
                newScript.textContent = scriptCode;
                script.parentNode.replaceChild(newScript, script);
            } catch (e) {
                console.error('Error setting up page script:', e);
            }
        }

    }

    showFileNotFoundPage(site, url) {
        const content = `
            <div style="padding: 40px; text-align: center; background: white; min-height: 100%; font-family: Arial, sans-serif;">
                <div style="font-size: 48px; margin-bottom: 20px;">📄</div>
                <h1 style="color: #333; margin-bottom: 16px; font-size: 24px;">${site.title}</h1>
                <p style="color: #666; font-size: 14px; margin-bottom: 24px; max-width: 500px; margin-left: auto; margin-right: auto;">
                    ${site.searchData.description}
                </p>
                <div style="background: #ffffcc; padding: 20px; border: 1px solid #cccc99; max-width: 500px; margin: 0 auto 20px auto;">
                    <h3 style="color: #666; margin-bottom: 12px; font-size: 16px;">Under Construction</h3>
                    <p style="font-size: 12px; color: #666; line-height: 1.4;">
                        This website is currently being developed.<br>
                        The content file should be located at: <code>${site.path}</code>
                    </p>
                </div>
                <div style="margin-top: 30px;">
                    <button onclick="elxaOS.programs.browser.navigateToHome()"
                            style="background: #f0f0f0; border: 1px outset #ccc; color: #000; padding: 8px 16px; cursor: pointer; font-size: 11px; margin-right: 10px;">
                        Back to Snoogle
                    </button>
                    <button onclick="elxaOS.programs.browser.loadPage('directory')"
                            style="background: #f0f0f0; border: 1px outset #ccc; color: #000; padding: 8px 16px; cursor: pointer; font-size: 11px;">
                        Browse Directory
                    </button>
                </div>
            </div>
        `;

        this.setPageContent(content);
    }

    show404Page(url) {
        const content = `
            <div style="padding: 40px; text-align: center; background: white; min-height: 100%; font-family: Arial, sans-serif;">
                <div style="font-size: 72px; margin-bottom: 20px; color: #ccc;">404</div>
                <h1 style="color: #cc0000; margin-bottom: 16px; font-size: 24px;">Not Found</h1>
                <p style="color: #666; font-size: 14px; margin-bottom: 24px;">
                    The requested URL <code>${url}</code> was not found on this server.
                </p>
                <div style="margin-top: 30px;">
                    <button onclick="elxaOS.programs.browser.navigateToHome()"
                            style="background: #f0f0f0; border: 1px outset #ccc; color: #000; padding: 8px 16px; cursor: pointer; font-size: 11px; margin-right: 10px;">
                        Back to Snoogle
                    </button>
                    <button onclick="elxaOS.programs.browser.loadPage('directory')"
                            style="background: #f0f0f0; border: 1px outset #ccc; color: #000; padding: 8px 16px; cursor: pointer; font-size: 11px;">
                        Browse Directory
                    </button>
                </div>
            </div>
        `;

        this.setPageContent(content);
    }

    showNoInternetPage() {
        const adapterDisabled = elxaOS.wifiService?.adapterEnabled === false;
        const connectionInfo = elxaOS.wifiService?.getConnectionInfo();
        const availableNetworks = elxaOS.wifiService?.getAllNetworks?.() || [];

        let networksList = '';
        if (availableNetworks.length > 0) {
            networksList = `
                <div style="margin-top: 20px; text-align: left; max-width: 400px; margin-left: auto; margin-right: auto;">
                    <h4 style="color: #666; margin-bottom: 10px;">Available Networks:</h4>
                    ${availableNetworks.slice(0, 5).map(network => `
                        <div style="padding: 8px; background: #f9f9f9; border: 1px solid #ddd; margin-bottom: 4px; border-radius: 3px; display: flex; justify-content: space-between; align-items: center;">
                            <span>${network.name} ${network.security !== 'None' ? '🔒' : ''}</span>
                            <span style="font-size: 11px; color: #666;">
                                ${'█'.repeat(Math.max(1, Math.round(network.signalStrength)))}${'░'.repeat(5 - Math.max(1, Math.round(network.signalStrength)))}
                            </span>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        const content = `
            <div class="no-internet-page" style="padding: 40px; text-align: center; background: white; min-height: 100%; font-family: Arial, sans-serif;">
                <div style="font-size: 72px; margin-bottom: 20px;">📡</div>
                <div style="font-size: 24px; color: #333; margin-bottom: 16px;">No Internet Connection</div>
                <div style="color: #666; font-size: 14px; margin-bottom: 24px; max-width: 500px; margin-left: auto; margin-right: auto;">
                    ${adapterDisabled
                        ? 'The ElxaNet adapter is disabled in BIOS Setup. Enable Network on the Advanced tab to restore Wi-Fi.'
                        : 'Please connect to a wireless network to browse websites.'}
                </div>

                ${networksList}

                <div style="margin-top: 30px;">
                    <button onclick="elxaOS.wifiService.showWiFiDialog()"
                            style="background: #0066cc; color: white; border: none; padding: 12px 24px; border-radius: 4px; cursor: pointer; font-size: 14px; margin-right: 10px;">
                        ${adapterDisabled ? 'Network Control Center' : 'Connect to Network'}
                    </button>
                    <button onclick="elxaOS.programs.browser.refresh()"
                            style="background: #f0f0f0; border: 1px solid #ccc; color: #000; padding: 12px 24px; border-radius: 4px; cursor: pointer; font-size: 14px;">
                        Try Again
                    </button>
                </div>

                <div style="margin-top: 20px; font-size: 12px; color: #999;">
                    ${connectionInfo ?
                        `Last connected to: ${connectionInfo.network}` :
                        (adapterDisabled ? '' : 'Tip: ElxaNet provides free WiFi access points throughout Snakesia')
                    }
                </div>
            </div>
        `;

        this.setPageContent(content);
    }

    setPageContent(content) {
        const win = this.getWindowElement();
        if (!win) {
            console.log('🌐 Browser: Cannot set page content - window not valid');
            return;
        }

        const page = win.querySelector('#browserPage');
        if (page) {
            this.clearPageScripts();
            // Clear any active ad overlay
            if (typeof AdService !== 'undefined') AdService.clearAd();
            page.innerHTML = content;
            page.scrollTo({ top: 0, left: 0, behavior: 'instant' });

            const pageVersion = this.pageVersion;
            setTimeout(() => {
                if (this.pageVersion === pageVersion) this.setupPageLinkHandling();
            }, 50);
        }
    }

    clearPageScripts() {
        clearTimeout(this.navigationTimer);
        this.pageVersion++;

        if (window.browserPageCleanup) {
            window.browserPageCleanup.forEach(cleanupFn => {
                try {
                    cleanupFn();
                } catch (e) {
                    console.warn('Error during page cleanup:', e);
                }
            });
            window.browserPageCleanup = [];
        }
    }

    showDebugInfo() {
        const wifiInfo = elxaOS.wifiService ? {
            isConnected: elxaOS.wifiService.isOnline(),
            connectionInfo: elxaOS.wifiService.getConnectionInfo(),
            availableNetworks: elxaOS.wifiService.getAllNetworks?.()?.length || 0
        } : 'WiFi service not available';

        const debugInfo = {
            currentUrl: this.currentUrl,
            isConnected: this.isConnected,
            historyLength: this.history.length,
            favoritesLength: this.favorites.length,
            windowValid: this.isWindowValid(),
            wifiInfo: wifiInfo,
            registryUrls: Object.keys(this.websiteRegistry),
            currentSitePages: Object.keys(this.websiteRegistry).filter(url =>
                url.startsWith(this.getCurrentSiteBaseUrl())
            )
        };

        console.log('🔍 Browser Debug Info:', debugInfo);
    }

    addToHistory(url) {
        if (url === this.currentUrl) return;

        this.history = this.history.slice(0, this.currentHistoryIndex + 1);

        const historyItem = {
            url: url,
            title: this.getPageTitle(url),
            timestamp: new Date().toLocaleString()
        };

        this.history.push(historyItem);
        this.currentHistoryIndex = this.history.length - 1;

        if (this.history.length > 50) {
            this.history = this.history.slice(-50);
            this.currentHistoryIndex = this.history.length - 1;
        }

        this.saveUserData();
        this.updateSidebar('history');
    }

    getPageTitle(url) {
        switch (url) {
            case 'snoogle.ex':
            case '':
                return 'Snoogle - Search the ExWeb';
            case 'directory':
                return 'ExWeb Directory';
            default:
                if (url.includes('search:')) {
                    return `Search Results - ${url.replace('search:', '')}`;
                }
                const site = this.websiteRegistry[url.split('#')[0]];
                return site ? site.title : url;
        }
    }

    goBack() {
        if (this.currentHistoryIndex > 0) {
            this.currentHistoryIndex--;
            const item = this.history[this.currentHistoryIndex];
            this.currentUrl = item.url;
            this.loadPage(item.url, { skipHistory: true });
        }
    }

    goForward() {
        if (this.currentHistoryIndex < this.history.length - 1) {
            this.currentHistoryIndex++;
            const item = this.history[this.currentHistoryIndex];
            this.currentUrl = item.url;
            this.loadPage(item.url, { skipHistory: true });
        }
    }

    refresh() {
        this.loadPage(this.currentUrl, { skipHistory: true, revalidate: true });
    }

    navigateToHome() {
        this.loadPage('snoogle.ex');
    }

    refreshCurrentPage() {
        this.loadPage(this.currentUrl || 'snoogle.ex');
    }

    toggleFavorite() {
        if (!this.currentUrl || this.currentUrl === 'snoogle.ex') return;

        const existingIndex = this.favorites.findIndex(f => f.url === this.currentUrl);

        if (existingIndex >= 0) {
            this.favorites.splice(existingIndex, 1);
            console.log('Removed from favorites');
        } else {
            const favorite = {
                url: this.currentUrl,
                title: this.getPageTitle(this.currentUrl),
                timestamp: new Date().toLocaleString()
            };
            this.favorites.push(favorite);
            console.log('Added to favorites');
        }

        this.updateFavoriteButton();
        this.saveUserData();
        this.updateSidebar('favorites');
    }

    updateAddressBar() {
        const win = this.getWindowElement();
        if (!win) return;

        const urlInput = win.querySelector('#urlInput');
        if (urlInput) {
            // Show the external URL for external sites
            const site = this.websiteRegistry[this.currentUrl.split('#')[0]];
            if (site && site.type === 'external') {
                urlInput.value = site.externalUrl;
            } else {
                urlInput.value = this.currentUrl || 'snoogle.ex';
            }
        }
    }

    updateNavigationButtons() {
        const win = this.getWindowElement();
        if (!win) return;

        const backBtn = win.querySelector('#backBtn');
        const forwardBtn = win.querySelector('#forwardBtn');

        if (backBtn) {
            backBtn.disabled = this.currentHistoryIndex <= 0;
        }
        if (forwardBtn) {
            forwardBtn.disabled = this.currentHistoryIndex >= this.history.length - 1;
        }
    }

    updateFavoriteButton() {
        const win = this.getWindowElement();
        if (!win) return;

        const favoriteBtn = win.querySelector('#favoriteBtn');

        if (favoriteBtn) {
            const isFavorited = this.favorites.some(f => f.url === this.currentUrl);
            favoriteBtn.classList.toggle('favorited', isFavorited);
            favoriteBtn.innerHTML = isFavorited ? ElxaIcons.renderAction('star') : ElxaIcons.renderAction('star-outline');
            favoriteBtn.title = isFavorited ? 'Remove from Favorites' : 'Add to Favorites';
        }
    }

    updateSidebar(tab) {
        const win = this.getWindowElement();
        if (!win) return;

        const sidebarContent = win.querySelector('#sidebarContent');
        if (!sidebarContent) return;

        let content = '';

        if (tab === 'favorites') {
            if (this.favorites.length === 0) {
                content = `<div style="padding: 20px; text-align: center; color: #666; font-size: 11px;">No favorites yet!<br>Click ${ElxaIcons.renderAction('star-outline')} to add pages</div>`;
            } else {
                this.favorites.forEach(fav => {
                    content += `
                        <div class="sidebar-item" data-url="${ElxaUI.escapeText(fav.url)}">
                            <div class="sidebar-item-icon">${ElxaIcons.render('browser', 'ui')}</div>
                            <div class="sidebar-item-info">
                                <div class="sidebar-item-title">${ElxaUI.escapeText(fav.title)}</div>
                                <div class="sidebar-item-url">${ElxaUI.escapeText(fav.url)}</div>
                            </div>
                        </div>
                    `;
                });
            }
        } else if (tab === 'history') {
            if (this.history.length === 0) {
                content = '<div style="padding: 20px; text-align: center; color: #666; font-size: 11px;">No history yet!</div>';
            } else {
                const recentHistory = [...this.history].reverse().slice(0, 20);
                recentHistory.forEach(item => {
                    content += `
                        <div class="sidebar-item" data-url="${ElxaUI.escapeText(item.url)}">
                            <div class="sidebar-item-icon">${ElxaIcons.render('browser', 'ui')}</div>
                            <div class="sidebar-item-info">
                                <div class="sidebar-item-title">${ElxaUI.escapeText(item.title)}</div>
                                <div class="sidebar-item-url">${ElxaUI.escapeText(item.url)}</div>
                                <div class="sidebar-item-time">${item.timestamp}</div>
                            </div>
                        </div>
                    `;
                });

                content += `<button class="clear-history-btn" onclick="elxaOS.programs.browser.clearHistory()">${ElxaIcons.renderAction('delete')} Clear History</button>`;
            }
        }

        sidebarContent.innerHTML = content;
        sidebarContent.onclick = event => {
            const item = event.target.closest('.sidebar-item[data-url]');
            if (item) this.loadPage(item.dataset.url);
        };
    }

    handleMenuAction(action) {
        const win = this.getWindowElement();
        if (!win) return;

        const sidebar = win.querySelector('#browserSidebar');

        switch (action) {
            case 'favorites':
                sidebar.classList.toggle('visible');
                this.updateSidebar('favorites');
                break;
            case 'history':
                sidebar.classList.toggle('visible');
                this.updateSidebar('history');
                break;
            case 'clearHistory':
                ElxaUI.showConfirmDialog('Clear all browsing history?', () => {
                    this.clearHistory();
                });
                break;
            case 'clearFavorites':
                ElxaUI.showConfirmDialog('Clear all favorites?', () => {
                    this.clearFavorites();
                });
                break;
            case 'wifiSettings':
                if (elxaOS.wifiService) {
                    elxaOS.wifiService.showWiFiDialog();
                }
                break;
        }
    }

    clearHistory() {
        this.history = [];
        this.currentHistoryIndex = -1;
        this.saveUserData();
        this.updateSidebar('history');
        this.updateNavigationButtons();
        console.log('History cleared');
    }

    clearFavorites() {
        this.favorites = [];
        this.saveUserData();
        this.updateSidebar('favorites');
        this.updateFavoriteButton();
        console.log('Favorites cleared');
    }

    showLoading() {
        const win = this.getWindowElement();
        if (!win) return;

        const loading = win.querySelector('#browserLoading');
        if (loading) {
            loading.style.display = 'block';
        }
    }

    hideLoading() {
        const win = this.getWindowElement();
        if (!win) return;

        const loading = win.querySelector('#browserLoading');
        if (loading) {
            loading.style.display = 'none';
        }
    }

    saveUserData() {
        // Debounce — coalesce rapid navigations into a single write
        clearTimeout(this._saveTimer);
        this._saveTimer = setTimeout(() => {
            try {
                const userData = {
                    favorites: this.favorites,
                    history: this.history.slice(-20)
                };

                this.fileSystem.createFile(['root', 'System'], 'browser-data.json', JSON.stringify(userData));
            } catch (error) {
                console.error('Failed to save browser data:', error);
            }
        }, 500);
    }

    loadUserData() {
        try {
            // Migrate from old location if needed
            let file = this.fileSystem.getFile(['root', 'System'], 'browser-data.json');
            if (!file) {
                file = this.fileSystem.getFile(['root', 'Documents'], 'browser-data.json');
                if (file) {
                    this.fileSystem.createFile(['root', 'System'], 'browser-data.json', file.content);
                    this.fileSystem.deleteItem(['root', 'Documents'], 'browser-data.json');
                }
            }
            if (file && file.content) {
                const userData = JSON.parse(file.content);
                this.favorites = userData.favorites || [];
                this.history = userData.history || [];
                this.currentHistoryIndex = this.history.length - 1;
            }
        } catch (error) {
            console.log('No previous browser data found, starting fresh');
            this.favorites = [];
            this.history = [];
            this.currentHistoryIndex = -1;
        }
    }

    // =========================================================
    // EXTENSIONS PANEL
    // =========================================================
    showExtensionsPanel() {
        const win = this.getWindowElement();
        if (!win) return;

        const panel = win.querySelector('#extensionsPanel');
        if (!panel) return;

        // Position relative to the extensions button
        const btn = win.querySelector('#extensionsBtn');
        if (btn) {
            const btnRect = btn.getBoundingClientRect();
            const winRect = win.getBoundingClientRect();
            panel.style.position = 'absolute';
            panel.style.top = (btnRect.bottom - winRect.top + 2) + 'px';
            panel.style.right = '4px';
            panel.style.left = 'auto';
        }

        const extensions = typeof AdService !== 'undefined' ? AdService.getExtensions() : [];
        const adBlockerActive = typeof AdService !== 'undefined' && AdService.isAdBlockerActive();

        let html = '<div class="extensions-header">' +
            '<span class="mdi mdi-puzzle"></span> Extensions' +
            (adBlockerActive ? '<span class="ad-blocker-badge"><span class="mdi mdi-shield-check"></span>Protected</span>' : '') +
            '</div><div class="extensions-list">';

        if (extensions.length === 0) {
            html += '<div style="padding:20px;text-align:center;color:#666;font-size:12px;">No extensions available</div>';
        } else {
            extensions.forEach(function(ext) {
                var priceSnakes = (ext.monthlyPrice * 2).toFixed(2);
                html += '<div class="extension-card">' +
                    '<div class="extension-icon ' + ext.id + '"><span class="mdi ' + ext.icon + '"></span></div>' +
                    '<div class="extension-info">' +
                        '<div class="extension-name">' + ext.name + '</div>' +
                        '<div class="extension-desc">' + ext.description + '</div>' +
                        '<div class="extension-price">§' + priceSnakes + '/month</div>' +
                        '<div class="extension-actions">' +
                            (ext.installed
                                ? '<button class="ext-btn ext-btn-remove" data-ext-action="remove" data-ext-id="' + ext.id + '">Remove</button>'
                                : '<button class="ext-btn ext-btn-install" data-ext-action="install" data-ext-id="' + ext.id + '">Install</button>'
                            ) +
                        '</div>' +
                    '</div>' +
                '</div>';
            });
        }

        html += '</div>';
        panel.innerHTML = html;
        panel.style.display = 'block';

        // Handle button clicks via delegation
        panel.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-ext-action]');
            if (!btn) return;

            const action = btn.dataset.extAction;
            const extId = btn.dataset.extId;

            if (action === 'install') {
                panel.style.display = 'none';
                AdService.installExtension(extId, (result) => {
                    if (result.success) {
                        ElxaUI.showMessage(result.message, 'success');
                        // Update extensions button appearance
                        this.updateExtensionsButton();
                    } else {
                        if (result.message !== 'Payment cancelled.') {
                            ElxaUI.showMessage(result.message, 'error');
                        }
                    }
                });
            } else if (action === 'remove') {
                AdService.uninstallExtension(extId, (result) => {
                    if (result.success) {
                        ElxaUI.showMessage(result.message, 'info');
                        this.updateExtensionsButton();
                        this.showExtensionsPanel(); // Refresh panel
                    }
                });
            }
        });
    }

    updateExtensionsButton() {
        const win = this.getWindowElement();
        if (!win) return;

        const btn = win.querySelector('#extensionsBtn');
        if (!btn) return;

        const active = typeof AdService !== 'undefined' && AdService.isAdBlockerActive();
        if (active) {
            btn.classList.add('extensions-active');
            btn.title = 'Extensions (NoAds Pro active)';
            btn.innerHTML = ElxaIcons.renderAction('shield-check');
        } else {
            btn.classList.remove('extensions-active');
            btn.title = 'Extensions';
            btn.innerHTML = ElxaIcons.renderAction('puzzle');
        }
    }

    // Cleanup method for when the browser is destroyed
    destroy() {
        console.log('🌐 Browser: Destroying browser instance...');
        clearTimeout(this._saveTimer);
        this.clearPageScripts();
        this.cleanupDocumentListeners();
        this.windowId = null;
    }

    // Public method for external access
    static getInstance() {
        return elxaOS.programs.browser;
    }
}
