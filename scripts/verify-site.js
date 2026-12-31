'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { REQUIRED_LABEL_KEYS } = require('../src/template.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const REQUIRED_FILES = [
  'index.html', 'bn/index.html', 'styles.css', 'theme.js', 'lightbox.js', 'demo.js',
  'robots.txt', 'sitemap.xml', 'assets/favicon.svg',
  'assets/preview-desktop.png', 'assets/preview-desktop.webp',
  'assets/preview-feeds.png', 'assets/preview-feeds.webp',
  'assets/preview-mobile.png', 'assets/preview-mobile.webp',
  'assets/preview-accounts-chart.png', 'assets/preview-accounts-chart.webp',
  'content/site.json', 'content/en.json', 'content/bn.json',
  'src/template.js',
  'tests/theme.test.js', 'tests/lightbox.test.js', 'tests/demo.test.js', 'tests/site.test.js',
  'tests/serve-site.test.js', 'tests/run-lighthouse.test.js',
  'tests/browser.browser.spec.js', 'package.json', 'package-lock.json',
  'playwright.config.js', 'lighthouserc.json', 'scripts/build-site.js',
  'scripts/verify-site.js', 'scripts/stage-site.js', 'scripts/serve-site.js',
  'scripts/run-lighthouse.js', 'scripts/check.ps1', '.github/workflows/ci.yml',
  '.github/workflows/pages.yml', 'LICENSE', 'README.md', '.gitattributes',
];
const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
  'meta', 'param', 'source', 'track', 'wbr',
]);
const ENTITY_MAP = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0',
  copy: '©', mdash: '—', ndash: '–', hellip: '…', middot: '·',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', harr: '↔', times: '×',
};
const UNRESOLVED_MARKER = new RegExp(`@@[A-Z][A-Z0-9_]*@@|\\{\\{[^}]+\\}\\}|REPLACE${'_WITH_'}`);

function decodeEntities(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] !== '#') return ENTITY_MAP[entity] || match;
    const hex = entity[1].toLowerCase() === 'x';
    const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
    return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : match;
  });
}

function findTagEnd(source, start) {
  let quote = '';
  for (let index = start; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (character === quote) quote = '';
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '>') {
      return index + 1;
    }
  }
  return -1;
}

function parseAttributes(source, xml, errors, label) {
  const attributes = {};
  let index = 0;
  while (index < source.length) {
    while (/\s/.test(source[index] || '')) index += 1;
    if (index >= source.length || source[index] === '/') break;
    const start = index;
    while (index < source.length && !/[\s=/>]/.test(source[index])) index += 1;
    if (start === index) {
      errors.push(`${label}: invalid attribute syntax.`);
      index += 1;
      continue;
    }
    const name = source.slice(start, index);
    const key = xml ? name : name.toLowerCase();
    while (/\s/.test(source[index] || '')) index += 1;
    let value = '';
    if (source[index] === '=') {
      index += 1;
      while (/\s/.test(source[index] || '')) index += 1;
      const quote = source[index];
      if (quote === '"' || quote === "'") {
        index += 1;
        const valueStart = index;
        while (index < source.length && source[index] !== quote) index += 1;
        if (index >= source.length) {
          errors.push(`${label}: unterminated ${name} attribute.`);
          value = source.slice(valueStart);
        } else {
          value = source.slice(valueStart, index);
          index += 1;
        }
      } else {
        if (xml) errors.push(`${label}: XML attribute ${name} must be quoted.`);
        const valueStart = index;
        while (index < source.length && !/[\s>]/.test(source[index])) index += 1;
        value = source.slice(valueStart, index);
      }
    } else if (xml) {
      errors.push(`${label}: XML attribute ${name} has no value.`);
    }
    if (Object.prototype.hasOwnProperty.call(attributes, key)) {
      errors.push(`${label}: duplicate attribute ${name}.`);
    }
    attributes[key] = decodeEntities(value);
  }
  return attributes;
}

function tokenizeMarkup(source, { xml = false, label = 'HTML' } = {}) {
  const tokens = [];
  const errors = [];
  const stack = [];
  let index = 0;

  while (index < source.length) {
    if (source[index] !== '<') {
      const next = source.indexOf('<', index);
      const end = next < 0 ? source.length : next;
      const text = source.slice(index, end);
      if (xml && /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(text)) {
        errors.push(`${label}: invalid or unterminated XML entity.`);
      }
      tokens.push({ type: 'text', text, ancestors: [...stack] });
      index = end;
      continue;
    }

    if (source.startsWith('<!--', index)) {
      const end = source.indexOf('-->', index + 4);
      if (end < 0) {
        errors.push(`${label}: unclosed comment.`);
        break;
      }
      tokens.push({ type: 'comment', text: source.slice(index + 4, end), ancestors: [...stack] });
      index = end + 3;
      continue;
    }
    if (xml && source.startsWith('<![CDATA[', index)) {
      const end = source.indexOf(']]>', index + 9);
      if (end < 0) {
        errors.push(`${label}: unclosed CDATA section.`);
        break;
      }
      tokens.push({ type: 'text', text: source.slice(index + 9, end), ancestors: [...stack] });
      index = end + 3;
      continue;
    }
    if (source.startsWith('<!', index) || source.startsWith('<?', index)) {
      const end = findTagEnd(source, index + 2);
      if (end < 0) {
        errors.push(`${label}: unclosed declaration.`);
        break;
      }
      tokens.push({ type: 'declaration', text: source.slice(index, end), ancestors: [...stack] });
      index = end;
      continue;
    }

    const end = findTagEnd(source, index + 1);
    if (end < 0) {
      errors.push(`${label}: unclosed tag.`);
      break;
    }
    const raw = source.slice(index, end);
    const closing = /^<\//.test(raw);
    const tagMatch = raw.match(/^<\/?\s*([^\s/>]+)/);
    if (!tagMatch) {
      errors.push(`${label}: invalid tag.`);
      index = end;
      continue;
    }
    const tag = xml ? tagMatch[1] : tagMatch[1].toLowerCase();
    if (closing) {
      tokens.push({ type: 'end', tag, raw, ancestors: [...stack] });
      if (stack[stack.length - 1] !== tag) {
        errors.push(`${label}: unexpected closing </${tag}>.`);
        const matching = stack.lastIndexOf(tag);
        if (matching >= 0) stack.splice(matching);
      } else {
        stack.pop();
      }
    } else {
      const attrStart = raw.indexOf(tagMatch[0]) + tagMatch[0].length;
      const attrSource = raw.slice(attrStart, raw.length - 1).replace(/\/\s*$/, '');
      const attrs = parseAttributes(attrSource, xml, errors, label);
      const selfClosing = /\/\s*>$/.test(raw);
      tokens.push({ type: 'start', tag, attrs, raw, selfClosing, ancestors: [...stack] });
      if (!selfClosing && (xml || !VOID_ELEMENTS.has(tag))) stack.push(tag);

      if (!xml && (tag === 'script' || tag === 'style') && !selfClosing) {
        const closePattern = new RegExp(`<\\/${tag}\\s*>`, 'ig');
        closePattern.lastIndex = end;
        const close = closePattern.exec(source);
        if (!close) {
          errors.push(`${label}: unclosed <${tag}> element.`);
          index = source.length;
          break;
        }
        if (close.index > end) {
          tokens.push({ type: 'text', text: source.slice(end, close.index), ancestors: [...stack] });
        }
        index = close.index;
        continue;
      }
    }
    index = end;
  }

  if (stack.length > 0) errors.push(`${label}: unclosed element(s): ${stack.join(', ')}.`);
  return { tokens, errors };
}

function readJson(root, file, errors) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
  } catch (error) {
    errors.push(`Cannot read ${file}: ${error.message}`);
    return null;
  }
}

function resolveLocal(root, pagePath, rawReference, errors, context) {
  const reference = decodeEntities(rawReference).trim();
  if (!reference || /^(?:https?:|mailto:|tel:|data:|\/\/)/i.test(reference)) return null;
  const hashIndex = reference.indexOf('#');
  const beforeHash = hashIndex < 0 ? reference : reference.slice(0, hashIndex);
  const queryIndex = beforeHash.indexOf('?');
  const clean = queryIndex < 0 ? beforeHash : beforeHash.slice(0, queryIndex);
  let decoded;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    errors.push(`${context}: malformed local URL ${reference}.`);
    return null;
  }
  if (!decoded) {
    return { target: path.resolve(root, pagePath), fragment: hashIndex < 0 ? '' : reference.slice(hashIndex + 1) };
  }
  const rootRelative = decoded.startsWith('/') ? decoded.slice(1) : path.join(path.dirname(pagePath), decoded);
  const target = path.resolve(root, rootRelative);
  const rel = path.relative(root, target);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    errors.push(`${context}: local URL escapes the repository: ${reference}.`);
    return null;
  }
  let resolved = target;
  try {
    if (decoded.endsWith('/') || fs.statSync(target).isDirectory()) resolved = path.join(target, 'index.html');
  } catch {
    if (decoded.endsWith('/')) resolved = path.join(target, 'index.html');
  }
  return { target: resolved, fragment: hashIndex < 0 ? '' : reference.slice(hashIndex + 1) };
}

function metaContent(tokens, keyName, keyValue) {
  const found = tokens.find((token) => token.type === 'start'
    && token.tag === 'meta'
    && token.attrs[keyName] === keyValue);
  return found ? found.attrs.content || '' : '';
}

function normalizeText(tokens, { excludeHead = true } = {}) {
  return tokens
    .filter((token) => token.type === 'text'
      && (!excludeHead || !token.ancestors.includes('head'))
      && !token.ancestors.includes('script')
      && !token.ancestors.includes('style'))
    .map((token) => decodeEntities(token.text))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function collectStrings(value, output = []) {
  if (typeof value === 'string') {
    output.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, output);
  } else if (value && typeof value === 'object') {
    for (const entry of Object.values(value)) collectStrings(entry, output);
  }
  return output;
}

function verifyPage(pagePath, options = {}) {
  const root = path.resolve(options.root || REPO_ROOT);
  const errors = [];
  const site = options.site || readJson(root, 'content/site.json', errors);
  const route = site && Array.isArray(site.routes)
    ? site.routes.find((item) => item.file === pagePath)
    : null;
  const language = route ? route.language : (pagePath.startsWith('bn/') ? 'bn' : 'en');
  const locale = options.locale || readJson(root, `content/${language}.json`, errors);
  let html = options.html;
  if (html === undefined) {
    try {
      html = fs.readFileSync(path.join(root, pagePath), 'utf8');
    } catch (error) {
      errors.push(`Cannot read ${pagePath}: ${error.message}`);
      return errors;
    }
  }
  const parsed = tokenizeMarkup(html, { label: pagePath });
  errors.push(...parsed.errors);
  const { tokens } = parsed;
  const starts = tokens.filter((token) => token.type === 'start');
  const find = (tag, predicate = () => true) => starts.find((token) => token.tag === tag && predicate(token));
  const htmlTag = find('html');
  if (!/^\s*<!doctype\s+html\s*>/i.test(html)) errors.push(`${pagePath}: missing HTML doctype.`);
  if (!htmlTag || htmlTag.attrs.lang !== language) errors.push(`${pagePath}: expected html language ${language}.`);
  if (!tokens.some((token) => token.type === 'start' && token.tag === 'title')
      || !tokens.some((token) => token.type === 'end' && token.tag === 'title')) {
    errors.push(`${pagePath}: missing title.`);
  }

  const csp = find('meta', (token) => (token.attrs['http-equiv'] || '').toLowerCase() === 'content-security-policy');
  if (!csp) {
    errors.push(`${pagePath}: missing CSP meta tag.`);
  } else if (!site || csp.attrs.content !== site.contentSecurityPolicy
      || !csp.attrs.content.includes("connect-src 'self'")) {
    errors.push(`${pagePath}: CSP does not match the shared policy.`);
  }

  const canonical = starts.filter((token) => token.tag === 'link' && token.attrs.rel === 'canonical')
    .map((token) => token.attrs.href);
  const expectedCanonical = site
    ? `${site.baseUrl}${route ? route.path : (language === 'bn' ? 'bn/' : '')}`
    : '';
  if (canonical.length !== 1 || canonical[0] !== expectedCanonical) {
    errors.push(`${pagePath}: canonical URL mismatch.`);
  }
  const alternateLinks = starts.filter((token) => token.tag === 'link' && token.attrs.rel === 'alternate');
  const actualAlternates = alternateLinks.map((token) => `${token.attrs.hreflang}|${token.attrs.href}`).sort();
  const expectedAlternates = site ? [
    `en|${site.baseUrl}`,
    `bn|${site.baseUrl}bn/`,
    `x-default|${site.baseUrl}`,
  ].sort() : [];
  if (JSON.stringify(actualAlternates) !== JSON.stringify(expectedAlternates)) {
    errors.push(`${pagePath}: hreflang alternates are not symmetric.`);
  }

  const description = metaContent(starts, 'name', 'description');
  const ogDescription = metaContent(starts, 'property', 'og:description');
  const twitterDescription = metaContent(starts, 'name', 'twitter:description');
  const ogTitle = metaContent(starts, 'property', 'og:title');
  const twitterTitle = metaContent(starts, 'name', 'twitter:title');
  const ogUrl = metaContent(starts, 'property', 'og:url');
  const ogLocale = metaContent(starts, 'property', 'og:locale');
  const ogImage = metaContent(starts, 'property', 'og:image');
  const titleText = tokens
    .filter((token) => token.type === 'text' && token.ancestors.includes('title'))
    .map((token) => decodeEntities(token.text))
    .join('')
    .trim();
  if (!description || !ogDescription || !twitterDescription || !ogTitle || !twitterTitle || !ogImage) {
    errors.push(`${pagePath}: missing localized description or social metadata.`);
  }
  if (ogDescription !== description) {
    errors.push(`${pagePath}: og:description does not match meta description.`);
  }
  if (site && ogImage !== new URL(site.previews.desktop.png, site.baseUrl).href) {
    errors.push(`${pagePath}: og:image does not match shared desktop preview URL.`);
  }
  for (const [label, value] of Object.entries({
    title: titleText,
    description,
    'Open Graph title': ogTitle,
    'Open Graph description': ogDescription,
    'Twitter title': twitterTitle,
    'Twitter description': twitterDescription,
  })) {
    if (/[\u0980-\u09ff]/.test(value) !== (language === 'bn')) {
      errors.push(`${pagePath}: ${label} is not localized for ${language}.`);
    }
  }
  if (ogUrl !== expectedCanonical) errors.push(`${pagePath}: Open Graph URL does not match canonical.`);
  if (ogLocale !== (language === 'bn' ? 'bn_BD' : 'en_US')) {
    errors.push(`${pagePath}: Open Graph locale mismatch.`);
  }

  const ids = new Set();
  const duplicateIds = new Set();
  const references = [];
  const srcsets = [];
  const missingAlt = [];
  const anchorHrefs = new Set();
  const visibleText = normalizeText(tokens);
  const jsonLdBodies = [];
  const cspErrors = [];
  let currentScript = null;
  for (const token of tokens) {
    if (token.type === 'start') {
      const attrs = token.attrs;
      if (attrs.id) {
        if (ids.has(attrs.id)) duplicateIds.add(attrs.id);
        ids.add(attrs.id);
      }
      for (const key of Object.keys(attrs)) {
        if (key === 'style') cspErrors.push(`inline style attribute on <${token.tag}>`);
        if (/^on[a-z][a-z0-9_-]*$/i.test(key)) cspErrors.push(`inline ${key} event handler on <${token.tag}>`);
      }
      for (const name of ['href', 'src']) {
        if (attrs[name]) references.push({ tag: token.tag, name, value: attrs[name] });
      }
      if (attrs.srcset) {
        for (const candidate of attrs.srcset.split(',')) {
          const value = candidate.trim().split(/\s+/)[0];
          if (value) srcsets.push({ tag: token.tag, value });
        }
      }
      if (token.tag === 'img' && attrs.id !== 'lightbox-img'
          && (typeof attrs.alt !== 'string' || !attrs.alt.trim())) {
        missingAlt.push(attrs.src || '(no source)');
      }
      if (token.tag === 'a' && !token.ancestors.includes('head') && attrs.href) anchorHrefs.add(attrs.href);
      if (token.tag === 'style') cspErrors.push('<style> element is not allowed');
      if (token.tag === 'script') {
        if (token.selfClosing) {
          cspErrors.push('self-closing <script> element is not allowed');
        } else {
          currentScript = { type: (attrs.type || '').toLowerCase(), src: attrs.src || '', body: '' };
        }
      }
      const isExternalResource = (value) => /^(?:https?:|data:|javascript:|\/\/)/i.test(String(value || '').trim());
      if (token.tag === 'script' && attrs.src && isExternalResource(attrs.src)) {
        cspErrors.push(`external or disallowed script src (${attrs.src})`);
      }
      if (token.tag === 'img' && attrs.src && isExternalResource(attrs.src)) {
        cspErrors.push(`external or disallowed img src (${attrs.src})`);
      }
      if (token.tag === 'source' && attrs.srcset) {
        for (const candidate of attrs.srcset.split(',')) {
          const value = candidate.trim().split(/\s+/)[0];
          if (value && isExternalResource(value)) {
            cspErrors.push(`external or disallowed source srcset (${value})`);
          }
        }
      }
      if (token.tag === 'link' && attrs.href) {
        const relTokens = (attrs.rel || '').toLowerCase().split(/\s+/).filter(Boolean);
        if (relTokens.some((rel) => rel === 'stylesheet' || rel === 'icon' || rel === 'preload')
            && isExternalResource(attrs.href)) {
          cspErrors.push(`external or disallowed link href (${attrs.href})`);
        }
      }
    } else if (token.type === 'text' && currentScript) {
      currentScript.body += token.text;
    } else if (token.type === 'end' && token.tag === 'script' && currentScript) {
      if (currentScript.type === 'application/ld+json') {
        jsonLdBodies.push(currentScript.body);
      } else if (!currentScript.src || currentScript.body.trim()) {
        cspErrors.push('non-JSON-LD script must be external and empty');
      }
      currentScript = null;
    }
  }
  for (const error of cspErrors) errors.push(`${pagePath}: CSP violation: ${error}.`);
  for (const id of duplicateIds) errors.push(`${pagePath}: duplicate id ${id}.`);
  for (const alt of missingAlt) errors.push(`${pagePath}: image missing alt text (${alt}).`);

  const resolvedLocalAssets = new Set();
  for (const reference of references) {
    const fragmentOnly = reference.value.startsWith('#');
    const resolved = resolveLocal(root, pagePath, reference.value, errors, `${pagePath}: ${reference.name}`);
    if (!resolved) continue;
    let targetExists = false;
    try {
      targetExists = fs.statSync(resolved.target).isFile();
    } catch {}
    if (!targetExists) {
      errors.push(`${pagePath}: broken local ${reference.name} ${reference.value}.`);
      continue;
    }
    resolvedLocalAssets.add(path.relative(root, resolved.target).split(path.sep).join('/'));
    if (resolved.fragment) {
      let decodedFragment;
      try {
        decodedFragment = decodeURIComponent(resolved.fragment);
      } catch {
        errors.push(`${pagePath}: malformed fragment ${reference.name} ${reference.value}.`);
        continue;
      }
      let fragmentIds = ids;
      if (!fragmentOnly && path.extname(resolved.target).toLowerCase() === '.html') {
        try {
          const targetHtml = fs.readFileSync(resolved.target, 'utf8');
          const targetTokens = tokenizeMarkup(targetHtml, { label: resolved.target }).tokens;
          fragmentIds = new Set(targetTokens
            .filter((token) => token.type === 'start' && token.attrs.id)
            .map((token) => token.attrs.id));
        } catch {
          fragmentIds = new Set();
        }
      }
      if (!fragmentIds.has(decodedFragment)) {
        errors.push(`${pagePath}: broken fragment ${reference.name} ${reference.value}.`);
      }
    }
  }

  for (const asset of [
    'assets/favicon.svg',
    'styles.css',
    'theme.js',
    'lightbox.js',
    'demo.js',
    'assets/preview-desktop.png',
    'assets/preview-feeds.png',
    'assets/preview-mobile.png',
    'assets/preview-accounts-chart.png',
  ]) {
    if (!resolvedLocalAssets.has(asset)) {
      errors.push(`${pagePath}: missing required shared asset reference ${asset}.`);
    }
  }

  if (site && site.supportUrl && !anchorHrefs.has(site.supportUrl)) {
    errors.push(`${pagePath}: missing support link CTA (${site.supportUrl}).`);
  }

  const foundWebps = new Set();
  for (const source of srcsets) {
    const resolved = resolveLocal(root, pagePath, source.value, errors, `${pagePath}: srcset`);
    if (!resolved) continue;
    try {
      if (!fs.statSync(resolved.target).isFile()) throw new Error('not a file');
      foundWebps.add(path.relative(root, resolved.target).split(path.sep).join('/'));
    } catch {
      errors.push(`${pagePath}: broken srcset ${source.value}.`);
    }
  }
  for (const file of [
    'assets/preview-desktop.webp',
    'assets/preview-feeds.webp',
    'assets/preview-mobile.webp',
    'assets/preview-accounts-chart.webp',
  ]) {
    if (!foundWebps.has(file)) errors.push(`${pagePath}: required WebP srcset missing ${file}.`);
  }

  if (jsonLdBodies.length !== 1) {
    errors.push(`${pagePath}: expected one JSON-LD script.`);
  } else {
    try {
      const product = JSON.parse(jsonLdBodies[0]);
      const offers = Array.isArray(product.offers) ? product.offers : [product.offers];
      const expectedOffers = site ? site.offers : [];
      const offerKey = (offer) => `${offer.priceCurrency}|${String(offer.price)}|${offer.url}`;
      const actual = offers.filter(Boolean).map(offerKey).sort();
      const expected = expectedOffers.map(offerKey).sort();
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        errors.push(`${pagePath}: JSON-LD offers do not match shared offer data.`);
      }
      for (const offer of offers.filter(Boolean)) {
        if (!visibleText.includes(String(offer.price))) {
          errors.push(`${pagePath}: JSON-LD offer price is not visible in the page.`);
        }
        if (!anchorHrefs.has(offer.url)) {
          errors.push(`${pagePath}: JSON-LD offer URL is not linked by a CTA (${offer.url}).`);
        }
      }
      if (product.description !== description || product.inLanguage !== language) {
        errors.push(`${pagePath}: JSON-LD description or language is not localized.`);
      }
      if (site && (product.name !== site.brand.name
          || product.image !== new URL(site.previews.desktop.png, site.baseUrl).href
          || product.brand?.name !== site.brand.publisher)) {
        errors.push(`${pagePath}: JSON-LD shared brand or preview image mismatch.`);
      }
    } catch (error) {
      errors.push(`${pagePath}: invalid JSON-LD (${error.message}).`);
    }
  }

  const header = tokens.find((token) => token.type === 'start' && token.tag === 'header');
  const switchIndex = tokens.findIndex((token) => token.type === 'start'
    && token.tag === 'nav'
    && (token.attrs.class || '').split(/\s+/).includes('language-switch')
    && token.ancestors.includes('header'));
  if (!header || switchIndex < 0) {
    errors.push(`${pagePath}: missing header language switcher.`);
  } else {
    const switchNav = tokens[switchIndex];
    const switchEnd = tokens.findIndex((token, index) => index > switchIndex
      && token.type === 'end' && token.tag === 'nav'
      && token.ancestors.includes('header'));
    const switchTokens = tokens.slice(switchIndex + 1, switchEnd < 0 ? tokens.length : switchEnd);
    if (!switchNav.attrs['aria-label']) errors.push(`${pagePath}: language switcher has no accessible name.`);
    if (!switchTokens.some((token) => token.type === 'start'
      && token.attrs['aria-current'] === 'page' && token.attrs.lang === language)) {
      errors.push(`${pagePath}: language switcher does not mark the current language.`);
    }
    const otherLanguage = language === 'en' ? 'bn' : 'en';
    if (!switchTokens.some((token) => token.type === 'start' && token.tag === 'a'
      && token.attrs.lang === otherLanguage && token.attrs.hreflang === otherLanguage)) {
      errors.push(`${pagePath}: language switcher is missing the other language link.`);
    }
  }

  if (UNRESOLVED_MARKER.test(html)) errors.push(`${pagePath}: unresolved template marker.`);
  if (locale && collectStrings(locale).some((value) => /<\/?[a-z][^>]*>/i.test(value))) {
    errors.push(`${pagePath}: locale dictionary contains raw markup.`);
  }
  return errors;
}

function validateXml(source, label) {
  const errors = [];
  const stack = [];
  let rootCount = 0;
  let index = 0;
  while (index < source.length) {
    if (source[index] !== '<') {
      const next = source.indexOf('<', index);
      const end = next < 0 ? source.length : next;
      const text = source.slice(index, end);
      if (stack.length === 0 && text.trim()) errors.push(`${label}: text outside the XML root element.`);
      if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(text)) {
        errors.push(`${label}: invalid XML entity.`);
      }
      index = end;
      continue;
    }
    if (source.startsWith('<!--', index)) {
      const end = source.indexOf('-->', index + 4);
      if (end < 0) {
        errors.push(`${label}: unclosed XML comment.`);
        break;
      }
      index = end + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', index)) {
      const end = source.indexOf(']]>', index + 9);
      if (end < 0) {
        errors.push(`${label}: unclosed CDATA section.`);
        break;
      }
      index = end + 3;
      continue;
    }
    if (source.startsWith('<?', index) || source.startsWith('<!', index)) {
      const end = findTagEnd(source, index + 2);
      if (end < 0) {
        errors.push(`${label}: unclosed XML declaration.`);
        break;
      }
      index = end;
      continue;
    }
    const end = findTagEnd(source, index + 1);
    if (end < 0) {
      errors.push(`${label}: unclosed XML tag.`);
      break;
    }
    const raw = source.slice(index, end);
    const closing = /^<\//.test(raw);
    const match = raw.match(/^<\/?\s*([^\s/>]+)/);
    if (!match) {
      errors.push(`${label}: invalid XML tag.`);
      index = end;
      continue;
    }
    const name = match[1];
    if (closing) {
      if (stack.pop() !== name) errors.push(`${label}: mismatched XML closing tag ${name}.`);
    } else {
      const start = raw.indexOf(match[0]) + match[0].length;
      parseAttributes(raw.slice(start, raw.length - 1).replace(/\/\s*$/, ''), true, errors, label);
      if (stack.length === 0) {
        rootCount += 1;
        if (rootCount > 1) errors.push(`${label}: XML must have one root element.`);
      }
      if (!/\/\s*>$/.test(raw)) stack.push(name);
    }
    index = end;
  }
  if (stack.length) errors.push(`${label}: unclosed XML element(s): ${stack.join(', ')}.`);
  if (rootCount !== 1) errors.push(`${label}: XML must have one root element.`);
  return errors;
}

function extractCssMediaBlocks(css, queryPattern) {
  const flags = queryPattern.flags.includes('g') ? queryPattern.flags : `${queryPattern.flags}g`;
  const matcher = new RegExp(queryPattern.source, flags);
  const blocks = [];
  let match;
  while ((match = matcher.exec(css)) !== null) {
    const openBrace = css.indexOf('{', match.index);
    if (openBrace < 0) break;
    let depth = 0;
    for (let index = openBrace; index < css.length; index += 1) {
      if (css[index] === '{') depth += 1;
      else if (css[index] === '}') {
        depth -= 1;
        if (depth === 0) {
          blocks.push(css.slice(openBrace + 1, index));
          matcher.lastIndex = index + 1;
          break;
        }
      }
    }
  }
  return blocks;
}

function verifyStyles(root, errors, cssOverride) {
  let css = cssOverride;
  if (css === undefined) {
    try {
      css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
    } catch (error) {
      errors.push(`Cannot read styles.css: ${error.message}`);
      return;
    }
  }
  const cleanCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/url\(\s*(['"]?)(?:(?:https?:)?\/\/|data:)/i.test(cleanCss)) {
    errors.push('styles.css: external url() sources are disallowed by CSP.');
  }
  if (!/\[hidden\]\s*\{[^}]*display\s*:\s*none\s*!important\s*;/i.test(cleanCss)) {
    errors.push('styles.css: [hidden] must use display: none !important.');
  }
  if (!/\.language-switch\s*\{[^}]*display\s*:\s*inline-flex/i.test(cleanCss)) {
    errors.push('styles.css: .language-switch must use display: inline-flex.');
  }
  const mobileBlocks = extractCssMediaBlocks(cleanCss, /@media\s*\(\s*max-width\s*:\s*720px\s*\)/i);
  if (mobileBlocks.length === 0) {
    errors.push('styles.css: missing the 720px mobile navigation rules.');
    return;
  }
  if (!mobileBlocks.some((block) => /\.nav-links\s*\{[^}]*display\s*:\s*none/i.test(block))) {
    errors.push('styles.css: mobile navigation links should be hidden at 720px.');
  }
  if (mobileBlocks.some((block) => /\.nav-cta\s*\{[^}]*display\s*:\s*none/i.test(block))) {
    errors.push('styles.css: mobile call-to-action must remain visible.');
  }
  if (mobileBlocks.some((block) => /\.language-switch\s*\{[^}]*display\s*:\s*none/i.test(block))) {
    errors.push('styles.css: mobile language switcher must remain visible.');
  }
}

function verifySite({ root = REPO_ROOT } = {}) {
  root = path.resolve(root);
  const errors = [];
  for (const file of REQUIRED_FILES) {
    try {
      const stat = fs.statSync(path.join(root, file));
      if (!stat.isFile() || stat.size === 0) {
        errors.push(`Required file is missing or empty: ${file}.`);
      }
    } catch {
      errors.push(`Required file is missing or empty: ${file}.`);
    }
  }

  const site = readJson(root, 'content/site.json', errors);
  const routes = site && Array.isArray(site.routes)
    ? site.routes
    : [
      { file: 'index.html', language: 'en' },
      { file: 'bn/index.html', language: 'bn' },
    ];
  const locales = Object.fromEntries(routes.map((route) => [
    route.language,
    readJson(root, `content/${route.language}.json`, errors),
  ]));
  const pageResults = [];
  for (const route of routes) {
    const pageErrors = verifyPage(route.file, {
      root,
      site: site || undefined,
      locale: locales[route.language] || undefined,
    });
    errors.push(...pageErrors);
    try {
      const source = fs.readFileSync(path.join(root, route.file), 'utf8');
      pageResults.push(tokenizeMarkup(source, { label: route.file }).tokens);
    } catch {}
  }

  if (pageResults.length === 2) {
    const idsFor = (tokens) => tokens
      .filter((token) => token.type === 'start' && token.attrs.id)
      .map((token) => token.attrs.id)
      .sort();
    if (JSON.stringify(idsFor(pageResults[0])) !== JSON.stringify(idsFor(pageResults[1]))) {
      errors.push('English and Bangla pages do not have matching HTML ID sets.');
    }
  }

  try {
    const entries = fs.readdirSync(path.join(root, 'bn')).sort();
    if (JSON.stringify(entries) !== JSON.stringify(['index.html'])) {
      errors.push('The bn/ directory must contain only index.html.');
    }
  } catch (error) {
    errors.push(`Cannot inspect bn/: ${error.message}`);
  }
  const expectedLabelKeys = [...REQUIRED_LABEL_KEYS].sort();
  for (const [language, locale] of Object.entries(locales)) {
    if (!locale) continue;
    const actualLabelKeys = Object.keys(locale.demo?.labels || {}).sort();
    if (JSON.stringify(actualLabelKeys) !== JSON.stringify(expectedLabelKeys)) {
      errors.push(`content/${language}.json must define the exact ${expectedLabelKeys.length} required demo label keys.`);
    }
    const strings = collectStrings(locale);
    if (strings.some((value) => UNRESOLVED_MARKER.test(value) || /\b(?:TODO|TBD)\b/i.test(value))) {
      errors.push(`content/${language}.json contains unresolved template text.`);
    }
  }
  for (const [file, rootName] of [['sitemap.xml', 'urlset'], ['assets/favicon.svg', 'svg']]) {
    try {
      const xml = fs.readFileSync(path.join(root, file), 'utf8');
      errors.push(...validateXml(xml, file));
      const openTag = xml.match(/<([a-zA-Z][\w:.-]*)\b/);
      if (!openTag || openTag[1].split(':').pop() !== rootName) {
        errors.push(`${file}: unexpected XML root element.`);
      }
      if (file === 'sitemap.xml' && site) {
        const locs = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((match) => decodeEntities(match[1].trim()));
        for (const expected of [site.baseUrl, `${site.baseUrl}bn/`]) {
          if (!locs.includes(expected)) errors.push(`sitemap.xml: missing <loc> ${expected}.`);
        }
        const lastmods = [...xml.matchAll(/<lastmod>([\s\S]*?)<\/lastmod>/gi)].map((match) => match[1].trim());
        if (lastmods.length !== locs.length || lastmods.some((date) => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return true;
          const parsed = new Date(`${date}T00:00:00Z`);
          return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date;
        })) {
          errors.push('sitemap.xml: invalid or missing lastmod date.');
        }
      }
    } catch (error) {
      errors.push(`Cannot read ${file}: ${error.message}`);
    }
  }
  if (site) {
    try {
      const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
      if (!robots.split(/\r?\n/).some((line) => line.trim() === `Sitemap: ${site.baseUrl}sitemap.xml`)) {
        errors.push('robots.txt: missing the shared sitemap URL.');
      }
    } catch (error) {
      errors.push(`Cannot read robots.txt: ${error.message}`);
    }
  }
  verifyStyles(root, errors);
  return errors;
}

if (require.main === module) {
  const errors = verifySite();
  if (errors.length > 0) {
    for (const error of errors) console.error(`VERIFY FAILED: ${error}`);
    process.exitCode = 1;
  } else {
    console.log('English and Bangla HTML, SEO, CSP, assets, CSS, XML, and sitemap checks passed.');
  }
}

module.exports = { REQUIRED_FILES, tokenizeMarkup, validateXml, verifyPage, verifySite, verifyStyles };
