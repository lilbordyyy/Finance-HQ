'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { renderAllPages } = require('../src/template.js');

const REPO_ROOT = path.resolve(__dirname, '..');

function buildSite({ check = false, root = REPO_ROOT } = {}) {
  const pages = renderAllPages({ root });
  const drift = [];
  for (const page of pages) {
    const target = path.join(root, page.path);
    const expected = Buffer.from(page.content.replace(/\r\n?/g, '\n'), 'utf8');
    let current;
    try {
      current = fs.readFileSync(target);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    if (!current || !current.equals(expected)) {
      drift.push(page.path);
      if (!check) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, expected);
      }
    }
  }

  if (check && drift.length > 0) {
    console.error(`Generated storefront drift detected: ${drift.join(', ')}. Run \`npm run build\`.`);
    return false;
  }
  if (check) {
    console.log('Generated English and Bangla pages are up to date.');
  } else {
    console.log(`Generated ${pages.map(({ path: pagePath }) => pagePath).join(' and ')}.`);
  }
  return true;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.some((argument) => argument !== '--check')) {
    console.error('Usage: node scripts/build-site.js [--check]');
    process.exitCode = 2;
  } else {
    try {
      if (!buildSite({ check: args.includes('--check') })) process.exitCode = 1;
    } catch (error) {
      console.error(`Site build failed: ${error.message}`);
      process.exitCode = 1;
    }
  }
}

module.exports = { buildSite, renderAllPages };
