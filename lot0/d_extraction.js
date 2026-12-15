// Essai jetable (lot 3, préparation) : journaliser le texte réel que renvoie
// getPlainBody() pour quelques mails de transporteurs, y compris ceux de la
// corbeille. Sert à écrire les fixtures des parseurs sur le vrai texte, pas sur
// celui d'un connecteur. Lecture seule : n'écrit, n'envoie, ne supprime rien.
function extraireMailsTransporteurs() {
  var requete = 'in:anywhere newer_than:60d (from:chronopost.fr OR from:fedex.com OR from:pickup.fr OR from:mondialrelay.fr)';
  var fils = GmailApp.search(requete, 0, 40);
  var vus = {};
  var nb = 0;
  for (var i = 0; i < fils.length && nb < 12; i++) {
    var msgs = fils[i].getMessages();
    for (var j = 0; j < msgs.length && nb < 12; j++) {
      var m = msgs[j];
      // Un seul exemplaire par modèle de sujet (les chiffres sont neutralisés).
      var modele = m.getFrom() + '|' + m.getSubject().replace(/[A-Z0-9]{8,}|\d+/g, '#');
      if (vus[modele]) continue;
      vus[modele] = true;
      nb++;
      Logger.log('=== MAIL ' + nb + ' ===\nDe: ' + m.getFrom() + '\nObjet: ' + masquer_(m.getSubject()) +
        '\nJour: ' + Utilities.formatDate(m.getDate(), 'Europe/Paris', 'yyyy-MM-dd') +
        '\n\n' + masquer_(m.getPlainBody()).slice(0, 2500));
    }
  }
  Logger.log('Fini : ' + nb + ' mails.');
}

// Masquage de base : adresses, téléphones, liens et codes. Les noms et adresses
// postales ne sont PAS détectés : relis le journal avant de me le coller.
function masquer_(t) {
  return String(t)
    .replace(/https?:\/\/\S+/g, '[lien]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[mail]')
    .replace(/(\+33|0)[\s.]?[1-9]([\s.]?\d{2}){4}/g, '[tel]')
    .replace(/(code[^\d\n]{0,40})\d{4,8}/gi, '$1[code]');
}
