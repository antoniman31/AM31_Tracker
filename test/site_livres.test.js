const test = require('node:test');
const assert = require('node:assert');
const C = require('../docs/colis.js');

const T = Date.UTC(2026, 11, 22, 12, 0);
const k = (id, historique, x) => Object.assign(C.creerColis({ nom: id, statut: 'expedie' }, 1, id), { historique }, x);
const h = (statut, le) => ({ statut, le });

test('livrés classés par date de livraison, la plus récente en haut, même après une modification', () => {
  const vieux = k('vieux', [h('livre', T - 9e8)], { statut: 'livre', majLe: T });
  const recent = k('recent', [h('expedie', 1), h('livre', T - 1e6)], { statut: 'livre', majLe: 5 });
  // Archivé sans avoir été livré : classé à sa dernière modification.
  const autre = k('autre', [h('expedie', 1)], { archive: true, majLe: T - 5e8 });
  assert.deepStrictEqual(C.choisir([vieux, autre, recent], { vue: 'livres' }).map((c) => c.id), ['recent', 'autre', 'vieux']);
});

test('libellé « Livré le » en heure de Paris, avec l\'année quand ce n\'est pas l\'année en cours', () => {
  // 31/12/2025 23:30 UTC = 1er janvier 2026 à Paris.
  assert.strictEqual(C.libelleLivraison(k('a', [h('livre', Date.UTC(2025, 11, 31, 23, 30))], { statut: 'livre' }), T), 'Livré le 01 Janv.');
  assert.strictEqual(C.libelleLivraison(k('b', [h('livre', Date.UTC(2024, 4, 3, 12))], { statut: 'livre' }), T), 'Livré le 03 Mai 24');
});

test('désarchiver un colis livré lui rend le statut d\'avant, donc il revient dans En cours', () => {
  const c = k('a', [h('commande', 1), h('en_livraison', 2), h('livre', 3)], { statut: 'livre', archive: true });
  const d = C.archiver(c, false, T);
  assert.deepStrictEqual([d.statut, d.archive, d.historique.at(-1)], ['en_livraison', false, h('en_livraison', T)]);
  assert.strictEqual(C.choisir([d], { vue: 'encours' }).length, 1);
  assert.strictEqual(C.archiver(k('b', [h('livre', 3)], { statut: 'livre', archive: true }), false, T).statut, 'expedie');
  assert.strictEqual(C.archiver(k('c', [], { statut: 'a_retirer', archive: true }), false, T).statut, 'a_retirer');
});
