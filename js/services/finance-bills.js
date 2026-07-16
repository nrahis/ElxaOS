// =================================
// FINANCE SERVICE — Bill Hub
// Unified read + manual payment for every recurring obligation
// =================================
// Merges the four bill sources the monthly cycle touches into one array:
//   - recurring payments (rent, subscriptions)  → _processRecurringPayments
//   - loans (auto, mortgage)                    → _processAllLoanPayments
//   - credit card minimums                      → _processAllCreditCardMinimums
//   - property taxes (via inventory service)    → _processPropertyTaxes
//
// getBills() is a pure SYNC read — safe to call from interwebs site JS and
// from ElxaBooks render paths. No mutation, no _save().
//
// Plan: project-context/ElxaOS/plans/bill-hub-plan.md
// =================================

// =================================
// CONSTANTS
// =================================
var LATE_FEE_RENT = 15;          // USD
var LATE_FEE_LOAN = 20;
var LATE_FEE_SUBSCRIPTION = 5;
var LATE_FEE_TAX = 10;
var MAX_MISSES_PER_LOGIN = 1;    // anti-stacking guard (used by the cycle, step 7)
// CC late fees intentionally omitted — CC_LATE_FEE_FIRST/REPEAT already exist
// in finance-cycle.js and stay the source of truth for card minimums.

// Misses before the bad thing happens, per bill type.
var MISSES_TO_CONSEQUENCE = {
    rent: 3,        // eviction (inventory-service)
    loan: 3,        // repossession / default
    tax: 3,         // tax lien / forced sale
    credit: 3       // card freeze (CC_MISSES_TO_FREEZE)
};

// =================================
// INTERNAL HELPERS
// =================================

/**
 * Current cycle month as 'YYYY-MM'. Matches the format the cycle stamps
 * into dueSince / lastPaidMonth.
 */
FinanceService.prototype._currentBillMonth = function() {
    var d = new Date();
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : String(m));
};

/**
 * Late fee for a bill, by bill type + subtype. Only charged when overdue.
 * @param {string} billType — 'recurring' | 'loan' | 'credit' | 'tax'
 * @param {string} subType — recurring: 'rent'|'subscription'|'other'; loan: 'auto'|'mortgage'|...
 * @returns {number} fee in USD
 */
FinanceService.prototype._getLateFee = function(billType, subType) {
    if (billType === 'tax') return LATE_FEE_TAX;
    if (billType === 'loan') return LATE_FEE_LOAN;
    if (billType === 'recurring') {
        if (subType === 'rent') return LATE_FEE_RENT;
        return LATE_FEE_SUBSCRIPTION;
    }
    // Credit cards use their own escalating fee, applied by the cycle.
    return 0;
};

/**
 * Balance of an account, or 0 if it doesn't exist.
 */
FinanceService.prototype._accountBalance = function(accountName) {
    var acct = this._data.accounts[accountName || 'checking'];
    return acct ? acct.balance : 0;
};

// =================================
// GET BILLS — THE UNIFIED READ
// =================================

/**
 * Every recurring obligation, merged into one array. SYNC + read-only.
 * The Bills view renders straight from this.
 *
 * Bill shape:
 * {
 *   id,             — the underlying record id (payBill needs id + type)
 *   type,           — 'recurring' | 'loan' | 'credit' | 'tax'
 *   subType,        — 'rent'|'subscription'|'auto'|'mortgage'|'property-tax'|...
 *   label,          — display name
 *   amount,         — what's owed this month (USD)
 *   sourceAccount,  — account it draws from
 *   autopay,        — bool
 *   paymentStatus,  — 'paid' | 'due' | 'overdue'
 *   dueSince,       — 'YYYY-MM' or null
 *   missedPayments, — count
 *   lateFee,        — fee that WOULD apply if paid now (0 unless overdue)
 *   arrears,        — USD owed for PAST missed months (missedPayments × amount)
 *   monthsOwed,     — months behind + this month, if unpaid
 *   creditBalance,  — partial payment carried forward (USD), reduces what's owed
 *   minimumPayment, — smallest payment that clears one month + the late fee
 *   totalIfPaidNow, — everything: arrears + this month + fee − credit
 *   canPay,         — funds cover minimumPayment (NOT the full total — see below)
 *   canPayInFull,   — funds cover totalIfPaidNow
 *   missesToConsequence, — misses remaining before eviction/repo/lien
 *   consequence,    — human label for what happens, or null
 *   linkedAsset,    — property/vehicle id, or null
 *   linkedId        — cross-service reference (rent → property id)
 * }
 *
 * @returns {Array<object>}
 */
FinanceService.prototype.getBills = function() {
    if (!this._data) return [];

    var bills = [];
    bills = bills.concat(this._collectRecurringBills());
    bills = bills.concat(this._collectLoanBills());
    bills = bills.concat(this._collectCreditBills());
    bills = bills.concat(this._collectTaxBills());

    // Normalize the arrears fields. Only recurring bills support partial
    // payment; the rest are all-or-nothing, so their "full" IS their "min".
    // Defaulting here keeps the UI from reading undefined as "can't pay in
    // full" and offering a partial payment that doesn't exist.
    return bills.map(function(b) {
        if (b.arrears === undefined) b.arrears = 0;
        if (b.monthsOwed === undefined) {
            b.monthsOwed = b.paymentStatus === 'paid' ? 0 : 1;
        }
        if (b.creditBalance === undefined) b.creditBalance = 0;
        if (b.minimumPayment === undefined) b.minimumPayment = b.totalIfPaidNow;
        if (b.canPayInFull === undefined) b.canPayInFull = b.canPay;
        return b;
    });
};

/**
 * Recurring payments — rent and subscriptions.
 */
FinanceService.prototype._collectRecurringBills = function() {
    var self = this;
    var active = (this._data.recurringPayments || []).filter(function(p) {
        return p.status === 'active';
    });

    return active.map(function(p) {
        var status = p.paymentStatus || 'paid';
        // The fee is charged ONCE per overdue episode. Once it's been paid,
        // further catch-up installments must not be re-charged, or paying in
        // instalments costs more than paying at once and partial payment
        // becomes a trap.
        var fee = (status === 'overdue' && !p.lateFeePaid)
            ? self._getLateFee('recurring', p.type)
            : 0;
        var isRent = p.type === 'rent';
        var missed = p.missedPayments || 0;
        var credit = p.creditBalance || 0;

        // Arrears: every missed month is still owed. One late fee total,
        // not one per month — being late is the offence, not each month.
        var monthsOwed = missed + (status === 'paid' ? 0 : 1);
        var arrears = Math.round(missed * p.amount * 100) / 100;
        var gross = (monthsOwed * p.amount) + fee - credit;
        var total = Math.round(Math.max(0, gross) * 100) / 100;

        // One month's worth is the smallest payment that clears a miss.
        var oneMonth = Math.round(Math.max(0, p.amount + fee - credit) * 100) / 100;
        var bal = self._accountBalance(p.sourceAccount);

        return {
            id: p.id,
            type: 'recurring',
            subType: p.type || 'other',
            label: p.description,
            amount: p.amount,
            sourceAccount: p.sourceAccount || 'checking',
            autopay: p.autopay === true,
            paymentStatus: status,
            dueSince: p.dueSince || null,
            missedPayments: missed,
            lateFee: fee,
            arrears: arrears,
            monthsOwed: monthsOwed,
            creditBalance: credit,
            minimumPayment: oneMonth,
            totalIfPaidNow: total,
            // Can they clear at least ONE month? If this demanded the full
            // arrears, being 3 months behind would disable the button and
            // trap the player — the exact shape of the eviction bug.
            canPay: bal >= oneMonth,
            canPayInFull: bal >= total,
            missesToConsequence: isRent ? Math.max(0, MISSES_TO_CONSEQUENCE.rent - missed) : null,
            consequence: isRent ? 'eviction' : null,
            linkedAsset: null,
            linkedId: p.linkedId || null
        };
    });
};

/**
 * Loans — auto and mortgage. Skips paid-off loans.
 */
FinanceService.prototype._collectLoanBills = function() {
    var self = this;
    var active = (this._data.loans || []).filter(function(l) {
        return l.status === 'active' && l.remainingBalance > 0;
    });

    return active.map(function(l) {
        var status = l.paymentStatus || 'paid';
        // Fee is charged ONCE per overdue episode, never once per month —
        // being late is the offence, not each month. Same rule as rent.
        // (Credit cards escalate instead; that model does NOT port here.)
        var fee = (status === 'overdue' && !l.lateFeePaid)
            ? self._getLateFee('loan', l.type)
            : 0;
        // Final payment may be smaller than the standard monthly payment.
        var due = Math.min(l.monthlyPayment, l.remainingBalance);
        var missed = l.missedPayments || 0;
        var credit = l.creditBalance || 0;

        // Months behind, plus this one if it's not yet paid.
        var monthsOwed = missed + (status === 'paid' ? 0 : 1);

        // Unlike rent, a loan has a real balance — you can never owe more
        // than what's left on it. Being 3 months behind on a loan with 1
        // month remaining means you owe 1 month, not 3.
        var arrearsRaw = Math.round(missed * l.monthlyPayment * 100) / 100;
        var payoff = l.remainingBalance;
        var grossOwed = Math.min(
            Math.round((monthsOwed * l.monthlyPayment) * 100) / 100,
            payoff
        );
        var arrears = Math.min(arrearsRaw, Math.max(0, payoff - due));

        var total = Math.round(Math.max(0, grossOwed + fee - credit) * 100) / 100;
        // One month's worth is the smallest payment that clears a miss.
        var oneMonth = Math.round(Math.max(0, due + fee - credit) * 100) / 100;
        var bal = self._accountBalance(l.sourceAccount);

        var typeName = (typeof LOAN_TYPES !== 'undefined' && LOAN_TYPES[l.type])
            ? LOAN_TYPES[l.type].name
            : l.type;

        return {
            id: l.id,
            type: 'loan',
            subType: l.type,
            label: typeName + ' (' + l.id.slice(-6) + ')',
            amount: Math.round(due * 100) / 100,
            sourceAccount: l.sourceAccount || 'checking',
            autopay: l.autopay === true,
            paymentStatus: status,
            dueSince: l.dueSince || null,
            missedPayments: missed,
            lateFee: fee,
            arrears: arrears,
            monthsOwed: monthsOwed,
            creditBalance: credit,
            minimumPayment: oneMonth,
            totalIfPaidNow: total,
            // canPay = "can afford ONE MONTH", not the full arrears. If this
            // demanded everything, being 3 months behind would disable the
            // button and trap the player — the s66 eviction bug's shape.
            canPay: bal >= oneMonth,
            canPayInFull: bal >= total,
            missesToConsequence: Math.max(0, MISSES_TO_CONSEQUENCE.loan - missed),
            consequence: l.type === 'mortgage' ? 'foreclosure' : 'repossession',
            linkedAsset: l.linkedAsset || null,
            linkedId: l.linkedAsset || null
        };
    });
};

/**
 * Credit card minimums. Only cards carrying a balance.
 * Late fee is left at 0 here — the cycle applies CC_LATE_FEE_FIRST/REPEAT
 * to the card balance directly, so surfacing it again would double-count.
 */
FinanceService.prototype._collectCreditBills = function() {
    var self = this;
    var active = (this._data.creditCards || []).filter(function(c) {
        return c.status === 'active' && c.balance > 0;
    });

    return active.map(function(c) {
        var due = Math.min(c.minimumPayment, c.balance);
        var missed = c.missedPayments || 0;
        var status = c.paymentStatus || 'paid';
        var bal = self._accountBalance('checking');

        // monthsOwed is REPORTING ONLY for cards — how far behind you are.
        // Unlike rent/loans it is NOT multiplied into an arrears charge: the
        // missed months are already compounding inside c.balance via the
        // escalating late fee. Billing monthsOwed × minimum on top would
        // charge the same debt twice.
        //
        // So totalIfPaidNow === one minimum, and minimumPayment === the same.
        // One minimum clears one miss (see _payCreditBill); paying it three
        // times over three visits is how you dig out.
        var monthsOwed = missed + (status === 'paid' ? 0 : 1);

        return {
            id: c.id,
            type: 'credit',
            subType: 'credit-card',
            label: c.name + ' ****' + c.last4 + ' minimum',
            amount: Math.round(due * 100) / 100,
            sourceAccount: 'checking',
            autopay: c.autopay === true,
            paymentStatus: status,
            dueSince: c.dueSince || null,
            missedPayments: missed,
            lateFee: 0,
            arrears: 0,
            monthsOwed: monthsOwed,
            creditBalance: 0,
            minimumPayment: Math.round(due * 100) / 100,
            totalIfPaidNow: Math.round(due * 100) / 100,
            canPay: bal >= due,
            canPayInFull: bal >= due,
            missesToConsequence: Math.max(0, MISSES_TO_CONSEQUENCE.credit - missed),
            consequence: 'card freeze',
            linkedAsset: null,
            linkedId: null
        };
    });
};

/**
 * Property taxes — sourced from inventory-service, not finance _data.
 * Guarded: inventory may be absent or not ready, in which case taxes are
 * simply omitted rather than throwing.
 *
 * NOTE: tax autopay/paymentStatus live on the PROPERTY record (inventory),
 * not on a finance record. taxAutopay defaults to false per the plan.
 */
FinanceService.prototype._collectTaxBills = function() {
    var self = this;

    if (typeof elxaOS === 'undefined' || !elxaOS.inventoryService) return [];
    if (!elxaOS.inventoryService._ready) return [];

    var properties = elxaOS.inventoryService.getOwnedProperties() || [];
    var bills = [];

    properties.forEach(function(prop) {
        if (!prop.monthlyTax || prop.monthlyTax <= 0) return;

        var status = prop.taxPaymentStatus || 'paid';
        // One fee per overdue episode — same rule as rent and loans. Taxes are
        // a fixed monthly obligation with no balance absorbing the debt, so
        // the flat-fee model applies (unlike cards, which escalate).
        var fee = (status === 'overdue' && !prop.taxLateFeePaid)
            ? self._getLateFee('tax')
            : 0;
        var missed = prop.taxesMissed || 0;
        var credit = prop.taxCreditBalance || 0;

        var monthsOwed = missed + (status === 'paid' ? 0 : 1);
        var arrears = Math.round(missed * prop.monthlyTax * 100) / 100;

        var total = Math.round(
            Math.max(0, (monthsOwed * prop.monthlyTax) + fee - credit) * 100
        ) / 100;
        // One month's worth is the smallest payment that clears a miss.
        var oneMonth = Math.round(
            Math.max(0, prop.monthlyTax + fee - credit) * 100
        ) / 100;
        var bal = self._accountBalance('checking');

        bills.push({
            id: prop.id,
            type: 'tax',
            subType: 'property-tax',
            label: 'Property tax — ' + prop.name,
            amount: prop.monthlyTax,
            sourceAccount: 'checking',
            autopay: prop.taxAutopay === true,
            paymentStatus: status,
            dueSince: prop.taxDueSince || null,
            missedPayments: missed,
            lateFee: fee,
            arrears: arrears,
            monthsOwed: monthsOwed,
            creditBalance: credit,
            minimumPayment: oneMonth,
            totalIfPaidNow: total,
            // canPay = "can afford ONE MONTH". Demanding the full arrears
            // would disable the button 3 misses deep and trap the player into
            // a forced sale they can't stop — the s66 bug's shape.
            canPay: bal >= oneMonth,
            canPayInFull: bal >= total,
            missesToConsequence: Math.max(0, MISSES_TO_CONSEQUENCE.tax - missed),
            consequence: 'tax lien / forced sale',
            linkedAsset: prop.id,
            linkedId: prop.id
        });
    });

    return bills;
};

// =================================
// BILLS SUMMARY — drives the shortfall banner + nav badge
// =================================

/**
 * Rollup of the current bill situation. SYNC.
 * @returns {{ totalDue, totalOverdue, totalOwed, checkingBalance,
 *             shortfall, dueCount, overdueCount, paidCount }}
 */
FinanceService.prototype.getBillsSummary = function() {
    if (!this._data) {
        return {
            totalDue: 0, totalOverdue: 0, totalOwed: 0, checkingBalance: 0,
            shortfall: 0, dueCount: 0, overdueCount: 0, paidCount: 0
        };
    }

    var bills = this.getBills();
    var totalDue = 0;
    var totalOverdue = 0;
    var dueCount = 0;
    var overdueCount = 0;
    var paidCount = 0;

    bills.forEach(function(b) {
        if (b.paymentStatus === 'overdue') {
            totalOverdue += b.totalIfPaidNow;
            overdueCount++;
        } else if (b.paymentStatus === 'due') {
            totalDue += b.totalIfPaidNow;
            dueCount++;
        } else {
            paidCount++;
        }
    });

    var totalOwed = totalDue + totalOverdue;
    var checking = this._accountBalance('checking');

    return {
        totalDue: Math.round(totalDue * 100) / 100,
        totalOverdue: Math.round(totalOverdue * 100) / 100,
        totalOwed: Math.round(totalOwed * 100) / 100,
        checkingBalance: checking,
        shortfall: Math.max(0, Math.round((totalOwed - checking) * 100) / 100),
        dueCount: dueCount,
        overdueCount: overdueCount,
        paidCount: paidCount
    };
};

/**
 * Single bill by id + type. Convenience for payBill() and the UI.
 * @returns {object|null}
 */
FinanceService.prototype.getBill = function(billId, billType) {
    var bills = this.getBills();
    for (var i = 0; i < bills.length; i++) {
        if (bills[i].id === billId && bills[i].type === billType) return bills[i];
    }
    return null;
};

// =================================
// PAY BILL — manual payment + forgiveness
// =================================

/**
 * Pay a single bill. ASYNC — routes to the right underlying payer.
 *
 * Forgiveness rule: for RECURRING bills, each whole month's worth paid clears
 * one missed month (oldest first) — pay 1 month while 3 behind and you drop to
 * 2. Anything short of a full month is kept as per-bill credit toward the next.
 * Other bill types still reset missedPayments to 0 outright. The late fee is
 * charged once, not per month, and the credit score hit already taken is NOT
 * reversed — the consequence stays, the cliff is removed.
 *
 * @param {string} billId
 * @param {string} billType — 'recurring' | 'loan' | 'credit' | 'tax'
 * @param {string} [sourceAccount] — override the bill's default account
 * @param {number} [amount] — partial payment (recurring only). Omit to pay all owed.
 * @returns {Promise<{ success, message, amountPaid, lateFee, missCleared,
 *                     missesCleared, missesRemaining, monthsCleared,
 *                     creditBalance, fullyCaughtUp }>}
 */
FinanceService.prototype.payBill = async function(billId, billType, sourceAccount, amount) {
    await this._ensureReady();

    var bill = this.getBill(billId, billType);
    if (!bill) return { success: false, message: 'Bill not found.' };
    if (bill.paymentStatus === 'paid') {
        return { success: false, message: bill.label + ' is already paid this month.' };
    }

    var account = sourceAccount || bill.sourceAccount || 'checking';

    if (!this._data.accounts[account]) {
        return { success: false, message: 'Invalid account: ' + account };
    }

    // Recurring, loans, and taxes support partial payment, so they police
    // their own funds check against whatever's actually being paid. Checking
    // the full total here would reject a valid one-month catch-up while
    // behind — trapping the player exactly like the s66 eviction bug.
    //
    // CARDS are the exception: one minimum is indivisible and is already the
    // whole ask (the missed months compound inside the card balance, not in a
    // months-owed multiplier), so there's nothing to part-pay.
    if (billType === 'credit') {
        var total = bill.amount + bill.lateFee;
        if (this._data.accounts[account].balance < total) {
            return {
                success: false,
                message: 'Not enough in ' + account + '. You need \u0024' + total.toFixed(2)
                    + ' but have \u0024' + this._data.accounts[account].balance.toFixed(2) + '.'
            };
        }
    }

    switch (billType) {
        case 'recurring': return await this._payRecurringBill(bill, account, amount);
        case 'loan':      return await this._payLoanBill(bill, account, amount);
        case 'credit':    return await this._payCreditBill(bill, account);
        case 'tax':       return await this._payTaxBill(bill, account, amount);
        default:          return { success: false, message: 'Unknown bill type: ' + billType };
    }
};

/**
 * Stamp a bill record as paid for this month and clear its miss counter.
 * Shared by all four payers. Mutates the record; caller saves.
 */
FinanceService.prototype._markBillPaid = function(record, hadMisses) {
    record.paymentStatus = 'paid';
    record.lastPaidMonth = this._currentBillMonth();
    record.dueSince = null;
    if (hadMisses) record.missedPayments = 0;
};

/**
 * Charge a late fee as its own transaction, so it's visible in history
 * rather than silently folded into the payment amount.
 */
FinanceService.prototype._chargeLateFee = function(account, fee, label) {
    if (!fee || fee <= 0) return;
    this._data.accounts[account].balance =
        Math.round((this._data.accounts[account].balance - fee) * 100) / 100;
    this._addTransaction({
        type: 'late-fee',
        account: account,
        amount: -fee,
        description: 'Late fee: ' + label + ' — $' + fee.toFixed(2)
    });
};

/**
 * Recurring payments — rent and subscriptions.
 * Rent misses live in TWO places (finance missedPayments + inventory
 * missedRentPayments), so this emits finance.billPaid with linkedId for the
 * inventory listener to reset its own counter. Without that, a phantom
 * eviction fires even after the player catches up.
 */
FinanceService.prototype._payRecurringBill = async function(bill, account, requestedAmount) {
    var payment = (this._data.recurringPayments || []).find(function(p) {
        return p.id === bill.id;
    });
    if (!payment) return { success: false, message: 'Recurring payment not found.' };

    var hadMisses = (payment.missedPayments || 0) > 0;

    // How much are we actually taking? Default: everything owed.
    var pay = (typeof requestedAmount === 'number' && requestedAmount > 0)
        ? Math.round(requestedAmount * 100) / 100
        : bill.totalIfPaidNow;
    pay = Math.min(pay, bill.totalIfPaidNow);

    // Split: the fee is charged as its own transaction (visible in history),
    // the rest goes toward months owed.
    var feeDue = bill.lateFee > 0 ? Math.min(bill.lateFee, pay) : 0;
    var toward = Math.round((pay - feeDue) * 100) / 100;

    var bal = this._data.accounts[account].balance;
    if (bal < pay) {
        return {
            success: false,
            message: 'Not enough in ' + account + '. You need $' + pay.toFixed(2)
                + ' but have $' + bal.toFixed(2) + '.'
        };
    }

    if (toward > 0) {
        this._data.accounts[account].balance = Math.round((bal - toward) * 100) / 100;
        this._addTransaction({
            type: 'recurring-payment',
            account: account,
            amount: -toward,
            description: payment.description + ' (paid manually) — ' + this._currentBillMonth()
        });
    }

    // Fee charged once, off the top — paying in installments must never cost
    // more than paying all at once, or partial payment becomes a trap.
    if (feeDue > 0) {
        this._chargeLateFee(account, feeDue, payment.description);
        payment.lateFeePaid = true;
    }

    var pot = Math.round((toward + (payment.creditBalance || 0)) * 100) / 100;

    // Each whole month covered clears one month — oldest first.
    var monthsCleared = 0;
    while (pot >= payment.amount - 0.001 && monthsCleared < bill.monthsOwed) {
        pot = Math.round((pot - payment.amount) * 100) / 100;
        monthsCleared++;
    }

    // Anything left over rides forward. Per-bill, so overpaying rent can
    // never silently pay off an unrelated subscription.
    payment.creditBalance = Math.round(Math.max(0, pot) * 100) / 100;

    var missesCleared = Math.min(monthsCleared, payment.missedPayments || 0);
    payment.missedPayments = Math.max(0, (payment.missedPayments || 0) - monthsCleared);

    var fullyCaughtUp = payment.missedPayments === 0 && monthsCleared >= bill.monthsOwed;
    if (fullyCaughtUp) {
        this._markBillPaid(payment, hadMisses);
        // Overdue episode is over — the next one earns its own fee.
        payment.lateFeePaid = false;
    } else if (payment.missedPayments > 0) {
        // Still behind — stays overdue, and dueSince must stay backdated or
        // the grace window misreads it as "not yet due" (see s67).
        payment.paymentStatus = 'overdue';
        if (!payment.dueSince) payment.dueSince = this._previousBillMonth();
    }

    await this._save();

    this.eventBus.emit('finance.billPaid', {
        billId: payment.id,
        billType: 'recurring',
        subType: payment.type,
        linkedId: payment.linkedId || null,
        description: payment.description,
        amount: pay,
        lateFee: bill.lateFee,
        missCleared: missesCleared > 0,
        missesCleared: missesCleared,
        missesRemaining: payment.missedPayments,
        fullyCaughtUp: fullyCaughtUp,
        creditBalance: payment.creditBalance,
        account: account
    });
    this.eventBus.emit('finance.accountUpdated', {
        account: account,
        newBalance: this._data.accounts[account].balance
    });

    var msg;
    if (fullyCaughtUp) {
        msg = 'Paid ' + payment.description + '.';
        if (hadMisses) msg += ' You\'re all caught up!';
    } else if (monthsCleared > 0) {
        msg = 'Paid ' + monthsCleared + ' month' + (monthsCleared === 1 ? '' : 's')
            + ' of ' + payment.description + '. '
            + payment.missedPayments + ' still behind.';
    } else {
        msg = 'Put $' + pay.toFixed(2) + ' toward ' + payment.description
            + '. Not a full month yet — it\'s saved as credit.';
    }

    return {
        success: true,
        message: msg,
        amountPaid: pay,
        lateFee: bill.lateFee,
        missCleared: missesCleared > 0,
        missesCleared: missesCleared,
        missesRemaining: payment.missedPayments,
        monthsCleared: monthsCleared,
        creditBalance: payment.creditBalance,
        fullyCaughtUp: fullyCaughtUp
    };
};

/**
 * Loans — delegates the money movement to payLoan(), which owns the arrears
 * math (via _applyLoanPayment) and the credit-score handling. This layer adds
 * the late fee and emits the bill-level event.
 *
 * Partial payment is supported: pay one month while 3 behind and the counter
 * ticks 3 -> 2. payLoan() handles that; do not re-do it here.
 */
FinanceService.prototype._payLoanBill = async function(bill, account, requestedAmount) {
    var loan = (this._data.loans || []).find(function(l) { return l.id === bill.id; });
    if (!loan) return { success: false, message: 'Loan not found.' };

    var hadMisses = (loan.missedPayments || 0) > 0;

    // How much are we taking? Default: everything owed.
    var pay = (typeof requestedAmount === 'number' && requestedAmount > 0)
        ? Math.round(requestedAmount * 100) / 100
        : bill.totalIfPaidNow;
    pay = Math.min(pay, bill.totalIfPaidNow);

    // The fee is its own transaction (visible in history), charged off the
    // top — so paying in installments never costs more than paying at once.
    var feeDue = bill.lateFee > 0 ? Math.min(bill.lateFee, pay) : 0;
    var toward = Math.round((pay - feeDue) * 100) / 100;

    var bal = this._accountBalance(account);
    if (bal < pay) {
        return {
            success: false,
            message: 'Not enough in ' + account + '. You need \u0024' + pay.toFixed(2)
                + ' but have \u0024' + bal.toFixed(2) + '.'
        };
    }

    if (toward > 0) {
        var result = await this.payLoan(loan.id, toward, account);
        if (!result || !result.success) {
            return {
                success: false,
                message: result ? result.message : 'Loan payment failed.'
            };
        }
    }

    if (feeDue > 0) {
        this._chargeLateFee(account, feeDue, bill.label);
        loan.lateFeePaid = true;
        // payLoan() clears lateFeePaid when the loan is fully caught up. If
        // this payment did that, the flag we just set is correct to drop —
        // it re-reads as false only once the episode is genuinely over.
        if ((loan.missedPayments || 0) === 0) loan.lateFeePaid = false;
        await this._save();
    }

    var missesRemaining = loan.missedPayments || 0;

    this.eventBus.emit('finance.billPaid', {
        billId: loan.id,
        billType: 'loan',
        subType: loan.type,
        linkedId: loan.linkedAsset || null,
        description: bill.label,
        amount: pay,
        lateFee: feeDue,
        missCleared: hadMisses && missesRemaining < (bill.missedPayments || 0),
        // Load-bearing: the inventory repo listener mirrors this rather than
        // zeroing, or a partial catch-up desyncs the two counters (s66).
        missesRemaining: missesRemaining,
        account: account
    });

    var caughtUp = missesRemaining === 0;
    var msg;
    if (loan.status === 'paid') {
        msg = bill.label + ' is fully paid off!';
    } else if (!caughtUp) {
        msg = 'Paid \u0024' + pay.toFixed(2) + ' toward ' + bill.label + ' — still '
            + missesRemaining + ' month' + (missesRemaining === 1 ? '' : 's') + ' behind.';
    } else {
        msg = 'Paid ' + bill.label + '.';
    }

    return {
        success: true,
        message: msg,
        amountPaid: pay,
        lateFee: feeDue,
        missCleared: hadMisses && caughtUp,
        missesRemaining: missesRemaining,
        creditBalance: loan.creditBalance || 0,
        paidOff: loan.status === 'paid'
    };
};

/**
 * Credit card minimums — delegates to payCredit().
 *
 * NO ARREARS HERE, AND THAT'S DELIBERATE. Rent and loans needed arrears
 * because missedPayments was the ONLY record that past months went unpaid —
 * the money owed lived nowhere else. A card's unpaid months are ALREADY in
 * card.balance: the escalating fee (CC_LATE_FEE_FIRST/REPEAT) is added to the
 * balance on each miss, and interest compounds on it. Adding an arrears charge
 * on top would bill the same debt twice.
 *
 * Same reason no late fee is charged here (bill.lateFee is always 0 for cards
 * — see _collectCreditBills): the cycle already put it in the balance.
 *
 * The escalating fee is CORRECT for cards. Do not "unify" it with the flat
 * one-fee-per-episode rule used by rent and loans — that rule exists to stop
 * an inescapable spiral on a fixed monthly obligation. A card balance is not
 * a fixed obligation, and escalation is how cards are supposed to bite.
 */
FinanceService.prototype._payCreditBill = async function(bill, account) {
    var card = (this._data.creditCards || []).find(function(c) { return c.id === bill.id; });
    if (!card) return { success: false, message: 'Credit card not found.' };

    var missesBefore = card.missedPayments || 0;
    var hadMisses = missesBefore > 0;

    var result = await this.payCredit(card.id, bill.amount, account);
    if (!result || !result.success) {
        return {
            success: false,
            message: result ? result.message : 'Credit card payment failed.'
        };
    }

    // ONE minimum paid clears ONE miss, oldest first — it does NOT wipe the
    // counter. _markBillPaid() would zero it outright, so paying a single
    // minimum while 3 misses deep cleared all 3 and reset the freeze counter
    // for one month's money. Same bug rent and loans had; cards were its last
    // hiding place. The balance is untouched by this — only the miss counter.
    card.missedPayments = Math.max(0, missesBefore - 1);
    var missesRemaining = card.missedPayments;
    var caughtUp = missesRemaining === 0;

    card.paymentStatus = caughtUp ? 'paid' : 'overdue';
    card.lastPaidMonth = this._currentBillMonth();
    if (caughtUp) {
        card.dueSince = null;
    } else if (!card.dueSince) {
        // Still behind — dueSince stays backdated or the grace window
        // misreads it as "not yet due" (s67).
        card.dueSince = this._previousBillMonth();
    }

    // Unfreeze only once genuinely caught up. Unfreezing on a partial
    // catch-up would hand back the card for one month's money.
    if (card.status === 'frozen' && caughtUp) {
        card.status = 'active';
        console.log('\u{1F4B3} ' + card.name + ' unfrozen after catching up on the minimum.');
    }

    await this._save();

    this.eventBus.emit('finance.billPaid', {
        billId: card.id,
        billType: 'credit',
        subType: 'credit-card',
        linkedId: null,
        description: bill.label,
        amount: bill.amount,
        lateFee: 0,
        missCleared: hadMisses,
        missesRemaining: missesRemaining,
        account: account
    });

    var msg;
    if (!caughtUp) {
        msg = 'Paid the minimum on ' + card.name + ' \u2014 still '
            + missesRemaining + ' month' + (missesRemaining === 1 ? '' : 's') + ' behind.';
    } else {
        msg = 'Paid the minimum on ' + card.name + '.';
    }

    return {
        success: true,
        message: msg,
        amountPaid: bill.amount,
        lateFee: 0,
        missCleared: hadMisses && caughtUp,
        missesRemaining: missesRemaining
    };
};

/**
 * Property taxes — the money lives in finance, the record lives in inventory.
 * Mirrors the cycle's step 6.25 pattern: move the balance here, then call
 * inventoryService.recordTaxPayment() (which records totalTaxPaid and saves).
 *
 * Arrears work like RENT, not like cards: a tax bill is a fixed monthly
 * obligation with no balance absorbing the missed months, so missedPayments is
 * the only record of the debt and must be multiplied out. Each whole month's
 * worth paid clears one miss, oldest first; the remainder rides forward as
 * per-property credit.
 */
FinanceService.prototype._payTaxBill = async function(bill, account, requestedAmount) {
    if (typeof elxaOS === 'undefined' || !elxaOS.inventoryService) {
        return { success: false, message: 'Property records are unavailable.' };
    }

    var inv = elxaOS.inventoryService;
    var prop = inv.getItem('properties', bill.id);
    if (!prop) return { success: false, message: 'Property not found.' };

    var missesBefore = prop.taxesMissed || 0;
    var hadMisses = missesBefore > 0;

    // How much are we taking? Default: everything owed.
    var pay = (typeof requestedAmount === 'number' && requestedAmount > 0)
        ? Math.round(requestedAmount * 100) / 100
        : bill.totalIfPaidNow;
    pay = Math.min(pay, bill.totalIfPaidNow);

    // Fee off the top, as its own transaction — paying in installments must
    // never cost more than paying at once.
    var feeDue = bill.lateFee > 0 ? Math.min(bill.lateFee, pay) : 0;
    var toward = Math.round((pay - feeDue) * 100) / 100;

    var bal = this._accountBalance(account);
    if (bal < pay) {
        return {
            success: false,
            message: 'Not enough in ' + account + '. You need \u0024' + pay.toFixed(2)
                + ' but have \u0024' + bal.toFixed(2) + '.'
        };
    }

    if (toward > 0) {
        this._data.accounts[account].balance = Math.round((bal - toward) * 100) / 100;
        this._addTransaction({
            type: 'property-tax',
            account: account,
            amount: -toward,
            description: 'Property tax (paid manually): ' + prop.name + ' — ' + this._currentBillMonth()
        });
    }

    if (feeDue > 0) {
        this._chargeLateFee(account, feeDue, 'Property tax — ' + prop.name);
        prop.taxLateFeePaid = true;
    }

    // Each whole month covered clears one miss — oldest first.
    var pot = Math.round((toward + (prop.taxCreditBalance || 0)) * 100) / 100;
    var monthsCleared = 0;
    while (pot >= prop.monthlyTax - 0.001 && monthsCleared < bill.monthsOwed
           && prop.monthlyTax > 0) {
        pot = Math.round((pot - prop.monthlyTax) * 100) / 100;
        monthsCleared++;
    }

    // Leftover rides forward on THIS property.
    prop.taxCreditBalance = Math.round(Math.max(0, pot) * 100) / 100;

    var missesRemaining = Math.max(0, missesBefore - monthsCleared);
    var fullyCaughtUp = missesRemaining === 0 && monthsCleared >= bill.monthsOwed;

    if (fullyCaughtUp) {
        prop.taxPaymentStatus = 'paid';
        prop.taxLastPaidMonth = this._currentBillMonth();
        prop.taxDueSince = null;
        // Episode over — the next one earns its own fee.
        prop.taxLateFeePaid = false;
    } else {
        // Still behind — taxDueSince must stay backdated or the grace window
        // misreads it as "not yet due" (s67).
        prop.taxPaymentStatus = 'overdue';
        if (!prop.taxDueSince) prop.taxDueSince = this._previousBillMonth();
    }

    // Records totalTaxPaid and saves inventory. Pass missesRemaining so a
    // PARTIAL catch-up doesn't zero the forced-sale counter.
    await inv.recordTaxPayment(prop.id, toward, missesRemaining);

    await this._save();

    this.eventBus.emit('finance.billPaid', {
        billId: prop.id,
        billType: 'tax',
        subType: 'property-tax',
        linkedId: prop.id,
        description: bill.label,
        amount: pay,
        lateFee: feeDue,
        missCleared: hadMisses && monthsCleared > 0,
        missesRemaining: missesRemaining,
        account: account
    });
    this.eventBus.emit('finance.accountUpdated', {
        account: account,
        newBalance: this._data.accounts[account].balance
    });

    var msg;
    if (!fullyCaughtUp && missesRemaining > 0) {
        msg = 'Paid \u0024' + pay.toFixed(2) + ' toward property tax for ' + prop.name
            + ' \u2014 still ' + missesRemaining + ' month'
            + (missesRemaining === 1 ? '' : 's') + ' behind.';
    } else if (monthsCleared === 0 && toward > 0) {
        msg = 'Saved \u0024' + toward.toFixed(2) + ' as credit toward next month\'s tax on '
            + prop.name + '.';
    } else {
        msg = 'Paid property tax for ' + prop.name + '.';
    }

    return {
        success: true,
        message: msg,
        amountPaid: pay,
        lateFee: feeDue,
        missCleared: hadMisses && fullyCaughtUp,
        missesRemaining: missesRemaining,
        monthsCleared: monthsCleared,
        creditBalance: prop.taxCreditBalance,
        fullyCaughtUp: fullyCaughtUp
    };
};


// =================================
// SET AUTOPAY — per-bill opt-in
// =================================

/**
 * Turn autopay on or off for a single bill. ASYNC (writes + saves).
 *
 * Autopay is opt-in per the plan: every bill defaults OFF, and the cycle
 * only auto-pays bills that have explicitly opted in. Turning it ON does
 * NOT pay the bill right now — it takes effect on the next cycle. If a bill
 * is already due or overdue, the player still has to pay it manually (or
 * wait for the cycle to sweep it up).
 *
 * Tax autopay lives on the PROPERTY record in inventory, not on a finance
 * record, so that branch delegates to inventory-service.
 *
 * @param {string} billId
 * @param {string} billType — 'recurring' | 'loan' | 'credit' | 'tax'
 * @param {boolean} enabled
 * @returns {Promise<{ success, message, autopay }>}
 */
FinanceService.prototype.setAutopay = async function(billId, billType, enabled) {
    await this._ensureReady();

    var on = enabled === true;

    if (billType === 'tax') return await this._setTaxAutopay(billId, on);

    var record = this._findBillRecord(billId, billType);
    if (!record) return { success: false, message: 'Bill not found.' };

    record.autopay = on;
    await this._save();

    this.eventBus.emit('finance.autopayChanged', {
        billId: billId,
        billType: billType,
        autopay: on
    });

    return {
        success: true,
        message: on ? 'Autopay is on for this bill.' : 'Autopay is off — you\'ll pay this one yourself.',
        autopay: on
    };
};

/**
 * Find the underlying finance record for a bill. Returns the live object
 * (not a copy) so callers can mutate + save. Tax bills are NOT handled here
 * — they live on the property record in inventory.
 *
 * @returns {object|null}
 */
FinanceService.prototype._findBillRecord = function(billId, billType) {
    if (!this._data) return null;

    var list;
    if (billType === 'recurring')   list = this._data.recurringPayments;
    else if (billType === 'loan')   list = this._data.loans;
    else if (billType === 'credit') list = this._data.creditCards;
    else return null;

    return (list || []).find(function(r) { return r.id === billId; }) || null;
};

/**
 * Tax autopay lives on the property record in inventory-service.
 * Mirrors the guard style of _collectTaxBills — inventory may be absent.
 */
FinanceService.prototype._setTaxAutopay = async function(propertyId, enabled) {
    if (typeof elxaOS === 'undefined' || !elxaOS.inventoryService || !elxaOS.inventoryService._ready) {
        return { success: false, message: 'Property records are unavailable right now.' };
    }

    var updated = await elxaOS.inventoryService.updateItem('properties', propertyId, {
        taxAutopay: enabled
    });
    if (!updated) return { success: false, message: 'Property not found.' };

    this.eventBus.emit('finance.autopayChanged', {
        billId: propertyId,
        billType: 'tax',
        autopay: enabled
    });

    return {
        success: true,
        message: enabled ? 'Autopay is on for this bill.' : 'Autopay is off — you\'ll pay this one yourself.',
        autopay: enabled
    };
};
