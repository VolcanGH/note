// Prove della logica pura delle note (app/logica.js), senza browser.
// Avvio: node prove/prova-logica.js
const assert = require('assert');
const L = require('../app/logica.js');

let ok = 0;
function prova(nome, fn) {
  try { fn(); ok++; console.log('ok  ' + nome); }
  catch (e) { console.log('NO  ' + nome + '\n    ' + e.message); process.exitCode = 1; }
}

prova('nuova nota: testo pulito, non fatta, sottoattività vuote tolte', () => {
  const r = L.nuovaRapida('  Comprare viti  ', [{ testo: 'a' }, { testo: '   ' }], 1000);
  assert.strictEqual(r.testo, 'Comprare viti');
  assert.strictEqual(r.fatta, false);
  assert.strictEqual(r.creata, 1000);
  assert.strictEqual(r.sotto.length, 1);
  assert.ok(r.sotto[0].id);
});

prova('ordine: aperte dalla più nuova, completate dall\'ultima completata', () => {
  const a = L.nuovaRapida('a', [], 1), b = L.nuovaRapida('b', [], 2), c = L.nuovaRapida('c', [], 3);
  const ca = L.spuntaRapida(a, true, 50), cc = L.spuntaRapida(c, true, 40);
  const o = L.ordinaRapide([ca, b, cc]);
  assert.deepStrictEqual(o.aperte.map(x => x.testo), ['b']);
  assert.deepStrictEqual(o.completate.map(x => x.testo), ['a', 'c']);
});

prova('spunta il titolo: le sottoattività restano come sono; non modifica l\'originale', () => {
  const r = L.nuovaRapida('x', [{ testo: '1' }, { testo: '2' }]);
  const f = L.spuntaRapida(r, true, 9);
  assert.strictEqual(f.fatta, true);
  assert.strictEqual(f.completata, 9);
  assert.ok(f.sotto.every(s => !s.fatta));
  assert.strictEqual(r.fatta, false, 'l\'originale è cambiato');
});

prova('togli la spunta: torna sopra, sottoattività come sono', () => {
  let r = L.nuovaRapida('x', [{ testo: '1' }]);
  r = L.spuntaRapida(L.spuntaSotto(r, r.sotto[0].id, true), true, 9);
  const t = L.spuntaRapida(r, false);
  assert.strictEqual(t.fatta, false);
  assert.strictEqual(t.completata, null);
  assert.strictEqual(t.sotto[0].fatta, true);
});

prova('tutte le sottoattività fatte: il titolo NON si completa da solo', () => {
  let r = L.nuovaRapida('x', [{ testo: '1' }, { testo: '2' }]);
  r = L.spuntaSotto(r, r.sotto[0].id, true);
  assert.strictEqual(r.fatta, false);
  assert.strictEqual(L.conteggio(r), '1 / 2');
  r = L.spuntaSotto(r, r.sotto[1].id, true);
  assert.strictEqual(r.fatta, false);
  assert.strictEqual(r.completata, null);
  assert.strictEqual(L.conteggio(r), '2 / 2');
});

prova('riaperta una sottoattività di una nota completata: la nota resta completata', () => {
  let r = L.nuovaRapida('x', [{ testo: '1' }, { testo: '2' }]);
  r = L.spuntaRapida(L.spuntaSotto(r, r.sotto[0].id, true), true, 5);
  r = L.spuntaSotto(r, r.sotto[0].id, false);
  assert.strictEqual(r.fatta, true);
  assert.strictEqual(r.completata, 5);
  assert.strictEqual(L.conteggio(r), '0 / 2');
});

prova('conteggio vuoto senza sottoattività', () => {
  assert.strictEqual(L.conteggio(L.nuovaRapida('x', [])), '');
});

prova('modifica: tutto vuoto = niente da salvare', () => {
  assert.strictEqual(L.aggiornaRapida(L.nuovaRapida('x', []), '   ', [{ testo: '' }]), null);
});

prova('modifica: testo vuoto ma sottoattività scritte → la prima diventa il testo', () => {
  const r = L.aggiornaRapida(L.nuovaRapida('', []), '', [{ testo: 'primo' }, { testo: 'secondo' }]);
  assert.strictEqual(r.testo, 'primo');
  assert.deepStrictEqual(r.sotto.map(s => s.testo), ['secondo']);
});

prova('modifica: sottoattività nuova in una nota completata, la nota resta completata', () => {
  const r = L.spuntaRapida(L.nuovaRapida('x', [{ testo: '1' }]), true, 5);
  const m = L.aggiornaRapida(r, 'x', r.sotto.concat([{ testo: 'nuova', fatta: false }]));
  assert.strictEqual(m.fatta, true);
  assert.strictEqual(m.sotto.length, 2);
});

prova('modifica: tiene id, data di creazione e stato aperto', () => {
  const r = L.nuovaRapida('x', [], 77);
  r.aperta = false;
  const m = L.aggiornaRapida(r, 'y', []);
  assert.strictEqual(m.id, r.id);
  assert.strictEqual(m.creata, 77);
  assert.strictEqual(m.aperta, false);
  assert.strictEqual(m.testo, 'y');
});

prova('uguali: stesso testo e sottoattività (spazi in fondo ignorati)', () => {
  const r = L.nuovaRapida('x', [{ testo: 'a' }]);
  assert.ok(L.ugualiRapide(r, L.aggiornaRapida(r, 'x  ', [{ id: r.sotto[0].id, testo: 'a', fatta: false }])));
  assert.ok(!L.ugualiRapide(r, L.aggiornaRapida(r, 'x', [{ id: r.sotto[0].id, testo: 'a', fatta: true }])));
  assert.ok(!L.ugualiRapide(r, L.aggiornaRapida(r, 'z', r.sotto)));
});

prova('id diversi anche se creati nello stesso istante', () => {
  const ids = new Set();
  for (let i = 0; i < 2000; i++) ids.add(L.nuovoId());
  assert.strictEqual(ids.size, 2000);
});

// ---- Note lunghe ----

prova('testo semplice dall\'HTML: a capo, grassetto tolto, entità', () => {
  assert.strictEqual(L.testoDaHtml('Riga 1<div><b>Riga</b> 2</div><div><br></div><div>A &amp; B&nbsp;&lt;3</div>'), 'Riga 1\nRiga 2\n\nA & B <3');
  assert.strictEqual(L.testoDaHtml(''), '');
  assert.strictEqual(L.testoDaHtml('<div>uno</div><div>due</div>'), 'uno\ndue');
});

prova('titolo della box: titolo, altrimenti prima riga, altrimenti «Senza titolo»', () => {
  assert.strictEqual(L.titoloBox({ titolo: ' Spese ', testo: 'x' }), 'Spese');
  assert.strictEqual(L.titoloBox({ titolo: '', testo: '\n  Benza 240€\nPernottamenti' }), 'Benza 240€');
  assert.strictEqual(L.titoloBox({ titolo: '', testo: '' }), 'Senza titolo');
});

prova('nota lunga: vuota = niente da salvare; spostarla non cambia la data', () => {
  const n = L.nuovaLunga(null, 100);
  assert.strictEqual(L.aggiornaLunga(n, '  ', '<div><br></div>', null, 200), null);
  const a = L.aggiornaLunga(n, 'Spese', 'Benza', null, 200);
  assert.strictEqual(a.modificata, 200);
  assert.strictEqual(a.testo, 'Benza');
  const b = L.aggiornaLunga(a, 'Spese', 'Benza', 'cartella1', 300);
  assert.strictEqual(b.modificata, 200);
  assert.strictEqual(b.cartella, 'cartella1');
  assert.ok(!L.ugualiLunghe(a, b));
  assert.ok(L.ugualiLunghe(a, L.aggiornaLunga(a, 'Spese ', 'Benza', null, 400)));
});

prova('ordine note lunghe: fissate prima, poi dalla più recente; filtro per cartella', () => {
  const mk = (t, m, c, f) => Object.assign(L.nuovaLunga(c, m), { titolo: t, fissata: !!f });
  const lista = [mk('vecchia', 1, 'A'), mk('nuova', 5, null), mk('fissata', 2, 'A', true), mk('orfana', 3, 'X')];
  assert.deepStrictEqual(L.ordinaLunghe(lista, 'tutte', ['A']).map(n => n.titolo), ['fissata', 'nuova', 'orfana', 'vecchia']);
  assert.deepStrictEqual(L.ordinaLunghe(lista, 'A', ['A']).map(n => n.titolo), ['fissata', 'vecchia']);
  assert.deepStrictEqual(L.ordinaLunghe(lista, 'senza', ['A']).map(n => n.titolo), ['nuova', 'orfana']);
});

prova('cartelle: in ordine alfabetico; nomi vuoti o doppi rifiutati', () => {
  const c = [L.nuovaCartella('Varie'), L.nuovaCartella('casa'), L.nuovaCartella('Àuto')];
  assert.deepStrictEqual(L.ordinaCartelle(c).map(x => x.nome), ['Àuto', 'casa', 'Varie']);
  assert.ok(!L.nomeCartellaValido('  ', c));
  assert.ok(!L.nomeCartellaValido('VARIE', c));
  assert.ok(!L.nomeCartellaValido('auto', c));
  assert.ok(L.nomeCartellaValido('Varie', c, c[0].id), 'rinominare con lo stesso nome deve andare');
  assert.ok(L.nomeCartellaValido('Lavoro', c));
});

prova('ricerca: senza accenti né maiuscole, in lunghe e rapide, con estratto', () => {
  const lunga = Object.assign(L.nuovaLunga(null, 1), { titolo: 'Spese', testo: 'Benza 240€ e pernottamenti a Perché' });
  const r = L.nuovaRapida('Chiedere preventivo', [{ testo: 'Ditta Rossi' }]);
  let ris = L.cerca('perche', [lunga], [r]);
  assert.strictEqual(ris.length, 1);
  assert.strictEqual(ris[0].tipo, 'lunga');
  assert.ok(ris[0].estratto.indexOf('Perché') >= 0);
  ris = L.cerca('SPESE', [lunga], [r]);
  assert.strictEqual(ris[0].estratto, '', 'parola nel titolo: niente estratto');
  ris = L.cerca('rossi', [lunga], [r]);
  assert.deepStrictEqual(ris.map(x => [x.tipo, x.estratto]), [['rapida', 'Ditta Rossi']]);
  assert.deepStrictEqual(L.cerca('   ', [lunga], [r]), []);
});

// ---- Disegni ----

const IMG = id => '<div><img src="data:image/png;base64,AAAA" data-disegno="' + id + '"></div>';
const tratto = (punti, spessore, gomma) => ({ colore: '#000', spessore: spessore || 4, gomma: !!gomma, punti });

prova('disegni usati: gli id delle immagini nel testo, senza doppioni', () => {
  assert.deepStrictEqual(L.disegniUsati('ciao' + IMG('a') + '<div>x</div>' + IMG('b') + IMG('a')), ['a', 'b']);
  assert.deepStrictEqual(L.disegniUsati(''), []);
});

prova('nota con solo un disegno: si salva, la box dice «Disegno», tratti dei disegni tolti buttati', () => {
  const n = L.nuovaLunga(null, 1);
  const tratti = { a: { l: 400, tratti: [tratto([[1, 1]])] }, b: { l: 400, tratti: [] } };
  const s = L.aggiornaLunga(n, '', IMG('a'), null, 2, tratti);
  assert.ok(s, 'non salvata');
  assert.deepStrictEqual(Object.keys(s.disegni), ['a']);
  assert.strictEqual(s.testo, '');
  assert.strictEqual(L.titoloBox(s), 'Disegno');
  assert.strictEqual(L.aggiornaLunga(s, '', '<div><br></div>', null, 3, s.disegni), null, 'tolto il disegno è vuota');
});

prova('ritaglio: solo la fascia disegnata, la gomma non allarga, foglio vuoto = null', () => {
  const t = [tratto([[10, 100], [50, 140]], 4), tratto([[0, 500]], 20, true)];
  assert.deepStrictEqual(L.limitiVerticali(t, 600, 10), { y0: 88, y1: 152 });
  assert.deepStrictEqual(L.limitiVerticali([tratto([[5, 2]], 8)], 600, 10), { y0: 0, y1: 16 });
  assert.strictEqual(L.limitiVerticali([], 600, 10), null);
  assert.strictEqual(L.limitiVerticali([tratto([[0, 1]], 20, true)], 600, 10), null);
});

prova('foglio più largo o più stretto: tratti e spessori si adattano', () => {
  const s = L.scalaTratti([tratto([[100, 50]], 4)], 0.5);
  assert.deepStrictEqual(s[0].punti, [[50, 25]]);
  assert.strictEqual(s[0].spessore, 2);
});

// ---- Foto ----

const FOTO = id => '<div><img data-foto="' + id + '"></div>';

prova('foto: id nel testo, nota con solo foto si salva e si chiama «Foto»', () => {
  assert.deepStrictEqual(L.fotoUsate('a' + FOTO('f1') + FOTO('f2') + IMG('d1')), ['f1', 'f2']);
  const s = L.aggiornaLunga(L.nuovaLunga(null, 1), '', FOTO('f1'), null, 2, {});
  assert.ok(s, 'non salvata');
  assert.strictEqual(L.titoloBox(s), 'Foto');
});

prova('foto rimpicciolita: lato lungo 1600, proporzioni giuste, le piccole restano', () => {
  assert.deepStrictEqual(L.misuraRidotta(4000, 3000, 1600), { l: 1600, a: 1200 });
  assert.deepStrictEqual(L.misuraRidotta(3000, 4000, 1600), { l: 1200, a: 1600 });
  assert.deepStrictEqual(L.misuraRidotta(800, 600, 1600), { l: 800, a: 600 });
});

prova('foto da scrivere e da buttare al salvataggio', () => {
  const d = L.fotoDaSistemare(FOTO('a') + FOTO('b'), FOTO('b') + FOTO('c'));
  assert.deepStrictEqual(d, { nuove: ['c'], tolte: ['a'] });
  assert.deepStrictEqual(L.fotoDaSistemare('', ''), { nuove: [], tolte: [] });
});

// ---- Copia di sicurezza ----

const GIORNO = 24 * 60 * 60 * 1000;

prova('copia: si prepara e si rilegge uguale; file di altre app rifiutati', () => {
  const r = L.nuovaRapida('x', []), n = L.nuovaLunga(null, 1), c = L.nuovaCartella('Casa');
  const copia = L.preparaCopia({ rapide: [r], lunghe: [n], cartelle: [c], foto: [{ id: 'f1', tipo: 'image/jpeg', dati: 'AAAA' }] }, 500);
  const letta = L.leggiCopia(JSON.stringify(copia));
  assert.ok(letta.ok);
  assert.strictEqual(letta.dati.creata, 500);
  assert.deepStrictEqual(letta.dati.rapide, [r]);
  assert.strictEqual(letta.dati.foto.length, 1);
  assert.ok(!L.leggiCopia('non json').ok);
  assert.ok(!L.leggiCopia(JSON.stringify({ app: 'roadmap', rapide: [], lunghe: [] })).ok);
  assert.ok(!L.leggiCopia(JSON.stringify(Object.assign({}, copia, { versione: 99 }))).ok, 'copia di una versione futura');
});

prova('copia: elementi rovinati scartati', () => {
  const letta = L.leggiCopia(JSON.stringify({ app: 'note', versione: 1, rapide: [{ id: 'a' }, null, { testo: 'senza id' }], lunghe: [], foto: [{ id: 'f' }] }));
  assert.strictEqual(letta.dati.rapide.length, 1);
  assert.strictEqual(letta.dati.foto.length, 0);
  assert.deepStrictEqual(letta.dati.cartelle, []);
});

prova('copia automatica: una al giorno di calendario, solo con l\'indirizzo', () => {
  const ieri805 = new Date(2026, 11, 12, 8, 5).getTime();
  const oggi800 = new Date(2026, 11, 13, 8, 0).getTime();
  const oggi1900 = new Date(2026, 11, 13, 19, 0).getTime();
  const oggi001 = new Date(2026, 11, 13, 0, 1).getTime();
  const ieri2359 = new Date(2026, 11, 12, 23, 59).getTime();
  assert.ok(!L.serveCopia({}, oggi800), 'senza indirizzo mai');
  assert.ok(L.serveCopia({ indirizzo: 'x' }, oggi800), 'mai fatta');
  assert.ok(L.serveCopia({ indirizzo: 'x', ultima: ieri805 }, oggi800), 'ieri alle 8:05, oggi alle 8:00: meno di 24 ore ma è un altro giorno');
  assert.ok(!L.serveCopia({ indirizzo: 'x', ultima: oggi800 }, oggi1900), 'già fatta oggi');
  assert.ok(L.serveCopia({ indirizzo: 'x', ultima: ieri2359 }, oggi001), 'passata la mezzanotte');
});

prova('pallino ambra: copia mai impostata o ultima riuscita da 3 giorni', () => {
  const ora = 100 * GIORNO;
  assert.ok(L.copiaInRitardo({}, ora));
  assert.ok(L.copiaInRitardo({ indirizzo: 'x' }, ora), 'impostata ma mai riuscita');
  assert.ok(!L.copiaInRitardo({ indirizzo: 'x', ultima: ora - 2 * GIORNO }, ora));
  assert.ok(L.copiaInRitardo({ indirizzo: 'x', ultima: ora - 3 * GIORNO }, ora));
});

prova('indirizzo dello script: solo app web di Google', () => {
  assert.ok(L.indirizzoValido('https://script.google.com/macros/s/AKfycbx_Ab-12/exec'));
  assert.ok(L.indirizzoValido('  https://script.google.com/macros/s/AKfy/exec '));
  assert.ok(!L.indirizzoValido('https://script.google.com/macros/s/AKfy/dev'));
  assert.ok(!L.indirizzoValido('http://script.google.com/macros/s/AKfy/exec'));
  assert.ok(!L.indirizzoValido('https://esempio.com/exec'));
});



// ---- Rapportino in economia ----
{
  const M = L.MODULO_ECONOMIA;

  prova('rapportino nuovo: righe fisse come il modello, tutto vuoto tranne la data', () => {
    const r = L.nuovoRapportino(new Date(2026, 11, 13, 9).getTime());
    assert.strictEqual(r.campi.data, '2026-12-13');
    assert.strictEqual(r.campi.manodopera.length, 4);
    assert.strictEqual(r.campi.attrezzature.length, 17);
    assert.strictEqual(r.campi.mezzi.length, 3);
    assert.strictEqual(r.campi.carotatrice.length, 4);
    assert.strictEqual(r.campi.magazzino.length, 28);
    assert.strictEqual(r.campi.ddt.length, 2);
    assert.strictEqual(r.campi.discarica.length, 2);
    assert.strictEqual(r.campi.cantiere + r.campi.compilatore + r.campi.descrizione, '');
    assert.strictEqual(r.stato, 'bozza');
  });

  prova('sul telefono: 1 riga di carotatrice e 6 di materiali, il foglio resta 4 e 28', () => {
    assert.deepStrictEqual(M.righeTelefono, { carotatrice: 1, magazzino: 6 });
    assert.ok(M.righeTelefono.carotatrice <= M.righe.carotatrice && M.righeTelefono.magazzino <= M.righe.magazzino);
  });

  prova('descrizione: a capo fra le parole secondo la larghezza vera delle lettere', () => {
    assert.ok(L.larghezzaTesto('mmmm') > 3 * L.larghezzaTesto('iiii'), 'la m è molto più larga della i');
    assert.ok(L.larghezzaTesto('CASA') > L.larghezzaTesto('casa'), 'le maiuscole sono più larghe');
    const w = L.larghezzaTesto('uno due');
    assert.deepStrictEqual(L.righeDescrizione('uno due tre quattro', w, 11).righe, ['uno due', 'tre', 'quattro']);
    assert.deepStrictEqual(L.righeDescrizione('a\n\nb\n\n', 10, 11).righe, ['a', '', 'b'], 'a capo voluti tenuti, righe vuote in fondo tolte');
    const spezzata = L.righeDescrizione('x'.repeat(200), 10, 11).righe;
    assert.ok(spezzata.length > 1 && spezzata.every(r => L.larghezzaTesto(r) <= 10), 'parola lunghissima spezzata');
    assert.strictEqual(L.righeDescrizione('parola '.repeat(400)).troppe, true);
    assert.strictEqual(L.righeDescrizione('Demolizione cordolo').troppe, false);
    // nessuna riga supera lo spazio, sia minuscole sia MAIUSCOLE
    const testo = 'Demolizione cordolo in calcestruzzo lato nord con martello demolitore, carico macerie. '.repeat(3);
    [testo, testo.toUpperCase()].forEach(s => {
      L.righeDescrizione(s).righe.forEach(r => assert.ok(L.larghezzaTesto(r) <= M.larghezzaDescrizione, r));
    });
    assert.ok(L.righeDescrizione(testo).righe.length < L.righeDescrizione(testo.toUpperCase()).righe.length, 'in maiuscolo ci sta meno testo');
  });

  prova('valori per il modello: uno per ogni segnaposto (firme a parte), data come sul foglio', () => {
    const r = L.nuovoRapportino(new Date(2026, 11, 13).getTime());
    r.campi.manodopera[3].nome = 'G.D.';
    r.campi.attrezzature[16] = '2,5';
    r.campi.magazzino[14].descrizione = 'Rete';
    r.campi.discarica[1].qli = '12';
    r.campi.descrizione = 'Prima riga\nSeconda';
    const v = L.campiPerModello(r);
    const attesi = M.segnaposto.filter(p => p !== 'firmaC' && p !== 'firmaK').sort();
    assert.deepStrictEqual(Object.keys(v).sort(), attesi);
    assert.strictEqual(v.data, '13/12/2026');
    assert.strictEqual(v.m4n, 'G.D.');
    assert.strictEqual(v.a17, '2,5');
    assert.strictEqual(v.g15d, 'Rete', 'posto 15 = prima riga della colonna di destra');
    assert.strictEqual(v.r2q, '12');
    assert.strictEqual(v.d01, 'Prima riga');
    assert.strictEqual(v.d02, 'Seconda');
    assert.strictEqual(v.d03, '');
  });

  prova('nome del PDF e problemi prima dell\'invio', () => {
    const r = L.nuovoRapportino(new Date(2026, 11, 13).getTime());
    assert.strictEqual(L.nomeFileRapportino(r), '2026-12-13 – Senza cantiere.pdf');
    r.campi.cantiere = 'Hotel: "Rosat"/nord';
    assert.strictEqual(L.nomeFileRapportino(r), '2026-12-13 – Hotel Rosat nord.pdf');
    assert.deepStrictEqual(L.problemiRapportino(r), []);
    r.campi.cantiere = '';
    r.campi.descrizione = 'parola '.repeat(300);
    const p = L.problemiRapportino(r);
    assert.ok(p.some(x => /cantiere/.test(x)) && p.some(x => /11 righe/.test(x)));
  });

  prova('modello: 162 segnaposto, tutti diversi', () => {
    assert.strictEqual(M.segnaposto.length, 162);
    assert.strictEqual(new Set(M.segnaposto).size, 162);
  });

  // Revisione del 15/12/2026
  prova('graffe scritte nei campi: diventano tonde (lo script le scambierebbe per segnaposto)', () => {
    const r = L.nuovoRapportino(new Date(2026, 11, 15).getTime());
    r.campi.via = 'Via {a01} n.3';
    r.campi.manodopera[0].note = 'Rif. {B2}';
    r.campi.descrizione = 'Vedi {d02}';
    const v = L.campiPerModello(r);
    assert.strictEqual(v.via, 'Via (a01) n.3');
    assert.strictEqual(v.m1x, 'Rif. (B2)');
    assert.strictEqual(v.d01, 'Vedi (d02)');
  });

  prova('rapportino incompleto (da una copia vecchia): i campi che mancano escono vuoti, niente errori', () => {
    const r = L.nuovoRapportino(new Date(2026, 11, 15).getTime());
    delete r.campi.magazzino;
    r.campi.ddt = null;
    const v = L.campiPerModello(r);
    assert.strictEqual(v.g01d, undefined);
    assert.strictEqual(v.m1o, '');
  });
}

prova('copia malformata: niente eccezioni, i depositi strani diventano vuoti', () => {
  const letta = L.leggiCopia(JSON.stringify({ app: 'note', versione: 1, rapide: [], lunghe: [], cartelle: 'x', rapportini: {}, foto: 5 }));
  assert.ok(letta.ok);
  assert.deepStrictEqual([letta.dati.cartelle, letta.dati.rapportini, letta.dati.foto], [[], [], []]);
});

prova('ripristino: i rapportini del telefono restano, di ognuno si tiene il più recente', () => {
  const telefono = [{ id: 'a', modificato: 10, campi: {} }, { id: 'b', modificato: 50, campi: {} }];
  const copia = [{ id: 'a', modificato: 20, campi: {} }, { id: 'b', modificato: 40, campi: {} }, { id: 'c', modificato: 5, campi: {} }];
  const uniti = L.unisciRapportini(telefono, copia);
  const per = Object.fromEntries(uniti.map(r => [r.id, r.modificato]));
  assert.deepStrictEqual(per, { a: 20, b: 50, c: 5 });
  assert.strictEqual(L.unisciRapportini(telefono, []).length, 2, 'copia vecchia senza rapportini: non si cancellano');
});

console.log('\n' + ok + ' prove superate');
