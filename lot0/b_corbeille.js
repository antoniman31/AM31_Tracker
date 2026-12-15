// Lot 0 (b) : GmailApp.search voit-il la corbeille ? Ne logge que des compteurs.
var EXPEDITEURS = 'from:(amazon.fr OR chronopost.fr OR pickup.fr OR mondialrelay.fr OR paack.co OR fedex.com OR fnac.com OR aliexpress.com OR ebay.fr OR ebay.com)';

function compter_(q) {
  var t0 = Date.now();
  var n = GmailApp.search(q, 0, 500).length; // plafonné à 500 fils
  console.log(n + ' fil(s) en ' + (Date.now() - t0) + ' ms : ' + q);
}

function essaiCorbeille() {
  compter_('in:trash newer_than:30d');
  compter_('in:trash ' + EXPEDITEURS);
  compter_('in:anywhere ' + EXPEDITEURS + ' newer_than:30d');
  compter_(EXPEDITEURS + ' newer_than:30d');          // sans corbeille, pour comparer
  compter_('in:trash in:spam ' + EXPEDITEURS);        // contrôle : syntaxe combinée
}
