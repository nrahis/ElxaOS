// =================================
// ELXABOOKS PRO — FINANCIAL DASHBOARD
// QuickBooks-inspired for ElxaCorp — now with real finance integration
// =================================
class ElxaBooksProgram {
    constructor(windowManager, fileSystem, eventBus) {
        this.windowManager = windowManager;
        this.fileSystem = fileSystem;
        this.eventBus = eventBus;

        // Bookkeeping categories (manual tracking)
        this.incomeCategories = ['Allowance', 'Chores', 'Business Sales', 'Gifts', 'Other'];
        this.expenseCategories = ['Food & Snacks', 'Toys & Games', 'Supplies', 'Clothes', 'Savings', 'Other'];
        this.contacts = ['Mom', 'Dad', 'Uncle Randy', 'Aunt Angel', 'Granddaddy', 'Teacher', 'Friend'];

        // Manual bookkeeping data (stored in filesystem)
        this.data = {
            startingBalance: 0,
            transactions: [],
            invoices: [],
            nextTransactionId: 1,
            nextInvoiceId: 1
        };

    }

    // =================================
    // HELPERS
    // =================================

    /** Convert USD to snakes display string */
    snk(usd) {
        return (usd * 2).toFixed(2);
    }

    /** Format date string */
    formatDate(dateStr, includeYear = true) {
        if (!dateStr) return '\u2014';
        const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr + 'T12:00:00' : dateStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: includeYear ? 'numeric' : undefined });
    }

    /** Short date (no year) */
    shortDate(dateStr) {
        return this.formatDate(dateStr, false);
    }

    /** Get finance service (safe access) */
    get fin() { return elxaOS.financeService; }
    get inv() { return elxaOS.inventoryService; }
    get emp() { return elxaOS.employmentService; }

    /** Safe sync access to credit cards (active only) */
    _getActiveCards() {
        if (!this.fin) return [];
        var cards = this.fin.getCreditCardsSync();
        return cards.filter(function(c) { return c.status === 'active'; });
    }

    /** Safe sync access to loans (active only) */
    _getActiveLoans() {
        if (!this.fin) return [];
        var loans = this.fin.getLoansSync();
        return loans.filter(function(l) { return l.status === 'active'; });
    }

    /** Safe sync access to recent transactions */
    _getRecentTxns(count) {
        if (!this.fin || !this.fin._data) return [];
        var txns = this.fin._data.transactions || [];
        return txns.slice(0, count || 8);
    }

    /** Safe sync access to credit score bracket */
    _scoreBracket(score) {
        if (this.fin && typeof this.fin._getScoreBracket === 'function') {
            return this.fin._getScoreBracket(score);
        }
        // Fallback
        if (score >= 740) return { rating: 'Excellent', color: '#3b82f6' };
        if (score >= 670) return { rating: 'Very Good', color: '#22c55e' };
        if (score >= 580) return { rating: 'Good', color: '#84cc16' };
        if (score >= 500) return { rating: 'Fair', color: '#eab308' };
        return { rating: 'Poor', color: '#ef4444' };
    }

    // =================================
    // LAUNCH / DESTROY
    // =================================
    /**
     * @param {string} [view] — optional view to open directly, e.g. 'bills'.
     *   Lets a notification deep-link straight to the bill that needs paying
     *   instead of dumping the player on the dashboard to go find it.
     *   Unknown/absent values open Company Home.
     */
    launch(view) {
        var windowId = 'elxabooks-' + Date.now();
        var content = this.createInterface(windowId);

        this.windowManager.createWindow(
            windowId,
            ElxaIcons.render('elxabooks', 'ui') + ' ElxaBooks Pro',
            content,
            { width: '900px', height: '600px', x: '60px', y: '40px' }
        );

        var self = this;
        var startView = this._isValidView(view) ? view : 'home';

        setTimeout(function() {
            self.loadData();
            self.setupEventHandlers(windowId);
            self.switchView(startView, windowId);
        }, 100);

        return windowId;
    }

    /**
     * Guard for deep-linked views. Keeps a bad arg from landing the player on
     * a blank pane. This list MUST match the data-view keys in the workspace navigation
     * (createInterface) — note it's 'cards', not 'credit'.
     */
    _isValidView(view) {
        if (!view || typeof view !== 'string') return false;
        return [
            'home', 'invoices', 'dashboard', 'bills', 'accounts', 'cards', 'loans',
            'subscriptions', 'taxes', 'bookkeeping', 'reports', 'inventory'
        ].indexOf(view) !== -1;
    }

    // =================================
    // INTERFACE SHELL
    // =================================
    officeIcon(name) {
        return `<img class="eb-office-icon" src="assets/elxabooks/${name}.png" width="44" height="40" alt="">`;
    }

    escapeText(value) {
        return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    createInterface(windowId) {
        const navigation = (view, label, icon) => {
            const badge = view === 'bills' ? `<span class="eb-nav-badge" id="eb-bills-badge-${windowId}" hidden></span>` : '';
            return `<button type="button" class="eb-nav-item" data-view="${view}">${icon ? this.officeIcon(icon) : ''}${label}${badge}</button>`;
        };
        const primary = [['home', 'Company Home', 'book'], ['invoices', 'Invoice Center', 'invoice'],
            ['bills', 'Bills', 'cheque'], ['inventory', 'Inventory', 'tray'], ['dashboard', 'Financial Snapshot', 'register']];
        const secondary = [['subscriptions', 'Subscriptions'], ['taxes', 'Taxes'], ['accounts', 'Accounts'],
            ['cards', 'Credit Cards'], ['loans', 'Loans'], ['bookkeeping', 'Bookkeeping'], ['reports', 'Reports']];
        const panes = [...primary, ...secondary].map(([view]) => `<section class="eb-view" id="eb-${view}-${windowId}"></section>`).join('');
        return `<div class="eb-app" data-window-id="${windowId}">
            <nav class="eb-office-bar" aria-label="ElxaBooks workspaces">${primary.map(args => navigation(...args)).join('')}</nav>
            <nav class="eb-office-links" aria-label="Accounts and records">${secondary.map(args => navigation(...args)).join('')}</nav>
            <div class="eb-main">${panes}</div>
            <div class="eb-office-footer">ElxaCorp Accounting <span>Snakesian §</span></div>
        </div>`;
    }

    renderHome(windowId) {
        const el = document.getElementById('eb-home-' + windowId);
        const balances = this.fin?.getAccountBalancesSync();
        const bills = this.fin?.getBillsSummary();
        const sent = this.data.invoices.filter(invoice => invoice.status === 'sent').length;
        const task = (icon, label, attributes) => `<button class="eb-task" ${attributes}>${this.officeIcon(icon)}<span>${label}</span></button>`;
        const lane = (label, tasks) => `<div class="eb-lane"><h3>${label}</h3><div class="eb-steps">${tasks.join('<i aria-hidden="true"></i>')}</div></div>`;
        const attention = (count, label, attributes) => `<button class="eb-alert-link" ${attributes}><b>${count ?? '—'}</b>${label}<span aria-hidden="true">›</span></button>`;
        const recent = this.data.transactions.slice(-3).reverse();
        const activity = recent.map(t => `<tr><td>${this.shortDate(t.date)}</td><td>${this.escapeText(t.description)}</td>
            <td>${this.escapeText(t.category)}</td><td class="eb-money ${t.amount < 0 ? 'eb-negative' : 'eb-positive'}">${t.amount < 0 ? '−' : '+'}§ ${Math.abs(t.amount).toFixed(2)}</td></tr>`).join('');
        el.innerHTML = `<div class="eb-office-heading"><div><div class="eb-kicker">ElxaCorp Accounting</div><h2>Company Home</h2></div>
            <time>${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</time></div>
            <div class="eb-home-grid"><section class="eb-panel"><h3 class="eb-panel-title">Company workflows</h3>
            ${lane('Customers & sales', [task('invoice', 'Create Invoice', 'data-action="quick-invoice"'),
                task('envelope', 'Send Invoice', 'data-action="invoice-filter" data-filter="draft"'),
                task('stamp', 'Record Payment', 'data-action="invoice-filter" data-filter="sent"')])}
            ${lane('Bills & banking', [task('tray', 'Review Bills', 'data-view="bills"'),
                task('cheque', 'Pay Bills', 'data-view="bills"'), task('register', 'View Accounts', 'data-view="accounts"')])}</section>
            <aside class="eb-home-aside"><section class="eb-attention"><h3>Needs attention</h3>
            ${attention(bills?.overdueCount, 'Overdue bills', 'data-view="bills"')}
            ${attention(bills?.dueCount, 'Bills due this month', 'data-view="bills"')}
            ${attention(sent, 'Invoices awaiting payment', 'data-action="invoice-filter" data-filter="sent"')}</section>
            <section class="eb-panel eb-balances"><h3>Account balances</h3>
            <div>Checking <b>${balances ? '§ ' + this.snk(balances.checking) : '—'}</b></div>
            <div>Savings <b>${balances ? '§ ' + this.snk(balances.savings) : '—'}</b></div>
            <div>Book balance <b>§ ${this.calculateBalance().toFixed(2)}</b></div></section></aside></div>
            <section class="eb-panel eb-activity"><div class="eb-register-heading"><h3>Book activity</h3><button class="eb-text-btn" data-view="bookkeeping">Open books ›</button></div>
            ${recent.length ? `<table class="eb-ledger"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="eb-money">Amount</th></tr></thead><tbody>${activity}</tbody></table>` : '<div class="eb-office-empty">Your recorded income, expenses, and invoice payments will appear here.</div>'}</section>`;
        this._updateBillsBadge(windowId, bills?.overdueCount || 0);
    }

    renderInvoices(windowId) {
        const el = document.getElementById('eb-invoices-' + windowId);
        const filter = el.dataset.filter || 'all';
        const statusLabels = { all: 'All', draft: 'Draft', sent: 'Sent', paid: 'Paid' };
        const counts = { all: this.data.invoices.length, draft: 0, sent: 0, paid: 0 };
        const list = [];
        for (let idx = this.data.invoices.length - 1; idx >= 0; idx--) {
            const invoice = this.data.invoices[idx];
            counts[invoice.status]++;
            if (filter === 'all' || invoice.status === filter) list.push(invoice);
        }
        const current = list.find(inv => String(inv.id) === el.dataset.selected) || list[0];
        const filters = Object.entries(statusLabels).map(([key, label]) => `<button class="eb-filter" data-action="invoice-filter" data-filter="${key}" aria-pressed="${key === filter}">${label} (${counts[key]})</button>`).join('');
        const rows = list.map(inv => `<tr class="${inv === current ? 'eb-selected' : ''}" data-invoice-id="${Number(inv.id)}">
            <td><button class="eb-text-btn" aria-label="Open invoice ${Number(inv.id)}">${String(Number(inv.id)).padStart(4,'0')}</button></td>
            <td>${this.escapeText(inv.to)}</td><td>${this.shortDate(inv.createdDate)}</td><td>${statusLabels[inv.status]}</td><td class="eb-money">§ ${inv.total.toFixed(2)}</td></tr>`).join('');
        el.innerHTML = `<div class="eb-office-heading"><div><div class="eb-kicker">ElxaCorp Accounting</div><h2>Invoice Center</h2></div>
            <button class="eb-btn-sm eb-btn-green" data-action="new-invoice">+ New Invoice</button></div>
            <div class="eb-invoice-grid"><section class="eb-panel"><h3 class="eb-panel-title">Invoice register</h3><div class="eb-filters">${filters}</div>
            ${list.length ? `<table class="eb-ledger"><thead><tr><th>No.</th><th>Customer</th><th>Date</th><th>Status</th><th class="eb-money">Total</th></tr></thead><tbody>${rows}</tbody></table>` : `<div class="eb-office-empty">${filter === 'all' ? 'Create an invoice to start your register.' : 'No '+statusLabels[filter].toLowerCase()+' invoices.'}</div>`}
            </section>${current ? this._renderInvoiceCard(current) : ''}</div>`;
    }

    // =================================
    // EVENT HANDLERS
    // =================================
    setupEventHandlers(windowId) {
        var container = document.querySelector('.eb-app[data-window-id="' + windowId + '"]');
        if (!container) return;
        var self = this;

        container.addEventListener('click', function(e) {
            var btn = e.target.closest('button');
            const invoiceRow = e.target.closest('[data-invoice-id]');
            if (invoiceRow) {
                const pane = invoiceRow.closest('.eb-view');
                pane.dataset.selected = invoiceRow.dataset.invoiceId;
                self.renderInvoices(windowId);
                if (btn) pane.querySelector('.eb-selected button')?.focus();
                return;
            }
            if (!btn) return;
            if (btn.dataset.view) {
                self.switchView(btn.dataset.view, windowId);
                return;
            }

            var action = btn.dataset.action;
            if (!action) return;

            switch (action) {
                // Dashboard quick actions
                case 'quick-income':
                    self.switchView('bookkeeping', windowId);
                    self.showTransactionForm('income', windowId);
                    break;
                case 'quick-expense':
                    self.switchView('bookkeeping', windowId);
                    self.showTransactionForm('expense', windowId);
                    break;
                case 'quick-invoice':
                    self.switchView('invoices', windowId);
                    self.showInvoiceForm(windowId);
                    break;
                case 'invoice-filter': {
                    const pane = document.getElementById('eb-invoices-' + windowId);
                    pane.dataset.filter = btn.dataset.filter;
                    self.switchView('invoices', windowId);
                    break;
                }

                // Bookkeeping actions
                case 'add-income': self.showTransactionForm('income', windowId); break;
                case 'add-expense': self.showTransactionForm('expense', windowId); break;
                case 'new-invoice': self.showInvoiceForm(windowId); break;
                case 'save-txn': self.saveTransaction(windowId); break;
                case 'delete-txn': self.deleteTransaction(parseInt(btn.dataset.id), windowId); break;
                case 'send-invoice': self.sendInvoice(parseInt(btn.dataset.id), windowId); break;
                case 'pay-invoice': self.markInvoicePaid(parseInt(btn.dataset.id), windowId); break;
                case 'delete-invoice': self.deleteInvoice(parseInt(btn.dataset.id), windowId); break;
                case 'add-line-item': self.addInvoiceLineItem(windowId); break;
                case 'remove-line-item': btn.closest('.eb-line-item-row').remove(); break;
                case 'save-invoice': self.saveInvoice(windowId); break;
                case 'cancel-form': self.renderCurrentView(windowId); break;
                case 'set-balance': self.promptStartingBalance(windowId); break;
                case 'cc-payment': self.showCCPaymentDialog(btn.dataset.id, windowId); break;
                case 'loan-payment': self.showLoanPaymentDialog(btn.dataset.id, windowId); break;
                case 'select-property': {
                    const pane = btn.closest('.eb-view');
                    pane.dataset.property = btn.dataset.id;
                    self.renderTaxes(windowId);
                    pane.querySelector('.eb-property-link[aria-pressed="true"]')?.focus({ preventScroll: true });
                    break;
                }
                case 'cancel-sub': self.cancelSubscription(btn.dataset.id, windowId); break;

                // Bills actions
                case 'pay-bill': self.showPayBillDialog(btn.dataset.id, btn.dataset.billtype, windowId); break;
                case 'pay-all-due': self.payAllDue(windowId); break;
                case 'toggle-autopay':
                    self.toggleAutopay(btn.dataset.id, btn.dataset.billtype, btn.dataset.enabled !== '1', windowId);
                    break;
            }
        });
    }

    // =================================
    // NAVIGATION
    // =================================
    switchView(viewName, windowId) {
        var container = document.querySelector('.eb-app[data-window-id="' + windowId + '"]');
        if (!container) return;

        const inventoryPane = document.getElementById('eb-inventory-' + windowId);
        if (viewName !== 'inventory') inventoryPane?.inventoryCatalog?.stop();
        container.querySelectorAll('.eb-nav-item').forEach(function(item) {
            const active = item.dataset.view === viewName;
            item.classList.toggle('active', active);
            if (active) item.setAttribute('aria-current', 'page');
            else item.removeAttribute('aria-current');
        });
        container.querySelectorAll('.eb-view').forEach(function(v) { v.classList.remove('active'); });

        var target = container.querySelector('#eb-' + viewName + '-' + windowId);
        if (target) {
            target.classList.add('active');
            container.dataset.currentView = viewName;
            container.querySelector('.eb-main').scrollTop = 0;
        }
        this.renderView(viewName, windowId);
    }

    renderView(viewName, windowId) {
        switch (viewName) {
            case 'inventory': {
                const pane = document.getElementById('eb-inventory-' + windowId);
                pane.inventoryCatalog ??= new ElxaBooksInventory(this, pane, windowId);
                pane.inventoryCatalog.start();
                break;
            }
            case 'home': this.renderHome(windowId); break;
            case 'invoices': this.renderInvoices(windowId); break;
            case 'dashboard': this.renderDashboard(windowId); break;
            case 'bills': this.renderBills(windowId); break;
            case 'accounts': this.renderAccounts(windowId); break;
            case 'cards': this.renderCards(windowId); break;
            case 'loans': this.renderLoans(windowId); break;
            case 'subscriptions': this.renderSubscriptions(windowId); break;
            case 'taxes': this.renderTaxes(windowId); break;
            case 'bookkeeping': this.renderBookkeeping(windowId); break;
            case 'reports': this.renderReports(windowId); break;
        }
    }

    renderCurrentView(windowId) {
        const container = document.querySelector('.eb-app[data-window-id="' + windowId + '"]');
        if (container) this.renderView(container.dataset.currentView || 'home', windowId);
    }

    // =====================================================================
    //  VIEW: DASHBOARD
    // =====================================================================
    ledgerPanel(title, headings, rows, empty, amountColumns = []) {
        if (!rows.length) return this.registerPanel(title, `<div class="eb-office-empty">${empty}</div>`);
        const head = headings.map(text => `<th scope="col"${amountColumns.includes(text) ? ' class="eb-money"' : ''}>${text}</th>`).join('');
        return this.registerPanel(title, `<div class="eb-register-scroll"><table class="eb-ledger eb-finance-ledger">
            <thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`);
    }

    statementPanel(title, pairs) {
        return this.registerPanel(title, `<dl class="eb-statement">${pairs.map(([label,value]) =>
            `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`);
    }

    bankActivity(title, count) {
        const rows = this._getRecentTxns(count).map(t => `<tr><td>${this.shortDate(t.date)}</td>
            <td>${this.escapeText(t.description || t.type || '—')}</td><td>${this.escapeText(t.account)}</td>
            <td class="eb-money ${t.amount < 0 ? 'eb-negative' : 'eb-positive'}">${t.amount < 0 ? '−' : '+'}${this.registerAmount(Math.abs(t.amount))}</td></tr>`);
        return this.ledgerPanel(title, ['Date', 'Description', 'Account', 'Amount'], rows, 'No bank transactions recorded yet.', ['Amount']);
    }

    renderDashboard(windowId) {
        const pane = document.getElementById('eb-dashboard-' + windowId);
        if (!pane) return;
        const balances = this.fin?.getAccountBalancesSync() || {checking:0, savings:0, trust:0};
        const score = this.fin?._data?.creditScore?.score ?? 500;
        const obligations = this.fin?.getMonthlyObligationsSync?.()?.totalMonthlyObligations || 0;
        const employed = this.emp?.isEmployed();
        const job = employed && this.emp.getEmploymentData();
        const bills = this.fin?.getBillsSummary?.();
        const cardDebt = this._getActiveCards().reduce((s,c) => s + c.balance, 0);
        const loanDebt = this._getActiveLoans().reduce((s,l) => s + l.remainingBalance, 0);
        this._updateBillsBadge(windowId, bills?.overdueCount || 0);
        const values = this.registerSummary('book', [
            ['Across all accounts', this.registerAmount(balances.checking + balances.savings + balances.trust)],
            ['Credit score', `${score} <small>${this.escapeText(this._scoreBracket(score).rating)}</small>`],
            ['Monthly obligations', this.registerAmount(obligations)]
        ]);
        let billText = 'Unavailable';
        if (bills) billText = bills.overdueCount ? `${this.registerAmount(bills.totalOverdue)} · ${bills.overdueCount} overdue`
            : bills.dueCount ? `${this.registerAmount(bills.totalDue)} · ${bills.dueCount} due` : 'All paid';
        const accounts = this.statementPanel('Bank balances', [
            ['Checking', this.registerAmount(balances.checking)], ['Savings', this.registerAmount(balances.savings)], ['Trust', this.registerAmount(balances.trust)]
        ]);
        const commitments = this.statementPanel('Income & obligations', [
            ['Employment', job ? `${this.escapeText(job.position)} · ${this.registerAmount(job.annualSalary)}/yr` : employed ? 'Employed' : 'Unemployed'],
            ['Bills', `<button class="eb-text-btn" data-view="bills">${billText} ›</button>`],
            ['Credit card debt', this.registerAmount(cardDebt)], ['Loan balances', this.registerAmount(loanDebt)]
        ]);
        const actions = `<div class="eb-header-actions"><button class="eb-btn-sm eb-btn-green" data-action="quick-income">Record Income</button>
            <button class="eb-btn-sm eb-btn-gray" data-action="quick-expense">Record Expense</button><button class="eb-btn-sm eb-btn-gray" data-action="quick-invoice">New Invoice</button></div>`;
        pane.innerHTML = this.registerHeading('Financial Snapshot', actions) + values
            + (bills ? this._renderDashboardBillsBanner(bills) : '')
            + `<div class="eb-statement-pair">${accounts}${commitments}</div>` + this.bankActivity('Recent bank transactions', 8);
    }

    renderAccounts(windowId) {
        const pane = document.getElementById('eb-accounts-' + windowId);
        if (!pane) return;
        const balances = this.fin?.getAccountBalancesSync() || {checking:0, savings:0, trust:0};
        const summary = this.registerSummary('register', [
            ['Checking · primary', this.registerAmount(balances.checking)],
            ['Savings · 2% APR', this.registerAmount(balances.savings)],
            ['Trust · protected', this.registerAmount(balances.trust)]
        ]);
        pane.innerHTML = this.registerHeading('Accounts') + summary + this.bankActivity('Bank transaction register', 30);
    }

    renderCards(windowId) {
        const pane = document.getElementById('eb-cards-' + windowId);
        if (!pane) return;
        const cards = this._getActiveCards();
        const balance = cards.reduce((sum,c) => sum + c.balance, 0);
        const limit = cards.reduce((sum,c) => sum + c.creditLimit, 0);
        const score = this.fin?._data?.creditScore?.score ?? 500;
        const rows = cards.map(c => {
            const utilization = c.creditLimit > 0 ? Math.round(100 * c.balance / c.creditLimit) : 0;
            return `<tr><td><strong>${this.escapeText(c.name || c.tier)}</strong><small>•••• ${this.escapeText(c.last4 || '????')}</small></td>
                <td class="eb-money">${this.registerAmount(c.balance)}<small>${utilization}% of limit</small></td>
                <td class="eb-money">${this.registerAmount(c.creditLimit)}<small>${this.registerAmount(c.creditLimit - c.balance)} available</small></td>
                <td>${c.apr}%</td><td>${c.balance > 0 ? `<button class="eb-btn-sm eb-btn-green" data-action="cc-payment" data-id="${this.escapeAttribute(c.id)}">Make Payment</button>` : '<span class="eb-ink-stamp">Paid in full</span>'}</td></tr>`;
        });
        pane.innerHTML = this.registerHeading('Credit Cards') + this.registerSummary('cheque', [
            ['Card balances', this.registerAmount(balance)], ['Available credit', this.registerAmount(limit-balance)],
            ['Credit score', `${score} <small>${this.escapeText(this._scoreBracket(score).rating)}</small>`]
        ]) + this.ledgerPanel('Credit card register', ['Card', 'Balance', 'Limit', 'APR', 'Payment'], rows, 'No active credit cards. Visit First Snakesian Bank to apply.', ['Balance','Limit']);
    }

    async showCCPaymentDialog(cardId, windowId) {
        if (!this.fin) return;
        var cards = this._getActiveCards();
        var card = cards.find(function(c) { return c.id === cardId; });
        if (!card || card.balance <= 0) return;

        var maxSnakes = this.snk(card.balance);
        var result = await ElxaUI.showInputDialog(
            'Pay toward ' + (card.name || card.tier) + ' (balance: § ' + maxSnakes + ')\nEnter amount in snakes:',
            'Credit Card Payment',
            maxSnakes
        );
        if (result === null) return;

        var snakeAmount = parseFloat(result);
        if (isNaN(snakeAmount) || snakeAmount <= 0) {
            ElxaUI.showMessage('Enter a valid amount!', 'warning');
            return;
        }
        var usdAmount = snakeAmount / 2;

        try {
            var payResult = await this.fin.payCredit(cardId, usdAmount);
            if (payResult && payResult.success) {
                ElxaUI.showMessage('Paid § ' + snakeAmount.toFixed(2) + ' toward ' + (card.name || card.tier) + '!', 'success');
            } else {
                ElxaUI.showMessage(payResult ? payResult.message : 'Payment failed', 'warning');
            }
        } catch (err) {
            ElxaUI.showMessage('Payment failed: ' + (err.message || err), 'warning');
        }
        this.renderCards(windowId);
    }

    // =====================================================================
    //  VIEW: LOANS
    // =====================================================================
    renderLoans(windowId) {
        const pane = document.getElementById('eb-loans-' + windowId);
        if (!pane) return;
        const loans = this._getActiveLoans();
        const types = {personal:'Personal loan', auto:'Auto loan', mortgage:'Mortgage'};
        const rows = loans.map(l => `<tr><td><strong>${this.escapeText(types[l.type] || l.type)}</strong><small>${this.escapeText(l.status)} · ${l.interestRate}% interest</small></td>
            <td class="eb-money">${this.registerAmount(l.remainingBalance)}<small>Original ${this.registerAmount(l.amount)}</small></td>
            <td class="eb-money">${this.registerAmount(l.monthlyPayment)}</td>
            <td>${l.paidMonths} / ${l.termMonths} months<small class="${l.missedPayments ? 'eb-past-due' : ''}">${l.missedPayments || 0} missed</small></td>
            <td>${l.remainingBalance > 0 ? `<button class="eb-btn-sm eb-btn-green" data-action="loan-payment" data-id="${this.escapeAttribute(l.id)}">Extra Payment</button>` : '<span class="eb-ink-stamp">Paid</span>'}</td></tr>`);
        pane.innerHTML = this.registerHeading('Loans') + this.registerSummary('invoice', [
            ['Outstanding principal', this.registerAmount(loans.reduce((s,l) => s+l.remainingBalance, 0))],
            ['Monthly payments', this.registerAmount(loans.reduce((s,l) => s+l.monthlyPayment, 0))], ['Active loans', loans.length]
        ]) + this.ledgerPanel('Loan register', ['Loan', 'Remaining', 'Monthly payment', 'Term progress', 'Payment'], rows, 'No active loans. Visit First Snakesian Bank to apply.', ['Remaining','Monthly payment']);
    }

    async showLoanPaymentDialog(loanId, windowId) {
        if (!this.fin) return;
        var loans = this._getActiveLoans();
        var loan = loans.find(function(l) { return l.id === loanId; });
        if (!loan) return;

        var paymentSnakes = this.snk(loan.monthlyPayment);
        var confirmed = await ElxaUI.showConfirmDialog({
            title: 'Extra Loan Payment',
            message: 'Make an extra payment of § ' + paymentSnakes + ' toward your ' + loan.type + ' loan?',
            confirmText: 'Pay',
            cancelText: 'Cancel'
        });
        if (!confirmed) return;

        try {
            var payResult = await this.fin.payLoan(loanId, loan.monthlyPayment);
            if (payResult && payResult.success) {
                ElxaUI.showMessage('Extra loan payment applied!', 'success');
            } else {
                ElxaUI.showMessage(payResult ? payResult.message : 'Payment failed', 'warning');
            }
        } catch (err) {
            ElxaUI.showMessage('Payment failed: ' + (err.message || err), 'warning');
        }
        this.renderLoans(windowId);
    }

    // =====================================================================
    //  VIEW: BILLS
    // =====================================================================
    registerHeading(title, action = '') {
        return `<div class="eb-office-heading"><div><div class="eb-kicker">ElxaCorp Accounting</div><h2>${title}</h2></div>${action}</div>`;
    }

    registerSummary(icon, figures) {
        const amounts = figures.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
        return `<div class="eb-register-summary">${this.officeIcon(icon)}<dl>${amounts}</dl></div>`;
    }

    registerAmount(amount) {
        return '§ ' + this.snk(amount ?? 0);
    }

    registerPanel(title, content) {
        return `<section class="eb-panel eb-register-panel"><h3 class="eb-panel-title">${title}</h3>${content}</section>`;
    }

    openBillsButton() {
        return '<button class="eb-btn-sm eb-btn-gray" data-view="bills">Open Bills</button>';
    }

    renderBills(windowId) {
        const el = document.getElementById('eb-bills-' + windowId);
        if (!el) return;
        if (!this.fin?.getBills) {
            el.innerHTML = this.registerHeading('Bills') + this.registerPanel('Bills payable', '<div class="eb-office-empty">Bills are unavailable right now.</div>');
            return;
        }
        const bills = this.fin.getBills();
        const summary = this.fin.getBillsSummary();
        const button = summary.dueCount + summary.overdueCount > 0
            ? '<button class="eb-btn-sm eb-btn-green" data-action="pay-all-due">Pay All Due</button>' : '';
        const figures = this.registerSummary('cheque', [
            ['Total outstanding', this.registerAmount(summary.totalOwed)],
            ['Past due', this.registerAmount(summary.totalOverdue)],
            ['Checking balance', this.registerAmount(summary.checkingBalance)]
        ]);
        const groups = [['overdue', 'Past due'], ['due', 'Due this month'], ['paid', 'Paid this month']];
        const ledger = groups.map(([status,label]) => {
            const entries = bills.filter(b => b.paymentStatus === status);
            if (!entries.length) return '';
            return `<tbody><tr class="eb-ledger-group ${status === 'overdue' ? 'eb-past-due' : ''}"><th colspan="4" scope="rowgroup">${label} <span>(${entries.length})</span></th></tr>
                ${entries.map(b => this.renderBillRow(b)).join('')}</tbody>`;
        }).join('');
        let notice = '';
        if (summary.totalOwed > 0) {
            notice = summary.shortfall > 0
                ? `<p class="eb-register-note eb-past-due">Checking is ${this.registerAmount(summary.shortfall)} short of the outstanding total.</p>`
                : '<p class="eb-register-note">Checking covers the outstanding total.</p>';
        }
        const register = bills.length
            ? `<div class="eb-register-scroll"><table class="eb-ledger eb-finance-ledger"><thead><tr>
                <th>Bill / payment account</th><th class="eb-money">Amount due</th><th>Autopay</th><th>Payment</th></tr></thead>${ledger}</table></div>`
            : '<div class="eb-office-empty">No bills yet. Rent, subscriptions, debt payments, and property taxes appear here when you have them.</div>';
        el.innerHTML = this.registerHeading('Bills', button) + figures + this.registerPanel('Bills payable', notice + register);
        this._updateBillsBadge(windowId, summary.overdueCount);
    }

    renderBillRow(b) {
        const paid = b.paymentStatus === 'paid';
        const account = this.escapeText(b.sourceAccount);
        const label = this.escapeText(b.label);
        const attrs = `data-id="${this.escapeAttribute(b.id)}" data-billtype="${this.escapeAttribute(b.type)}"`;
        const notes = [];
        if (b.paymentStatus === 'overdue' && b.dueSince) notes.push('Unpaid since ' + this.escapeText(b.dueSince));
        if (b.missedPayments && b.consequence) {
            const consequence = this.escapeText(b.consequence);
            notes.push(`Missed ${b.missedPayments}× · ${b.missesToConsequence > 0 ? b.missesToConsequence + ' more until ' + consequence : consequence + ' may happen soon'}`);
        }
        const breakdown = [];
        if (paid || b.arrears || b.lateFee || b.creditBalance) breakdown.push('Regular amount ' + this.registerAmount(b.amount));
        if (b.arrears > 0) breakdown.push('Arrears +' + this.registerAmount(b.arrears));
        if (b.lateFee > 0) breakdown.push('Late fee +' + this.registerAmount(b.lateFee));
        if (b.creditBalance > 0) breakdown.push('Credit −' + this.registerAmount(b.creditBalance));
        const partial = b.canPay && !b.canPayInFull;
        const payment = paid ? '<span class="eb-ink-stamp">Paid</span>'
            : `<button class="eb-btn-sm eb-btn-green" data-action="pay-bill" ${attrs} ${b.canPay ? '' : 'disabled'}>${partial ? 'Pay 1 Month' : 'Pay Now'}</button>
               ${!b.canPay ? `<small>Not enough in ${account}</small>` : partial ? `<small>${this.registerAmount(b.minimumPayment)} minimum</small>` : ''}`;
        return `<tr><td><strong>${label}</strong><small>${this._billTypeLabel(b)} · ${account}</small>
                ${notes.map(note => `<small class="eb-past-due">${note}</small>`).join('')}</td>
            <td class="eb-money"><strong>${this.registerAmount(paid ? 0 : b.totalIfPaidNow)}</strong>${breakdown.map(line => `<small>${line}</small>`).join('')}</td>
            <td><button class="eb-ledger-toggle" data-action="toggle-autopay" ${attrs} data-enabled="${b.autopay ? 1 : 0}" aria-pressed="${Boolean(b.autopay)}" aria-label="Autopay for ${this.escapeAttribute(b.label)}"><span aria-hidden="true">${b.autopay ? '✓' : '–'}</span> ${b.autopay ? 'On' : 'Off'}</button></td>
            <td>${payment}</td></tr>`;
    }

    escapeAttribute(value) {
        return this.escapeText(value).replace(/"/g, '&quot;');
    }

    /** Friendly label for a bill's type. */
    _billTypeLabel(b) {
        if (b.type === 'tax') return 'Property tax';
        if (b.type === 'credit') return 'Credit card minimum';
        if (b.type === 'loan') return b.subType === 'mortgage' ? 'Mortgage' : 'Loan payment';
        if (b.subType === 'rent') return 'Rent';
        if (b.subType === 'subscription') return 'Subscription';
        return 'Recurring';
    }

    /** Red count badge on the Bills nav item. */
    _updateBillsBadge(windowId, overdueCount) {
        var badge = document.getElementById('eb-bills-badge-' + windowId);
        if (!badge) return;
        if (overdueCount > 0) {
            badge.textContent = overdueCount;
            badge.hidden = false;
        } else {
            badge.hidden = true;
        }
    }

    /**
     * Dashboard banner. Only speaks up when something is actually wrong —
     * overdue bills first, then a shortfall warning. Says nothing when the
     * player is merely paid up, because a banner that's always there is a
     * banner nobody reads.
     */
    _renderDashboardBillsBanner(summary) {
        if (summary.overdueCount > 0) {
            var n = summary.overdueCount;
            return '<div class="eb-bill-banner eb-bill-banner-danger">'
                + '<div class="eb-bill-banner-title">' + ElxaIcons.renderAction('alert')
                + ' ' + n + ' overdue bill' + (n !== 1 ? 's' : '')
                + ' \u2014 § ' + this.snk(summary.totalOverdue) + '</div>'
                + '<div class="eb-bill-banner-sub">Missed payments have consequences. '
                + 'Open Bills to catch up.</div>'
                + '</div>';
        }

        // Nothing overdue, but this month's bills cost more than checking holds.
        if (summary.shortfall > 0) {
            return '<div class="eb-bill-banner eb-bill-banner-danger">'
                + '<div class="eb-bill-banner-title">' + ElxaIcons.renderAction('alert')
                + ' You\'re § ' + this.snk(summary.shortfall) + ' short this month</div>'
                + '<div class="eb-bill-banner-sub">Bills total § ' + this.snk(summary.totalOwed)
                + ', but checking only has § ' + this.snk(summary.checkingBalance) + '.</div>'
                + '</div>';
        }

        return '';
    }



    // =====================================================================
    //  BILLS: PAYMENT ACTIONS
    // =====================================================================

    /**
     * Confirm + pay a single bill. Shows amount, late fee, and the balance
     * the player will be left with afterward.
     */
    async showPayBillDialog(billId, billType, windowId) {
        if (!this.fin || typeof this.fin.getBill !== 'function') return;

        var bill = this.fin.getBill(billId, billType);
        if (!bill) return;
        if (bill.paymentStatus === 'paid') {
            ElxaUI.showMessage(bill.label + ' is already paid this month.', 'info');
            return;
        }
        if (!bill.canPay) {
            ElxaUI.showMessage(
                'Not enough in ' + bill.sourceAccount + ' to pay ' + bill.label + '.',
                'warning'
            );
            return;
        }

        var msg = 'Pay ' + bill.label + '?<br><br>';
        // Cards report monthsOwed but never charge arrears — the missed months
        // are already compounding inside the card balance, so the
        // "months × amount" breakdown would contradict totalIfPaidNow (it'd
        // show 3 × 60 = 180, then "Total to clear: 60"). Say it plainly instead.
        var accruesInBalance = bill.type === 'credit';
        if (bill.monthsOwed > 1 && !accruesInBalance) {
            msg += '<b>You\'re ' + bill.missedPayments + ' month'
                + (bill.missedPayments === 1 ? '' : 's') + ' behind.</b><br>'
                + bill.monthsOwed + ' months owed \u00D7 § ' + this.snk(bill.amount)
                + ' = § ' + this.snk(bill.monthsOwed * bill.amount) + '<br>';
        } else if (bill.monthsOwed > 1) {
            msg += '<b>You\'re ' + bill.missedPayments + ' month'
                + (bill.missedPayments === 1 ? '' : 's') + ' behind.</b><br>'
                + 'Late fees are already added to your card balance.<br>'
                + 'This minimum clears <b>one</b> missed month.<br>';
        } else {
            msg += 'Amount: § ' + this.snk(bill.amount) + '<br>';
        }
        if (bill.lateFee > 0) {
            msg += 'Late fee: § ' + this.snk(bill.lateFee) + ' (charged once)<br>';
        }
        if (bill.creditBalance > 0) {
            msg += 'Credit applied: \u2212 § ' + this.snk(bill.creditBalance) + '<br>';
        }
        msg += '<b>Total to clear: § ' + this.snk(bill.totalIfPaidNow) + '</b>';

        var after = this._accountBalanceFor(bill.sourceAccount) - bill.totalIfPaidNow;
        if (bill.canPayInFull) {
            msg += '<br><br>From ' + bill.sourceAccount + ' \u2014 you\'ll have § '
                + this.snk(Math.max(0, after)) + ' left.';
            if (bill.missedPayments > 0) {
                // For cards, canPayInFull just means "can afford one minimum" —
                // it clears ONE miss, not all of them. Don't promise a reset.
                if (accruesInBalance && bill.missedPayments > 1) {
                    msg += '<br><br>This clears one missed month \u2014 '
                        + (bill.missedPayments - 1) + ' will still be outstanding.';
                } else {
                    msg += '<br><br>This catches you up \u2014 your missed payments reset to zero.';
                }
            }
        } else {
            // Can't clear it all. Offer the one-month catch-up instead —
            // never a dead end.
            msg += '<br><br>You can\'t cover all of that right now, but paying '
                + '<b>one month (§ ' + this.snk(bill.minimumPayment) + ')</b> '
                + 'clears one missed payment and pushes back '
                + (bill.consequence || 'trouble') + '.';
        }

        var payFull = bill.canPayInFull;
        var confirmed = await ElxaUI.showConfirmDialog({
            title: 'Pay Bill',
            message: msg,
            confirmText: payFull
                ? 'Pay § ' + this.snk(bill.totalIfPaidNow)
                : 'Pay 1 Month (§ ' + this.snk(bill.minimumPayment) + ')',
            cancelText: 'Cancel'
        });
        if (!confirmed) return;

        await this._payOneBill(bill, false, payFull ? undefined : bill.minimumPayment);
        this.renderBills(windowId);
    }

    /**
     * Pay every unpaid bill we can afford, best-effort.
     * Order: overdue first, then by eviction risk. A bill we can't clear in
     * full falls back to a one-month catch-up (recurring only); anything we
     * can't even part-pay is skipped.
     */
    async payAllDue(windowId) {
        if (!this.fin || typeof this.fin.getBills !== 'function') return;

        var self = this;
        var unpaid = this.fin.getBills().filter(function(b) {
            return b.paymentStatus !== 'paid';
        });
        if (unpaid.length === 0) {
            ElxaUI.showMessage('Nothing to pay \u2014 you\'re all caught up!', 'info');
            return;
        }

        unpaid.sort(function(a, b) { return self._billPriority(a) - self._billPriority(b); });

        // Dry run against a running balance so the dialog tells the truth.
        // A bill we can't clear outright falls back to a one-month catch-up
        // rather than being skipped — otherwise being deep in arrears would
        // exclude you from Pay All Due entirely.
        var running = {};
        var willPay = [];
        var willSkip = [];
        unpaid.forEach(function(b) {
            var acct = b.sourceAccount || 'checking';
            if (running[acct] === undefined) running[acct] = self._accountBalanceFor(acct);
            if (running[acct] >= b.totalIfPaidNow) {
                running[acct] -= b.totalIfPaidNow;
                b._payAmount = undefined;      // pay it all
                b._partial = false;
                willPay.push(b);
            } else if (b.minimumPayment > 0 && running[acct] >= b.minimumPayment
                       && b.minimumPayment < b.totalIfPaidNow) {
                running[acct] -= b.minimumPayment;
                b._payAmount = b.minimumPayment;
                b._partial = true;
                willPay.push(b);
            } else {
                willSkip.push(b);
            }
        });

        if (willPay.length === 0) {
            ElxaUI.showMessage(
                'You can\'t afford any of your bills right now. Try paying one at a time as money comes in.',
                'warning'
            );
            return;
        }

        var total = willPay.reduce(function(s, b) {
            return s + (b._partial ? b.minimumPayment : b.totalIfPaidNow);
        }, 0);
        var msg = 'Pay ' + willPay.length + ' bill' + (willPay.length === 1 ? '' : 's')
            + ' for § ' + this.snk(total) + ' total?<br><br>';
        willPay.forEach(function(b) {
            var amt = b._partial ? b.minimumPayment : b.totalIfPaidNow;
            msg += '\u2022 ' + b.label + ' \u2014 § ' + self.snk(amt)
                + (b._partial ? ' <i>(1 month of ' + b.monthsOwed + ')</i>' : '') + '<br>';
        });
        if (willSkip.length > 0) {
            msg += '<br>Not enough money for:<br>';
            willSkip.forEach(function(b) {
                msg += '\u2022 ' + b.label + ' \u2014 § ' + self.snk(b.minimumPayment) + '<br>';
            });
        }

        var confirmed = await ElxaUI.showConfirmDialog({
            title: 'Pay All Due',
            message: msg,
            confirmText: 'Pay All',
            cancelText: 'Cancel'
        });
        if (!confirmed) return;

        var paidCount = 0;
        var failed = [];
        for (var i = 0; i < willPay.length; i++) {
            var res = await this._payOneBill(willPay[i], true, willPay[i]._payAmount);
            if (res && res.success) paidCount++;
            else failed.push(willPay[i].label);
        }

        if (paidCount > 0) {
            ElxaUI.showMessage(
                'Paid ' + paidCount + ' bill' + (paidCount === 1 ? '' : 's') + '!',
                'success'
            );
        }
        if (failed.length > 0) {
            ElxaUI.showMessage('Couldn\'t pay: ' + failed.join(', '), 'warning');
        }
        this.renderBills(windowId);
    }

    /**
     * Sort key for Pay All Due. Lower pays first.
     * Overdue always beats merely-due; within each, roof > car > tax > card > subs.
     */
    _billPriority(b) {
        var risk;
        if (b.type === 'tax') risk = 3;
        else if (b.type === 'credit') risk = 4;
        else if (b.type === 'loan') risk = (b.subType === 'mortgage') ? 1 : 2;
        else if (b.subType === 'rent') risk = 1;
        else risk = 5;
        return (b.paymentStatus === 'overdue' ? 0 : 10) + risk;
    }

    /** Single payBill call with consistent error handling. */
    async _payOneBill(bill, quiet, amount) {
        try {
            var res = await this.fin.payBill(bill.id, bill.type, bill.sourceAccount, amount);
            if (res && res.success) {
                if (!quiet) {
                    // Trust the service's message when it's a partial catch-up —
                    // it knows how many months actually cleared.
                    ElxaUI.showMessage(res.message || ('Paid ' + bill.label + '!'), 'success');
                }
            } else if (!quiet) {
                ElxaUI.showMessage(res ? res.message : 'Payment failed', 'warning');
            }
            return res;
        } catch (err) {
            if (!quiet) {
                ElxaUI.showMessage('Payment failed: ' + (err.message || err), 'warning');
            }
            return { success: false, message: String(err) };
        }
    }

    /** Balance of a named account, via the finance service. */
    _accountBalanceFor(accountName) {
        if (!this.fin || typeof this.fin.getAccountBalancesSync !== 'function') return 0;
        var balances = this.fin.getAccountBalancesSync();
        return balances[accountName || 'checking'] || 0;
    }

    /**
     * Flip autopay for one bill. No confirm dialog — it's a reversible toggle,
     * and a dialog on every tap would be tedious. Turning it ON doesn't pay
     * anything now; it takes effect next cycle.
     */
    async toggleAutopay(billId, billType, enabled, windowId) {
        if (!this.fin || typeof this.fin.setAutopay !== 'function') return;

        try {
            var res = await this.fin.setAutopay(billId, billType, enabled);
            if (res && res.success) {
                var bill = this.fin.getBill(billId, billType);
                var name = bill ? bill.label : 'This bill';
                ElxaUI.showMessage(
                    enabled
                        ? name + ' will pay automatically from now on.'
                        : name + ' is now yours to pay each month.',
                    'success'
                );
            } else {
                ElxaUI.showMessage(res ? res.message : 'Could not change autopay.', 'warning');
            }
        } catch (err) {
            ElxaUI.showMessage('Could not change autopay: ' + (err.message || err), 'warning');
        }
        this.renderBills(windowId);
    }

    // =====================================================================
    //  VIEW: SUBSCRIPTIONS
    // =====================================================================
    renderSubscriptions(windowId) {
        const el = document.getElementById('eb-subscriptions-' + windowId);
        if (!el) return;
        const subs = this.inv?.getItems('subscriptions') || [];
        const active = subs.filter(s => s.status === 'active');
        const cancelled = subs.filter(s => s.status === 'cancelled');
        const monthly = active.reduce((total,s) => total + (s.monthlyRate || 0), 0);
        const figures = this.registerSummary('register', [
            ['Monthly commitment', this.registerAmount(monthly)], ['Active services', active.length], ['Cancelled services', cancelled.length]
        ]);
        const rows = [...active, ...cancelled].map(sub => {
            const current = sub.status === 'active';
            const perks = Array.isArray(sub.perks) ? sub.perks.join(' · ') : sub.perks;
            return `<tr><td><strong>${this.escapeText(sub.name)}</strong>${perks ? `<small>${this.escapeText(perks)}</small>` : ''}</td>
                <td>${this.escapeText(sub.provider || '—')}</td><td class="eb-money">${this.registerAmount(sub.monthlyRate)}</td>
                <td><span class="eb-ink-stamp ${current ? '' : 'eb-closed'}">${current ? 'Active' : 'Cancelled'}</span></td>
                <td>${current ? `<button class="eb-btn-sm eb-btn-gray" data-action="cancel-sub" data-id="${this.escapeAttribute(sub.id)}" aria-label="Cancel ${this.escapeAttribute(sub.name)} subscription">Cancel</button>` : '—'}</td></tr>`;
        }).join('');
        const register = rows ? `<div class="eb-register-scroll"><table class="eb-ledger eb-finance-ledger"><thead><tr>
            <th>Service</th><th>Provider</th><th class="eb-money">Monthly rate</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div>`
            : '<div class="eb-office-empty">Your subscriptions will appear here when you sign up for a service in Snakesia.</div>';
        el.innerHTML = this.registerHeading('Subscriptions', this.openBillsButton()) + figures + this.registerPanel('Subscription register', register);
    }

    async cancelSubscription(subId, windowId) {
        if (!this.inv) return;
        var sub = this.inv.getItem('subscriptions', subId);
        if (!sub) return;

        var confirmed = await ElxaUI.showConfirmDialog({
            title: 'Cancel Subscription',
            message: 'Cancel your ' + sub.name + ' subscription (§ ' + this.snk(sub.monthlyRate) + '/mo)?',
            confirmText: 'Cancel Subscription',
            cancelText: 'Keep It',
            confirmClass: 'elxa-dialog-btn-danger'
        });
        if (!confirmed) return;

        const cancelled = await this.inv.cancelSubscription(subId);
        if (cancelled) ElxaUI.showMessage(sub.name + ' subscription cancelled', 'info');
        this.renderSubscriptions(windowId);
    }

    // =====================================================================
    //  VIEW: TAXES
    // =====================================================================
    renderTaxes(windowId) {
        const el = document.getElementById('eb-taxes-' + windowId);
        if (!el) return;
        const properties = (this.inv?.getProperties() || []).filter(p => p.ownership === 'owned' || p.ownership === 'mortgaged');
        const annual = properties.reduce((sum,p) => sum + (p.annualTax || 0), 0);
        const monthly = properties.reduce((sum,p) => sum + (p.monthlyTax ?? (p.annualTax || 0) / 12), 0);
        const figures = this.registerSummary('invoice', [
            ['Annual property tax', this.registerAmount(annual)], ['Monthly assessment', this.registerAmount(monthly)], ['Properties', properties.length]
        ]);
        const selected = properties.find(p => String(p.id) === el.dataset.property) || properties[0];
        const rows = properties.map(p => {
            const status = p.taxesMissed ? `${p.taxesMissed} missed` : p.taxPaymentStatus === 'due' ? 'Due' : 'Current';
            return `<tr class="${p === selected ? 'eb-selected' : ''}"><td><button class="eb-text-btn eb-property-link" data-action="select-property" data-id="${this.escapeAttribute(p.id)}" aria-pressed="${p === selected}">${this.escapeText(p.name)}</button></td>
                <td class="eb-money">${this.registerAmount(p.annualTax)}</td><td class="${p.taxesMissed ? 'eb-past-due' : ''}">${status}</td></tr>`;
        }).join('');
        let content = this.registerPanel('Property tax register', '<div class="eb-office-empty">No property tax obligations. Owned and mortgaged properties appear here.</div>');
        if (selected) {
            const register = `<div class="eb-register-scroll"><table class="eb-ledger eb-finance-ledger"><thead><tr><th>Property</th><th class="eb-money">Annual tax</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>`;
            const fields = [
                ['Property value', this.registerAmount(selected.currentValue ?? selected.purchasePrice)],
                ['Tax rate', ((selected.taxRate || 0) * 100).toFixed(1) + '%'],
                ['Annual tax', this.registerAmount(selected.annualTax)],
                ['Monthly tax', this.registerAmount(selected.monthlyTax ?? (selected.annualTax || 0) / 12)],
                ['Total paid', this.registerAmount(selected.totalTaxPaid)]
            ];
            const warning = selected.taxesMissed >= 2 ? '<p class="eb-register-note eb-past-due">Three consecutive missed payments trigger a tax lien.</p>' : '';
            const assessment = `<article class="eb-assessment"><div class="eb-paper-brand">Property assessment</div><h3>${this.escapeText(selected.name)}</h3>
                <dl>${fields.map(([label,value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>${warning}</article>`;
            content = `<div class="eb-invoice-grid">${this.registerPanel('Property tax register', register)}${assessment}</div>`;
        }
        el.innerHTML = this.registerHeading('Taxes', this.openBillsButton()) + figures + content;
    }

    // =====================================================================
    //  VIEW: BOOKKEEPING (Manual Transactions + Invoices)
    // =====================================================================
    renderBookkeeping(windowId) {
        const pane = document.getElementById('eb-bookkeeping-' + windowId);
        if (!pane) return;
        const actions = `<div class="eb-header-actions"><button class="eb-btn-sm eb-btn-green" data-action="add-income">+ Income</button>
            <button class="eb-btn-sm eb-btn-gray" data-action="add-expense">− Expense</button><button class="eb-btn-sm eb-btn-gray" data-view="invoices">Invoice Center</button></div>`;
        const sums = this.getAllTimeTotals();
        const rows = this.data.transactions.slice().reverse().map(t => `<tr><td>${this.formatDate(t.date)}</td>
            <td>${this.escapeText(t.description)}</td><td>${this.escapeText(t.category)}</td>
            <td class="eb-money ${t.type === 'income' ? 'eb-positive' : 'eb-negative'}">${t.type === 'income' ? '+' : '−'}§ ${Math.abs(t.amount).toFixed(2)}</td>
            <td><button class="eb-text-btn" data-action="delete-txn" data-id="${Number(t.id)}" aria-label="Delete ${this.escapeAttribute(t.description)}">Delete</button></td></tr>`);
        pane.innerHTML = this.registerHeading('Bookkeeping', actions) + this.registerSummary('register', [
            ['Book balance', '§ ' + this.calculateBalance().toFixed(2)], ['Total income', '§ ' + sums.income.toFixed(2)],
            ['Total expenses', '§ ' + sums.expense.toFixed(2)]
        ]) + this.ledgerPanel('Company transaction register', ['Date','Description','Category','Amount','Action'], rows, 'Record income or expenses to start your company register.', ['Amount'])
            + '<div class="eb-register-foot"><button class="eb-btn-sm eb-btn-gray" data-action="set-balance">Set Starting Balance</button></div>';
    }

    _renderInvoiceCard(inv) {
        var statusClass = { draft: 'eb-status-draft', sent: 'eb-status-sent', paid: 'eb-status-paid' }[inv.status];
        var statusLabel = { draft: 'Draft', sent: 'Sent', paid: 'Paid' }[inv.status];
        var invNum = 'INV-' + String(inv.id).padStart(4, '0');

        var html = '<article class="eb-invoice-card"><div class="eb-paper-brand">ElxaCorp</div><h3>Invoice</h3>';
        html += '<div class="eb-invoice-header">'
            + '<div class="eb-invoice-number">' + invNum + '</div>'
            + '<span class="eb-status-badge ' + statusClass + '">' + statusLabel + '</span></div>';
        html += '<div class="eb-invoice-details-row">'
            + '<div><strong>Bill To:</strong> ' + this.escapeText(inv.to) + '</div>'
            + '<div><strong>Date:</strong> ' + this.formatDate(inv.createdDate) + '</div></div>';

        html += '<div class="eb-invoice-items">';
        inv.items.forEach(item => {
            html += '<div class="eb-invoice-item-row"><span>' + this.escapeText(item.description) + '</span>'
                + '<span>§ ' + item.amount.toFixed(2) + '</span></div>';
        });
        html += '</div>';

        html += '<div class="eb-invoice-total">Invoice total <strong>§ ' + inv.total.toFixed(2) + '</strong></div>';
        html += '<div class="eb-invoice-actions">';
        if (inv.status === 'draft') {
            html += '<button class="eb-btn-sm eb-btn-blue" data-action="send-invoice" data-id="' + inv.id + '">'
                + ElxaIcons.renderAction('send') + ' Send</button>';
        }
        if (inv.status === 'sent') {
            html += '<button class="eb-btn-sm eb-btn-green" data-action="pay-invoice" data-id="' + inv.id + '">'
                + ElxaIcons.renderAction('check') + ' Record Payment</button>';
        }
        if (inv.status !== 'paid') {
            html += '<button class="eb-btn-sm eb-btn-gray" aria-label="Delete invoice" title="Delete invoice" data-action="delete-invoice" data-id="' + inv.id + '">'
                + ElxaIcons.renderAction('delete') + '</button>';
        }
        if (inv.status === 'paid') {
            html += '<span class="eb-paid-note">' + ElxaIcons.renderAction('check-circle') + ' Paid ' + (inv.paidDate ? this.formatDate(inv.paidDate) : '') + '</span>';
        }
        html += '</div></article>';
        return html;
    }

    // =====================================================================
    //  VIEW: REPORTS
    // =====================================================================
    renderReports(windowId) {
        const pane = document.getElementById('eb-reports-' + windowId);
        if (!pane) return;
        const balances = this.fin?.getAccountBalancesSync() || {checking:0, savings:0, trust:0};
        const funds = balances.checking + balances.savings + balances.trust;
        const credit = this._getActiveCards().reduce((s,c) => s + c.balance, 0);
        const loans = this._getActiveLoans().reduce((s,l) => s + l.remainingBalance, 0);
        const books = this.getAllTimeTotals(), categories = this.getCategoryBreakdown();
        const bookAmount = n => '§ ' + n.toFixed(2);
        const recurring = this.fin?.getActiveRecurringPayments?.() || [];
        const monthly = recurring.reduce((s,r) => s + r.amount, 0);
        const profit = this.statementPanel('Profit & loss · company books', [
            ['Total income', bookAmount(books.income)], ['Total expenses', bookAmount(books.expense)], ['Net profit', bookAmount(books.net)]
        ]);
        const debts = this.statementPanel('Debt statement', [
            ['Credit card balances', this.registerAmount(credit)], ['Loan balances', this.registerAmount(loans)], ['Total debt', this.registerAmount(credit + loans)]
        ]);
        const categoryReport = (title, values, total) => {
            const rows = Object.entries(values).sort((a,b) => b[1] - a[1]).map(([name,value]) => {
                const share = total > 0 ? Math.round(value / total * 100) : 0;
                return `<tr><td>${this.escapeText(name)}</td><td><meter min="0" max="100" value="${share}" aria-label="Share of ${this.escapeAttribute(name)}"></meter> ${share}%</td><td class="eb-money">${bookAmount(value)}</td></tr>`;
            });
            return this.ledgerPanel(title, ['Category','Share','Amount'], rows, 'No entries recorded.', ['Amount']);
        };
        const payments = recurring.map(r => `<tr><td>${this.escapeText(r.description)}</td><td class="eb-money">${this.registerAmount(r.amount)}</td></tr>`);
        pane.innerHTML = this.registerHeading('Reports', '<span class="eb-report-period">All time</span>') + this.registerSummary('book', [
            ['Bank assets', this.registerAmount(funds)], ['Total debt', this.registerAmount(credit + loans)], ['Net worth', this.registerAmount(funds - credit - loans)]
        ]) + `<div class="eb-statement-pair eb-report-statements">${profit}${debts}</div>
            <div class="eb-statement-pair">${categoryReport('Income by category',categories.income,books.income)}${categoryReport('Expenses by category',categories.expense,books.expense)}</div>`
            + this.ledgerPanel(`Recurring payments · ${this.registerAmount(monthly)} per month`, ['Description','Monthly amount'], payments, 'No active recurring payments.', ['Monthly amount']);
    }

    // =====================================================================
    //  BOOKKEEPING FORMS (Transaction + Invoice)
    // =====================================================================
    showTransactionForm(type, windowId) {
        var el = document.getElementById('eb-bookkeeping-' + windowId);
        if (!el) return;

        var isIncome = type === 'income';
        var categories = isIncome ? this.incomeCategories : this.expenseCategories;
        var today = new Date().toISOString().split('T')[0];

        var html = this.registerHeading(isIncome ? 'Record Income' : 'Record Expense');
        html += '<div class="eb-form-card"><div class="eb-paper-brand">Company transaction voucher</div>';
        html += '<div class="eb-form-row"><label class="eb-label">Amount (in snakes §)</label>'
            + '<input type="number" class="eb-input" id="eb-txn-amount-' + windowId + '" placeholder="0.00" step="0.01" min="0"></div>';
        html += '<div class="eb-form-row"><label class="eb-label">Description</label>'
            + '<input type="text" class="eb-input" id="eb-txn-desc-' + windowId + '" placeholder="' + (isIncome ? 'What did you earn money for?' : 'What did you buy?') + '"></div>';
        html += '<div class="eb-form-row"><label class="eb-label">Category</label><select class="eb-input eb-select" id="eb-txn-cat-' + windowId + '">';
        categories.forEach(function(c) { html += '<option value="' + c + '">' + c + '</option>'; });
        html += '</select></div>';
        html += '<div class="eb-form-row"><label class="eb-label">Date</label>'
            + '<input type="date" class="eb-input" id="eb-txn-date-' + windowId + '" value="' + today + '"></div>';
        html += '<input type="hidden" id="eb-txn-type-' + windowId + '" value="' + type + '">';
        html += '<div class="eb-form-actions">'
            + '<button class="eb-btn-sm eb-btn-gray" data-action="cancel-form">Cancel</button>'
            + '<button class="eb-btn-sm ' + (isIncome ? 'eb-btn-green' : 'eb-btn-red') + '" data-action="save-txn">'
            + ElxaIcons.renderAction('check') + ' Save ' + (isIncome ? 'Income' : 'Expense') + '</button></div>';
        html += '</div>';

        el.innerHTML = html;
        var amountInput = el.querySelector('#eb-txn-amount-' + windowId);
        if (amountInput) amountInput.focus();
    }

    saveTransaction(windowId) {
        var container = document.querySelector('.eb-app[data-window-id="' + windowId + '"]');
        if (!container) return;

        var amountEl = container.querySelector('#eb-txn-amount-' + windowId);
        var descEl = container.querySelector('#eb-txn-desc-' + windowId);
        var catEl = container.querySelector('#eb-txn-cat-' + windowId);
        var dateEl = container.querySelector('#eb-txn-date-' + windowId);
        var typeEl = container.querySelector('#eb-txn-type-' + windowId);

        var amount = parseFloat(amountEl ? amountEl.value : 0);
        var desc = descEl ? descEl.value.trim() : '';
        var category = catEl ? catEl.value : '';
        var date = dateEl ? dateEl.value : '';
        var type = typeEl ? typeEl.value : 'expense';

        if (!amount || amount <= 0) {
            ElxaUI.showMessage('Please enter a valid amount!', 'warning');
            return;
        }
        if (!desc) {
            ElxaUI.showMessage('Please add a description!', 'warning');
            return;
        }
        if (type === 'expense' && amount > this.calculateBalance()) {
            ElxaUI.showMessage('Not enough snakes! You only have § ' + this.calculateBalance().toFixed(2), 'warning');
            return;
        }

        this.data.transactions.push({
            id: this.data.nextTransactionId++,
            date: date || new Date().toISOString().split('T')[0],
            description: desc,
            amount: type === 'expense' ? -amount : amount,
            type: type,
            category: category
        });

        this.saveData();
        this.renderBookkeeping(windowId);
        ElxaUI.showMessage(
            type === 'income'
                ? 'Earned § ' + amount.toFixed(2) + ' \u2014 nice work!'
                : 'Spent § ' + amount.toFixed(2) + ' on ' + desc,
            type === 'income' ? 'success' : 'info'
        );
    }

    async deleteTransaction(id, windowId) {
        var t = this.data.transactions.find(function(t) { return t.id === id; });
        if (!t) return;

        var confirmed = await ElxaUI.showConfirmDialog({
            title: 'Delete Transaction',
            message: 'Delete "' + t.description + '" (' + Math.abs(t.amount).toFixed(2) + ' snakes)?',
            confirmText: 'Delete',
            cancelText: 'Cancel',
            confirmClass: 'elxa-dialog-btn-danger'
        });
        if (!confirmed) return;

        this.data.transactions = this.data.transactions.filter(function(t) { return t.id !== id; });
        this.saveData();
        this.renderCurrentView(windowId);
        ElxaUI.showMessage('Transaction deleted', 'info');
    }

    showInvoiceForm(windowId) {
        var el = document.getElementById('eb-invoices-' + windowId);
        if (!el) return;

        var html = this.registerHeading('Create Invoice');
        html += '<div class="eb-form-card eb-invoice-form">';
        html += '<div class="eb-invoice-form-header">'
            + '<div class="eb-invoice-from">'
            + '<div class="eb-invoice-logo">' + this.officeIcon('invoice') + '</div>'
            + '<div><strong>ElxaCorp</strong><br><span class="eb-subtle">Snakesia\'s Finest Company</span></div></div>'
            + '<div class="eb-invoice-form-number">INVOICE</div></div>';

        html += '<div class="eb-form-row"><label class="eb-label">Bill To</label>'
            + '<select class="eb-input eb-select" id="eb-inv-to-' + windowId + '">';
        this.contacts.forEach(function(c) { html += '<option value="' + c + '">' + c + '</option>'; });
        html += '<option value="custom">Custom...</option></select></div>';

        html += '<div class="eb-form-row" id="eb-inv-custom-row-' + windowId + '" style="display:none;">'
            + '<label class="eb-label">Custom Name</label>'
            + '<input type="text" class="eb-input" id="eb-inv-custom-' + windowId + '" placeholder="Enter name"></div>';

        html += '<div class="eb-section-title">Line Items</div>';
        html += '<div class="eb-line-items" id="eb-inv-items-' + windowId + '">'
            + '<div class="eb-line-item-row">'
            + '<input type="text" class="eb-input eb-line-desc" placeholder="Description (e.g., Lawn mowing)">'
            + '<input type="number" class="eb-input eb-line-amount" placeholder="0.00" step="0.01" min="0">'
            + '<button class="eb-icon-btn" data-action="remove-line-item" title="Remove">' + ElxaIcons.renderAction('close') + '</button>'
            + '</div></div>';

        html += '<button class="eb-btn-sm eb-btn-gray" data-action="add-line-item">' + ElxaIcons.renderAction('plus') + ' Add Line Item</button>';
        html += '<div class="eb-form-actions">'
            + '<button class="eb-btn-sm eb-btn-gray" data-action="cancel-form">Cancel</button>'
            + '<button class="eb-btn-sm eb-btn-blue" data-action="save-invoice">' + ElxaIcons.renderAction('check') + ' Create Invoice</button></div>';
        html += '</div>';

        el.innerHTML = html;

        // Custom contact toggle
        var selectEl = el.querySelector('#eb-inv-to-' + windowId);
        var customRow = el.querySelector('#eb-inv-custom-row-' + windowId);
        if (selectEl && customRow) {
            selectEl.addEventListener('change', function() {
                customRow.style.display = selectEl.value === 'custom' ? 'block' : 'none';
            });
        }
    }

    addInvoiceLineItem(windowId) {
        var container = document.getElementById('eb-inv-items-' + windowId);
        if (!container) return;
        var row = document.createElement('div');
        row.className = 'eb-line-item-row';
        row.innerHTML = '<input type="text" class="eb-input eb-line-desc" placeholder="Description">'
            + '<input type="number" class="eb-input eb-line-amount" placeholder="0.00" step="0.01" min="0">'
            + '<button class="eb-icon-btn" data-action="remove-line-item" title="Remove">' + ElxaIcons.renderAction('close') + '</button>';
        container.appendChild(row);
    }

    saveInvoice(windowId) {
        var container = document.querySelector('.eb-app[data-window-id="' + windowId + '"]');
        if (!container) return;

        var toSelect = container.querySelector('#eb-inv-to-' + windowId);
        var to = toSelect ? toSelect.value : '';
        if (to === 'custom') {
            var customEl = container.querySelector('#eb-inv-custom-' + windowId);
            to = customEl ? customEl.value.trim() : '';
        }
        if (!to) {
            ElxaUI.showMessage('Please select who to bill!', 'warning');
            return;
        }

        var rows = container.querySelectorAll('.eb-line-item-row');
        var items = [];
        rows.forEach(function(row) {
            var descEl = row.querySelector('.eb-line-desc');
            var amtEl = row.querySelector('.eb-line-amount');
            var desc = descEl ? descEl.value.trim() : '';
            var amount = parseFloat(amtEl ? amtEl.value : 0);
            if (desc && amount > 0) items.push({ description: desc, amount: amount });
        });

        if (items.length === 0) {
            ElxaUI.showMessage('Add at least one line item!', 'warning');
            return;
        }

        var total = items.reduce(function(sum, item) { return sum + item.amount; }, 0);
        this.data.invoices.push({
            id: this.data.nextInvoiceId++,
            to: to, items: items, total: total,
            status: 'draft',
            createdDate: new Date().toISOString().split('T')[0],
            paidDate: null
        });

        this.saveData();
        const pane = document.getElementById('eb-invoices-' + windowId);
        pane.dataset.filter = 'all';
        pane.dataset.selected = String(this.data.nextInvoiceId - 1);
        this.renderInvoices(windowId);
        ElxaUI.showMessage('Invoice for § ' + total.toFixed(2) + ' created!', 'success');
    }

    sendInvoice(id, windowId) {
        var inv = this.data.invoices.find(function(i) { return i.id === id; });
        if (!inv || inv.status !== 'draft') return;
        inv.status = 'sent';
        this.saveData();
        this.renderCurrentView(windowId);
        ElxaUI.showMessage('Invoice sent to ' + inv.to + '!', 'success');
    }

    async markInvoicePaid(id, windowId) {
        var inv = this.data.invoices.find(function(i) { return i.id === id; });
        if (!inv || inv.status !== 'sent') return;

        var confirmed = await ElxaUI.showConfirmDialog({
            title: 'Confirm Payment',
            message: 'Mark invoice to ' + inv.to + ' as paid? This will add § ' + inv.total.toFixed(2) + ' to your income.',
            confirmText: 'Mark Paid',
            cancelText: 'Cancel'
        });
        if (!confirmed || inv.status !== 'sent' || !this.data.invoices.includes(inv)) return;

        inv.status = 'paid';
        inv.paidDate = new Date().toISOString().split('T')[0];

        this.data.transactions.push({
            id: this.data.nextTransactionId++,
            date: inv.paidDate,
            description: 'Invoice INV-' + String(inv.id).padStart(4, '0') + ' paid by ' + inv.to,
            amount: inv.total,
            type: 'income',
            category: 'Business Sales'
        });

        this.saveData();
        this.renderCurrentView(windowId);
        ElxaUI.showMessage(inv.to + ' paid § ' + inv.total.toFixed(2) + '!', 'success');
    }

    async deleteInvoice(id, windowId) {
        var inv = this.data.invoices.find(function(i) { return i.id === id; });
        if (!inv) return;
        var confirmed = await ElxaUI.showConfirmDialog({
            title: 'Delete Invoice',
            message: 'Delete invoice to ' + inv.to + '?',
            confirmText: 'Delete',
            cancelText: 'Cancel',
            confirmClass: 'elxa-dialog-btn-danger'
        });
        if (!confirmed) return;
        this.data.invoices = this.data.invoices.filter(function(i) { return i.id !== id; });
        this.saveData();
        this.renderCurrentView(windowId);
        ElxaUI.showMessage('Invoice deleted', 'info');
    }

    // =====================================================================
    //  STARTING BALANCE
    // =====================================================================
    async promptStartingBalance(windowId) {
        var result = await ElxaUI.showInputDialog(
            'Enter your starting balance (in snakes):',
            'Set Starting Balance',
            this.data.startingBalance.toString()
        );
        if (result === null) return;
        var amount = parseFloat(result);
        if (isNaN(amount)) {
            ElxaUI.showMessage('Please enter a valid number!', 'warning');
            return;
        }
        this.data.startingBalance = amount;
        this.saveData();
        this.renderCurrentView(windowId);
        ElxaUI.showMessage('Starting balance set to § ' + amount.toFixed(2), 'success');
    }

    // =====================================================================
    //  CALCULATIONS (Manual Bookkeeping)
    // =====================================================================
    calculateBalance() {
        var txnTotal = this.data.transactions.reduce(function(sum, t) { return sum + t.amount; }, 0);
        return this.data.startingBalance + txnTotal;
    }

    getMonthTotals() {
        var now = new Date();
        var month = now.getMonth();
        var year = now.getFullYear();
        var income = 0, expense = 0, incomeCount = 0, expenseCount = 0;
        this.data.transactions.forEach(function(t) {
            var d = new Date(t.date);
            if (d.getMonth() === month && d.getFullYear() === year) {
                if (t.type === 'income') { income += t.amount; incomeCount++; }
                else { expense += Math.abs(t.amount); expenseCount++; }
            }
        });
        return { income: income, expense: expense, incomeCount: incomeCount, expenseCount: expenseCount };
    }

    getAllTimeTotals() {
        var income = 0, expense = 0;
        this.data.transactions.forEach(function(t) {
            if (t.type === 'income') income += t.amount;
            else expense += Math.abs(t.amount);
        });
        return { income: income, expense: expense, net: income - expense };
    }

    getCategoryBreakdown() {
        var income = {};
        var expense = {};
        this.data.transactions.forEach(function(t) {
            var cat = t.category || 'Other';
            if (t.type === 'income') income[cat] = (income[cat] || 0) + t.amount;
            else expense[cat] = (expense[cat] || 0) + Math.abs(t.amount);
        });
        return { income: income, expense: expense };
    }

    // =====================================================================
    //  PERSISTENCE (Manual bookkeeping data — filesystem/IndexedDB)
    // =====================================================================
    saveData() {
        try {
            var json = JSON.stringify(this.data, null, 2);
            this.fileSystem.createFile(['root', 'System'], 'ElxaBooksPro.json', json);
        } catch (error) {
            console.error('ElxaBooks: Failed to save:', error);
        }
    }

    loadData() {
        try {
            var file = this.fileSystem.getFile(['root', 'System'], 'ElxaBooksPro.json');
            if (!file) {
                file = this.fileSystem.getFile(['root', 'Documents'], 'ElxaBooksPro.json');
                if (file) {
                    this.fileSystem.createFile(['root', 'System'], 'ElxaBooksPro.json', file.content);
                    this.fileSystem.deleteItem(['root', 'Documents'], 'ElxaBooksPro.json');
                }
            }
            if (file && file.content) {
                var loaded = JSON.parse(file.content);
                this.data.startingBalance = loaded.startingBalance || 0;
                this.data.transactions = loaded.transactions || [];
                this.data.invoices = loaded.invoices || [];
                this.data.nextTransactionId = loaded.nextTransactionId || 1;
                this.data.nextInvoiceId = loaded.nextInvoiceId || 1;
                if (this.data.transactions.length > 0) {
                    this.data.nextTransactionId = Math.max(this.data.nextTransactionId, Math.max.apply(null, this.data.transactions.map(function(t) { return t.id; })) + 1);
                }
                if (this.data.invoices.length > 0) {
                    this.data.nextInvoiceId = Math.max(this.data.nextInvoiceId, Math.max.apply(null, this.data.invoices.map(function(i) { return i.id; })) + 1);
                }
            }
        } catch (error) {
            console.error('ElxaBooks: Failed to load:', error);
        }
    }
}
