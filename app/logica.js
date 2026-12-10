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

  // Spunta (o toglie la spunta) a tutta la nota.
  // Spuntata: anche le sottoattività diventano fatte. Tolta la spunta: torna sopra, le sottoattività restano come sono.
  function spuntaRapida(r, fatta, ora) {
    var c = copia(r);
    c.fatta = !!fatta;
    c.completata = fatta ? (ora || Date.now()) : null;
    if (fatta) c.sotto.forEach(function (s) { s.fatta = true; });
    return c;
  }

  // Spunta una sottoattività. Se sono fatte tutte, la nota si completa da sola;
  // se se ne riapre una in una nota completata, la nota torna sopra.
  function spuntaSotto(r, idSotto, fatta, ora) {
    var c = copia(r);
    c.sotto.forEach(function (s) { if (s.id === idSotto) s.fatta = !!fatta; });
    var tutte = c.sotto.length > 0 && c.sotto.every(function (s) { return s.fatta; });
    if (tutte && !c.fatta) { c.fatta = true; c.completata = ora || Date.now(); }
    if (!tutte && c.fatta) { c.fatta = false; c.completata = null; }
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
    // Una sottoattività nuova (non fatta) in una nota completata la riporta sopra.
    if (c.fatta && c.sotto.some(function (s) { return !s.fatta; })) { c.fatta = false; c.completata = null; }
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

  var Logica = {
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
