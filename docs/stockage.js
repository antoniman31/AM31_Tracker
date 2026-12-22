// Les colis vivent dans IndexedDB : localStorage est une petite réserve partagée avec les autres
// applis de la même adresse (antoniman31.github.io), et elle peut être pleine sans que les colis y soient pour rien.
(function (racine) {
  'use strict';
  var base = null;

  function ouvrir() {
    if (!base) {
      base = new Promise(function (ok, ko) {
        var demande = indexedDB.open('am31-tracker', 1);
        demande.onupgradeneeded = function () { demande.result.createObjectStore('donnees'); };
        demande.onsuccess = function () { ok(demande.result); };
        demande.onerror = function () { ko(demande.error); };
      });
    }
    return base;
  }

  // La réponse n'est rendue qu'à la fin de la transaction : une écriture « réussie » est alors sur le disque.
  function faire(mode, action) {
    return ouvrir().then(function (db) {
      return new Promise(function (ok, ko) {
        var t = db.transaction('donnees', mode);
        var demande = action(t.objectStore('donnees'));
        t.oncomplete = function () { ok(demande.result); };
        t.onabort = t.onerror = function () { ko(t.error); };
      });
    });
  }

  racine.Stockage = {
    lire: function () { return faire('readonly', function (s) { return s.get('colis'); }).then(function (v) { return v === undefined ? null : v; }); },
    ecrire: function (texte) { return faire('readwrite', function (s) { return s.put(texte, 'colis'); }); }
  };
})(this);
