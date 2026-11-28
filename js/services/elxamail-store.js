// Shared by the desktop and the ElxaMail page, which Snoogle can load repeatedly.
window.ElxaMailStore ??= {
    sessionLifetime: 24 * 60 * 60 * 1000,

    sessionKey() {
        if (typeof elxaOS === 'undefined') return 'elxaOS-mail-session';
        const owner = elxaOS?.registry?.getCurrentUsername();
        return owner ? 'elxaOS-mail-session:' + encodeURIComponent(owner) : null;
    },

    sessionFile(key) {
        return key.replace('elxaOS-mail-session', 'mail-session').replace(':', '-') + '.json';
    },

    backupFile(name, content) {
        const fs = typeof elxaOS !== 'undefined' && elxaOS.fileSystem;
        if (!fs) return;
        const folder = ['root', 'System', 'Mail'];
        if (!fs.getFolder(folder)) fs.createFolder(['root', 'System'], 'Mail');
        fs.createFile(folder, name, content, 'json');
    },

    session() {
        const key = this.sessionKey();
        if (!key) return null;
        try {
            let raw = localStorage.getItem(key);
            if (!raw && typeof elxaOS !== 'undefined') {
                raw = elxaOS.fileSystem?.getFile(['root', 'System', 'Mail'], this.sessionFile(key))?.content;
                if (raw) localStorage.setItem(key, raw);
            }
            const session = JSON.parse(raw || 'null');
            const age = Date.now() - session?.loginTime;
            return session?.username && age >= 0 && age < this.sessionLifetime ? session : null;
        } catch { return null; }
    },

    address() {
        const session = this.session();
        return session ? session.username + '@elxamail.ex' : null;
    },

    saveUser(user) {
        const key = 'elxaOS-mail-user-' + user.username;
        const content = JSON.stringify(user);
        try {
            localStorage.setItem(key, content);
        } catch (error) {
            console.error('Failed to save mailbox:', error);
            return false;
        }
        this.notify(key);
        try {
            this.backupFile('mail-user-' + user.username + '.json', content);
        } catch (error) {
            console.warn('Mailbox backup failed:', error);
        }
        return true;
    },

    loadUser(username) {
        try {
            const key = 'elxaOS-mail-user-' + username;
            let raw = localStorage.getItem(key);
            if (!raw && typeof elxaOS !== 'undefined') {
                raw = elxaOS.fileSystem?.getFile(['root', 'System', 'Mail'], 'mail-user-' + username + '.json')?.content;
                if (raw) localStorage.setItem(key, raw);
            }
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    },

    notify(key) {
        window.dispatchEvent(new CustomEvent('elxamail-changed', { detail: key }));
    }
};
