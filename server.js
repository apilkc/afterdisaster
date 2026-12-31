const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
};
// Only these files and folders are served.
const PUBLIC = ['index.html', 'favicon.svg', 'og-image.png', 'css', 'js', 'fonts'];
const STATIC_FILES = new Map();
for (const entry of PUBLIC) {
  const isFolder = fs.statSync(path.join(__dirname, entry)).isDirectory();
  for (const file of isFolder ? fs.readdirSync(path.join(__dirname, entry)).map(f => `${entry}/${f}`) : [entry]) {
    const type = TYPES[path.extname(file)];
    if (type) STATIC_FILES.set('/' + file, { file, type, compress: !/png|woff2/.test(file), cache: 'public, max-age=300' });
  }
}
STATIC_FILES.set('/', STATIC_FILES.get('/index.html'));

const cache = new Map();
for (const [route, meta] of STATIC_FILES.entries()) {
  const raw = fs.readFileSync(path.join(__dirname, meta.file));
  cache.set(route, {
    ...meta,
    raw,
    gz: meta.compress ? zlib.gzipSync(raw) : null,
  });
}

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (reqUrl.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  const entry = cache.get(reqUrl.pathname);
  if (!entry) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const acceptsGzip = entry.gz && /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
  const body = acceptsGzip ? entry.gz : entry.raw;
  const headers = {
    'Content-Type': entry.type,
    'Cache-Control': entry.cache,
    'Content-Length': body.length,
    'Vary': 'Accept-Encoding',
  };
  if (acceptsGzip) headers['Content-Encoding'] = 'gzip';

  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
