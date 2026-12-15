// Parseur des mails Amazon.fr. Fonction pure : entrée { from, subject, jourReception, body },
// sortie un objet décrivant le mail. Aucun appel Apps Script.
// Lot 1 : Commandé, Expédié, Mise à jour de la date, Livraison, Annulation, Tentative, Livraison du jour ; les autres types arrivent avec leurs mails réels.

// En Node on importe ; dans Apps Script, les fonctions de dates.js sont globales. Résolu à l'appel :
// l'ordre de chargement des fichiers Apps Script n'est pas garanti.
function datesAmazon_() {
  return (typeof module !== 'undefined') ? require('../dates.js')
    : { ajouterJours: ajouterJours, prochainJourSemaine: prochainJourSemaine, jourMoisVersISO: jourMoisVersISO,
        nomJourSemaine: nomJourSemaine, jourMoisAnneeVersISO: jourMoisAnneeVersISO };
}

// Anti-usurpation : domaine exact amazon.fr ET adresse listée (§5.2).
// « modification-commande » vue dans la boîte d'Antoni (mail « Article annulé », 2023), absente du cahier des charges.
// « pickup-point » : mails de retrait en relais vus le 15/12/2026 (parseur au lot 3 ; d'ici là « non reconnu », donc visibles).
var AMAZON_ADRESSES_ = ['confirmation-commande', 'order-update', 'shipment-tracking', 'no-reply', 'modification-commande', 'pickup-point'];

function adresseExpediteurAmazonValide_(from) {
  var m = /<([^<>]+)>\s*$/.exec(from) || [null, from.trim()];
  var parts = m[1].toLowerCase().split('@');
  return parts.length === 2 && parts[1] === 'amazon.fr' && AMAZON_ADRESSES_.indexOf(parts[0]) !== -1;
}

// Début de la liste d'articles, selon le type et l'époque du mail : « Consulter ou modifier… » (Commandé),
// « Suivez le colis » (Expédié), « Afficher des détails de commande » (annulation 2026),
// « Détails de la commande » (annulation 2024), « Suivre votre livraison/colis : » (textes bruts).
function debutArticles_(lignes) {
  for (var i = 0; i < lignes.length; i++) {
    if (/^(Consulter ou modifier cette commande|Suivez le colis|Afficher des détails de commande|Détails de la commande|Suivre votre (livraison|colis)\s*:)/.test(lignes[i])) return i;
  }
  return -1;
}

function articles_(lignes, debut) {
  if (debut === -1) return [];
  var fin = lignes.length, i;
  // Fin : le total, le bloc de suggestions (« Articles enregistrés… », « Offres liées… ») ou le pied
  // de page : « Mise à jour de la date » n'a ni total ni suggestions.
  for (i = debut + 1; i < lignes.length; i++) {
    if (/^Total\b/.test(lignes[i]) || /^(Articles enregistrés|Offres liées|info icon|Retourner ou remplacer|Comment s'est déroulée|Amazon\.fr est le nom commercial|Politique de confidentialité|Si vous avez besoin|Si vous souhaitez nous indiquer|Veuillez noter que)/.test(lignes[i]) || /^(={5,}|-{20,})$/.test(lignes[i])) { fin = i; break; }
  }
  var articles = [];
  for (i = debut + 1; i < fin; i++) {
    var l = lignes[i].replace(/^\*\s+/, ''); // puce « * » des textes convertis depuis du HTML
    if (!l) continue;
    if (/^(Vendu par|État\s*:|Quantité\s*:)/.test(l)) continue;
    if (/^[(<]?https?:\/\//i.test(l)) continue; // liens (suivi, ASIN), seuls sur leur ligne, parfois entre ( ) ou < >
    if (/^(Commande n°|Passée le)/i.test(l)) continue;
    if (/^[\d.,]+\s?(€|EUR)$/.test(l)) continue; // prix : ni titre ni séparateur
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
  // « Arrive aujourd'hui dans la tranche horaire suivante : 15:15 - 16:15 » : le jour avant « dans la ».
  texte = texte.replace(/\s+dans la tranche horaire.*$/i, '');
  var t = texte.toLowerCase(), prevue = null;
  if (/^aujourd['’]hui$/.test(t)) prevue = datesAmazon_().ajouterJours(jourReception, 0);
  else if (t === 'demain') prevue = datesAmazon_().ajouterJours(jourReception, 1);
  else if ((m = new RegExp('^(?:le\\s+)?(' + JOURS_RE_ + ')$').exec(t))) {
    prevue = datesAmazon_().prochainJourSemaine(jourReception, m[1]);
  } else if ((m = new RegExp('^(?:le\\s+)?(?:(' + JOURS_RE_ + ')\\s+)?(\\d{1,2})(?:er)?\\s+([^\\s\\d]+)(?:\\s+(\\d{4}))?$').exec(t))) {
    prevue = m[4] ? datesAmazon_().jourMoisAnneeVersISO(m[2], m[3], m[4])
                  : datesAmazon_().jourMoisVersISO(jourReception, m[2], m[3]);
    // Un jour de semaine écrit dans le mail doit correspondre à la date calculée.
    if (prevue && m[1] && datesAmazon_().nomJourSemaine(prevue) !== m[1]) prevue = null;
  }
  return { prevue: prevue, brute: texte };
}

// Statut déduit du type de mail (jamais de la frise). null : l'état ne change pas.
var STATUT_PAR_TYPE_ = { commande: 'commande', expedie: 'expedie', date_modifiee: null, livre: 'livre',
  annule: 'annule', tentative: 'tentative_echouee', livraison_aujourdhui: 'en_livraison', en_livraison: 'en_livraison' };

function parseAmazon(mail) {
  if (!adresseExpediteurAmazonValide_(mail.from)) return { type: 'ignore', raison: 'expediteur' };
  var sujet = mail.subject.normalize('NFC');
  // Promotion jointe à une commande (vue le 14/12/2026) : ce n'est pas un mail de suivi, il ne doit pas compter comme « non reconnu ».
  if (/^Inclus avec votre commande/i.test(sujet)) return { type: 'ignore', raison: 'promo' };
  if (/^Command[ée]s?\s*:/i.test(sujet)) return parseSuivi_(mail, 'commande');
  if (/^Exp[ée]di[ée]s?\s*:/i.test(sujet)) return parseSuivi_(mail, 'expedie');
  // Vu sur un vrai mail : « Livraison : ». « Livré : » vient du cahier des charges, jamais vu en vrai.
  if (/^(Livraison|Livré)s?\s*:/i.test(sujet)) return parseSuivi_(mail, 'livre');
  if (/^(Votre commande a été annulée|Article annulé)/i.test(sujet)) return parseSuivi_(mail, 'annule');
  if (/^(Tentative de livraison|Échec de la tentative de livraison)/i.test(sujet)) return parseSuivi_(mail, 'tentative');
  // Apostrophe droite ou typographique selon les mails.
  if (/^Livraison prévue pour aujourd['’]hui/i.test(sujet)) return parseSuivi_(mail, 'livraison_aujourdhui');
  if (/^Mise à jour de la date de livraison estimée/i.test(sujet)) return parseSuivi_(mail, 'date_modifiee');
  // Vu le 15/12/2026 (shipment-tracking) : « En cours de livraison : « … » ».
  if (/^En cours de livraison\s*:/i.test(sujet)) return parseSuivi_(mail, 'en_livraison');
  return { type: 'non_reconnu', raison: 'objet' };
}

// « Commandé » et « Expédié » ont la même structure : n° de commande, date, liste d'articles.
// Le statut vient de l'objet, jamais de la frise (présente dans tous les mails).
function parseSuivi_(mail, type) {
  // Les caractères de direction (U+202A à U+202E, U+200E/F) peuvent précéder le numéro.
  var num = /(?:N°\s*de commande|Commande\s*n°)[\s\u200e\u200f\u202a-\u202e]*(\d{3}-\d{7}-\d{7})/i.exec(mail.body)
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
    statut: STATUT_PAR_TYPE_[type],
    numeroCommande: num[1],
    articles: articles_(lignes, debut),
    livraisonPrevue: type === 'livraison_aujourdhui' ? mail.jourReception : liv.prevue,
    livraisonBrute: liv.brute,
    livreLe: livreLe,
    // Créneau de livraison du jour, quand le mail le donne (« En cours de livraison »).
    creneau: (function () { var c = /tranche horaire suivante\s*:\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/i.exec(mail.body); return c ? c[1] + '-' + c[2] : null; })(),
    // Identifiant du colis, présent dans les liens de suivi de certains mails (textes bruts).
    expeditionId: (/orderingShipmentId=(\d+)/.exec(mail.body) || [null, null])[1]
  };
}

if (typeof module !== 'undefined') module.exports = { parseAmazon: parseAmazon };
