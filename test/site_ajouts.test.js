const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const C = require('../docs/colis.js');

const T = Date.UTC(2026, 11, 22, 12, 0);
const s = (x) => Object.assign({ nom: 'A', numero: '', transporteur: 'autre', prevue: '', statut: 'commande' }, x);
const k = (id, x, quand) => C.creerColis(s(x), quand || T, id);

test('prix, retour, garantie, remboursement et lien perso : nettoyés et relus', () => {
  const c = k('a', { prix: ' 1 240,5 € ', retour: '2027-01-21', garantie: '2028-12-22', rembourse: 'on', lien: ' https://suivi.exemple.fr/AB12 ' });
  assert.deepStrictEqual([c.prix, c.retour, c.garantie, c.rembourse, c.lien], ['1240.50', '2027-01-21', '2028-12-22', true, 'https://suivi.exemple.fr/AB12']);
  assert.deepStrictEqual(C.lire(C.ecrire([c]))[0], c);
  assert.strictEqual(k('b', { lien: 'javascript:alert(1)' }).lien, '');
  assert.throws(() => k('c', { prix: 'douze' }), /prix.*Saisis/i);
});

test('lien perso utilisé seulement pour un transporteur sans lien', () => {
  assert.strictEqual(C.lienSuivi(k('a', { lien: 'https://x.fr/1' })), 'https://x.fr/1');
  assert.strictEqual(C.lienSuivi(k('b', { transporteur: 'ups', numero: '1', lien: 'https://x.fr/1' })), 'https://www.ups.com/track?tracknum=1');
});

test('filtre par transporteur', () => {
  const l = [k('a', { transporteur: 'ups' }), k('b', { transporteur: 'amazon' })];
  assert.deepStrictEqual(C.choisir(l, { vue: 'encours', transporteur: 'ups' }).map((c) => c.id), ['a']);
});

test('total des prix, au centime', () => {
  assert.strictEqual(C.total([k('a', { prix: '0,1' }), k('b', { prix: '0,2' }), k('c', {})]), 0.3);
});

test('rappel de retrait : événement à la date limite avec une alarme', () => {
  const ics = C.agenda(k('a', { retrait: '2026-12-30', prevue: '2026-12-23' }), T, 'retrait');
  assert.match(ics, /DTSTART;VALUE=DATE:20261230/);
  assert.match(ics, /SUMMARY:Retrait : A/);
  assert.match(ics, /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Retrait : A\r\nTRIGGER:-PT15H\r\nEND:VALARM/);
  assert.strictEqual(C.agenda(k('b', {}), T, 'retrait'), null);
});

test('statistiques : mois de Paris, année, transporteurs et dépense sans les remboursés', () => {
  const l = [k('a', { transporteur: 'amazon', prix: '10' }), k('b', { transporteur: 'amazon', prix: '5', rembourse: true }),
    // 30/11 23:30 UTC = 01/12 à Paris.
    k('c', { transporteur: 'ups' }, Date.UTC(2026, 10, 30, 23, 30)), k('d', {}, Date.UTC(2025, 11, 1))];
  const r = C.statistiques(l, T);
  assert.deepStrictEqual([r.annee, r.colisAnnee, r.depense], ['2026', 3, 10]);
  assert.deepStrictEqual(r.mois.map((m) => m.n), [0, 0, 0, 0, 0, 3]);
  assert.strictEqual(r.mois[5].mois, '2026-12');
  assert.deepStrictEqual(r.transporteurs.map((t) => [t.cle, t.n]), [['amazon', 2], ['ups', 1], ['autre', 1]]);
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
