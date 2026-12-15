// Note — archivio sul telefono (IndexedDB).
// Le note restano solo qui; la copia di sicurezza su Google Drive arriva con la tappa 5.
(function (radice) {
  'use strict';

  var NOME_DB = 'note';
  // 2 = aggiunto il deposito delle foto; 3 = i rapportini in economia (le note già scritte restano dove sono).
  var VERSIONE_DB = 3;
  // Depositi creati già adesso, anche se note lunghe e cartelle arrivano con la tappa 2:
  // così non serve cambiare la struttura dell'archivio più avanti.
  var DEPOSITI = ['rapide', 'lunghe', 'cartelle', 'impostazioni', 'foto', 'rapportini'];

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
        // Se è il telefono a chiuderla (per esempio dati cancellati dalle impostazioni), alla prossima operazione si riapre.
        db.onclose = function () { aperto = null; };
        ok(db);
      };
      richiesta.onerror = function () { aperto = null; ko(richiesta.error); };
      // Una finestra vecchia dell'app tiene aperto l'archivio: si aspetta che lo chiuda (lo fa da sola, vedi onversionchange).
      richiesta.onblocked = function () { console.warn('Archivio in attesa: un\'altra finestra dell\'app lo sta usando'); };
    });
    return aperto;
  }

  function operazione(deposito, modo, fai, giaRiprovato) {
    return apri().then(function (db) {
      return new Promise(function (ok, ko) {
        var tx;
        try { tx = db.transaction(deposito, modo); } catch (e) {
          // Connessione chiusa nel frattempo: si riapre e si riprova una volta.
          if (e && e.name === 'InvalidStateError' && !giaRiprovato) {
            aperto = null;
            ok(operazione(deposito, modo, fai, true));
            return;
          }
          ko(e);
          return;
        }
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
    uno: function (deposito, id) { return operazione(deposito, 'readonly', function (s) { return s.get(id); }); },
    tutte: function (deposito) { return operazione(deposito, 'readonly', function (s) { return s.getAll(); }); },
    salva: function (deposito, oggetto) { return operazione(deposito, 'readwrite', function (s) { return s.put(oggetto); }); },
    elimina: function (deposito, id) { return operazione(deposito, 'readwrite', function (s) { return s.delete(id); }); },

    // Ripristino da una copia: svuota note, cartelle e foto e ci mette quelle della copia,
    // tutto in un'unica operazione: se qualcosa va storto non cambia niente.
    // contenuto = { rapide, lunghe, cartelle, foto } con le foto già pronte ({ id, immagine: Blob }).
    ripristina: function (contenuto) {
      var nomi = ['rapide', 'lunghe', 'cartelle', 'foto', 'rapportini'];
      return apri().then(function (db) {
        return new Promise(function (ok, ko) {
          var tx = db.transaction(nomi, 'readwrite');
          nomi.forEach(function (nome) {
            var s = tx.objectStore(nome);
            s.clear();
            (contenuto[nome] || []).forEach(function (x) { s.put(x); });
          });
          tx.oncomplete = function () { ok(); };
          tx.onerror = function () { ko(tx.error); };
          tx.onabort = function () { ko(tx.error || new Error('Ripristino annullato')); };
        });
      });
    }
  };

  radice.Archivio = Archivio;
})(self);
