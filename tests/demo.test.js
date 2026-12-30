const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Demo = require('../demo.js');
const DEMO_SOURCE = fs.readFileSync(path.resolve(__dirname, '..', 'demo.js'), 'utf8');

class MockClassList {
  constructor() {
    this.values = new Set();
  }

  add(value) {
    this.values.add(value);
  }

  remove(value) {
    this.values.delete(value);
  }

  contains(value) {
    return this.values.has(value);
  }
}

class MockElement {
  constructor(tag = 'div', id = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.className = '';
    this.value = '';
    this.hidden = false;
    this.max = 0;
    this.attributes = new Map();
    this.listeners = new Map();
    this.children = [];
    this.dataset = {};
    this.options = [];
    this.classList = new MockClassList();
    this.focusCount = 0;
    this._textContent = '';
  }

  get textContent() {
    return this._textContent;
  }

  set textContent(val) {
    this._textContent = String(val);
    if (val === '') {
      this.children = [];
    }
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type).push(listener);
  }

  dispatch(type, event = {}) {
    for (const listener of this.listeners.get(type) || []) {
      listener({ target: this, preventDefault() {}, ...event });
    }
  }

  focus() {
    this.focusCount += 1;
  }
}

function createDomFixture(bangla = false) {
  const byId = {};
  const make = (id, tag = 'div') => {
    const el = new MockElement(tag, id);
    byId[id] = el;
    return el;
  };

  const app = make('demo-app');
  const incomeBtn = new MockElement('button');
  incomeBtn.setAttribute('data-demo-action', 'income');
  const expenseBtn = new MockElement('button');
  expenseBtn.setAttribute('data-demo-action', 'expense');
  const transferBtn = new MockElement('button');
  transferBtn.setAttribute('data-demo-action', 'transfer');
  app.querySelectorAll = (selector) => (
    selector === '[data-demo-action]' ? [incomeBtn, expenseBtn, transferBtn] : []
  );

  const editor = make('demo-editor');
  editor.hidden = true;
  make('demo-editor-title', 'h3');
  const amountInput = make('demo-amount', 'input');
  make('demo-account-label', 'label');
  const accountSelect = make('demo-account', 'select');
  accountSelect.value = 'bank';
  const destinationField = make('demo-destination-field');
  destinationField.hidden = true;
  const destinationSelect = make('demo-destination', 'select');
  destinationSelect.value = 'wallet';
  const categoryField = make('demo-category-field');
  categoryField.hidden = true;
  const categorySelect = make('demo-category', 'select');
  categorySelect.value = 'food';
  const feeField = make('demo-fee-field');
  feeField.hidden = true;
  const feeSelect = make('demo-fee', 'select');
  feeSelect.value = '0';
  const feePreview = make('demo-fee-preview', 'p');
  feePreview.hidden = true;
  const submitBtn = make('demo-submit', 'button');
  const cancelBtn = make('demo-cancel', 'button');
  const resetBtn = make('demo-reset', 'button');
  const netWorthEl = make('demo-net-worth', 'strong');
  const cashInEl = make('demo-cash-in', 'strong');
  const cashOutEl = make('demo-cash-out', 'strong');
  const cardsEl = make('demo-account-cards');
  const chartTotalEl = make('demo-chart-total', 'strong');
  const chartLegendEl = make('demo-chart-legend', 'ul');
  const chartDescEl = make('demo-chart-desc', 'desc');
  const activityListEl = make('demo-activity-list', 'ul');
  const statusEl = make('demo-status', 'p');

  if (bangla) {
    Object.assign(app.dataset, {
      labelGoal: 'লক্ষ্য {amount}',
      labelProgress: '{account} লক্ষ্যের অগ্রগতি',
      labelChartDescription: 'ধরন অনুযায়ী খরচ: {items}।',
      labelChartEmpty: 'কোনো খরচ নেই।',
      labelEmptyActivity: 'নমুনা তথ্য তৈরি। পরিবর্তন দেখতে উপরের দ্রুত এন্ট্রির বোতাম চাপ দিন।',
      labelStatusReady: 'নমুনা তথ্য তৈরি।',
      labelStatusReset: 'নমুনা তথ্য মুছে দেওয়া হয়েছে।',
      labelStatusLogged: 'যোগ হয়েছে: {summary}।',
      labelFeePreview: 'bKash ফি: {fee} · bKash থেকে মোট: {total}',
      labelFromAccount: 'কোন অ্যাকাউন্ট থেকে',
      labelTitleIncome: 'আয় যোগ করুন',
      labelTitleExpense: 'খরচ যোগ করুন',
      labelTitleTransfer: 'নতুন ট্রান্সফার',
      labelSubmitIncome: 'আয় যোগ করুন',
      labelSubmitExpense: 'খরচ যোগ করুন',
      labelSubmitTransfer: 'ট্রান্সফার সংরক্ষণ',
      labelErrorAmount: 'শূন্যের বেশি পরিমাণ দিন।',
      labelErrorAmountMax: '{amount} পর্যন্ত পরিমাণ দিন।',
      labelErrorAccount: 'সঠিক অ্যাকাউন্ট বেছে নিন।',
      labelErrorTransferAccounts: 'ট্রান্সফারের জন্য আলাদা উৎস ও গন্তব্য বেছে নিন।',
      labelErrorTransferSame: 'ট্রান্সফারের জন্য দুটি আলাদা অ্যাকাউন্ট বেছে নিন।',
      labelErrorFunds: '{account}-এ পর্যাপ্ত টাকা নেই (বর্তমান {amount})।',
      labelActivityIncome: '+{amount} আয় {account} অ্যাকাউন্টে',
      labelActivityExpense: '-{amount} {category}, {account} থেকে{fee}',
      labelActivityTransfer: '{amount} ট্রান্সফার: {from} থেকে {to}{fee}',
      labelFeeNote: ' + {amount} bKash ফি',
      labelTransferFee: ' (ফি {amount})',
    });
    const accountOptions = [
      { value: 'bank', textContent: 'ব্যাংক' },
      { value: 'savings', textContent: 'সঞ্চয়' },
      { value: 'bkash', textContent: 'bKash' },
      { value: 'wallet', textContent: 'ওয়ালেট' },
    ];
    accountSelect.options = accountOptions;
    destinationSelect.options = accountOptions;
    categorySelect.options = [
      { value: 'food', textContent: 'খাবার' },
      { value: 'transport', textContent: 'যাতায়াত' },
      { value: 'bills', textContent: 'বিল ও মোবাইল' },
      { value: 'shopping', textContent: 'কেনাকাটা' },
      { value: 'fees', textContent: 'bKash ফি' },
      { value: 'other', textContent: 'অন্যান্য' },
    ];
    incomeBtn.textContent = '+ আয় যোগ করুন';
    expenseBtn.textContent = '+ খরচ যোগ করুন';
    transferBtn.textContent = '+ নতুন ট্রান্সফার';
  }

  for (const item of Demo.CATEGORY_ORDER) {
    make('demo-slice-' + item.key, 'circle');
  }

  const doc = {
    getElementById: (id) => byId[id] || null,
    createElement: (tag) => new MockElement(tag),
  };

  const controller = Demo.initDemo(doc);

  return {
    controller,
    byId,
    incomeBtn,
    expenseBtn,
    transferBtn,
    editor,
    amountInput,
    accountSelect,
    destinationField,
    destinationSelect,
    categoryField,
    categorySelect,
    feeField,
    feeSelect,
    feePreview,
    submitBtn,
    cancelBtn,
    resetBtn,
    netWorthEl,
    cashInEl,
    cashOutEl,
    cardsEl,
    chartTotalEl,
    chartLegendEl,
    chartDescEl,
    activityListEl,
    statusEl,
  };
}

test('initial sample state matches exact screenshot KPIs, accounts, and goal percentages', () => {
  const state = Demo.resetState();

  assert.deepEqual(Demo.calculateKpis(state), {
    netWorth: 27480,
    cashIn: 9500,
    cashOut: 750,
  });

  assert.equal(Demo.calculateGoalPercent(state.accounts.bank, state.goals.bank), 62);
  assert.equal(Demo.calculateGoalPercent(state.accounts.savings, state.goals.savings), 60);
  assert.equal(Demo.calculateGoalPercent(state.accounts.bkash, state.goals.bkash), 45);
  assert.equal(Demo.calculateGoalPercent(state.accounts.wallet, state.goals.wallet), 29);

  const donut = Demo.computeDonutSlices(state.expenses);
  assert.equal(donut.total, 750);
  assert.equal(Demo.formatBdt(27480), '৳27,480');
  assert.equal(Demo.formatBdt(18.5), '৳18.50');
  assert.equal(Demo.formatBdt(-550), '-৳550');
});

test('income and expense update KPIs, account balances, and category totals cleanly', () => {
  let state = Demo.resetState();

  const inc = Demo.applyIncome(state, 'bank', 2500);
  assert.equal(inc.valid, true);
  state = inc.state;
  assert.equal(state.accounts.bank, 18000);
  assert.deepEqual(Demo.calculateKpis(state), {
    netWorth: 29980,
    cashIn: 12000,
    cashOut: 750,
  });

  const exp = Demo.applyExpense(state, 'wallet', 'food', 450, 0);
  assert.equal(exp.valid, true);
  assert.equal(exp.fee, 0);
  state = exp.state;
  assert.equal(state.accounts.wallet, 1000);
  assert.equal(state.expenses.food, 770);
  assert.deepEqual(Demo.calculateKpis(state), {
    netWorth: 29530,
    cashIn: 12000,
    cashOut: 1200,
  });
});

test('bKash fee presets compute exact BDT cash-out fees (1.85% Agent, 1.49% ATM/Priyo)', () => {
  assert.equal(Demo.calculateBkashFee(1000, 1.85), 18.5);
  assert.equal(Demo.calculateBkashFee(1000, 1.49), 14.9);
  assert.equal(Demo.calculateBkashFee(2000, 1.85), 37);
  assert.equal(Demo.calculateBkashFee(450, 1.85), 8.33);
  assert.equal(Demo.calculateBkashFee(1350, 1.49), 20.12);
  assert.equal(Demo.calculateBkashFee(2550, 1.49), 38);
  assert.equal(Demo.calculateBkashFee(1000, 0), 0);
  assert.equal(Demo.calculateBkashFee(-100, 1.85), 0);
  assert.equal(Demo.roundBdt(35.855), 35.86);
  assert.equal(Demo.roundBdt(-1.005), -1.01);
  assert.equal(Object.is(Demo.roundBdt(-0.001), 0), true);
});

test('zero-fee transfer conserves Net Worth and leaves Cash In and Cash Out unchanged', () => {
  const state = Demo.resetState();
  const kpisBefore = Demo.calculateKpis(state);

  const result = Demo.applyTransfer(state, 'bank', 'bkash', 2000, 0);

  assert.equal(result.valid, true);
  assert.equal(result.fee, 0);
  assert.equal(result.state.accounts.bank, 13500);
  assert.equal(result.state.accounts.bkash, 6530);
  assert.deepEqual(Demo.calculateKpis(result.state), kpisBefore);
});

test('bKash cash-out transfer conserves principal, deducts only fee from Net Worth, and logs fee slice', () => {
  const state = Demo.resetState();

  const agentTransfer = Demo.applyTransfer(state, 'bkash', 'wallet', 1000, 1.85);
  assert.equal(agentTransfer.valid, true);
  assert.equal(agentTransfer.fee, 18.5);
  assert.equal(agentTransfer.state.accounts.bkash, 3511.5);
  assert.equal(agentTransfer.state.accounts.wallet, 2450);
  assert.deepEqual(Demo.calculateKpis(agentTransfer.state), {
    netWorth: 27461.5,
    cashIn: 9500,
    cashOut: 768.5,
  });
  assert.equal(agentTransfer.state.expenses.fees, 18.5);
  assert.equal(Demo.computeDonutSlices(agentTransfer.state.expenses).total, 768.5);

  const priyoExpense = Demo.applyExpense(agentTransfer.state, 'bkash', 'shopping', 1000, 1.49);
  assert.equal(priyoExpense.valid, true);
  assert.equal(priyoExpense.fee, 14.9);
  assert.equal(priyoExpense.state.accounts.bkash, 2496.6);
  assert.equal(priyoExpense.state.expenses.shopping, 1000);
  assert.equal(priyoExpense.state.expenses.fees, 33.4);
  assert.equal(Demo.calculateKpis(priyoExpense.state).cashOut, 1783.4);
  assert.equal(Demo.computeDonutSlices(priyoExpense.state.expenses).total, 1783.4);
});

test('invalid amounts, same-account transfers, and overdrafts do not mutate state', () => {
  const state = Demo.resetState();

  assert.equal(Demo.applyIncome(state, 'bank', 0).valid, false);
  assert.equal(Demo.applyIncome(state, 'bank', -100).valid, false);
  assert.equal(Demo.applyIncome(state, 'bank', Number.NaN).valid, false);
  assert.equal(Demo.applyTransfer(state, 'bank', 'bank', 500, 0).valid, false);
  assert.equal(Demo.applyTransfer(state, 'bkash', 'wallet', 4500, 1.85).valid, false);
  assert.equal(Demo.applyExpense(state, 'wallet', 'food', 5000, 0).valid, false);

  assert.deepEqual(Demo.calculateKpis(state), {
    netWorth: 27480,
    cashIn: 9500,
    cashOut: 750,
  });
});

test('resetState returns an independent fresh copy of sample data', () => {
  const first = Demo.resetState();
  first.accounts.bank = 1;
  first.expenses.food = 1;

  const second = Demo.resetState();
  assert.equal(second.accounts.bank, 15500);
  assert.equal(second.expenses.food, 320);
  assert.deepEqual(Demo.calculateKpis(second), {
    netWorth: 27480,
    cashIn: 9500,
    cashOut: 750,
  });
});

test('DOM controller updates KPIs, progress bars, SVG donut attributes, aria-live status, and resets cleanly', () => {
  const fx = createDomFixture();

  assert.equal(fx.netWorthEl.textContent, '৳27,480');
  assert.equal(fx.cardsEl.children.length, 4);
  assert.equal(fx.chartTotalEl.textContent, '৳750');
  assert.equal(fx.byId['demo-slice-transport'].getAttribute('stroke-dashoffset'), '0.00');

  fx.transferBtn.dispatch('click');
  assert.equal(fx.editor.hidden, false);
  assert.equal(fx.transferBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(fx.accountSelect.value, 'bkash');
  assert.equal(fx.destinationSelect.value, 'wallet');
  assert.equal(fx.feeField.hidden, false);

  fx.amountInput.value = '1000';
  fx.feeSelect.value = '1.85';
  fx.feeSelect.dispatch('change');
  assert.equal(fx.feePreview.hidden, false);
  assert.match(fx.feePreview.textContent, /৳18\.50/);

  fx.submitBtn.dispatch('click');
  assert.equal(fx.editor.hidden, true);
  assert.equal(fx.netWorthEl.textContent, '৳27,461.50');
  assert.equal(fx.cashInEl.textContent, '৳9,500');
  assert.equal(fx.cashOutEl.textContent, '৳768.50');
  assert.equal(fx.chartTotalEl.textContent, '৳768.50');
  assert.notEqual(fx.byId['demo-slice-fees'].getAttribute('stroke-dasharray'), '0.00 490.09');
  assert.match(fx.statusEl.textContent, /1,000 transfer bKash to Wallet/);

  fx.accountSelect.value = 'bank';
  fx.transferBtn.dispatch('click');
  fx.accountSelect.value = 'bank';
  fx.accountSelect.dispatch('change');
  assert.equal(fx.feeField.hidden, true);

  fx.resetBtn.dispatch('click');
  assert.equal(fx.netWorthEl.textContent, '৳27,480');
  assert.equal(fx.cashOutEl.textContent, '৳750');
  assert.equal(fx.statusEl.textContent, 'Sample data reset.');
});

test('submitting income, expense, or transfer restores focus to the triggering Quick Add button', () => {
  const fx = createDomFixture();

  fx.incomeBtn.dispatch('click');
  fx.submitBtn.dispatch('click');
  assert.equal(fx.incomeBtn.focusCount, 1);

  fx.expenseBtn.dispatch('click');
  fx.submitBtn.dispatch('click');
  assert.equal(fx.expenseBtn.focusCount, 1);

  fx.transferBtn.dispatch('click');
  fx.submitBtn.dispatch('click');
  assert.equal(fx.transferBtn.focusCount, 1);
});

test('DOM controller hides fee preview above max amount and restores focus once on bubbled Escape', () => {
  const fx = createDomFixture();

  fx.transferBtn.dispatch('click');
  fx.feeSelect.value = '1.85';
  fx.amountInput.value = '10000001';
  fx.amountInput.dispatch('input');
  assert.equal(fx.feePreview.hidden, true);
  assert.equal(fx.feePreview.textContent, '');

  fx.amountInput.dispatch('keydown', { key: 'Escape' });
  fx.editor.dispatch('keydown', { key: 'Escape' });
  assert.equal(fx.editor.hidden, true);
  assert.equal(fx.transferBtn.focusCount, 1);
});

test('DOM controller uses static Bangla labels for interactive demo output', () => {
  const fx = createDomFixture(true);
  assert.equal(fx.statusEl.textContent, 'নমুনা তথ্য তৈরি।');
  assert.equal(fx.cardsEl.children[0].children[0].children[0].textContent, 'ব্যাংক');
  assert.equal(fx.chartDescEl.textContent, 'ধরন অনুযায়ী খরচ: যাতায়াত ৳250, খাবার ৳320, বিল ও মোবাইল ৳180।');
  assert.equal(fx.activityListEl.children[0].textContent, 'নমুনা তথ্য তৈরি। পরিবর্তন দেখতে উপরের দ্রুত এন্ট্রির বোতাম চাপ দিন।');

  fx.transferBtn.dispatch('click');
  assert.equal(fx.byId['demo-editor-title'].textContent, 'নতুন ট্রান্সফার');
  assert.equal(fx.byId['demo-account-label'].textContent, 'কোন অ্যাকাউন্ট থেকে');
  assert.equal(fx.submitBtn.textContent, 'ট্রান্সফার সংরক্ষণ');
  fx.feeSelect.value = '1.85';
  fx.feeSelect.dispatch('change');
  assert.equal(fx.feePreview.textContent, 'bKash ফি: ৳18.50 · bKash থেকে মোট: ৳1,018.50');

  fx.submitBtn.dispatch('click');
  assert.match(fx.statusEl.textContent, /ট্রান্সফার: bKash থেকে ওয়ালেট/);
  assert.match(fx.statusEl.textContent, /৳18\.50/);
  assert.match(fx.activityListEl.children[0].textContent, /ট্রান্সফার: bKash থেকে ওয়ালেট/);
  assert.match(fx.activityListEl.children[0].textContent, /৳18\.50/);
});

test('demo.js obeys strict CSP and zero-persistence constraints', () => {
  assert.equal(/\.style\b|setAttribute\(\s*['"]style['"]/.test(DEMO_SOURCE), false);
  assert.equal(/\binnerHTML\b|\bouterHTML\b|\binsertAdjacentHTML\b/.test(DEMO_SOURCE), false);
  assert.equal(/\blocalStorage\b|\bsessionStorage\b|\bdocument\.cookie\b/.test(DEMO_SOURCE), false);
});

test('pre-rendered HTML donut slices match initial computed slices and CSS honors [hidden]', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '..', 'styles.css'), 'utf8');
  const donut = Demo.computeDonutSlices(Demo.createInitialState().expenses);

  for (const page of ['index.html', path.join('bn', 'index.html')]) {
    const html = fs.readFileSync(path.resolve(__dirname, '..', page), 'utf8');
    for (const slice of donut.slices) {
      const pattern = new RegExp(
        `id="demo-slice-${slice.key}"[^>]*stroke-dasharray="${slice.dasharray}"[^>]*stroke-dashoffset="${slice.dashoffset}"`
      );
      assert.match(html, pattern, `${page} static slice mismatch for ${slice.key}`);
    }
  }
  assert.match(css, /\[hidden\]\s*\{\s*display\s*:\s*none\s*!important;/);
});
