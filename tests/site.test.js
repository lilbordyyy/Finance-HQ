'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const BASE_URL = 'https://lilbordyyy.github.io/Finance-HQ/';
const PAGES = [
  { file: 'index.html', language: 'en', canonical: BASE_URL },
  { file: 'bn/index.html', language: 'bn', canonical: BASE_URL + 'bn/' },
];

function readPage(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

function attributes(tag) {
  const result = {};
  for (const match of tag.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    result[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return result;
}

function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((match) => ({
    source: match[0],
    attrs: attributes(match[0]),
  }));
}

function localFile(route, reference) {
  const clean = reference.split(/[?#]/, 1)[0];
  if (!clean) return null;
  let resolved = path.resolve(ROOT, path.dirname(route), clean);
  if (clean.endsWith('/') || (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory())) {
    resolved = path.join(resolved, 'index.html');
  }
  const rel = path.relative(ROOT, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return resolved;
}

for (const page of PAGES) {
  test(`${page.language} page has localized SEO and reciprocal language links`, () => {
    const html = readPage(page.file);
    const htmlTag = html.match(/<html\b[^>]*>/i);
    assert.ok(htmlTag);
    assert.equal(attributes(htmlTag[0]).lang, page.language);

    const canonical = tags(html, 'link').find(({ attrs }) => attrs.rel === 'canonical');
    assert.equal(canonical?.attrs.href, page.canonical);
    const alternates = tags(html, 'link')
      .filter(({ attrs }) => attrs.rel === 'alternate')
      .map(({ attrs }) => [attrs.hreflang, attrs.href]);
    assert.deepEqual(alternates, [
      ['en', BASE_URL],
      ['bn', BASE_URL + 'bn/'],
      ['x-default', BASE_URL],
    ]);

    const description = tags(html, 'meta').find(({ attrs }) => attrs.name === 'description');
    const ogDescription = tags(html, 'meta').find(({ attrs }) => attrs.property === 'og:description');
    const ogUrl = tags(html, 'meta').find(({ attrs }) => attrs.property === 'og:url');
    const ogLocale = tags(html, 'meta').find(({ attrs }) => attrs.property === 'og:locale');
    const banglaText = /[\u0980-\u09ff]/;
    assert.ok(description?.attrs.content);
    assert.equal(ogDescription?.attrs.content, description.attrs.content);
    assert.equal(ogUrl?.attrs.content, page.canonical);
    assert.equal(ogLocale?.attrs.content, page.language === 'bn' ? 'bn_BD' : 'en_US');
    assert.equal(banglaText.test(description.attrs.content), page.language === 'bn');

    const ld = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    assert.equal(ld.length, 1);
    const product = JSON.parse(ld[0][1]);
    assert.equal(banglaText.test(product.description), page.language === 'bn');
  });

  test(`${page.language} page keeps shared assets and passes HTML/CSP checks`, () => {
    const html = readPage(page.file);
    const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
    assert.match(withoutComments, /<!DOCTYPE html>/i);
    assert.match(withoutComments, /http-equiv="Content-Security-Policy"/i);
    assert.doesNotMatch(withoutComments, /<style\b/i);
    assert.doesNotMatch(withoutComments, /<[a-z][^>]*\sstyle\s*=/i);
    assert.doesNotMatch(withoutComments, /<[a-z][^>]*\son[a-z][a-z0-9_-]*\s*=/i);

    const seenIds = new Set();
    for (const match of withoutComments.matchAll(/\bid="([^"]+)"/g)) {
      assert.equal(seenIds.has(match[1]), false, `duplicate id: ${match[1]}`);
      seenIds.add(match[1]);
    }

    for (const script of withoutComments.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const attrs = attributes(`<script ${script[1]}>`);
      if (attrs.type === 'application/ld+json') continue;
      assert.ok(attrs.src, 'scripts must be external under CSP');
      assert.equal(script[2].trim(), '');
    }

    for (const { attrs } of tags(withoutComments, 'img')) {
      if (attrs.id !== 'lightbox-img') assert.ok(attrs.alt?.trim(), `image missing alt: ${attrs.src}`);
    }

    for (const { attrs } of [...tags(withoutComments, 'a'), ...tags(withoutComments, 'link'), ...tags(withoutComments, 'script'), ...tags(withoutComments, 'img'), ...tags(withoutComments, 'source')]) {
      for (const name of ['href', 'src']) {
        const value = attrs[name];
        if (!value || /^(https?:|mailto:|data:)/i.test(value)) continue;
        const fragmentIndex = value.indexOf('#');
        const fragment = fragmentIndex >= 0 ? value.slice(fragmentIndex + 1) : '';
        const target = fragmentIndex === 0 ? path.join(ROOT, page.file) : localFile(page.file, value);
        assert.ok(target && fs.existsSync(target) && fs.statSync(target).isFile(), `missing local ${name}: ${value} on ${page.file}`);
        if (fragment) {
          const targetHtml = target && path.extname(target) === '.html' ? fs.readFileSync(target, 'utf8') : html;
          assert.ok(new RegExp(`\\bid="${fragment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(targetHtml), `broken fragment ${name}: ${value} on ${page.file}`);
        }
      }
      if (attrs.srcset) {
        for (const item of attrs.srcset.split(',')) {
          const value = item.trim().split(/\s+/)[0];
          if (!value || /^(https?:|data:)/i.test(value)) continue;
          const target = localFile(page.file, value);
          assert.ok(target && fs.existsSync(target), `missing srcset asset: ${value} on ${page.file}`);
        }
      }
    }

    const base = page.file.startsWith('bn/') ? '../' : '';
    if (page.language === 'bn') {
      assert.deepEqual(fs.readdirSync(path.join(ROOT, 'bn')), ['index.html']);
    }
    for (const asset of ['assets/favicon.svg', 'assets/preview-desktop.webp', 'assets/preview-mobile.webp', 'assets/preview-accounts-chart.webp']) {
      assert.ok(html.includes(`${base}${asset}`), `missing shared asset: ${asset}`);
    }
    const ld = JSON.parse(html.match(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i)[1]);
    const offers = ld.offers.map((offer) => [offer.priceCurrency, String(offer.price), offer.url]);
    const expectedOffers = [
      ['BDT', '199', 'https://forms.gle/PHrUYbfrosTAbpxo6'],
      ['USD', '3.99', 'https://buy.polar.sh/polar_cl_bwYpQ33R8oXPeBTTucxOPu89JWk9CZ1UDfz8V0kAQoZ'],
    ];
    const anchors = new Set(tags(withoutComments, 'a').map(({ attrs }) => attrs.href));
    const visibleText = withoutComments
      .replace(/<head\b[\s\S]*?<\/head>/i, '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&');
    for (const [currency, price, url] of expectedOffers) {
      assert.ok(offers.some((offer) => JSON.stringify(offer) === JSON.stringify([currency, price, url])));
      assert.ok(visibleText.includes(price), `offer price ${price} must be visible`);
      assert.ok(anchors.has(url), `offer URL must be a storefront link: ${url}`);
    }
  });
}

test('language switcher stays in the header at mobile widths', () => {
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  for (const page of PAGES) {
    const html = readPage(page.file);
    const header = html.match(/<header\b[\s\S]*?<\/header>/i)?.[0] ?? '';
    assert.match(header, /class="language-switch"/);
    assert.match(header, /(?:>EN<\/span>[\s\S]*?>বাংলা<\/a>|>EN<\/a>[\s\S]*?>বাংলা<\/span>)/);
  }
  assert.match(css, /\.language-switch \{[^}]*display: inline-flex/i);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*?\.nav-links \{[^}]*display: none/i);
  assert.doesNotMatch(css, /\.nav-cta[ \t]*\{[^}]*display:[ \t]*none/i);
});

test('Bangla route is listed in the sitemap and the privacy guards', () => {
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes(BASE_URL + 'bn/'));
  for (const page of PAGES) {
    const html = readPage(page.file);
    assert.doesNotMatch(html, new RegExp('\\b01[3-9][0-9]{8}\\b|\\x2b880', 'i'));
    assert.doesNotMatch(html, /@(gmail|yahoo|outlook|hotmail|icloud|proton|protonmail|live)\.com|@proton\.me/i);
    assert.doesNotMatch(html, /trxid[:= ]+[a-z0-9]{8,14}/i);
    assert.doesNotMatch(html, new RegExp('[A-Za-z]:\\\\|\\x2fUsers\\x2f'));
    assert.doesNotMatch(html, /notion\.so\/|notion\.site\//i);
    assert.doesNotMatch(html, /\bREPLACE[_]WITH_/);
  }
});
