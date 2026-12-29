'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require('@playwright/test');

const repoRoot = path.resolve(__dirname, '..');
const reportDir = path.join(repoRoot, '.lighthouseci');
const lhciBin = path.join(repoRoot, 'node_modules', '@lhci', 'cli', 'src', 'cli.js');
const config = JSON.parse(fs.readFileSync(path.join(repoRoot, 'lighthouserc.json'), 'utf8'));
const env = { ...process.env };
if (!env.CHROME_PATH) env.CHROME_PATH = chromium.executablePath();

function runStatus(args) {
  const result = spawnSync(process.execPath, [lhciBin, ...args], {
    cwd: repoRoot,
    env,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

function runRequired(args) {
  const status = runStatus(args);
  if (status !== 0) {
    throw new Error(`Lighthouse CI command failed (${args.join(' ')}), exit ${status}.`);
  }
}

function savedReports() {
  if (!fs.existsSync(reportDir)) return [];
  return fs.readdirSync(reportDir).filter((file) => /^lhr-\d+(-\d+)?\.json$/.test(file));
}

function runDesktopPass() {
  const previous = new Set(savedReports());
  const chromeFlags = config.ci?.collect?.settings?.chromeFlags || [];
  const flagArgs = (Array.isArray(chromeFlags) ? chromeFlags : [String(chromeFlags)])
    .filter(Boolean)
    .map((flag) => `--settings.chromeFlags=${flag}`);

  runRequired([
    'collect',
    '--additive',
    '--settings.preset=desktop',
    ...flagArgs,
  ]);

  const newReports = savedReports().filter((file) => !previous.has(file));
  if (newReports.length === 0) {
    throw new Error('Desktop collection produced no Lighthouse reports.');
  }

  const isolatedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-lighthouse-desktop-'));
  try {
    for (const file of newReports) {
      fs.copyFileSync(path.join(reportDir, file), path.join(isolatedDir, file));
    }
    return runStatus(['assert', '--lhr', isolatedDir]) === 0;
  } finally {
    fs.rmSync(isolatedDir, { recursive: true, force: true });
  }
}

let mobilePassed = false;
let desktopPassed = false;

try {
  runRequired(['healthcheck', '--fatal']);
  runRequired(['collect']);
  mobilePassed = runStatus(['assert']) === 0;
  desktopPassed = runDesktopPass();
  if (runStatus(['upload']) !== 0) {
    console.error('WARNING: Lighthouse filesystem upload failed.');
  }
  if (!mobilePassed || !desktopPassed) {
    const failed = [
      !mobilePassed ? 'mobile' : null,
      !desktopPassed ? 'desktop' : null,
    ].filter(Boolean);
    throw new Error(`Lighthouse assertions failed for: ${failed.join(', ')}.`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
