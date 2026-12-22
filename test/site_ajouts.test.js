const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const C = require('../docs/colis.js');

const T = Date.UTC(2026, 11, 22, 12, 0);
const s = (x) => Object.assign({ nom: 'A', numero: '', transporteur: 'autre', prevue: '', statut: 'commande' }, x);
const k = (id, x, quand) => C.creerColis(s(x), quand || T, id);

test('lien perso : nettoyé et relu', () => {
  const c = k('a', { lien: ' https://suivi.exemple.fr/AB12 ' });
  assert.strictEqual(c.lien, 'https://suivi.exemple.fr/AB12');
  assert.deepStrictEqual(C.lire(C.ecrire([c]))[0], c);
  assert.strictEqual(k('b', { lien: 'javascript:alert(1)' }).lien, '');
});

test('lien perso utilisé seulement pour un transporteur sans lien', () => {
  assert.strictEqual(C.lienSuivi(k('a', { lien: 'https://x.fr/1' })), 'https://x.fr/1');
  assert.strictEqual(C.lienSuivi(k('b', { transporteur: 'ups', numero: '1', lien: 'https://x.fr/1' })), 'https://www.ups.com/track?tracknum=1');
});

test('filtre par transporteur', () => {
  const l = [k('a', { transporteur: 'ups' }), k('b', { transporteur: 'amazon' })];
  assert.deepStrictEqual(C.choisir(l, { vue: 'encours', transporteur: 'ups' }).map((c) => c.id), ['a']);
});

test('rappel de retrait : événement à la date limite avec une alarme', () => {
  const ics = C.agenda(k('a', { retrait: '2026-12-30', prevue: '2026-12-23' }), T, 'retrait');
  assert.match(ics, /DTSTART;VALUE=DATE:20261230/);
  assert.match(ics, /SUMMARY:Retrait : A/);
  assert.match(ics, /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Retrait : A\r\nTRIGGER:-PT15H\r\nEND:VALARM/);
  assert.strictEqual(C.agenda(k('b', {}), T, 'retrait'), null);
});

test('rappel de sauvegarde après 30 jours sans export', () => {
  const vieux = [k('a', {}, T - 40 * 86400000)];
  assert.strictEqual(C.joursSansSauvegarde(vieux, 0, T), 40);
  assert.strictEqual(C.joursSansSauvegarde(vieux, T - 5 * 86400000, T), 0);
  assert.strictEqual(C.joursSansSauvegarde([k('b', {})], 0, T), 0);
  assert.strictEqual(C.joursSansSauvegarde([], 0, T), 0);
});

test('raccourci « Ajouter » dans le manifeste', () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(m.shortcuts[0].url, './?ajouter=1');
});
