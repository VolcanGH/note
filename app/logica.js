// Note — logica pura: niente schermo, niente memoria.
// Tutte le funzioni ricevono dati e restituiscono dati nuovi (non modificano quelli ricevuti),
// così si possono provare da sole con prove/prova-logica.js.
(function (radice) {
  'use strict';

  var contatore = 0;
  function nuovoId() {
    contatore = (contatore + 1) % 1296;
    return Date.now().toString(36) + contatore.toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function pulisci(testo) { return String(testo == null ? '' : testo).replace(/\s+$/g, '').replace(/^\s+/g, ''); }

  // ---- Note rapide ---------------------------------------------------------

  // Una nota rapida: testo, spunta, sottoattività.
  function nuovaRapida(testo, sotto, ora) {
    return {
      id: nuovoId(),
      testo: pulisci(testo),
      fatta: false,
      creata: ora || Date.now(),
      completata: null,
      aperta: true, // sottoattività visibili nell'elenco
      sotto: pulisciSotto(sotto || [])
    };
  }

  function nuovaSotto(testo) { return { id: nuovoId(), testo: pulisci(testo), fatta: false }; }

  // Toglie le sottoattività senza testo e dà un id a quelle nuove.
  function pulisciSotto(sotto) {
    return sotto
      .map(function (s) { return { id: s.id || nuovoId(), testo: pulisci(s.testo), fatta: !!s.fatta }; })
      .filter(function (s) { return s.testo !== ''; });
  }

  // Aperte: le più nuove in alto. Completate: le ultime completate in alto.
  function ordinaRapide(lista) {
    var aperte = lista.filter(function (r) { return !r.fatta; })
      .sort(function (a, b) { return b.creata - a.creata; });
    var completate = lista.filter(function (r) { return r.fatta; })
      .sort(function (a, b) { return (b.completata || 0) - (a.completata || 0); });
    return { aperte: aperte, completate: completate };
  }

  function copia(r) {
    var c = {};
    for (var k in r) c[k] = r[k];
    c.sotto = (r.sotto || []).map(function (s) { return { id: s.id, testo: s.testo, fatta: s.fatta }; });
    return c;
  }

  // Spunta (o toglie la spunta) al titolo della nota.
  // Il titolo si completa per conto suo: le sottoattività restano come sono, in tutti e due i sensi.
  function spuntaRapida(r, fatta, ora) {
    var c = copia(r);
    c.fatta = !!fatta;
    c.completata = fatta ? (ora || Date.now()) : null;
    return c;
  }

  // Spunta una sottoattività. Il titolo non cambia: anche con tutte le sottoattività fatte
  // la nota resta dov'è finché non si spunta il titolo (scelta del 10/12/2026).
  function spuntaSotto(r, idSotto, fatta) {
    var c = copia(r);
    c.sotto.forEach(function (s) { if (s.id === idSotto) s.fatta = !!fatta; });
    return c;
  }

  // "2 / 5" accanto al testo; niente se non ci sono sottoattività.
  function conteggio(r) {
    if (!r.sotto || r.sotto.length === 0) return '';
    var fatte = r.sotto.filter(function (s) { return s.fatta; }).length;
    return fatte + ' / ' + r.sotto.length;
  }

  // Salvataggio dalla scheda di modifica: testo e sottoattività nuovi, il resto resta.
  // Restituisce null se non c'è più niente da salvare (testo vuoto e nessuna sottoattività).
  function aggiornaRapida(r, testo, sotto, ora) {
    var c = copia(r);
    c.testo = pulisci(testo);
    c.sotto = pulisciSotto(sotto);
    if (c.testo === '' && c.sotto.length === 0) return null;
    // Testo vuoto ma sottoattività scritte: la prima diventa il testo della nota.
    if (c.testo === '' && c.sotto.length > 0) {
      c.testo = c.sotto[0].testo;
      c.sotto = c.sotto.slice(1);
    }
    return c;
  }

  // Due note rapide sono uguali se testo e sottoattività coincidono (per non salvare a vuoto).
  function ugualiRapide(a, b) {
    if (!a || !b) return false;
    if (pulisci(a.testo) !== pulisci(b.testo)) return false;
    var sa = pulisciSotto(a.sotto || []), sb = pulisciSotto(b.sotto || []);
    if (sa.length !== sb.length) return false;
    for (var i = 0; i < sa.length; i++) {
      if (sa[i].testo !== sb[i].testo || sa[i].fatta !== sb[i].fatta) return false;
    }
    return true;
  }

  // ---- Note lunghe ---------------------------------------------------------

  // Una nota lunga: titolo, testo (in HTML, con il grassetto), cartella, fissata in alto.
  // "testo" è la copia senza formattazione: serve alla ricerca e al titolo della box.
  function nuovaLunga(cartella, ora) {
    var t = ora || Date.now();
    return { id: nuovoId(), titolo: '', html: '', testo: '', cartella: cartella || null, fissata: false, creata: t, modificata: t };
  }

  // Dal testo con la formattazione al testo semplice, una riga per ogni a capo.
  function testoDaHtml(html) {
    return String(html || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<(div|p)(\s[^>]*)?>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'')
      .replace(/&amp;/g, '&')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/^\s+|\s+$/g, '');
  }

  // Cosa si legge sulla box: il titolo, altrimenti la prima riga del testo, altrimenti «Disegno».
  function titoloBox(n) {
    var t = pulisci(n.titolo);
    if (t) return t;
    var righe = String(n.testo || '').split('\n').map(pulisci).filter(Boolean);
    if (righe.length) return righe[0].length > 80 ? righe[0].slice(0, 80) + '…' : righe[0];
    if (disegniUsati(n.html).length) return 'Disegno';
    if (fotoUsate(n.html).length) return 'Foto';
    return 'Senza titolo';
  }

  // ---- Foto ----------------------------------------------------------------
  // Una foto sta nel testo come <img data-foto="id"> (senza l'immagine dentro);
  // l'immagine vera è nell'archivio "foto", così le note restano leggere.

  function fotoUsate(html) {
    var ids = [], re = /data-foto="([^"]+)"/g, m;
    while ((m = re.exec(String(html || '')))) if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
    return ids;
  }

  // Le misure della foto rimpicciolita: il lato lungo al massimo "lato", le proporzioni restano.
  function misuraRidotta(larghezza, altezza, lato) {
    var f = Math.min(1, lato / Math.max(larghezza, altezza, 1));
    return { l: Math.max(1, Math.round(larghezza * f)), a: Math.max(1, Math.round(altezza * f)) };
  }

  // Quali foto scrivere e quali buttare quando si salva una nota.
  function fotoDaSistemare(htmlPrima, htmlDopo) {
    var prima = fotoUsate(htmlPrima), dopo = fotoUsate(htmlDopo);
    return {
      nuove: dopo.filter(function (id) { return prima.indexOf(id) < 0; }),
      tolte: prima.filter(function (id) { return dopo.indexOf(id) < 0; })
    };
  }

  // ---- Disegni -------------------------------------------------------------
  // Un disegno sta nel testo della nota come immagine <img data-disegno="id">;
  // i tratti (per poterlo riaprire e correggere) stanno in nota.disegni[id] = { l: larghezza del foglio, tratti }.
  // Un tratto: { colore, spessore, gomma, punti: [[x, y], …] } in pixel del foglio.

  function disegniUsati(html) {
    var ids = [], re = /data-disegno="([^"]+)"/g, m;
    while ((m = re.exec(String(html || '')))) if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
    return ids;
  }

  // La fascia verticale del foglio dove c'è qualcosa (la gomma non conta), con un margine.
  // null se il foglio è vuoto.
  function limitiVerticali(tratti, altezza, margine) {
    var su = Infinity, giu = -Infinity;
    (tratti || []).forEach(function (t) {
      if (t.gomma) return;
      t.punti.forEach(function (p) {
        su = Math.min(su, p[1] - t.spessore / 2);
        giu = Math.max(giu, p[1] + t.spessore / 2);
      });
    });
    if (su === Infinity) return null;
    var y0 = Math.max(0, Math.floor(su - margine));
    var y1 = Math.min(altezza, Math.ceil(giu + margine));
    if (y1 <= y0) y1 = Math.min(altezza, y0 + 1);
    return { y0: y0, y1: y1 };
  }

  // Riaprendo un disegno su un foglio di larghezza diversa, tratti e spessori si adattano.
  function scalaTratti(tratti, fattore) {
    return (tratti || []).map(function (t) {
      return {
        colore: t.colore, gomma: !!t.gomma, spessore: t.spessore * fattore,
        punti: t.punti.map(function (p) { return [Math.round(p[0] * fattore * 10) / 10, Math.round(p[1] * fattore * 10) / 10]; })
      };
    });
  }

  // Salvataggio dall'editor. Restituisce null se titolo, testo e disegni sono vuoti.
  // La data di modifica cambia solo se cambiano titolo o testo (non spostando la nota di cartella).
  // I tratti dei disegni tolti dal testo si buttano.
  function aggiornaLunga(n, titolo, html, cartella, ora, disegni) {
    var c = {};
    for (var k in n) c[k] = n[k];
    c.titolo = pulisci(titolo);
    c.html = String(html || '');
    c.testo = testoDaHtml(c.html);
    c.cartella = cartella || null;
    var usati = disegniUsati(c.html);
    var tutti = disegni || n.disegni || {};
    c.disegni = {};
    usati.forEach(function (id) { if (tutti[id]) c.disegni[id] = tutti[id]; });
    if (c.titolo === '' && c.testo === '' && usati.length === 0 && fotoUsate(c.html).length === 0) return null;
    if (c.titolo !== n.titolo || c.html !== n.html) c.modificata = ora || Date.now();
    return c;
  }

  function ugualiLunghe(a, b) {
    return !!a && !!b && pulisci(a.titolo) === pulisci(b.titolo) && a.html === b.html && (a.cartella || null) === (b.cartella || null);
  }

  // Le note da mostrare per una cartella: "tutte", "senza" (senza cartella o con una cartella che non c'è più) o l'id.
  // Prima le fissate, poi dalla più recente.
  function ordinaLunghe(lista, filtro, idsCartelle) {
    var esiste = {};
    (idsCartelle || []).forEach(function (id) { esiste[id] = true; });
    return lista.filter(function (n) {
      if (filtro === 'tutte') return true;
      if (filtro === 'senza') return !n.cartella || !esiste[n.cartella];
      return n.cartella === filtro;
    }).sort(function (a, b) {
      if (!!a.fissata !== !!b.fissata) return a.fissata ? -1 : 1;
      return b.modificata - a.modificata;
    });
  }

  // ---- Cartelle ------------------------------------------------------------

  function nuovaCartella(nome, ora) { return { id: nuovoId(), nome: pulisci(nome), creata: ora || Date.now() }; }

  function ordinaCartelle(lista) {
    return lista.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'it', { sensitivity: 'base' }); });
  }

  // Un nome nuovo va bene se non è vuoto e non c'è già (maiuscole e accenti non contano).
  function nomeCartellaValido(nome, lista, escludiId) {
    var n = normalizza(pulisci(nome));
    if (!n) return false;
    return !lista.some(function (c) { return c.id !== escludiId && normalizza(c.nome) === n; });
  }

  // ---- Ricerca -------------------------------------------------------------

  // Minuscole e senza accenti: "Perché" si trova scrivendo "perche".
  function normalizza(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  // Un pezzetto di testo attorno a dove si trova la parola cercata.
  function estratto(testo, q) {
    var piatto = String(testo || '').replace(/\s+/g, ' ');
    var i = normalizza(piatto).indexOf(q);
    if (i < 0) return '';
    var da = Math.max(0, i - 25), a = Math.min(piatto.length, i + q.length + 45);
    return (da > 0 ? '…' : '') + piatto.slice(da, a).trim() + (a < piatto.length ? '…' : '');
  }

  // Cerca nelle note lunghe (titolo e testo) e nelle rapide (testo e sottoattività).
  // L'estratto c'è solo se la parola non è già nel titolo.
  function cerca(domanda, lunghe, rapide) {
    var q = normalizza(pulisci(domanda));
    if (!q) return [];
    var risultati = [];
    lunghe.slice().sort(function (a, b) { return b.modificata - a.modificata; }).forEach(function (n) {
      var tit = titoloBox(n);
      if (normalizza(tit).indexOf(q) >= 0) risultati.push({ tipo: 'lunga', id: n.id, titolo: tit, estratto: '' });
      else if (normalizza(n.testo).indexOf(q) >= 0) risultati.push({ tipo: 'lunga', id: n.id, titolo: tit, estratto: estratto(n.testo, q) });
    });
    var o = ordinaRapide(rapide);
    o.aperte.concat(o.completate).forEach(function (r) {
      if (normalizza(r.testo).indexOf(q) >= 0) { risultati.push({ tipo: 'rapida', id: r.id, titolo: r.testo, estratto: '', fatta: r.fatta }); return; }
      var s = (r.sotto || []).find(function (x) { return normalizza(x.testo).indexOf(q) >= 0; });
      if (s) risultati.push({ tipo: 'rapida', id: r.id, titolo: r.testo, estratto: s.testo, fatta: r.fatta });
    });
    return risultati;
  }

  // ---- Copia di sicurezza ---------------------------------------------------

  var GIORNO = 24 * 60 * 60 * 1000;
  var IN_RITARDO = 3;       // giorni senza copia dopo i quali l'ingranaggio si accende in ambra
  var VERSIONE_COPIA = 1;

  // Il giorno di calendario (sull'ora del telefono) di un momento: "2026-12-13".
  function giorno(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  // Tutto quello che serve per rimettere le note su un telefono nuovo. Le foto arrivano già in base64.
  function preparaCopia(dati, ora) {
    return {
      app: 'note',
      versione: VERSIONE_COPIA,
      creata: ora || Date.now(),
      rapide: dati.rapide || [],
      lunghe: dati.lunghe || [],
      cartelle: dati.cartelle || [],
      foto: dati.foto || []     // [{ id, tipo, dati (base64) }]
    };
  }

  // Controlla un file di copia prima di ripristinarlo. Un file di un'altra app viene rifiutato.
  function leggiCopia(testo) {
    var d;
    try { d = JSON.parse(testo); } catch (e) { return { ok: false, errore: 'Il file non è una copia delle note.' }; }
    if (!d || d.app !== 'note' || !Array.isArray(d.rapide) || !Array.isArray(d.lunghe)) {
      return { ok: false, errore: 'Il file non è una copia delle note.' };
    }
    if (d.versione > VERSIONE_COPIA) return { ok: false, errore: 'La copia è di una versione più nuova dell\'app: aggiorna l\'app e riprova.' };
    var buono = function (x) { return x && typeof x.id === 'string'; };
    return {
      ok: true,
      dati: {
        creata: d.creata || 0,
        rapide: d.rapide.filter(buono),
        lunghe: d.lunghe.filter(buono),
        cartelle: (d.cartelle || []).filter(buono),
        foto: (d.foto || []).filter(function (f) { return buono(f) && typeof f.dati === 'string'; })
      }
    };
  }

  // È ora di una copia automatica? Una al giorno: se l'indirizzo c'è e oggi non ne è ancora riuscita una.
  // Conta il giorno di calendario, non le 24 ore: la prima apertura di ogni giorno fa la copia.
  function serveCopia(imp, ora) {
    if (!imp || !imp.indirizzo) return false;
    return !imp.ultima || giorno(imp.ultima) !== giorno(ora || Date.now());
  }

  // L'ingranaggio in ambra: copia mai impostata, o ultima copia riuscita più vecchia di 3 giorni.
  function copiaInRitardo(imp, ora) {
    if (!imp || !imp.indirizzo) return true;
    return !imp.ultima || (ora || Date.now()) - imp.ultima >= IN_RITARDO * GIORNO;
  }

  // Un indirizzo di uno script Google pubblicato come app web.
  function indirizzoValido(s) {
    return /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(pulisci(s));
  }

  var Logica = {
    preparaCopia: preparaCopia,
    leggiCopia: leggiCopia,
    serveCopia: serveCopia,
    copiaInRitardo: copiaInRitardo,
    indirizzoValido: indirizzoValido,
    fotoUsate: fotoUsate,
    misuraRidotta: misuraRidotta,
    fotoDaSistemare: fotoDaSistemare,
    disegniUsati: disegniUsati,
    limitiVerticali: limitiVerticali,
    scalaTratti: scalaTratti,
    nuovaLunga: nuovaLunga,
    testoDaHtml: testoDaHtml,
    titoloBox: titoloBox,
    aggiornaLunga: aggiornaLunga,
    ugualiLunghe: ugualiLunghe,
    ordinaLunghe: ordinaLunghe,
    nuovaCartella: nuovaCartella,
    ordinaCartelle: ordinaCartelle,
    nomeCartellaValido: nomeCartellaValido,
    normalizza: normalizza,
    cerca: cerca,
    nuovoId: nuovoId,
    nuovaRapida: nuovaRapida,
    nuovaSotto: nuovaSotto,
    pulisciSotto: pulisciSotto,
    ordinaRapide: ordinaRapide,
    spuntaRapida: spuntaRapida,
    spuntaSotto: spuntaSotto,
    conteggio: conteggio,
    aggiornaRapida: aggiornaRapida,
    ugualiRapide: ugualiRapide
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Logica;
  else radice.Logica = Logica;
})(typeof self !== 'undefined' ? self : this);
