// Note — schermo e azioni.
// Sezioni: 1 stato · 2 servizio · 3 livelli (tasto Indietro) · 4 salvataggio · 5 disegno a schermo
//          6 scheda nota rapida · 7 nota lunga · 8 ricerca · 9 menu e domande · 10 azioni · 11 eventi e avvio
(function () {
  'use strict';

  // Se un file dell'app è arrivato vuoto qui non si comincia nemmeno (niente a metà):
  // il controllo d'avvio in index.html riprende i file dalla copia sul telefono e rilancia questo.
  if (!self.VERSIONE || !self.Logica || !self.Archivio || !self.Tela) return;
  self.NOTE_INIZIO = true;

  // ---- 1. Stato --------------------------------------------------------------

  var CHIAVE_TAB = 'note.tab';
  var CHIAVE_COMPLETATE = 'note.completateChiuse';
  var CHIAVE_CARTELLA = 'note.cartella';

  var stato = {
    tab: ['lunghe', 'economie'].indexOf(localStorage.getItem(CHIAVE_TAB)) >= 0 ? localStorage.getItem(CHIAVE_TAB) : 'rapide',
    rapportini: [],
    rapportino: null, // rapportino aperto: { r: copia di lavoro, nuovo, timer, scarta }
    rapide: [],
    lunghe: [],
    cartelle: [],
    filtro: localStorage.getItem(CHIAVE_CARTELLA) || 'tutte',   // 'tutte', 'senza' o l'id di una cartella
    completateChiuse: localStorage.getItem(CHIAVE_COMPLETATE) === '1',
    scheda: null,     // nota rapida aperta: { originale }
    editor: null,     // nota lunga aperta: { originale, cartella }
    scarta: false,    // alla chiusura non salvare (la nota è stata eliminata)
    menu: null,       // voci del menu aperto
    dialogo: null,    // { fai, campo }
    disegno: null,    // disegno aperto: { id, tratti, l, img, range, scarta }
    strumento: leggiStrumento(),
    ultimoMenuTenuto: 0
  };

  // Colore e spessore usati l'ultima volta (la gomma riparte sempre spenta).
  function leggiStrumento() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem('note.strumento') || '{}'); } catch (e) { s = {}; }
    return { colore: s.colore || '#1A1A1A', spessore: s.spessore || 4, gomma: false };
  }

  var $ = function (id) { return document.getElementById(id); };

  // ---- 2. Servizio -----------------------------------------------------------

  var ICONE = {
    spunta: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    giu: '<path d="m6 9 6 6 6-6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    cartella: '<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    tutte: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    piu: '<path d="M12 5v14M5 12h14"/>',
    puntina: '<path d="M9 4h6M10 4v6l-3 4h10l-3-4V4M12 14v6"/>',
    cestino: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
    matita: '<path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"/>',
    nota: '<rect x="4.5" y="3.5" width="15" height="17" rx="3"/><path d="M8.5 9h7M8.5 13h7M8.5 17h4"/>',
    casella: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>'
  };
  function icona(nome) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE[nome] + '</svg>'; }

  function el(tag, classe, testo) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo != null) e.textContent = testo;
    return e;
  }

  function casella(piena, azione, etichetta) {
    var b = el('button', 'casella' + (piena ? ' piena' : ''));
    b.type = 'button';
    b.dataset.azione = azione;
    b.setAttribute('aria-label', etichetta);
    b.setAttribute('aria-pressed', piena ? 'true' : 'false');
    b.innerHTML = '<span>' + icona('spunta') + '</span>';
    return b;
  }

  function trova(lista, id) {
    for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
    return null;
  }

  function nomeFiltro(filtro) {
    if (filtro === 'tutte') return 'Tutte';
    if (filtro === 'senza') return 'Senza categoria';
    var c = trova(stato.cartelle, filtro);
    return c ? c.nome : 'Tutte';
  }

  function nomeCartella(id) {
    var c = id && trova(stato.cartelle, id);
    return c ? c.nome : 'Senza categoria';
  }

  // ---- 3. Livelli: il tasto Indietro chiude quello che c'è sopra -------------
  // Ogni cosa aperta sopra la pagina (cassetto, scheda, nota, menu, domanda) è un "livello":
  // aprirlo aggiunge un passo alla cronologia, Indietro lo toglie e chiama la sua funzione di chiusura.

  var livelli = [];
  var dopoChiusura = [];

  function apriLivello(chiudi) {
    livelli.push(chiudi);
    history.pushState({ livello: livelli.length }, '');
    aggiornaVelo();
  }

  // Chiude gli ultimi n livelli; "poi" parte quando sono chiusi davvero.
  function chiudiLivelli(n, poi) {
    n = Math.min(n || 1, livelli.length);
    if (poi) dopoChiusura.push(poi);
    if (n === 0) { eseguiDopo(); return; }
    history.go(-n);
  }

  function eseguiDopo() {
    var fai;
    while ((fai = dopoChiusura.shift())) fai();
  }

  window.addEventListener('popstate', function () {
    var livello = (history.state && history.state.livello) || 0;
    while (livelli.length > livello) livelli.pop()();
    aggiornaVelo();
    eseguiDopo();
  });

  function aggiornaVelo() {
    var sopra = !$('cassetto').hidden || !$('scheda').hidden || !$('ricerca').hidden;
    $('velo').hidden = !sopra;
    document.body.classList.toggle('bloccato', livelli.length > 0);
  }

  // ---- 4. Salvataggio --------------------------------------------------------
  // Unica porta per cambiare i dati: aggiorna la memoria, ridisegna, salva nell'archivio del telefono.

  function metti(lista, oggetto) {
    var i = lista.findIndex(function (x) { return x.id === oggetto.id; });
    if (i >= 0) lista[i] = oggetto; else lista.push(oggetto);
  }

  // Scrittura nell'archivio. Se non riesce (per esempio telefono senza spazio) ci si segna CHE COSA va riscritto
  // e si riprova da soli (tornando sull'app e dopo ogni salvataggio riuscito), scrivendo sempre la versione
  // attuale in memoria: una versione vecchia non può mai finire sopra una nuova.
  // Ogni scrittura ha un numero progressivo: riesce la n → è a posto tutto quello fallito prima di n.
  var daRisalvare = {};   // 'deposito/id' → numero della scrittura fallita
  var fotoInSospeso = {}; // id → immagine: foto che l'archivio ha rifiutato, da riscrivere
  var numeroScrittura = 0;

  function scrivi(deposito, oggetto) {
    var chiave = deposito + '/' + oggetto.id, n = ++numeroScrittura;
    return Archivio.salva(deposito, oggetto).then(function () {
      if (daRisalvare[chiave] !== undefined && daRisalvare[chiave] <= n) delete daRisalvare[chiave];
      riprovaSalvataggi();
      return true;
    }, function (e) {
      if (!(daRisalvare[chiave] > n)) daRisalvare[chiave] = n;
      erroreArchivio(e);
      return false;
    });
  }

  function togliDaRisalvare(deposito, id) { delete daRisalvare[deposito + '/' + id]; }

  // La versione di adesso di quello che va riscritto (null = nel frattempo è stato eliminato).
  function versioneAttuale(deposito, id) {
    if (deposito === 'impostazioni') return id === 'copia' ? Object.assign({ id: 'copia' }, copia) : null;
    return trova(stato[deposito] || [], id);
  }

  var riprovaInCorso = false;
  function riprovaSalvataggi() {
    var chiavi = Object.keys(daRisalvare), foto = Object.keys(fotoInSospeso);
    if ((!chiavi.length && !foto.length) || riprovaInCorso) return;
    riprovaInCorso = true;
    var lavori = foto.map(function (id) {
      var usata = stato.lunghe.some(function (n) { return Logica.fotoUsate(n.html).indexOf(id) >= 0; });
      if (!usata) { delete fotoInSospeso[id]; return null; }
      var img = fotoInSospeso[id];
      // In fila con le note lunghe: così non può arrivare dopo che la foto è stata tolta e buttata.
      return inCoda(function () {
        var ancora = stato.lunghe.some(function (n) { return Logica.fotoUsate(n.html).indexOf(id) >= 0; });
        if (!ancora) { delete fotoInSospeso[id]; return; }
        return Archivio.salva('foto', { id: id, immagine: img }).then(function () { if (fotoInSospeso[id] === img) delete fotoInSospeso[id]; });
      });
    }).concat(chiavi.map(function (k) {
      var i = k.indexOf('/'), deposito = k.slice(0, i), id = k.slice(i + 1);
      var x = versioneAttuale(deposito, id);
      if (!x) { delete daRisalvare[k]; return null; }
      // Le note lunghe passano dalla loro fila, così restano in ordine con gli altri salvataggi.
      return deposito === 'lunghe' ? inCoda(function () { return scrivi('lunghe', x); }) : scrivi(deposito, x);
    }));
    Promise.all(lavori).catch(function (e) { console.error(e); }).then(function () { riprovaInCorso = false; });
  }

  function salvaRapida(nota) {
    metti(stato.rapide, nota);
    disegnaRapide();
    return scrivi('rapide', nota);
  }

  function eliminaRapida(id) {
    stato.rapide = stato.rapide.filter(function (r) { return r.id !== id; });
    togliDaRisalvare('rapide', id);
    disegnaRapide();
    return Archivio.elimina('rapide', id).catch(erroreArchivio);
  }

  // Le note lunghe si scrivono in fila, una dopo l'altra: un salvataggio partito dopo non può essere
  // superato da uno partito prima (le foto si scrivono prima della nota e ci mettono un po').
  // Ogni lavoro gestisce i suoi errori; la fila va avanti comunque. Il risultato dice al chiamante com'è andata.
  var codaLunghe = Promise.resolve();
  function inCoda(fai) {
    var lavoro = codaLunghe.then(fai);
    codaLunghe = lavoro.catch(function (e) { console.error(e); });
    return lavoro;
  }

  function salvaLunga(nota) {
    metti(stato.lunghe, nota);
    disegnaLunghe();
    return inCoda(function () { return scrivi('lunghe', nota); });
  }

  // Con la nota se ne vanno anche le sue foto.
  function eliminaLunga(id) {
    var nota = trova(stato.lunghe, id);
    stato.lunghe = stato.lunghe.filter(function (n) { return n.id !== id; });
    togliDaRisalvare('lunghe', id);
    disegnaLunghe();
    return inCoda(function () {
      return Archivio.elimina('lunghe', id).then(function () {
        if (nota) return Promise.all(Logica.fotoUsate(nota.html).map(function (f) { return Archivio.elimina('foto', f); }));
      }).catch(erroreArchivio);
    });
  }

  function salvaCartella(c) {
    metti(stato.cartelle, c);
    disegnaLunghe();
    disegnaCassetto();
    return scrivi('cartelle', c);
  }

  // Le note della cartella eliminata restano, senza cartella.
  function eliminaCartella(id) {
    stato.cartelle = stato.cartelle.filter(function (c) { return c.id !== id; });
    togliDaRisalvare('cartelle', id);
    stato.lunghe.filter(function (n) { return n.cartella === id; }).forEach(function (n) {
      salvaLunga(Object.assign({}, n, { cartella: null }));
    });
    if (stato.filtro === id) scegliFiltro('tutte');
    disegnaLunghe();
    disegnaCassetto();
    return Archivio.elimina('cartelle', id).catch(erroreArchivio);
  }

  // Avviso al massimo una volta al minuto (i tentativi ripetuti non devono riempire lo schermo di finestre).
  var ultimoAvvisoArchivio = 0;
  function erroreArchivio(e) {
    console.error(e);
    if (Date.now() - ultimoAvvisoArchivio < 60000) return;
    ultimoAvvisoArchivio = Date.now();
    var pieno = e && e.name === 'QuotaExceededError';
    alert('Non sono riuscito a salvare sul telefono' + (pieno ? ': la memoria è piena' : '') +
      '. Non chiudere l\'app: ' + (pieno ? 'libera un po\' di spazio, ' : '') + 'riprovo da solo tornando sull\'app.');
  }

  function scegliFiltro(filtro) {
    stato.filtro = filtro;
    localStorage.setItem(CHIAVE_CARTELLA, filtro);
  }

  // ---- 5. Disegno a schermo --------------------------------------------------

  function disegnaTab() {
    ['lunghe', 'rapide', 'economie'].forEach(function (t) {
      var attiva = stato.tab === t;
      $('tab-' + t).classList.toggle('attiva', attiva);
      $('tab-' + t).setAttribute('aria-pressed', attiva ? 'true' : 'false');
      $('vista-' + t).hidden = !attiva;
    });
    $('btn-cassetto').hidden = stato.tab !== 'lunghe';
  }

  // -- note lunghe
  function disegnaLunghe() {
    var ids = stato.cartelle.map(function (c) { return c.id; });
    if (stato.filtro !== 'tutte' && stato.filtro !== 'senza' && ids.indexOf(stato.filtro) < 0) scegliFiltro('tutte');
    var note = Logica.ordinaLunghe(stato.lunghe, stato.filtro, ids);
    $('lunghe-titolo').textContent = nomeFiltro(stato.filtro);
    var griglia = $('griglia');
    griglia.replaceChildren.apply(griglia, note.map(function (n) {
      var li = el('li', 'box' + (n.fissata ? ' fissata' : ''));
      li.dataset.id = n.id;
      li.dataset.azione = 'apri-lunga';
      li.appendChild(el('span', null, Logica.titoloBox(n)));
      return li;
    }));
    $('lunghe-vuoto').hidden = note.length > 0;
  }

  function disegnaCassetto() {
    var voci = [{ filtro: 'tutte', nome: 'Tutte', icona: 'tutte' }]
      .concat(Logica.ordinaCartelle(stato.cartelle).map(function (c) { return { filtro: c.id, nome: c.nome, icona: 'cartella', mia: true }; }))
      .concat([{ filtro: 'senza', nome: 'Senza categoria', icona: 'cartella' }]);
    var ul = $('cassetto-elenco');
    ul.replaceChildren.apply(ul, voci.map(function (v) {
      var li = el('li');
      var b = el('button', 'cassetto-voce' + (v.filtro === stato.filtro ? ' scelta' : ''));
      b.type = 'button';
      b.dataset.azione = 'scegli-cartella';
      b.dataset.filtro = v.filtro;
      if (v.mia) b.dataset.cartella = v.filtro;
      b.innerHTML = icona(v.icona);
      b.appendChild(el('span', null, v.nome));
      li.appendChild(b);
      return li;
    }));
  }

  // -- note rapide
  function voceRapida(r) {
    var li = el('li', 'nota' + (r.fatta ? ' fatta' : '') + (r.aperta ? ' aperta' : ''));
    li.dataset.id = r.id;

    var riga = el('div', 'riga');
    riga.appendChild(casella(r.fatta, 'spunta', r.fatta ? 'Togli la spunta' : 'Completa'));
    var testo = el('div', 'testo', r.testo);
    testo.dataset.azione = 'apri-rapida';
    riga.appendChild(testo);

    var conto = Logica.conteggio(r);
    if (conto) {
      riga.appendChild(el('span', 'conteggio', conto));
      var esp = el('button', 'espandi');
      esp.type = 'button';
      esp.dataset.azione = 'espandi';
      esp.setAttribute('aria-label', r.aperta ? 'Chiudi le sottoattività' : 'Mostra le sottoattività');
      esp.innerHTML = icona('giu');
      riga.appendChild(esp);
    }
    li.appendChild(riga);

    if (r.aperta && r.sotto.length) {
      var ul = el('ul', 'sotto');
      r.sotto.forEach(function (s) {
        var si = el('li', s.fatta ? 'fatta-sotto' : '');
        si.dataset.sotto = s.id;
        si.appendChild(casella(s.fatta, 'spunta-sotto', s.fatta ? 'Togli la spunta' : 'Completa'));
        var t = el('div', 'testo-sotto', s.testo);
        t.dataset.azione = 'apri-rapida';
        si.appendChild(t);
        ul.appendChild(si);
      });
      li.appendChild(ul);
    }
    return li;
  }

  function disegnaRapide() {
    var o = Logica.ordinaRapide(stato.rapide);
    var aperte = $('elenco-aperte'), completate = $('elenco-completate');
    aperte.replaceChildren.apply(aperte, o.aperte.map(voceRapida));
    completate.replaceChildren.apply(completate, stato.completateChiuse ? [] : o.completate.map(voceRapida));

    $('rapide-vuoto').hidden = stato.rapide.length > 0;
    $('intest-completate').hidden = o.completate.length === 0;
    $('intest-completate').classList.toggle('chiusa', stato.completateChiuse);
    $('intest-completate').setAttribute('aria-expanded', stato.completateChiuse ? 'false' : 'true');
    $('completate-titolo').textContent = 'Completate ' + o.completate.length;
  }

  function disegna() {
    disegnaTab();
    disegnaLunghe();
    disegnaRapide();
    disegnaEconomie();
  }

  // ---- 6. Scheda nota rapida -------------------------------------------------

  function rigaSotto(s) {
    var li = el('li', s.fatta ? 'fatta-sotto' : '');
    li.dataset.sotto = s.id;
    li.dataset.fatta = s.fatta ? '1' : '';
    li.appendChild(casella(s.fatta, 'scheda-spunta-sotto', s.fatta ? 'Togli la spunta' : 'Completa'));
    var input = el('input');
    input.type = 'text';
    input.value = s.testo;
    input.setAttribute('enterkeyhint', 'next');
    input.setAttribute('autocapitalize', 'sentences');
    input.setAttribute('aria-label', 'Sottoattività');
    li.appendChild(input);
    var x = el('button', 'togli');
    x.type = 'button';
    x.dataset.azione = 'togli-sotto';
    x.setAttribute('aria-label', 'Togli la sottoattività');
    x.innerHTML = icona('x');
    li.appendChild(x);
    return li;
  }

  function adattaAltezza(t) {
    t.style.height = 'auto';
    t.style.height = t.scrollHeight + 'px';
  }

  function apriScheda(nota) {
    stato.scheda = { originale: nota || null };
    stato.scarta = false;
    var t = $('scheda-testo');
    t.value = nota ? nota.testo : '';
    $('scheda-sotto').replaceChildren.apply($('scheda-sotto'), nota ? nota.sotto.map(rigaSotto) : []);
    $('scheda-elimina').hidden = !nota;
    $('scheda').hidden = false;
    apriLivello(finisciScheda);
    adattaAltezza(t);
    t.focus();
    t.setSelectionRange(t.value.length, t.value.length);
  }

  function leggiSchedaSotto() {
    return Array.prototype.map.call($('scheda-sotto').children, function (li) {
      return { id: li.dataset.sotto, testo: li.querySelector('input').value, fatta: li.dataset.fatta === '1' };
    });
  }

  function finisciScheda() {
    var s = stato.scheda;
    if (!s) return;
    var testo = $('scheda-testo').value;
    var sotto = leggiSchedaSotto();
    var scarta = stato.scarta;
    stato.scheda = null;
    stato.scarta = false;
    $('scheda').hidden = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!scarta) salvaScheda(s, testo, sotto);
  }

  // Salva la nota rapida aperta: alla chiusura, e anche uscendo dall'app con la scheda aperta.
  // Dopo il primo salvataggio la nota tiene il suo id (niente doppioni ai salvataggi successivi).
  function salvaScheda(s, testo, sotto) {
    var base = s.originale || Logica.nuovaRapida('', []);
    var nuova = Logica.aggiornaRapida(base, testo, sotto);
    // Tutto cancellato: una nota nuova non si crea, una vecchia resta com'era (per eliminarla c'è il cestino).
    // Se però era nata in questa apertura (salvata uscendo dall'app) si toglie.
    if (!nuova) {
      if (s.nataOra && s.originale) { var id = s.originale.id; s.originale = null; s.nataOra = false; eliminaRapida(id); }
      return;
    }
    if (s.originale && Logica.ugualiRapide(s.originale, nuova)) return;
    if (!s.originale) { nuova.creata = Date.now(); s.nataOra = true; }
    s.originale = nuova;
    salvaRapida(nuova);
  }

  function aggiungiSotto(dopo) {
    var li = rigaSotto(Logica.nuovaSotto(''));
    var lista = $('scheda-sotto');
    if (dopo && dopo.nextSibling) lista.insertBefore(li, dopo.nextSibling);
    else lista.appendChild(li);
    li.querySelector('input').focus();
  }

  // ---- 7. Nota lunga ---------------------------------------------------------

  // Tiene solo grassetto e a capo: qualunque altra formattazione sparisce, il testo resta.
  function pulisciHtml(html) {
    var t = document.createElement('template');
    t.innerHTML = html;
    var fuori = document.createElement('div');
    (function copia(da, a) {
      Array.prototype.forEach.call(da.childNodes, function (n) {
        if (n.nodeType === 3) { a.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName;
        if (tag === 'BR') { a.appendChild(document.createElement('br')); return; }
        if (tag === 'IMG') {
          // Solo i disegni dell'app: immagine PNG dentro il testo, con il suo id.
          var src = n.getAttribute('src') || '', idDis = n.getAttribute('data-disegno'), idFoto = n.getAttribute('data-foto');
          if (idFoto) {
            // Della foto nel testo resta solo l'id: l'immagine sta nell'archivio delle foto.
            var f = document.createElement('img');
            f.setAttribute('data-foto', idFoto);
            a.appendChild(f);
          } else if (idDis && src.indexOf('data:image/png;base64,') === 0) {
            var im = document.createElement('img');
            im.setAttribute('src', src);
            im.setAttribute('data-disegno', idDis);
            a.appendChild(im);
          }
          return;
        }
        if (tag === 'DIV' || tag === 'P') { var d = document.createElement('div'); copia(n, d); a.appendChild(d); return; }
        var peso = n.style && n.style.fontWeight;
        if (tag === 'B' || tag === 'STRONG' || peso === 'bold' || Number(peso) >= 600) {
          var b = document.createElement('b'); copia(n, b); a.appendChild(b); return;
        }
        copia(n, a);
      });
    })(t.content, fuori);
    return fuori.innerHTML;
  }

  function cartellaIniziale() {
    return stato.filtro !== 'tutte' && stato.filtro !== 'senza' ? stato.filtro : null;
  }

  function apriEditor(nota) {
    stato.editor = {
      originale: nota || null,
      cartella: nota ? (trova(stato.cartelle, nota.cartella) ? nota.cartella : null) : cartellaIniziale(),
      disegni: JSON.parse(JSON.stringify((nota && nota.disegni) || {})),
      fotoNuove: {},   // foto aggiunte adesso: { id: immagine } — vanno nell'archivio solo al salvataggio
      fotoSalvate: {}, // foto di questa nota che sono nell'archivio: { id: true }
      url: {}          // indirizzi temporanei delle foto mostrate, da liberare alla chiusura
    };
    if (nota) Logica.fotoUsate(nota.html).forEach(function (id) { stato.editor.fotoSalvate[id] = true; });
    stato.scarta = false;
    $('editor-titolo').value = nota ? nota.titolo : '';
    $('editor-testo').innerHTML = nota ? nota.html : '';
    preparaBlocchi();
    $('editor-elimina').hidden = !nota;
    $('editor-cartella').textContent = nomeCartella(stato.editor.cartella) + ' ▾';
    $('editor').hidden = false;
    $('editor').querySelector('.editor-corpo').scrollTop = 0;
    apriLivello(finisciEditor);
    // Nota nuova: si scrive subito il titolo. Nota vecchia: si legge, la tastiera si apre toccando il testo.
    if (!nota) $('editor-titolo').focus();
    aggiornaGrassetto();
  }

  function finisciEditor() {
    if (!stato.editor) return;
    var e = stato.editor;
    var titolo = $('editor-titolo').value;
    var html = pulisciHtml($('editor-testo').innerHTML);
    var scarta = stato.scarta;
    stato.editor = null;
    stato.scarta = false;
    $('editor').hidden = true;
    $('editor-testo').innerHTML = ''; // libera le foto mostrate
    Object.keys(e.url).forEach(function (id) { URL.revokeObjectURL(e.url[id]); });
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var idPrima = e.originale ? e.originale.id : null;
    if (!scarta) salvaEditor(e, titolo, html);
    var idNota = (e.originale && e.originale.id) || idPrima;

    // Le foto scritte nell'archivio che la nota non usa più (tolte, o nota eliminata) si buttano,
    // in fila dopo il salvataggio della nota. Si tengono quelle che la nota salvata nell'archivio usa ancora
    // (per esempio se il salvataggio o l'eliminazione della nota non è riuscito).
    var usate = {};
    if (!scarta && e.originale) Logica.fotoUsate(e.originale.html).forEach(function (id) { usate[id] = true; });
    inCoda(function () {
      var butta = function (salvata) {
        if (salvata) Logica.fotoUsate(salvata.html).forEach(function (id) { usate[id] = true; });
        var via = Object.keys(e.fotoSalvate).filter(function (id) { return !usate[id]; });
        return Promise.all(via.map(function (id) { return Archivio.elimina('foto', id); }));
      };
      return idNota ? Archivio.uno('lunghe', idNota).then(butta) : butta(null);
    });
    riprovaSalvataggi(); // foto rimaste indietro: si riprova adesso, non solo al prossimo salvataggio
  }

  // Salva la nota lunga aperta: alla chiusura, e anche uscendo dall'app con la nota aperta.
  // Prima le foto nuove, poi la nota. Se una foto non entra la nota si salva lo stesso: il testo non si perde mai.
  function salvaEditor(e, titolo, html) {
    var base = e.originale || Logica.nuovaLunga(e.cartella);
    var nuova = Logica.aggiornaLunga(base, titolo, html, e.cartella, undefined, e.disegni);
    if (!nuova) {
      // Vuota: una nuova non si crea, una vecchia resta com'era. Se era nata in questa apertura si toglie.
      if (e.nataOra && e.originale) { var id = e.originale.id; e.originale = null; e.nataOra = false; eliminaLunga(id); }
      return;
    }
    // Le foto della nota non ancora nell'archivio (anche quelle che l'ultima volta non sono entrate).
    var nuoveFoto = Logica.fotoUsate(nuova.html).filter(function (id) { return e.fotoNuove[id] && !e.fotoSalvate[id]; });
    if (e.originale && Logica.ugualiLunghe(e.originale, nuova) && !nuoveFoto.length) return;
    if (!e.originale) { nuova.creata = nuova.modificata = Date.now(); e.nataOra = true; }
    e.originale = nuova;
    metti(stato.lunghe, nuova);
    disegnaLunghe();
    inCoda(function () {
      var perse = 0;
      return Promise.all(nuoveFoto.map(function (id) {
        var img = e.fotoNuove[id];
        return Archivio.salva('foto', { id: id, immagine: img }).then(function () {
          e.fotoSalvate[id] = true;
          delete fotoInSospeso[id];
        }, function (err) {
          // Si tiene l'immagine da parte (anche dopo la chiusura della nota) e si riprova da soli.
          console.error(err);
          fotoInSospeso[id] = img;
          e.fotoSalvate[id] = true; // una volta scritta, è dell'archivio: se poi la si toglie va buttata
          perse++;
        });
      })).then(function () {
        return scrivi('lunghe', nuova);
      }).then(function (testoSalvato) {
        if (perse && testoSalvato) alert((perse === 1 ? 'Una foto non è stata salvata' : perse + ' foto non sono state salvate') +
          ' (la memoria del telefono potrebbe essere piena): riprovo da solo. Il testo è salvato.');
      });
    });
  }

  function aggiornaGrassetto() {
    var attivo = false;
    try { attivo = document.activeElement === $('editor-testo') && document.queryCommandState('bold'); } catch (err) { attivo = false; }
    $('btn-grassetto').setAttribute('aria-pressed', attivo ? 'true' : 'false');
  }

  function impostaCartellaEditor(id) {
    if (!stato.editor) return;
    stato.editor.cartella = id;
    $('editor-cartella').textContent = nomeCartella(id) + ' ▾';
  }

  // ---- 7b. Disegno -----------------------------------------------------------
  // Il foglio prende tutto lo schermo; i tratti sono in pixel del foglio.
  // Due tele: "fissi" tiene i tratti già fatti, quella visibile ci aggiunge il tratto che si sta facendo.

  var tela = $('tela');
  var fissi = document.createElement('canvas');
  var corrente = null;      // tratto in corso: { ..., dito: pointerId }
  var fotogramma = 0;

  // Ogni disegno o foto nel testo sta in un blocco tutto suo, che non si scrive: si tocca per aprirlo.
  // Le foto si caricano dall'archivio (nel testo c'è solo il loro id).
  function preparaBlocchi() {
    var t = $('editor-testo');
    Array.prototype.forEach.call(t.querySelectorAll('img[data-disegno], img[data-foto]'), function (img) {
      var p = img.parentNode;
      if (!(p !== t && p.tagName === 'DIV' && p.childNodes.length === 1)) {
        var d = document.createElement('div');
        p.insertBefore(d, img);
        d.appendChild(img);
        p = d;
      }
      p.className = img.dataset.foto ? 'blocco-foto' : 'blocco-disegno';
      p.contentEditable = 'false';
      if (img.dataset.foto) mostraFoto(img);
    });
  }

  function mostraFoto(img) {
    var e = stato.editor, id = img.dataset.foto;
    if (!e) return;
    if (e.url[id]) { img.src = e.url[id]; return; }
    var nuova = e.fotoNuove[id];
    (nuova ? Promise.resolve({ immagine: nuova }) : Archivio.uno('foto', id)).then(function (rec) {
      if (!rec || !rec.immagine || stato.editor !== e) return;
      e.url[id] = URL.createObjectURL(rec.immagine);
      img.src = e.url[id];
    }).catch(function (err) { console.error(err); });
  }

  // Dov'era il cursore nel testo, per mettere lì sotto il disegno nuovo.
  function rangeNelTesto() {
    var s = window.getSelection();
    if (!s.rangeCount) return null;
    var r = s.getRangeAt(0);
    return $('editor-testo').contains(r.startContainer) ? r.cloneRange() : null;
  }

  function apriDisegno(img) {
    if (!stato.editor) return;
    var id = img ? img.dataset.disegno : Logica.nuovoId();
    var esistente = img ? stato.editor.disegni[id] : null;
    stato.disegno = {
      id: id,
      tratti: esistente ? JSON.parse(JSON.stringify(esistente.tratti)) : [],
      l: esistente ? esistente.l : null,
      img: img || null,
      range: img ? null : rangeNelTesto(),
      scarta: false
    };
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    stato.strumento.gomma = false; // si riparte sempre con la penna
    $('foglio-elimina').hidden = !img;
    disegnaStrumenti();
    $('foglio').hidden = false;
    apriLivello(finisciDisegno);
    preparaTela();
  }

  // Misura il foglio e ridisegna (anche quando cambia misura, per esempio chiudendo la tastiera).
  function preparaTela() {
    var d = stato.disegno;
    if (!d) return;
    var area = $('foglio-area');
    var w = area.clientWidth, h = area.clientHeight;
    if (!w || !h) return;
    var dpr = window.devicePixelRatio || 1;
    [tela, fissi].forEach(function (c) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); });
    tela.style.width = w + 'px';
    tela.style.height = h + 'px';
    if (d.l && Math.abs(d.l - w) > 1) d.tratti = Logica.scalaTratti(d.tratti, w / d.l);
    d.l = w;
    ricostruisciFissi();
  }

  function ricostruisciFissi() {
    var dpr = window.devicePixelRatio || 1;
    var f = fissi.getContext('2d');
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.clearRect(0, 0, fissi.width, fissi.height);
    f.setTransform(dpr, 0, 0, dpr, 0, 0);
    Tela.disegnaTratti(f, stato.disegno ? stato.disegno.tratti : [], 0);
    mostraTela();
  }

  function mostraTela() {
    fotogramma = 0;
    var dpr = window.devicePixelRatio || 1;
    var ctx = tela.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, tela.width, tela.height);
    ctx.drawImage(fissi, 0, 0);
    if (corrente) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      Tela.disegnaTratto(ctx, corrente, 0);
    }
  }

  function richiediFotogramma() {
    if (!fotogramma) fotogramma = requestAnimationFrame(mostraTela);
  }

  function punto(e) {
    var r = tela.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10];
  }

  tela.addEventListener('pointerdown', function (e) {
    if (!stato.disegno || corrente) return; // un dito solo alla volta
    e.preventDefault();
    try { tela.setPointerCapture(e.pointerId); } catch (err) { /* dito già alzato: il tratto va avanti lo stesso */ }
    var s = stato.strumento;
    corrente = { colore: s.colore, spessore: s.gomma ? 22 : s.spessore, gomma: s.gomma, punti: [punto(e)], dito: e.pointerId };
    richiediFotogramma();
  });

  tela.addEventListener('pointermove', function (e) {
    if (!corrente || e.pointerId !== corrente.dito) return;
    var eventi = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!eventi.length) eventi = [e];
    eventi.forEach(function (ev) {
      var p = punto(ev), u = corrente.punti[corrente.punti.length - 1];
      if (Math.abs(p[0] - u[0]) + Math.abs(p[1] - u[1]) >= 1.5) corrente.punti.push(p);
    });
    richiediFotogramma();
  });

  function fineTratto(e) {
    if (!corrente || e.pointerId !== corrente.dito) return;
    var t = { colore: corrente.colore, spessore: corrente.spessore, gomma: corrente.gomma, punti: corrente.punti };
    corrente = null;
    stato.disegno.tratti.push(t);
    var dpr = window.devicePixelRatio || 1;
    var f = fissi.getContext('2d');
    f.setTransform(dpr, 0, 0, dpr, 0, 0);
    Tela.disegnaTratto(f, t, 0);
    mostraTela();
  }
  tela.addEventListener('pointerup', fineTratto);
  tela.addEventListener('pointercancel', fineTratto);

  if (window.ResizeObserver) {
    new ResizeObserver(function () { if (stato.disegno) preparaTela(); }).observe($('foglio-area'));
  }

  function disegnaStrumenti() {
    var s = stato.strumento;
    Array.prototype.forEach.call(document.querySelectorAll('.colore'), function (b) {
      b.style.setProperty('--c', b.dataset.colore);
      b.classList.toggle('scelto', !s.gomma && b.dataset.colore === s.colore);
      b.setAttribute('aria-pressed', !s.gomma && b.dataset.colore === s.colore ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.spessore'), function (b) {
      var scelto = !s.gomma && Number(b.dataset.spessore) === s.spessore;
      b.classList.toggle('scelto', scelto);
      b.setAttribute('aria-pressed', scelto ? 'true' : 'false');
      b.querySelector('i').style.background = s.colore;
    });
    $('btn-gomma').setAttribute('aria-pressed', s.gomma ? 'true' : 'false');
  }

  function salvaStrumento() {
    localStorage.setItem('note.strumento', JSON.stringify({ colore: stato.strumento.colore, spessore: stato.strumento.spessore }));
    disegnaStrumenti();
  }

  // Chiusura del foglio (Salva, Indietro): il disegno va nella nota, ritagliato all'altezza che serve.
  // Foglio vuoto: un disegno nuovo non si mette, uno vecchio si toglie.
  function finisciDisegno() {
    var d = stato.disegno;
    if (!d) return;
    // Le misure si leggono prima di nascondere il foglio (nascosto misura zero).
    var w = d.l || tela.clientWidth, h = $('foglio-area').clientHeight || tela.clientHeight;
    corrente = null;
    stato.disegno = null;
    $('foglio').hidden = true;
    if (d.scarta) return;
    applicaDisegno(d, w, h, false);
  }

  // Mette il disegno nella nota. "resta" = il foglio rimane aperto (si sta uscendo dall'app):
  // il disegno entra nella nota per essere salvato, e alla chiusura si aggiorna lo stesso blocco.
  function applicaDisegno(d, w, h, resta) {
    var lim = Logica.limitiVerticali(d.tratti, h, 16);
    // Esporta '' anche se è stato cancellato tutto con la gomma: è un foglio vuoto.
    var png = lim ? Tela.esporta(d.tratti, w, lim.y0, lim.y1, Math.min(2, window.devicePixelRatio || 1)) : '';
    if (!png) {
      if (!resta && d.img) togliBlocco(d.img);
      return;
    }
    stato.editor.disegni[d.id] = { l: w, tratti: JSON.parse(JSON.stringify(d.tratti)) };
    if (d.img) d.img.src = png;
    else {
      var img = document.createElement('img');
      img.src = png;
      img.dataset.disegno = d.id;
      img.alt = 'Disegno';
      inserisciBlocco(img, 'blocco-disegno', d.range, null);
      d.img = img;
      d.range = null;
    }
  }

  function togliBlocco(img) {
    var b = img.closest('.blocco-disegno, .blocco-foto') || img;
    b.remove();
  }

  // Un disegno o una foto nuova va sotto la riga dove c'era il cursore (in fondo se il cursore non c'era),
  // oppure subito dopo il blocco "dopo" (più foto scelte insieme vanno una sotto l'altra).
  function inserisciBlocco(img, classe, range, dopo) {
    var t = $('editor-testo');
    var blocco = document.createElement('div');
    blocco.appendChild(img);
    blocco.className = classe;
    blocco.contentEditable = 'false';
    var riga = dopo || (range ? range.startContainer : null);
    while (riga && riga.parentNode !== t) riga = riga.parentNode;
    if (riga) t.insertBefore(blocco, riga.nextSibling);
    else t.appendChild(blocco);
    // Una riga vuota dopo il blocco, per continuare a scrivere.
    var poi = blocco.nextSibling;
    if (!poi || (poi.classList && (poi.classList.contains('blocco-disegno') || poi.classList.contains('blocco-foto')))) {
      var vuota = document.createElement('div');
      vuota.appendChild(document.createElement('br'));
      t.insertBefore(vuota, blocco.nextSibling);
    }
    return blocco;
  }

  // ---- 7c. Foto --------------------------------------------------------------

  var LATO_FOTO = 1600; // lato lungo massimo, in pixel

  // La foto del telefono (anche 4000 px e qualche MB) diventa un JPEG da 1600 px: pochi centinaia di KB.
  function rimpicciolisci(file) {
    return new Promise(function (ok, ko) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var m = Logica.misuraRidotta(img.naturalWidth, img.naturalHeight, LATO_FOTO);
        var c = document.createElement('canvas');
        c.width = m.l;
        c.height = m.a;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, m.l, m.a);
        ctx.drawImage(img, 0, 0, m.l, m.a);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (b) ok(b); else ko(new Error('Foto non convertita')); }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error('Formato non supportato')); };
      img.src = url;
    });
  }

  var rangeFoto = null; // dov'era il cursore quando si è toccato il pulsante delle foto

  // Le foto scelte entrano una sotto l'altra, nell'ordine scelto.
  function aggiungiFoto(files) {
    var e = stato.editor;
    if (!e || !files.length) return;
    var range = rangeFoto, dopo = null, saltate = 0, fuori = 0;
    rangeFoto = null;
    files.reduce(function (catena, file) {
      return catena.then(function () {
        if (stato.editor !== e) { fuori++; return; } // nota chiusa prima che la foto fosse pronta
        return rimpicciolisci(file).then(function (immagine) {
          if (stato.editor !== e) { fuori++; return; }
          var id = Logica.nuovoId();
          e.fotoNuove[id] = immagine;
          var img = document.createElement('img');
          img.dataset.foto = id;
          img.alt = 'Foto';
          dopo = inserisciBlocco(img, 'blocco-foto', range, dopo);
          mostraFoto(img);
        }, function (err) { console.error(err); saltate++; });
      });
    }, Promise.resolve()).then(function () {
      if (saltate) alert(saltate === 1 ? 'Una foto non si è potuta aprire.' : saltate + ' foto non si sono potute aprire.');
      if (fuori) alert((fuori === 1 ? 'Una foto non è entrata' : fuori + ' foto non sono entrate') +
        ' nella nota: è stata chiusa prima che fossero pronte. Riapri la nota e aggiungile di nuovo.');
    });
  }

  var fotoAperta = null; // l'immagine nella nota mostrata a schermo intero

  function apriVisore(img) {
    fotoAperta = img;
    $('visore-img').src = img.src;
    $('visore').hidden = false;
    apriLivello(function () { $('visore').hidden = true; $('visore-img').removeAttribute('src'); fotoAperta = null; });
  }

  // ---- 7d. Copia di sicurezza su Google Drive --------------------------------
  // L'app manda tutte le note (foto comprese) allo script Google di Mirko, che le salva nel suo Drive.
  // L'indirizzo dello script sta solo sul telefono (impostazioni), mai nel codice pubblico.

  var copia = { indirizzo: '', ultima: 0, errore: '', erroreQuando: 0, avviso: '' };
  var copiaInCorso = false;
  var ultimoTentativoAutomatico = 0;
  var ATTESA_INVIO = 120000; // 2 minuti per il PDF di un rapportino
  var ATTESA_COPIA = 330000; // 5 minuti e mezzo per la copia: fino a 45 MB e «Note leggibili» con le foto (Google arriva a 6)
  var MASSIMO_COPIA = 45 * 1024 * 1024; // Google accetta al massimo circa 50 MB per volta

  function salvaImpCopia() {
    return scrivi('impostazioni', Object.assign({ id: 'copia' }, copia));
  }

  function quante(n, una, tante) { return n + ' ' + (n === 1 ? una : tante); }

  function dataLeggibile(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) +
      ' alle ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  }

  function aggiornaIngranaggio() {
    $('pallino-copia').hidden = !Logica.copiaInRitardo(copia);
  }

  function disegnaImpostazioni(messaggio) {
    var st = $('imp-stato');
    var testo, ambra = false;
    if (messaggio) { testo = messaggio.testo; ambra = !!messaggio.ambra; }
    else if (copiaInCorso) testo = 'Copia in corso…';
    else if (!copia.indirizzo) { testo = 'Copia non impostata: le note sono solo su questo telefono.'; ambra = true; }
    else {
      testo = copia.ultima ? 'Ultima copia: ' + dataLeggibile(copia.ultima) + '.' : 'Nessuna copia ancora.';
      ambra = Logica.copiaInRitardo(copia);
      if (copia.avviso) { testo += ' ' + copia.avviso; ambra = true; }
      if (copia.errore && copia.erroreQuando > copia.ultima) {
        testo += ' Ultimo tentativo non riuscito (' + dataLeggibile(copia.erroreQuando) + '): ' + copia.errore;
        ambra = true;
      }
    }
    st.textContent = testo;
    st.classList.toggle('ambra', ambra);
    $('btn-copia').disabled = copiaInCorso;
    aggiornaIngranaggio();
  }

  function base64(blob) {
    return new Promise(function (ok, ko) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1] || ''); };
      r.onerror = function () { ko(r.error); };
      r.readAsDataURL(blob);
    });
  }

  // Legge tutto dall'archivio (non dalla memoria: così la copia è quella vera).
  function preparaFileCopia() {
    return Promise.all([Archivio.tutte('rapide'), Archivio.tutte('lunghe'), Archivio.tutte('cartelle'), Archivio.tutte('foto'), Archivio.tutte('rapportini')]).then(function (r) {
      return Promise.all(r[3].map(function (f) {
        return base64(f.immagine).then(function (dati) { return { id: f.id, tipo: f.immagine.type || 'image/jpeg', dati: dati }; });
      })).then(function (foto) {
        return JSON.stringify(Logica.preparaCopia({ rapide: r[0], lunghe: r[1], cartelle: r[2], rapportini: r[4], foto: foto }));
      });
    });
  }

  function inviaCopia() {
    if (copiaInCorso) return Promise.resolve(false);
    if (!copia.indirizzo) { disegnaImpostazioni(); return Promise.resolve(false); }
    copiaInCorso = true;
    disegnaImpostazioni();
    var controllo = new AbortController();
    var timer = setTimeout(function () { controllo.abort(); }, ATTESA_COPIA);
    return preparaFileCopia().then(function (corpo) {
      if (corpo.length > MASSIMO_COPIA) throw new Error('la copia supera i 45 MB che Google accetta.');
      // "text/plain" apposta: così il browser non fa la richiesta preliminare che Google non gestisce.
      return fetch(copia.indirizzo, {
        method: 'POST', redirect: 'follow', signal: controllo.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: corpo
      });
    }).then(function (risp) {
      if (!risp.ok) throw new Error('Google ha risposto con l\'errore ' + risp.status + '.');
      return risp.json().catch(function () { throw new Error('lo script non ha risposto come previsto: controlla l\'indirizzo.'); });
    }).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.errore) || 'lo script ha rifiutato la copia.');
      copia.ultima = Date.now();
      copia.errore = '';
      copia.avviso = j.avviso || ''; // per esempio «Note leggibili non aggiornate»
      return true;
    }).catch(function (e) {
      copia.errore = e && e.name === 'AbortError' ? 'Google non ha risposto in tempo.' :
        (e && e.message === 'Failed to fetch' ? 'niente rete, o indirizzo sbagliato.' : String(e && e.message || e));
      copia.erroreQuando = Date.now();
      return false;
    }).then(function (riuscita) {
      clearTimeout(timer);
      copiaInCorso = false;
      salvaImpCopia();
      disegnaImpostazioni(riuscita ? { testo: 'Copia salvata su Drive (' + dataLeggibile(copia.ultima) + ').' + (copia.avviso ? ' ' + copia.avviso : ''), ambra: !!copia.avviso } : null);
      return riuscita;
    });
  }

  // Copia automatica: alla prima apertura di ogni giorno (o tornando sull'app), al massimo un tentativo all'ora se non riesce.
  // La copia legge tutte le note e le foto: si fa partire a app già aperta e con il telefono libero,
  // così non rallenta l'apertura.
  function copiaQuandoLibero(attesa) {
    setTimeout(function () {
      if (window.requestIdleCallback) requestIdleCallback(forseCopiaAutomatica, { timeout: 5000 });
      else forseCopiaAutomatica();
    }, attesa);
  }

  function forseCopiaAutomatica() {
    if (!Logica.serveCopia(copia) || copiaInCorso) return;
    if (Date.now() - ultimoTentativoAutomatico < 60 * 60 * 1000) return;
    ultimoTentativoAutomatico = Date.now();
    inviaCopia();
  }

  function leggiIndirizzo() {
    var v = $('imp-indirizzo').value.trim();
    var valido = v === '' || Logica.indirizzoValido(v);
    $('imp-avviso').hidden = valido;
    return valido ? v : null;
  }

  function apriImpostazioni() {
    $('imp-indirizzo').value = copia.indirizzo || '';
    $('imp-avviso').hidden = true;
    $('imp-versione').textContent = 'Versione ' + self.VERSIONE;
    disegnaImpostazioni();
    $('impostazioni').hidden = false;
    apriLivello(function () {
      // Uscendo si tiene l'indirizzo scritto, se è giusto (vuoto = copia spenta).
      var v = leggiIndirizzo();
      if (v !== null && v !== copia.indirizzo) { copia.indirizzo = v; salvaImpCopia(); }
      $('impostazioni').hidden = true;
      aggiornaIngranaggio();
    });
  }

  // Ripristino: il file scelto dal telefono (anche da Drive) sostituisce tutte le note di adesso.
  function ripristinaDa(file) {
    file.text().then(function (testo) {
      var letta = Logica.leggiCopia(testo);
      if (!letta.ok) { disegnaImpostazioni({ testo: letta.errore, ambra: true }); return; }
      var d = letta.dati;
      chiedi({ testo: 'Ripristinare la copia' + (d.creata ? ' di ' + dataLeggibile(d.creata) : '') +
        '? Le note di adesso vengono sostituite. I rapportini restano: di ognuno si tiene la versione più recente.', si: 'Ripristina' }, function () {
        disegnaImpostazioni({ testo: 'Ripristino in corso…' });
        var rapportini;
        Promise.all(d.foto.map(function (f) {
          return fetch('data:' + (f.tipo || 'image/jpeg') + ';base64,' + f.dati).then(function (r) { return r.blob(); })
            .then(function (b) { return { id: f.id, immagine: b }; });
        })).then(function (foto) {
          // Prima finiscono i salvataggi in corso, poi il ripristino: così niente di vecchio arriva dopo.
          return inCoda(function () {
            // I rapportini fatti dopo la copia non si perdono (unione calcolata adesso, con gli stati più recenti).
            rapportini = Logica.unisciRapportini(stato.rapportini, d.rapportini);
            return Archivio.ripristina({ rapide: d.rapide, lunghe: d.lunghe, cartelle: d.cartelle, rapportini: rapportini, foto: foto });
          });
        }).then(function () {
          daRisalvare = {};
          fotoInSospeso = {};
          stato.rapide = d.rapide;
          stato.lunghe = d.lunghe;
          stato.cartelle = d.cartelle;
          stato.rapportini = rapportini;
          disegna();
          disegnaImpostazioni({ testo: 'Copia ripristinata: ' + quante(d.lunghe.length, 'nota', 'note') + ' e ' + quante(d.rapide.length, 'nota rapida', 'note rapide') + '.' });
        }).catch(function (e) {
          console.error(e);
          disegnaImpostazioni({ testo: 'Ripristino non riuscito, le note di prima sono rimaste com\'erano.', ambra: true });
        });
        return 1;
      });
    }).catch(function (e) {
      console.error(e);
      disegnaImpostazioni({ testo: 'Il file non si riesce a leggere (se è su Drive, serve la rete). Niente è cambiato.', ambra: true });
    });
  }

  // ---- 7e. Rapportini in economia ---------------------------------------------
  // Il modulo MOD. 08-9 compilato sul telefono; lo script Google ne fa il PDF nella cartella «Rapportini economia».
  // I campi sono tutti liberi (nessun elenco, niente già scritto tranne la data); le righe sono quelle del foglio.

  var M = Logica.MODULO_ECONOMIA;
  var STATI = {
    bozza: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>',
    'in-attesa': '<path d="M7 17.5h10.5a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.3 9.1 4.3 4.3 0 0 0 7 17.5Z"/><path d="M12 15v-5M9.8 12 12 9.8 14.2 12"/>',
    inviato: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>'
  };
  var NOMI_STATO = { bozza: 'Bozza', 'in-attesa': 'PDF in attesa della rete', inviato: 'PDF su Drive' };

  function giornoBreve(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return 'Senza data';
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: '2-digit' });
  }

  function disegnaEconomie() {
    var lista = stato.rapportini.slice().sort(function (a, b) {
      if (a.campi.data !== b.campi.data) return a.campi.data < b.campi.data ? 1 : -1;
      return b.modificato - a.modificato;
    });
    var ul = $('elenco-economie');
    ul.replaceChildren.apply(ul, lista.map(function (r) {
      var li = el('li', 'rap');
      li.dataset.id = r.id;
      li.dataset.azione = 'apri-rapportino';
      var t = el('div', 'rap-testi');
      t.appendChild(el('b', null, r.campi.cantiere || 'Senza cantiere'));
      var descr = String(r.campi.descrizione || '').replace(/\s+/g, ' ').trim();
      t.appendChild(el('small', null, giornoBreve(r.campi.data) + (descr ? ' · ' + descr.slice(0, 60) : '')));
      li.appendChild(t);
      var s = r.stato || 'bozza';
      li.insertAdjacentHTML('beforeend', '<svg class="rap-stato ' + s + '" viewBox="0 0 24 24" role="img" aria-label="' + NOMI_STATO[s] + '">' + STATI[s] + '</svg>');
      return li;
    }));
    $('economie-vuoto').hidden = lista.length > 0;
  }

  function salvaRapportino(r) {
    metti(stato.rapportini, r);
    disegnaEconomie();
    return scrivi('rapportini', r);
  }

  function eliminaRapportino(id) {
    stato.rapportini = stato.rapportini.filter(function (r) { return r.id !== id; });
    togliDaRisalvare('rapportini', id);
    disegnaEconomie();
    return Archivio.elimina('rapportini', id).catch(erroreArchivio);
  }

  // Cambia alcuni campi di servizio (stato, invio…) sia nell'archivio sia nella copia aperta nel modulo.
  function aggiornaRapportino(id, cambi) {
    var r = trova(stato.rapportini, id);
    if (r) { r = Object.assign({}, r, cambi); salvaRapportino(r); }
    if (stato.rapportino && stato.rapportino.r.id === id) Object.assign(stato.rapportino.r, cambi);
    return r;
  }

  function menuRapportino(r) {
    apriMenu(r.campi.cantiere || 'Senza cantiere', [
      { testo: 'Elimina', icona: 'cestino', pericolo: true, fai: function () {
        chiedi({ testo: 'Eliminare il rapportino dal telefono? Il PDF su Drive resta.' }, function () { eliminaRapportino(r.id); return 1; });
      } }
    ]);
  }

  // -- il modulo

  function leggiPercorso(c, p) { return p.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, c); }
  function scriviPercorso(c, p, v) {
    var k = p.split('.'), o = c;
    for (var i = 0; i < k.length - 1; i++) o = o[k[i]];
    o[k[k.length - 1]] = v;
  }

  function sezione(corpo, titolo) { corpo.appendChild(el('h2', 'mod-sez', titolo)); }

  function casellaMod(r, percorso, limite, opz) {
    opz = opz || {};
    var i = el(opz.area ? 'textarea' : 'input', 'mod-in');
    if (!opz.area) i.type = opz.tipo || 'text';
    i.dataset.campo = percorso;
    i.value = leggiPercorso(r.campi, percorso) || '';
    if (limite) i.maxLength = limite;
    if (opz.numero) i.inputMode = 'decimal';
    i.setAttribute('autocomplete', 'off');
    i.setAttribute('autocapitalize', opz.numero ? 'off' : 'sentences');
    if (opz.etichetta) i.setAttribute('aria-label', opz.etichetta);
    return i;
  }

  function campoConEtichetta(corpo, r, etichetta, percorso, limite, opz) {
    var d = el('div', 'mod-campo');
    var l = el('label', null, etichetta);
    var i = casellaMod(r, percorso, limite, Object.assign({ etichetta: etichetta }, opz));
    i.id = 'mod-' + percorso.replace(/\./g, '-');
    l.htmlFor = i.id;
    d.appendChild(l);
    d.appendChild(i);
    corpo.appendChild(d);
    return i;
  }

  // Una tabella del foglio: intestazione e righe con le stesse colonne.
  // Dove il telefono ne mostra meno del foglio, le righe in più non si creano (a meno che non siano già scritte).
  function righeMod(corpo, r, chiave, colonne, griglia) {
    var intest = el('div', 'mod-intest');
    intest.style.gridTemplateColumns = griglia;
    colonne.forEach(function (c) { intest.appendChild(el('span', null, c.titolo)); });
    corpo.appendChild(intest);
    var visibili = M.righeTelefono[chiave] || r.campi[chiave].length;
    r.campi[chiave].forEach(function (riga, k) {
      var scritta = colonne.some(function (c) { return String(riga[c.campo] || '').trim(); });
      if (k >= visibili && !scritta) return;
      var d = el('div', 'mod-riga');
      d.style.gridTemplateColumns = griglia;
      d.dataset.riga = chiave + '.' + k;
      colonne.forEach(function (c) {
        d.appendChild(casellaMod(r, chiave + '.' + k + '.' + c.campo, c.limite, { numero: c.numero, etichetta: c.titolo + ' riga ' + (k + 1) }));
      });
      corpo.appendChild(d);
    });
  }

  function costruisciModulo(r) {
    var L = M.limiti, corpo = $('modulo-corpo');
    corpo.replaceChildren();

    sezione(corpo, 'Dati');
    campoConEtichetta(corpo, r, 'Data', 'data', null, { tipo: 'date' });
    campoConEtichetta(corpo, r, 'Cantiere', 'cantiere', L.testata);
    campoConEtichetta(corpo, r, 'Via e paese', 'via', L.testata);
    campoConEtichetta(corpo, r, 'Compilatore', 'compilatore', L.testata);

    sezione(corpo, 'Descrizione lavorazione');
    corpo.appendChild(casellaMod(r, 'descrizione', null, { area: true, etichetta: 'Descrizione lavorazione' }));
    var av = el('p', 'mod-avviso', 'Troppo lunga: nel modulo ci stanno ' + M.righeDescrizione + ' righe.');
    av.id = 'mod-avviso-descrizione';
    av.hidden = true;
    corpo.appendChild(av);

    sezione(corpo, 'Ore manodopera');
    righeMod(corpo, r, 'manodopera', [
      { titolo: 'Nr. ore', campo: 'ore', limite: L.manodopera.ore, numero: true },
      { titolo: 'Nome (sigla)', campo: 'nome', limite: L.manodopera.nome },
      { titolo: 'Note', campo: 'note', limite: L.manodopera.note }
    ], '62px 1fr 1.5fr');

    sezione(corpo, 'Ore attrezzatura senza operatore');
    M.attrezzature.forEach(function (nome, k) {
      var v = el('div', 'mod-voce');
      v.appendChild(el('span', null, nome));
      v.appendChild(casellaMod(r, 'attrezzature.' + k, L.ore, { numero: true, etichetta: 'Ore ' + nome }));
      corpo.appendChild(v);
    });

    sezione(corpo, 'Ore mezzi con operatore');
    M.mezzi.forEach(function (nome, k) {
      var v = el('div', 'mod-voce');
      v.appendChild(el('span', null, nome));
      v.appendChild(casellaMod(r, 'mezzi.' + k + '.ore', L.ore, { numero: true, etichetta: 'Ore ' + nome }));
      corpo.appendChild(v);
      var n = el('div', 'mod-campo mod-nota');
      var l = el('label', null, 'Note ' + nome);
      var i = casellaMod(r, 'mezzi.' + k + '.note', L.mezzoNote, { etichetta: 'Note ' + nome });
      i.id = 'mod-mezzi-' + k + '-note';
      l.htmlFor = i.id;
      n.appendChild(l);
      n.appendChild(i);
      corpo.appendChild(n);
    });

    sezione(corpo, 'Uso carotatrice');
    righeMod(corpo, r, 'carotatrice', [
      { titolo: 'Diametro cm', campo: 'diametro', limite: L.carotatrice.diametro, numero: true },
      { titolo: 'Spessore muro cm', campo: 'spessore', limite: L.carotatrice.spessore, numero: true },
      { titolo: 'Nr. fori', campo: 'fori', limite: L.carotatrice.fori, numero: true },
      { titolo: 'Posizione', campo: 'posizione', limite: L.carotatrice.posizione }
    ], '1fr 1fr 0.8fr 1.6fr');

    sezione(corpo, 'Materiale preso da magazzino');
    righeMod(corpo, r, 'magazzino', [
      { titolo: 'Descrizione', campo: 'descrizione', limite: L.magazzino.descrizione },
      { titolo: 'U.M.', campo: 'um', limite: L.magazzino.um },
      { titolo: 'Q.tà', campo: 'qta', limite: L.magazzino.qta, numero: true }
    ], '1fr 58px 66px');

    sezione(corpo, 'Materiale preso da fornitore con bolla (DDT)');
    righeMod(corpo, r, 'ddt', [
      { titolo: 'Fornitore', campo: 'fornitore', limite: L.ddt.fornitore },
      { titolo: 'Data e numero DDT', campo: 'datanumero', limite: L.ddt.datanumero }
    ], '1fr 1fr');

    sezione(corpo, 'Discarica');
    righeMod(corpo, r, 'discarica', [
      { titolo: 'Tipologia rifiuto', campo: 'tipo', limite: L.discarica.tipo },
      { titolo: 'Portato a', campo: 'portato', limite: L.discarica.portato },
      { titolo: 'Q.li', campo: 'qli', limite: L.discarica.qli, numero: true }
    ], '1fr 1fr 62px');

    sezione(corpo, 'Firme');
    var f = el('div', 'mod-firme');
    [['compilatore', 'Firma compilatore'], ['cliente', 'Firma cliente']].forEach(function (x) {
      var b = el('button', 'mod-firma');
      b.type = 'button';
      b.dataset.azione = 'firma';
      b.dataset.chi = x[0];
      b.id = 'mod-firma-' + x[0];
      f.appendChild(b);
    });
    corpo.appendChild(f);
    mostraFirme();
    controllaDescrizione();
  }

  function mostraFirme() {
    var r = stato.rapportino && stato.rapportino.r;
    if (!r) return;
    ['compilatore', 'cliente'].forEach(function (chi) {
      var b = $('mod-firma-' + chi), png = r.firme[chi];
      b.classList.toggle('fatta', !!png);
      b.replaceChildren();
      if (png) { var img = el('img'); img.src = png; img.alt = 'Firma'; b.appendChild(img); }
      b.appendChild(el('span', null, chi === 'compilatore' ? 'Firma compilatore' : 'Firma cliente'));
    });
  }

  function controllaDescrizione() {
    var r = stato.rapportino && stato.rapportino.r;
    if (!r) return;
    var troppe = Logica.righeDescrizione(r.campi.descrizione).troppe;
    $('mod-avviso-descrizione').hidden = !troppe;
    var t = document.querySelector('#modulo-corpo [data-campo="descrizione"]');
    t.classList.toggle('troppo', troppe);
    t.style.height = 'auto';
    t.style.height = Math.max(120, t.scrollHeight + 4) + 'px';
  }

  function statoModulo(testo, colore) {
    var p = $('modulo-stato');
    p.textContent = testo || '';
    p.classList.toggle('ambra', colore === 'ambra');
    p.classList.toggle('verde', colore === 'verde');
  }

  function statoModuloDaRapportino(r) {
    if (r.stato === 'inviato') statoModulo('PDF su Drive' + (r.nomeFile ? ': ' + r.nomeFile : '') + '.', 'verde');
    else if (r.stato === 'in-attesa') statoModulo('PDF in attesa' + (r.errore ? ' (' + r.errore + ')' : '') + ': parte da solo quando c\'è rete.', 'ambra');
    else if (r.errore) statoModulo('PDF non creato: ' + r.errore + '.', 'ambra');
    else statoModulo('');
  }

  function apriRapportino(r) {
    var nuovo = !r;
    r = r ? JSON.parse(JSON.stringify(r)) : Logica.nuovoRapportino();
    stato.rapportino = { r: r, nuovo: nuovo, timer: 0, scarta: false };
    costruisciModulo(r);
    statoModuloDaRapportino(r);
    $('btn-pdf').disabled = false;
    $('modulo').hidden = false;
    $('modulo-corpo').scrollTop = 0;
    apriLivello(chiudiRapportino);
  }

  // Salvataggio poco dopo l'ultima modifica (e subito all'uscita). Un rapportino nuovo mai toccato non si tiene.
  function salvaModuloPresto() {
    var s = stato.rapportino;
    if (!s) return;
    clearTimeout(s.timer);
    s.timer = setTimeout(salvaModuloOra, 500);
  }

  function salvaModuloOra() {
    var s = stato.rapportino;
    if (!s || s.scarta) return;
    clearTimeout(s.timer);
    s.timer = 0;
    s.nuovo = false;
    s.r.modificato = Date.now();
    // Cambiato dopo l'invio: il PDF su Drive non è più quello giusto, va rifatto.
    if (s.r.stato === 'inviato') { s.r.stato = 'bozza'; statoModuloDaRapportino(s.r); }
    return salvaRapportino(JSON.parse(JSON.stringify(s.r)));
  }

  function chiudiRapportino() {
    var s = stato.rapportino;
    if (!s) return;
    if (s.timer && !s.scarta) salvaModuloOra();
    stato.rapportino = null;
    $('modulo').hidden = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  $('modulo-corpo').addEventListener('input', function (e) {
    var s = stato.rapportino, p = e.target.dataset && e.target.dataset.campo;
    if (!s || !p) return;
    scriviPercorso(s.r.campi, p, e.target.value);
    // Un avviso di prima («Manca il cantiere»…) sparisce appena si riprende a scrivere.
    if (s.r.stato !== 'in-attesa' && $('modulo-stato').classList.contains('ambra')) { s.r.errore = ''; statoModuloDaRapportino(s.r); }
    if (p === 'descrizione') controllaDescrizione();
    salvaModuloPresto();
  });

  // -- creare il PDF (subito, o appena torna la rete)

  var inInvio = {}; // id dei rapportini che stanno partendo adesso

  function base64Png(dataUrl) { return String(dataUrl || '').split(',')[1] || ''; }

  function inviaRapportino(id) {
    var r = trova(stato.rapportini, id);
    if (!r || inInvio[id]) return Promise.resolve(false);
    if (!copia.indirizzo) {
      aggiornaRapportino(id, { errore: 'manca l\'indirizzo dello script' });
      return Promise.resolve(false);
    }
    var partenza = r.modificato, corpo, cambiato = false;
    try {
      corpo = JSON.stringify({
        app: 'note', tipo: 'rapportino', id: r.id, nomeFile: Logica.nomeFileRapportino(r),
        campi: Logica.campiPerModello(r),
        firme: { compilatore: base64Png(r.firme && r.firme.compilatore), cliente: base64Png(r.firme && r.firme.cliente) }
      });
    } catch (err) {
      console.error(err);
      aggiornaRapportino(id, { stato: 'bozza', errore: 'dati del rapportino non leggibili (' + err.message + ')' });
      return Promise.resolve(false);
    }
    inInvio[id] = true;
    var controllo = new AbortController();
    var timer = setTimeout(function () { controllo.abort(); }, ATTESA_INVIO);
    return fetch(copia.indirizzo, {
      method: 'POST', redirect: 'follow', signal: controllo.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: corpo
    }).then(function (risp) {
      if (!risp.ok) throw new Error('Google ha risposto con l\'errore ' + risp.status);
      return risp.json().catch(function () { throw new Error('lo script non ha risposto come previsto'); });
    }).then(function (j) {
      if (!j || !j.ok) {
        // Lo script ha risposto ma non ha fatto il PDF (es. manca il modello): riprovare da soli non serve.
        var rifiuto = new Error((j && j.errore) || 'lo script ha rifiutato il rapportino');
        rifiuto.rifiuto = !!j && j.riprova === false; // solo se lo script dice «non riprovare»; altrimenti resta in attesa
        throw rifiuto;
      }
      // Una modifica non ancora salvata (si salva mezzo secondo dopo l'ultimo tasto) si salva adesso, per contarla.
      if (stato.rapportino && stato.rapportino.r.id === id && stato.rapportino.timer) salvaModuloOra();
      var adesso = trova(stato.rapportini, id);
      // Modificato mentre partiva: il PDF ha i dati vecchi, riparte da solo con quelli nuovi.
      cambiato = !!adesso && adesso.modificato > partenza;
      aggiornaRapportino(id, { stato: cambiato ? 'in-attesa' : 'inviato', inviato: Date.now(), nomeFile: j.nome || '', url: j.url || '', errore: '' });
      return true;
    }).catch(function (e) {
      var msg = e && e.name === 'AbortError' ? 'Google non ha risposto in tempo' :
        (e && e.message === 'Failed to fetch' ? 'niente rete' : String(e && e.message || e));
      // Senza rete o senza risposta resta in attesa e riparte da solo; un rifiuto dello script torna bozza con il motivo.
      aggiornaRapportino(id, e && e.rifiuto ? { stato: 'bozza', errore: msg } : { errore: msg });
      return false;
    }).then(function (ok) {
      clearTimeout(timer);
      delete inInvio[id];
      if (stato.rapportino && stato.rapportino.r.id === id) {
        $('btn-pdf').disabled = false;
        statoModuloDaRapportino(trova(stato.rapportini, id) || stato.rapportino.r);
      }
      if (cambiato) { rilancia = true; setTimeout(inviaRapportiniInAttesa, 1000); }
      return ok;
    });
  }

  // I rapportini in attesa partono uno alla volta (all'apertura, tornando sull'app, quando torna la rete).
  // Un errore su un rapportino non blocca gli altri; chi nel frattempo è già partito o è tornato bozza si salta.
  var invioInCorso = false;
  var rilancia = false; // un rapportino è tornato in attesa durante la fila: si rifà un giro alla fine
  function inviaRapportiniInAttesa() {
    if (invioInCorso || !copia.indirizzo || navigator.onLine === false) return;
    var attesa = stato.rapportini.filter(function (r) { return r.stato === 'in-attesa' && !inInvio[r.id]; });
    if (!attesa.length) return;
    invioInCorso = true;
    rilancia = false;
    attesa.reduce(function (catena, r) {
      return catena.then(function () {
        var ora = trova(stato.rapportini, r.id);
        if (!ora || ora.stato !== 'in-attesa' || inInvio[r.id]) return;
        return inviaRapportino(r.id);
      }).catch(function (e) { console.error(e); });
    }, Promise.resolve()).then(function () {
      invioInCorso = false;
      if (rilancia) { rilancia = false; setTimeout(inviaRapportiniInAttesa, 1000); }
    });
  }
  window.addEventListener('online', function () { setTimeout(inviaRapportiniInAttesa, 2000); });

  // -- firma col dito

  var telaFirma = $('firma-tela');
  var firma = null; // { chi, tratti, corrente, l, h }

  function apriFirma(chi) {
    if (!stato.rapportino) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    firma = { chi: chi, tratti: [], corrente: null, cancellata: false };
    $('firma-titolo').textContent = chi === 'compilatore' ? 'Firma del compilatore' : 'Firma del cliente';
    $('firma-foglio').hidden = false;
    apriLivello(function () { $('firma-foglio').hidden = true; firma = null; });
    preparaTelaFirma();
  }

  function preparaTelaFirma() {
    if (!firma) return;
    var area = $('firma-area'), w = area.clientWidth, h = area.clientHeight, dpr = window.devicePixelRatio || 1;
    if (!w || !h) return;
    telaFirma.width = Math.round(w * dpr);
    telaFirma.height = Math.round(h * dpr);
    telaFirma.style.width = w + 'px';
    telaFirma.style.height = h + 'px';
    firma.l = w;
    firma.h = h;
    disegnaFirma();
  }

  function disegnaFirma() {
    var ctx = telaFirma.getContext('2d'), dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, telaFirma.width, telaFirma.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!firma) return;
    Tela.disegnaTratti(ctx, firma.tratti, 0);
    if (firma.corrente) Tela.disegnaTratto(ctx, firma.corrente, 0);
  }

  function puntoFirma(e) {
    var q = telaFirma.getBoundingClientRect();
    return [Math.round((e.clientX - q.left) * 10) / 10, Math.round((e.clientY - q.top) * 10) / 10];
  }
  telaFirma.addEventListener('pointerdown', function (e) {
    if (!firma || firma.corrente) return;
    e.preventDefault();
    try { telaFirma.setPointerCapture(e.pointerId); } catch (err) { /* dito già alzato */ }
    firma.corrente = { colore: '#1A1A1A', spessore: 3, gomma: false, punti: [puntoFirma(e)], dito: e.pointerId };
    disegnaFirma();
  });
  telaFirma.addEventListener('pointermove', function (e) {
    if (!firma || !firma.corrente || e.pointerId !== firma.corrente.dito) return;
    (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).forEach(function (ev) { firma.corrente.punti.push(puntoFirma(ev)); });
    disegnaFirma();
  });
  function fineFirma(e) {
    if (!firma || !firma.corrente || e.pointerId !== firma.corrente.dito) return;
    firma.tratti.push(firma.corrente);
    firma.corrente = null;
    disegnaFirma();
  }
  telaFirma.addEventListener('pointerup', fineFirma);
  telaFirma.addEventListener('pointercancel', fineFirma);
  if (window.ResizeObserver) new ResizeObserver(function () { if (firma) preparaTelaFirma(); }).observe($('firma-area'));

  // La firma ritagliata attorno al tratto (con un po' di margine), nera su trasparente.
  function immagineFirma(tratti) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    tratti.forEach(function (t) { t.punti.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); });
    if (x0 === Infinity) return '';
    var m = 8, scala = 2;
    x0 -= m; y0 -= m; x1 += m; y1 += m;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((x1 - x0) * scala));
    c.height = Math.max(1, Math.round((y1 - y0) * scala));
    var ctx = c.getContext('2d');
    ctx.scale(scala, scala);
    ctx.translate(-x0, 0);
    Tela.disegnaTratti(ctx, tratti, y0);
    return c.toDataURL('image/png');
  }

  // ---- 8. Ricerca ------------------------------------------------------------

  function apriRicerca() {
    $('ricerca-testo').value = '';
    $('ricerca-risultati').replaceChildren();
    $('ricerca').hidden = false;
    apriLivello(function () { $('ricerca').hidden = true; $('ricerca-testo').blur(); });
    $('ricerca-testo').focus();
  }

  function disegnaRisultati() {
    var domanda = $('ricerca-testo').value;
    var ris = Logica.cerca(domanda, stato.lunghe, stato.rapide).slice(0, 50);
    var ul = $('ricerca-risultati');
    if (domanda.trim() && !ris.length) {
      ul.replaceChildren(el('li', 'vuoto', 'Nessun risultato.'));
      return;
    }
    ul.replaceChildren.apply(ul, ris.map(function (r) {
      var li = el('li');
      var b = el('button', 'risultato' + (r.fatta ? ' fatta' : ''));
      b.type = 'button';
      b.dataset.azione = 'apri-risultato';
      b.dataset.tipo = r.tipo;
      b.dataset.id = r.id;
      b.innerHTML = icona(r.tipo === 'lunga' ? 'nota' : 'casella');
      var d = el('div');
      d.appendChild(el('b', null, r.titolo));
      if (r.estratto) d.appendChild(el('small', null, r.estratto));
      b.appendChild(d);
      li.appendChild(b);
      return li;
    }));
  }

  // ---- 9. Menu e domande -----------------------------------------------------

  // voci: { testo, icona, fai, pericolo, scelta }
  function apriMenu(titolo, voci) {
    stato.menu = voci;
    var ul = $('menu-voci');
    var righe = [];
    if (titolo) righe.push(el('li', 'menu-titolo', titolo));
    voci.forEach(function (v, i) {
      var li = el('li');
      var b = el('button', 'menu-voce' + (v.pericolo ? ' pericolo' : '') + (v.scelta ? ' scelta' : ''));
      b.type = 'button';
      b.dataset.azione = 'menu-voce';
      b.dataset.i = String(i);
      b.innerHTML = v.icona ? icona(v.icona) : '';
      b.appendChild(el('span', null, v.testo));
      li.appendChild(b);
      righe.push(li);
    });
    ul.replaceChildren.apply(ul, righe);
    $('menu').hidden = false;
    apriLivello(function () { $('menu').hidden = true; stato.menu = null; });
  }

  // opz: { testo, si, no, campo } — "campo" (anche vuoto) mostra una riga da scrivere.
  // fai(valore) può rispondere false (resta aperta) o il numero di livelli da chiudere (di solito 1).
  function chiedi(opz, fai) {
    var conCampo = opz.campo !== undefined;
    stato.dialogo = { fai: fai, campo: conCampo };
    $('dialogo-testo').textContent = opz.testo;
    $('dialogo-si').textContent = opz.si || 'Elimina';
    $('dialogo-no').textContent = opz.no || 'Annulla';
    $('dialogo-campo').hidden = !conCampo;
    $('dialogo-campo').value = conCampo ? opz.campo : '';
    $('dialogo').hidden = false;
    apriLivello(function () { $('dialogo').hidden = true; stato.dialogo = null; $('dialogo-campo').blur(); });
    if (conCampo) { $('dialogo-campo').focus(); $('dialogo-campo').select(); }
  }

  function rispondiSi() {
    var d = stato.dialogo;
    if (!d) return;
    var esito = d.fai($('dialogo-campo').value);
    if (esito === false) return;
    chiudiLivelli(typeof esito === 'number' ? esito : 1);
  }

  // Nome della cartella: nuova (c assente) o da rinominare. "poi" riceve la cartella salvata.
  function chiediNomeCartella(c, poi) {
    chiedi({ testo: c ? 'Rinomina la cartella' : 'Nuova cartella', si: c ? 'Salva' : 'Crea', campo: c ? c.nome : '' }, function (nome) {
      if (!Logica.nomeCartellaValido(nome, stato.cartelle, c && c.id)) {
        $('dialogo-testo').textContent = nome.trim() ? 'C\'è già una cartella con questo nome.' : 'Scrivi il nome della cartella.';
        $('dialogo-campo').focus();
        return false;
      }
      var salvata = c ? Object.assign({}, c, { nome: nome.trim() }) : Logica.nuovaCartella(nome);
      salvaCartella(salvata);
      if (poi) dopoChiusura.push(function () { poi(salvata); });
      return 1;
    });
  }

  function vociCartelle(attuale, scegli) {
    return [{ testo: 'Senza categoria', icona: 'cartella', scelta: !attuale, fai: function () { scegli(null); } }]
      .concat(Logica.ordinaCartelle(stato.cartelle).map(function (c) {
        return { testo: c.nome, icona: 'cartella', scelta: c.id === attuale, fai: function () { scegli(c.id); } };
      }))
      .concat([{ testo: 'Nuova cartella', icona: 'piu', fai: function () { chiediNomeCartella(null, function (c) { scegli(c.id); }); } }]);
  }

  function menuNota(nota) {
    apriMenu(Logica.titoloBox(nota), [
      { testo: nota.fissata ? 'Togli da in alto' : 'Fissa in alto', icona: 'puntina', fai: function () {
        salvaLunga(Object.assign({}, nota, { fissata: !nota.fissata }));
      } },
      { testo: 'Sposta in…', icona: 'cartella', fai: function () {
        apriMenu('Sposta in', vociCartelle(trova(stato.cartelle, nota.cartella) ? nota.cartella : null, function (id) {
          var attuale = trova(stato.lunghe, nota.id) || nota;
          if ((attuale.cartella || null) !== id) salvaLunga(Object.assign({}, attuale, { cartella: id }));
        }));
      } },
      { testo: 'Elimina', icona: 'cestino', pericolo: true, fai: function () {
        chiedi({ testo: 'Eliminare questa nota?' }, function () { eliminaLunga(nota.id); return 1; });
      } }
    ]);
  }

  function menuCartella(c) {
    apriMenu(c.nome, [
      { testo: 'Rinomina', icona: 'matita', fai: function () { chiediNomeCartella(c); } },
      { testo: 'Elimina la cartella', icona: 'cestino', pericolo: true, fai: function () {
        chiedi({ testo: 'Eliminare la cartella «' + c.nome + '»? Le note restano, senza cartella.' }, function () {
          eliminaCartella(c.id);
          return 1;
        });
      } }
    ]);
  }

  // ---- 9b. Schede e swipe ----------------------------------------------------

  var SCHEDE = ['lunghe', 'rapide', 'economie']; // nell'ordine della barra in alto

  // verso: da dove entra la scheda nuova (per il piccolo scorrimento), o niente.
  function vaiAllaScheda(tab, verso) {
    if (tab === stato.tab) return;
    stato.tab = tab;
    localStorage.setItem(CHIAVE_TAB, tab);
    disegnaTab();
    window.scrollTo(0, 0);
    var v = $('vista-' + tab);
    v.classList.remove('entra-destra', 'entra-sinistra');
    if (verso) { void v.offsetWidth; v.classList.add(verso === 'destra' ? 'entra-destra' : 'entra-sinistra'); }
  }

  // Swipe: il dito che scorre di lato (più in orizzontale che in verticale) cambia scheda.
  // Non vale con una scheda o un menu aperti, né partendo da un campo dove si scrive.
  var tocco = null;
  document.addEventListener('touchstart', function (e) {
    tocco = null;
    if (livelli.length || e.touches.length !== 1) return;
    if (e.target.closest('input, textarea, [contenteditable="true"], canvas')) return;
    var t = e.touches[0];
    tocco = { x: t.clientX, y: t.clientY, quando: Date.now() };
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!tocco || livelli.length) { tocco = null; return; }
    var t = e.changedTouches[0];
    var dx = t.clientX - tocco.x, dy = t.clientY - tocco.y, durata = Date.now() - tocco.quando;
    tocco = null;
    if (durata > 700 || Math.abs(dx) < 70 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    var i = SCHEDE.indexOf(stato.tab) + (dx < 0 ? 1 : -1);
    if (i < 0 || i >= SCHEDE.length) return;
    vaiAllaScheda(SCHEDE[i], dx < 0 ? 'destra' : 'sinistra');
  }, { passive: true });

  // ---- 10. Azioni ------------------------------------------------------------

  var azioni = {
    tab: function (b) { vaiAllaScheda(b.dataset.tab); },

    nuova: function () {
      if (stato.tab === 'economie') apriRapportino(null);
      else if (stato.tab === 'lunghe') apriEditor(null);
      else apriScheda(null);
    },

    'chiudi-livello': function () { chiudiLivelli(1); },

    // -- note rapide
    'apri-rapida': function (b) {
      var nota = trova(stato.rapide, b.closest('.nota').dataset.id);
      if (nota) apriScheda(nota);
    },

    spunta: function (b) {
      var li = b.closest('.nota');
      var nota = trova(stato.rapide, li.dataset.id);
      if (!nota) return;
      var fatta = !nota.fatta;
      // Un attimo di spunta visibile, poi la nota scende (o risale).
      b.classList.toggle('piena', fatta);
      li.classList.add('in-uscita');
      setTimeout(function () { salvaRapida(Logica.spuntaRapida(nota, fatta)); }, 260);
    },

    'spunta-sotto': function (b) {
      var nota = trova(stato.rapide, b.closest('.nota').dataset.id);
      if (!nota) return;
      var idSotto = b.closest('li[data-sotto]').dataset.sotto;
      var s = trova(nota.sotto, idSotto);
      if (s) salvaRapida(Logica.spuntaSotto(nota, idSotto, !s.fatta));
    },

    espandi: function (b) {
      var nota = trova(stato.rapide, b.closest('.nota').dataset.id);
      if (nota) salvaRapida(Object.assign({}, nota, { aperta: !nota.aperta }));
    },

    completate: function () {
      stato.completateChiuse = !stato.completateChiuse;
      localStorage.setItem(CHIAVE_COMPLETATE, stato.completateChiuse ? '1' : '0');
      disegnaRapide();
    },

    salva: function () { chiudiLivelli(1); },

    'aggiungi-sotto': function () { aggiungiSotto(null); },

    'togli-sotto': function (b) {
      var li = b.closest('li');
      var prima = li.previousElementSibling;
      li.remove();
      (prima ? prima.querySelector('input') : $('scheda-testo')).focus();
    },

    'scheda-spunta-sotto': function (b) {
      var li = b.closest('li');
      var fatta = li.dataset.fatta !== '1';
      li.dataset.fatta = fatta ? '1' : '';
      li.classList.toggle('fatta-sotto', fatta);
      b.classList.toggle('piena', fatta);
      b.setAttribute('aria-pressed', fatta ? 'true' : 'false');
    },

    'elimina-rapida': function () {
      var originale = stato.scheda && stato.scheda.originale;
      if (!originale) return;
      chiedi({ testo: 'Eliminare questa nota?' }, function () {
        stato.scarta = true;
        eliminaRapida(originale.id);
        return 2; // la domanda e la scheda
      });
    },

    // -- note lunghe
    'apri-lunga': function (b) {
      if (Date.now() - stato.ultimoMenuTenuto < 700) return; // il dito si è appena alzato da un tocco lungo
      var nota = trova(stato.lunghe, b.dataset.id);
      if (nota) apriEditor(nota);
    },

    'elimina-lunga': function () {
      var originale = stato.editor && stato.editor.originale;
      if (!originale) return;
      chiedi({ testo: 'Eliminare questa nota?' }, function () {
        stato.scarta = true;
        eliminaLunga(originale.id);
        return 2; // la domanda e la nota
      });
    },

    'editor-cartella': function () {
      if (!stato.editor) return;
      apriMenu('Cartella', vociCartelle(stato.editor.cartella, impostaCartellaEditor));
    },

    // -- rapportini in economia
    'apri-rapportino': function (b) {
      if (Date.now() - stato.ultimoMenuTenuto < 700) return;
      var r = trova(stato.rapportini, b.dataset.id);
      if (r) apriRapportino(r);
    },

    'crea-pdf': function () {
      var s = stato.rapportino;
      if (!s) return;
      var problemi = Logica.problemiRapportino(s.r);
      if (problemi.length) { statoModulo(problemi.join(' '), 'ambra'); return; }
      if (!copia.indirizzo) { statoModulo('Prima serve l\'indirizzo dello script: ingranaggio → Copia su Google Drive.', 'ambra'); return; }
      salvaModuloOra();
      aggiornaRapportino(s.r.id, { stato: 'in-attesa', errore: '' });
      $('btn-pdf').disabled = true;
      statoModulo('Creazione del PDF su Drive…');
      inviaRapportino(s.r.id);
    },

    'elimina-rapportino': function () {
      var s = stato.rapportino;
      if (!s) return;
      chiedi({ testo: 'Eliminare il rapportino dal telefono? Il PDF su Drive resta.' }, function () {
        s.scarta = true;
        clearTimeout(s.timer);
        eliminaRapportino(s.r.id);
        return 2; // la domanda e il modulo
      });
    },

    firma: function (b) { apriFirma(b.dataset.chi); },

    'firma-cancella': function () {
      if (!firma) return;
      firma.tratti = [];
      firma.cancellata = true;
      disegnaFirma();
    },

    'firma-salva': function () {
      var s = stato.rapportino;
      if (!firma || !s) return;
      // La tela si apre sempre vuota: Salva senza aver disegnato né cancellato lascia la firma che c'era.
      if (!firma.tratti.length && !firma.cancellata) { chiudiLivelli(1); return; }
      s.r.firme[firma.chi] = immagineFirma(firma.tratti); // vuota (dopo Cancella) = firma tolta
      mostraFirme();
      salvaModuloOra();
      chiudiLivelli(1);
    },

    // -- impostazioni e copia
    'apri-impostazioni': function () { apriImpostazioni(); },

    'copia-adesso': function () {
      var v = leggiIndirizzo();
      if (v === null) return;
      if (!v) { disegnaImpostazioni(); return; }
      if (v !== copia.indirizzo) { copia.indirizzo = v; salvaImpCopia(); }
      $('imp-indirizzo').blur();
      inviaCopia();
    },

    ripristina: function () {
      $('input-copia').value = '';
      $('input-copia').click();
    },

    // -- foto
    foto: function () {
      rangeFoto = rangeNelTesto();
      $('input-foto').value = '';
      $('input-foto').click();
    },

    'elimina-foto': function () {
      var img = fotoAperta;
      if (!img) return;
      chiedi({ testo: 'Eliminare la foto?' }, function () {
        togliBlocco(img);
        return 2; // la domanda e la foto a schermo intero
      });
    },

    // -- disegno
    disegna: function () { apriDisegno(null); },

    colore: function (b) {
      stato.strumento.colore = b.dataset.colore;
      stato.strumento.gomma = false;
      salvaStrumento();
    },

    spessore: function (b) {
      stato.strumento.spessore = Number(b.dataset.spessore);
      stato.strumento.gomma = false;
      salvaStrumento();
    },

    gomma: function () {
      stato.strumento.gomma = !stato.strumento.gomma;
      disegnaStrumenti();
    },

    'annulla-tratto': function () {
      if (!stato.disegno || !stato.disegno.tratti.length) return;
      stato.disegno.tratti.pop();
      ricostruisciFissi();
    },

    'elimina-disegno': function () {
      var d = stato.disegno;
      if (!d || !d.img) return;
      chiedi({ testo: 'Eliminare il disegno?' }, function () {
        d.scarta = true;
        togliBlocco(d.img);
        delete stato.editor.disegni[d.id];
        return 2; // la domanda e il foglio
      });
    },

    grassetto: function () {
      var t = $('editor-testo');
      if (document.activeElement !== t) t.focus();
      document.execCommand('bold');
      aggiornaGrassetto();
    },

    // -- cartelle
    'apri-cassetto': function () {
      disegnaCassetto();
      $('cassetto').hidden = false;
      apriLivello(function () { $('cassetto').hidden = true; });
    },

    'scegli-cartella': function (b) {
      if (Date.now() - stato.ultimoMenuTenuto < 700) return;
      var filtro = b.dataset.filtro;
      chiudiLivelli(1, function () {
        scegliFiltro(filtro);
        disegnaLunghe();
        window.scrollTo(0, 0);
      });
    },

    'nuova-cartella': function () { chiediNomeCartella(null); },

    // -- ricerca
    'apri-ricerca': function () { apriRicerca(); },

    'apri-risultato': function (b) {
      var tipo = b.dataset.tipo, id = b.dataset.id;
      chiudiLivelli(1, function () {
        if (tipo === 'lunga') {
          var n = trova(stato.lunghe, id);
          if (n) apriEditor(n);
        } else {
          var r = trova(stato.rapide, id);
          if (!r) return;
          vaiAllaScheda('rapide');
          apriScheda(r);
        }
      });
    },

    // -- menu e domande
    'menu-voce': function (b) {
      var v = stato.menu && stato.menu[Number(b.dataset.i)];
      if (v) chiudiLivelli(1, v.fai);
    },

    'dialogo-si': function () { rispondiSi(); },
    'dialogo-no': function () { chiudiLivelli(1); }
  };

  // ---- 11. Eventi e avvio ----------------------------------------------------

  // Un solo punto riceve tutti i tocchi: cerca l'elemento con data-azione più vicino.
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-azione]');
    if (!b) return;
    var fai = azioni[b.dataset.azione];
    if (fai) fai(b, e);
  });

  // Tocco lungo (su Android arriva come "menu contestuale"): menu della nota o della cartella.
  document.addEventListener('contextmenu', function (e) {
    var box = e.target.closest('.box');
    var voce = e.target.closest('.cassetto-voce[data-cartella]');
    var rap = e.target.closest('.rap');
    if (!box && !voce && !rap) return;
    e.preventDefault();
    stato.ultimoMenuTenuto = Date.now();
    if (rap) {
      var rr = trova(stato.rapportini, rap.dataset.id);
      if (rr) menuRapportino(rr);
    } else if (box) {
      var n = trova(stato.lunghe, box.dataset.id);
      if (n) menuNota(n);
    } else {
      var c = trova(stato.cartelle, voce.dataset.cartella);
      if (c) menuCartella(c);
    }
  });

  // Il tocco fuori dal menu (sul velo scuro) lo chiude; dentro no.
  $('menu').addEventListener('click', function (e) { if (e.target === $('menu')) chiudiLivelli(1); });

  // I pulsanti della scheda e il grassetto non devono togliere la tastiera mentre si scrive.
  ['scheda', 'editor'].forEach(function (id) {
    $(id).addEventListener('mousedown', function (e) {
      if (e.target.closest('.casella, .togli, [data-azione="aggiungi-sotto"], [data-azione="grassetto"], [data-azione="disegna"], [data-azione="foto"]')) e.preventDefault();
    });
  });

  // Toccando un disegno nella nota lo si riapre per correggerlo; toccando una foto la si vede grande.
  $('editor-testo').addEventListener('click', function (e) {
    var dis = e.target.closest('img[data-disegno]');
    if (dis) { e.preventDefault(); apriDisegno(dis); return; }
    var foto = e.target.closest('img[data-foto]');
    if (foto && foto.src) { e.preventDefault(); apriVisore(foto); }
  });

  $('input-foto').addEventListener('change', function () {
    aggiungiFoto(Array.prototype.slice.call(this.files || []));
  });

  $('input-copia').addEventListener('change', function () {
    if (this.files && this.files[0]) ripristinaDa(this.files[0]);
  });
  $('imp-indirizzo').addEventListener('input', function () { if (!$('imp-avviso').hidden) leggiIndirizzo(); });
  $('imp-indirizzo').addEventListener('change', leggiIndirizzo);

  // Uscendo dall'app (Home, un'altra app, la fotocamera) si salva quello che è aperto, senza chiuderlo:
  // se Android chiude Chrome in sottofondo, al ritorno non manca niente.
  function salvaAperte() {
    try {
      var d = stato.disegno;
      if (d && stato.editor && !d.scarta && !stato.scarta) {
        applicaDisegno(d, d.l || tela.clientWidth, $('foglio-area').clientHeight || tela.clientHeight, true);
      }
      if (stato.editor && !stato.scarta) salvaEditor(stato.editor, $('editor-titolo').value, pulisciHtml($('editor-testo').innerHTML));
      if (stato.scheda && !stato.scarta) salvaScheda(stato.scheda, $('scheda-testo').value, leggiSchedaSotto());
      if (stato.rapportino && stato.rapportino.timer) salvaModuloOra();
    } catch (e) { console.error(e); }
  }

  // Tornando all'app (dopo ore o giorni in sottofondo): salvataggi rimasti indietro, copia, rapportini, versione nuova.
  var ultimoControlloVersione = Date.now();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { salvaAperte(); return; }
    riprovaSalvataggi();
    copiaQuandoLibero(8000);
    setTimeout(inviaRapportiniInAttesa, 3000);
    if (navigator.serviceWorker && Date.now() - ultimoControlloVersione > 60 * 60 * 1000) {
      ultimoControlloVersione = Date.now();
      navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).catch(function () {});
    }
  });
  window.addEventListener('pagehide', salvaAperte);

  $('scheda-testo').addEventListener('input', function () {
    // Alcune tastiere Android non mandano il tasto Invio come evento: arriva come "a capo" nel testo.
    if (this.value.indexOf('\n') >= 0) {
      this.value = this.value.replace(/\n/g, '');
      chiudiLivelli(1);
      return;
    }
    adattaAltezza(this);
  });

  // Invio nel testo = salva. Invio in una sottoattività = nuova sottoattività sotto.
  // Cancella in una sottoattività vuota = la toglie.
  $('scheda').addEventListener('keydown', function (e) {
    if (e.isComposing) return;
    if (e.target.id === 'scheda-testo' && e.key === 'Enter') {
      e.preventDefault();
      chiudiLivelli(1);
    } else if (e.target.tagName === 'INPUT' && e.key === 'Enter') {
      e.preventDefault();
      aggiungiSotto(e.target.closest('li'));
    } else if (e.target.tagName === 'INPUT' && e.key === 'Backspace' && e.target.value === '') {
      e.preventDefault();
      azioni['togli-sotto'](e.target);
    }
  });

  // Nota lunga: Invio nel titolo porta al testo; incollando entra solo il testo, senza formattazione.
  $('editor-titolo').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      var t = $('editor-testo');
      t.focus();
      var r = document.createRange();
      r.selectNodeContents(t);
      r.collapse(true);
      var s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
  });
  $('editor-testo').addEventListener('paste', function (e) {
    e.preventDefault();
    var testo = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, testo);
  });
  document.addEventListener('selectionchange', function () { if (stato.editor) aggiornaGrassetto(); });

  $('ricerca-testo').addEventListener('input', disegnaRisultati);

  $('dialogo-campo').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); rispondiSi(); }
  });

  function avvia() {
    // Una pagina ricaricata con dei livelli aperti riparte pulita: si torna alla voce base della cronologia
    // (le voci dei livelli vecchi restano avanti e il primo livello aperto le cancella).
    var vecchi = history.state && history.state.livello;
    if (vecchi) history.go(-vecchi);
    disegnaTab();
    var archivioLento = setTimeout(function () {
      if (self.mostraGuasto) self.mostraGuasto('L\'archivio delle note non risponde (forse un\'altra finestra dell\'app è aperta).');
    }, 10000);
    Promise.all([Archivio.tutte('rapide'), Archivio.tutte('lunghe'), Archivio.tutte('cartelle'), Archivio.tutte('rapportini')]).then(function (r) {
      clearTimeout(archivioLento);
      var g = document.getElementById('guasto');
      if (g && self.NOTE_AVVIATA) g.remove(); // l'archivio ha risposto in ritardo: l'avviso non serve più
      stato.rapide = r[0] || [];
      stato.lunghe = r[1] || [];
      stato.cartelle = r[2] || [];
      stato.rapportini = r[3] || [];
      setTimeout(inviaRapportiniInAttesa, 6000); // PDF rimasti indietro senza rete
      disegna();
    }).catch(function (e) {
      clearTimeout(archivioLento);
      console.error(e);
      // Avviso a tutto schermo (si vede in qualunque scheda), con il motivo e Riprova.
      if (self.mostraGuasto) self.mostraGuasto('Archivio delle note non aperto: ' + ((e && (e.name + ' ' + e.message)) || e));
    });

    // Impostazioni della copia; poco dopo l'apertura, se è ora, la copia parte da sola.
    Archivio.uno('impostazioni', 'copia').then(function (c) {
      if (c) { copia.indirizzo = c.indirizzo || ''; copia.ultima = c.ultima || 0; copia.errore = c.errore || ''; copia.erroreQuando = c.erroreQuando || 0; copia.avviso = c.avviso || ''; }
      aggiornaIngranaggio();
      copiaQuandoLibero(12000);
    }).catch(function (e) { console.error(e); aggiornaIngranaggio(); });

    // Chiede al telefono di non cancellare mai i dati dell'app per fare spazio.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      // updateViaCache none: il controllo degli aggiornamenti non usa la copia che GitHub tiene per 10 minuti,
      // così una versione nuova arriva alla prima apertura dell'app.
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function (e) { console.warn('Service worker non registrato', e); });
    }
    self.NOTE_AVVIATA = true; // per il controllo d'avvio in index.html
  }

  avvia();
})();
