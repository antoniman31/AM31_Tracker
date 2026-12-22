// Mail Amazon collé ou partagé dans le site : le texte seul, sans expéditeur ni objet fiables.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const C = require('../docs/colis.js');

const racine = path.join(__dirname, '..');
// Ce que l'on copie depuis un mail ouvert : le corps, sans les lignes d'en-tête des fixtures.
const corps = (nom) => fs.readFileSync(path.join(__dirname, 'fixtures', 'amazon', 'reel', nom + '.txt'), 'utf8')
  .split('\n').filter((l) => !/^(De|Objet|Jour \(Paris\))\s*:/.test(l)).join('\n');
const JEUDI = Date.UTC(2026, 11, 3, 12, 0);

test('les copies du parseur servies par le site sont identiques à celles du script', () => {
  for (const [a, b] of [['apps-script/dates.js', 'docs/mail/dates.js'], ['apps-script/parsers/amazon.js', 'docs/mail/parsers/amazon.js']]) {
    assert.strictEqual(fs.readFileSync(path.join(racine, b), 'utf8'), fs.readFileSync(path.join(racine, a), 'utf8'), `recopie ${a} dans ${b}`);
  }
});

test('mail « expédié » collé : nom, commande, statut et date', () => {
  const m = C.depuisMail(corps('reel_expedie'), JEUDI);
  assert.deepStrictEqual([m.commande, m.statut, m.prevue, m.transporteur], ['123-4567890-1234567', 'expedie', '2026-12-08', 'amazon']);
  assert.match(m.nom, /^Article exemple R1/);
});

test('mails « commandé », « en cours de livraison » et « livré » reconnus sur le texte seul', () => {
  assert.strictEqual(C.depuisMail(corps('reel_commande'), JEUDI).statut, 'commande');
  assert.strictEqual(C.depuisMail(corps('reel_en_livraison'), JEUDI).statut, 'en_livraison');
  assert.strictEqual(C.depuisMail(corps('reel_livre'), JEUDI).statut, 'livre');
});

test('la date du mail copiée avec le texte sert de point de départ', () => {
  const m = C.depuisMail('15 décembre 2026 à 17:23\n' + corps('reel_expedie'), JEUDI);
  assert.strictEqual(m.prevue, '2026-12-22');
});

test('un texte qui n\'est pas un mail Amazon rend null', () => {
  assert.strictEqual(C.depuisMail('XN000000000JB', JEUDI), null);
  assert.strictEqual(C.depuisMail('Commande 123-4567890-1234567', JEUDI), null);
});

test('mails successifs d\'une même commande : le statut avance, ne recule jamais, le nom reste', () => {
  const suite = (colis, texte) => C.appliquerMail(colis, C.depuisMail(texte, JEUDI), JEUDI, 'id1');
  const a = suite(null, corps('reel_commande'));
  const b = suite(Object.assign({}, a, { nom: 'Mon nom' }), corps('reel_livre'));
  assert.deepStrictEqual([b.id, b.nom, b.statut, b.historique.length], ['id1', 'Mon nom', 'livre', 2]);
  assert.strictEqual(suite(b, corps('reel_expedie')).statut, 'livre');
});
