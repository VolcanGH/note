// Prova dello script Google (drive/Codice.gs) sul PC, con un Drive e un Google Docs finti.
// Avvio: node prove/prova-script.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// ---- Documento Google finto per il rapportino: paragrafi di testo dove cercare e sostituire ----
function docRapportino(id, nome, righe) {
  const par = righe.map(t => ({ testo: t, immagini: [], attributi: [] }));
  const celle = [];
  function trovaIn(re) { const r = new RegExp(re); for (const p of par) { const m = r.exec(p.testo); if (m) return { p, s: m.index, e: m.index + m[0].length - 1 }; } return null; }
  const corpo = {
    findText(re) {
      const f = trovaIn(re); if (!f) return null;
      const testo = {
        // il segnaposto della descrizione nel modello è a 12 punti, gli altri col carattere normale
        // come nel PDF vero: la prima riga della descrizione arrivava in grassetto e sottolineata
        getAttributes(a) { return /^\{d01\}/.test(f.p.testo.slice(a)) ? { FONT_SIZE: 12, BOLD: true, UNDERLINE: true, ITALIC: null } : /^\{d\d\d\}/.test(f.p.testo.slice(a)) ? { FONT_SIZE: 12, BOLD: null } : { FONT_SIZE: null }; },
        setAttributes(a, b, at) { f.p.attributi.push([a, b, at]); },
        deleteText(a, b) { f.p.testo = f.p.testo.slice(0, a) + f.p.testo.slice(b + 1); },
        insertText(a, v) { f.p.testo = f.p.testo.slice(0, a) + v + f.p.testo.slice(a); },
        getParent() { return { asParagraph: () => ({ appendInlineImage(b) { const img = { b, w: 600, h: 200, getWidth() { return this.w; }, getHeight() { return this.h; }, setWidth(v) { this.w = v; return this; }, setHeight(v) { this.h = v; return this; } }; f.p.immagini.push(img); return img; } }) }; }
      };
      return { getElement: () => ({ asText: () => testo }), getStartOffset: () => f.s, getEndOffsetInclusive: () => f.e };
    },
    getTables() { return [{ getNumRows: () => 2, getRow: () => ({ getNumCells: () => 3, getCell: () => { const c = { setPaddingTop(v) { c.su = v; celle.push(c); return c; }, setPaddingBottom(v) { c.giu = v; return c; } }; return c; } }) }]; }
  };
  return { id, nome, par, celle, chiuso: false, getBody: () => corpo, saveAndClose() { this.chiuso = true; } };
}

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

function caricaScript(opz) {
  opz = opz || {};
  const file = [];          // il contenuto della cartella finta
  const documenti = {};
  let cartelleCreate = 0;
  let orologio = 1000;
  let numero = 0;
  function nuovoFile(nome, tipo, id) {
    const f = { id: id || 'f' + (++numero), nome, tipo, data: orologio++, cestino: false, descrizione: '',
      getDescription() { return this.descrizione; }, setDescription(d) { this.descrizione = d; return this; },
      getUrl() { return 'https://drive.google.com/file/d/' + this.id; }, getLastUpdated() { return this.data; },
      getName() { return this.nome; }, getMimeType() { return this.tipo; }, getId() { return this.id; },
      isTrashed() { return this.cestino; }, getDateCreated() { return this.data; }, setTrashed(v) { this.cestino = v; },
      moveTo() { if (!file.includes(this)) file.push(this); return this; } };
    return f;
  }
  const iteratore = (arr) => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  const cartella = {
    cestino: false, isTrashed() { return this.cestino; }, getDateCreated() { return 1; },
    createFile(blob) {
      if (opz.driveRotto) throw new Error('Drive pieno'); const f = nuovoFile(blob.nome, blob.tipo); f.testo = blob.testo; f.contenuto = blob.contenuto; f.immagini = blob.immagini; f.attributi = blob.attributi; file.push(f); return f; },
    getFiles() { return iteratore(file.filter(f => !f.cestino)); },
    getFilesByName(n) { return iteratore(file.filter(f => f.nome === n)); }
  };
  const sciolti = {}; // documenti appena creati, non ancora spostati nella cartella
  const altrove = []; // file nel Drive fuori dalla cartella (il modello)
  if (opz.modello) {
    const m = nuovoFile('Modello rapportino economia', 'application/vnd.google-apps.document', 'modello');
    m.makeCopy = function (nome, dove) {
      const id = 'copia' + (++numero);
      documenti[id] = docRapportino(id, nome, opz.modello);
      const c = nuovoFile(nome, 'application/vnd.google-apps.document', id);
      c.getAs = (tipo) => ({ tipo, contenuto: documenti[id].par.map(p => p.testo).join('\n'), attributi: documenti[id].par.filter(p => p.attributi.length).map(p => [p.testo, p.attributi]), immagini: [].concat(...documenti[id].par.map(p => p.immagini)), setName(n) { this.nome = n; return this; } });
      file.push(c);
      return c;
    };
    altrove.push(m);
  }
  const contesto = {
    MimeType: { GOOGLE_DOCS: 'application/vnd.google-apps.document' },
    LockService: { getScriptLock: () => ({ tryLock: () => opz.lucchettoOccupato ? false : true, releaseLock() {} }) },
    DriveApp: {
      getFoldersByName() { const c = (opz.cartelleVecchie || []).concat(cartelleCreate ? [cartella] : []); return iteratore(c); },
      createFolder() { cartelleCreate++; return cartella; },
      getFileById(id) { return sciolti[id] || file.find(f => f.id === id); },
      getFilesByName(n) { return iteratore(altrove.concat(file).filter(f => f.nome === n)); }
    },
    DocumentApp: {
      ParagraphHeading: { TITLE: 'TITLE', HEADING1: 'H1', HEADING2: 'H2' },
      Attribute: { BOLD: 'BOLD', ITALIC: 'ITALIC', UNDERLINE: 'UNDERLINE' },
      create(nome) { const id = 'doc' + (++numero); documenti[id] = nuovoDocumento(id, nome); sciolti[id] = nuovoFile(nome, 'application/vnd.google-apps.document', id); return documenti[id]; },
      openById(id) { return documenti[id]; }
    },
    Utilities: {
      // Il giorno della copia si può cambiare nelle prove: t.s.Utilities.adesso = '2026-12-12 09.00'
      formatDate() { return this.adesso || '2026-12-11 08.30'; },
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

prova('si tengono le copie degli ultimi 14 giorni; il documento «Note leggibili» non va mai nel cestino', () => {
  const t = caricaScript();
  for (let i = 0; i < 17; i++) { t.s.Utilities.adesso = '2026-12-' + String(i + 1).padStart(2, '0') + ' 08.30'; post(t.s, copiaVuota); }
  const json = t.file.filter(f => /\.json$/.test(f.nome));
  assert.strictEqual(json.filter(f => !f.cestino).length, 14);
  assert.strictEqual(json.filter(f => f.cestino).length, 3);
  assert.ok(json.filter(f => f.cestino).every(f => /2026-12-0[123]/.test(f.nome)), 'nel cestino i tre giorni più vecchi');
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

// ---- Rapportini ----
const L = require('../app/logica.js');
const MODELLO = L.MODULO_ECONOMIA.segnaposto.map(p => '{' + p + '}');
const PNG_FIRMA = Buffer.from('firma').toString('base64');
function rapportinoFinto(id) {
  const r = L.nuovoRapportino(new Date(2026, 11, 13).getTime());
  r.id = id || r.id;
  r.campi.cantiere = 'Hotel Rosat';
  r.campi.descrizione = 'Demolizione cordolo';
  r.campi.manodopera[0] = { ore: '8', nome: 'A.F.', note: 'martello' };
  r.campi.attrezzature[1] = '4';
  return { app: 'note', tipo: 'rapportino', id: r.id, nomeFile: L.nomeFileRapportino(r), campi: L.campiPerModello(r), firme: { compilatore: PNG_FIRMA, cliente: '' } };
}

prova('rapportino: PDF con i dati al posto dei segnaposto, puntini della descrizione salvi, firma, copia buttata', () => {
  const t = caricaScript({ modello: MODELLO });
  const r = post(t.s, rapportinoFinto('rap1'));
  assert.strictEqual(r.ok, true, r.errore);
  assert.strictEqual(r.nome, '2026-12-13 – Hotel Rosat.pdf');
  const pdf = t.file.filter(f => f.nome === r.nome && !f.cestino);
  assert.strictEqual(pdf.length, 1);
  assert.strictEqual(pdf[0].descrizione, 'rapportino rap1');
  const righe = pdf[0].contenuto.split('\n');
  assert.ok(righe.includes('13/12/2026') && righe.includes('Hotel Rosat') && righe.includes('A.F.') && righe.includes('4'));
  assert.ok(righe.includes('Demolizione cordolo'), 'testo della descrizione sulla prima riga');
  assert.ok(!/\{[a-zA-Z0-9]+\}/.test(pdf[0].contenuto), 'nessun segnaposto rimasto');
  const descr = pdf[0].attributi.find(x => x[0] === 'Demolizione cordolo');
  assert.ok(descr, 'carattere rimesso sul testo della descrizione');
  assert.strictEqual(descr[1].length, 1);
  const [da, a, at] = descr[1][0];
  assert.strictEqual(da + ',' + a, '0,18');
  assert.strictEqual(at.FONT_SIZE, 12, 'a 12 punti come il segnaposto');
  assert.ok(at.BOLD === false && at.UNDERLINE === false && at.ITALIC === false, 'mai grassetto, sottolineato o corsivo, anche se il segnaposto lo era');
  assert.ok(Object.keys(at).every(k => at[k] !== null), 'senza gli attributi vuoti');
  assert.strictEqual(pdf[0].immagini.length, 1, 'solo la firma del compilatore');
  assert.strictEqual(pdf[0].immagini[0].h, 50);
  assert.strictEqual(pdf[0].immagini[0].w, 150);
  const copie = t.file.filter(f => /^\(in preparazione\)/.test(f.nome));
  assert.strictEqual(copie.length, 1);
  assert.strictEqual(copie[0].cestino, true, 'la copia di lavoro va nel cestino');
  const doc = Object.values(t.documenti)[0];
  assert.ok(doc.chiuso && doc.celle.length && doc.celle.every(c => c.su === 0 && c.giu === 0), 'caselle senza margini');
});

prova('rapportino rimandato: resta solo l\x27ultimo PDF, anche se il cantiere cambia nome', () => {
  const t = caricaScript({ modello: MODELLO });
  post(t.s, rapportinoFinto('rap1'));
  const secondo = rapportinoFinto('rap1');
  secondo.nomeFile = '2026-12-13 – Hotel Rosat bis.pdf';
  assert.strictEqual(post(t.s, secondo).ok, true);
  post(t.s, rapportinoFinto('rap2'));
  const vivi = t.file.filter(f => /^rapportino /.test(f.descrizione) && !f.cestino).map(f => f.descrizione + ' · ' + f.nome).sort();
  assert.deepStrictEqual(vivi, ['rapportino rap1 · 2026-12-13 – Hotel Rosat bis.pdf', 'rapportino rap2 · 2026-12-13 – Hotel Rosat.pdf']);
});

prova('rapportino senza modello su Drive o incompleto: errore chiaro, niente file', () => {
  const t = caricaScript();
  const r = post(t.s, rapportinoFinto());
  assert.strictEqual(r.ok, false);
  assert.ok(/Modello rapportino economia/.test(r.errore));
  assert.strictEqual(r.riprova, false, 'manca il modello: non serve riprovare da soli');
  assert.strictEqual(post(caricaScript({ modello: MODELLO }).s, { app: 'note', tipo: 'rapportino' }).ok, false);
  assert.strictEqual(t.file.length, 0);
});

// ---- Revisione del 15/12/2026 ----

prova('tanti invii nello stesso giorno: si tiene il più recente, le copie dei giorni prima restano', () => {
  const t = caricaScript();
  for (let g = 1; g <= 5; g++) { t.s.Utilities.adesso = '2026-12-0' + g + ' 08.30'; post(t.s, copiaVuota); }
  t.s.Utilities.adesso = '2026-12-06 08.30';
  for (let i = 0; i < 20; i++) post(t.s, copiaVuota);
  const vive = t.file.filter(f => /\.json$/.test(f.nome) && !f.cestino);
  assert.strictEqual(vive.length, 6, '5 giorni prima + 1 di oggi');
  const oggi = t.file.filter(f => /2026-12-06/.test(f.nome));
  assert.strictEqual(oggi.filter(f => !f.cestino).length, 1);
  assert.strictEqual(oggi.find(f => !f.cestino), oggi[oggi.length - 1], 'resta l\'ultima del giorno');
});

prova('errore dopo il salvataggio della copia: risposta ok con avviso (l\'app non la rimanda)', () => {
  const t = caricaScript();
  post(t.s, copiaVuota);
  t.file[0].setTrashed = () => { throw new Error('Drive non risponde'); };
  t.s.Utilities.adesso = '2026-12-12 08.30';
  const r = post(t.s, copiaVuota);
  assert.strictEqual(r.ok, true);
  assert.ok(/Copie vecchie non sistemate/.test(r.avviso) || r.avviso === '', r.avviso);
  t.s.togliVecchie = () => { throw new Error('Drive non risponde'); };
  const r2 = post(t.s, copiaVuota);
  assert.strictEqual(r2.ok, true);
  assert.ok(/Copie vecchie non sistemate: Drive non risponde/.test(r2.avviso));
});

prova('note leggibili: finito il tempo, le immagini si saltano con un avviso e il testo resta', () => {
  const t = caricaScript();
  t.s.TEMPO_IMMAGINI = -1000; // tempo già finito
  const r = post(t.s, copiaPiena);
  assert.strictEqual(r.ok, true);
  assert.ok(/senza 2 immagini/.test(r.avviso), r.avviso);
  const doc = Object.values(t.documenti)[0];
  assert.ok(!doc.righe.some(x => x.tipo === 'immagine'));
  assert.ok(doc.righe.some(x => x.testo === 'Benza 240€'));
});

prova('cartella nel cestino: non si usa, se ne crea una nuova', () => {
  const vecchia = { isTrashed: () => true, getDateCreated: () => 0, createFile() { throw new Error('usata la cartella nel cestino'); } };
  const t = caricaScript({ cartelleVecchie: [vecchia] });
  assert.strictEqual(post(t.s, copiaVuota).ok, true);
  assert.strictEqual(t.cartelleCreate(), 1);
});

prova('segnaposto che manca nel modello: errore chiaro, niente PDF, copia di lavoro nel cestino', () => {
  const t = caricaScript({ modello: MODELLO.filter(p => p !== '{m1n}' && p !== '{firmaC}') });
  const r = post(t.s, rapportinoFinto('rap1'));
  assert.strictEqual(r.ok, false);
  assert.ok(/\{m1n\}/.test(r.errore) && /\{firmaC\}/.test(r.errore), r.errore);
  assert.strictEqual(r.riprova, false, 'non serve riprovare da soli');
  assert.strictEqual(t.file.filter(f => /\.pdf$/.test(f.nome) && !f.cestino).length, 0);
  assert.ok(t.file.filter(f => /^\(in preparazione\)/.test(f.nome)).every(f => f.cestino));
});

prova('segnaposto vuoto che manca: nessun errore (non c\'era niente da scrivere)', () => {
  const t = caricaScript({ modello: MODELLO.filter(p => p !== '{m4n}' && p !== '{firmaK}') });
  assert.strictEqual(post(t.s, rapportinoFinto('rap1')).ok, true);
});

prova('rapportino rimandato con Drive rotto: il PDF di prima resta', () => {
  const opz = { modello: MODELLO };
  const t = caricaScript(opz);
  assert.strictEqual(post(t.s, rapportinoFinto('rap1')).ok, true);
  opz.driveRotto = true;
  const r = post(t.s, rapportinoFinto('rap1'));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.riprova, true, 'errore di Google: l\'app riprova da sola');
  assert.strictEqual(t.file.filter(f => f.descrizione === 'rapportino rap1' && !f.cestino).length, 1);
});

prova('un rapportino alla volta: se un altro sta partendo, risposta «riprova»', () => {
  const t = caricaScript({ modello: MODELLO, lucchettoOccupato: true });
  const r = post(t.s, rapportinoFinto('rap1'));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.riprova, true);
});

console.log('\n' + ok + ' prove superate');
