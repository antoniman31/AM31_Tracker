// Tests du formatage des messages Discord (lot 1) : une ligne courte par colis.
const test = require('node:test');
const assert = require('node:assert');
const { formaterNotification, formaterAlerteNonReconnus } = require('../apps-script/Discord.js');

const base = { type: 'expedie', statut: 'expedie', avant: 'commande', titres: ['Article A'], sur: 1,
  livraisonPrevue: '2026-12-08', creneau: null, livreLe: null };

test('expédié : transition, titre, date prévue sans l\'année quand c\'est l\'année en cours', () => {
  assert.strictEqual(formaterNotification(base, '2026-12-04'),
    'Amazon : Article A, commandé → expédié (livraison prévue 08/12)');
});

test('première apparition (pas de statut avant) : seulement le nouveau statut', () => {
  assert.strictEqual(formaterNotification(Object.assign({}, base, { type: 'commande', statut: 'commande', avant: null }), '2026-12-04'),
    'Amazon : Article A, commandé (livraison prévue 08/12)');
});

test('date dans une autre année : l\'année est écrite', () => {
  assert.ok(formaterNotification(Object.assign({}, base, { livraisonPrevue: '2027-02-18' }), '2026-12-04').includes('18/02/2027'));
});

test('plusieurs articles : « et N autres » ; colis partiel : « (2 sur 5) »', () => {
  const s = formaterNotification(Object.assign({}, base, { titres: ['A', 'B'], sur: 5 }), '2026-12-04');
  assert.ok(s.includes('A et 1 autre'), s);
  assert.ok(s.includes('(2 sur 5)'), s);
  assert.ok(formaterNotification(Object.assign({}, base, { titres: ['A', 'B', 'C'], sur: 3 }), '2026-12-04').includes('A et 2 autres'));
});

test('titre trop long : coupé avec « … » (45 caractères)', () => {
  const s = formaterNotification(Object.assign({}, base, { titres: ['x'.repeat(100)] }), '2026-12-04');
  assert.ok(s.includes('x'.repeat(44) + '…'), s);
  assert.ok(!s.includes('x'.repeat(46)), s);
});

test('en livraison : créneau du jour', () => {
  const s = formaterNotification({ type: 'en_livraison', statut: 'en_livraison', avant: 'expedie', titres: ['A'], sur: 1,
    livraisonPrevue: '2026-12-15', creneau: '15:15-16:15', livreLe: null }, '2026-12-15');
  assert.strictEqual(s, 'Amazon : A, expédié → en livraison (aujourd\'hui, 15:15-16:15)');
});

test('livré : sans date prévue', () => {
  const s = formaterNotification({ type: 'livre', statut: 'livre', avant: 'en_livraison', titres: ['A'], sur: 1,
    livraisonPrevue: '2026-12-15', creneau: null, livreLe: '2026-12-15' }, '2026-12-15');
  assert.strictEqual(s, 'Amazon : A, en livraison → livré');
});

test('annulé et date modifiée', () => {
  assert.strictEqual(formaterNotification({ type: 'annule', statut: 'annule', avant: 'commande', titres: ['A'], sur: 1,
    livraisonPrevue: null, creneau: null, livreLe: null }, '2026-12-15'), 'Amazon : A, commandé → annulé');
  assert.strictEqual(formaterNotification({ type: 'date_modifiee', statut: null, avant: null, titres: ['A'], sur: 1,
    livraisonPrevue: '2027-02-18', creneau: null, livreLe: null }, '2026-12-15'), 'Amazon : A, nouvelle date de livraison 18/02/2027');
});

test('alerte « non reconnus » : dit quoi faire', () => {
  const s = formaterAlerteNonReconnus({ expediteur: 'confirmation-commande@amazon.fr', nb: 3 });
  assert.ok(s.includes('3 mails non reconnus') && s.includes('confirmation-commande@amazon.fr') && s.includes('parseur'), s);
});

const { grouperMessages } = require('../apps-script/Discord.js');

test('regroupement : plusieurs lignes par message sous la limite de 2000 caractères de Discord', () => {
  const lignes = Array.from({ length: 30 }, (_, i) => 'x'.repeat(100) + i);
  const paquets = grouperMessages(lignes, 1900);
  assert.ok(paquets.length > 1);
  assert.ok(paquets.every((p) => p.length <= 1900));
  assert.strictEqual(paquets.join('\n').split('\n').length, 30); // aucune ligne perdue ni coupée
});

test('regroupement : une ligne seule plus longue que la limite est coupée avec « … »', () => {
  const [p] = grouperMessages(['y'.repeat(5000)], 1900);
  assert.strictEqual(p.length, 1900);
  assert.ok(p.endsWith('…'));
});

test('regroupement : liste vide, aucun message', () => {
  assert.deepStrictEqual(grouperMessages([], 1900), []);
});
