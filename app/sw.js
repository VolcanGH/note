// Note — service worker: fa aprire l'app anche senza rete.
// Tiene in cache i file dell'app. Quando esce una versione nuova (cambia VERSIONE in versione.js)
// la cache vecchia viene buttata.

importScripts('versione.js');
// Se il sito ha servito versione.js vuoto (è successo il 15/12/2026) questo service worker non si installa:
// resta quello di prima, con la sua copia dei file che funziona.
if (!self.VERSIONE) throw new Error('versione.js vuoto o illeggibile');

var PREFISSO = 'note-v';
var NOME_CACHE = PREFISSO + self.VERSIONE;
// "./" è la pagina: qualunque indirizzo dell'app (anche index.html) viene servito da lì.
var FILE_APP = [
  './', 'stile.css', 'versione.js', 'logica.js', 'db.js', 'disegno.js', 'app.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', function (evento) {
  // Prima si scaricano e si controllano TUTTI i file, poi si salvano: se uno manca o arriva vuoto
  // (GitHub Pages a volte serve file vuoti) questa versione non si installa e la copia di prima resta intatta.
  // cache: 'reload' = scarica davvero dalla rete, saltando la cache del browser
  // (GitHub Pages tiene i file per 10 minuti: senza questo si rischia di salvare la versione vecchia).
  evento.waitUntil(
    Promise.all(FILE_APP.map(function (file) {
      // "?v=" rende l'indirizzo nuovo a ogni versione: così nemmeno la cache di GitHub può rispondere con un file vecchio
      // (una versione mista, con pagina nuova e programma vecchio, non si installa). Si salva sotto il nome senza "?v=".
      var nuovo = file + (file.indexOf('?') < 0 ? '?' : '&') + 'v=' + self.VERSIONE;
      return fetch(new Request(nuovo, { cache: 'reload' })).then(function (risposta) {
        if (!risposta.ok) throw new Error('Impossibile scaricare ' + file);
        return risposta.clone().arrayBuffer().then(function (b) {
          if (!b.byteLength) throw new Error('File vuoto: ' + file);
          return [file, risposta];
        });
      });
    })).then(function (scaricati) {
      return caches.open(NOME_CACHE).then(function (cache) {
        return Promise.all(scaricati.map(function (x) { return cache.put(x[0], x[1]); }));
      });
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
  var indirizzo = new URL(richiesta.url);
  if (indirizzo.origin !== self.location.origin) return;
  // Il controllo del pulsante Riprova deve vedere il sito vero, non la copia sul telefono.
  if (indirizzo.searchParams.has('controllo')) return;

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
