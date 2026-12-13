// Note — copie di sicurezza su Google Drive.
// Questo script riceve dall'app la copia di tutte le note e la salva come file nella cartella "Note - copie"
// del Drive di chi lo pubblica (l'account personale). L'app manda una copia al giorno: lo script tiene le ultime 14
// (due settimane), le più vecchie vanno nel cestino di Drive.
// Non legge e non restituisce mai le note: chi conosce l'indirizzo può solo aggiungere una copia.
// Come pubblicarlo: vedi Copia-su-Drive.md nella cartella dell'app.

var CARTELLA = 'Note - copie';
var DA_TENERE = 14;

// L'app manda la copia qui (POST, testo JSON).
function doPost(e) {
  try {
    var testo = e && e.postData ? e.postData.contents : '';
    var dati = JSON.parse(testo);
    if (!dati || dati.app !== 'note' || !Array.isArray(dati.rapide) || !Array.isArray(dati.lunghe)) {
      return risposta({ ok: false, errore: 'Non è una copia delle note' });
    }
    var cartella = trovaCartella();
    var nome = 'Note ' + Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd HH.mm') + '.json';
    cartella.createFile(Utilities.newBlob(testo, 'application/json', nome));
    togliVecchie(cartella);
    return risposta({ ok: true, nome: nome });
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

function togliVecchie(cartella) {
  var file = [];
  var it = cartella.getFiles();
  while (it.hasNext()) file.push(it.next());
  file.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  file.slice(DA_TENERE).forEach(function (f) { f.setTrashed(true); });
}

function risposta(oggetto) {
  return ContentService.createTextOutput(JSON.stringify(oggetto)).setMimeType(ContentService.MimeType.JSON);
}

// Da lanciare una volta dall'editor (pulsante ▶ Esegui) per dare il permesso di usare Drive.
function autorizza() {
  trovaCartella();
}
