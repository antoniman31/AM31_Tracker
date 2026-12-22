const test = require('node:test');
const assert = require('node:assert');
const C = require('../docs/colis.js');
const J = 86400000, T = Date.parse('2026-12-22T12:00:00Z');
const colis = (id, statut, age, archive) => Object.assign(C.creerColis({ nom: id, statut }, T - age * J, id), { archive: !!archive });

test('réglages : rien d\'automatique par défaut, valeurs inconnues ignorées', () => {
  const d = C.reglages(null);
  assert.deepStrictEqual([d.archiverApres, d.effacerApres, d.retour, d.rappel, d.gauche, d.droite, d.couleur], [0, 0, 0, 30, 'archiver', 'livrer', 'bleu']);
  assert.deepStrictEqual(C.reglages('pas du json'), d);
  assert.deepStrictEqual(C.reglages('null'), d);
  const r = C.reglages(JSON.stringify({ archiverApres: 7, effacerApres: -1, gauche: 'exploser', couleur: 'vert', categorie: 'film', transporteur: 'dpd' }));
  assert.deepStrictEqual([r.archiverApres, r.effacerApres, r.gauche, r.couleur, r.categorie, r.transporteur], [7, 0, 'archiver', 'vert', 'film', 'dpd']);
});

test('entretien : archive les livrés anciens, n\'efface que les archives anciennes et seulement si demandé', () => {
  const liste = [colis('vieuxLivre', 'livre', 10), colis('neufLivre', 'livre', 2), colis('enCours', 'expedie', 500), colis('archive', 'livre', 400, true)];
  assert.strictEqual(C.entretien(liste, C.reglages(null), T), null);
  const a = C.entretien(liste, C.reglages('{"archiverApres":7}'), T);
  assert.deepStrictEqual([a.archives, a.effaces, a.liste.filter((c) => c.archive).map((c) => c.id)], [1, 0, ['vieuxLivre', 'archive']]);
  const e = C.entretien(liste, C.reglages('{"effacerApres":365}'), T);
  assert.deepStrictEqual([e.effaces, e.liste.map((c) => c.id)], [1, ['vieuxLivre', 'neufLivre', 'enCours']]);
});

test('délai de retour : posé à la livraison seulement, sans écraser une date saisie', () => {
  const avant = [colis('a', 'expedie', 1), colis('b', 'expedie', 1), colis('c', 'livre', 1)];
  const apres = avant.map((c) => Object.assign({}, c, { statut: 'livre' }));
  apres[1].retour = '2027-01-01';
  const r = C.avecRetour(avant, apres, 30, T);
  assert.deepStrictEqual(r.map((c) => c.retour), ['2027-01-21', '2027-01-01', '']);
  assert.strictEqual(C.avecRetour(avant, apres, 0, T), apres);
});

test('rappel de sauvegarde : délai réglable, coupé à 0', () => {
  const liste = [colis('a', 'expedie', 50)];
  assert.strictEqual(C.joursSansSauvegarde(liste, 0, T, 90), 0);
  assert.strictEqual(C.joursSansSauvegarde(liste, 0, T, 7), 50);
  assert.strictEqual(C.joursSansSauvegarde(liste, 0, T, 0), 0);
  assert.strictEqual(C.joursSansSauvegarde(liste, 0, T), 50);
});
