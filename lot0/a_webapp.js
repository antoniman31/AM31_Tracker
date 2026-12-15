// Lot 0 (a) : web app d'essai. Le jeton est dans les propriétés du script
// (clé TOKEN_LOT0), jamais dans le code. Aucune donnée réelle renvoyée.
function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var attendu = PropertiesService.getScriptProperties().getProperty('TOKEN_LOT0');
  var recu = e && e.parameter ? e.parameter.t : '';
  // Refus par défaut : sans jeton configuré ou sans jeton reçu, on refuse.
  if (!attendu || recu !== attendu) return jsonOut_({ ok: false, erreur: 'refus' });
  return jsonOut_({ ok: true, heure: Utilities.formatDate(new Date(), 'Europe/Paris', "yyyy-MM-dd'T'HH:mm:ssXXX") });
}

// Pour tester un POST text/plain (évite en principe le preflight CORS).
function doPost(e) {
  var attendu = PropertiesService.getScriptProperties().getProperty('TOKEN_LOT0');
  var recu = e && e.parameter ? e.parameter.t : '';
  if (!attendu || recu !== attendu) return jsonOut_({ ok: false, erreur: 'refus' });
  return jsonOut_({ ok: true, methode: 'POST', longueur: (e.postData && e.postData.contents || '').length });
}

// À lancer une fois à la main : crée un jeton aléatoire, l'écrit dans les propriétés.
// Le jeton est lu dans Projet > Paramètres > Propriétés du script (jamais dans les logs).
function creerJeton() {
  var j = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('TOKEN_LOT0', j);
  console.log('Jeton créé (longueur ' + j.length + '). Lis-le dans les propriétés du script.');
}
