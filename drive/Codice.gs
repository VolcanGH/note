// Note — copie di sicurezza su Google Drive.
// Questo script riceve dall'app la copia di tutte le note e la salva come file nella cartella "Note - copie"
// del Drive di chi lo pubblica (l'account personale). L'app manda una copia al giorno: lo script tiene le ultime 14
// (due settimane), le più vecchie vanno nel cestino di Drive.
// Ogni volta aggiorna anche il Google Doc "Note leggibili" nella stessa cartella: le note da leggere dal PC.
// Non legge e non restituisce mai le note: chi conosce l'indirizzo può solo aggiungere una copia.
// Come pubblicarlo: vedi Copia-su-Drive.md nella cartella dell'app.

var CARTELLA = 'Note - copie';
var DA_TENERE = 14;
var NOME_LEGGIBILI = 'Note leggibili';
var LARGHEZZA_IMMAGINI = 420; // punti: le foto e i disegni stanno dentro la pagina

// Rapportini in economia: il modello (Documento Google con i segnaposto {data}, {m1o}…) e la cartella dei PDF.
var CARTELLA_RAPPORTINI = 'Rapportini economia';
var NOME_MODELLO = 'Modello rapportino economia';

// L'app manda qui la copia delle note, o un rapportino da trasformare in PDF (POST, testo JSON).
function doPost(e) {
  try {
    var testo = e && e.postData ? e.postData.contents : '';
    var dati = JSON.parse(testo);
    if (dati && dati.app === 'note' && dati.tipo === 'rapportino') return risposta(creaRapportino(dati));
    if (!dati || dati.app !== 'note' || !Array.isArray(dati.rapide) || !Array.isArray(dati.lunghe)) {
      return risposta({ ok: false, errore: 'Non è una copia delle note' });
    }
    var cartella = trovaCartella();
    var nome = 'Note ' + Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd HH.mm') + '.json';
    cartella.createFile(Utilities.newBlob(testo, 'application/json', nome));
    togliVecchie(cartella);
    // Il documento da leggere è un di più: se non riesce, la copia è comunque salvata.
    var avviso = '';
    try { scriviLeggibili(cartella, dati); } catch (err) { avviso = 'Note leggibili non aggiornate: ' + String(err && err.message || err); }
    return risposta({ ok: true, nome: nome, avviso: avviso });
  } catch (err) {
    return risposta({ ok: false, errore: String(err && err.message || err) });
  }
}

// Aprendo l'indirizzo nel browser si vede se lo script risponde.
function doGet() {
  return risposta({ ok: true, app: 'note-copie' });
}

function trovaCartella() {
  var trovate = DriveApp.getFoldersByName(CARTELLA);
  return trovate.hasNext() ? trovate.next() : DriveApp.createFolder(CARTELLA);
}

// Solo i file delle copie (.json): il documento "Note leggibili" non si tocca.
function togliVecchie(cartella) {
  var file = [];
  var it = cartella.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (/\.json$/i.test(f.getName())) file.push(f);
  }
  file.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  file.slice(DA_TENERE).forEach(function (f) { f.setTrashed(true); });
}

function risposta(oggetto) {
  return ContentService.createTextOutput(JSON.stringify(oggetto)).setMimeType(ContentService.MimeType.JSON);
}

// ---- Note leggibili ----------------------------------------------------------
// Un Google Doc sempre con lo stesso nome (e lo stesso indirizzo), riscritto da capo a ogni copia.

function scriviLeggibili(cartella, dati) {
  var doc = trovaDocumento(cartella, NOME_LEGGIBILI);
  var body = doc.getBody();
  body.clear();
  // Dopo clear() resta un paragrafo vuoto in cima: diventa il titolo.
  body.getParagraphs()[0].setText('Note');
  body.getParagraphs()[0].setHeading(DocumentApp.ParagraphHeading.TITLE);
  piccolo(body.appendParagraph('Aggiornate ' + quando(Date.now())));

  var foto = {}, cartelle = {};
  (dati.foto || []).forEach(function (f) { foto[f.id] = f; });
  (dati.cartelle || []).forEach(function (c) { cartelle[c.id] = c.nome; });

  // Note lunghe: come nell'app, prima le fissate, poi dalla più recente.
  var lunghe = dati.lunghe.slice().sort(function (a, b) {
    if (!!a.fissata !== !!b.fissata) return a.fissata ? -1 : 1;
    return (b.modificata || 0) - (a.modificata || 0);
  });
  body.appendParagraph('Note lunghe').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  if (!lunghe.length) piccolo(body.appendParagraph('Nessuna nota.'));
  lunghe.forEach(function (n) {
    body.appendParagraph(titoloNota(n)).setHeading(DocumentApp.ParagraphHeading.HEADING2);
    piccolo(body.appendParagraph((cartelle[n.cartella] || 'Senza categoria') + ' · ' + quando(n.modificata) + (n.fissata ? ' · fissata in alto' : '')));
    blocchiDaHtml(n.html).forEach(function (b) {
      if (b.tipo === 'testo') paragrafo(body, b.pezzi);
      else if (b.tipo === 'vuota') body.appendParagraph('');
      else if (b.tipo === 'disegno') immagine(body, Utilities.newBlob(Utilities.base64Decode(b.dati), 'image/png', 'disegno.png'));
      else if (b.tipo === 'foto' && foto[b.id]) immagine(body, Utilities.newBlob(Utilities.base64Decode(foto[b.id].dati), foto[b.id].tipo || 'image/jpeg', 'foto.jpg'));
    });
  });

  // Note rapide: prima quelle da fare (dalla più nuova), poi le completate (dall'ultima completata).
  var aperte = dati.rapide.filter(function (r) { return !r.fatta; }).sort(function (a, b) { return (b.creata || 0) - (a.creata || 0); });
  var fatte = dati.rapide.filter(function (r) { return r.fatta; }).sort(function (a, b) { return (b.completata || 0) - (a.completata || 0); });
  body.appendParagraph('Note rapide').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  if (!aperte.length && !fatte.length) piccolo(body.appendParagraph('Nessuna nota rapida.'));
  aperte.forEach(function (r) { rapida(body, r); });
  if (fatte.length) {
    body.appendParagraph('Completate').setHeading(DocumentApp.ParagraphHeading.HEADING2);
    fatte.forEach(function (r) { rapida(body, r); });
  }
  doc.saveAndClose();
}

function trovaDocumento(cartella, nome) {
  var it = cartella.getFilesByName(nome);
  while (it.hasNext()) {
    var f = it.next();
    if (f.getMimeType() === MimeType.GOOGLE_DOCS && !f.isTrashed()) return DocumentApp.openById(f.getId());
  }
  var doc = DocumentApp.create(nome);
  DriveApp.getFileById(doc.getId()).moveTo(cartella);
  return doc;
}

function titoloNota(n) {
  var t = String(n.titolo || '').trim();
  if (t) return t;
  var riga = String(n.testo || '').split('\n').map(function (s) { return s.trim(); }).filter(String)[0];
  if (riga) return riga.length > 80 ? riga.slice(0, 80) + '…' : riga;
  if (/data-disegno=/.test(n.html || '')) return 'Disegno';
  if (/data-foto=/.test(n.html || '')) return 'Foto';
  return 'Senza titolo';
}

function rapida(body, r) {
  var p = body.appendParagraph((r.fatta ? '☑ ' : '☐ ') + r.testo);
  p.editAsText().setBold(true);
  (r.sotto || []).forEach(function (s) {
    body.appendParagraph((s.fatta ? '☑ ' : '☐ ') + s.testo).setIndentStart(24).setIndentFirstLine(24);
  });
}

// Un paragrafo con i pezzi in grassetto dove serve.
function paragrafo(body, pezzi) {
  var tutto = pezzi.map(function (x) { return x.testo; }).join('');
  var p = body.appendParagraph(tutto);
  var t = p.editAsText();
  var da = 0;
  pezzi.forEach(function (x) {
    if (x.grassetto && x.testo.length) t.setBold(da, da + x.testo.length - 1, true);
    da += x.testo.length;
  });
  return p;
}

function immagine(body, blob) {
  var img = body.appendImage(blob);
  var w = img.getWidth(), h = img.getHeight();
  if (w > LARGHEZZA_IMMAGINI) { img.setWidth(LARGHEZZA_IMMAGINI); img.setHeight(Math.round(h * LARGHEZZA_IMMAGINI / w)); }
}

function piccolo(p) {
  p.editAsText().setFontSize(9).setForegroundColor('#808080');
  return p;
}

function quando(ts) {
  return Utilities.formatDate(new Date(ts || 0), 'Europe/Rome', 'dd/MM/yyyy HH:mm');
}

// Il testo della nota (HTML dell'app: a capo, grassetto, disegni, foto) diviso in blocchi.
// { tipo: 'testo', pezzi: [{ testo, grassetto }] } · { tipo: 'vuota' } · { tipo: 'disegno', dati } · { tipo: 'foto', id }
function blocchiDaHtml(html) {
  var blocchi = [], pezzi = [], grassetto = 0;
  function chiudi() { if (pezzi.length) { blocchi.push({ tipo: 'testo', pezzi: pezzi }); pezzi = []; } }
  var re = /<(\/?)([a-zA-Z]+)([^>]*)>|([^<]+)/g, m;
  while ((m = re.exec(String(html || '')))) {
    if (m[4] !== undefined) {
      var t = decodifica(m[4]);
      if (t) pezzi.push({ testo: t, grassetto: grassetto > 0 });
      continue;
    }
    var chiusura = m[1] === '/', tag = m[2].toLowerCase(), att = m[3];
    if (tag === 'b' || tag === 'strong') grassetto = Math.max(0, grassetto + (chiusura ? -1 : 1));
    else if (tag === 'div' || tag === 'p') chiudi();
    else if (tag === 'br') { if (!pezzi.length) blocchi.push({ tipo: 'vuota' }); chiudi(); }
    else if (tag === 'img') {
      chiudi();
      var foto = /data-foto="([^"]+)"/.exec(att);
      var dis = /data-disegno="([^"]+)"/.exec(att);
      var src = /src="data:image\/png;base64,([^"]+)"/.exec(att);
      if (foto) blocchi.push({ tipo: 'foto', id: foto[1] });
      else if (dis && src) blocchi.push({ tipo: 'disegno', dati: src[1] });
    }
  }
  chiudi();
  return blocchi;
}

function decodifica(s) {
  return s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
}

// ---- Rapportini in economia ----------------------------------------------------
// Copia il modello, ci scrive i dati e le firme, salva il PDF nella cartella "Rapportini economia" e butta la copia.
// Rimandando lo stesso rapportino (stesso id), il PDF di prima va nel cestino: resta solo l'ultimo.

function creaRapportino(d) {
  if (typeof d.id !== 'string' || !d.id || !d.campi || typeof d.campi !== 'object') return { ok: false, errore: 'Rapportino incompleto' };
  var nome = String(d.nomeFile || 'Rapportino.pdf').replace(/[\\/:*?"<>|]+/g, ' ').trim();
  if (!/\.pdf$/i.test(nome)) nome += '.pdf';
  var modello = trovaModello();
  if (!modello) return { ok: false, errore: 'Manca il modello: su Drive serve il Documento Google «' + NOME_MODELLO + '».' };
  var cartella = trovaCartellaNome(CARTELLA_RAPPORTINI);
  var copia = modello.makeCopy('(in preparazione) ' + nome, cartella);
  try {
    var doc = DocumentApp.openById(copia.getId());
    var body = doc.getBody();
    celleSenzaMargini(body);
    Object.keys(d.campi).forEach(function (k) {
      if (/^[a-zA-Z0-9]+$/.test(k)) sostituisci(body, k, String(d.campi[k] == null ? '' : d.campi[k]));
    });
    var f = d.firme || {};
    firma(body, 'firmaC', f.compilatore);
    firma(body, 'firmaK', f.cliente);
    var resto, giri = 0; // segnaposto rimasti senza dato: spariscono
    while ((resto = body.findText('\\{[a-zA-Z0-9]+\\}')) && giri++ < 500) cancella(resto);
    doc.saveAndClose();
    var pdf = copia.getAs('application/pdf').setName(nome);
    var segno = 'rapportino ' + d.id;
    var it = cartella.getFiles();
    while (it.hasNext()) {
      var vecchio = it.next();
      if (vecchio.getDescription() === segno && !vecchio.isTrashed()) vecchio.setTrashed(true);
    }
    var file = cartella.createFile(pdf);
    file.setDescription(segno);
    return { ok: true, nome: nome, url: file.getUrl() };
  } finally {
    copia.setTrashed(true);
  }
}

function trovaCartellaNome(nome) {
  var trovate = DriveApp.getFoldersByName(nome);
  return trovate.hasNext() ? trovate.next() : DriveApp.createFolder(nome);
}

// Il modello può stare ovunque nel Drive: si prende il più recente con quel nome.
function trovaModello() {
  var it = DriveApp.getFilesByName(NOME_MODELLO), migliore = null;
  while (it.hasNext()) {
    var f = it.next();
    if (f.getMimeType() !== MimeType.GOOGLE_DOCS || f.isTrashed()) continue;
    if (!migliore || f.getLastUpdated() > migliore.getLastUpdated()) migliore = f;
  }
  return migliore;
}

// Le caselle senza spazio sopra e sotto: le righe restano alte come sul foglio e la pagina 1 non sfora.
function celleSenzaMargini(body) {
  body.getTables().forEach(function (t) {
    for (var r = 0; r < t.getNumRows(); r++) {
      var riga = t.getRow(r);
      for (var c = 0; c < riga.getNumCells(); c++) riga.getCell(c).setPaddingTop(0).setPaddingBottom(0);
    }
  });
}

// Toglie il testo trovato (lasciando il resto del paragrafo, per esempio i puntini della descrizione).
function cancella(trovato) {
  var t = trovato.getElement().asText();
  t.deleteText(trovato.getStartOffset(), trovato.getEndOffsetInclusive());
  return { testo: t, da: trovato.getStartOffset() };
}

// Mette il valore al posto del segnaposto, con lo stesso carattere del segnaposto (misura, colore…):
// gli attributi si leggono prima di cancellarlo e si rimettono sul testo nuovo.
// Grassetto, corsivo e sottolineato sempre spenti: i dati scritti sul foglio sono testo normale
// (Google trascinava sulla prima riga della descrizione lo stile dell'intestazione sopra).
function sostituisci(body, nome, valore) {
  var trovato, volte = 0;
  while ((trovato = body.findText('\\{' + nome + '\\}')) && volte++ < 5) {
    var t = trovato.getElement().asText();
    var attributi = {}, letti = t.getAttributes(trovato.getStartOffset());
    Object.keys(letti).forEach(function (k) { if (letti[k] !== null && letti[k] !== undefined) attributi[k] = letti[k]; });
    attributi[DocumentApp.Attribute.BOLD] = false;
    attributi[DocumentApp.Attribute.ITALIC] = false;
    attributi[DocumentApp.Attribute.UNDERLINE] = false;
    var dove = cancella(trovato);
    if (valore) {
      dove.testo.insertText(dove.da, valore);
      dove.testo.setAttributes(dove.da, dove.da + valore.length - 1, attributi);
    }
  }
}

// La firma (PNG in base64) al posto del suo segnaposto, alta circa 1,8 cm.
function firma(body, nome, base64) {
  var trovato = body.findText('\\{' + nome + '\\}');
  if (!trovato) return;
  var t = trovato.getElement().asText();
  cancella(trovato);
  if (!base64) return;
  var img = t.getParent().asParagraph().appendInlineImage(Utilities.newBlob(Utilities.base64Decode(base64), 'image/png', nome + '.png'));
  var w = img.getWidth(), h = img.getHeight(), alta = 50;
  img.setHeight(alta);
  img.setWidth(Math.round(w * alta / h));
  if (img.getWidth() > 200) { img.setWidth(200); img.setHeight(Math.round(h * 200 / w)); }
}

// Da lanciare dall'editor (pulsante ▶ Esegui) la prima volta e dopo ogni aggiornamento dello script:
// fa chiedere a Google i permessi che servono (Drive e Documenti).
function autorizza() {
  trovaCartella();
}
