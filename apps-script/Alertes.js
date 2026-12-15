// Alerte « mails non reconnus » (lot 1) : 3 mails d'un même expéditeur en 24 h laissent penser qu'un
// parseur est cassé (format changé). Fonction pure : horodatages en millisecondes, pas de fuseau.
var SEUIL_NON_RECONNUS_ = 3;
var FENETRE_ALERTE_MS_ = 24 * 3600 * 1000;

// nonReconnus : [{ expediteur, ms }] ; alertes : { expediteur: ms de la dernière alerte }.
// Retourne { aAlerter: [{ expediteur, nb }], alertes } (nouvel objet, l'entrée n'est pas modifiée).
function expediteursAAlerter(nonReconnus, maintenantMs, alertes) {
  var compte = {};
  nonReconnus.forEach(function (n) {
    if (n.ms > maintenantMs - FENETRE_ALERTE_MS_ && n.ms <= maintenantMs) compte[n.expediteur] = (compte[n.expediteur] || 0) + 1;
  });
  var nouvelles = {}, aAlerter = [];
  Object.keys(alertes).forEach(function (k) { nouvelles[k] = alertes[k]; });
  Object.keys(compte).sort().forEach(function (exp) {
    var derniere = alertes[exp];
    var dejaAlerte = derniere !== undefined && maintenantMs - derniere < FENETRE_ALERTE_MS_;
    if (compte[exp] >= SEUIL_NON_RECONNUS_ && !dejaAlerte) {
      aAlerter.push({ expediteur: exp, nb: compte[exp] });
      nouvelles[exp] = maintenantMs;
    }
  });
  return { aAlerter: aAlerter, alertes: nouvelles };
}

if (typeof module !== 'undefined') module.exports = { expediteursAAlerter: expediteursAAlerter };
