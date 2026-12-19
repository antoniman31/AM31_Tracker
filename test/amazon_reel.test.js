// Mails Amazon au format RÉEL de getPlainBody() (Apps Script), relevés le 16/12/2026 avec le
// script lot0/d_extraction.js puis anonymisés (titres, adresses, n° factices). Le format diffère
// de celui d'un copier-coller ou d'un connecteur : puces « * », prix en « EUR », n° de commande
// sur la ligne suivante. Pieds de page raccourcis. Non revus en vrai : annulation, tentative,
// mise à jour de date (aucun mail récent), qui restent testés sur les fixtures plus anciennes.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseAmazon } = require('../apps-script/parsers/amazon.js');

function charger(nom) {
  const brut = fs.readFileSync(path.join(__dirname, 'fixtures', 'amazon', 'reel', nom), 'utf8');
  const [entete, ...reste] = brut.split('\n\n');
  const champ = (cle) => entete.split('\n').find((l) => l.startsWith(cle + ':')).slice(cle.length + 1).trim();
  return { from: champ('De'), subject: champ('Objet'), jourReception: champ('Jour (Paris)'), body: reste.join('\n\n') };
}

test('réel — « Commandé » : n° de commande sur la ligne suivante, 1 article sans prix, « Arrive le mardi »', () => {
  const r = parseAmazon(charger('reel_commande.txt'));
  assert.strictEqual(r.type, 'commande');
  assert.strictEqual(r.numeroCommande, '123-4567890-1234567');
  assert.deepStrictEqual(r.articles, ['Article exemple R1 jeu pour console']);
  assert.strictEqual(r.livraisonPrevue, '2026-12-08'); // jeudi 03/12 → mardi suivant
});

test('réel — « Commandés » à 5 articles : tous lus dans l\'ordre, sans quantité ni prix', () => {
  const r = parseAmazon(charger('reel_commande_multi.txt'));
  assert.strictEqual(r.type, 'commande');
  assert.strictEqual(r.articles.length, 5);
  assert.strictEqual(r.articles[3], 'Article exemple R2 ordinateur portable 13 pouces');
  assert.strictEqual(r.livraisonPrevue, '2026-12-16'); // samedi 12/12 → mercredi suivant
});

test('réel — « Expédié » : statut expedie, article, livraison', () => {
  const r = parseAmazon(charger('reel_expedie.txt'));
  assert.strictEqual(r.statut, 'expedie');
  assert.deepStrictEqual(r.articles, ['Article exemple R1 jeu pour console']);
  assert.strictEqual(r.livraisonPrevue, '2026-12-08');
});

test('réel — « Expédié » partiel (2 articles sur 5) avec « Livraison prévue aujourd\'hui »', () => {
  const r = parseAmazon(charger('reel_expedie_partiel.txt'));
  assert.strictEqual(r.statut, 'expedie');
  assert.deepStrictEqual(r.articles, ['Article exemple R4 souris', 'Article exemple R3 chargeur']);
  assert.strictEqual(r.livraisonPrevue, '2026-12-15');
});

test('réel — « En cours de livraison » (shipment-tracking) : statut en_livraison, jour et créneau', () => {
  const r = parseAmazon(charger('reel_en_livraison.txt'));
  assert.strictEqual(r.type, 'en_livraison');
  assert.strictEqual(r.statut, 'en_livraison');
  assert.strictEqual(r.livraisonPrevue, '2026-12-15');
  assert.strictEqual(r.creneau, '15:15-16:15');
  assert.deepStrictEqual(r.articles, ['Article exemple R4 souris', 'Article exemple R3 chargeur']);
});

test('réel — « Livré : » : jour de livraison = jour du mail, 1 article', () => {
  const r = parseAmazon(charger('reel_livre.txt'));
  assert.strictEqual(r.statut, 'livre');
  assert.strictEqual(r.livreLe, '2026-12-01');
  assert.deepStrictEqual(r.articles, ['Article exemple R7 accessoire pour console']);
});

test('réel — « Livraison : » à 2 articles, sans prix, sans le pied « Retourner ou remplacer »', () => {
  const r = parseAmazon(charger('reel_livre_multi.txt'));
  assert.strictEqual(r.statut, 'livre');
  assert.deepStrictEqual(r.articles, ['Article exemple R4 souris', 'Article exemple R3 chargeur']);
});

test('réel — mail promotionnel Amazon : ignoré, pas compté comme « non reconnu »', () => {
  const r = parseAmazon(charger('reel_promo.txt'));
  assert.strictEqual(r.type, 'ignore');
  assert.strictEqual(r.raison, 'promo');
});

test('réel — mail transféré depuis une autre adresse : ignoré', () => {
  assert.strictEqual(parseAmazon(charger('reel_transfert.txt')).type, 'ignore');
});

test('réel — mails de point de retrait Amazon : non reconnus (visibles pour l\'alerte, parseur au lot 3)', () => {
  assert.strictEqual(parseAmazon(charger('reel_retrait_pret.txt')).type, 'non_reconnu');
  assert.strictEqual(parseAmazon(charger('reel_retrait_collecte.txt')).type, 'non_reconnu');
});

test('réel — l\'expéditeur au format « "Amazon.fr" <adresse> » est accepté', () => {
  assert.notStrictEqual(parseAmazon(charger('reel_commande.txt')).type, 'ignore');
});

test('réel — un lien seul sur sa ligne, entre chevrons, n\'est pas pris pour un article', () => {
  const m = charger('reel_commande.txt');
  const avant = m.body;
  m.body = m.body.replace('exemple\n\n* Article', 'exemple>\n\n* Article').replace('cette commande\nhttps', 'cette commande\n<https');
  assert.notStrictEqual(m.body, avant); // le remplacement a bien eu lieu
  assert.deepStrictEqual(parseAmazon(m).articles, ['Article exemple R1 jeu pour console']);
});
