'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '..');
const reportDir = path.join(repoRoot, '.lighthouseci');
const lhciBin = path.join(repoRoot, 'node_modules', '@lhci', 'cli', 'src', 'cli.js');
const serveScript = path.join(repoRoot, 'scripts', 'serve-site.js');
const defaultConfigPath = path.join(repoRoot, 'lighthouserc.json');
const env = { ...process.env };

function loadConfig(configPath = defaultConfigPath) {
  return JSON.parse(fs.readFileSync(configPath, 'utf8'));
}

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

function savedReports(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((file) => /^lhr-\d+(-\d+)?\.json$/.test(file));
}

function resolveServerPort(config) {
  const urls = config?.ci?.collect?.url;
  const firstUrl = Array.isArray(urls) ? urls[0] : urls;
  if (typeof firstUrl === 'string') {
    try {
      const parsed = new URL(firstUrl);
      if (parsed.port) return parsed.port;
    } catch {}
  }
  return '4173';
}

function startSharedServer(config) {
  const readyPattern = new RegExp(
    config.ci?.collect?.startServerReadyPattern || 'Storefront test server listening',
    'i',
  );
  return new Promise((resolve, reject) => {
    const server = spawn(process.execPath, [serveScript], {
      cwd: repoRoot,
      env: { ...env, PORT: resolveServerPort(config) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (server.exitCode === null && server.signalCode === null) server.kill();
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

function writePresetConfig(dir, extraSettings = {}, baseConfig = loadConfig(), uploadOutputDir = null) {
  const collect = { ...(baseConfig.ci?.collect || {}) };
  delete collect.startServerCommand;
  delete collect.startServerReadyPattern;
  delete collect.startServerReadyTimeout;
  collect.settings = {
    ...(collect.settings || {}),
    ...extraSettings,
  };
  const upload = { ...(baseConfig.ci?.upload || {}) };
  if (uploadOutputDir) {
    upload.outputDir = uploadOutputDir;
  }
  const presetConfig = {
    ci: {
      ...baseConfig.ci,
      collect,
      upload,
    },
  };
  const configPath = path.join(dir, 'lighthouserc.json');
  fs.writeFileSync(configPath, JSON.stringify(presetConfig, null, 2));
  return configPath;
}

function uniqueReportFilename(toDir, originalName) {
  let candidate = originalName;
  if (!fs.existsSync(path.join(toDir, candidate))) return candidate;
  const match = /^lhr-(\d+)(?:-\d+)?\.json$/.exec(originalName);
  const base = match ? `lhr-${match[1]}` : originalName.replace(/\.json$/, '');
  let suffix = 1;
  do {
    candidate = `${base}-${suffix}.json`;
    suffix += 1;
  } while (fs.existsSync(path.join(toDir, candidate)));
  return candidate;
}

function copyReports(fromDir, toDir) {
  const files = savedReports(fromDir);
  if (files.length === 0) {
    throw new Error(`Lighthouse collection produced no reports in ${fromDir}.`);
  }
  fs.mkdirSync(toDir, { recursive: true });
  const copied = [];
  for (const file of files) {
    const destName = uniqueReportFilename(toDir, file);
    fs.copyFileSync(path.join(fromDir, file), path.join(toDir, destName));
    copied.push(destName);
  }
  return copied;
}

function preserveAssertionResults(fromDir, toDir) {
  const source = path.join(fromDir, 'assertion-results.json');
  if (fs.existsSync(source)) {
    fs.mkdirSync(toDir, { recursive: true });
    fs.copyFileSync(source, path.join(toDir, 'assertion-results.json'));
  }
}

async function main() {
  if (!env.CHROME_PATH) {
    const { chromium } = require('@playwright/test');
    env.CHROME_PATH = chromium.executablePath();
  }
  const config = loadConfig();
  runRequired(['healthcheck', '--fatal']);

  const mobileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-lhci-mobile-'));
  const desktopDir = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-lhci-desktop-'));
  const presets = [
    { name: 'mobile', dir: mobileDir, settings: {} },
    { name: 'desktop', dir: desktopDir, settings: { preset: 'desktop' } },
  ];
  let server = null;

  try {
    fs.rmSync(reportDir, { recursive: true, force: true });
    fs.mkdirSync(reportDir, { recursive: true });

    server = await startSharedServer(config);

    const collectFailures = [];
    const assertFailures = [];

    // Run sequentially against the single shared server to avoid CPU contention,
    // and upload each preset to its own subfolder so mobile and desktop manifests stay separate.
    for (const preset of presets) {
      const presetReportDir = path.join(reportDir, preset.name);
      const presetConfig = writePresetConfig(preset.dir, preset.settings, config, presetReportDir);
      const lhrDir = path.join(preset.dir, '.lighthouseci');

      const collectStatus = runStatus(['collect', `--config=${presetConfig}`], preset.dir);
      if (collectStatus !== 0) {
        collectFailures.push(`${preset.name} (exit ${collectStatus})`);
        continue;
      }

      const assertPassed = runStatus(['assert', '--lhr', lhrDir], preset.dir) === 0;
      if (!assertPassed) {
        assertFailures.push(preset.name);
      }

      copyReports(lhrDir, presetReportDir);
      preserveAssertionResults(lhrDir, presetReportDir);
      if (runStatus(['upload', `--config=${presetConfig}`], preset.dir) !== 0) {
        console.error(`WARNING: Lighthouse filesystem upload failed for ${preset.name}.`);
      }
    }

    if (collectFailures.length > 0) {
      throw new Error(`Lighthouse collect failed for: ${collectFailures.join(', ')}.`);
    }
    if (assertFailures.length > 0) {
      throw new Error(`Lighthouse assertions failed for: ${assertFailures.join(', ')}.`);
    }
  } finally {
    if (server && server.exitCode === null && server.signalCode === null) server.kill();
    fs.rmSync(mobileDir, { recursive: true, force: true });
    fs.rmSync(desktopDir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { copyReports, resolveServerPort, savedReports, writePresetConfig };
