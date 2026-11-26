// Desktop ledger for the built-in ElxaBooks Pro app.
class ElxaBooksWidget {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.id = 'elxabooks';
        this.name = 'ElxaBooks Pro';
        this.icon = 'mdi-cash-register';
        this.description = 'Check your balances and see which bills are coming up.';
        this.sizes = ['small', 'medium', 'large'];
        this.defaultSize = 'medium';
        this.money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        this.compactMoney = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
        this.month = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
    }

    subscribe(instance, refresh) {
        let frame = 0;
        const schedule = () => {
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                const wrapper = document.getElementById(instance.instanceId);
                const focusView = wrapper?.contains(document.activeElement) && document.activeElement.dataset.view;
                refresh();
                if (focusView) wrapper.querySelector('[data-view="' + focusView + '"]')?.focus();
            });
        };
        const inventoryChanged = () => { if (instance.size !== 'small') schedule(); };
        const stateChanged = ({ key }) => {
            if (key === 'finance') schedule();
            if (key === 'inventory') inventoryChanged();
        };
        this.eventBus.on('registry.stateUpdated', stateChanged);
        this.eventBus.on('finance.loaded', schedule);
        this.eventBus.on('inventory.loaded', inventoryChanged);
        return () => {
            cancelAnimationFrame(frame);
            this.eventBus.off('registry.stateUpdated', stateChanged);
            this.eventBus.off('finance.loaded', schedule);
            this.eventBus.off('inventory.loaded', inventoryChanged);
        };
    }

    _element(tag, className, text) {
        const node = document.createElement(tag);
        node.className = 'books-widget-' + className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    _amount(usd) {
        const snakes = usd * elxaOS.financeService.exchangeRate;
        const full = '§ ' + this.money.format(snakes);
        const short = Math.abs(snakes) >= 100000 ? '§ ' + this.compactMoney.format(snakes) : full;
        const amount = this._element('strong', 'amount', short);
        amount.title = full;
        if (short !== full) amount.setAttribute('aria-label', full);
        return amount;
    }

    _account(label, balance) {
        const item = this._element('span', 'account');
        item.append(this._element('span', 'label', label), this._amount(balance));
        return item;
    }

    _button(view, className, title) {
        const button = this._element('button', className);
        button.type = 'button';
        button.dataset.view = view;
        button.title = title;
        button.addEventListener('click', () => {
            this.eventBus.emit('program.launch', { program: 'elxabooks', args: view });
        });
        return button;
    }

    render(config, size) {
        const finance = elxaOS.financeService;
        if (!finance.isReady()) return this._element('div', 'empty', 'Loading accounts…');
        const root = this._element('div', 'ledger');
        const balances = finance.getAccountBalancesSync();
        const accounts = this._button('accounts', 'balances', 'Open accounts in ElxaBooks Pro');
        if (size === 'large') {
            const total = balances.checking + balances.savings + balances.trust;
            accounts.append(this._account('Total balance', total));
        }
        const breakdown = this._element('span', 'breakdown');
        breakdown.append(this._account(size === 'small' ? 'Checking balance' : 'Checking', balances.checking));
        if (size !== 'small') breakdown.append(this._account('Savings', balances.savings));
        if (size === 'large') breakdown.append(this._account('Trust', balances.trust));
        accounts.append(breakdown);
        root.append(accounts);
        if (size !== 'small') root.append(this._billSection(finance, size));
        return root;
    }

    _billSection(finance, size) {
        const section = this._button('bills', 'bills', 'Open bills in ElxaBooks Pro');
        const heading = this._element('span', 'heading', size === 'large' ? 'Upcoming bills' : 'Next bill');
        const arrow = this._element('span', 'arrow', '↗');
        arrow.setAttribute('aria-hidden', 'true');
        heading.append(arrow);
        section.append(heading);

        const bills = finance.getBills();
        const rank = { overdue: 0, due: 1, paid: 2 };
        bills.sort((a, b) => rank[a.paymentStatus] - rank[b.paymentStatus]
            || (a.dueSince || '').localeCompare(b.dueSince || '')
            || a.label.localeCompare(b.label));
        if (!bills.length) section.append(this._element('span', 'empty', 'No upcoming bills'));

        // The cycle engine tracks months. Paid recurring obligations next appear in the following cycle.
        const cycle = finance._data.lastProcessedDate || finance._currentBillMonth();
        const [year, month] = cycle.split('-').map(Number);
        const nextMonth = this.month.format(new Date(year, month, 1));
        for (const bill of bills.slice(0, size === 'large' ? 3 : 1)) {
            const upcoming = bill.paymentStatus === 'paid';
            let timing = 'Next cycle · ' + nextMonth;
            if (!upcoming) {
                timing = bill.paymentStatus === 'overdue' ? 'Overdue' : 'Due';
                if (bill.dueSince) {
                    const [y, m] = bill.dueSince.split('-').map(Number);
                    timing += ' · ' + this.month.format(new Date(y, m - 1, 1));
                }
            }
            const row = this._element('span', 'row');
            const detail = this._element('span', 'detail');
            const name = this._element('span', 'name', bill.label);
            name.title = bill.label;
            const due = this._element('span', 'timing', timing);
            due.dataset.status = bill.paymentStatus;
            detail.append(name, due);
            row.append(detail, this._amount(upcoming ? bill.amount : bill.totalIfPaidNow));
            section.append(row);
        }
        return section;
    }
}
