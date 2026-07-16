// =================================
// FINANCE SERVICE — Monthly Cycle Engine
// Time-based financial processing: interest, payments, fees, score recalc
// =================================
// On boot/login, checks if months have passed since lastProcessedDate.
// For each elapsed month, processes all financial obligations in order:
//   1. Savings interest
//   2. Credit card interest accrual
//   3. Credit card annual fees
//   4. Loan monthly payments
//   5. Credit card minimum payments
//   6. Recurring payments (generic)
//   6.25. Property tax processing (via inventory service)
//   6.5. Vehicle insurance processing (via inventory service)
//   6.5b. Secured card graduation check
//   6.75. Vehicle depreciation processing (via inventory service)
//   7. Credit score recalculation
//
// Emits events for notifications, LLM context, and UI updates.
// Includes debug tools for time manipulation and manual cycle triggers.
// =================================

// =================================
// CONSTANTS
// =================================
var SAVINGS_APR = 2.0;           // 2% annual interest on savings
var CC_LATE_FEE_FIRST = 25;      // First missed CC payment late fee
var CC_LATE_FEE_REPEAT = 50;     // Subsequent missed CC payment late fee
var CC_MISSES_TO_FREEZE = 3;     // Consecutive misses before card is frozen
var CYCLE_LOG_MAX = 24;          // Keep last 24 months of cycle logs

// =================================
// INIT HOOK
// =================================
// Monkey-patch _loadFinanceData to run cycle check after data loads.
var _originalLoadFinanceData = FinanceService.prototype._loadFinanceData;
FinanceService.prototype._loadFinanceData = async function() {
    await _originalLoadFinanceData.call(this);
    if (this._ready) {
        this._checkAndProcessCycles();
    }
};

// =================================
// CYCLE DETECTION
// =================================

/**
 * Check if months have elapsed since lastProcessedDate and process each one.
 * Called automatically after finance data loads.
 */
FinanceService.prototype._checkAndProcessCycles = function() {
    if (!this._data) return;

    var lastDate = this._data.lastProcessedDate;
    if (!lastDate) {
        this._data.lastProcessedDate = new Date().toISOString().split('T')[0];
        this._save();
        return;
    }

    var monthsElapsed = this._getMonthsElapsed(lastDate);
    if (monthsElapsed <= 0) return;

    console.log('\u{1f504} Monthly cycle engine: ' + monthsElapsed + ' month(s) elapsed since ' + lastDate);

    // Process each elapsed month.
    // ONE batch state for the whole run — this is what caps misses at
    // MAX_MISSES_PER_LOGIN no matter how many months we're catching up on.
    var batchState = this._newCycleBatchState();
    var allResults = [];
    for (var i = 0; i < monthsElapsed; i++) {
        var cycleDate = this._advanceDateByMonths(lastDate, i + 1);
        var result = this._runSingleCycle(cycleDate, batchState);
        allResults.push(result);
    }

    // Update lastProcessedDate to current month
    var now = new Date();
    this._data.lastProcessedDate = now.toISOString().split('T')[0];
    this._save();

    // Emit summary event
    this.eventBus.emit('finance.cyclesProcessed', {
        monthsProcessed: monthsElapsed,
        results: allResults
    });

    // Log summary
    var totalInterest = allResults.reduce(function(s, r) { return s + (r.creditCardInterest || 0); }, 0);
    var totalLoansPaid = allResults.reduce(function(s, r) { return s + (r.loanPaymentsMade || 0); }, 0);
    var totalMissed = allResults.reduce(function(s, r) { return s + (r.missedPayments || 0); }, 0);
    console.log('\u{1f504} Cycle summary: ' + monthsElapsed + ' months processed. CC interest: $' + totalInterest.toFixed(2) + ', Loan payments: ' + totalLoansPaid + ', Missed: ' + totalMissed);
};

/**
 * Calculate how many full months have elapsed since a date string.
 * @param {string} dateStr — 'YYYY-MM-DD'
 * @returns {number} — months elapsed (0 if same month)
 */
FinanceService.prototype._getMonthsElapsed = function(dateStr) {
    var parts = dateStr.split('-');
    var lastYear = parseInt(parts[0], 10);
    var lastMonth = parseInt(parts[1], 10);

    var now = new Date();
    var currentYear = now.getFullYear();
    var currentMonth = now.getMonth() + 1; // 1-indexed

    return (currentYear - lastYear) * 12 + (currentMonth - lastMonth);
};

/**
 * Advance a date string by N months. Returns 'YYYY-MM-DD' string.
 */
FinanceService.prototype._advanceDateByMonths = function(dateStr, months) {
    var parts = dateStr.split('-');
    var year = parseInt(parts[0], 10);
    var month = parseInt(parts[1], 10);
    var day = parseInt(parts[2], 10);

    month += months;
    while (month > 12) {
        month -= 12;
        year++;
    }

    var mm = month < 10 ? '0' + month : '' + month;
    var dd = day < 10 ? '0' + day : '' + day;
    return year + '-' + mm + '-' + dd;
};

// =================================
// SINGLE CYCLE PROCESSOR
// =================================

/**
 * Run one month's worth of financial processing.
 * @param {string} cycleDate — 'YYYY-MM-DD' representing the month being processed
 * @param {object} [batchState] — per-login miss-capping state. Optional so that
 *   any legacy/direct caller still works; a solo call just gets its own state.
 * @returns {object} — cycle result log entry
 */
FinanceService.prototype._runSingleCycle = function(cycleDate, batchState) {
    if (!batchState) batchState = this._newCycleBatchState();
    var cycleMonth = cycleDate.slice(0, 7); // 'YYYY-MM'
    console.log('\u{1f504} Processing cycle for ' + cycleMonth + '...');

    var log = {
        date: cycleMonth,
        processedAt: new Date().toISOString(),
        savingsInterest: 0,
        creditCardInterest: 0,
        annualFees: 0,
        loanPaymentsMade: 0,
        loanPaymentsMissed: 0,
        ccPaymentsMade: 0,
        ccPaymentsMissed: 0,
        recurringProcessed: 0,
        recurringMissed: 0,
        missedPayments: 0,
        scoreChange: 0,
        events: []
    };

    // 1. Savings interest
    var savingsResult = this._processSavingsInterest(cycleMonth);
    log.savingsInterest = savingsResult.interest;
    if (savingsResult.interest > 0) {
        log.events.push('Savings interest: +$' + savingsResult.interest.toFixed(2));
    }

    // 2. Credit card interest accrual
    var ccInterestResult = this._processCreditCardInterest(cycleMonth);
    log.creditCardInterest = ccInterestResult.totalInterest;
    ccInterestResult.details.forEach(function(d) {
        log.events.push('CC interest on ' + d.cardName + ': +$' + d.interest.toFixed(2));
    });

    // 3. Credit card annual fees
    var feeResult = this._processAnnualFees(cycleDate);
    log.annualFees = feeResult.totalFees;
    feeResult.details.forEach(function(d) {
        log.events.push('Annual fee on ' + d.cardName + ': $' + d.fee.toFixed(2));
    });

    // 4. Loan monthly payments
    var loanResult = this._processAllLoanPayments(cycleMonth, batchState);
    log.loanPaymentsMade = loanResult.paid;
    log.loanPaymentsMissed = loanResult.missed;
    log.missedPayments += loanResult.missed;
    loanResult.details.forEach(function(d) {
        log.events.push(d.message);
    });

    // 5. Credit card minimum payments
    var ccPayResult = this._processAllCreditCardMinimums(cycleMonth, batchState);
    log.ccPaymentsMade = ccPayResult.paid;
    log.ccPaymentsMissed = ccPayResult.missed;
    log.missedPayments += ccPayResult.missed;
    ccPayResult.details.forEach(function(d) {
        log.events.push(d.message);
    });

    // 6. Recurring payments
    var recurResult = this._processRecurringPayments(cycleMonth, batchState);
    log.recurringProcessed = recurResult.processed;
    log.recurringMissed = recurResult.missed;
    log.missedPayments += recurResult.missed;
    recurResult.details.forEach(function(d) {
        log.events.push(d.message);
    });

    // 6.25 Property tax processing
    var taxResult = this._processPropertyTaxes(cycleMonth, batchState);
    log.propertyTaxPaid = taxResult.totalTaxPaid || 0;
    log.propertyTaxDelinquent = taxResult.delinquent ? taxResult.delinquent.length : 0;
    log.propertyTaxForeclosed = taxResult.forcedSales ? taxResult.forcedSales.length : 0;
    if (taxResult.totalTaxPaid > 0) {
        log.events.push('Property taxes paid: $' + taxResult.totalTaxPaid.toFixed(2));
    }
    if (taxResult.delinquent) {
        taxResult.delinquent.forEach(function(d) {
            log.events.push('TAX DELINQUENT: ' + d.name + ' (missed ' + d.missedCount + '/3)');
        });
    }
    if (taxResult.forcedSales) {
        taxResult.forcedSales.forEach(function(f) {
            log.events.push('TAX FORECLOSURE: ' + f.name + ' — forced sale after 3 missed tax payments');
        });
    }

    // 6.5 Vehicle insurance processing
    var insuranceResult = this._processVehicleInsurance(cycleMonth);
    log.vehicleInsurancePaid = insuranceResult.totalPaid || 0;
    log.vehicleInsuranceMissed = insuranceResult.missed || 0;
    log.vehicleImpounded = insuranceResult.impounded ? insuranceResult.impounded.length : 0;
    if (insuranceResult.totalPaid > 0) {
        log.events.push('Vehicle insurance paid: $' + insuranceResult.totalPaid.toFixed(2));
    }
    if (insuranceResult.delinquent) {
        insuranceResult.delinquent.forEach(function(d) {
            log.events.push('INSURANCE DELINQUENT: ' + d.name + ' (missed ' + d.missedCount + '/3)');
        });
    }
    if (insuranceResult.impounded) {
        insuranceResult.impounded.forEach(function(v) {
            log.events.push('VEHICLE IMPOUNDED: ' + v.name + ' — impounded after 3 missed insurance payments');
        });
    }

    // 6.5b Secured card graduation check
    var gradResult = this._processSecuredCardGraduation(cycleMonth);
    if (gradResult.graduated) {
        log.events.push(gradResult.details.message);
    }

    // 6.75 Vehicle depreciation processing
    var depreciationResult = this._processVehicleDepreciation(cycleMonth);
    log.vehicleDepreciation = depreciationResult.totalDepreciation || 0;
    if (depreciationResult.totalDepreciation > 0) {
        log.events.push('Vehicle depreciation: -$' + depreciationResult.totalDepreciation.toFixed(2) + ' across ' + depreciationResult.processed + ' vehicle(s)');
    }

    // 7. Credit score recalculation
    var scoreResult = this.recalculateCreditScore();
    log.scoreChange = scoreResult.delta;
    if (scoreResult.delta !== 0) {
        var sign = scoreResult.delta > 0 ? '+' : '';
        log.events.push('Credit score: ' + scoreResult.oldScore + ' -> ' + scoreResult.newScore + ' (' + sign + scoreResult.delta + ')');
    }

    // Save the cycle log
    if (!this._data.cycleLog) this._data.cycleLog = [];
    this._data.cycleLog.push(log);
    if (this._data.cycleLog.length > CYCLE_LOG_MAX) {
        this._data.cycleLog = this._data.cycleLog.slice(-CYCLE_LOG_MAX);
    }

    this._save();

    // Emit per-cycle event
    this.eventBus.emit('finance.monthlyCycleCompleted', log);

    console.log('\u{1f504} Cycle ' + cycleMonth + ' complete: ' + log.events.length + ' events');
    return log;
};

// =================================
// SAVINGS INTEREST
// =================================

/**
 * Apply monthly savings interest.
 * @returns {{ interest: number }}
 */
FinanceService.prototype._processSavingsInterest = function(cycleMonth) {
    var savings = this._data.accounts.savings;
    if (!savings || savings.balance <= 0) return { interest: 0 };

    var monthlyRate = (SAVINGS_APR / 100) / 12;
    var interest = Math.round(savings.balance * monthlyRate * 100) / 100;

    if (interest < 0.01) return { interest: 0 };

    savings.balance += interest;

    this._addTransaction({
        type: 'savings-interest',
        account: 'savings',
        amount: interest,
        description: 'Monthly savings interest (' + SAVINGS_APR + '% APR) — ' + cycleMonth
    });

    this.eventBus.emit('finance.savingsInterest', {
        interest: interest,
        newBalance: savings.balance,
        apr: SAVINGS_APR
    });

    return { interest: interest };
};

// =================================
// CREDIT CARD INTEREST ACCRUAL
// =================================

/**
 * Accrue monthly interest on all active credit cards with outstanding balances.
 * Interest is added to the card balance (compounds monthly).
 * @returns {{ totalInterest, details[] }}
 */
FinanceService.prototype._processCreditCardInterest = function(cycleMonth) {
    var result = { totalInterest: 0, details: [] };
    var cards = (this._data.creditCards || []).filter(function(c) { return c.status === 'active'; });

    for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (card.balance <= 0) continue;

        var monthlyRate = (card.apr / 100) / 12;
        var interest = Math.round(card.balance * monthlyRate * 100) / 100;

        if (interest < 0.01) continue;

        card.balance = Math.round((card.balance + interest) * 100) / 100;
        result.totalInterest += interest;

        result.details.push({
            cardId: card.id,
            cardName: card.name,
            interest: interest,
            newBalance: card.balance,
            apr: card.apr
        });

        this._addTransaction({
            type: 'credit-interest',
            account: 'credit:' + card.id,
            amount: -interest,
            description: 'Monthly interest (' + card.apr + '% APR) on ' + card.name + ' ****' + card.last4 + ' — ' + cycleMonth
        });

        this.eventBus.emit('finance.creditInterestAccrued', {
            cardId: card.id,
            cardName: card.name,
            interest: interest,
            newBalance: card.balance,
            apr: card.apr
        });
    }

    return result;
};

// =================================
// ANNUAL FEES
// =================================

/**
 * Charge annual fees on credit cards on their anniversary month.
 * @param {string} cycleDate — 'YYYY-MM-DD'
 * @returns {{ totalFees, details[] }}
 */
FinanceService.prototype._processAnnualFees = function(cycleDate) {
    var result = { totalFees: 0, details: [] };
    var cycleMonth = parseInt(cycleDate.split('-')[1], 10);
    var cards = (this._data.creditCards || []).filter(function(c) { return c.status === 'active'; });

    for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (!card.annualFee || card.annualFee <= 0) continue;

        // Check if this is the anniversary month
        var openedMonth = new Date(card.opened).getMonth() + 1; // 1-indexed
        if (openedMonth !== cycleMonth) continue;

        // Check card has been open for at least 1 year
        var openedDate = new Date(card.opened);
        var cycleYear = parseInt(cycleDate.split('-')[0], 10);
        var openedYear = openedDate.getFullYear();
        if (cycleYear <= openedYear) continue; // Don't charge in the first year

        card.balance += card.annualFee;
        result.totalFees += card.annualFee;

        result.details.push({
            cardId: card.id,
            cardName: card.name,
            fee: card.annualFee,
            newBalance: card.balance
        });

        this._addTransaction({
            type: 'annual-fee',
            account: 'credit:' + card.id,
            amount: -card.annualFee,
            description: 'Annual fee for ' + card.name + ' ****' + card.last4 + ': $' + card.annualFee.toFixed(2)
        });

        this.eventBus.emit('finance.annualFeeCharged', {
            cardId: card.id,
            cardName: card.name,
            fee: card.annualFee,
            newBalance: card.balance
        });
    }

    return result;
};

// =================================
// LOAN MONTHLY PAYMENTS
// =================================

/**
 * Process monthly payments for all active loans.
 * Uses the existing processMonthlyLoanPayment() for each loan.
 * @returns {{ paid, missed, details[] }}
 */
FinanceService.prototype._processAllLoanPayments = function(cycleMonth, batchState) {
    if (!batchState) batchState = this._newCycleBatchState();
    var result = { paid: 0, missed: 0, details: [] };
    var loans = (this._data.loans || []).filter(function(l) { return l.status === 'active'; });

    for (var i = 0; i < loans.length; i++) {
        var loan = loans[i];

        // ---- MANUAL (autopay off) — grace window ----
        if (loan.autopay !== true) {
            var action = this._graceWindowAction(loan, cycleMonth, batchState, loan.id);

            if (action === 'mark-due') {
                this._markBillDue(loan, cycleMonth);
                var owed = Math.min(loan.monthlyPayment, loan.remainingBalance);
                var loanName = (typeof LOAN_TYPES !== 'undefined' && LOAN_TYPES[loan.type])
                    ? LOAN_TYPES[loan.type].name
                    : (loan.type + ' loan');
                this.eventBus.emit('finance.billDue', {
                    billType: 'loan',
                    subType: loan.type,
                    billId: loan.id,
                    description: loanName,
                    amount: owed,
                    dueSince: cycleMonth,
                    linkedId: loan.linkedAssetId || null
                });
                result.details.push({
                    loanId: loan.id,
                    type: loan.type,
                    paid: false,
                    missed: false,
                    message: 'DUE: ' + loan.type + ' loan payment — pay it in ElxaBooks'
                });
            } else if (action === 'miss') {
                this._loanGraceMiss(loan, cycleMonth, batchState, result);
            }
            continue;
        }

        // ---- AUTOPAY ON — existing behavior, untouched ----
        var payResult = this.processMonthlyLoanPayment(loan.id);

        if (payResult.paid) {
            result.paid++;
            // Bill hub: stamp settled for this month.
            loan.paymentStatus = 'paid';
            loan.lastPaidMonth = cycleMonth;
            loan.dueSince = null;
        } else if (payResult.missed) {
            result.missed++;
            loan.paymentStatus = 'overdue';
            if (!loan.dueSince) loan.dueSince = cycleMonth;
            this._countMiss(batchState, loan.id);
        }

        result.details.push({
            loanId: loan.id,
            type: loan.type,
            paid: payResult.paid,
            missed: payResult.missed,
            defaulted: payResult.defaulted || false,
            paidOff: payResult.paidOff || false,
            message: 'Loan ' + loan.id.slice(-6) + ': ' + payResult.message
        });
    }

    return result;
};

/**
 * A non-autopay loan whose grace window expired. Mirrors the miss half of
 * processMonthlyLoanPayment (missedPayments++, score hit) and adds the flat
 * loan late fee.
 *
 * Deliberately does NOT call processMonthlyLoanPayment — that would try to
 * PAY the loan if funds exist. A grace miss must record a miss even when the
 * player has money, because the point is that they didn't act.
 *
 * NOTE: repossession/default at 3 misses is owned by the inventory-service
 * listener on finance.paymentMissed, same as the autopay path.
 */
FinanceService.prototype._loanGraceMiss = function(loan, cycleMonth, batchState, result) {
    if (!loan.missedPayments) loan.missedPayments = 0;
    loan.missedPayments++;
    loan.paymentStatus = 'overdue';
    this._countMiss(batchState, loan.id);

    // Flat loan late fee, charged only if they can cover it.
    //
    // ONE fee per overdue episode, never one per month — being late is the
    // offence, not each month. Without the lateFeePaid gate, missing 3 months
    // charged 3 fees while the bill hub only ever offered to collect one, so
    // the two disagreed about what was owed. Reset on full catch-up lives in
    // _applyLoanPayment, so the next episode earns its own fee.
    var fee = 0;
    if (!loan.lateFeePaid) {
        fee = LATE_FEE_LOAN;
        var checking = this._data.accounts.checking;
        if (checking && checking.balance >= fee) {
            checking.balance = Math.round((checking.balance - fee) * 100) / 100;
            loan.lateFeePaid = true;
            this._addTransaction({
                type: 'late-fee',
                account: 'checking',
                amount: -fee,
                description: 'Late fee: ' + loan.type + ' loan payment — ' + cycleMonth
            });
            this.eventBus.emit('finance.accountUpdated', {
                account: 'checking',
                newBalance: checking.balance
            });
        } else {
            // Couldn't cover it — the fee stays owed, and the bill hub
            // collects it on the next payment. Don't set lateFeePaid.
            fee = 0;
        }
    }

    this._addTransaction({
        type: 'loan-missed',
        account: 'loan:' + loan.id,
        amount: 0,
        description: 'MISSED ' + loan.type + ' loan payment — not paid in time (miss #' + loan.missedPayments + ') — ' + cycleMonth
    });

    var penalty = -(Math.floor(Math.random() * 16) + 15);
    this._adjustScore(penalty, 'Missed ' + loan.type + ' loan payment');

    this.eventBus.emit('finance.paymentMissed', {
        type: 'loan',
        loanId: loan.id,
        loanType: loan.type,
        amount: loan.monthlyPayment,
        missedCount: loan.missedPayments,
        lateFee: fee,
        reason: 'grace-expired',
        linkedId: loan.linkedAssetId || null
    });

    result.missed++;
    result.details.push({
        loanId: loan.id,
        type: loan.type,
        paid: false,
        missed: true,
        message: 'MISSED ' + loan.type + ' loan payment — grace window expired'
    });
};

// =================================
// CREDIT CARD MINIMUM PAYMENTS
// =================================

/**
 * Auto-pay credit card minimums from checking account.
 * If insufficient funds, tracks missed payment and applies consequences.
 *
 * BILL HUB (step 7): branches on autopay. Cards keep their own escalating
 * late fee (CC_LATE_FEE_FIRST/REPEAT) applied on the miss path — the grace
 * branch deliberately does NOT add a second fee.
 *
 * @returns {{ paid, missed, details[] }}
 */
FinanceService.prototype._processAllCreditCardMinimums = function(cycleMonth, batchState) {
    if (!batchState) batchState = this._newCycleBatchState();
    var self = this;
    var result = { paid: 0, missed: 0, details: [] };
    var cards = (this._data.creditCards || []).filter(function(c) { return c.status === 'active'; });

    for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (card.balance <= 0) {
            // Nothing owed — clear any stale due state so a paid-off card
            // doesn't sit in the Bills view forever.
            if (card.paymentStatus && card.paymentStatus !== 'paid') {
                card.paymentStatus = 'paid';
                card.dueSince = null;
            }
            continue;
        }

        var minimumDue = Math.min(card.minimumPayment, card.balance);
        if (minimumDue <= 0) continue;

        // ---- MANUAL (autopay off) — grace window ----
        if (card.autopay !== true) {
            var action = this._graceWindowAction(card, cycleMonth, batchState, card.id);

            if (action === 'mark-due') {
                this._markBillDue(card, cycleMonth);
                this.eventBus.emit('finance.billDue', {
                    billType: 'credit',
                    subType: 'credit-card',
                    billId: card.id,
                    description: card.name + ' minimum payment',
                    amount: minimumDue,
                    dueSince: cycleMonth
                });
                result.details.push({
                    cardId: card.id,
                    cardName: card.name,
                    paid: false,
                    amount: minimumDue,
                    message: 'DUE: ' + card.name + ' minimum — pay it in ElxaBooks'
                });
            } else if (action === 'miss') {
                card.paymentStatus = 'overdue';
                this._countMiss(batchState, card.id);
                this._creditMinimumMissed(card, minimumDue, cycleMonth, result, 'grace-expired');
            }
            continue;
        }

        // ---- AUTOPAY ON — attempt payment immediately ----
        var checking = this._data.accounts.checking;

        if (checking.balance >= minimumDue) {
            // Pay the minimum
            checking.balance -= minimumDue;
            card.balance = Math.round((card.balance - minimumDue) * 100) / 100;

            // Reset missed payment counter on successful payment
            if (!card.missedPayments) card.missedPayments = 0;
            card.missedPayments = 0;

            // Bill hub: stamp settled for this month.
            card.paymentStatus = 'paid';
            card.lastPaidMonth = cycleMonth;
            card.dueSince = null;

            this._addTransaction({
                type: 'credit-auto-payment',
                account: 'checking',
                amount: -minimumDue,
                description: 'Auto minimum payment: ' + card.name + ' ****' + card.last4 + ' — ' + cycleMonth
            });

            // Score boost for on-time CC payment
            var boost = Math.floor(Math.random() * 11) + 5; // +5 to +15
            this._adjustScore(boost, 'On-time credit card payment (' + card.name + ')');

            // Track on-time payments for secured card graduation
            if (card.secured) {
                if (!card.onTimePayments) card.onTimePayments = 0;
                card.onTimePayments++;
                console.log('\ud83d\udd12 Secured card on-time payment #' + card.onTimePayments + '/' + (card.graduationTarget || 1));
            }

            // Extra boost if this pays off the card
            if (card.balance <= 0) {
                card.balance = 0;
                this._adjustScore(Math.floor(Math.random() * 11) + 10, 'Paid off ' + card.name + ' in full');
            }

            result.paid++;
            result.details.push({
                cardId: card.id,
                cardName: card.name,
                paid: true,
                amount: minimumDue,
                message: card.name + ' minimum paid: $' + minimumDue.toFixed(2) + ' from checking'
            });

            this.eventBus.emit('finance.creditPayment', {
                cardId: card.id,
                cardName: card.name,
                amount: minimumDue,
                newBalance: card.balance,
                fromAccount: 'checking',
                auto: true
            });
            this.eventBus.emit('finance.accountUpdated', {
                account: 'checking',
                newBalance: checking.balance
            });

        } else {
            // MISSED PAYMENT — autopay on but funds short.
            if (card.lastPaidMonth === cycleMonth) continue;
            if (batchState.missesThisBatch[card.id] >= MAX_MISSES_PER_LOGIN) continue;

            card.paymentStatus = 'overdue';
            if (!card.dueSince) card.dueSince = cycleMonth;
            this._countMiss(batchState, card.id);
            this._creditMinimumMissed(card, minimumDue, cycleMonth, result, 'insufficient-funds');
        }
    }

    return result;
};

/**
 * Shared credit-card miss handler — used by BOTH the autopay path
 * (insufficient funds) and the grace-expired path. Applies the escalating
 * late fee, the score hit, and the freeze at CC_MISSES_TO_FREEZE.
 *
 * Callers are responsible for the miss cap + paymentStatus/dueSince stamping
 * BEFORE calling this; this method owns everything downstream of the miss.
 */
FinanceService.prototype._creditMinimumMissed = function(card, minimumDue, cycleMonth, result, reason) {
    if (!card.missedPayments) card.missedPayments = 0;
    card.missedPayments++;

    // Reset secured card graduation progress on missed payment
    if (card.secured) {
        card.onTimePayments = 0;
        console.log('\ud83d\udd12 Secured card graduation progress reset due to missed payment.');
    }

    var lateFee = card.missedPayments === 1 ? CC_LATE_FEE_FIRST : CC_LATE_FEE_REPEAT;
    card.balance += lateFee;

    this._addTransaction({
        type: 'credit-missed-payment',
        account: 'credit:' + card.id,
        amount: -lateFee,
        description: 'MISSED minimum payment + late fee: ' + card.name + ' ****' + card.last4 + ' (miss #' + card.missedPayments + ') — ' + cycleMonth
    });

    // Score hit for missed CC payment
    var penalty = -(Math.floor(Math.random() * 16) + 15); // -15 to -30
    this._adjustScore(penalty, 'Missed ' + card.name + ' payment');

    // Check for card freeze (3 consecutive misses)
    if (card.missedPayments >= CC_MISSES_TO_FREEZE) {
        card.status = 'frozen';
        card.frozenDate = new Date().toISOString();

        // Catastrophic score hit
        this._adjustScore(-30, card.name + ' frozen for non-payment');

        this._addTransaction({
            type: 'credit-card-frozen',
            account: 'credit:' + card.id,
            amount: 0,
            description: card.name + ' FROZEN after ' + CC_MISSES_TO_FREEZE + ' consecutive missed payments'
        });

        this.eventBus.emit('finance.creditCardFrozen', {
            cardId: card.id,
            cardName: card.name,
            balance: card.balance,
            missedPayments: card.missedPayments
        });

        result.details.push({
            cardId: card.id,
            cardName: card.name,
            paid: false,
            frozen: true,
            message: card.name + ' FROZEN after ' + CC_MISSES_TO_FREEZE + ' missed payments!'
        });
    } else {
        this.eventBus.emit('finance.paymentMissed', {
            type: 'credit-card',
            cardId: card.id,
            cardName: card.name,
            amount: minimumDue,
            lateFee: lateFee,
            missedPayments: card.missedPayments,
            reason: reason || 'insufficient-funds'
        });

        result.details.push({
            cardId: card.id,
            cardName: card.name,
            paid: false,
            lateFee: lateFee,
            missedPayments: card.missedPayments,
            message: 'MISSED ' + card.name + ' minimum. ' + (CC_MISSES_TO_FREEZE - card.missedPayments) + ' more misses until frozen.'
        });
    }

    result.missed++;
};

// =================================
// BILL HUB — GRACE WINDOW (step 7)
// =================================

/**
 * Decide what the cycle should do with a non-autopay bill this month.
 *
 * THE GRACE WINDOW. A bill is never missed the month it comes due — the
 * player always gets one full cycle to act. Sequence per bill:
 *
 *   1. Cycle runs for month M, bill is 'paid' → becomes 'due', dueSince = M.
 *      NO miss recorded. This is the notification moment.
 *   2. Player pays it in ElxaBooks → cleared, back to 'paid'.
 *   3. Cycle runs for M+1 and it's STILL 'due' from M → NOW it's a miss.
 *
 * Without this, a player away for 3 real months would come back to 3 stacked
 * misses and an eviction they never had a chance to prevent.
 *
 * @param {object} record — recurring/loan/card record, or a property for tax
 * @param {string} cycleMonth — 'YYYY-MM' being processed
 * @param {object} state — per-login batch state from _newCycleBatchState()
 * @param {string} key — unique id for miss-capping (record id)
 * @returns {'mark-due'|'miss'|'skip'}
 */
FinanceService.prototype._graceWindowAction = function(record, cycleMonth, state, key) {
    var status = record.paymentStatus || 'paid';

    // Already paid for this exact month — the player got ahead of the cycle.
    // Don't re-bill them.
    if (record.lastPaidMonth === cycleMonth) return 'skip';

    if (status === 'paid') {
        return 'mark-due';
    }

    // 'due' or 'overdue' from a PREVIOUS month → grace has expired.
    if (record.dueSince && record.dueSince < cycleMonth) {
        // MAX_MISSES_PER_LOGIN: one miss per bill per login batch, no matter
        // how many months we're catching up on. Kid-friendly anti-stacking.
        if (state.missesThisBatch[key] >= MAX_MISSES_PER_LOGIN) return 'skip';
        return 'miss';
    }

    // 'due' as of THIS month already (multiple processors, same month) — nothing to do.
    return 'skip';
};

/**
 * Fresh per-login batch state. Tracks misses so a long absence can't stack
 * them. Created once per _checkAndProcessCycles run, threaded through every
 * month in the loop.
 */
FinanceService.prototype._newCycleBatchState = function() {
    return { missesThisBatch: {} };
};

/** Record that a bill missed during this login batch. */
FinanceService.prototype._countMiss = function(state, key) {
    if (!state.missesThisBatch[key]) state.missesThisBatch[key] = 0;
    state.missesThisBatch[key]++;
};

/** Stamp a bill as due for the given month. No miss, no fee. */
FinanceService.prototype._markBillDue = function(record, cycleMonth) {
    record.paymentStatus = 'due';
    record.dueSince = cycleMonth;
};

// =================================
// RECURRING PAYMENTS
// =================================

/**
 * Process all active recurring payments.
 * Generic system for subscriptions, rent, etc.
 *
 * BILL HUB (step 7): branches on autopay.
 *   - autopay ON  → attempt payment now, miss on insufficient funds (old behavior)
 *   - autopay OFF → grace window: mark due this month, miss only if still
 *                   unpaid when a LATER month is processed
 *
 * @returns {{ processed, missed, details[] }}
 */
FinanceService.prototype._processRecurringPayments = function(cycleMonth, batchState) {
    if (!batchState) batchState = this._newCycleBatchState();
    var result = { processed: 0, missed: 0, details: [] };
    var payments = (this._data.recurringPayments || []).filter(function(p) { return p.status === 'active'; });

    for (var i = 0; i < payments.length; i++) {
        var payment = payments[i];
        var account = payment.sourceAccount || 'checking';
        var accountData = this._data.accounts[account];
        if (!accountData) continue;

        // ---- MANUAL (autopay off) — grace window ----
        if (payment.autopay !== true) {
            var action = this._graceWindowAction(payment, cycleMonth, batchState, payment.id);

            if (action === 'mark-due') {
                this._markBillDue(payment, cycleMonth);
                this.eventBus.emit('finance.billDue', {
                    billType: 'recurring',
                    subType: payment.type || 'other',
                    billId: payment.id,
                    description: payment.description,
                    amount: payment.amount,
                    dueSince: cycleMonth,
                    linkedId: payment.linkedId || null
                });
                result.details.push({
                    paymentId: payment.id,
                    description: payment.description,
                    amount: payment.amount,
                    paid: false,
                    message: 'DUE: ' + payment.description + ' — pay it in ElxaBooks'
                });
            } else if (action === 'miss') {
                this._recurringGraceMiss(payment, account, cycleMonth, batchState, result);
            }
            continue;
        }

        // ---- AUTOPAY ON — attempt payment immediately (unchanged behavior) ----
        this._payRecurringViaCycle(payment, account, accountData, cycleMonth, batchState, result);
    }

    return result;
};

/**
 * A non-autopay recurring bill whose grace window expired. Records the miss,
 * charges the late fee, flips to overdue.
 */
FinanceService.prototype._recurringGraceMiss = function(payment, account, cycleMonth, batchState, result) {
    if (!payment.missedPayments) payment.missedPayments = 0;
    payment.missedPayments++;
    payment.paymentStatus = 'overdue';
    this._countMiss(batchState, payment.id);

    var fee = this._getLateFee('recurring', payment.type);
    var accountData = this._data.accounts[account];
    if (fee > 0 && accountData && accountData.balance >= fee) {
        accountData.balance = Math.round((accountData.balance - fee) * 100) / 100;
        this._addTransaction({
            type: 'late-fee',
            account: account,
            amount: -fee,
            description: 'Late fee: ' + payment.description + ' — ' + cycleMonth
        });
        this.eventBus.emit('finance.accountUpdated', {
            account: account,
            newBalance: accountData.balance
        });
    }

    this._addTransaction({
        type: 'recurring-missed',
        account: account,
        amount: 0,
        description: 'MISSED recurring payment: ' + payment.description + ' — not paid in time — ' + cycleMonth
    });

    this.eventBus.emit('finance.paymentMissed', {
        type: 'recurring',
        paymentId: payment.id,
        description: payment.description,
        amount: payment.amount,
        missedCount: payment.missedPayments,
        lateFee: fee,
        reason: 'grace-expired',
        linkedId: payment.linkedId || null
    });

    result.missed++;
    result.details.push({
        paymentId: payment.id,
        description: payment.description,
        amount: payment.amount,
        paid: false,
        message: 'MISSED recurring: ' + payment.description + ' — grace window expired'
    });
};

/**
 * Autopay path for a recurring bill. This is the ORIGINAL pre-Bill-Hub
 * behavior, moved verbatim into its own method: pay if funds cover it,
 * otherwise record a miss.
 */
FinanceService.prototype._payRecurringViaCycle = function(payment, account, accountData, cycleMonth, batchState, result) {
        if (accountData.balance >= payment.amount) {
            // Process the payment
            accountData.balance -= payment.amount;

            // Bill hub: stamp it paid for this month so the Bills view and the
            // grace window both know it's settled.
            payment.paymentStatus = 'paid';
            payment.lastPaidMonth = cycleMonth;
            payment.dueSince = null;
            payment.missedPayments = 0;

            this._addTransaction({
                type: 'recurring-payment',
                account: account,
                amount: -payment.amount,
                description: payment.description + ' (recurring) — ' + cycleMonth
            });

            this.eventBus.emit('finance.paymentProcessed', {
                type: 'recurring',
                paymentId: payment.id,
                description: payment.description,
                amount: payment.amount,
                account: account
            });
            this.eventBus.emit('finance.accountUpdated', {
                account: account,
                newBalance: accountData.balance
            });

            result.processed++;
            result.details.push({
                paymentId: payment.id,
                description: payment.description,
                amount: payment.amount,
                paid: true,
                message: 'Recurring: ' + payment.description + ' — from ' + account
            });
        } else {
            // Missed recurring payment — autopay on but funds short.
            if (payment.lastPaidMonth === cycleMonth) return;
            if (batchState.missesThisBatch[payment.id] >= MAX_MISSES_PER_LOGIN) return;

            if (!payment.missedPayments) payment.missedPayments = 0;
            payment.missedPayments++;
            payment.paymentStatus = 'overdue';
            if (!payment.dueSince) payment.dueSince = cycleMonth;
            this._countMiss(batchState, payment.id);

            this._addTransaction({
                type: 'recurring-missed',
                account: account,
                amount: 0,
                description: 'MISSED recurring payment: ' + payment.description + ' — insufficient funds'
            });

            this.eventBus.emit('finance.paymentMissed', {
                type: 'recurring',
                paymentId: payment.id,
                description: payment.description,
                amount: payment.amount,
                available: accountData.balance,
                missedCount: payment.missedPayments,
                reason: 'insufficient-funds',
                linkedId: payment.linkedId || null
            });

            result.missed++;
            result.details.push({
                paymentId: payment.id,
                description: payment.description,
                amount: payment.amount,
                paid: false,
                message: 'MISSED recurring: ' + payment.description + ' — insufficient funds in ' + account
            });
        }
};

// =================================
// RECURRING PAYMENT MANAGEMENT
// =================================

/**
 * Add a recurring payment.
 * @param {object} options
 *   @param {string} options.description — e.g. 'Netflix Subscription'
 *   @param {number} options.amount — monthly amount
 *   @param {string} options.sourceAccount — default 'checking'
 *   @param {string} options.linkedId — optional reference ID
 *   @param {string} options.type — 'subscription' | 'rent' | 'other'
 *   @param {boolean} options.autopay — opt in to auto-payment (default false = manual)
 * @returns {{ success, payment }}
 */
FinanceService.prototype.addRecurringPayment = function(options) {
    if (!options) options = {};
    if (!this._data) return { success: false, message: 'Finance service not ready.' };
    if (!this._data.recurringPayments) this._data.recurringPayments = [];

    var payment = {
        id: 'rec-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        type: options.type || 'other',
        description: options.description || 'Recurring payment',
        amount: options.amount || 0,
        sourceAccount: options.sourceAccount || 'checking',
        frequency: 'monthly',
        linkedId: options.linkedId || null,
        missedPayments: 0,
        // Bill hub fields — new bills default to manual payment.
        // Caller can pass autopay: true to opt in at creation time.
        autopay: options.autopay === true,
        paymentStatus: 'paid',
        dueSince: null,
        lastPaidMonth: null,
        status: 'active',
        created: new Date().toISOString()
    };

    this._data.recurringPayments.push(payment);
    this._save();

    this.eventBus.emit('finance.recurringPaymentAdded', {
        paymentId: payment.id,
        description: payment.description,
        amount: payment.amount
    });

    return { success: true, payment: payment };
};

/**
 * Cancel a recurring payment.
 * @param {string} paymentId
 */
FinanceService.prototype.cancelRecurringPayment = function(paymentId) {
    if (!this._data || !this._data.recurringPayments) return { success: false, message: 'No recurring payments.' };

    var payment = this._data.recurringPayments.find(function(p) { return p.id === paymentId; });
    if (!payment) return { success: false, message: 'Recurring payment not found.' };

    payment.status = 'cancelled';
    payment.cancelledDate = new Date().toISOString();
    this._save();

    this.eventBus.emit('finance.recurringPaymentCancelled', {
        paymentId: payment.id,
        description: payment.description
    });

    return { success: true, message: 'Cancelled recurring payment: ' + payment.description };
};

/**
 * Update fields on an active recurring payment (e.g., amount change after property revaluation).
 * @param {string} paymentId
 * @param {object} updates — fields to merge (e.g., { amount: 12.50 })
 * @returns {{ success, payment }}
 */
FinanceService.prototype.updateRecurringPayment = function(paymentId, updates) {
    if (!this._data || !this._data.recurringPayments) return { success: false, message: 'No recurring payments.' };
    if (!updates) return { success: false, message: 'No updates provided.' };

    var payment = this._data.recurringPayments.find(function(p) { return p.id === paymentId; });
    if (!payment) return { success: false, message: 'Recurring payment not found.' };

    // Apply allowed updates
    if (updates.amount !== undefined) payment.amount = updates.amount;
    if (updates.description !== undefined) payment.description = updates.description;
    if (updates.sourceAccount !== undefined) payment.sourceAccount = updates.sourceAccount;

    this._save();

    this.eventBus.emit('finance.recurringPaymentUpdated', {
        paymentId: payment.id,
        description: payment.description,
        updates: updates
    });

    return { success: true, payment: payment };
};

/**
 * Get all recurring payments.
 */
FinanceService.prototype.getRecurringPayments = function() {
    if (!this._data || !this._data.recurringPayments) return [];
    return JSON.parse(JSON.stringify(this._data.recurringPayments));
};

/**
 * Get active recurring payments only.
 */
FinanceService.prototype.getActiveRecurringPayments = function() {
    if (!this._data || !this._data.recurringPayments) return [];
    return this._data.recurringPayments.filter(function(p) { return p.status === 'active'; });
};

// =================================
// CYCLE LOG ACCESS
// =================================

/**
 * Get the cycle log (last N months of processing history).
 */
FinanceService.prototype.getCycleLog = function() {
    if (!this._data || !this._data.cycleLog) return [];
    return JSON.parse(JSON.stringify(this._data.cycleLog));
};

/**
 * Get the most recent cycle log entry.
 */
FinanceService.prototype.getLastCycleResult = function() {
    if (!this._data || !this._data.cycleLog || this._data.cycleLog.length === 0) return null;
    return JSON.parse(JSON.stringify(this._data.cycleLog[this._data.cycleLog.length - 1]));
};

// =================================
// FINANCIAL SUMMARY FOR CYCLE
// =================================

/**
 * Get a summary of monthly financial obligations.
 * Useful for UI display and LLM context.
 * @returns {{ totalMonthlyObligations, breakdown }}
 */
FinanceService.prototype.getMonthlyObligationsSync = function() {
    if (!this._data) return { totalMonthlyObligations: 0, breakdown: [] };

    var breakdown = [];
    var total = 0;

    // Loan payments
    var activeLoans = (this._data.loans || []).filter(function(l) { return l.status === 'active'; });
    activeLoans.forEach(function(l) {
        var typeName = (typeof LOAN_TYPES !== 'undefined' && LOAN_TYPES[l.type]) ? LOAN_TYPES[l.type].name : l.type;
        breakdown.push({
            type: 'loan',
            description: typeName + ' (' + l.id.slice(-6) + ')',
            amount: l.monthlyPayment,
            account: l.sourceAccount || 'checking'
        });
        total += l.monthlyPayment;
    });

    // Credit card minimums
    var activeCards = (this._data.creditCards || []).filter(function(c) { return c.status === 'active' && c.balance > 0; });
    activeCards.forEach(function(c) {
        var min = Math.min(c.minimumPayment, c.balance);
        breakdown.push({
            type: 'credit-card',
            description: c.name + ' minimum',
            amount: min,
            account: 'checking'
        });
        total += min;
    });

    // Recurring payments
    var activeRecurring = (this._data.recurringPayments || []).filter(function(p) { return p.status === 'active'; });
    activeRecurring.forEach(function(p) {
        breakdown.push({
            type: 'recurring',
            description: p.description,
            amount: p.amount,
            account: p.sourceAccount || 'checking'
        });
        total += p.amount;
    });

    // Property taxes (from inventory service)
    if (typeof elxaOS !== 'undefined' && elxaOS.inventoryService) {
        var taxObligations = elxaOS.inventoryService.getFinancialObligations();
        taxObligations.forEach(function(ob) {
            if (ob.type === 'property-tax' && ob.monthlyAmount) {
                breakdown.push({
                    type: 'property-tax',
                    description: ob.name,
                    amount: ob.monthlyAmount,
                    account: 'checking'
                });
                total += ob.monthlyAmount;
            }
        });

        // Vehicle insurance (owned/financed only — leased have it baked in)
        var insuredVehicles = elxaOS.inventoryService.getOwnedVehicles();
        insuredVehicles.forEach(function(v) {
            if (v.insuranceRate && v.insuranceRate > 0) {
                var currentVal = v.currentValue || v.purchasePrice || 0;
                var cost = Math.round(currentVal * v.insuranceRate * 100) / 100;
                if (cost > 0) {
                    breakdown.push({
                        type: 'vehicle-insurance',
                        description: v.name + ' insurance',
                        amount: cost,
                        account: 'checking'
                    });
                    total += cost;
                }
            }
        });
    }

    return {
        totalMonthlyObligations: Math.round(total * 100) / 100,
        breakdown: breakdown
    };
};

// =================================
// PROPERTY TAX PROCESSING (bridge to inventory service)
// =================================

/**
 * Process monthly property taxes for all owned/mortgaged properties.
 * Called by _runSingleCycle at step 6.25.
 * Follows the same pattern as other cycle steps: direct balance manipulation + _addTransaction.
 * @param {string} cycleMonth — 'YYYY-MM'
 * @returns {object} — tax processing results
 */
FinanceService.prototype._processPropertyTaxes = function(cycleMonth, batchState) {
    if (!batchState) batchState = this._newCycleBatchState();
    // If inventory service is not available, skip gracefully
    if (typeof elxaOS === 'undefined' || !elxaOS.inventoryService) {
        return { processed: 0, totalTaxPaid: 0, delinquent: [], forcedSales: [] };
    }

    var inventoryService = elxaOS.inventoryService;
    if (!inventoryService._ready) {
        return { processed: 0, totalTaxPaid: 0, delinquent: [], forcedSales: [] };
    }

    var taxableProperties = inventoryService.getOwnedProperties();
    var results = {
        processed: 0,
        totalTaxPaid: 0,
        delinquent: [],
        forcedSales: []
    };

    var checking = this._data.accounts.checking;
    if (!checking) return results;

    for (var i = 0; i < taxableProperties.length; i++) {
        var prop = taxableProperties[i];
        if (!prop.monthlyTax || prop.monthlyTax <= 0) continue;

        // ---- MANUAL (tax autopay off) — grace window ----
        // Property tax fields are prefixed (taxPaymentStatus, taxDueSince,
        // taxLastPaidMonth) because they live on the PROPERTY record, not a
        // finance record. Adapt them to the shape _graceWindowAction expects.
        if (prop.taxAutopay !== true) {
            var view = {
                paymentStatus: prop.taxPaymentStatus || 'paid',
                dueSince: prop.taxDueSince || null,
                lastPaidMonth: prop.taxLastPaidMonth || null
            };
            var action = this._graceWindowAction(view, cycleMonth, batchState, prop.id);

            if (action === 'mark-due') {
                prop.taxPaymentStatus = 'due';
                prop.taxDueSince = cycleMonth;
                inventoryService.updateItem('properties', prop.id, {
                    taxPaymentStatus: 'due',
                    taxDueSince: cycleMonth
                });
                this.eventBus.emit('finance.billDue', {
                    billType: 'tax',
                    subType: 'property-tax',
                    billId: prop.id,
                    description: 'Property tax — ' + prop.name,
                    amount: prop.monthlyTax,
                    dueSince: cycleMonth,
                    linkedId: prop.id
                });
            } else if (action === 'miss') {
                prop.taxPaymentStatus = 'overdue';
                this._countMiss(batchState, prop.id);
                inventoryService.updateItem('properties', prop.id, {
                    taxPaymentStatus: 'overdue'
                });

                // Late fee — only if the account can cover it.
                //
                // ONE fee per overdue episode, never one per month: being late
                // is the offence, not each month. Without the gate, 3 misses
                // charged 3 fees while the bill hub only ever offered to
                // collect one, so the two disagreed about what was owed.
                // taxLateFeePaid resets on full catch-up in _payTaxBill.
                var taxFee = prop.taxLateFeePaid
                    ? 0
                    : this._getLateFee('tax', 'property-tax');
                if (taxFee > 0 && checking && checking.balance >= taxFee) {
                    checking.balance = Math.round((checking.balance - taxFee) * 100) / 100;
                    prop.taxLateFeePaid = true;
                    inventoryService.updateItem('properties', prop.id, {
                        taxLateFeePaid: true
                    });
                    this._addTransaction({
                        type: 'late-fee',
                        account: 'checking',
                        amount: -taxFee,
                        description: 'Late fee: property tax — ' + prop.name + ' — ' + cycleMonth
                    });
                    this.eventBus.emit('finance.accountUpdated', {
                        account: 'checking',
                        newBalance: checking.balance
                    });
                }

                this._addTransaction({
                    type: 'property-tax-missed',
                    account: 'checking',
                    amount: 0,
                    description: 'MISSED property tax: ' + prop.name + ' — not paid in time — ' + cycleMonth
                });

                // Owns the taxesMissed counter + forced sale at 3.
                inventoryService.recordMissedTaxPayment(prop.id);

                // Mirror the autopay path: score penalty, foreclosure or miss event.
                var graceMissedCount = prop.taxesMissed || 1;

                if (graceMissedCount >= 3) {
                    results.forcedSales.push({ propertyId: prop.id, name: prop.name });
                    this._adjustScore(-25, 'Tax foreclosure: ' + prop.name);
                    this.eventBus.emit('inventory.taxForeclosure', {
                        propertyId: prop.id,
                        property: prop
                    });
                } else {
                    if (graceMissedCount === 1) {
                        this._adjustScore(-5, 'Tax delinquency warning: ' + prop.name);
                    } else if (graceMissedCount === 2) {
                        this._adjustScore(-10, 'Tax delinquency penalty: ' + prop.name);
                    }

                    results.delinquent.push({
                        propertyId: prop.id,
                        name: prop.name,
                        missedCount: graceMissedCount,
                        monthlyTax: prop.monthlyTax
                    });

                    this.eventBus.emit('finance.paymentMissed', {
                        type: 'property-tax',
                        propertyId: prop.id,
                        propertyName: prop.name,
                        amount: prop.monthlyTax,
                        available: checking ? checking.balance : 0,
                        missedCount: graceMissedCount,
                        lateFee: taxFee,
                        reason: 'grace-expired'
                    });
                }
            }
            continue;
        }

        // ---- TAX AUTOPAY ON — existing behavior ----
        if (checking.balance >= prop.monthlyTax) {
            // Pay the tax — direct balance manipulation (same pattern as CC/loan payments)
            checking.balance = Math.round((checking.balance - prop.monthlyTax) * 100) / 100;

            this._addTransaction({
                type: 'property-tax',
                account: 'checking',
                amount: -prop.monthlyTax,
                description: 'Property tax: ' + prop.name + ' — ' + cycleMonth
            });

            this.eventBus.emit('finance.accountUpdated', {
                account: 'checking',
                newBalance: checking.balance
            });

            // Record in inventory — tracks totalTaxPaid and resets taxesMissed
            // (async but fire-and-forget — balance already updated synchronously)
            inventoryService.recordTaxPayment(prop.id, prop.monthlyTax);

            // Bill hub: stamp settled for this month.
            prop.taxPaymentStatus = 'paid';
            prop.taxLastPaidMonth = cycleMonth;
            prop.taxDueSince = null;
            inventoryService.updateItem('properties', prop.id, {
                taxPaymentStatus: 'paid',
                taxLastPaidMonth: cycleMonth,
                taxDueSince: null
            });

            results.totalTaxPaid += prop.monthlyTax;
            results.processed++;

        } else {
            // Tax payment failed — insufficient funds
            this._addTransaction({
                type: 'property-tax-missed',
                account: 'checking',
                amount: 0,
                description: 'MISSED property tax: ' + prop.name + ' ($' + prop.monthlyTax.toFixed(2) + ') — insufficient funds — ' + cycleMonth
            });

            // Record missed payment in inventory (handles taxesMissed counter + forced sale at 3)
            // The method is async but updates in-memory state immediately
            inventoryService.recordMissedTaxPayment(prop.id);

            // Read the missed count directly from the property (just updated in memory)
            var missedCount = prop.taxesMissed || 1;

            if (missedCount >= 3) {
                results.forcedSales.push({ propertyId: prop.id, name: prop.name });

                // Credit score penalty for foreclosure
                this._adjustScore(-25, 'Tax foreclosure: ' + prop.name);

                this.eventBus.emit('inventory.taxForeclosure', {
                    propertyId: prop.id,
                    property: prop
                });
            } else {
                results.delinquent.push({
                    propertyId: prop.id,
                    name: prop.name,
                    missedCount: missedCount,
                    monthlyTax: prop.monthlyTax
                });

                // Graduated score penalty
                if (missedCount === 1) {
                    this._adjustScore(-5, 'Tax delinquency warning: ' + prop.name);
                } else if (missedCount === 2) {
                    this._adjustScore(-10, 'Tax delinquency penalty: ' + prop.name);
                }

                this.eventBus.emit('finance.paymentMissed', {
                    type: 'property-tax',
                    propertyId: prop.id,
                    propertyName: prop.name,
                    amount: prop.monthlyTax,
                    available: checking.balance,
                    missedCount: missedCount
                });
            }
        }
    }

    return results;
};

// =================================
// VEHICLE INSURANCE PROCESSING
// =================================

/**
 * Process monthly vehicle insurance for all owned/financed vehicles.
 * Called by _runSingleCycle at step 6.5.
 * Leased vehicles are exempt (insurance baked into lease payment).
 * 3 consecutive missed insurance payments → vehicle impounded.
 * @param {string} cycleMonth — 'YYYY-MM'
 * @returns {object} — insurance processing results
 */
FinanceService.prototype._processVehicleInsurance = function(cycleMonth) {
    if (typeof elxaOS === 'undefined' || !elxaOS.inventoryService) {
        return { processed: 0, totalPaid: 0, missed: 0, delinquent: [], impounded: [] };
    }

    var inventoryService = elxaOS.inventoryService;
    if (!inventoryService._ready) {
        return { processed: 0, totalPaid: 0, missed: 0, delinquent: [], impounded: [] };
    }

    var insuredVehicles = inventoryService.getOwnedVehicles();
    var results = {
        processed: 0,
        totalPaid: 0,
        missed: 0,
        delinquent: [],
        impounded: []
    };

    var checking = this._data.accounts.checking;
    if (!checking) return results;

    for (var i = 0; i < insuredVehicles.length; i++) {
        var vehicle = insuredVehicles[i];
        var rate = vehicle.insuranceRate || 0;
        if (rate <= 0) continue;

        var currentVal = vehicle.currentValue || vehicle.purchasePrice || 0;
        var insuranceCost = Math.round(currentVal * rate * 100) / 100;
        if (insuranceCost < 0.01) continue;

        if (checking.balance >= insuranceCost) {
            // Pay insurance
            checking.balance = Math.round((checking.balance - insuranceCost) * 100) / 100;

            this._addTransaction({
                type: 'vehicle-insurance',
                account: 'checking',
                amount: -insuranceCost,
                description: 'Vehicle insurance: ' + vehicle.name + ' — ' + cycleMonth
            });

            this.eventBus.emit('finance.accountUpdated', {
                account: 'checking',
                newBalance: checking.balance
            });

            inventoryService.recordInsurancePayment(vehicle.id, insuranceCost);
            results.totalPaid += insuranceCost;
            results.processed++;

        } else {
            // Missed insurance payment
            this._addTransaction({
                type: 'vehicle-insurance-missed',
                account: 'checking',
                amount: 0,
                description: 'MISSED vehicle insurance: ' + vehicle.name + ' ($' + insuranceCost.toFixed(2) + ') — insufficient funds — ' + cycleMonth
            });

            var missedCount = vehicle.insuranceMissed || 0;
            missedCount++;

            if (missedCount >= 3) {
                // Impound — inventoryService handles the removal + event
                inventoryService.recordMissedInsurancePayment(vehicle.id);
                results.impounded.push({ vehicleId: vehicle.id, name: vehicle.name });
                this._adjustScore(-25, 'Vehicle impounded: ' + vehicle.name);
            } else {
                inventoryService.recordMissedInsurancePayment(vehicle.id);
                results.delinquent.push({
                    vehicleId: vehicle.id,
                    name: vehicle.name,
                    missedCount: missedCount,
                    insuranceCost: insuranceCost
                });

                // Graduated score penalty
                if (missedCount === 1) {
                    this._adjustScore(-5, 'Insurance delinquency warning: ' + vehicle.name);
                } else if (missedCount === 2) {
                    this._adjustScore(-10, 'Insurance delinquency penalty: ' + vehicle.name);
                }

                this.eventBus.emit('finance.paymentMissed', {
                    type: 'vehicle-insurance',
                    vehicleId: vehicle.id,
                    vehicleName: vehicle.name,
                    amount: insuranceCost,
                    available: checking.balance,
                    missedCount: missedCount
                });
            }

            results.missed++;
        }
    }

    return results;
};

// =================================
// VEHICLE DEPRECIATION PROCESSING
// =================================

/**
 * Apply monthly depreciation to all owned/financed vehicles.
 * Called by _runSingleCycle at step 6.75.
 * Compound depreciation: newValue = currentValue * (1 - depreciationRate)
 * Floor at 20% of purchase price.
 * Leased vehicles also depreciate (affects return/sell value).
 * @param {string} cycleMonth — 'YYYY-MM'
 * @returns {object} — depreciation processing results
 */
FinanceService.prototype._processVehicleDepreciation = function(cycleMonth) {
    if (typeof elxaOS === 'undefined' || !elxaOS.inventoryService) {
        return { processed: 0, totalDepreciation: 0 };
    }

    var inventoryService = elxaOS.inventoryService;
    if (!inventoryService._ready) {
        return { processed: 0, totalDepreciation: 0 };
    }

    // All vehicles depreciate (owned, financed, AND leased)
    var allVehicles = inventoryService.getVehicles();
    var results = { processed: 0, totalDepreciation: 0 };

    for (var i = 0; i < allVehicles.length; i++) {
        var vehicle = allVehicles[i];
        var rate = vehicle.depreciationRate || 0;
        if (rate <= 0) continue;

        var currentVal = vehicle.currentValue || vehicle.purchasePrice || 0;
        var purchasePrice = vehicle.purchasePrice || 0;
        var floor = purchasePrice * 0.20;

        // Already at floor — skip
        if (currentVal <= floor) continue;

        var newValue = currentVal * (1 - rate);
        newValue = Math.max(Math.round(newValue * 100) / 100, floor);
        var lost = currentVal - newValue;

        if (lost < 0.01) continue;

        inventoryService.applyDepreciation(vehicle.id, newValue);
        results.totalDepreciation += lost;
        results.processed++;
    }

    return results;
};
