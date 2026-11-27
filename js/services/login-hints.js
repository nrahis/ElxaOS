// In-game sign-in reminders. Only account names are remembered. The password
// is read from the app's own record when the player opens the disclosure.
window.ElxaLoginHints = {
    player() {
        return window.elxaOS?.registry?.getCurrentUsername();
    },

    onlyPlayer(owner) {
        const users = Object.values(window.elxaOS?.loginService?.users || {})
            .filter(user => !(user.isDefault && user.isActive === false));
        return users.length === 1 && users[0].username === owner;
    },

    namesKey(service, owner) {
        return 'elxaOS-login-hints:' + service + ':' + encodeURIComponent(owner);
    },

    remember(service, username) {
        const owner = this.player();
        if (!owner) return;
        try {
            const key = this.namesKey(service, owner);
            const names = JSON.parse(localStorage.getItem(key) || '[]');
            if (!names.includes(username)) {
                names.push(username);
                localStorage.setItem(key, JSON.stringify(names));
            }
        } catch (error) {
            console.warn('Could not remember this in-game account.', error);
        }
    },

    accounts(service, loadUser) {
        const owner = this.player();
        if (!owner) return [];
        const names = new Set(JSON.parse(localStorage.getItem(this.namesKey(service, owner)) || '[]'));
        if (service === 'mail') {
            // The session still identifies this player's mailbox after it expires.
            const key = ElxaMailStore.sessionKey();
            const session = localStorage.getItem(key) ?? window.elxaOS.fileSystem
                ?.getFile(['root', 'System', 'Mail'], ElxaMailStore.sessionFile(key))?.content;
            const username = JSON.parse(session || 'null')?.username;
            if (username) names.add(username);
        }

        // Older accounts have no owner field. On a one-player installation
        // include aliases even if the player signed out before hints existed.
        const linked = new Set(names);
        if (this.onlyPlayer(owner)) {
            const prefix = 'elxaOS-' + service + '-user-';
            for (const key of Object.keys(localStorage)) {
                if (key.startsWith(prefix)) names.add(key.slice(prefix.length));
            }
            const folder = service === 'mail' ? 'Mail' : 'Bank';
            const filenamePrefix = service + '-user-';
            const files = window.elxaOS.fileSystem?.listContents(['root', 'System', folder]) || [];
            for (const file of files) {
                if (file.name.startsWith(filenamePrefix) && file.name.endsWith('.json')) {
                    names.add(file.name.slice(filenamePrefix.length, -5));
                }
            }
        }
        return Array.from(names, loadUser).filter(account => account?.password &&
            (!account.osUsername || account.osUsername === owner || linked.has(account.username)));
    },

    bind(details, readHint) {
        if (!details) return;
        details.hidden = false;
        const answer = details.querySelector('.hint-answer');
        details.ontoggle = () => {
            if (!details.open) {
                answer.textContent = '';
                return;
            }
            if (!this.player()) {
                answer.textContent = 'Sign in to ElxaOS to see your hint.';
                return;
            }
            try {
                answer.textContent = readHint();
            } catch (error) {
                console.warn('Could not read the saved sign-in hint.', error);
                answer.textContent = 'Could not read the saved sign-in details.';
            }
        };
    }
};
