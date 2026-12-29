'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const site = require('../content/site.json');
const english = require('../content/en.json');
const bangla = require('../content/bn.json');
const { buildSite } = require('../scripts/build-site.js');
const { validateXml, verifyPage, verifySite, verifyStyles } = require('../scripts/verify-site.js');

function readPage(file) {
  return fs.readFileSync(path.join(root, file), 'utf8');
}

function collectStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => collectStrings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => collectStrings(item, out));
  return out;
}

test('build --check accepts committed generated pages', () => {
  assert.equal(buildSite({ check: true }), true);
});

test('build --check reports byte drift without rewriting files', (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-build-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  fs.mkdirSync(path.join(fixture, 'content'), { recursive: true });
  for (const file of ['site.json', 'en.json', 'bn.json']) {
    fs.copyFileSync(path.join(root, 'content', file), path.join(fixture, 'content', file));
  }
  fs.mkdirSync(path.join(fixture, 'src'));
  fs.mkdirSync(path.join(fixture, 'scripts'));
  for (const file of ['src/template.js', 'demo.js', 'scripts/build-site.js']) {
    fs.copyFileSync(path.join(root, file), path.join(fixture, file));
  }
  fs.mkdirSync(path.join(fixture, 'bn'));
  fs.writeFileSync(path.join(fixture, 'index.html'), 'stale\n');
  fs.writeFileSync(path.join(fixture, 'bn', 'index.html'), 'stale\n');

  const originalError = console.error;
  console.error = () => {};
  try {
    assert.equal(buildSite({ check: true, root: fixture }), false);
  } finally {
    console.error = originalError;
  }
  const command = spawnSync(process.execPath, [path.join(fixture, 'scripts', 'build-site.js'), '--check'], {
    cwd: fixture,
    encoding: 'utf8',
  });
  assert.equal(command.status, 1, command.stderr);
  assert.equal(fs.readFileSync(path.join(fixture, 'index.html'), 'utf8'), 'stale\n');
});

test('build writes reproducible LF-only bilingual pages from locale data', (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-build-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  fs.mkdirSync(path.join(fixture, 'content'), { recursive: true });
  for (const file of ['site.json', 'en.json', 'bn.json']) {
    fs.copyFileSync(path.join(root, 'content', file), path.join(fixture, 'content', file));
  }
  assert.equal(buildSite({ root: fixture }), true);
  assert.equal(buildSite({ root: fixture, check: true }), true);
  for (const route of ['index.html', 'bn/index.html']) {
    const bytes = fs.readFileSync(path.join(fixture, route));
    assert.equal(bytes.includes(Buffer.from('\r\n')), false);
    assert.equal(bytes.toString('utf8').endsWith('\n'), true);
  }
});

test('unified verifier accepts the complete storefront', () => {
  assert.deepEqual(verifySite(), []);
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'verify-site.js')], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
});

test('verifier catches malformed HTML, CSP violations, missing alt, offer mismatches, and broken fragments', () => {
  const html = readPage('index.html');
  const marker = 'REPLACE' + '_WITH_TEST';
  const cases = [
    { input: html.replace('</main>', ''), expected: 'unexpected closing' },
    { input: html.replace("connect-src 'self'", "connect-src 'none'"), expected: 'CSP does not match' },
    { input: html.replace('<main id="main">', '<main id="main" style="color:red">'), expected: 'inline style attribute' },
    { input: html.replace('<main id="main">', '<main id="main" onclick="x()">'), expected: 'inline onclick event handler' },
    { input: html.replace('</head>', '<style>body{}</style></head>'), expected: '<style> element is not allowed' },
    { input: html.replace('</body>', '<script>alert(1)</script></body>'), expected: 'non-JSON-LD script must be external and empty' },
    { input: html.replace('alt="Finance HQ dark-mode desktop Notion dashboard showing Quick Start, Quick Add buttons, and live Net Worth, Cash In, and Cash Out KPI cards"', ''), expected: 'image missing alt text' },
    { input: html.replaceAll(`href="${site.offers[0].url}"`, 'href="#buy"'), expected: 'JSON-LD offer URL is not linked' },
    { input: html.replaceAll('3.99', '4.99').replace('"price": "4.99"', '"price": "3.99"'), expected: 'JSON-LD offer price is not visible' },
    { input: html.replace('href="#main"', 'href="#missing-target"'), expected: 'broken fragment' },
    { input: html.replace('href="#main"', 'href="#%ZZ"'), expected: 'malformed fragment' },
    { input: html.replace('</body>', `<p>${marker}</p></body>`), expected: 'unresolved template marker' },
    { input: html.replace('</body>', '<script src="https://cdn.example.com/app.js"></script></body>'), expected: 'external or disallowed script src' },
    { input: html.replace('</head>', '<link rel="stylesheet" href="https://cdn.example.com/styles.css"></head>'), expected: 'external or disallowed link href' },
    { input: html.replace('</body>', '<img src="data:image/png;base64,AA==" alt="Inline data image"></body>'), expected: 'external or disallowed img src' },
    { input: html.replace('<script src="demo.js" defer></script>', '<script src="demo.js" />'), expected: 'self-closing <script> element is not allowed' },
  ];

  for (const item of cases) {
    const errors = verifyPage('index.html', {
      root,
      site,
      locale: english,
      html: item.input,
    });
    assert.ok(errors.some((error) => error.includes(item.expected)), `Expected "${item.expected}" in ${errors.join('; ')}`);
  }
});

test('XML validator rejects malformed XML documents', () => {
  assert.ok(validateXml('<urlset><url></urlset>', 'sitemap.xml').length > 0);
  assert.ok(validateXml('<svg unquoted=1/>', 'favicon.svg').length > 0);
  assert.ok(validateXml('<svg>bad &amp</svg>', 'favicon.svg').length > 0);
  assert.deepEqual(validateXml('<svg viewBox="0 0 1 1"><rect width="1" height="1"/></svg>', 'favicon.svg'), []);
});

test('verifyStyles catches a second 720px media block hiding .nav-cta', () => {
  const baseCss = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const brokenCss = `${baseCss}\n@media (max-width: 720px) { .nav-cta { display: none; } }\n`;
  const errors = [];
  verifyStyles(root, errors, brokenCss);
  assert.ok(errors.some((error) => error.includes('mobile call-to-action must remain visible')));
});

test('verifySite catches a renamed demo label key even when the count stays 27', (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-label-key-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));

  const filesToCopy = [
    'index.html', 'bn/index.html', 'styles.css', 'lightbox.js', 'demo.js',
    'robots.txt', 'sitemap.xml', 'assets/favicon.svg',
    'assets/preview-desktop.png', 'assets/preview-desktop.webp',
    'assets/preview-mobile.png', 'assets/preview-mobile.webp',
    'assets/preview-accounts-chart.png', 'assets/preview-accounts-chart.webp',
    'content/site.json', 'content/en.json', 'content/bn.json',
    'src/template.js',
    'tests/lightbox.test.js', 'tests/demo.test.js', 'tests/site.test.js',
    'tests/serve-site.test.js', 'tests/run-lighthouse.test.js',
    'tests/browser.browser.spec.js', 'package.json', 'package-lock.json',
    'playwright.config.js', 'lighthouserc.json', 'scripts/build-site.js',
    'scripts/verify-site.js', 'scripts/stage-site.js', 'scripts/serve-site.js',
    'scripts/run-lighthouse.js', 'scripts/check.ps1', '.github/workflows/ci.yml',
    '.github/workflows/pages.yml', 'LICENSE', 'README.md', '.gitattributes',
  ];
  for (const file of filesToCopy) {
    const dest = path.join(fixture, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(root, file), dest);
  }

  const enCopy = JSON.parse(JSON.stringify(english));
  enCopy.demo.labels.goalRenamed = enCopy.demo.labels.goal;
  delete enCopy.demo.labels.goal;
  assert.equal(Object.keys(enCopy.demo.labels).length, 27);
  fs.writeFileSync(path.join(fixture, 'content', 'en.json'), JSON.stringify(enCopy, null, 2));

  const errors = verifySite({ root: fixture });
  assert.ok(errors.some((error) => error.includes('required demo label keys')), errors.join('; '));
});

test('locale dictionaries are structured, markup-free, and define all 27 demo labels', () => {
  for (const locale of [english, bangla]) {
    assert.equal(Object.keys(locale.demo.labels).length, 27);
    assert.ok(locale.pricing.steps[0].body.some((span) => span.type === 'strong'));
    assert.ok(locale.faq.items.some((item) => item.answer.some((span) => span.type === 'supportLink')));
    assert.ok(collectStrings(locale).every((value) => !/<\/?[a-z][^>]*>/i.test(value)));
  }
});
