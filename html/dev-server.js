// Local preview with the same URL rules as vercel.json (cleanUrls, no trailing slash).
// No dependencies:  node dev-server.js  [port]
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const port = Number(process.argv[2] || process.env.PORT || 3000);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.eot': 'application/vnd.ms-fontobject',
};

const isFile = (file) => fs.existsSync(file) && fs.statSync(file).isFile();

function redirect(res, location) {
  res.writeHead(308, { Location: location });
  res.end();
}

function send(res, status, file) {
  res.writeHead(status, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  const [rawPath, query] = req.url.split('?');
  const suffix = query ? `?${query}` : '';
  let pathname;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch {
    res.writeHead(400);
    return res.end('Bad request');
  }
  // one leading slash only, so a redirect can never leave this host
  const safe = rawPath.replace(/^\/+/, '/');

  if (safe.length > 1 && safe.endsWith('/')) return redirect(res, safe.replace(/\/+$/, '') + suffix);
  if (safe === '/index' || safe === '/index.html') return redirect(res, `/${suffix}`);
  if (safe.endsWith('.html')) return redirect(res, safe.slice(0, -5) + suffix);

  const target = path.join(root, pathname === '/' ? 'index.html' : pathname);
  if (target.startsWith(root + path.sep)) {
    if (isFile(target)) return send(res, 200, target);
    if (isFile(`${target}.html`)) return send(res, 200, `${target}.html`);
  }
  return send(res, 404, path.join(root, '404.html'));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
