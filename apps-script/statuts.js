// Règles de statut d'un colis. Fonction pure : aucun appel Apps Script, testable sous Node.
// Pourquoi une suite linéaire : les mails arrivent parfois en désordre (un « expédié »
// tardif après « livré ») ; l'état ne doit jamais reculer, mais l'événement reste historisé
// par l'appelant.

// Rang de chaque statut dans la progression. « annule » est géré à part (état final).
var RANG_STATUT = {
  commande: 0,
  expedie: 1,
  en_livraison: 2,
  tentative_echouee: 3,
  a_retirer: 4,
  retrait_impossible: 5,
  livre: 6
};
var STATUT_ANNULE = 'annule';

function statutConnu_(s) {
  return s === STATUT_ANNULE || Object.prototype.hasOwnProperty.call(RANG_STATUT, s);
}

// Retourne { statut, change } : le statut à garder et s'il a changé (donc s'il faut notifier).
function appliquer(actuel, evenement) {
  // Une valeur inconnue est une erreur de parseur ou de Sheet : on le dit au lieu de deviner.
  if (!statutConnu_(evenement)) throw new Error('statut inconnu : ' + evenement);
  if (actuel === null || actuel === undefined) return { statut: evenement, change: true };
  if (!statutConnu_(actuel)) throw new Error('statut inconnu : ' + actuel);

  if (actuel === STATUT_ANNULE || actuel === 'livre') return { statut: actuel, change: false };
  if (evenement === STATUT_ANNULE) return { statut: STATUT_ANNULE, change: true };
  if (evenement === actuel) return { statut: actuel, change: false };

  // Exception : après un échec de livraison, une nouvelle tentative remet « en livraison ».
  if (actuel === 'tentative_echouee' && evenement === 'en_livraison') {
    return { statut: evenement, change: true };
  }
  if (RANG_STATUT[evenement] > RANG_STATUT[actuel]) return { statut: evenement, change: true };
  return { statut: actuel, change: false };
}

if (typeof module !== 'undefined') module.exports = { appliquer: appliquer, RANG_STATUT: RANG_STATUT };
