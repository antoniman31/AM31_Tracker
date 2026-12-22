const test = require('node:test');
const assert = require('node:assert');
const C = require('../docs/colis.js');
const J = 86400000, T = Date.parse('2026-12-22T12:00:00Z');
const colis = (id, statut, age, archive) => Object.assign(C.creerColis({ nom: id, statut }, T - age * J, id), { archive: !!archive });

test('réglages : rien d\'automatique par défaut, valeurs inconnues ignorées', () => {
  const d = C.reglages(null);
  assert.deepStrictEqual([d.archiverApres, d.effacerApres, d.rappel, d.gauche, d.droite, 'couleur' in d], [0, 0, 30, 'archiver', 'livrer', false]);
  assert.deepStrictEqual(C.reglages('pas du json'), d);
  assert.deepStrictEqual(C.reglages('null'), d);
  const r = C.reglages(JSON.stringify({ archiverApres: 7, effacerApres: -1, gauche: 'exploser', couleur: 'vert', categorie: 'film', transporteur: 'dpd' }));
  assert.deepStrictEqual([r.archiverApres, r.effacerApres, r.gauche, 'couleur' in r, r.categorie, r.transporteur], [7, 0, 'archiver', false, 'film', 'dpd']);
});

test('entretien : archive les livrés anciens, n\'efface que les archives anciennes et seulement si demandé', () => {
  const liste = [colis('vieuxLivre', 'livre', 10), colis('neufLivre', 'livre', 2), colis('enCours', 'expedie', 500), colis('archive', 'livre', 400, true)];
  assert.strictEqual(C.entretien(liste, C.reglages(null), T), null);
  const a = C.entretien(liste, C.reglages('{"archiverApres":7}'), T);
  assert.deepStrictEqual([a.archives, a.effaces, a.liste.filter((c) => c.archive).map((c) => c.id)], [1, 0, ['vieuxLivre', 'archive']]);
  const e = C.entretien(liste, C.reglages('{"effacerApres":365}'), T, T);
  assert.deepStrictEqual([e.effaces, e.liste.map((c) => c.id)], [1, ['vieuxLivre', 'neufLivre', 'enCours']]);
  // Rien n'est effacé sans un export qui contient l'archive : jamais exporté, ou export plus ancien qu'elle.
  for (const dernier of [0, T - 401 * J]) {
    const s = C.entretien(liste, C.reglages('{"effacerApres":365}'), T, dernier);
    assert.deepStrictEqual([s.effaces, s.attente, s.liste.length], [0, 1, 4]);
  }
});

test('rappel de sauvegarde : délai réglable, coupé à 0', () => {
  const liste = [colis('a', 'expedie', 50)];
  assert.strictEqual(C.joursSansSauvegarde(liste, 0, T, 90), 0);
  assert.strictEqual(C.joursSansSauvegarde(liste, 0, T, 7), 50);
  assert.strictEqual(C.joursSansSauvegarde(liste, 0, T, 0), 0);
  assert.strictEqual(C.joursSansSauvegarde(liste, 0, T), 50);
});
