'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const {
  STORAGE_KEY,
  DARK,
  LIGHT,
  normalizeTheme,
  createThemeController,
} = require('../theme.js');

function createFakeDom(savedTheme = null) {
  const attrs = new Map();
  const buttonAttrs = new Map([
    ['data-label-light', 'Light'],
    ['data-label-dark', 'Dark'],
  ]);
  const metaAttrs = new Map([['content', '#0d1117']]);
  let clickHandler = null;

  const button = {
    textContent: '',
    getAttribute: (name) => buttonAttrs.get(name) ?? null,
    setAttribute: (name, value) => buttonAttrs.set(name, String(value)),
    addEventListener: (event, fn) => {
      if (event === 'click') clickHandler = fn;
    },
    click: () => {
      if (clickHandler) clickHandler();
    },
  };

  const meta = {
    getAttribute: (name) => metaAttrs.get(name) ?? null,
    setAttribute: (name, value) => metaAttrs.set(name, String(value)),
  };

  const doc = {
    documentElement: {
      getAttribute: (name) => attrs.get(name) ?? null,
      setAttribute: (name, value) => attrs.set(name, String(value)),
    },
    getElementById: (id) => (id === 'theme-toggle' ? button : null),
    querySelector: (selector) => (selector === 'meta[name="theme-color"]' ? meta : null),
  };

  const store = new Map();
  if (savedTheme !== null) store.set(STORAGE_KEY, savedTheme);
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
  };

  return { doc, button, meta, storage, store };
}

test('normalizeTheme defaults to dark for unknown or empty values', () => {
  assert.equal(normalizeTheme(null), DARK);
  assert.equal(normalizeTheme(''), DARK);
  assert.equal(normalizeTheme('sepia'), DARK);
  assert.equal(normalizeTheme('light'), LIGHT);
});

test('createThemeController starts dark by default and toggles cleanly to light and back', () => {
  const { doc, button, meta, storage, store } = createFakeDom();
  const controller = createThemeController({ document: doc, storage });

  assert.equal(controller.getTheme(), DARK);
  assert.equal(doc.documentElement.getAttribute('data-theme'), DARK);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(button.textContent, 'Light');
  assert.equal(meta.getAttribute('content'), '#0d1117');

  button.click();
  assert.equal(controller.getTheme(), LIGHT);
  assert.equal(doc.documentElement.getAttribute('data-theme'), LIGHT);
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  assert.equal(button.textContent, 'Dark');
  assert.equal(meta.getAttribute('content'), '#f8f7f4');
  assert.equal(store.get(STORAGE_KEY), LIGHT);

  button.click();
  assert.equal(controller.getTheme(), DARK);
  assert.equal(doc.documentElement.getAttribute('data-theme'), DARK);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(button.textContent, 'Light');
  assert.equal(store.get(STORAGE_KEY), DARK);
});

test('createThemeController restores saved light theme and tolerates blocked storage', () => {
  const restored = createFakeDom(LIGHT);
  const controller = createThemeController({ document: restored.doc, storage: restored.storage });
  assert.equal(controller.getTheme(), LIGHT);
  assert.equal(restored.doc.documentElement.getAttribute('data-theme'), LIGHT);

  const blocked = createFakeDom();
  const throwingStorage = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };
  const safe = createThemeController({ document: blocked.doc, storage: throwingStorage });
  assert.equal(safe.getTheme(), DARK);
  assert.equal(safe.toggle(), LIGHT);
});
