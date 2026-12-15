// server-statico.js — serve la cartella del progetto in locale, SOLO per le prove nel browser.
// Avvio: node "App note per smartphone/prove/server-statico.js"  →  http://localhost:8767/app/
const http = require('http'), fs = require('fs'), path = require('path');
const RADICE = path.join(__dirname, '..');
const PORTA = Number(process.env.PORT) || 8767;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8'
};
http.createServer((req, res) => {
  let percorso = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (percorso.endsWith('/')) percorso += 'index.html';
  const file = path.normalize(path.join(RADICE, percorso));
  const dentro = file.startsWith(RADICE + path.sep);
  if (!dentro || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Non trovato: ' + percorso);
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  // Prova del guasto del 15/12/2026: con il cookie vuoti=stile.css,app.js quei file arrivano vuoti, come da GitHub.
  const vuoti = (/(?:^|;\s*)vuoti=([^;]*)/.exec(req.headers.cookie || '') || [])[1];
  if (vuoti && decodeURIComponent(vuoti).split(',').includes(path.basename(file))) return res.end();
  fs.createReadStream(file).pipe(res);
}).listen(PORTA, '127.0.0.1', () => console.log('Prove su http://localhost:' + PORTA + '/app/'));
