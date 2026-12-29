const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const LIGHTBOX_SOURCE = fs.readFileSync(path.resolve(__dirname, '..', 'lightbox.js'), 'utf8');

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
  constructor() {
    this.listeners = new Map();
    this.removedAttributes = [];
    this.classList = new MockClassList();
    this.open = false;
    this.focusCount = 0;
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type).push(listener);
  }

  dispatch(type, event = {}) {
    for (const listener of this.listeners.get(type) || []) {
      listener({ target: this, ...event });
    }
  }

  removeAttribute(name) {
    this.removedAttributes.push(name);
    if (name === 'src') {
      this.src = '';
    }
  }

  focus() {
    this.focusCount += 1;
  }
}

function createFixture(previewOverrides = {}) {
  const dialog = new MockElement();
  dialog.getBoundingClientRect = () => ({ left: 100, right: 500, top: 100, bottom: 400 });
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatch('close');
  };

  const img = new MockElement();
  const cap = new MockElement();
  const closeBtn = new MockElement();
  const root = new MockElement();
  const previewImg = {
    currentSrc: '',
    src: 'assets/preview-desktop.png',
    alt: 'Preview caption',
    ...previewOverrides,
  };
  const trigger = new MockElement();
  trigger.querySelector = (selector) => (selector === 'img' ? previewImg : null);

  dialog.querySelector = (selector) => (selector === '.lightbox-close' ? closeBtn : null);

  const elements = {
    lightbox: dialog,
    'lightbox-img': img,
    'lightbox-cap': cap,
  };

  const document = {
    documentElement: root,
    getElementById: (id) => elements[id] || null,
    querySelectorAll: (selector) => (selector === '.preview-trigger[data-zoom]' ? [trigger] : []),
  };

  vm.runInNewContext(LIGHTBOX_SOURCE, { document, window: {}, console });

  return { dialog, img, cap, closeBtn, root, trigger };
}

test('open loads preview (preferring currentSrc) and locks page scrolling', () => {
  const { dialog, img, cap, root, trigger } = createFixture({
    currentSrc: 'assets/preview-desktop.webp',
  });

  trigger.dispatch('click');

  assert.equal(dialog.open, true);
  assert.equal(img.src, 'assets/preview-desktop.webp');
  assert.equal(img.alt, '');
  assert.equal(cap.textContent, 'Preview caption');
  assert.equal(root.classList.contains('lightbox-open'), true);
});

test('close button closes the dialog', () => {
  const { dialog, closeBtn, trigger } = createFixture();
  trigger.dispatch('click');

  closeBtn.dispatch('click');

  assert.equal(dialog.open, false);
});

test('genuine backdrop click closes the dialog', () => {
  const { dialog, trigger } = createFixture();
  trigger.dispatch('click');

  dialog.dispatch('pointerdown', {
    button: 0,
    isPrimary: true,
    target: dialog,
    clientX: 50,
    clientY: 50,
  });
  dialog.dispatch('click', {
    target: dialog,
    detail: 1,
    clientX: 50,
    clientY: 50,
  });

  assert.equal(dialog.open, false);
});

test('drag starting inside the dialog does not close it on backdrop release', () => {
  const { dialog, trigger } = createFixture();
  trigger.dispatch('click');
  const inner = new MockElement();

  dialog.dispatch('pointerdown', {
    button: 0,
    isPrimary: true,
    target: inner,
    clientX: 300,
    clientY: 250,
  });
  dialog.dispatch('click', {
    target: dialog,
    detail: 1,
    clientX: 50,
    clientY: 50,
  });
  assert.equal(dialog.open, true);

  dialog.dispatch('pointerdown', {
    button: 0,
    isPrimary: true,
    target: dialog,
    clientX: 300,
    clientY: 250,
  });
  dialog.dispatch('click', {
    target: dialog,
    detail: 1,
    clientX: 50,
    clientY: 50,
  });
  assert.equal(dialog.open, true);
});

test('pointercancel, secondary pointer, and synthetic keyboard clicks do not close on backdrop', () => {
  const { dialog, trigger } = createFixture();
  trigger.dispatch('click');

  dialog.dispatch('pointerdown', {
    button: 0,
    isPrimary: true,
    target: dialog,
    clientX: 50,
    clientY: 50,
  });
  dialog.dispatch('pointercancel');
  dialog.dispatch('click', { target: dialog, detail: 1, clientX: 50, clientY: 50 });
  assert.equal(dialog.open, true);

  dialog.dispatch('pointerdown', {
    button: 2,
    isPrimary: true,
    target: dialog,
    clientX: 50,
    clientY: 50,
  });
  dialog.dispatch('click', { target: dialog, detail: 1, clientX: 50, clientY: 50 });
  assert.equal(dialog.open, true);

  dialog.dispatch('pointerdown', {
    button: 0,
    isPrimary: true,
    target: dialog,
    clientX: 50,
    clientY: 50,
  });
  dialog.dispatch('click', { target: dialog, detail: 0, clientX: 50, clientY: 50 });
  assert.equal(dialog.open, true);
});

test('close event clears preview state, unlocks scroll, and restores trigger focus once', () => {
  const { dialog, img, cap, root, trigger } = createFixture();
  trigger.dispatch('click');

  dialog.dispatch('close');

  assert.equal(root.classList.contains('lightbox-open'), false);
  assert.deepEqual(img.removedAttributes, ['src']);
  assert.equal(img.src, '');
  assert.equal(img.alt, '');
  assert.equal(cap.textContent, '');
  assert.equal(trigger.focusCount, 1);

  dialog.dispatch('close');
  assert.equal(trigger.focusCount, 1);
});
