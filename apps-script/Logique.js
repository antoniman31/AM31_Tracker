// Logique de mise à jour d'une commande à partir d'un mail analysé (lot 1). Fonction pure :
// aucun appel Apps Script, testable sous Node. L'appelant lit la commande dans la Sheet,
// appelle planifierMail, puis écrit ce qui est renvoyé (commande, événement) et envoie la notification.
// Modèle (décidé le 15/12/2026) : une ligne par commande, un statut par article, car les mails
// Amazon n'ont pas d'identifiant de colis. Limite connue : deux articles de même titre dans une
// commande sont fusionnés en un seul.

// En Node on importe ; dans Apps Script, appliquer et RANG_STATUT sont globaux (statuts.js).
// Résolu à l'appel et non au chargement : Apps Script charge les fichiers dans l'ordre de l'éditeur,
// un `var` lu au chargement verrait « undefined » si statuts.js vient après.
function statutsLogique_() {
  return (typeof module !== 'undefined') ? require('./statuts.js') : { appliquer: appliquer, RANG_STATUT: RANG_STATUT };
}

function normaliserTitre_(t) {
  return String(t).replace(/\s+/g, ' ').trim();
}

// Statut d'une commande = le moins avancé de ses articles non annulés ; tout annulé = annulé.
function statutCommande_(articles) {
  var rang = statutsLogique_().RANG_STATUT, restants = articles.filter(function (a) { return a.statut !== 'annule'; });
  if (!articles.length) return null;
  if (!restants.length) return 'annule';
  var min = restants[0].statut;
  restants.forEach(function (a) {
    if (!Object.prototype.hasOwnProperty.call(rang, a.statut)) throw new Error('statut inconnu : ' + a.statut);
    if (rang[a.statut] < rang[min]) min = a.statut;
  });
  return min;
}

function copierCommande_(commande, numero) {
  var c = commande ? JSON.parse(JSON.stringify(commande)) : {};
  c.marchand = c.marchand || 'Amazon';
  c.numeroCommande = c.numeroCommande || numero;
  c.articles = c.articles || [];
  ['livraisonPrevue', 'creneau', 'livreLe', 'statut'].forEach(function (k) { if (c[k] === undefined) c[k] = null; });
  return c;
}

// mail : sortie de parseAmazon ; commande : ligne existante ou null ; ctx : { jourReception, idMessage }.
// Retourne { action: 'ignorer' } | { action: 'non_reconnu', raison } |
//   { action: 'maj', commande, evenement, notification|null }.
function planifierMail(mail, commande, ctx) {
  if (mail.type === 'ignore') return { action: 'ignorer', raison: mail.raison || null };
  if (mail.type === 'non_reconnu') return { action: 'non_reconnu', raison: mail.raison || null };

  var c = copierCommande_(commande, mail.numeroCommande);
  var statutMail = mail.statut === undefined ? null : mail.statut;
  var titres = [];
  (mail.articles || []).forEach(function (t) {
    var n = normaliserTitre_(t);
    if (n && titres.indexOf(n) === -1) titres.push(n);
  });
  // Sans liste d'articles (annulation de toute la commande), le statut vaut pour toute la commande.
  if (!titres.length && statutMail) titres = c.articles.map(function (a) { return normaliserTitre_(a.titre); });

  var changes = [], avant = null, avantPris = false;
  titres.forEach(function (titre) {
    var art = null;
    c.articles.forEach(function (a) { if (!art && normaliserTitre_(a.titre) === titre) art = a; });
    if (!art) { art = { titre: titre, statut: null }; c.articles.push(art); }
    if (statutMail) {
      var r = statutsLogique_().appliquer(art.statut, statutMail);
      if (r.change) {
        changes.push(titre);
        if (!avantPris) { avant = art.statut; avantPris = true; } // statut d'avant du premier article changé
      }
      art.statut = r.statut;
    } else if (art.statut === null) {
      art.statut = 'commande'; // mise à jour de date sur un article jamais vu : au moins commandé
    }
  });
  c.statut = statutCommande_(c.articles);

  // Un mail ancien arrivé en retard (aucun article ne change) n'écrase ni la date ni le créneau.
  var dateAncienne = c.livraisonPrevue;
  if ((changes.length || mail.type === 'date_modifiee') && mail.livraisonPrevue) c.livraisonPrevue = mail.livraisonPrevue;
  if (changes.length && mail.creneau) c.creneau = mail.creneau;
  if (changes.length && mail.livreLe) c.livreLe = mail.livreLe;

  var notification = null;
  if (changes.length) {
    notification = { type: mail.type, statut: statutMail, avant: avant, titres: changes, sur: c.articles.length,
      livraisonPrevue: c.livraisonPrevue, creneau: mail.creneau || null, livreLe: mail.livreLe || null };
  } else if (mail.type === 'date_modifiee' && mail.livraisonPrevue && mail.livraisonPrevue !== dateAncienne) {
    notification = { type: 'date_modifiee', statut: null, avant: null, titres: titres, sur: c.articles.length,
      livraisonPrevue: c.livraisonPrevue, creneau: null, livreLe: null };
  }

  return {
    action: 'maj',
    commande: c,
    // L'événement est gardé même sans changement : l'historique montre les mails en désordre.
    evenement: { jour: ctx.jourReception, idMessage: ctx.idMessage, type: mail.type, statut: statutMail, nbArticles: titres.length },
    notification: notification
  };
}

if (typeof module !== 'undefined') module.exports = { planifierMail: planifierMail, statutCommande_: statutCommande_ };
