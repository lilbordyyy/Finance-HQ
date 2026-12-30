(() => {
  'use strict';

  const DONUT_RADIUS = 78;
  const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
  const MAX_AMOUNT = 10000000;
  const MAX_ACTIVITY_ITEMS = 5;

  const ACCOUNT_ORDER = ['bank', 'savings', 'bkash', 'wallet'];

  const ACCOUNT_NAMES = {
    bank: 'Bank',
    savings: 'Savings',
    bkash: 'bKash',
    wallet: 'Wallet',
  };

  const CATEGORY_ORDER = [
    { key: 'transport', label: 'Transport' },
    { key: 'food', label: 'Food' },
    { key: 'bills', label: 'Bills & Mobile' },
    { key: 'shopping', label: 'Shopping' },
    { key: 'fees', label: 'bKash Fees' },
    { key: 'other', label: 'Other' },
  ];

  const CATEGORY_LABELS = CATEGORY_ORDER.reduce((map, item) => {
    map[item.key] = item.label;
    return map;
  }, {});

  const BKASH_FEE_PRESETS = {
    '0': { label: 'No fee (0%)', rate: 0 },
    '1.85': { label: '1.85% Agent', rate: 1.85 },
    '1.49': { label: '1.49% ATM / Priyo', rate: 1.49 },
  };

  function roundBdt(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num === 0) return 0;
    const sign = num < 0 ? -1 : 1;
    const abs = Math.abs(num);
    if (abs < 1e-12) return 0;
    if (abs >= 1e15) return num;
    const [mantissa, exp = '0'] = abs.toExponential(14).split('e');
    const scaled = Number(mantissa + 'e' + (Number(exp) + 2));
    return (sign * Math.round(scaled)) / 100 || 0;
  }

  function formatBdt(amount) {
    const rounded = roundBdt(amount);
    const abs = Math.abs(rounded);
    const isWhole = Math.abs(abs - Math.round(abs)) < 0.005;
    const formatted = abs.toLocaleString('en-US', {
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: 2,
    });
    return (rounded < 0 ? '-৳' : '৳') + formatted;
  }

  function createInitialState() {
    return {
      accounts: {
        bank: 15500,
        savings: 6000,
        bkash: 4530,
        wallet: 1450,
      },
      goals: {
        bank: 25000,
        savings: 10000,
        bkash: 10000,
        wallet: 5000,
      },
      cashIn: 9500,
      cashOut: 750,
      expenses: {
        transport: 250,
        food: 320,
        bills: 180,
        shopping: 0,
        fees: 0,
        other: 0,
      },
      activity: [],
    };
  }

  function cloneState(state) {
    return {
      accounts: Object.assign({}, state.accounts),
      goals: Object.assign({}, state.goals),
      cashIn: roundBdt(state.cashIn),
      cashOut: roundBdt(state.cashOut),
      expenses: Object.assign({}, state.expenses),
      activity: Array.isArray(state.activity) ? state.activity.slice() : [],
    };
  }

  function resetState() {
    return createInitialState();
  }

  function calculateNetWorth(state) {
    const total = ACCOUNT_ORDER.reduce((sum, key) => sum + (Number(state.accounts[key]) || 0), 0);
    return roundBdt(total);
  }

  function calculateKpis(state) {
    return {
      netWorth: calculateNetWorth(state),
      cashIn: roundBdt(state.cashIn),
      cashOut: roundBdt(state.cashOut),
    };
  }

  function calculateGoalPercent(balance, goal) {
    const safeBalance = Number(balance);
    const safeGoal = Number(goal);
    if (!Number.isFinite(safeBalance) || !Number.isFinite(safeGoal) || safeGoal <= 0) {
      return 0;
    }
    return Math.min(100, Math.max(0, Math.round((safeBalance / safeGoal) * 100)));
  }

  function calculateBkashFee(amount, ratePercent) {
    const safeAmount = roundBdt(amount);
    const safeRate = Number(ratePercent);
    if (!Number.isFinite(safeAmount) || safeAmount <= 0 || !Number.isFinite(safeRate) || safeRate <= 0) {
      return 0;
    }
    return roundBdt((safeAmount * safeRate) / 100);
  }

  function validateAmount(rawAmount) {
    const amount = roundBdt(rawAmount);
    if (!Number.isFinite(Number(rawAmount)) || amount <= 0) {
      return { valid: false, amount: 0, error: 'Enter an amount greater than zero.' };
    }
    if (amount > MAX_AMOUNT) {
      return { valid: false, amount: 0, error: 'Enter an amount up to ' + formatBdt(MAX_AMOUNT) + '.' };
    }
    return { valid: true, amount, error: '' };
  }

  function prependActivity(list, entry) {
    return [entry].concat(list).slice(0, MAX_ACTIVITY_ITEMS);
  }

  function applyIncome(state, account, rawAmount) {
    const next = cloneState(state);
    const amountCheck = validateAmount(rawAmount);
    if (!amountCheck.valid) {
      return { valid: false, state: next, error: amountCheck.error };
    }
    if (!Object.prototype.hasOwnProperty.call(next.accounts, account)) {
      return { valid: false, state: next, error: 'Pick a valid account.' };
    }

    const amount = amountCheck.amount;
    next.accounts[account] = roundBdt(next.accounts[account] + amount);
    next.cashIn = roundBdt(next.cashIn + amount);
    const summary = '+' + formatBdt(amount) + ' income to ' + ACCOUNT_NAMES[account];
    next.activity = prependActivity(next.activity, { kind: 'income', text: summary });

    return { valid: true, state: next, error: '', summary };
  }

  function applyExpense(state, account, category, rawAmount, feeRate = 0) {
    const next = cloneState(state);
    const amountCheck = validateAmount(rawAmount);
    if (!amountCheck.valid) {
      return { valid: false, state: next, fee: 0, error: amountCheck.error };
    }
    if (!Object.prototype.hasOwnProperty.call(next.accounts, account)) {
      return { valid: false, state: next, fee: 0, error: 'Pick a valid account.' };
    }
    const safeCategory = Object.prototype.hasOwnProperty.call(next.expenses, category) ? category : 'other';

    const amount = amountCheck.amount;
    const fee = account === 'bkash' ? calculateBkashFee(amount, feeRate) : 0;
    const totalOut = roundBdt(amount + fee);

    if (next.accounts[account] < totalOut) {
      return {
        valid: false,
        state: next,
        fee: 0,
        error: 'Not enough funds in ' + ACCOUNT_NAMES[account] + ' (available ' + formatBdt(next.accounts[account]) + ').',
      };
    }

    next.accounts[account] = roundBdt(next.accounts[account] - totalOut);
    next.cashOut = roundBdt(next.cashOut + totalOut);
    next.expenses[safeCategory] = roundBdt(next.expenses[safeCategory] + amount);
    if (fee > 0) {
      next.expenses.fees = roundBdt(next.expenses.fees + fee);
    }

    const feeNote = fee > 0 ? ' + ' + formatBdt(fee) + ' bKash fee' : '';
    const summary = '-' + formatBdt(amount) + ' ' + CATEGORY_LABELS[safeCategory] + ' from ' + ACCOUNT_NAMES[account] + feeNote;
    next.activity = prependActivity(next.activity, { kind: 'expense', text: summary });

    return { valid: true, state: next, fee, error: '', summary };
  }

  function applyTransfer(state, fromAccount, toAccount, rawAmount, feeRate = 0) {
    const next = cloneState(state);
    const amountCheck = validateAmount(rawAmount);
    if (!amountCheck.valid) {
      return { valid: false, state: next, fee: 0, error: amountCheck.error };
    }
    if (
      !Object.prototype.hasOwnProperty.call(next.accounts, fromAccount) ||
      !Object.prototype.hasOwnProperty.call(next.accounts, toAccount)
    ) {
      return { valid: false, state: next, fee: 0, error: 'Pick valid source and destination accounts.' };
    }
    if (fromAccount === toAccount) {
      return { valid: false, state: next, fee: 0, error: 'Pick two different accounts for a transfer.' };
    }

    const amount = amountCheck.amount;
    const fee = fromAccount === 'bkash' ? calculateBkashFee(amount, feeRate) : 0;
    const totalDebit = roundBdt(amount + fee);

    if (next.accounts[fromAccount] < totalDebit) {
      return {
        valid: false,
        state: next,
        fee: 0,
        error: 'Not enough funds in ' + ACCOUNT_NAMES[fromAccount] + ' (available ' + formatBdt(next.accounts[fromAccount]) + ').',
      };
    }

    next.accounts[fromAccount] = roundBdt(next.accounts[fromAccount] - totalDebit);
    next.accounts[toAccount] = roundBdt(next.accounts[toAccount] + amount);

    if (fee > 0) {
      next.cashOut = roundBdt(next.cashOut + fee);
      next.expenses.fees = roundBdt(next.expenses.fees + fee);
    }

    const feeNote = fee > 0 ? ' (fee ' + formatBdt(fee) + ')' : '';
    const summary = formatBdt(amount) + ' transfer ' + ACCOUNT_NAMES[fromAccount] + ' to ' + ACCOUNT_NAMES[toAccount] + feeNote;
    next.activity = prependActivity(next.activity, { kind: 'transfer', text: summary });

    return { valid: true, state: next, fee, error: '', summary };
  }

  function computeDonutSlices(expenses) {
    const total = roundBdt(
      CATEGORY_ORDER.reduce((sum, item) => sum + Math.max(0, Number(expenses[item.key]) || 0), 0)
    );
    let offset = 0;
    const slices = CATEGORY_ORDER.map((item) => {
      const value = roundBdt(Math.max(0, Number(expenses[item.key]) || 0));
      const fraction = total > 0 ? value / total : 0;
      const length = fraction * DONUT_CIRCUMFERENCE;
      const slice = {
        key: item.key,
        label: item.label,
        value,
        percent: total > 0 ? Math.round(fraction * 100) : 0,
        dasharray: length.toFixed(2) + ' ' + DONUT_CIRCUMFERENCE.toFixed(2),
        dashoffset: (-offset).toFixed(2),
      };
      offset += length;
      return slice;
    });
    return { total, slices };
  }

  function initDemo(doc) {
    const rootDoc = doc || (typeof document !== 'undefined' ? document : null);
    if (!rootDoc) return null;

    const app = rootDoc.getElementById('demo-app');
    if (!app) return null;

    let state = createInitialState();
    let activeType = null;
    let lastActionButton = null;

    const status = rootDoc.getElementById('demo-status');
    const editor = rootDoc.getElementById('demo-editor');
    const editorTitle = rootDoc.getElementById('demo-editor-title');
    const amountInput = rootDoc.getElementById('demo-amount');
    const accountLabel = rootDoc.getElementById('demo-account-label');
    const accountSelect = rootDoc.getElementById('demo-account');
    const destinationField = rootDoc.getElementById('demo-destination-field');
    const destinationSelect = rootDoc.getElementById('demo-destination');
    const categoryField = rootDoc.getElementById('demo-category-field');
    const categorySelect = rootDoc.getElementById('demo-category');
    const feeField = rootDoc.getElementById('demo-fee-field');
    const feeSelect = rootDoc.getElementById('demo-fee');
    const feePreview = rootDoc.getElementById('demo-fee-preview');
    const submitBtn = rootDoc.getElementById('demo-submit');
    const cancelBtn = rootDoc.getElementById('demo-cancel');
    const resetBtn = rootDoc.getElementById('demo-reset');
    const netWorthEl = rootDoc.getElementById('demo-net-worth');
    const cashInEl = rootDoc.getElementById('demo-cash-in');
    const cashOutEl = rootDoc.getElementById('demo-cash-out');
    const cardsEl = rootDoc.getElementById('demo-account-cards');
    const chartTotalEl = rootDoc.getElementById('demo-chart-total');
    const chartLegendEl = rootDoc.getElementById('demo-chart-legend');
    const chartDescEl = rootDoc.getElementById('demo-chart-desc');
    const activityListEl = rootDoc.getElementById('demo-activity-list');

    if (
      !editor || !editorTitle || !amountInput || !accountSelect ||
      !destinationField || !destinationSelect || !categoryField ||
      !categorySelect || !feeField || !feeSelect || !submitBtn ||
      !cancelBtn || !resetBtn || !netWorthEl || !cashInEl || !cashOutEl ||
      !cardsEl || !chartTotalEl || !chartLegendEl
    ) {
      return null;
    }

    const actionButtons = Array.from(app.querySelectorAll('[data-demo-action]'));
    const initialAccountLabel = accountLabel ? accountLabel.textContent : 'Account';

    function localizedText(key, fallback, values = {}) {
      let text = app.dataset && app.dataset[key] ? app.dataset[key] : fallback;
      Object.keys(values).forEach((name) => {
        text = text.split('{' + name + '}').join(String(values[name]));
      });
      return text;
    }

    function optionLabel(select, value, fallback) {
      const option = Array.from(select.options || []).find((item) => item.value === value);
      return option ? option.textContent : fallback;
    }

    function accountName(key) {
      return optionLabel(accountSelect, key, ACCOUNT_NAMES[key] || key);
    }

    function categoryName(key) {
      return optionLabel(categorySelect, key, CATEGORY_LABELS[key] || key);
    }

    function localizedError(error) {
      if (error === 'Enter an amount greater than zero.') {
        return localizedText('labelErrorAmount', error);
      }
      if (error.startsWith('Enter an amount up to ')) {
        return localizedText('labelErrorAmountMax', error, { amount: formatBdt(MAX_AMOUNT) });
      }
      if (error === 'Pick a valid account.') {
        return localizedText('labelErrorAccount', error);
      }
      if (error === 'Pick valid source and destination accounts.') {
        return localizedText('labelErrorTransferAccounts', error);
      }
      if (error === 'Pick two different accounts for a transfer.') {
        return localizedText('labelErrorTransferSame', error);
      }
      if (error.startsWith('Not enough funds in ')) {
        const key = accountSelect.value;
        return localizedText('labelErrorFunds', error, {
          account: accountName(key),
          amount: formatBdt(state.accounts[key]),
        });
      }
      return error;
    }

    function activitySummary(result) {
      const amount = formatBdt(amountInput.value);
      if (activeType === 'income') {
        return localizedText('labelActivityIncome', result.summary, {
          amount,
          account: accountName(accountSelect.value),
        });
      }
      if (activeType === 'expense') {
        const fee = result.fee > 0
          ? localizedText('labelFeeNote', ' + ' + formatBdt(result.fee) + ' bKash fee', { amount: formatBdt(result.fee) })
          : '';
        return localizedText('labelActivityExpense', result.summary, {
          amount,
          category: categoryName(categorySelect.value),
          account: accountName(accountSelect.value),
          fee,
        });
      }
      const fee = result.fee > 0
        ? localizedText('labelTransferFee', ' (fee ' + formatBdt(result.fee) + ')', { amount: formatBdt(result.fee) })
        : '';
      return localizedText('labelActivityTransfer', result.summary, {
        amount,
        from: accountName(accountSelect.value),
        to: accountName(destinationSelect.value),
        fee,
      });
    }

    function setStatus(message, isError = false) {
      if (!status) return;
      status.textContent = message;
      if (status.classList) {
        if (isError) {
          status.classList.add('is-error');
        } else {
          status.classList.remove('is-error');
        }
      }
    }

    function syncActionPressed() {
      actionButtons.forEach((btn) => {
        const isActive = btn.getAttribute('data-demo-action') === activeType;
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    }

    function syncFeeControls() {
      const supportsFee = (activeType === 'transfer' || activeType === 'expense') && accountSelect.value === 'bkash';
      feeField.hidden = !supportsFee;
      if (!supportsFee) {
        feeSelect.value = '0';
      }
      if (!feePreview) return;
      if (!supportsFee) {
        feePreview.hidden = true;
        feePreview.textContent = '';
        return;
      }
      const amount = roundBdt(amountInput.value);
      const rate = Number(feeSelect.value) || 0;
      if (amount > 0 && amount <= MAX_AMOUNT && rate > 0) {
        const fee = calculateBkashFee(amount, rate);
        feePreview.hidden = false;
        feePreview.textContent = localizedText('labelFeePreview', 'bKash fee: ' + formatBdt(fee) + ' · Total from bKash: ' + formatBdt(amount + fee), {
          fee: formatBdt(fee),
          total: formatBdt(amount + fee),
        });
      } else {
        feePreview.hidden = true;
        feePreview.textContent = '';
      }
    }

    function openEditor(type, triggerBtn) {
      if (activeType === type && !editor.hidden) {
        closeEditor(false);
        return;
      }
      activeType = type;
      lastActionButton = triggerBtn || null;
      const titles = {
        income: localizedText('labelTitleIncome', 'Add Income'),
        expense: localizedText('labelTitleExpense', 'Add Expense'),
        transfer: localizedText('labelTitleTransfer', 'New Transfer'),
      };
      const submitLabels = {
        income: localizedText('labelSubmitIncome', 'Add Income'),
        expense: localizedText('labelSubmitExpense', 'Add Expense'),
        transfer: localizedText('labelSubmitTransfer', 'Log Transfer'),
      };

      editorTitle.textContent = titles[type] || 'Quick Add';
      submitBtn.textContent = submitLabels[type] || 'Add';
      if (accountLabel) {
        accountLabel.textContent = type === 'transfer'
          ? localizedText('labelFromAccount', 'From account')
          : initialAccountLabel;
      }
      destinationField.hidden = type !== 'transfer';
      categoryField.hidden = type !== 'expense';

      if (type === 'income') {
        accountSelect.value = 'bank';
        amountInput.value = '2000';
      } else if (type === 'expense') {
        accountSelect.value = 'wallet';
        categorySelect.value = 'food';
        amountInput.value = '300';
      } else if (type === 'transfer') {
        accountSelect.value = 'bkash';
        destinationSelect.value = 'wallet';
        amountInput.value = '1000';
      }

      feeSelect.value = '0';
      editor.hidden = false;
      syncActionPressed();
      syncFeeControls();
      if (typeof amountInput.focus === 'function') {
        amountInput.focus();
      }
    }

    function closeEditor(restoreFocus = false) {
      if (editor.hidden && activeType === null) return;
      activeType = null;
      editor.hidden = true;
      syncActionPressed();
      if (feePreview) {
        feePreview.hidden = true;
        feePreview.textContent = '';
      }
      if (restoreFocus && lastActionButton && typeof lastActionButton.focus === 'function') {
        lastActionButton.focus();
      }
    }

    function render() {
      const kpis = calculateKpis(state);
      netWorthEl.textContent = formatBdt(kpis.netWorth);
      cashInEl.textContent = formatBdt(kpis.cashIn);
      cashOutEl.textContent = formatBdt(kpis.cashOut);

      cardsEl.textContent = '';
      ACCOUNT_ORDER.forEach((key) => {
        const balanceVal = state.accounts[key];
        const goalVal = state.goals[key];
        const pct = calculateGoalPercent(balanceVal, goalVal);

        const card = rootDoc.createElement('article');
        card.className = 'demo-account-card';

        const header = rootDoc.createElement('div');
        header.className = 'demo-account-head';

        const name = rootDoc.createElement('strong');
        name.textContent = accountName(key);

        const goalTag = rootDoc.createElement('span');
        goalTag.className = 'demo-account-goal';
        goalTag.textContent = localizedText('labelGoal', 'Goal {amount}', { amount: formatBdt(goalVal) });

        header.appendChild(name);
        header.appendChild(goalTag);

        const meta = rootDoc.createElement('div');
        meta.className = 'demo-account-meta';

        const balance = rootDoc.createElement('span');
        balance.className = 'demo-account-balance';
        balance.textContent = formatBdt(balanceVal);

        const percent = rootDoc.createElement('span');
        percent.className = 'demo-account-pct';
        percent.textContent = pct + '%';

        meta.appendChild(balance);
        meta.appendChild(percent);

        const progress = rootDoc.createElement('progress');
        progress.className = 'demo-progress';
        progress.max = 100;
        progress.value = pct;
        progress.setAttribute('max', '100');
        progress.setAttribute('value', String(pct));
        progress.setAttribute('aria-label', localizedText('labelProgress', '{account} goal progress', { account: accountName(key) }));

        card.appendChild(header);
        card.appendChild(meta);
        card.appendChild(progress);
        cardsEl.appendChild(card);
      });

      const donut = computeDonutSlices(state.expenses);
      chartTotalEl.textContent = formatBdt(donut.total);
      chartLegendEl.textContent = '';

      donut.slices.forEach((slice) => {
        const circle = rootDoc.getElementById('demo-slice-' + slice.key);
        if (circle) {
          circle.setAttribute('stroke-dasharray', slice.dasharray);
          circle.setAttribute('stroke-dashoffset', slice.dashoffset);
        }

        if (slice.value <= 0) return;

        const item = rootDoc.createElement('li');
        const dot = rootDoc.createElement('span');
        dot.className = 'demo-legend-dot';
        dot.setAttribute('aria-hidden', 'true');
        dot.setAttribute('data-category', slice.key);

        const label = rootDoc.createElement('span');
        label.textContent = categoryName(slice.key) + ' · ' + formatBdt(slice.value) + ' (' + slice.percent + '%)';

        item.appendChild(dot);
        item.appendChild(label);
        chartLegendEl.appendChild(item);
      });

      if (chartDescEl) {
        const activeSummaries = donut.slices
          .filter((slice) => slice.value > 0)
          .map((slice) => categoryName(slice.key) + ' ' + formatBdt(slice.value));
        chartDescEl.textContent = activeSummaries.length > 0
          ? localizedText('labelChartDescription', 'Expenses by category: {items}.', { items: activeSummaries.join(', ') })
          : localizedText('labelChartEmpty', 'No expenses logged.');
      }

      if (activityListEl) {
        activityListEl.textContent = '';
        if (state.activity.length === 0) {
          const empty = rootDoc.createElement('li');
          empty.className = 'demo-activity-empty';
          empty.textContent = localizedText('labelEmptyActivity', 'Sample data loaded. Pick a Quick Add button above to test live updates.');
          activityListEl.appendChild(empty);
        } else {
          state.activity.forEach((entry) => {
            const li = rootDoc.createElement('li');
            li.className = 'demo-activity-item demo-activity-' + entry.kind;
            li.textContent = entry.text;
            activityListEl.appendChild(li);
          });
        }
      }
    }

    function handleSubmit() {
      if (!activeType) return;
      let result;

      if (activeType === 'income') {
        result = applyIncome(state, accountSelect.value, amountInput.value);
      } else if (activeType === 'expense') {
        const rate = accountSelect.value === 'bkash' ? Number(feeSelect.value) : 0;
        result = applyExpense(state, accountSelect.value, categorySelect.value, amountInput.value, rate);
      } else if (activeType === 'transfer') {
        const rate = accountSelect.value === 'bkash' ? Number(feeSelect.value) : 0;
        result = applyTransfer(state, accountSelect.value, destinationSelect.value, amountInput.value, rate);
      } else {
        return;
      }

      if (!result.valid) {
        setStatus(localizedError(result.error), true);
        return;
      }

      const summary = activitySummary(result);
      state = result.state;
      if (state.activity.length > 0) {
        state.activity[0] = Object.assign({}, state.activity[0], { text: summary });
      }
      closeEditor(true);
      render();
      setStatus(localizedText('labelStatusLogged', 'Logged: {summary}.', { summary }), false);
    }

    actionButtons.forEach((btn) => {
      btn.addEventListener('click', () => openEditor(btn.getAttribute('data-demo-action'), btn));
    });

    accountSelect.addEventListener('change', syncFeeControls);
    feeSelect.addEventListener('change', syncFeeControls);
    amountInput.addEventListener('input', syncFeeControls);

    amountInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        handleSubmit();
      } else if (e.key === 'Escape') {
        closeEditor(true);
      }
    });

    editor.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeEditor(true);
      }
    });

    submitBtn.addEventListener('click', handleSubmit);
    cancelBtn.addEventListener('click', () => closeEditor(true));

    resetBtn.addEventListener('click', () => {
      state = createInitialState();
      closeEditor(false);
      render();
      setStatus(localizedText('labelStatusReset', 'Sample data reset.'), false);
    });

    render();
    setStatus(localizedText('labelStatusReady', 'Sample data is ready.'), false);
    return {
      getState: () => cloneState(state),
    };
  }

  const api = {
    DONUT_RADIUS,
    DONUT_CIRCUMFERENCE,
    ACCOUNT_ORDER,
    ACCOUNT_NAMES,
    CATEGORY_ORDER,
    CATEGORY_LABELS,
    BKASH_FEE_PRESETS,
    roundBdt,
    formatBdt,
    createInitialState,
    resetState,
    calculateNetWorth,
    calculateKpis,
    calculateGoalPercent,
    calculateBkashFee,
    applyIncome,
    applyExpense,
    applyTransfer,
    computeDonutSlices,
    initDemo,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => initDemo(document));
    } else {
      initDemo(document);
    }
  }
})();
