// Prova dello script Google (drive/Codice.gs) sul PC, con un Drive e un Google Docs finti.
// Avvio: node prove/prova-script.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---- Google Docs finto: tiene un elenco di righe (testo, stile, grassetti, immagini) ----
function nuovoDocumento(id, nome) {
  const righe = [];
  function testoFinto(riga) {
    return {
      setBold(a, b, v) { if (typeof a === 'boolean') riga.tuttoGrassetto = a; else riga.grassetti.push([a, b, v]); return this; },
      setFontSize(n) { riga.misura = n; return this; },
      setForegroundColor(c) { riga.colore = c; return this; }
    };
  }
  function paragrafo(testo) {
    const riga = { tipo: 'testo', testo, stile: null, grassetti: [], rientro: 0 };
    righe.push(riga);
    const p = {
      setHeading(h) { riga.stile = h; return p; },
      setText(t) { riga.testo = t; return p; },
      editAsText() { return testoFinto(riga); },
      setIndentStart(n) { riga.rientro = n; return p; },
      setIndentFirstLine() { return p; }
    };
    return p;
  }
  const corpo = {
    clear() { righe.length = 0; paragrafo(''); },
    getParagraphs() { return [{ setText(t) { righe[0].testo = t; return this; }, setHeading(h) { righe[0].stile = h; return this; } }]; },
    appendParagraph(t) { return paragrafo(t); },
    appendImage(blob) {
      const riga = { tipo: 'immagine', blob, w: 1600, h: 1200 };
      righe.push(riga);
      return { getWidth: () => riga.w, getHeight: () => riga.h, setWidth(w) { riga.w = w; return this; }, setHeight(h) { riga.h = h; return this; } };
    }
  };
  corpo.clear();
  return { id, nome, righe, chiuso: false, getBody: () => corpo, getId: () => id, saveAndClose() { this.chiuso = true; } };
}

function caricaScript() {
  const file = [];          // il contenuto della cartella finta
  const documenti = {};
  let cartelleCreate = 0;
  let orologio = 1000;
  let numero = 0;
  function nuovoFile(nome, tipo, id) {
    const f = { id: id || 'f' + (++numero), nome, tipo, data: orologio++, cestino: false,
      getName() { return this.nome; }, getMimeType() { return this.tipo; }, getId() { return this.id; },
      isTrashed() { return this.cestino; }, getDateCreated() { return this.data; }, setTrashed(v) { this.cestino = v; },
      moveTo() { if (!file.includes(this)) file.push(this); return this; } };
    return f;
  }
  const iteratore = (arr) => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  const cartella = {
    createFile(blob) { const f = nuovoFile(blob.nome, blob.tipo); f.testo = blob.testo; file.push(f); return f; },
    getFiles() { return iteratore(file.filter(f => !f.cestino)); },
    getFilesByName(n) { return iteratore(file.filter(f => f.nome === n)); }
  };
  const sciolti = {}; // documenti appena creati, non ancora spostati nella cartella
  const contesto = {
    MimeType: { GOOGLE_DOCS: 'application/vnd.google-apps.document' },
    DriveApp: {
      getFoldersByName() { const c = cartelleCreate ? [cartella] : []; return iteratore(c); },
      createFolder() { cartelleCreate++; return cartella; },
      getFileById(id) { return sciolti[id] || file.find(f => f.id === id); }
    },
    DocumentApp: {
      ParagraphHeading: { TITLE: 'TITLE', HEADING1: 'H1', HEADING2: 'H2' },
      create(nome) { const id = 'doc' + (++numero); documenti[id] = nuovoDocumento(id, nome); sciolti[id] = nuovoFile(nome, 'application/vnd.google-apps.document', id); return documenti[id]; },
      openById(id) { return documenti[id]; }
    },
    Utilities: {
      formatDate() { return '2026-12-11 08.30'; },
      newBlob(testo, tipo, nome) { return { testo, tipo, nome }; },
      base64Decode(s) { return Buffer.from(s, 'base64'); }
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput(t) { return { testo: t, setMimeType() { return this; } }; }
    }
  };
  vm.createContext(contesto);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'drive', 'Codice.gs'), 'utf8'), contesto);
  return { s: contesto, file, documenti, cartelleCreate: () => cartelleCreate };
}

const post = (s, corpo) => JSON.parse(s.doPost({ postData: { contents: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) } }).testo);
const copiaVuota = { app: 'note', versione: 1, rapide: [], lunghe: [], cartelle: [], foto: [] };
const PNG = Buffer.from('disegno').toString('base64');
const JPG = Buffer.from('foto').toString('base64');
const copiaPiena = {
  app: 'note', versione: 1,
  cartelle: [{ id: 'c1', nome: 'Casa' }],
  lunghe: [
    { id: 'n1', titolo: 'Spese', html: 'Benza <b>240€</b><div><br></div><div>A &amp; B</div>', testo: 'Benza 240€\n\nA & B', cartella: 'c1', fissata: false, modificata: 5 },
    { id: 'n2', titolo: '', html: '<div><img src="data:image/png;base64,' + PNG + '" data-disegno="d1"></div><div><img data-foto="f1"></div>', testo: '', cartella: null, fissata: true, modificata: 1 }
  ],
  rapide: [
    { id: 'r1', testo: 'Chiedere preventivo', fatta: false, creata: 2, sotto: [{ id: 's1', testo: 'Ditta Rossi', fatta: true }] },
    { id: 'r2', testo: 'Ordinare rete', fatta: true, creata: 1, completata: 9, sotto: [] }
  ],
  foto: [{ id: 'f1', tipo: 'image/jpeg', dati: JPG }]
};

let ok = 0;
function prova(nome, fn) {
  try { fn(); ok++; console.log('ok  ' + nome); }
  catch (e) { console.log('NO  ' + nome + '\n    ' + e.message); process.exitCode = 1; }
}

prova('copia buona: file salvato nella cartella, creata una volta sola', () => {
  const t = caricaScript();
  const r = post(t.s, copiaVuota);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.nome, 'Note 2026-12-11 08.30.json');
  assert.strictEqual(r.avviso, '');
  post(t.s, copiaVuota);
  assert.strictEqual(t.file.filter(f => /\.json$/.test(f.nome)).length, 2);
  assert.strictEqual(t.cartelleCreate(), 1);
});

prova('roba che non è una copia: rifiutata, niente file', () => {
  const t = caricaScript();
  assert.strictEqual(post(t.s, 'ciao').ok, false);
  assert.strictEqual(post(t.s, { app: 'altro', rapide: [], lunghe: [] }).ok, false);
  assert.strictEqual(post(t.s, { app: 'note' }).ok, false);
  assert.strictEqual(JSON.parse(t.s.doPost({}).testo).ok, false);
  assert.strictEqual(t.file.length, 0);
});

prova('si tengono le ultime 14 copie; il documento «Note leggibili» non va mai nel cestino', () => {
  const t = caricaScript();
  for (let i = 0; i < 17; i++) post(t.s, copiaVuota);
  const json = t.file.filter(f => /\.json$/.test(f.nome));
  assert.strictEqual(json.filter(f => !f.cestino).length, 14);
  assert.strictEqual(json.filter(f => f.cestino).length, 3);
  const doc = t.file.filter(f => f.nome === 'Note leggibili');
  assert.strictEqual(doc.length, 1, 'un solo documento, riusato ogni volta');
  assert.strictEqual(doc[0].cestino, false);
});

prova('note leggibili: titoli, cartella, grassetto, righe vuote, disegno e foto, rapide con le caselle', () => {
  const t = caricaScript();
  const r = post(t.s, copiaPiena);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.avviso, '');
  const doc = Object.values(t.documenti)[0];
  assert.ok(doc.chiuso, 'documento salvato');
  const testi = doc.righe.map(x => x.tipo === 'immagine' ? '[' + x.blob.tipo + ']' : x.testo);
  assert.strictEqual(testi[0], 'Note');
  // la fissata (solo disegno e foto) viene prima di «Spese»
  assert.ok(testi.indexOf('Disegno') < testi.indexOf('Spese'));
  assert.ok(testi.includes('[image/png]') && testi.includes('[image/jpeg]'));
  assert.ok(testi.includes('Casa · 2026-12-11 08.30'), 'riga con la cartella');
  const benza = doc.righe.find(x => x.testo === 'Benza 240€');
  assert.deepStrictEqual(benza.grassetti, [[6, 9, true]], 'grassetto solo su 240€');
  assert.ok(testi.includes('A & B'));
  assert.ok(testi.includes('☐ Chiedere preventivo'));
  assert.ok(testi.includes('☑ Ditta Rossi'));
  assert.ok(testi.indexOf('Completate') < testi.indexOf('☑ Ordinare rete'));
  const img = doc.righe.find(x => x.tipo === 'immagine');
  assert.strictEqual(img.w, 420, 'immagine rimpicciolita alla pagina');
  assert.strictEqual(img.h, 315);
});

prova('se il documento non si riesce a scrivere, la copia è salvata lo stesso con un avviso', () => {
  const t = caricaScript();
  t.s.DocumentApp.create = () => { throw new Error('quota'); };
  const r = post(t.s, copiaVuota);
  assert.strictEqual(r.ok, true);
  assert.ok(/Note leggibili non aggiornate: quota/.test(r.avviso));
  assert.strictEqual(t.file.filter(f => /\.json$/.test(f.nome)).length, 1);
});

prova('aprendo l\'indirizzo nel browser risponde', () => {
  const t = caricaScript();
  assert.deepStrictEqual(JSON.parse(t.s.doGet().testo), { ok: true, app: 'note-copie' });
});

console.log('\n' + ok + ' prove superate');
