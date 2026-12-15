// Essai jetable : journaliser le texte réel que renvoie getPlainBody() pour des
// mails de transporteurs et d'Amazon, corbeille comprise. Sert à écrire les
// fixtures sur le vrai texte, pas sur celui d'un connecteur. Lecture seule :
// n'écrit, n'envoie, ne supprime rien.
function extraireMailsTransporteurs() {
  journaliser_('in:anywhere newer_than:60d (from:chronopost.fr OR from:fedex.com OR from:pickup.fr OR from:mondialrelay.fr)', 12);
}

// Un exemplaire par type de mail Amazon (le début du sujet suffit à les distinguer).
function extraireMailsAmazon() {
  journaliser_('in:anywhere newer_than:90d from:amazon.fr', 14);
}

function journaliser_(requete, max) {
  var fils = GmailApp.search(requete, 0, 60);
  var vus = {};
  var nb = 0;
  for (var i = 0; i < fils.length && nb < max; i++) {
    var msgs = fils[i].getMessages();
    for (var j = 0; j < msgs.length && nb < max; j++) {
      var m = msgs[j];
      // Un seul exemplaire par modèle : expéditeur + 14 premiers caractères du sujet.
      var modele = m.getFrom() + '|' + m.getSubject().slice(0, 14).replace(/\d+/g, '#');
      if (vus[modele]) continue;
      vus[modele] = true;
      nb++;
      Logger.log('=== MAIL ' + nb + ' ===\nDe: ' + m.getFrom() + '\nObjet: ' + masquer_(m.getSubject()) +
        '\nJour: ' + Utilities.formatDate(m.getDate(), 'Europe/Paris', 'yyyy-MM-dd') +
        '\n\n' + masquer_(m.getPlainBody()).slice(0, 3500));
    }
  }
  Logger.log('Fini : ' + nb + ' mails.');
}

// Masquage de base. Les noms propres et adresses postales ne sont PAS tous
// détectés : relis le journal avant de le coller. Les n° de commande Amazon
// sont remplacés par un n° factice du même format.
function masquer_(t) {
  return String(t)
    .replace(/https?:\/\/\S+/g, '[lien]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[mail]')
    .replace(/(\+33|0)[\s.]?[1-9]([\s.]?\d{2}){4}/g, '[tel]')
    .replace(/(code[^\d\n]{0,40})[A-Za-z0-9]{4,12}/gi, '$1[code]')
    .replace(/\d{3}-\d{7}-\d{7}/g, '123-4567890-1234567')
    .replace(/Massarutto[- ]Pouech|Massarutto/gi, 'Dupont')
    .replace(/Antoni/gi, 'Jean');
}
