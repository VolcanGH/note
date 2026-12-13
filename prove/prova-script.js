// Prova dello script Google (drive/Codice.gs) sul PC, con un Drive finto.
// Avvio: node prove/prova-script.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function caricaScript() {
  const file = [];          // il contenuto della cartella finta
  let cartelleCreate = 0;
  let orologio = 1000;
  const cartella = {
    createFile(blob) { const f = { nome: blob.nome, testo: blob.testo, data: orologio++, cestino: false, getDateCreated() { return this.data; }, setTrashed(v) { this.cestino = v; } }; file.push(f); return f; },
    getFiles() { const vivi = file.filter(f => !f.cestino); let i = 0; return { hasNext: () => i < vivi.length, next: () => vivi[i++] }; }
  };
  const contesto = {
    DriveApp: {
      getFoldersByName() { const c = cartelleCreate ? [cartella] : []; let i = 0; return { hasNext: () => i < c.length, next: () => c[i++] }; },
      createFolder() { cartelleCreate++; return cartella; }
    },
    Utilities: {
      formatDate() { return '2026-12-11 08.30'; },
      newBlob(testo, tipo, nome) { return { testo, tipo, nome }; }
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput(t) { return { testo: t, setMimeType() { return this; } }; }
    }
  };
  vm.createContext(contesto);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'drive', 'Codice.gs'), 'utf8'), contesto);
  return { s: contesto, file, cartelleCreate: () => cartelleCreate };
}

const post = (s, corpo) => JSON.parse(s.doPost({ postData: { contents: corpo } }).testo);
const copiaBuona = JSON.stringify({ app: 'note', versione: 1, rapide: [], lunghe: [], cartelle: [], foto: [] });

let ok = 0;
function prova(nome, fn) {
  try { fn(); ok++; console.log('ok  ' + nome); }
  catch (e) { console.log('NO  ' + nome + '\n    ' + e.message); process.exitCode = 1; }
}

prova('copia buona: file salvato nella cartella, creata una volta sola', () => {
  const t = caricaScript();
  const r = post(t.s, copiaBuona);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.nome, 'Note 2026-12-11 08.30.json');
  post(t.s, copiaBuona);
  assert.strictEqual(t.file.length, 2);
  assert.strictEqual(t.cartelleCreate(), 1);
  assert.strictEqual(t.file[0].testo, copiaBuona);
});

prova('roba che non è una copia: rifiutata, niente file', () => {
  const t = caricaScript();
  assert.strictEqual(post(t.s, 'ciao').ok, false);
  assert.strictEqual(post(t.s, JSON.stringify({ app: 'altro', rapide: [], lunghe: [] })).ok, false);
  assert.strictEqual(post(t.s, JSON.stringify({ app: 'note' })).ok, false);
  assert.strictEqual(JSON.parse(t.s.doPost({}).testo).ok, false);
  assert.strictEqual(t.file.length, 0);
});

prova('si tengono le ultime 14 copie, le più vecchie nel cestino', () => {
  const t = caricaScript();
  for (let i = 0; i < 17; i++) post(t.s, copiaBuona);
  const vive = t.file.filter(f => !f.cestino);
  assert.strictEqual(vive.length, 14);
  assert.deepStrictEqual(t.file.filter(f => f.cestino).map(f => f.data), [1000, 1001, 1002]);
});

prova('aprendo l\'indirizzo nel browser risponde', () => {
  const t = caricaScript();
  assert.deepStrictEqual(JSON.parse(t.s.doGet().testo), { ok: true, app: 'note-copie' });
});

console.log('\n' + ok + ' prove superate');
