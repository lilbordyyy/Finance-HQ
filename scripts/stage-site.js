'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const siteRoot = path.join(repoRoot, '_site');
const site = JSON.parse(fs.readFileSync(path.join(repoRoot, 'content', 'site.json'), 'utf8'));
const staticFiles = [
  'index.html',
  'styles.css',
  'theme.js',
  'lightbox.js',
  'demo.js',
  'robots.txt',
  'sitemap.xml',
];
const assetFiles = [
  'assets/favicon.svg',
  ...Object.values(site.previews || {}).flatMap((preview) => [preview.png, preview.webp]),
];

fs.rmSync(siteRoot, { recursive: true, force: true });
fs.mkdirSync(siteRoot, { recursive: true });

for (const file of staticFiles) {
  fs.copyFileSync(path.join(repoRoot, file), path.join(siteRoot, file));
}

fs.mkdirSync(path.join(siteRoot, 'bn'), { recursive: true });
fs.copyFileSync(
  path.join(repoRoot, 'bn', 'index.html'),
  path.join(siteRoot, 'bn', 'index.html'),
);

fs.mkdirSync(path.join(siteRoot, 'assets'), { recursive: true });
for (const asset of new Set(assetFiles)) {
  const dest = path.join(siteRoot, asset);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(repoRoot, asset), dest);
}

console.log(`Staged static storefront files into ${path.relative(repoRoot, siteRoot)}/`);
