// Tests du parseur Amazon (lot 1). Écrits avant le code : ils doivent d'abord échouer.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseAmazon } = require('../apps-script/parsers/amazon.js');
const { ajouterJours, prochainJourSemaine } = require('../apps-script/dates.js');

// Une fixture = 3 lignes d'en-tête (De, Objet, Jour en heure de Paris), une ligne vide, le corps.
function charger(nom) {
  const brut = fs.readFileSync(path.join(__dirname, 'fixtures', 'amazon', nom), 'utf8');
  const [entete, ...reste] = brut.split('\n\n');
  const champ = (cle) => entete.split('\n').find((l) => l.startsWith(cle + ':')).slice(cle.length + 1).trim();
  return { from: champ('De'), subject: champ('Objet'), jourReception: champ('Jour (Paris)'), body: reste.join('\n\n') };
}

test('mail « Commandé » : type, n° de commande, article, livraison prévue', () => {
  const r = parseAmazon(charger('commande.txt'));
  assert.strictEqual(r.type, 'commande');
  assert.strictEqual(r.statut, 'commande');
  assert.strictEqual(r.numeroCommande, '123-4567890-1234567');
  assert.deepStrictEqual(r.articles, ['Article exemple A pour console de jeu']);
  assert.strictEqual(r.livraisonPrevue, '2026-12-01');
});

test('les mots de la frise (Expédié, Livré) ne changent pas le statut', () => {
  assert.strictEqual(parseAmazon(charger('commande.txt')).statut, 'commande');
});

test('les « Articles enregistrés et offres similaires » ne sont pas des articles commandés', () => {
  const r = parseAmazon(charger('commande.txt'));
  assert.ok(r.articles.every((a) => !a.startsWith('Article suggéré')));
});

test('le caractère invisible devant le n° de commande est toléré', () => {
  const m = charger('commande.txt');
  m.body = m.body.replace('‫', '');
  assert.strictEqual(parseAmazon(m).numeroCommande, '123-4567890-1234567');
});

test('expéditeur usurpé (domaine voisin) : ignoré', () => {
  const m = charger('commande.txt');
  m.from = 'Amazon.fr <confirmation-commande@amazon.fr.exemple.com>';
  assert.strictEqual(parseAmazon(m).type, 'ignore');
});

test('expéditeur au bon domaine mais adresse non listée : ignoré', () => {
  const m = charger('commande.txt');
  m.from = 'Amazon.fr <promo@amazon.fr>';
  assert.strictEqual(parseAmazon(m).type, 'ignore');
});

test('objet inconnu : non reconnu (comptera pour l\'alerte), jamais deviné', () => {
  const m = charger('commande.txt');
  m.subject = 'Votre abonnement a été renouvelé';
  assert.strictEqual(parseAmazon(m).type, 'non_reconnu');
});

test('ajouterJours : fin de mois, fin d\'année, année bissextile', () => {
  assert.strictEqual(ajouterJours('2026-11-30', 1), '2026-12-01');
  assert.strictEqual(ajouterJours('2026-12-31', 1), '2027-01-01');
  assert.strictEqual(ajouterJours('2028-02-28', 1), '2028-02-29');
  assert.strictEqual(ajouterJours('2026-03-28', 2), '2026-03-30');
});

// --- Mails réels n° 2 à 4 : date absolue, commande à 5 articles, expédition partielle ---

test('« Commandé » avec date absolue sans année : « 5 novembre » → année du mail', () => {
  const r = parseAmazon(charger('commande_date_absolue.txt'));
  assert.strictEqual(r.type, 'commande');
  assert.strictEqual(r.numeroCommande, '345-6789012-3456789');
  assert.deepStrictEqual(r.articles, ['Article exemple B : édition collector']);
  assert.strictEqual(r.livraisonPrevue, '2026-11-05');
});

test('date absolue déjà passée dans l\'année : on passe à l\'année suivante', () => {
  const m = charger('commande_date_absolue.txt');
  m.jourReception = '2026-12-20';
  m.body = m.body.replace('Livraison prévue 5 novembre', 'Livraison prévue 5 janvier');
  assert.strictEqual(parseAmazon(m).livraisonPrevue, '2027-01-05');
});

test('« Commandés » à 5 articles : tous les articles, dans l\'ordre, sans les suggestions', () => {
  const r = parseAmazon(charger('commande_multi.txt'));
  assert.strictEqual(r.type, 'commande');
  assert.strictEqual(r.numeroCommande, '234-5678901-2345678');
  assert.strictEqual(r.articles.length, 5);
  assert.ok(r.articles[0].startsWith('Article exemple C'));
  assert.ok(r.articles[3].startsWith('Article exemple F'));
  assert.ok(r.articles.every((a) => !a.startsWith('Article suggéré')));
});

test('« Arrive le mercredi » reçu un samedi : le mercredi suivant', () => {
  assert.strictEqual(parseAmazon(charger('commande_multi.txt')).livraisonPrevue, '2026-12-16');
});

test('prochainJourSemaine : mercredi suivant un samedi, et même jour = semaine suivante', () => {
  assert.strictEqual(prochainJourSemaine('2026-12-12', 'mercredi'), '2026-12-16');
  assert.strictEqual(prochainJourSemaine('2026-12-16', 'mercredi'), '2026-12-23');
  assert.strictEqual(prochainJourSemaine('2026-12-29', 'vendredi'), '2027-01-01');
});

test('« Expédié » (guillemets droits dans l\'objet) : type, statut, n° de commande', () => {
  const r = parseAmazon(charger('expedie.txt'));
  assert.strictEqual(r.type, 'expedie');
  assert.strictEqual(r.statut, 'expedie');
  assert.strictEqual(r.numeroCommande, '234-5678901-2345678');
});

test('« Expédié » partiel : seul l\'article expédié est listé, pas les « Offres liées »', () => {
  const r = parseAmazon(charger('expedie.txt'));
  assert.strictEqual(r.articles.length, 1);
  assert.ok(r.articles[0].startsWith('Article exemple F'));
});

test('« Expédié » : « Livraison prévue demain » relatif au jour du mail', () => {
  assert.strictEqual(parseAmazon(charger('expedie.txt')).livraisonPrevue, '2026-12-16');
});

test('forme de date inconnue : pas de date devinée, le texte brut est gardé', () => {
  const m = charger('expedie.txt');
  m.body = m.body.replace('Livraison prévue demain', 'Livraison prévue entre jeudi et samedi');
  const r = parseAmazon(m);
  assert.strictEqual(r.livraisonPrevue, null);
  assert.strictEqual(r.livraisonBrute, 'entre jeudi et samedi');
});

// --- Mail réel n° 5 : mise à jour de la date de livraison estimée ---

test('mise à jour de date : type, aucun changement de statut, n° de commande, article', () => {
  const r = parseAmazon(charger('maj_date.txt'));
  assert.strictEqual(r.type, 'date_modifiee');
  assert.strictEqual(r.statut, null); // la date change, pas l'état : l'appelant ne doit pas notifier un statut
  assert.strictEqual(r.numeroCommande, '456-7890123-4567890');
  assert.deepStrictEqual(r.articles, ['Article exemple H : édition deluxe - console']);
});

test('date complète « jeudi 18 février 2027 » (jour de la semaine + année) lue telle quelle', () => {
  assert.strictEqual(parseAmazon(charger('maj_date.txt')).livraisonPrevue, '2027-02-18');
});

test('jour de la semaine incohérent avec la date : pas de date devinée, texte brut gardé', () => {
  const m = charger('maj_date.txt');
  m.body = m.body.replace('jeudi 18 février 2027', 'lundi 18 février 2027');
  const r = parseAmazon(m);
  assert.strictEqual(r.livraisonPrevue, null);
  assert.strictEqual(r.livraisonBrute, 'le lundi 18 février 2027');
});

test('article sans « Vendu par » ni « État » : titre quand même lu', () => {
  assert.strictEqual(parseAmazon(charger('maj_date.txt')).articles.length, 1);
});

test('le n° de commande est repris dans l\'objet si le corps ne l\'a pas', () => {
  const m = charger('maj_date.txt');
  m.body = m.body.replace(/N° de commande.*\n/, '');
  assert.strictEqual(parseAmazon(m).numeroCommande, '456-7890123-4567890');
});

// --- Mail réel n° 6 : livraison (objet « Livraison : », pas « Livré : ») ---

test('« Livraison : » : type livré, statut livre, n° de commande, jour de livraison', () => {
  const r = parseAmazon(charger('livre.txt'));
  assert.strictEqual(r.type, 'livre');
  assert.strictEqual(r.statut, 'livre');
  assert.strictEqual(r.numeroCommande, '234-5678901-2345678');
  assert.strictEqual(r.livreLe, '2026-12-15'); // « Livré aujourd'hui » = jour du mail, en heure de Paris
});

test('livraison : les deux articles sont lus (titres consécutifs, sans prix ni doublon tronqué)', () => {
  const r = parseAmazon(charger('livre.txt'));
  assert.strictEqual(r.articles.length, 2);
  assert.ok(r.articles[0].startsWith('Article exemple D'));
  assert.ok(r.articles[1].startsWith('Article exemple C'));
});

test('livraison : le pied de page (retour, satisfaction) n\'est pas pris pour un article', () => {
  const r = parseAmazon(charger('livre.txt'));
  assert.ok(r.articles.every((a) => !/Retourner|Comment s'est|C'était/.test(a)));
});

test('objet « Livré : » (forme du cahier des charges, non vue sur un mail réel) : même type', () => {
  const m = charger('livre.txt');
  m.subject = m.subject.replace('Livraison :', 'Livré :');
  assert.strictEqual(parseAmazon(m).type, 'livre');
});

test('garde-fou : « Livraison prévue pour aujourd\'hui » n\'est jamais pris pour une livraison effectuée', () => {
  const m = charger('livre.txt');
  m.subject = 'Livraison prévue pour aujourd\'hui : « Article exemple D... »';
  const r = parseAmazon(m);
  assert.notStrictEqual(r.type, 'livre');
  assert.strictEqual(r.statut, 'en_livraison');
});

test('un mail non livré n\'a pas de jour de livraison', () => {
  assert.strictEqual(parseAmazon(charger('expedie.txt')).livreLe, null);
});

// --- Mails réels n° 7 à 10 (lus dans la boîte d'Antoni) : annulations, tentative, livraison du jour ---

test('annulation (format 2026, texte converti) : type, statut, n° de commande sur la ligne suivante, article', () => {
  const r = parseAmazon(charger('annule_article.txt'));
  assert.strictEqual(r.type, 'annule');
  assert.strictEqual(r.statut, 'annule');
  assert.strictEqual(r.numeroCommande, '345-6789012-3456789');
  assert.deepStrictEqual(r.articles, ['Article exemple B : édition collector (Console X)']);
});

test('annulation (format 2026) : ni quantité, ni prix en EUR, ni lien dans les articles', () => {
  const r = parseAmazon(charger('annule_article.txt'));
  assert.ok(r.articles.every((a) => !/Quantité|EUR|https?:/.test(a)));
});

test('annulation (format 2024) : « Commande n°… » sans espace, un seul article, sans lien ni « Vendu par »', () => {
  const r = parseAmazon(charger('commande_annulee.txt'));
  assert.strictEqual(r.type, 'annule');
  assert.strictEqual(r.numeroCommande, '567-8901234-5678901');
  assert.strictEqual(r.articles.length, 1);
  assert.ok(r.articles[0].startsWith('Article exemple I'));
  assert.ok(r.articles.every((a) => !/Vendu par|Raison|https?:/.test(a)));
});

test('tentative de livraison : statut tentative_echouee, article, identifiant de colis du lien', () => {
  const r = parseAmazon(charger('tentative.txt'));
  assert.strictEqual(r.type, 'tentative');
  assert.strictEqual(r.statut, 'tentative_echouee');
  assert.strictEqual(r.numeroCommande, '678-9012345-6789012');
  assert.strictEqual(r.expeditionId, '11111111111111');
  assert.strictEqual(r.articles.length, 1);
  assert.ok(r.articles[0].startsWith('Article exemple J'));
});

test('« Livraison prévue pour aujourd\'hui » (apostrophe typographique) : en livraison, date = jour du mail', () => {
  const r = parseAmazon(charger('livraison_aujourdhui.txt'));
  assert.strictEqual(r.type, 'livraison_aujourdhui');
  assert.strictEqual(r.statut, 'en_livraison');
  assert.strictEqual(r.numeroCommande, '789-0123456-7890123');
  assert.strictEqual(r.livraisonPrevue, '2025-01-04');
  assert.strictEqual(r.expeditionId, '22222222222222');
  assert.strictEqual(r.articles.length, 1);
  assert.ok(r.articles[0].startsWith('Article exemple K'));
});

test('l\'adresse modification-commande@amazon.fr (vue dans la boîte) est acceptée', () => {
  const m = charger('annule_article.txt');
  m.from = 'Amazon.fr <modification-commande@amazon.fr>';
  assert.strictEqual(parseAmazon(m).type, 'annule');
});

test('un mail sans lien d\'expédition n\'a pas d\'identifiant de colis', () => {
  assert.strictEqual(parseAmazon(charger('expedie.txt')).expeditionId, null);
});
