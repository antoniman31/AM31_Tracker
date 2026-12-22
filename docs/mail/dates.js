// Calcul de jours sur des dates « AAAA-MM-JJ » : pur, sans fuseau horaire.
// Pourquoi : le jour de réception est calculé en heure de Paris par l'appelant
// (Utilities.formatDate) ; ici on ne fait que de l'arithmétique de calendrier,
// donc aucun décalage possible lors des changements d'heure.
function ajouterJours(jourISO, n) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(jourISO);
  if (!m) throw new Error('jour invalide : ' + jourISO);
  var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
  return d.toISOString().slice(0, 10);
}

var JOURS_SEMAINE_ = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
var MOIS_FR_ = { 'janvier': 1, 'février': 2, 'fevrier': 2, 'mars': 3, 'avril': 4, 'mai': 5, 'juin': 6,
  'juillet': 7, 'août': 8, 'aout': 8, 'septembre': 9, 'octobre': 10, 'novembre': 11, 'décembre': 12, 'decembre': 12 };

// Prochain jour de la semaine donné, strictement après jourISO.
// Hypothèse (à confirmer sur un mail réel) : si le mail est reçu le jour même, c'est la semaine suivante.
function prochainJourSemaine(jourISO, nomJour) {
  var cible = JOURS_SEMAINE_.indexOf(nomJour.toLowerCase());
  if (cible === -1) throw new Error('jour de semaine inconnu : ' + nomJour);
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(jourISO);
  if (!m) throw new Error('jour invalide : ' + jourISO);
  var courant = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
  var ecart = (cible - courant + 7) % 7;
  return ajouterJours(jourISO, ecart === 0 ? 7 : ecart);
}

// « 5 novembre » sans année : l'année du jour de réception, ou la suivante si la date serait passée.
// Retourne null si le jour n'existe pas dans le mois ou si le mois est inconnu.
function jourMoisVersISO(jourReception, jour, nomMois) {
  var mois = MOIS_FR_[nomMois.toLowerCase()];
  if (!mois) return null;
  var annee = +jourReception.slice(0, 4);
  for (var i = 0; i < 2; i++, annee++) {
    var d = new Date(Date.UTC(annee, mois - 1, +jour));
    if (d.getUTCMonth() !== mois - 1) return null; // ex. 31 novembre
    var iso = d.toISOString().slice(0, 10);
    if (iso >= jourReception) return iso;
  }
  return null;
}

// Nom du jour de la semaine d'un jour AAAA-MM-JJ (pour vérifier la cohérence d'un mail).
function nomJourSemaine(jourISO) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(jourISO);
  if (!m) throw new Error('jour invalide : ' + jourISO);
  return JOURS_SEMAINE_[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
}

// « 18 février 2027 » avec année : null si le mois est inconnu ou le jour inexistant.
function jourMoisAnneeVersISO(jour, nomMois, annee) {
  var mois = MOIS_FR_[nomMois.toLowerCase()];
  if (!mois) return null;
  var d = new Date(Date.UTC(+annee, mois - 1, +jour));
  if (d.getUTCMonth() !== mois - 1) return null;
  return d.toISOString().slice(0, 10);
}

// Jour calendaire (AAAA-MM-JJ) à Paris pour un instant en ms UTC. Heure d'été : du dernier dimanche
// de mars 01:00 UTC au dernier dimanche d'octobre 01:00 UTC (règle de l'Union européenne).
function dernierDimancheUTC_(annee, mois) {
  var dernierJour = new Date(Date.UTC(annee, mois + 1, 0));
  return dernierJour.getUTCDate() - dernierJour.getUTCDay();
}

function jourParis(ms) {
  var annee = new Date(ms).getUTCFullYear();
  var debutEte = Date.UTC(annee, 2, dernierDimancheUTC_(annee, 2), 1);
  var finEte = Date.UTC(annee, 9, dernierDimancheUTC_(annee, 9), 1);
  var decalage = (ms >= debutEte && ms < finEte) ? 2 : 1;
  return new Date(ms + decalage * 3600000).toISOString().slice(0, 10);
}

if (typeof module !== 'undefined') {
  module.exports = { ajouterJours: ajouterJours, prochainJourSemaine: prochainJourSemaine, jourMoisVersISO: jourMoisVersISO,
    nomJourSemaine: nomJourSemaine, jourMoisAnneeVersISO: jourMoisAnneeVersISO, jourParis: jourParis };
}
