'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { startServer } = require('../scripts/serve-site.js');

function requestRaw(port, method, rawPath) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, method, path: rawPath },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

test('serve-site rejects null bytes, normalizes redirects, handles methods, and serves files', async (t) => {
  const siteRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-hq-serve-'));
  fs.mkdirSync(path.join(siteRoot, 'bn'), { recursive: true });
  fs.writeFileSync(path.join(siteRoot, 'index.html'), '<h1>EN</h1>\n');
  fs.writeFileSync(path.join(siteRoot, 'bn', 'index.html'), '<h1>BN</h1>\n');

  const server = await startServer({ siteRoot, port: 0 });
  const address = server.address();
  const port = address.port;

  t.after(() => new Promise((resolve) => {
    server.close(() => {
      fs.rmSync(siteRoot, { recursive: true, force: true });
      resolve();
    });
  }));

  const nullByte = await requestRaw(port, 'GET', '/%00');
  assert.equal(nullByte.statusCode, 400);

  const doubleSlashRedirect = await requestRaw(port, 'GET', '/%2fbn');
  assert.equal(doubleSlashRedirect.statusCode, 301);
  assert.equal(doubleSlashRedirect.headers.location, '/bn/');

  const post = await requestRaw(port, 'POST', '/');
  assert.equal(post.statusCode, 405);
  assert.equal(post.headers.allow, 'GET, HEAD');

  const missing = await requestRaw(port, 'GET', '/does-not-exist.html');
  assert.equal(missing.statusCode, 404);

  const getOk = await requestRaw(port, 'GET', '/');
  assert.equal(getOk.statusCode, 200);
  assert.equal(getOk.body, '<h1>EN</h1>\n');

  const headOk = await requestRaw(port, 'HEAD', '/bn/');
  assert.equal(headOk.statusCode, 200);
  assert.equal(headOk.body, '');
});
