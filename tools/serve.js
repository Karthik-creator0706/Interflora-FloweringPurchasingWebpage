// serve.js - a tiny web server with no installs needed.
// Run from the project folder:   node tools/serve.js
// Then open:                      http://localhost:8080/
//
// Why do we need this? Browsers block fetch() of JSON files when you open
// a page by double-clicking it (file://). A server makes the files load over http://.

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 8080;
const TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.jpe': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif'
};

http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.join(ROOT, urlPath);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) {   // like GitHub Pages: unknown address -> 404.html (it forwards old links to pages/)
      res.writeHead(404, { 'Content-Type': 'text/html' });
      return fs.createReadStream(path.join(ROOT, '404.html')).pipe(res);
    }
    // no-store = always send the newest file, so your edits show up on refresh
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, () => console.log(`Serving on http://localhost:${PORT}/  (Ctrl+C to stop)`));
