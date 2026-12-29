'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { copyReports, savedReports, writePresetConfig } = require('../scripts/run-lighthouse.js');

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

test('writePresetConfig strips startServerCommand and applies preset settings', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-lhci-cfg-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const configPath = writePresetConfig(root, { preset: 'desktop' });
  const written = JSON.parse(fs.readFileSync(configPath, 'utf8'));

  assert.equal(written.ci.collect.startServerCommand, undefined);
  assert.equal(written.ci.collect.startServerReadyPattern, undefined);
  assert.equal(written.ci.collect.settings.preset, 'desktop');
});
