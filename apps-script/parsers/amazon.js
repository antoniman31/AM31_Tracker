// Parseur des mails Amazon.fr. Fonction pure : entrée { from, subject, jourReception, body },
// sortie un objet décrivant le mail. Aucun appel Apps Script.
// Lot 1 : « Commandé » et « Expédié » gérés ; les autres types arrivent avec leurs mails réels.

// En Node on importe ; dans Apps Script, ajouterJours est une fonction globale de dates.js.
var datesAmazon_ = (typeof module !== 'undefined') ? require('../dates.js')
  : { ajouterJours: ajouterJours, prochainJourSemaine: prochainJourSemaine, jourMoisVersISO: jourMoisVersISO };

// Anti-usurpation : domaine exact amazon.fr ET adresse listée (§5.2).
var AMAZON_ADRESSES_ = ['confirmation-commande', 'order-update', 'shipment-tracking', 'no-reply'];

function adresseExpediteurAmazonValide_(from) {
  var m = /<([^<>]+)>\s*$/.exec(from) || [null, from.trim()];
  var parts = m[1].toLowerCase().split('@');
  return parts.length === 2 && parts[1] === 'amazon.fr' && AMAZON_ADRESSES_.indexOf(parts[0]) !== -1;
}

// Début de la liste d'articles : « Consulter ou modifier… » (Commandé), « Suivez le colis » (Expédié).
function debutArticles_(lignes) {
  for (var i = 0; i < lignes.length; i++) {
    if (/^(Consulter ou modifier cette commande|Suivez le colis)/.test(lignes[i])) return i;
  }
  return -1;
}

function articles_(lignes, debut) {
  if (debut === -1) return [];
  var fin = lignes.length, i;
  // Fin : le total, ou le bloc de suggestions (« Articles enregistrés… », « Offres liées… »).
  for (i = debut + 1; i < lignes.length; i++) {
    if (/^Total\b/.test(lignes[i]) || /^(Articles enregistrés|Offres liées)/.test(lignes[i])) { fin = i; break; }
  }
  var articles = [], attenduTitre = true;
  for (i = debut + 1; i < fin; i++) {
    var l = lignes[i];
    if (!l) continue;
    if (/^(Vendu par|État\s*:|Quantité\s*:)/.test(l)) continue;
    // Une ligne de prix clôt un article : la suivante est le titre du suivant.
    if (/^[\d.,]+\s?€$/.test(l)) { attenduTitre = true; continue; }
    // Le titre apparaît deux fois (complet, puis tronqué) : seul le premier est gardé.
    if (attenduTitre) { articles.push(l); attenduTitre = false; }
  }
  return articles;
}

// Trois formes vues sur de vrais mails : « demain », « 5 novembre », « le mercredi ».
// Forme inconnue : pas de date devinée, on garde le texte brut pour le repérer.
function livraison_(lignesAvant, jourReception) {
  var texte = null, i, m;
  for (i = 0; i < lignesAvant.length && texte === null; i++) {
    m = /^(?:Livraison prévue|Arrive)\s+(.+)$/i.exec(lignesAvant[i]);
    if (m) texte = m[1].trim();
  }
  if (texte === null) return { prevue: null, brute: null };
  var t = texte.toLowerCase(), prevue = null;
  if (/^aujourd['’]hui$/.test(t)) prevue = datesAmazon_.ajouterJours(jourReception, 0);
  else if (t === 'demain') prevue = datesAmazon_.ajouterJours(jourReception, 1);
  else if ((m = /^(?:le\s+)?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/.exec(t))) {
    prevue = datesAmazon_.prochainJourSemaine(jourReception, m[1]);
  } else if ((m = /^(\d{1,2})(?:er)?\s+(\S+)$/.exec(t))) {
    prevue = datesAmazon_.jourMoisVersISO(jourReception, m[1], m[2]);
  }
  return { prevue: prevue, brute: texte };
}

function parseAmazon(mail) {
  if (!adresseExpediteurAmazonValide_(mail.from)) return { type: 'ignore', raison: 'expediteur' };
  var sujet = mail.subject.normalize('NFC');
  if (/^Command[ée]s?\s*:/i.test(sujet)) return parseSuivi_(mail, 'commande');
  if (/^Exp[ée]di[ée]s?\s*:/i.test(sujet)) return parseSuivi_(mail, 'expedie');
  return { type: 'non_reconnu', raison: 'objet' };
}

// « Commandé » et « Expédié » ont la même structure : n° de commande, date, liste d'articles.
// Le statut vient de l'objet, jamais de la frise (présente dans tous les mails).
function parseSuivi_(mail, type) {
  // Les caractères de direction (U+202A à U+202E, U+200E/F) peuvent précéder le numéro.
  var num = /N°\s*de commande[\s\u200e\u200f\u202a-\u202e]*(\d{3}-\d{7}-\d{7})/.exec(mail.body);
  // Pas de numéro : on ne devine pas, le mail compte comme non reconnu.
  if (!num) return { type: 'non_reconnu', raison: 'numero_commande_absent' };
  var lignes = mail.body.split(/\r?\n/).map(function (l) { return l.trim(); });
  var debut = debutArticles_(lignes);
  var liv = livraison_(debut === -1 ? lignes : lignes.slice(0, debut), mail.jourReception);
  return {
    type: type,
    statut: type,
    numeroCommande: num[1],
    articles: articles_(lignes, debut),
    livraisonPrevue: liv.prevue,
    livraisonBrute: liv.brute
  };
}

if (typeof module !== 'undefined') module.exports = { parseAmazon: parseAmazon };
