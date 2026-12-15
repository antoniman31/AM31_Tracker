// Tests des règles de statut (lot 1). Écrits avant le code : ils doivent d'abord échouer.
const test = require('node:test');
const assert = require('node:assert');
const { appliquer } = require('../apps-script/statuts.js');

test('premier événement : le statut est posé et signalé comme changement', () => {
  assert.deepStrictEqual(appliquer(null, 'commande'), { statut: 'commande', change: true });
});

test('progression normale : commandé puis expédié', () => {
  assert.deepStrictEqual(appliquer('commande', 'expedie'), { statut: 'expedie', change: true });
});

test('mail en désordre : un statut ne recule jamais', () => {
  assert.deepStrictEqual(appliquer('expedie', 'commande'), { statut: 'expedie', change: false });
});

test('même statut deux fois : pas de changement (pas de second message Discord)', () => {
  assert.deepStrictEqual(appliquer('expedie', 'expedie'), { statut: 'expedie', change: false });
});

test('livré est final : un mail expédié tardif est ignoré', () => {
  assert.deepStrictEqual(appliquer('livre', 'expedie'), { statut: 'livre', change: false });
});

test('annulation avant livraison', () => {
  assert.deepStrictEqual(appliquer('expedie', 'annule'), { statut: 'annule', change: true });
});

test("annulation reçue après livraison : on garde livré", () => {
  assert.deepStrictEqual(appliquer('livre', 'annule'), { statut: 'livre', change: false });
});

test('annulé est final : un mail expédié tardif est ignoré', () => {
  assert.deepStrictEqual(appliquer('annule', 'expedie'), { statut: 'annule', change: false });
});

test('tentative de livraison échouée après "en livraison"', () => {
  assert.deepStrictEqual(appliquer('en_livraison', 'tentative_echouee'), { statut: 'tentative_echouee', change: true });
});

test('nouvelle tentative après un échec : retour à "en livraison"', () => {
  assert.deepStrictEqual(appliquer('tentative_echouee', 'en_livraison'), { statut: 'en_livraison', change: true });
});

test('colis à retirer puis retrait impossible', () => {
  assert.deepStrictEqual(appliquer('a_retirer', 'retrait_impossible'), { statut: 'retrait_impossible', change: true });
});

test('statut inconnu : erreur plutôt que deviner', () => {
  assert.throws(() => appliquer('expedie', 'nimporte_quoi'), /inconnu/);
  assert.throws(() => appliquer('nimporte_quoi', 'expedie'), /inconnu/);
});
