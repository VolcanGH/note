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

console.log('\n' + ok + ' prove superate');
