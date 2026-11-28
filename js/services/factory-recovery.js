// Reboot before erasing so running programs and their unload handlers finish first.
class FactoryRecovery {
    static marker = 'elxaOS-recovery-pending';
    static running = false;

    static bootIfPending() {
        let ticket;
        try { ticket = localStorage.getItem(this.marker); }
        catch { return false; }
        if (!ticket) return false;
        this.running = true;
        document.body.replaceChildren();
        document.documentElement.classList.remove('boot-pending');
        document.body.classList.add('factory-recovery-boot');
        const dialog = this.console();
        dialog.addEventListener('cancel', event => event.preventDefault());
        this.restore(dialog, ticket);
        return true;
    }

    static console() {
        if (!document.getElementById('factory-recovery-style')) {
            const css = document.createElement('link');
            css.id = 'factory-recovery-style';
            css.rel = 'stylesheet';
            css.href = 'css/system/factory-recovery.css';
            document.head.append(css);
        }
        const dialog = document.createElement('dialog');
        dialog.className = 'factory-recovery';
        dialog.setAttribute('aria-labelledby', 'factory-title');
        dialog.innerHTML = `<header><strong>ElxaCorp</strong><span>Field Service Division</span></header>
            <section class="factory-screen">
                <div class="factory-drive" aria-hidden="true"><i></i><b>ELXADRIVE</b><small>1 TB · HDD</small></div>
                <p class="factory-source">R:&#92;RECOVERY</p><h1 id="factory-title">Factory Recovery</h1>
                <div class="factory-body"></div>
            </section><footer><i></i> ElxaDrive service partition</footer>`;
        document.body.append(dialog);
        dialog.addEventListener('close', () => dialog.remove(), { once: true });
        dialog.showModal();
        return dialog;
    }

    static open() {
        if (document.querySelector('.factory-recovery')) return;
        const dialog = this.console();
        const body = dialog.querySelector('.factory-body');
        body.innerHTML = `<p>Return this ElxaOS computer to its original factory image. The next startup will take you through setup again.</p>
            <div class="factory-target"><b>Target drive</b><span>C: &nbsp; ElxaDrive · 1 TB</span></div>
            <p>Erasing this drive permanently removes <strong>every player’s</strong> accounts, files, installed apps, game saves, finances, and settings in this browser.</p>
            <form><label for="factory-code">Type <strong>RESET</strong> to authorize the erase.</label>
            <input id="factory-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="5">
            <p class="factory-error" role="alert"></p>
            <div class="factory-actions"><button type="button">Cancel</button><button type="submit" disabled>Erase ElxaDrive</button></div></form>`;
        const input = body.querySelector('input');
        const submit = body.querySelector('[type=submit]');
        input.oninput = () => { submit.disabled = input.value.toUpperCase() !== 'RESET'; };
        body.querySelector('[type=button]').onclick = () => dialog.close();
        body.querySelector('form').onsubmit = event => {
            event.preventDefault();
            if (input.value.toUpperCase() !== 'RESET') return;
            try {
                localStorage.setItem(this.marker, localStorage.getItem(this.marker) || String(Date.now()));
                location.reload();
            } catch {
                body.querySelector('.factory-error').textContent = 'Recovery could not record the request. Check browser storage and try again.';
            }
        };
        input.focus();
    }

    static async restore(dialog, ticket) {
        const body = dialog.querySelector('.factory-body');
        body.innerHTML = `<div class="factory-target"><b>Target drive</b><span>C: &nbsp; ElxaDrive · 1 TB</span></div>
            <ol class="factory-log"><li>Erase ElxaDrive</li><li>Clear player and firmware settings</li><li>Prepare first-time setup</li></ol>
            <p role="status" class="factory-status"></p><div class="factory-actions"></div>`;
        const steps = [...body.querySelectorAll('li')];
        const status = body.querySelector('[role=status]');
        const actions = body.querySelector('.factory-actions');
        const finish = (label, action) => {
            const button = document.createElement('button');
            button.textContent = label;
            button.onclick = action;
            actions.replaceChildren(button);
            button.focus();
        };
        const erase = async () => {
            if (localStorage.getItem(this.marker) !== ticket) return;
            steps[0].className = 'working';
            status.textContent = 'Erasing the virtual drive…';
            await new Promise((resolve, reject) => {
                const request = indexedDB.deleteDatabase(elxaDB.dbName);
                request.onsuccess = resolve;
                request.onerror = () => reject(request.error);
                request.onblocked = () => {
                    status.textContent = 'Waiting for the drive. Close other ElxaOS tabs or windows to continue.';
                };
            });
            steps[0].className = 'done';
            steps[1].className = 'working';
            this.clearSettings(localStorage);
            // Keep the ticket until every persistent cleanup step has succeeded.
            this.clearSettings(sessionStorage);
            localStorage.removeItem(this.marker);
        };
        try {
            status.textContent = 'Connecting to ElxaDrive…';
            if (navigator.locks) await navigator.locks.request(this.marker, erase);
            else await erase();
            this.clearSettings(sessionStorage);
            steps.forEach(step => { step.className = 'done'; });
            status.textContent = 'ElxaDrive is ready. Restart to set up your computer.';
            finish('Restart ElxaOS', () => location.reload());
        } catch (error) {
            console.error('Factory recovery interrupted', error);
            status.textContent = 'Recovery stopped before setup was ready. Check browser storage and retry to finish the reset.';
            finish('Retry recovery', () => this.restore(dialog, ticket));
        }
    }

    static clearSettings(storage) {
        const prefixes = ['elxaOS-', 'elxacorp-', 'elxamail-', 'snakesia-messenger-', 'xeocities:guestbook:'];
        for (let index = storage.length - 1; index >= 0; index--) {
            const key = storage.key(index);
            if (!key || key === this.marker) continue;
            if (prefixes.some(prefix => key.startsWith(prefix)) ||
                key === 'finance-queued-emails' || key === 'viruslab-saved-viruses') {
                storage.removeItem(key);
            }
        }
    }
}

// Release other running desktops before they can save old state over the fresh installation.
window.addEventListener('storage', event => {
    if (event.key === FactoryRecovery.marker && event.newValue && !FactoryRecovery.running) location.reload();
});
