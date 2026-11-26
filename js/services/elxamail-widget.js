class ElxaMailWidget {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.id = 'elxamail';
        this.name = 'ElxaMail';
        this.description = 'See unread mail and recent messages from your inbox.';
        this.icon = 'mdi-email';
        this.sizes = ['small', 'medium', 'large'];
        this.defaultSize = 'medium';
        this.date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
    }

    subscribe(instance, refresh) {
        const sessionKey = ElxaMailStore.sessionKey();
        let mailboxKey, expiry, frame;
        const watchSession = () => {
            clearTimeout(expiry);
            const session = ElxaMailStore.session();
            mailboxKey = session && 'elxaOS-mail-user-' + session.username;
            if (session) {
                const remaining = session.loginTime + ElxaMailStore.sessionLifetime - Date.now();
                expiry = setTimeout(() => changed(sessionKey), Math.max(1, remaining));
            }
        };
        const changed = key => {
            if (key === sessionKey || key === null) watchSession();
            else if (key !== mailboxKey) return;
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                const wrapper = document.getElementById(instance.instanceId);
                const focused = wrapper?.contains(document.activeElement);
                refresh();
                if (focused) wrapper.querySelector('.mail-widget')?.focus();
            });
        };
        const local = e => changed(e.detail);
        const remote = e => { if (e.storageArea === localStorage) changed(e.key); };
        watchSession();
        window.addEventListener('elxamail-changed', local);
        window.addEventListener('storage', remote);
        return () => {
            clearTimeout(expiry);
            cancelAnimationFrame(frame);
            window.removeEventListener('elxamail-changed', local);
            window.removeEventListener('storage', remote);
        };
    }

    _open() {
        const browser = elxaOS.programs.browser;
        const id = browser.windowId;
        if (id && elxaOS.windowManager.windows.get(id)?.minimized) elxaOS.windowManager.showWindow(id);
        const mail = window.elxaMailSystem;
        const session = ElxaMailStore.session();
        if (mail?._initialized && browser.currentUrl === 'elxamail.ex' && document.getElementById('emailList')) {
            elxaOS.windowManager.focusWindow(id);
            if (session && mail.isLoggedIn && mail.currentUser.username === session.username) {
                mail.selectFolder('inbox');
                return;
            }
            if (!session) {
                mail.resetMailbox();
                mail.showLogin();
                return;
            }
        }
        ElxaMailStore.signInRequested = !session;
        this.eventBus.emit('program.launch', { program: 'elxamail' });
    }

    _span(className, text) {
        const node = document.createElement('span');
        node.className = 'mail-widget-' + className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    _message(message, showDate) {
        const row = this._span('message');
        row.classList.toggle('is-unread', !message.read);
        const sender = this._span('sender', message.fromName || message.from || 'Unknown sender');
        const subject = this._span('subject', message.subject || '(no subject)');
        row.append(sender, subject);
        row.title = (message.read ? 'Read' : 'Unread') + ' · ' + sender.textContent + ' — ' + subject.textContent;
        if (showDate) {
            const stamp = Date.parse(message.date);
            if (Number.isFinite(stamp)) row.append(this._span('date', this.date.format(stamp)));
        }
        return row;
    }

    render(config, size) {
        const session = ElxaMailStore.session();
        const user = session && ElxaMailStore.loadUser(session.username);
        const root = document.createElement('button');
        root.type = 'button';
        root.className = 'mail-widget mail-widget-' + size;
        root.title = user ? 'Open inbox in ElxaMail' : 'Sign in to ElxaMail';
        root.addEventListener('click', () => this._open());
        const head = this._span('head');
        const icon = this._span('icon');
        icon.classList.add('mdi', 'mdi-email-outline');
        icon.setAttribute('aria-hidden', 'true');
        head.append(icon, this._span('folder', 'Inbox'));
        root.append(head);
        if (!user) {
            root.append(this._span('empty', 'Sign in to ElxaMail'));
            return root;
        }

        const inbox = Array.isArray(user.folders?.inbox) ? user.folders.inbox : [];
        let unread = 0;
        const recent = [];
        const limit = size === 'large' ? 4 : 1;
        // Deliveries can arrive out of order. Keep only the rows this size displays.
        for (const message of inbox) {
            if (!message) continue;
            if (!message.read) unread++;
            if (size === 'small' || (size === 'medium' && message.read)) continue;
            const stamp = Date.parse(message.date) || 0;
            let i = recent.findIndex(item => stamp > item.stamp);
            if (i < 0) i = recent.length;
            if (i < limit) {
                recent.splice(i, 0, { message, stamp });
                if (recent.length > limit) recent.pop();
            }
        }
        if (size === 'small') {
            root.append(this._span('count', unread), this._span('caption', unread === 1 ? 'unread message' : 'unread messages'));
        } else {
            head.append(this._span('badge', unread + ' unread'));
            if (size === 'medium' && unread) root.append(this._span('caption', 'Latest unread'));
            if (!recent.length) root.append(this._span('empty', size === 'medium' ? 'All caught up.' : 'Your inbox is empty.'));
            for (const { message } of recent) root.append(this._message(message, size === 'large'));
        }
        return root;
    }
}
