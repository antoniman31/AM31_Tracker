// Lecture de Gmail (lot 1). Colle Apps Script. `in:anywhere` inclut la corbeille et le spam (aide
// Gmail 7190, vérifié au lot 0). Les corps ne sont lus que pour les mails pas encore traités :
// un passage sans nouveauté reste très court.
var FILS_PAR_PASSAGE_ = 50;

// dejaTraites : { idMessage: true }. Retourne au plus `max` mails, du plus ancien au plus récent.
function lireNouveauxMails_(dejaTraites, fenetreJours, max) {
  var fils = GmailApp.search('in:anywhere newer_than:' + fenetreJours + 'd from:amazon.fr', 0, FILS_PAR_PASSAGE_);
  var nouveaux = [];
  fils.forEach(function (f) {
    f.getMessages().forEach(function (m) {
      if (!dejaTraites[m.getId()]) nouveaux.push(m);
    });
  });
  nouveaux.sort(function (a, b) { return a.getDate().getTime() - b.getDate().getTime(); });
  return nouveaux.slice(0, max).map(function (m) {
    return { id: m.getId(), from: m.getFrom(), subject: m.getSubject(), ms: m.getDate().getTime(), body: m.getPlainBody() };
  });
}

function adresseDe_(from) {
  var m = /<([^<>]+)>\s*$/.exec(from);
  return (m ? m[1] : from).trim().toLowerCase();
}
