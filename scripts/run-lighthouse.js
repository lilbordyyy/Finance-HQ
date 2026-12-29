'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('@playwright/test');

const repoRoot = path.resolve(__dirname, '..');
const lhciBin = path.join(
  repoRoot,
  'node_modules',
  '@lhci',
  'cli',
  'src',
  'cli.js'
);
const env = { ...process.env };
if (!env.CHROME_PATH) {
  env.CHROME_PATH = chromium.executablePath();
}

const result = spawnSync(process.execPath, [lhciBin, 'autorun'], {
  cwd: repoRoot,
  env,
  stdio: 'inherit',
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
