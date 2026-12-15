// Tests de l'alerte « mails non reconnus » (lot 1) : 3 mails d'un même expéditeur en 24 h.
const test = require('node:test');
const assert = require('node:assert');
const { expediteursAAlerter } = require('../apps-script/Alertes.js');

const H = 3600 * 1000;
const NOW = Date.UTC(2026, 11, 15, 12, 0, 0);
const nr = (expediteur, heuresAvant) => ({ expediteur, ms: NOW - heuresAvant * H });

test('3 mails du même expéditeur en 24 h : alerte', () => {
  const r = expediteursAAlerter([nr('a@x', 1), nr('a@x', 5), nr('a@x', 23)], NOW, {});
  assert.deepStrictEqual(r.aAlerter, [{ expediteur: 'a@x', nb: 3 }]);
});

test('2 mails seulement : pas d\'alerte', () => {
  assert.deepStrictEqual(expediteursAAlerter([nr('a@x', 1), nr('a@x', 2)], NOW, {}).aAlerter, []);
});

test('un mail vieux de plus de 24 h ne compte pas', () => {
  assert.deepStrictEqual(expediteursAAlerter([nr('a@x', 1), nr('a@x', 2), nr('a@x', 25)], NOW, {}).aAlerter, []);
});

test('expéditeurs différents : pas additionnés', () => {
  assert.deepStrictEqual(expediteursAAlerter([nr('a@x', 1), nr('b@x', 2), nr('c@x', 3)], NOW, {}).aAlerter, []);
});

test('déjà alerté dans les dernières 24 h : pas de nouvelle alerte', () => {
  const r = expediteursAAlerter([nr('a@x', 1), nr('a@x', 5), nr('a@x', 6), nr('a@x', 7)], NOW, { 'a@x': NOW - 3 * H });
  assert.deepStrictEqual(r.aAlerter, []);
  assert.strictEqual(r.alertes['a@x'], NOW - 3 * H);
});

test('alerte ancienne de plus de 24 h : on ré-alerte et on note l\'heure', () => {
  const r = expediteursAAlerter([nr('a@x', 1), nr('a@x', 2), nr('a@x', 3)], NOW, { 'a@x': NOW - 30 * H });
  assert.strictEqual(r.aAlerter.length, 1);
  assert.strictEqual(r.alertes['a@x'], NOW);
});

test('le tableau d\'alertes reçu n\'est pas modifié en place', () => {
  const alertes = {};
  expediteursAAlerter([nr('a@x', 1), nr('a@x', 2), nr('a@x', 3)], NOW, alertes);
  assert.deepStrictEqual(alertes, {});
});
