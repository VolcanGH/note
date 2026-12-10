// Note — service worker: fa aprire l'app anche senza rete.
// Tiene in cache i file dell'app. Quando esce una versione nuova (cambia VERSIONE in versione.js)
// la cache vecchia viene buttata.

importScripts('versione.js');

var PREFISSO = 'note-v';
var NOME_CACHE = PREFISSO + self.VERSIONE;
// "./" è la pagina: qualunque indirizzo dell'app (anche index.html) viene servito da lì.
var FILE_APP = [
  './', 'stile.css', 'versione.js', 'logica.js', 'db.js', 'disegno.js', 'app.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', function (evento) {
  evento.waitUntil(
    caches.open(NOME_CACHE).then(function (cache) {
      // cache: 'reload' = scarica davvero dalla rete, saltando la cache del browser
      // (GitHub Pages tiene i file per 10 minuti: senza questo si rischia di salvare la versione vecchia).
      return Promise.all(FILE_APP.map(function (file) {
        return fetch(new Request(file, { cache: 'reload' })).then(function (risposta) {
          if (!risposta.ok) throw new Error('Impossibile scaricare ' + file);
          return cache.put(file, risposta);
        });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (evento) {
  evento.waitUntil(
    caches.keys().then(function (nomi) {
      return Promise.all(nomi
        .filter(function (nome) { return nome.indexOf(PREFISSO) === 0 && nome !== NOME_CACHE; })
        .map(function (nome) { return caches.delete(nome); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (evento) {
  var richiesta = evento.request;
  if (richiesta.method !== 'GET') return;
  if (new URL(richiesta.url).origin !== self.location.origin) return;

  evento.respondWith(
    caches.open(NOME_CACHE)
      .then(function (cache) { return cache.match(richiesta, { ignoreSearch: true }); })
      .catch(function () { return undefined; })
      .then(function (salvata) {
        if (salvata) return salvata;
        if (richiesta.mode === 'navigate') {
          return caches.match('./', { ignoreSearch: true }).then(function (pagina) { return pagina || fetch(richiesta); });
        }
        return fetch(richiesta);
      })
  );
});
