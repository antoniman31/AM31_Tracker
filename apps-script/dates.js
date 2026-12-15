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

if (typeof module !== 'undefined') module.exports = { ajouterJours: ajouterJours };
