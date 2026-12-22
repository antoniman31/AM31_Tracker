// Logique du site (ajout manuel). Fonctions pures : le stockage et l'écran sont testés au navigateur.
const test = require('node:test');
const assert = require('node:assert');
const C = require('../docs/colis.js');

const MAINTENANT = Date.UTC(2026, 11, 22, 10, 0);
const saisie = (x) => Object.assign({ nom: 'Article A', numero: '', transporteur: 'autre', prevue: '', statut: 'commande' }, x);

test('un colis sans nom est refusé avec un message qui dit quoi faire', () => {
  assert.throws(() => C.creerColis(saisie({ nom: '   ' }), MAINTENANT, 'id1'), /nom.*Saisis/i);
});

test('les champs sont nettoyés et bornés', () => {
  const c = C.creerColis(saisie({ nom: '  ' + 'x'.repeat(500), numero: ' XN 123 ', prevue: '2026-02-30', transporteur: 'inconnu', statut: 'zzz' }), MAINTENANT, 'id1');
  assert.strictEqual(c.nom.length, 120);
  assert.strictEqual(c.numero, 'XN123');
  assert.strictEqual(c.prevue, '');
  assert.strictEqual(c.transporteur, 'autre');
  assert.strictEqual(c.statut, 'commande');
});

test('modifier garde l\'identifiant et la date de création', () => {
  const c = C.creerColis(saisie(), MAINTENANT, 'id1');
  const m = C.modifierColis(c, saisie({ nom: 'B', statut: 'livre' }), MAINTENANT + 1000);
  assert.deepStrictEqual([m.id, m.creeLe, m.majLe, m.nom, m.statut], ['id1', MAINTENANT, MAINTENANT + 1000, 'B', 'livre']);
});

test('lien de suivi : numéro encodé, aucun lien sans numéro ou sans transporteur connu', () => {
  assert.strictEqual(C.lienSuivi({ transporteur: 'colissimo', numero: 'A&b' }), 'https://www.laposte.fr/outils/suivre-vos-envois?code=A%26b');
  assert.strictEqual(C.lienSuivi({ transporteur: 'colissimo', numero: '' }), null);
  assert.strictEqual(C.lienSuivi({ transporteur: 'autre', numero: '1' }), null);
});

test('tri : à retirer, puis en livraison, expédiés, commandés ; les livrés à part', () => {
  const l = ['commande', 'livre', 'a_retirer', 'expedie', 'en_livraison'].map((s, i) => C.creerColis(saisie({ statut: s }), MAINTENANT + i, s));
  assert.deepStrictEqual(C.grouper(l).map((g) => [g.titre, g.colis.map((c) => c.id)]), [
    ['À retirer', ['a_retirer']], ['En route', ['en_livraison', 'expedie']], ['Commandés', ['commande']], ['Livrés', ['livre']]]);
});

test('lecture du stockage : vide, valide, ou illisible (erreur, jamais de liste vide silencieuse)', () => {
  assert.deepStrictEqual(C.lire(null), []);
  const c = C.creerColis(saisie(), MAINTENANT, 'id1');
  assert.deepStrictEqual(C.lire(C.ecrire([c])), [c]);
  assert.throws(() => C.lire('{oups'), /illisible/);
  assert.throws(() => C.lire('{"a":1}'), /illisible/);
});

test('import : ajoute les inconnus, garde la version la plus récente, ne supprime rien', () => {
  const a = C.creerColis(saisie(), MAINTENANT, 'a');
  const b = C.creerColis(saisie({ nom: 'B' }), MAINTENANT, 'b');
  const aNeuf = C.modifierColis(a, saisie({ nom: 'A2' }), MAINTENANT + 5);
  assert.deepStrictEqual(C.fusionner([a, b], C.ecrire([aNeuf])).map((c) => c.nom), ['A2', 'B']);
  assert.deepStrictEqual(C.fusionner([aNeuf], C.ecrire([a, b])).map((c) => c.nom), ['A2', 'B']);
  assert.throws(() => C.fusionner([a], 'nimporte'), /illisible/);
});

test('date prévue affichée par rapport au jour de Paris, y compris autour du changement d\'heure', () => {
  // 28/03/2027 23:30 UTC = 29/03 à Paris (heure d'été).
  const soir = Date.UTC(2027, 2, 28, 23, 30);
  assert.strictEqual(C.libellePrevue('2027-03-29', soir), 'aujourd\'hui');
  assert.strictEqual(C.libellePrevue('2027-03-30', soir), 'demain');
  assert.strictEqual(C.libellePrevue('2027-03-28', soir), '28/03 (dépassée)');
  assert.strictEqual(C.libellePrevue('', soir), '');
});

test('À propos : mention exacte et version non vide', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const lis = (f) => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
  assert.match(lis('index.html'), /Fait par AntoniMan31\/Claude Code/);
  const g = { window: {} };
  vm.runInNewContext(lis('version.js'), g);
  assert.ok(g.window.VERSION.commit && g.window.VERSION.date);
});

test('compte à rebours : jours de Paris, retard, date inconnue', () => {
  const soir = Date.UTC(2027, 2, 28, 23, 30); // 29/03 à Paris
  const j = (prevue, statut) => C.compteARebours({ prevue, statut: statut || 'expedie' }, soir);
  assert.deepStrictEqual(j('2027-03-31'), { valeur: '2', unite: 'jours' });
  assert.deepStrictEqual(j('2027-03-30'), { valeur: '1', unite: 'jour' });
  assert.deepStrictEqual(j('2027-03-29'), { valeur: '0', unite: 'auj.' });
  assert.deepStrictEqual(j('2027-03-27'), { valeur: '2', unite: 'j de retard' });
  assert.deepStrictEqual(j(''), { valeur: '?', unite: 'date' });
  assert.deepStrictEqual(j('2027-03-27', 'livre'), { valeur: 'OK', unite: 'livré' });
});

test('en route : la livraison la plus proche d\'abord, les sans date à la fin', () => {
  const l = [['a', ''], ['b', '2026-12-30'], ['c', '2026-12-23']].map(([id, prevue]) => C.creerColis(saisie({ statut: 'expedie', prevue }), MAINTENANT, id));
  assert.deepStrictEqual(C.grouper(l)[0].colis.map((c) => c.id), ['c', 'b', 'a']);
});

test('transporteur deviné seulement sur un format connu', () => {
  const d = C.devinerTransporteur;
  assert.strictEqual(d('1Z 999 AA1 01 2345 6784'), 'ups');
  assert.strictEqual(d('xn000000000jb'), 'chronopost');
  assert.strictEqual(d('6Y00000000000'), 'colissimo');
  assert.strictEqual(d('CB000000000FR'), 'colissimo');
  assert.strictEqual(d('000000000000'), 'fedex');
  assert.strictEqual(d('00000000'), 'mondialrelay');
  assert.strictEqual(d('abc'), null);
});

test('barre d\'avancement : nombre d\'étapes remplies sur 4 selon le statut', () => {
  assert.deepStrictEqual(['commande', 'expedie', 'en_livraison', 'a_retirer', 'livre'].map(C.etapes), [1, 2, 3, 3, 4]);
});
