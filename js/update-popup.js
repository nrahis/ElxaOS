// =================================
// UPDATE POPUP SYSTEM - What's New notifications
// =================================
class UpdatePopup {
    static get releaseInfo() {
        return {
            version: document.querySelector('meta[name="application-version"]').content,
            build: document.querySelector('meta[name="application-build"]').content
        };
    }

    constructor() {
        this.currentVersion = UpdatePopup.releaseInfo.version;
        
        this.isVisible = false;
        this.updateContent = '';
        this.contentRequest = null;
    }

    // Check if we should show the update popup
    shouldShowUpdate() {
        try {
            const lastSeenVersion = localStorage.getItem('elxaOS-last-update-version');
            
            // If no version stored, or current version is different, show update
            if (!lastSeenVersion || lastSeenVersion !== this.currentVersion) {
                console.log(`🆕 Update available: ${lastSeenVersion || 'none'} → ${this.currentVersion}`);
                return true;
            }
            
            console.log(`✅ Update already seen: ${this.currentVersion}`);
            return false;
        } catch (error) {
            console.error('❌ Error checking update version:', error);
            return false;
        }
    }

    // Load update content from the updates.txt file
    async loadUpdateContent() {
        try {
            // Try to fetch the updates.txt file from the project directory
            const response = await fetch('updates.txt?v=' + encodeURIComponent(this.currentVersion));
            
            if (response.ok) {
                const content = await response.text();
                this.updateContent = content.trim() || this.getDefaultUpdateContent();
                console.log('📄 Update content loaded from updates.txt');
                return;
            } else {
                console.log('📄 updates.txt not found (HTTP ' + response.status + '), using default content');
            }
            
        } catch (error) {
            console.log('📄 Could not fetch updates.txt:', error.message);
        }
        
        // Fallback to default content if file not found or fetch failed
        this.updateContent = this.getDefaultUpdateContent();
        console.log('📄 Using default update content');
    }

    // Default update content if no file is found
    getDefaultUpdateContent() {
        return `## Firmware & hardware

### Explore BIOS Diagnostics
Press **Shift+B** during startup to try the CPU and memory benchmarks, swap DIMMs, and inspect the CPU fan.`;
    }

    // Show the update popup
    async showUpdatePopup() {
        if (!this.shouldShowUpdate()) {
            return false;
        }

        this.contentRequest ??= this.loadUpdateContent();
        await this.contentRequest;
        if (this.isVisible) return true;

        // Create and show the popup
        this.createPopup();
        this.isVisible = true;
        
        console.log('🆕 Showing update popup');
        return true;
    }

    // Create the popup HTML
    createPopup() {
        // Remove any existing popup
        this.hideUpdatePopup();

        const popup = document.createElement('dialog');
        popup.id = 'updatePopup';
        popup.className = 'release';
        popup.setAttribute('aria-labelledby', 'releaseTitle');
        popup.innerHTML = `
            <header class="release-tools"><div class="release-inner">
                <a class="release-publication" href="#releaseCover" aria-label="Release notes, back to top"><img src="assets/logo.webp" alt=""><b>ElxaOS</b><span>Release notes</span></a>
                <label class="release-jump"><span>Jump to</span><select aria-label="Jump to section"><option value="">Contents</option></select></label>
                <button class="release-sign">Continue to sign in →</button>
            </div></header>
            <header class="release-cover" id="releaseCover"><div class="release-inner">
                <div><div class="release-version">ElxaOS 6</div><h1 id="releaseTitle"><em>Blueberry</em> Beta</h1>
                <p class="release-intro">What’s new in firmware, the desktop, apps, and games.</p></div>
                <img class="release-badge" src="assets/blueberry-badge.webp" width="900" height="705" alt="ElxaOS 6 Blueberry Beta DEV badge">
            </div></header>
            <article class="release-inner" aria-label="Release notes"></article>
            <footer class="release-inner release-last"><a href="#releaseCover">Back to top ↑</a><button class="release-sign">Continue to sign in →</button></footer>`;

        const article = popup.querySelector('article');
        const chooser = popup.querySelector('select');
        for (const section of this.parseSections(this.updateContent)) {
            const chapter = document.createElement('section');
            chapter.className = 'release-chapter';
            const heading = document.createElement('h2');
            heading.textContent = section.title;
            chapter.append(heading);
            const layout = document.createElement('div');
            const entries = document.createElement('div');
            entries.className = 'release-entries';
            layout.append(entries);
            for (const entry of section.entries) {
                const item = document.createElement('div');
                item.className = 'release-entry';
                if (entry.title) {
                    const title = document.createElement('h3');
                    title.textContent = entry.title;
                    item.append(title);
                }
                for (const line of entry.lines) {
                    const paragraph = document.createElement('p');
                    line.split(/(\*\*.+?\*\*)/g).forEach(part => {
                        if (part.startsWith('**') && part.endsWith('**')) {
                            const strong = document.createElement('strong');
                            strong.textContent = part.slice(2, -2);
                            paragraph.append(strong);
                        } else paragraph.append(part);
                    });
                    item.append(paragraph);
                }
                entries.append(item);
            }
            if (section.title === 'Firmware & hardware') {
                layout.className = 'release-opening';
                layout.insertAdjacentHTML('beforeend', `<figure class="release-bench"><figcaption>CPU benchmark</figcaption>
                    <small>5.0 GHz target · score in points</small>
                    <div class="release-reading"><span>Quiet fan</span><b>1,440</b></div><span class="release-bar"><i class="release-quiet"></i></span>
                    <div class="release-reading"><span>Performance fan</span><b>2,000</b></div><span class="release-bar"><i class="release-perf"></i></span></figure>`);
            }
            chapter.append(layout);
            chooser.add(new Option(section.title, String(article.children.length)));
            article.append(chapter);
        }
        chooser.onchange = () => {
            if (chooser.value === '') popup.scrollTop = 0;
            else article.children[Number(chooser.value)].scrollIntoView({ block: 'start' });
        };
        const tools = popup.querySelector('.release-tools');
        let frame = 0;
        popup.onscroll = () => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                if (!popup.isConnected) return;
                let selected = '';
                const boundary = tools.getBoundingClientRect().bottom + 12;
                for (let i = 0; i < article.children.length; i++) {
                    if (article.children[i].getBoundingClientRect().top > boundary) break;
                    selected = String(i);
                }
                chooser.value = selected;
            });
        };
        popup.querySelectorAll('a[href="#releaseCover"]').forEach(link => {
            link.onclick = event => { event.preventDefault(); popup.scrollTop = 0; };
        });
        popup.querySelectorAll('.release-sign').forEach(button => button.onclick = () => this.dismissUpdate());
        popup.oncancel = event => { event.preventDefault(); this.dismissUpdate(); };
        document.body.appendChild(popup);
        popup.showModal();
    }

    // updates.txt uses ## for sections, ### for entries, and ** for inline emphasis.
    parseSections(content) {
        const sections = [];
        let section;
        let entry;
        for (const raw of content.split(/\r?\n/)) {
            const line = raw.trim();
            if (!line) continue;
            if (line.startsWith('## ')) {
                section = { title: line.slice(3), entries: [] };
                sections.push(section);
                entry = null;
                continue;
            }
            if (!section) {
                section = { title: 'Release highlights', entries: [] };
                sections.push(section);
            }
            if (line.startsWith('### ')) {
                entry = { title: line.slice(4), lines: [] };
                section.entries.push(entry);
            } else {
                if (!entry) {
                    entry = { title: '', lines: [] };
                    section.entries.push(entry);
                }
                entry.lines.push(line);
            }
        }
        return sections;
    }

    // Dismiss the update popup
    dismissUpdate() {
        if (!this.isVisible) return;
        this.hideUpdatePopup();
        this.markUpdateAsSeen();
        this.continueToLogin();
    }

    // Mark the current version as seen
    markUpdateAsSeen() {
        try {
            localStorage.setItem('elxaOS-last-update-version', this.currentVersion);
            console.log(`✅ Update ${this.currentVersion} marked as seen`);
        } catch (error) {
            console.error('❌ Error saving update version:', error);
        }
    }

    // Continue to login screen after dismissing update
    continueToLogin() {
        if (elxaOS && elxaOS.loginService) {
            elxaOS.loginService.showLoginScreen();
        } else {
            console.error('❌ ElxaOS or login service not available');
        }
    }

    // Hide the popup without marking as seen (for programmatic hiding)
    hideUpdatePopup() {
        const popup = document.getElementById('updatePopup');
        if (popup) {
            popup.close();
            popup.remove();
            this.isVisible = false;
        }
    }

    // Manual method to force show update (for testing)
    forceShowUpdate() {
        console.log('🔧 Forcing update popup display');
        localStorage.removeItem('elxaOS-last-update-version');
        this.showUpdatePopup();
    }

    // Manual method to reset update status
    resetUpdateStatus() {
        localStorage.removeItem('elxaOS-last-update-version');
        console.log('🔄 Update status reset');
    }

    // Get current version info
    getVersionInfo() {
        const lastSeen = localStorage.getItem('elxaOS-last-update-version');
        return {
            currentVersion: this.currentVersion,
            lastSeenVersion: lastSeen,
            shouldShow: this.shouldShowUpdate()
        };
    }
}
