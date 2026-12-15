// controlla-online.js — dopo ogni pubblicazione: i file che GitHub Pages serve sono identici a quelli del repository?
// Il 15/12/2026 GitHub ha servito vuoti stile.css, sw.js e le icone per giorni: l'app sul telefono restava bianca.
// Uso: node prove/controlla-online.js   (esce con errore se anche un solo file è diverso o vuoto)
const fs = require('fs'), path = require('path'), https = require('https');
const SITO = 'https://volcangh.github.io/note/app/';
const CARTELLA = path.join(__dirname, '..', 'app');
const FILE = ['index.html', 'stile.css', 'versione.js', 'logica.js', 'db.js', 'disegno.js', 'app.js', 'sw.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

function scarica(url) {
  return new Promise((ok, ko) => {
    https.get(url, { headers: { 'Cache-Control': 'no-cache' } }, (r) => {
      const pezzi = [];
      r.on('data', (p) => pezzi.push(p));
      r.on('end', () => ok({ stato: r.statusCode, corpo: Buffer.concat(pezzi) }));
    }).on('error', ko);
  });
}

// Git su Windows può salvare i file di testo con a capo diversi: si confrontano senza \r.
const senzaCR = (b, testo) => (testo ? Buffer.from(b.toString('utf8').replace(/\r/g, '')) : b);

(async () => {
  let male = 0;
  for (const f of FILE) {
    const testo = !/\.png$/.test(f);
    const locale = senzaCR(fs.readFileSync(path.join(CARTELLA, f)), testo);
    const online = await scarica(SITO + f + '?controllo=' + Date.now());
    const corpo = senzaCR(online.corpo, testo);
    const ok = online.stato === 200 && corpo.length > 0 && corpo.equals(locale);
    if (!ok) male++;
    console.log((ok ? 'ok    ' : 'MALE  ') + f + '  online ' + online.corpo.length + ' byte, qui ' + locale.length + (online.stato !== 200 ? ' (stato ' + online.stato + ')' : ''));
  }
  console.log(male ? '\n' + male + ' file online diversi dal repository.' : '\nTutti i file online sono identici.');
  process.exit(male ? 1 : 0);
})();
