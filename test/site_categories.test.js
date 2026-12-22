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
  for (const cle of ['favori', 'photo', 'bijoux', 'bebe', 'menage', 'film', 'meubles',
    'important', 'lumiere', 'mobile', 'musique', 'medicaments', 'ordinateur', 'passetemps', 'retours',
    'sdb', 'tv', 'bureau']) assert.ok(C.CATEGORIES[cle], cle);
  const noms = Object.values(C.CATEGORIES).map((n) => n.toLowerCase());
  assert.strictEqual(new Set(noms).size, 56);
  assert.strictEqual(noms.length, 56);
  assert.strictEqual(noms.at(-1), 'autre');
});

test('catégories ajoutées à la demande : LEGO et trois boutiques', () => {
  assert.deepStrictEqual(['lego', 'vapoteur', 'holy', 'fnac'].map((c) => C.CATEGORIES[c]), ['LEGO', 'Le Petit Vapoteur', 'Holy', 'Fnac']);
  assert.ok(C.GROUPES.find((g) => g.nom === 'Loisirs').cles.includes('lego'));
  assert.deepStrictEqual(C.GROUPES.find((g) => g.nom === 'Boutiques').cles, ['fnac', 'holy', 'vapoteur']);
  const noms = Object.values(C.CATEGORIES).slice(0, -1);
  assert.deepStrictEqual(noms, noms.slice().sort((a, b) => a.localeCompare(b, 'fr')));
});

test('catégorie Funko Pop, dans « Loisirs »', () => {
  assert.strictEqual(C.CATEGORIES.funko, 'Funko Pop');
  assert.ok(C.GROUPES.find((g) => g.nom === 'Loisirs').cles.includes('funko'));
});

test('figurines et objets de collection, à part des Funko Pop', () => {
  assert.deepStrictEqual([C.CATEGORIES.figurines, C.CATEGORIES.collection], ['Figurines', 'Objets de collection']);
  const loisirs = C.GROUPES.find((g) => g.nom === 'Loisirs').cles;
  assert.ok(loisirs.includes('figurines') && loisirs.includes('collection'));
});

test('sept catégories tirées des anciens colis, chacune dans un onglet', () => {
  const cles = ['cables', 'coques', 'piles', 'montres', 'domotique', 'retro', 'courrier'];
  assert.deepStrictEqual(cles.map((k) => C.CATEGORIES[k]), ['Câbles et chargeurs', 'Coques et protections', 'Piles et batteries', 'Montres et bracelets', 'Domotique et réseau', 'Rétro et modding', 'Courrier et papiers']);
  cles.forEach((k) => assert.strictEqual(C.GROUPES.filter((g) => g.cles.includes(k)).length, 1, k));
});

test('une catégorie par console, réunies dans l\'onglet « Tech »', () => {
  assert.deepStrictEqual(['xsx', 'xone', 'switch2', 'switch', 'gaming'].map((k) => C.CATEGORIES[k]), ['Jeux Xbox Series X', 'Jeux Xbox One', 'Jeux Switch 2', 'Jeux Switch', 'Accessoires gaming']);
  assert.ok(!C.GROUPES.some((g) => g.nom === 'Jeux'));
  const tech = C.GROUPES.find((g) => g.nom === 'Tech').cles;
  ['gaming', 'jeux', 'retro', 'switch', 'switch2', 'xone', 'xsx'].forEach((k) => assert.ok(tech.includes(k), k));
});

test('catégories jamais utilisées, retirées', () => {
  ['arrivant', 'partant', 'epicerie', 'fleurs', 'peche', 'peinture', 'pro'].forEach((k) => {
    assert.strictEqual(C.CATEGORIES[k], undefined, k);
    assert.ok(C.GROUPES.every((g) => !g.cles.includes(k)), k);
  });
});

test('cuisine, stockage et décoration, chacune dans un onglet', () => {
  assert.deepStrictEqual(['cuisine', 'stockage', 'deco'].map((k) => C.CATEGORIES[k]), ['Cuisine', 'Stockage', 'Décoration']);
  const onglet = (k) => C.GROUPES.filter((g) => g.cles.includes(k)).map((g) => g.nom);
  assert.deepStrictEqual([onglet('cuisine'), onglet('stockage'), onglet('deco')], [['Maison'], ['Tech'], ['Maison']]);
});

test('intertitres : Maison, Tech et Loisirs sont découpés, chaque catégorie une seule fois', () => {
  const sous = (nom) => (C.GROUPES.find((g) => g.nom === nom).sous || []).map((s) => s.nom);
  assert.deepStrictEqual(['Mode', 'Maison', 'Tech', 'Loisirs'].map(sous), [[], ['Pièces et déco', 'Quotidien', 'Travaux et auto'], ['Jeux', 'Accessoires', 'Appareils'], ['Collection', 'Culture', 'Activités']]);
  C.GROUPES.filter((g) => g.sous).forEach((g) => assert.deepStrictEqual(g.sous.flatMap((s) => s.cles).sort(), g.cles.slice().sort(), g.nom));
});

test('icônes : les quatre consoles se distinguent, et chaque icône citée est embarquée', () => {
  const app = require('node:fs').readFileSync(__dirname + '/../docs/app.js', 'utf8');
  const bloc = app.slice(app.indexOf('ICONE_CATEGORIE'));
  const icones = Object.fromEntries([...bloc.slice(0, bloc.indexOf('}')).matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]));
  assert.strictEqual(new Set(['switch', 'switch2', 'xone', 'xsx', 'jeux', 'gaming'].map((k) => icones[k])).size, 6);
  global.window = {};
  require('../docs/icones.js');
  Object.keys(C.CATEGORIES).forEach((k) => assert.ok(window.ICONES[icones[k]], k));
  delete global.window;
});
