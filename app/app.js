// Note — schermo e azioni.
// Sezioni: 1 stato · 2 servizio · 3 disegno a schermo · 4 scheda di scrittura · 5 azioni · 6 eventi e avvio
(function () {
  'use strict';

  // ---- 1. Stato --------------------------------------------------------------

  var CHIAVE_TAB = 'note.tab';
  var CHIAVE_COMPLETATE = 'note.completateChiuse';

  var stato = {
    tab: localStorage.getItem(CHIAVE_TAB) === 'lunghe' ? 'lunghe' : 'rapide',
    rapide: [],
    completateChiuse: localStorage.getItem(CHIAVE_COMPLETATE) === '1',
    scheda: null,        // { originale: nota rapida o null se nuova }
    scartaAllaChiusura: false,
    dialogo: null        // funzione da chiamare se si risponde sì
  };

  var $ = function (id) { return document.getElementById(id); };

  // ---- 2. Servizio -----------------------------------------------------------

  var SVG_SPUNTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var SVG_GIU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var SVG_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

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
    b.innerHTML = '<span>' + SVG_SPUNTA + '</span>';
    return b;
  }

  function trovaRapida(id) {
    for (var i = 0; i < stato.rapide.length; i++) if (stato.rapide[i].id === id) return stato.rapide[i];
    return null;
  }

  // Unica porta per cambiare una nota rapida: aggiorna la memoria, salva nell'archivio, ridisegna.
  function salvaRapida(nota) {
    var i = stato.rapide.findIndex(function (r) { return r.id === nota.id; });
    if (i >= 0) stato.rapide[i] = nota; else stato.rapide.push(nota);
    disegnaRapide();
    return Archivio.salva('rapide', nota).catch(erroreArchivio);
  }

  function eliminaRapida(id) {
    stato.rapide = stato.rapide.filter(function (r) { return r.id !== id; });
    disegnaRapide();
    return Archivio.elimina('rapide', id).catch(erroreArchivio);
  }

  function erroreArchivio(e) {
    console.error(e);
    alert('Non sono riuscito a salvare sul telefono. Chiudi e riapri l\'app.');
  }

  // ---- 3. Disegno a schermo --------------------------------------------------

  function disegnaTab() {
    ['lunghe', 'rapide'].forEach(function (t) {
      var attiva = stato.tab === t;
      $('tab-' + t).classList.toggle('attiva', attiva);
      $('tab-' + t).setAttribute('aria-pressed', attiva ? 'true' : 'false');
      $('vista-' + t).hidden = !attiva;
    });
    // Il + per le note lunghe arriva con la tappa 2.
    $('fab').hidden = stato.tab !== 'rapide';
  }

  function voceRapida(r) {
    var li = el('li', 'nota' + (r.fatta ? ' fatta' : '') + (r.aperta ? ' aperta' : ''));
    li.dataset.id = r.id;

    var riga = el('div', 'riga');
    riga.appendChild(casella(r.fatta, 'spunta', r.fatta ? 'Togli la spunta' : 'Completa'));
    var testo = el('div', 'testo', r.testo);
    testo.dataset.azione = 'apri';
    riga.appendChild(testo);

    var conto = Logica.conteggio(r);
    if (conto) {
      riga.appendChild(el('span', 'conteggio', conto));
      var esp = el('button', 'espandi');
      esp.type = 'button';
      esp.dataset.azione = 'espandi';
      esp.setAttribute('aria-label', r.aperta ? 'Chiudi le sottoattività' : 'Mostra le sottoattività');
      esp.innerHTML = SVG_GIU;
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
        t.dataset.azione = 'apri';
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

  // ---- 4. Scheda di scrittura ------------------------------------------------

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
    x.innerHTML = SVG_X;
    li.appendChild(x);
    return li;
  }

  function adattaAltezza(t) {
    t.style.height = 'auto';
    t.style.height = t.scrollHeight + 'px';
  }

  function apriScheda(nota) {
    stato.scheda = { originale: nota || null };
    stato.scartaAllaChiusura = false;
    var t = $('scheda-testo');
    t.value = nota ? nota.testo : '';
    $('scheda-sotto').replaceChildren.apply($('scheda-sotto'), nota ? nota.sotto.map(rigaSotto) : []);
    $('scheda-elimina').hidden = !nota;
    $('velo').hidden = false;
    $('scheda').hidden = false;
    adattaAltezza(t);
    // Il tasto Indietro di Android chiude la scheda invece di uscire dall'app.
    history.pushState({ scheda: true }, '');
    t.focus();
    // il cursore in fondo al testo
    t.setSelectionRange(t.value.length, t.value.length);
  }

  // Si chiude sempre passando dalla cronologia: così Indietro, il velo e Salva fanno la stessa cosa.
  function chiudiScheda(scarta) {
    if (!stato.scheda) return;
    stato.scartaAllaChiusura = !!scarta;
    if (history.state && history.state.scheda) history.back();
    else finisciScheda();
  }

  function leggiSchedaSotto() {
    return Array.prototype.map.call($('scheda-sotto').children, function (li) {
      return { id: li.dataset.sotto, testo: li.querySelector('input').value, fatta: li.dataset.fatta === '1' };
    });
  }

  function finisciScheda() {
    if (!stato.scheda) return;
    var originale = stato.scheda.originale;
    var testo = $('scheda-testo').value;
    var sotto = leggiSchedaSotto();
    var scarta = stato.scartaAllaChiusura;
    stato.scheda = null;
    stato.scartaAllaChiusura = false;
    $('scheda').hidden = true;
    $('velo').hidden = true;
    $('dialogo').hidden = true;
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    if (scarta) return;

    var base = originale || Logica.nuovaRapida('', []);
    var nuova = Logica.aggiornaRapida(base, testo, sotto);
    // Tutto cancellato: una nota nuova non si crea, una vecchia resta com'era (per eliminarla c'è il cestino).
    if (!nuova) return;
    if (originale && Logica.ugualiRapide(originale, nuova)) return;
    if (!originale) nuova.creata = Date.now();
    salvaRapida(nuova);
  }

  function aggiungiSotto(dopo) {
    var li = rigaSotto(Logica.nuovaSotto(''));
    var lista = $('scheda-sotto');
    if (dopo && dopo.nextSibling) lista.insertBefore(li, dopo.nextSibling);
    else if (dopo) lista.appendChild(li);
    else lista.appendChild(li);
    li.querySelector('input').focus();
  }

  // ---- 5. Azioni -------------------------------------------------------------

  function chiedi(testo, siFai) {
    stato.dialogo = siFai;
    $('dialogo-testo').textContent = testo;
    $('dialogo').hidden = false;
  }

  var azioni = {
    tab: function (b) {
      stato.tab = b.dataset.tab;
      localStorage.setItem(CHIAVE_TAB, stato.tab);
      disegnaTab();
      window.scrollTo(0, 0);
    },

    nuova: function () { apriScheda(null); },

    apri: function (b) {
      var nota = trovaRapida(b.closest('.nota').dataset.id);
      if (nota) apriScheda(nota);
    },

    spunta: function (b) {
      var li = b.closest('.nota');
      var nota = trovaRapida(li.dataset.id);
      if (!nota) return;
      var fatta = !nota.fatta;
      // Un attimo di spunta visibile, poi la nota scende (o risale).
      b.classList.toggle('piena', fatta);
      li.classList.add('in-uscita');
      setTimeout(function () { salvaRapida(Logica.spuntaRapida(nota, fatta)); }, 260);
    },

    'spunta-sotto': function (b) {
      var li = b.closest('.nota');
      var nota = trovaRapida(li.dataset.id);
      if (!nota) return;
      var idSotto = b.closest('li[data-sotto]').dataset.sotto;
      var s = nota.sotto.find(function (x) { return x.id === idSotto; });
      var nuova = Logica.spuntaSotto(nota, idSotto, !s.fatta);
      if (nuova.fatta !== nota.fatta) {
        b.classList.toggle('piena', !s.fatta);
        li.classList.add('in-uscita');
        setTimeout(function () { salvaRapida(nuova); }, 260);
      } else {
        salvaRapida(nuova);
      }
    },

    espandi: function (b) {
      var nota = trovaRapida(b.closest('.nota').dataset.id);
      if (!nota) return;
      var c = Object.assign({}, nota, { aperta: !nota.aperta });
      salvaRapida(c);
    },

    completate: function () {
      stato.completateChiuse = !stato.completateChiuse;
      localStorage.setItem(CHIAVE_COMPLETATE, stato.completateChiuse ? '1' : '0');
      disegnaRapide();
    },

    'chiudi-scheda': function () { chiudiScheda(false); },
    salva: function () { chiudiScheda(false); },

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

    elimina: function () {
      var originale = stato.scheda && stato.scheda.originale;
      if (!originale) return;
      chiedi('Eliminare questa nota?', function () {
        chiudiScheda(true);
        eliminaRapida(originale.id);
      });
    },

    'dialogo-si': function () {
      var fai = stato.dialogo;
      stato.dialogo = null;
      $('dialogo').hidden = true;
      if (fai) fai();
    },

    'dialogo-no': function () {
      stato.dialogo = null;
      $('dialogo').hidden = true;
    }
  };

  // ---- 6. Eventi e avvio -----------------------------------------------------

  // Un solo punto riceve tutti i tocchi: cerca l'elemento con data-azione più vicino.
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-azione]');
    if (!b) return;
    var fai = azioni[b.dataset.azione];
    if (fai) fai(b, e);
  });

  // Il tocco su una casella non deve togliere la tastiera mentre si scrive nella scheda.
  $('scheda').addEventListener('mousedown', function (e) {
    if (e.target.closest('.casella, .togli, [data-azione="aggiungi-sotto"]')) e.preventDefault();
  });

  $('scheda-testo').addEventListener('input', function () {
    // Alcune tastiere Android non mandano il tasto Invio come evento: arriva come "a capo" nel testo.
    if (this.value.indexOf('\n') >= 0) {
      this.value = this.value.replace(/\n/g, '');
      chiudiScheda(false);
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
      chiudiScheda(false);
    } else if (e.target.tagName === 'INPUT' && e.key === 'Enter') {
      e.preventDefault();
      aggiungiSotto(e.target.closest('li'));
    } else if (e.target.tagName === 'INPUT' && e.key === 'Backspace' && e.target.value === '') {
      e.preventDefault();
      azioni['togli-sotto'](e.target);
    }
  });

  // Indietro di Android (o chiusura via history.back): finisce la scheda.
  window.addEventListener('popstate', function () {
    if (stato.scheda) finisciScheda();
    else $('dialogo').hidden = true;
  });

  function avvia() {
    disegnaTab();
    Archivio.tutte('rapide').then(function (lista) {
      stato.rapide = lista || [];
      disegnaRapide();
    }).catch(function (e) {
      console.error(e);
      $('rapide-vuoto').textContent = 'Non riesco ad aprire l\'archivio delle note.';
      $('rapide-vuoto').hidden = false;
    });

    // Chiede al telefono di non cancellare mai i dati dell'app per fare spazio.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('Service worker non registrato', e); });
    }
  }

  avvia();
})();
