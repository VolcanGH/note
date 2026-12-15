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
      rapportini: dati.rapportini || [],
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
    var lista = function (x) { return Array.isArray(x) ? x : []; };
    return {
      ok: true,
      dati: {
        creata: d.creata || 0,
        rapide: d.rapide.filter(buono),
        lunghe: d.lunghe.filter(buono),
        cartelle: lista(d.cartelle).filter(buono),
        rapportini: lista(d.rapportini).filter(function (r) { return buono(r) && r.campi && typeof r.campi === 'object'; }),
        foto: lista(d.foto).filter(function (f) { return buono(f) && typeof f.dati === 'string'; })
      }
    };
  }

  // Ripristino: i rapportini della copia si uniscono a quelli del telefono (uno fatto dopo la copia non si perde).
  // Se un rapportino c'è in tutti e due, si tiene la versione modificata per ultima.
  function unisciRapportini(telefono, copia) {
    var per = {};
    (telefono || []).concat(copia || []).forEach(function (r) {
      if (!r || typeof r.id !== 'string') return;
      var gia = per[r.id];
      if (!gia || (r.modificato || 0) > (gia.modificato || 0)) per[r.id] = r;
    });
    return Object.keys(per).map(function (id) { return per[id]; });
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

  // ---- Rapportino in economia ------------------------------------------------
  // La struttura del modulo MOD. 08-9 (righe fisse come sul foglio). La usano l'app, lo strumento che prepara
  // il modello (prove/prepara-modello.js) e i controlli: così le tre cose restano uguali.
  // "limiti" = quanti caratteri stanno in una casella del PDF senza andare a capo (stimati con larghezza abbondante).

  var MODULO_ECONOMIA = {
    attrezzature: [
      'Escavatore 8 q.li', 'Escavatore 15 q.li', 'Escavatore 30 q.li', 'Escavatore 50 q.li', 'Martellone escavatore', 'Pinza escavatore',
      'Minipala', 'Merlo', 'Motobarella', 'Demolitore', 'Officina', 'Mini Gru cingolata',
      'Furgone', 'Generatore piccolo', 'Generatore grande', 'Motosega / taglia asfalto', 'Gru di cantiere'
    ],
    mezzi: ['Camion IVECO', 'Camion ASTRA', 'Gru camion'],
    righe: { manodopera: 4, carotatrice: 4, magazzino: 28, ddt: 2, discarica: 2 },
    // Sul telefono se ne vedono meno (le altre restano vuote nel PDF); una riga già scritta si vede sempre.
    righeTelefono: { carotatrice: 1, magazzino: 6 },
    righeDescrizione: 11,
    // Riga della descrizione sul foglio: circa 533 punti di larghezza, testo a 12 punti = 44 "em";
    // se ne usano 41 per stare sicuri (Google impagina un filo più largo di Word).
    puntiDescrizione: 12,
    larghezzaDescrizione: 41,
    limiti: {
      testata: 43,
      manodopera: { ore: 6, nome: 10, note: 19 },
      ore: 5,
      mezzoNote: 43,
      carotatrice: { diametro: 12, spessore: 12, fori: 12, posizione: 25 },
      magazzino: { descrizione: 28, um: 5, qta: 5 },
      ddt: { fornitore: 19, datanumero: 21 },
      discarica: { tipo: 32, portato: 38, qli: 11 }
    }
  };

  var due = function (n) { return (n < 10 ? '0' : '') + n; };

  // Tutti i segnaposto del modello, nell'ordine del foglio.
  MODULO_ECONOMIA.segnaposto = (function () {
    var p = ['data', 'cant', 'via', 'comp'], i;
    for (i = 1; i <= 11; i++) p.push('d' + due(i));
    for (i = 1; i <= 4; i++) p.push('m' + i + 'o', 'm' + i + 'n', 'm' + i + 'x');
    for (i = 1; i <= 17; i++) p.push('a' + due(i));
    for (i = 1; i <= 3; i++) p.push('z' + i + 'o', 'z' + i + 'x');
    for (i = 1; i <= 4; i++) p.push('c' + i + 'a', 'c' + i + 'b', 'c' + i + 'c', 'c' + i + 'd');
    for (i = 1; i <= 28; i++) p.push('g' + due(i) + 'd', 'g' + due(i) + 'u', 'g' + due(i) + 'q');
    p.push('f1f', 'f1d', 'f2f', 'f2d');
    for (i = 1; i <= 2; i++) p.push('r' + i + 't', 'r' + i + 'p', 'r' + i + 'q');
    p.push('firmaC', 'firmaK');
    return p;
  })();

  function righeVuote(n, campi) {
    var a = [];
    for (var i = 0; i < n; i++) { var o = {}; campi.forEach(function (c) { o[c] = ''; }); a.push(o); }
    return a;
  }

  // Un rapportino nuovo: tutto vuoto, solo la data di oggi.
  function nuovoRapportino(ora) {
    var t = ora || Date.now(), d = new Date(t);
    return {
      id: nuovoId(), creato: t, modificato: t, stato: 'bozza', inviato: 0, nomeFile: '', errore: '',
      campi: {
        data: d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate()),
        cantiere: '', via: '', compilatore: '', descrizione: '',
        manodopera: righeVuote(4, ['ore', 'nome', 'note']),
        attrezzature: MODULO_ECONOMIA.attrezzature.map(function () { return ''; }),
        mezzi: righeVuote(3, ['ore', 'note']),
        carotatrice: righeVuote(4, ['diametro', 'spessore', 'fori', 'posizione']),
        magazzino: righeVuote(28, ['descrizione', 'um', 'qta']),
        ddt: righeVuote(2, ['fornitore', 'datanumero']),
        discarica: righeVuote(2, ['tipo', 'portato', 'qli'])
      },
      firme: { compilatore: '', cliente: '' }
    };
  }

  // Quanto è larga una scritta nel carattere del foglio (Calibri), in "em" (1 em = la misura del carattere).
  // Valori arrotondati per eccesso: una «m» è larga più del triplo di una «i».
  function larghezzaTesto(s) {
    var tot = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (c === ' ') tot += 0.23;
      else if ('il|!.,:;\'ìíIj'.indexOf(c) >= 0) tot += 0.25;
      else if ('ftr()[]-/'.indexOf(c) >= 0) tot += 0.35;
      else if (c === 'm') tot += 0.81;
      else if (c === 'w') tot += 0.72;
      else if (c === 'M' || c === 'W') tot += 0.9;
      else if (/[0-9]/.test(c)) tot += 0.51;
      else if (/[A-ZÀ-ÖØ-Þ]/.test(c)) tot += 0.62;
      else if (/[a-zà-öø-ÿ]/.test(c)) tot += 0.5;
      else tot += 0.6;
    }
    return tot;
  }

  // La descrizione divisa nelle 11 righe a puntini del foglio: a capo fra le parole, come sul foglio.
  // larghezza = spazio di una riga in em (vedi MODULO_ECONOMIA.larghezzaDescrizione).
  function righeDescrizione(testo, larghezza, quante) {
    larghezza = larghezza || MODULO_ECONOMIA.larghezzaDescrizione;
    quante = quante || MODULO_ECONOMIA.righeDescrizione;
    var righe = [];
    String(testo || '').replace(/\r/g, '').split('\n').forEach(function (par) {
      var parole = par.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
      if (!parole.length) { righe.push(''); return; }
      var riga = '';
      parole.forEach(function (w) {
        while (larghezzaTesto(w) > larghezza) { // parola più lunga della riga: si spezza
          if (riga) { righe.push(riga); riga = ''; }
          var n = w.length;
          while (n > 1 && larghezzaTesto(w.slice(0, n)) > larghezza) n--;
          righe.push(w.slice(0, n));
          w = w.slice(n);
        }
        if (!riga) riga = w;
        else if (larghezzaTesto(riga + ' ' + w) <= larghezza) riga += ' ' + w;
        else { righe.push(riga); riga = w; }
      });
      if (riga) righe.push(riga);
    });
    while (righe.length && righe[righe.length - 1] === '') righe.pop(); // righe vuote in fondo non contano
    return { righe: righe, troppe: righe.length > quante };
  }

  function dataFoglio(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }

  // Il nome del PDF: "2026-12-13 – Hotel Rosat.pdf" (senza i caratteri che Drive o Windows non vogliono).
  function nomeFileRapportino(r) {
    var c = r.campi;
    var cant = String(c.cantiere || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Senza cantiere';
    return (c.data || 'senza data') + ' – ' + cant + '.pdf';
  }

  // Cosa impedisce di creare il PDF (scritto per Mirko); vuoto se va tutto bene.
  function problemiRapportino(r) {
    var p = [], c = r.campi, L = MODULO_ECONOMIA.limiti;
    if (!c.data) p.push('Manca la data.');
    if (!String(c.cantiere || '').trim()) p.push('Manca il cantiere.');
    if (righeDescrizione(c.descrizione).troppe) p.push('La descrizione è troppo lunga per le 11 righe del modulo.');
    var lungo = function (v, n) { return String(v || '').length > n; };
    if ([c.cantiere, c.via, c.compilatore].some(function (v) { return lungo(v, L.testata); })) p.push('Cantiere, via o compilatore troppo lunghi.');
    return p;
  }

  // Dal rapportino ai valori dei segnaposto del modello (le firme a parte: sono immagini).
  function campiPerModello(r) {
    var c = r.campi, v = {}, i;
    // Le graffe diventano tonde: nel modello { } segnano i segnaposto e lo script le scambierebbe per uno.
    var graffe = function (s) { return s.replace(/\{/g, '(').replace(/\}/g, ')'); };
    var t = function (s) { return graffe(String(s == null ? '' : s).replace(/\s+/g, ' ').trim()); };
    var lista = function (x) { return Array.isArray(x) ? x : []; }; // un rapportino rimesso da una copia vecchia può essere incompleto
    v.data = dataFoglio(c.data); v.cant = t(c.cantiere); v.via = t(c.via); v.comp = t(c.compilatore);
    var dr = righeDescrizione(c.descrizione).righe;
    for (i = 1; i <= 11; i++) v['d' + due(i)] = graffe(dr[i - 1] || '');
    lista(c.manodopera).forEach(function (m, k) { v['m' + (k + 1) + 'o'] = t(m.ore); v['m' + (k + 1) + 'n'] = t(m.nome); v['m' + (k + 1) + 'x'] = t(m.note); });
    lista(c.attrezzature).forEach(function (o, k) { v['a' + due(k + 1)] = t(o); });
    lista(c.mezzi).forEach(function (m, k) { v['z' + (k + 1) + 'o'] = t(m.ore); v['z' + (k + 1) + 'x'] = t(m.note); });
    lista(c.carotatrice).forEach(function (x, k) { var n = 'c' + (k + 1); v[n + 'a'] = t(x.diametro); v[n + 'b'] = t(x.spessore); v[n + 'c'] = t(x.fori); v[n + 'd'] = t(x.posizione); });
    lista(c.magazzino).forEach(function (x, k) { var n = 'g' + due(k + 1); v[n + 'd'] = t(x.descrizione); v[n + 'u'] = t(x.um); v[n + 'q'] = t(x.qta); });
    lista(c.ddt).forEach(function (x, k) { v['f' + (k + 1) + 'f'] = t(x.fornitore); v['f' + (k + 1) + 'd'] = t(x.datanumero); });
    lista(c.discarica).forEach(function (x, k) { var n = 'r' + (k + 1); v[n + 't'] = t(x.tipo); v[n + 'p'] = t(x.portato); v[n + 'q'] = t(x.qli); });
    return v;
  }

  // Dati finti al limite di ogni casella (parole in maiuscolo, le più larghe), per provare il modello.
  MODULO_ECONOMIA.esempio = function () {
    var testo = function (n) { return 'PROVA TESTO LUNGO PER CASELLA PIENA MASSIMA LARGHEZZA DI PROVA '.repeat(4).slice(0, n).trim(); };
    var r = nuovoRapportino(new Date(2026, 11, 13).getTime()), c = r.campi, L = MODULO_ECONOMIA.limiti;
    c.cantiere = testo(L.testata); c.via = testo(L.testata); c.compilatore = testo(L.testata);
    c.descrizione = 'Demolizione cordolo in calcestruzzo lato nord con martello demolitore, carico macerie su camion e trasporto in discarica autorizzata, pulizia area. '.repeat(6);
    c.descrizione = righeDescrizione(c.descrizione).righe.slice(0, 11).join(' ');
    c.manodopera.forEach(function (m) { m.ore = '10,5'; m.nome = testo(L.manodopera.nome); m.note = testo(L.manodopera.note); });
    c.attrezzature = c.attrezzature.map(function () { return '10,5'; });
    c.mezzi.forEach(function (m) { m.ore = '10,5'; m.note = testo(L.mezzoNote); });
    c.carotatrice.forEach(function (x) { x.diametro = '12,5'; x.spessore = '40'; x.fori = '12'; x.posizione = testo(L.carotatrice.posizione); });
    c.magazzino.forEach(function (x) { x.descrizione = testo(L.magazzino.descrizione); x.um = 'MC'; x.qta = '125,5'; });
    c.ddt.forEach(function (x) { x.fornitore = testo(L.ddt.fornitore); x.datanumero = '13/12/2026 N.12345'; });
    c.discarica.forEach(function (x) { x.tipo = testo(L.discarica.tipo); x.portato = testo(L.discarica.portato); x.qli = '125,5'; });
    var v = campiPerModello(r);
    v.firmaC = '(firma)'; v.firmaK = '(firma)';
    return v;
  };

  var Logica = {
    MODULO_ECONOMIA: MODULO_ECONOMIA,
    nuovoRapportino: nuovoRapportino,
    righeDescrizione: righeDescrizione,
    larghezzaTesto: larghezzaTesto,
    dataFoglio: dataFoglio,
    nomeFileRapportino: nomeFileRapportino,
    problemiRapportino: problemiRapportino,
    campiPerModello: campiPerModello,
    preparaCopia: preparaCopia,
    leggiCopia: leggiCopia,
    unisciRapportini: unisciRapportini,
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
