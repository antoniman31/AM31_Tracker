// Tests du parseur Amazon (lot 1). Écrits avant le code : ils doivent d'abord échouer.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseAmazon } = require('../apps-script/parsers/amazon.js');
const { ajouterJours } = require('../apps-script/dates.js');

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
