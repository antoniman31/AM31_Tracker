// Jour calendaire en heure de Paris à partir d'un instant (ms UTC), changements d'heure compris.
// Calcul fait à la main (heure d'été = du dernier dimanche de mars 01:00 UTC au dernier dimanche
// d'octobre 01:00 UTC) pour ne pas dépendre d'Intl dans Apps Script.
const test = require('node:test');
const assert = require('node:assert');
const { jourParis } = require('../apps-script/dates.js');
const u = (iso) => Date.parse(iso);

test('hiver (UTC+1) : 23:30 UTC = lendemain à Paris', () => {
  assert.strictEqual(jourParis(u('2026-12-15T23:30:00Z')), '2026-12-16');
  assert.strictEqual(jourParis(u('2026-12-15T22:59:00Z')), '2026-12-15');
});

test('été (UTC+2) : 22:00 UTC = lendemain à Paris', () => {
  assert.strictEqual(jourParis(u('2026-07-01T22:00:00Z')), '2026-07-02');
  assert.strictEqual(jourParis(u('2026-07-01T21:59:00Z')), '2026-07-01');
});

test('passage à l\'heure d\'été 2026 (dimanche 29 mars, 01:00 UTC)', () => {
  assert.strictEqual(jourParis(u('2026-03-28T22:59:00Z')), '2026-03-28'); // encore UTC+1
  assert.strictEqual(jourParis(u('2026-03-28T23:00:00Z')), '2026-03-29');
  assert.strictEqual(jourParis(u('2026-03-29T21:59:00Z')), '2026-03-29'); // UTC+2 : 23:59
  assert.strictEqual(jourParis(u('2026-03-29T22:00:00Z')), '2026-03-30'); // UTC+2 : minuit
});

test('passage à l\'heure d\'hiver 2026 (dimanche 25 octobre, 01:00 UTC)', () => {
  assert.strictEqual(jourParis(u('2026-10-24T21:59:00Z')), '2026-10-24'); // UTC+2 : 23:59
  assert.strictEqual(jourParis(u('2026-10-24T22:00:00Z')), '2026-10-25');
  assert.strictEqual(jourParis(u('2026-10-25T22:30:00Z')), '2026-10-25'); // UTC+1 : 23:30
  assert.strictEqual(jourParis(u('2026-10-25T23:00:00Z')), '2026-10-26');
});

test('2027 : le dernier dimanche d\'octobre est le 31', () => {
  assert.strictEqual(jourParis(u('2027-10-30T22:00:00Z')), '2027-10-31');
  assert.strictEqual(jourParis(u('2027-10-31T22:59:00Z')), '2027-10-31');
  assert.strictEqual(jourParis(u('2027-10-31T23:00:00Z')), '2027-11-01');
});
