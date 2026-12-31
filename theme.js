'use strict';

(function initThemeModule(root) {
  const STORAGE_KEY = 'finance-hq-theme';
  const DARK = 'dark';
  const LIGHT = 'light';

  function normalizeTheme(value) {
    return value === LIGHT ? LIGHT : DARK;
  }

  function readSavedTheme(storage) {
    try {
      if (!storage || typeof storage.getItem !== 'function') return DARK;
      return normalizeTheme(storage.getItem(STORAGE_KEY));
    } catch {
      return DARK;
    }
  }

  function writeSavedTheme(storage, theme) {
    try {
      if (storage && typeof storage.setItem === 'function') {
        storage.setItem(STORAGE_KEY, normalizeTheme(theme));
      }
    } catch {}
  }

  function applyTheme(doc, button, theme) {
    const next = normalizeTheme(theme);
    const html = doc && doc.documentElement;
    if (html) {
      html.setAttribute('data-theme', next);
    }
    const meta = doc && typeof doc.querySelector === 'function'
      ? doc.querySelector('meta[name="theme-color"]')
      : null;
    if (meta && typeof meta.setAttribute === 'function') {
      meta.setAttribute('content', next === LIGHT ? '#f8f7f4' : '#0d1117');
    }
    if (button) {
      const isLight = next === LIGHT;
      button.setAttribute('aria-pressed', isLight ? 'true' : 'false');
      const lightLabel = button.getAttribute('data-label-light') || 'Light';
      const darkLabel = button.getAttribute('data-label-dark') || 'Dark';
      button.textContent = isLight ? darkLabel : lightLabel;
    }
    return next;
  }

  function createThemeController({ document: doc, storage } = {}) {
    const button = doc && typeof doc.getElementById === 'function'
      ? doc.getElementById('theme-toggle')
      : null;
    let current = applyTheme(doc, button, readSavedTheme(storage));

    function toggle() {
      current = applyTheme(doc, button, current === DARK ? LIGHT : DARK);
      writeSavedTheme(storage, current);
      return current;
    }

    if (button && typeof button.addEventListener === 'function') {
      button.addEventListener('click', toggle);
    }

    return {
      getTheme: () => current,
      toggle,
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      STORAGE_KEY,
      DARK,
      LIGHT,
      normalizeTheme,
      readSavedTheme,
      writeSavedTheme,
      applyTheme,
      createThemeController,
    };
  } else if (root && root.document) {
    const start = () => createThemeController({
      document: root.document,
      storage: root.localStorage,
    });
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
