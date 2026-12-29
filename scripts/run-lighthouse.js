'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { chromium } = require('@playwright/test');

const repoRoot = path.resolve(__dirname, '..');
const reportDir = path.join(repoRoot, '.lighthouseci');
const lhciBin = path.join(repoRoot, 'node_modules', '@lhci', 'cli', 'src', 'cli.js');
const serveScript = path.join(repoRoot, 'scripts', 'serve-site.js');
const config = JSON.parse(fs.readFileSync(path.join(repoRoot, 'lighthouserc.json'), 'utf8'));
const env = { ...process.env };
if (!env.CHROME_PATH) env.CHROME_PATH = chromium.executablePath();

function runStatus(args, cwd = repoRoot) {
  const result = spawnSync(process.execPath, [lhciBin, ...args], {
    cwd,
    env,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

function runRequired(args, cwd = repoRoot) {
  const status = runStatus(args, cwd);
  if (status !== 0) {
    throw new Error(`Lighthouse CI command failed (${args.join(' ')}), exit ${status}.`);
  }
}

function runAsync(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [lhciBin, ...args], {
      cwd,
      env,
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('close', (code) => resolve(code ?? 1));
  });
}

function savedReports(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((file) => /^lhr-\d+(-\d+)?\.json$/.test(file));
}

function startSharedServer() {
  const readyPattern = new RegExp(
    config.ci?.collect?.startServerReadyPattern || 'Storefront test server listening',
    'i',
  );
  return new Promise((resolve, reject) => {
    const server = spawn(process.execPath, [serveScript], {
      cwd: repoRoot,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      server.kill();
      reject(new Error('Timed out waiting for storefront test server.'));
    }, 30_000);

    const onData = (chunk) => {
      const text = chunk.toString();
      output += text;
      process.stdout.write(text);
      if (!settled && readyPattern.test(output)) {
        settled = true;
        clearTimeout(timeout);
        resolve(server);
      }
    };

    server.stdout.on('data', onData);
    server.stderr.on('data', (chunk) => process.stderr.write(chunk));
    server.on('error', (error) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(error);
      }
    });
    server.on('exit', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`Storefront test server exited early with code ${code ?? 1}.`));
      }
    });
  });
}

function writePresetConfig(dir, extraSettings = {}) {
  const collect = { ...(config.ci?.collect || {}) };
  delete collect.startServerCommand;
  delete collect.startServerReadyPattern;
  delete collect.startServerReadyTimeout;
  collect.settings = {
    ...(collect.settings || {}),
    ...extraSettings,
  };
  const presetConfig = {
    ci: {
      ...config.ci,
      collect,
    },
  };
  const configPath = path.join(dir, 'lighthouserc.json');
  fs.writeFileSync(configPath, JSON.stringify(presetConfig, null, 2));
  return configPath;
}

function copyReports(fromDir, toDir) {
  const files = savedReports(fromDir);
  if (files.length === 0) {
    throw new Error(`Lighthouse collection produced no reports in ${fromDir}.`);
  }
  fs.mkdirSync(toDir, { recursive: true });
  for (const file of files) {
    fs.copyFileSync(path.join(fromDir, file), path.join(toDir, file));
  }
  return files;
}

async function main() {
  runRequired(['healthcheck', '--fatal']);

  const mobileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-lhci-mobile-'));
  const desktopDir = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-lhci-desktop-'));
  let server = null;

  try {
    const mobileConfig = writePresetConfig(mobileDir);
    const desktopConfig = writePresetConfig(desktopDir, { preset: 'desktop' });

    server = await startSharedServer();

    const [mobileCollectStatus, desktopCollectStatus] = await Promise.all([
      runAsync(['collect', `--config=${mobileConfig}`], mobileDir),
      runAsync(['collect', `--config=${desktopConfig}`], desktopDir),
    ]);

    if (mobileCollectStatus !== 0 || desktopCollectStatus !== 0) {
      const failed = [
        mobileCollectStatus !== 0 ? `mobile (exit ${mobileCollectStatus})` : null,
        desktopCollectStatus !== 0 ? `desktop (exit ${desktopCollectStatus})` : null,
      ].filter(Boolean);
      throw new Error(`Lighthouse collect failed for: ${failed.join(', ')}.`);
    }

    const mobileLhrDir = path.join(mobileDir, '.lighthouseci');
    const desktopLhrDir = path.join(desktopDir, '.lighthouseci');

    const mobilePassed = runStatus(['assert', '--lhr', mobileLhrDir]) === 0;
    const desktopPassed = runStatus(['assert', '--lhr', desktopLhrDir]) === 0;

    fs.rmSync(reportDir, { recursive: true, force: true });
    fs.mkdirSync(reportDir, { recursive: true });
    copyReports(mobileLhrDir, reportDir);
    copyReports(desktopLhrDir, reportDir);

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
  } finally {
    if (server && !server.killed) server.kill();
    fs.rmSync(mobileDir, { recursive: true, force: true });
    fs.rmSync(desktopDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
