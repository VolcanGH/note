// Note — archivio sul telefono (IndexedDB).
// Le note restano solo qui; la copia di sicurezza su Google Drive arriva con la tappa 5.
(function (radice) {
  'use strict';

  var NOME_DB = 'note';
  var VERSIONE_DB = 1;
  // Depositi creati già adesso, anche se note lunghe e cartelle arrivano con la tappa 2:
  // così non serve cambiare la struttura dell'archivio più avanti.
  var DEPOSITI = ['rapide', 'lunghe', 'cartelle', 'impostazioni'];

  var aperto = null;

  function apri() {
    if (aperto) return aperto;
    aperto = new Promise(function (ok, ko) {
      var richiesta = indexedDB.open(NOME_DB, VERSIONE_DB);
      richiesta.onupgradeneeded = function () {
        var db = richiesta.result;
        DEPOSITI.forEach(function (nome) {
          if (!db.objectStoreNames.contains(nome)) db.createObjectStore(nome, { keyPath: 'id' });
        });
      };
      richiesta.onsuccess = function () {
        var db = richiesta.result;
        // Se un'altra scheda aggiorna l'archivio, questa si chiude e alla prossima operazione si riapre.
        db.onversionchange = function () { db.close(); aperto = null; };
        ok(db);
      };
      richiesta.onerror = function () { aperto = null; ko(richiesta.error); };
      richiesta.onblocked = function () { ko(new Error('Archivio bloccato da un\'altra finestra dell\'app')); };
    });
    return aperto;
  }

  function operazione(deposito, modo, fai) {
    return apri().then(function (db) {
      return new Promise(function (ok, ko) {
        var tx = db.transaction(deposito, modo);
        var risultato;
        var r = fai(tx.objectStore(deposito));
        if (r) r.onsuccess = function () { risultato = r.result; };
        tx.oncomplete = function () { ok(risultato); };
        tx.onerror = function () { ko(tx.error); };
        tx.onabort = function () { ko(tx.error || new Error('Operazione annullata')); };
      });
    });
  }

  var Archivio = {
    tutte: function (deposito) { return operazione(deposito, 'readonly', function (s) { return s.getAll(); }); },
    salva: function (deposito, oggetto) { return operazione(deposito, 'readwrite', function (s) { return s.put(oggetto); }); },
    elimina: function (deposito, id) { return operazione(deposito, 'readwrite', function (s) { return s.delete(id); }); }
  };

  radice.Archivio = Archivio;
})(self);
