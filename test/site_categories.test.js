const test = require('node:test');
const assert = require('node:assert');
const C = require('../docs/colis.js');

test('catégories des achats en ligne courants, et les anciennes conservées', () => {
  for (const cle of ['autre', 'tech', 'jeux', 'maison', 'vetements', 'livres', 'cadeau',
    'chaussures', 'beaute', 'jouets', 'sport', 'electromenager', 'alimentation', 'bricolage', 'animaux', 'auto']) {
    assert.ok(C.CATEGORIES[cle], cle);
    assert.strictEqual(C.creerColis({ nom: 'A', categorie: cle }, 1, 'a').categorie, cle);
  }
});

test('catégories reprises de Deliveries, sans doublon de nom', () => {
  for (const cle of ['arrivant', 'partant', 'favori', 'photo', 'bijoux', 'bebe', 'coeur', 'menage', 'film', 'fleurs', 'meubles',
    'important', 'lumiere', 'mobile', 'musique', 'medicaments', 'ordinateur', 'passetemps', 'peinture', 'pro', 'peche', 'retours',
    'sdb', 'tv', 'epicerie', 'bureau']) assert.ok(C.CATEGORIES[cle], cle);
  const noms = Object.values(C.CATEGORIES).map((n) => n.toLowerCase());
  assert.strictEqual(new Set(noms).size, 42);
  assert.strictEqual(noms.length, 42);
  assert.strictEqual(noms.at(-1), 'autre');
});
