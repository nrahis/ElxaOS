// A mailbox owns its pending replies. Snoogle can unload the mail page while
// this desktop service is waiting. A restart resumes from the saved due time.
window.ElxaMailReplies = {
    timer: null,
    running: false,
    generation: 0,

    stop() {
        clearTimeout(this.timer);
        this.timer = null;
        this.generation++;
    },

    mailboxName() {
        return window.elxaMailSystem?.currentUser?.username || ElxaMailStore.session()?.username;
    },

    schedule(retryDelay = 0) {
        clearTimeout(this.timer);
        this.timer = null;
        if (this.running) return;
        const owner = ElxaMailStore.sessionKey();
        const username = owner && this.mailboxName();
        if (!username) return;
        const mailbox = ElxaMailStore.loadUser(username);
        const pending = mailbox?.pendingReplies?.filter(reply => reply.owner === owner);
        if (!pending?.length) return;
        const next = pending.reduce((first, reply) => reply.due < first.due ? reply : first);
        this.timer = setTimeout(() => this.run(owner, username, next.id),
            Math.max(0, retryDelay, next.due - Date.now()));
    },

    async run(owner, username, id) {
        this.running = true;
        const generation = this.generation;
        const current = () => this.generation === generation &&
            ElxaMailStore.sessionKey() === owner && this.mailboxName() === username;
        const findReply = mailbox => mailbox?.pendingReplies?.find(reply => reply.id === id && reply.owner === owner);
        let retryDelay = 0;
        const deliver = async () => {
            if (!current()) return;
            const mailbox = ElxaMailStore.loadUser(username);
            const pending = findReply(mailbox);
            if (!pending) return;
            const contact = pending.contact;
            let response = pending.fallback;
            if (window.EmailLLMService && window.elxaLLM?.isAvailable()) {
                const service = new EmailLLMService(mailbox);
                response = await service.generateCharacterResponse(contact, pending) || response;
            }
            if (!current()) return;
            // The player may have sent or deleted other mail while the AI was answering.
            const latest = ElxaMailStore.loadUser(username);
            if (!findReply(latest)) return;
            const email = {
                id: Date.now() + Math.random(), from: contact.email, fromName: contact.name,
                to: latest.email, subject: 'Re: ' + pending.subject, body: response,
                date: new Date().toISOString(), read: false, isAutoReply: true
            };
            latest.folders.inbox.unshift(email);
            latest.pendingReplies = latest.pendingReplies.filter(reply => reply.id !== id);
            if (!ElxaMailStore.saveUser(latest)) {
                retryDelay = 30000;
                return;
            }
            window.conversationHistoryManager?.addMessage(contact.id, {
                type: 'email', sender: 'character', content: email.body,
                subject: email.subject, timestamp: email.date, platform: 'email'
            });
            this.refreshPage(latest);
            if (window.elxaMailSystem?.currentUser?.username === username) {
                window.elxaMailSystem.showSuccess('New message from ' + contact.name + '!');
            }
        };
        try {
            if (navigator.locks) await navigator.locks.request('elxamail-replies:' + username, deliver);
            else await deliver();
        } catch (error) {
            console.error('Could not deliver character mail:', error);
            retryDelay = 30000;
        } finally {
            this.running = false;
            this.schedule(retryDelay);
        }
    },

    refreshPage(mailbox) {
        const page = window.elxaMailSystem;
        if (!mailbox || page?.currentUser?.username !== mailbox.username) return;
        page.currentUser.folders = page.emails = mailbox.folders;
        page.currentUser.pendingReplies = mailbox.pendingReplies;
        if (!document.getElementById('emailList')) return;
        // Selection is indexed by row. A newly arrived letter shifts the inbox rows.
        if (page.currentFolder === 'inbox') {
            page.hideBulkActions();
            page.updateSelectAllCheckbox();
            page.updateEmailList();
        } else {
            page.updateInboxCount();
        }
    }
};

window.addEventListener('storage', event => {
    if (!event.key?.startsWith('elxaOS-mail-')) return;
    const username = ElxaMailReplies.mailboxName();
    if (username && event.key === 'elxaOS-mail-user-' + username) {
        if (window.elxaMailSystem?.currentUser) ElxaMailReplies.refreshPage(ElxaMailStore.loadUser(username));
        ElxaMailReplies.schedule();
    }
});
