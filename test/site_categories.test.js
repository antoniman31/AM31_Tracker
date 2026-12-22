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
