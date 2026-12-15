// Lot 0 (c) : temps d'un passage sur 60 jours. Ne lit que sujet et taille du corps ;
// aucun contenu de mail n'est loggé ni gardé.
function essaiTemps() {
  var debut = Date.now();
  var t0 = Date.now();
  var fils = GmailApp.search('in:anywhere ' + EXPEDITEURS + ' newer_than:60d', 0, 500);
  var tRecherche = Date.now() - t0;

  var t1 = Date.now();
  var nbMsg = 0, octets = 0, limite = 60 * 1000; // arrêt à 60 s pour ne pas dépasser le quota
  for (var i = 0; i < fils.length && Date.now() - debut < limite; i++) {
    var msgs = fils[i].getMessages();
    for (var j = 0; j < msgs.length; j++) {
      octets += msgs[j].getPlainBody().length;
      nbMsg++;
    }
  }
  var tLecture = Date.now() - t1;
  console.log('fils=' + fils.length + ' messages lus=' + nbMsg + ' octets=' + octets);
  console.log('recherche=' + tRecherche + ' ms, lecture=' + tLecture + ' ms, par message=' + (nbMsg ? Math.round(tLecture / nbMsg) : 0) + ' ms');
  console.log('lecture complète=' + (Date.now() - debut < limite));
}

// Passage « rien de neuf » : une recherche sur la dernière heure (cible < 5 s).
function essaiPassageVide() {
  var t0 = Date.now();
  var n = GmailApp.search('in:anywhere ' + EXPEDITEURS + ' newer_than:1h', 0, 50).length;
  console.log('fils=' + n + ' en ' + (Date.now() - t0) + ' ms');
}
