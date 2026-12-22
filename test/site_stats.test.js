const test = require('node:test');
const assert = require('node:assert');
const C = require('../docs/colis.js');
const T = Date.UTC(2026, 11, 22, 12);
const k = (id, transporteur, le, x) => C.creerColis(Object.assign({ nom: id, transporteur }, x), le, id);
const L = [k('a', 'amazon', Date.UTC(2026, 11, 1), { categorie: 'jeux' }), k('b', 'amazon', Date.UTC(2026, 11, 2), { categorie: 'jeux', statut: 'livre' }),
  // 31/12 23:30 UTC 2025 = 1er janvier 2026 à Paris.
  k('c', 'ups', Date.UTC(2025, 11, 31, 23, 30), { categorie: 'film', statut: 'livre' }), k('d', 'ups', Date.UTC(2025, 2, 5), { statut: 'livre' })];

test('statistiques sur tout : années de Paris, records, moyenne par mois actif', () => {
  const r = C.statistiques(L, T);
  assert.deepStrictEqual([r.annees, r.total, r.enCours, r.moyenne], [['2026', '2025'], 4, 1, 4 / 3]);
  assert.deepStrictEqual([r.record, r.meilleure, r.courante], [{ mois: '2026-12', n: 2 }, { annee: '2026', n: 3 }, { annee: '2026', n: 3, precedente: 1 }]);
  assert.deepStrictEqual(r.parAnnee, [{ annee: '2025', n: 1 }, { annee: '2026', n: 3 }]);
  assert.deepStrictEqual(r.parMois, [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
  assert.strictEqual(r.parJour.reduce((a, b) => a + b), 4);
  assert.strictEqual(r.parJour[1], 1); // mardi 01/12/2026
  assert.deepStrictEqual(r.partAmazon, [{ annee: '2025', pct: 0 }, { annee: '2026', pct: 67 }]);
});

test('statistiques d\'une année choisie, et liste vide', () => {
  const r = C.statistiques(L, T, '2025');
  assert.deepStrictEqual([r.total, r.transporteurs, r.courante], [1, [{ cle: 'ups', n: 1 }], { annee: '2025', n: 1, precedente: 0 }]);
  assert.deepStrictEqual(r.annees, ['2026', '2025']);
  const vide = C.statistiques([], T);
  assert.deepStrictEqual([vide.total, vide.moyenne, vide.record, vide.meilleure, vide.transporteurs], [0, 0, null, null, []]);
});

test('catégories : cinq onglets qui couvrent tout une seule fois', () => {
  assert.deepStrictEqual(C.GROUPES.map((g) => g.nom), ['Mode', 'Maison', 'Tech', 'Loisirs', 'Boutiques', 'Divers']);
  const toutes = C.GROUPES.flatMap((g) => g.cles);
  assert.deepStrictEqual(toutes.slice().sort(), Object.keys(C.CATEGORIES).sort());
});

test('catégories fréquentes : les plus utilisées d\'abord, sans « Autre », huit au plus', () => {
  assert.deepStrictEqual(C.frequentes(L, T), ['jeux', 'film']);
  assert.deepStrictEqual(C.frequentes([], T), []);
  const dix = Object.keys(C.CATEGORIES).filter((c) => c !== 'autre').slice(0, 10).map((c, i) => k(String(i), 'ups', T, { categorie: c }));
  assert.strictEqual(C.frequentes(dix, T).length, 8);
});

test('catégories fréquentes : les 12 derniers mois seulement, au jour de Paris', () => {
  const le = (jour, categorie) => k(jour + categorie, 'ups', Date.parse(jour), { categorie });
  const maintenant = Date.parse('2026-12-22T12:00:00Z');
  const l = [le('2025-12-21T12:00:00Z', 'film'), le('2025-12-21T12:00:00Z', 'film'), le('2025-12-21T23:30:00Z', 'sport')]; // 22/12 à 0 h 30 à Paris
  assert.deepStrictEqual(C.frequentes(l, maintenant), ['sport']);
});

test('plus rien sur les achats ; le n° de commande reste', () => {
  const c = k('x', 'amazon', T, { prix: '12', retour: '2027-01-01', garantie: '2027-01-01', rembourse: 'on', commande: '123' });
  assert.deepStrictEqual(['prix', 'retour', 'garantie', 'rembourse'].filter((n) => n in c), []);
  assert.strictEqual(c.commande, '123');
  assert.strictEqual(C.total, undefined);
  assert.strictEqual(C.avecRetour, undefined);
  assert.strictEqual('retour' in C.reglages(null), false);
});

test('« Cœur » n\'existe plus : un colis classé dedans passe en « Favori »', () => {
  assert.strictEqual(C.CATEGORIES.coeur, undefined);
  assert.strictEqual(k('y', 'ups', T, { categorie: 'coeur' }).categorie, 'favori');
  assert.strictEqual(C.lire(JSON.stringify({ version: 1, colis: [{ id: 'z', nom: 'Z', categorie: 'coeur', creeLe: T, majLe: T, historique: [] }] }))[0].categorie, 'favori');
});

test('statistiques des catégories : classement, grands groupes, n° 1 par année, évolution', () => {
  const r = C.statistiques(L, T);
  assert.deepStrictEqual(r.categories, [{ cle: 'jeux', n: 2 }, { cle: 'film', n: 1 }]); // « Autre » n'est pas classé
  assert.deepStrictEqual(r.groupes, [{ nom: 'Tech', n: 2 }, { nom: 'Loisirs', n: 1 }]);
  assert.deepStrictEqual(r.topAnnee, [{ annee: '2026', cle: 'jeux', n: 2 }]); // 2025 : un seul colis classé, film compté en 2026 à Paris
  assert.deepStrictEqual(C.statistiques(L, T, '2025').categories, []);
  assert.deepStrictEqual(C.evolution(L, 'jeux'), [{ annee: '2025', n: 0 }, { annee: '2026', n: 2 }]);
});
