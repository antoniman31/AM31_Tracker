// Parseur des mails Amazon.fr. Fonction pure : entrée { from, subject, jourReception, body },
// sortie un objet décrivant le mail. Aucun appel Apps Script.
// Lot 1 : « Commandé », « Expédié », « Mise à jour de la date » et « Livraison » gérés ; les autres types arrivent avec leurs mails réels.

// En Node on importe ; dans Apps Script, ajouterJours est une fonction globale de dates.js.
var datesAmazon_ = (typeof module !== 'undefined') ? require('../dates.js')
  : { ajouterJours: ajouterJours, prochainJourSemaine: prochainJourSemaine, jourMoisVersISO: jourMoisVersISO,
      nomJourSemaine: nomJourSemaine, jourMoisAnneeVersISO: jourMoisAnneeVersISO };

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
  // Fin : le total, le bloc de suggestions (« Articles enregistrés… », « Offres liées… ») ou le pied
  // de page : « Mise à jour de la date » n'a ni total ni suggestions.
  for (i = debut + 1; i < lignes.length; i++) {
    if (/^Total\b/.test(lignes[i]) || /^(Articles enregistrés|Offres liées|info icon|Retourner ou remplacer|Comment s'est déroulée|Amazon\.fr est le nom commercial|Politique de confidentialité)/.test(lignes[i])) { fin = i; break; }
  }
  var articles = [];
  for (i = debut + 1; i < fin; i++) {
    var l = lignes[i];
    if (!l) continue;
    if (/^(Vendu par|État\s*:|Quantité\s*:)/.test(l)) continue;
    if (/^[\d.,]+\s?€$/.test(l)) continue; // prix : ni titre ni séparateur
    // Le titre apparaît parfois deux fois (complet, puis tronqué par « ... ») : le doublon est ignoré.
    var dernier = articles.length ? articles[articles.length - 1] : null;
    if (dernier && /(\.\.\.|…)$/.test(l) && dernier.indexOf(l.replace(/\s*(\.\.\.|…)$/, '')) === 0) continue;
    articles.push(l);
  }
  return articles;
}

// Formes vues sur de vrais mails : « demain », « 5 novembre », « le mercredi »,
// « le jeudi 18 février 2027 ». Forme inconnue ou jour de semaine incohérent avec la date :
// pas de date devinée, on garde le texte brut pour le repérer.
var JOURS_RE_ = 'lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche';

function livraison_(lignesAvant, jourReception) {
  var texte = null, i, m;
  for (i = 0; i < lignesAvant.length && texte === null; i++) {
    m = /^(?:Livraison prévue|Arrive|Livré maintenant)\s+(.+)$/i.exec(lignesAvant[i]);
    if (m) texte = m[1].trim();
  }
  if (texte === null) return { prevue: null, brute: null };
  var t = texte.toLowerCase(), prevue = null;
  if (/^aujourd['’]hui$/.test(t)) prevue = datesAmazon_.ajouterJours(jourReception, 0);
  else if (t === 'demain') prevue = datesAmazon_.ajouterJours(jourReception, 1);
  else if ((m = new RegExp('^(?:le\\s+)?(' + JOURS_RE_ + ')$').exec(t))) {
    prevue = datesAmazon_.prochainJourSemaine(jourReception, m[1]);
  } else if ((m = new RegExp('^(?:le\\s+)?(?:(' + JOURS_RE_ + ')\\s+)?(\\d{1,2})(?:er)?\\s+([^\\s\\d]+)(?:\\s+(\\d{4}))?$').exec(t))) {
    prevue = m[4] ? datesAmazon_.jourMoisAnneeVersISO(m[2], m[3], m[4])
                  : datesAmazon_.jourMoisVersISO(jourReception, m[2], m[3]);
    // Un jour de semaine écrit dans le mail doit correspondre à la date calculée.
    if (prevue && m[1] && datesAmazon_.nomJourSemaine(prevue) !== m[1]) prevue = null;
  }
  return { prevue: prevue, brute: texte };
}

function parseAmazon(mail) {
  if (!adresseExpediteurAmazonValide_(mail.from)) return { type: 'ignore', raison: 'expediteur' };
  var sujet = mail.subject.normalize('NFC');
  if (/^Command[ée]s?\s*:/i.test(sujet)) return parseSuivi_(mail, 'commande');
  if (/^Exp[ée]di[ée]s?\s*:/i.test(sujet)) return parseSuivi_(mail, 'expedie');
  // Vu sur un vrai mail : « Livraison : ». « Livré : » vient du cahier des charges, jamais vu en vrai.
  if (/^(Livraison|Livré)s?\s*:/i.test(sujet)) return parseSuivi_(mail, 'livre');
  if (/^Mise à jour de la date de livraison estimée/i.test(sujet)) return parseSuivi_(mail, 'date_modifiee');
  return { type: 'non_reconnu', raison: 'objet' };
}

// « Commandé » et « Expédié » ont la même structure : n° de commande, date, liste d'articles.
// Le statut vient de l'objet, jamais de la frise (présente dans tous les mails).
function parseSuivi_(mail, type) {
  // Les caractères de direction (U+202A à U+202E, U+200E/F) peuvent précéder le numéro.
  var num = /N°\s*de commande[\s\u200e\u200f\u202a-\u202e]*(\d{3}-\d{7}-\d{7})/.exec(mail.body)
    || /n°\s*(\d{3}-\d{7}-\d{7})/.exec(mail.subject); // repli : l'objet de « Mise à jour de la date » le contient
  // Pas de numéro : on ne devine pas, le mail compte comme non reconnu.
  if (!num) return { type: 'non_reconnu', raison: 'numero_commande_absent' };
  var lignes = mail.body.split(/\r?\n/).map(function (l) { return l.trim(); });
  var debut = debutArticles_(lignes);
  var liv = livraison_(debut === -1 ? lignes : lignes.slice(0, debut), mail.jourReception);
  // « Livré aujourd'hui » : le colis est arrivé le jour du mail (en heure de Paris, fournie par l'appelant).
  var livreLe = (type === 'livre' && /^Livré\s+aujourd['’]hui$/im.test(mail.body)) ? mail.jourReception : null;
  return {
    type: type,
    // Une mise à jour de date ne change pas l'état : statut null, l'appelant ne notifie pas de statut.
    statut: type === 'date_modifiee' ? null : type,
    numeroCommande: num[1],
    articles: articles_(lignes, debut),
    livraisonPrevue: liv.prevue,
    livraisonBrute: liv.brute,
    livreLe: livreLe
  };
}

if (typeof module !== 'undefined') module.exports = { parseAmazon: parseAmazon };
