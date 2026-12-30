'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  copyReports,
  resolveServerPort,
  savedReports,
  writePresetConfig,
} = require('../scripts/run-lighthouse.js');

test('copyReports preserves both mobile and desktop LHR files when filenames collide', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-lhci-copy-'));
  const mobileDir = path.join(root, 'mobile');
  const desktopDir = path.join(root, 'desktop');
  const destDir = path.join(root, 'dest');
  fs.mkdirSync(mobileDir, { recursive: true });
  fs.mkdirSync(desktopDir, { recursive: true });

  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const sharedName = 'lhr-1798562838669-399900.json';
  fs.writeFileSync(path.join(mobileDir, sharedName), '{"preset":"mobile"}');
  fs.writeFileSync(path.join(desktopDir, sharedName), '{"preset":"desktop"}');

  const first = copyReports(mobileDir, destDir);
  const second = copyReports(desktopDir, destDir);

  assert.deepEqual(first, [sharedName]);
  assert.equal(second.length, 1);
  assert.notEqual(second[0], sharedName);
  assert.match(second[0], /^lhr-\d+(-\d+)?\.json$/);

  const allFiles = savedReports(destDir).sort();
  assert.equal(allFiles.length, 2);

  const contents = allFiles
    .map((file) => JSON.parse(fs.readFileSync(path.join(destDir, file), 'utf8')).preset)
    .sort();
  assert.deepEqual(contents, ['desktop', 'mobile']);
});

test('writePresetConfig strips startServerCommand, applies preset settings, and isolates upload outputDir', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-lhci-cfg-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const presetOut = path.join(root, 'reports', 'desktop');
  const configPath = writePresetConfig(root, { preset: 'desktop' }, undefined, presetOut);
  const written = JSON.parse(fs.readFileSync(configPath, 'utf8'));

  assert.equal(written.ci.collect.startServerCommand, undefined);
  assert.equal(written.ci.collect.startServerReadyPattern, undefined);
  assert.equal(written.ci.collect.settings.preset, 'desktop');
  assert.equal(written.ci.upload.outputDir, presetOut);
});

test('resolveServerPort matches configured collect URL port and falls back safely', () => {
  assert.equal(
    resolveServerPort({ ci: { collect: { url: ['http://127.0.0.1:4173/', 'http://127.0.0.1:4173/bn/'] } } }),
    '4173',
  );
  assert.equal(
    resolveServerPort({ ci: { collect: { url: ['http://127.0.0.1:5123/'] } } }),
    '5123',
  );
  assert.equal(resolveServerPort({}), '4173');
});

test('CI workflow includes hidden .lighthouseci files in artifact upload and skips binaries in privacy grep', () => {
  const ciWorkflow = fs.readFileSync(
    path.resolve(__dirname, '..', '.github', 'workflows', 'ci.yml'),
    'utf8',
  );
  const uploadSection = ciWorkflow.match(/- name: Upload Lighthouse CI reports[\s\S]*?(?=\n  [a-z0-9_-]+:|\n      - name:|$)/i);
  assert.ok(uploadSection, 'Upload Lighthouse CI reports step not found');
  assert.match(uploadSection[0], /path:[ \t]*\.lighthouseci\//);
  assert.match(uploadSection[0], /include-hidden-files:[ \t]*true/);

  const patternCalls = [...ciWorkflow.matchAll(/check_pattern\s+"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(patternCalls.length >= 7, 'Expected privacy guard check_pattern calls');
  for (const flags of patternCalls) {
    assert.match(flags, /I/, `Privacy grep flags "${flags}" must include -I to skip binary files`);
  }
});
