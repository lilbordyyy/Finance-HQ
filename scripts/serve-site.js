const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const siteRoot = path.resolve(__dirname, '..', '_site');
const requiredPages = ['index.html', path.join('bn', 'index.html')];
const missingPages = requiredPages.filter((file) => !fs.existsSync(path.join(siteRoot, file)));
if (missingPages.length > 0) {
  console.error(`Missing _site/${missingPages.join(' and _site/')}. Run \`npm run stage\` before starting the test server.`);
  process.exit(1);
}
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
};
const server = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let pathname;
  let search;
  try {
    const requestUrl = new URL(request.url, 'http://localhost');
    pathname = decodeURIComponent(requestUrl.pathname);
    search = requestUrl.search;
  } catch {
    response.writeHead(400).end();
    return;
  }

  const filePath = path.resolve(siteRoot, `.${pathname}`);
  if (filePath !== siteRoot && !filePath.startsWith(`${siteRoot}${path.sep}`)) {
    response.writeHead(404).end();
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error) {
      response.writeHead(404).end();
      return;
    }

    if (stats.isDirectory() && !pathname.endsWith('/')) {
      response.writeHead(301, { Location: `${pathname}/${search}` }).end();
      return;
    }

    const targetPath = stats.isDirectory() ? path.join(filePath, 'index.html') : filePath;
    fs.stat(targetPath, (targetError, targetStats) => {
      if (targetError || !targetStats.isFile()) {
        response.writeHead(404).end();
        return;
      }

    response.writeHead(200, {
      'Cache-Control': 'no-store',
      'Content-Length': targetStats.size,
      'Content-Type': contentTypes[path.extname(targetPath)] || 'application/octet-stream',
    });
    if (request.method === 'HEAD') {
      response.end();
    } else {
      fs.createReadStream(targetPath).pipe(response);
    }
    });
  });
});

const port = Number(process.env.PORT || 4173);
server.listen(port, '127.0.0.1', () => {
  console.log(`Storefront test server listening at http://127.0.0.1:${port}`);
});
