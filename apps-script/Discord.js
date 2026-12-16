// Formatage des messages Discord (lot 1) : une ligne courte par colis. Fonctions pures ;
// l'envoi (UrlFetchApp) est dans Code.js. Texte seulement : pas d'emoji, pas de lien (la PWA arrive au lot 6).

var LIBELLES_STATUT_ = { commande: 'commandé', expedie: 'expédié', en_livraison: 'en livraison',
  tentative_echouee: 'tentative de livraison échouée', a_retirer: 'à retirer',
  retrait_impossible: 'retrait impossible', livre: 'livré', annule: 'annulé' };
var LONGUEUR_TITRE_MAX_ = 45;

// « 2026-12-08 » → « 08/12 » (année omise si c'est celle du jour de référence).
function dateCourte_(iso, jourRef) {
  var p = iso.split('-'), court = p[2] + '/' + p[1];
  return (jourRef && p[0] === jourRef.slice(0, 4)) ? court : court + '/' + p[0];
}

function titreCourt_(t) {
  return t.length > LONGUEUR_TITRE_MAX_ ? t.slice(0, LONGUEUR_TITRE_MAX_ - 1) + '…' : t;
}

// n : notification renvoyée par planifierMail ; jourRef : jour courant (AAAA-MM-JJ, heure de Paris).
function formaterNotification(n, jourRef) {
  var autres = n.titres.length - 1;
  var titres = titreCourt_(n.titres[0]) + (autres > 0 ? ' et ' + autres + ' autre' + (autres > 1 ? 's' : '') : '');
  var partiel = n.titres.length < n.sur ? ' (' + n.titres.length + ' sur ' + n.sur + ')' : '';
  if (n.type === 'date_modifiee') {
    return 'Amazon : ' + titres + partiel + ', nouvelle date de livraison ' + dateCourte_(n.livraisonPrevue, jourRef);
  }
  var statut = (n.avant ? LIBELLES_STATUT_[n.avant] + ' → ' : '') + LIBELLES_STATUT_[n.statut];
  var detail = '';
  if (n.statut === 'en_livraison' && n.livraisonPrevue === jourRef) {
    detail = " (aujourd'hui" + (n.creneau ? ', ' + n.creneau : '') + ')';
  } else if ((n.statut === 'commande' || n.statut === 'expedie' || n.statut === 'en_livraison') && n.livraisonPrevue) {
    detail = ' (livraison prévue ' + dateCourte_(n.livraisonPrevue, jourRef) + ')';
  }
  return 'Amazon : ' + titres + partiel + ', ' + statut + detail;
}

function formaterAlerteNonReconnus(a) {
  return 'Alerte : ' + a.nb + ' mails non reconnus de ' + a.expediteur + ' en 24 h. Le parseur est peut-être cassé : '
    + "le texte brut est dans l'onglet « Non reconnus » de la Sheet.";
}

function formaterPremierPassage(nbMails, nbCommandes) {
  return 'Premier passage : ' + nbMails + ' mail(s) lu(s), ' + nbCommandes + ' commande(s) enregistrée(s). '
    + 'Les prochains changements seront notifiés ici.';
}

// Regroupe des lignes en messages de `max` caractères au plus (Discord refuse plus de 2000 caractères
// de contenu). Une ligne seule trop longue est coupée plutôt que perdue.
function grouperMessages(lignes, max) {
  var paquets = [], courant = '';
  lignes.forEach(function (l) {
    if (l.length > max) l = l.slice(0, max - 1) + '…';
    if (courant && courant.length + 1 + l.length > max) { paquets.push(courant); courant = ''; }
    courant = courant ? courant + '\n' + l : l;
  });
  if (courant) paquets.push(courant);
  return paquets;
}

if (typeof module !== 'undefined') module.exports = { formaterNotification: formaterNotification, formaterAlerteNonReconnus: formaterAlerteNonReconnus, grouperMessages: grouperMessages, formaterPremierPassage: formaterPremierPassage };
