// =================================
// UPDATE POPUP SYSTEM - What's New notifications
// =================================
class UpdatePopup {
    constructor() {
        this.currentVersion = document.querySelector('meta[name="application-version"]').content;
        
        this.isVisible = false;
        this.updateContent = '';
        this.contentRequest = null;
        this.onKeyDown = this.handleKeyDown.bind(this);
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
                this.updateContent = content;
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
        return `**Your desktop has mail!**

Right-click the desktop and open **Widgets** to try ElxaMail or check your balance with ElxaBooks Pro. Pick a size, then click the widget to open the app.`;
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

        const popup = document.createElement('div');
        popup.id = 'updatePopup';
        popup.className = 'update-popup-overlay';

        popup.innerHTML = `
            <div class="update-popup-container">
                <div class="update-popup-header">
                    <div class="update-popup-title">
                        <span class="update-icon">🆕</span>
                        What's New in ElxaOS
                    </div>
                    <div class="update-popup-version">v${this.currentVersion}</div>
                </div>
                
                <div class="update-popup-content">
                    <div class="update-content-text">${this.formatUpdateContent(this.updateContent)}</div>
                </div>
                
                <div class="update-popup-footer">
                    <div class="update-popup-hint">Click anywhere to continue</div>
                </div>
            </div>
        `;

        popup.addEventListener('click', () => this.dismissUpdate());

        // Add keyboard handler for ESC key
        document.addEventListener('keydown', this.onKeyDown);

        document.body.appendChild(popup);

        // Animate in
        setTimeout(() => {
            popup.classList.add('visible');
        }, 10);
    }

    // Format the update content (convert line breaks to HTML)
    formatUpdateContent(content) {
        return content
            .replace(/\n/g, '<br>')
            .replace(/•/g, '<span class="bullet">•</span>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>');
    }

    // Handle keyboard input
    handleKeyDown(e) {
        if (this.isVisible && e.key === 'Escape') {
            this.dismissUpdate();
        }
    }

    // Dismiss the update popup
    dismissUpdate() {
        const popup = document.getElementById('updatePopup');
        if (popup && !popup.classList.contains('hiding')) {
            popup.classList.remove('visible');
            popup.classList.add('hiding');
            
            setTimeout(() => {
                popup.remove();
                this.isVisible = false;
                
                // Mark this version as seen
                this.markUpdateAsSeen();
                
                // Continue with login screen
                this.continueToLogin();
                
            }, 300); // Match animation duration
        }

        // Remove keyboard listener
        document.removeEventListener('keydown', this.onKeyDown);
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
        document.removeEventListener('keydown', this.onKeyDown);
        const popup = document.getElementById('updatePopup');
        if (popup) {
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
