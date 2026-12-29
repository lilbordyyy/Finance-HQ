'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const siteRoot = path.join(repoRoot, '_site');
const staticFiles = [
  'index.html',
  'styles.css',
  'lightbox.js',
  'demo.js',
  'robots.txt',
  'sitemap.xml',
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
fs.cpSync(path.join(repoRoot, 'assets'), path.join(siteRoot, 'assets'), {
  recursive: true,
});

console.log(`Staged static storefront files into ${path.relative(repoRoot, siteRoot)}/`);
