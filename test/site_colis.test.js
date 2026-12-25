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

test('nouveaux champs : note, commande, catégorie, photo et retrait, nettoyés', () => {
  const c = C.creerColis(saisie({ note: ' fragile ', commande: ' 123-4567890-1234567 ', categorie: 'jeux', retrait: '2026-12-30', photo: 'data:image/jpeg;base64,QUJD' }), MAINTENANT, 'id1');
  assert.deepStrictEqual([c.note, c.commande, c.categorie, c.retrait, c.photo], ['fragile', '123-4567890-1234567', 'jeux', '2026-12-30', 'data:image/jpeg;base64,QUJD']);
  const d = C.creerColis(saisie({ categorie: 'zzz', photo: 'https://exemple.fr/x.jpg' }), MAINTENANT, 'id2');
  assert.deepStrictEqual([d.categorie, d.photo, d.archive], ['autre', '', false]);
});

test('historique : une ligne à la création, une à chaque changement de statut seulement', () => {
  const a = C.creerColis(saisie(), MAINTENANT, 'a');
  const b = C.modifierColis(a, saisie({ nom: 'B' }), MAINTENANT + 1);
  const c = C.modifierColis(b, saisie({ statut: 'expedie' }), MAINTENANT + 2);
  assert.deepStrictEqual(c.historique, [{ statut: 'commande', le: MAINTENANT }, { statut: 'expedie', le: MAINTENANT + 2 }]);
  assert.deepStrictEqual(C.lire(C.ecrire([c]))[0].historique, c.historique);
});

test('archive : conservée à la lecture et à la modification', () => {
  const a = C.archiver(C.creerColis(saisie(), MAINTENANT, 'a'), true, MAINTENANT + 1);
  assert.strictEqual(C.lire(C.ecrire([a]))[0].archive, true);
  assert.strictEqual(C.modifierColis(a, saisie(), MAINTENANT + 2).archive, true);
});

test('une sauvegarde de l\'ancienne version se relit', () => {
  const v1 = JSON.stringify({ version: 1, colis: [{ id: 'x', nom: 'Vieux', numero: '', transporteur: 'autre', prevue: '', statut: 'livre', creeLe: 1, majLe: 2 }] });
  const [c] = C.lire(v1);
  assert.deepStrictEqual([c.nom, c.archive, c.note, c.categorie], ['Vieux', false, '', 'autre']);
});

test('vues, recherche, filtre et tri', () => {
  const k = (id, x) => C.creerColis(saisie(x), MAINTENANT, id);
  const l = [k('a', { nom: 'Zèbre', prevue: '2026-12-30' }), k('b', { nom: 'Âne', prevue: '2026-12-23', categorie: 'jeux' }),
    k('c', { statut: 'livre' }), k('d', { statut: 'a_retirer' }), C.archiver(k('e', {}), true, MAINTENANT)];
  const ids = (o) => C.choisir(l, Object.assign({ vue: 'encours', recherche: '', categorie: '', tri: 'date' }, o)).map((c) => c.id);
  assert.deepStrictEqual(ids({}), ['d', 'b', 'a']);
  assert.deepStrictEqual(ids({ vue: 'livres' }).sort(), ['c', 'e']);
  assert.deepStrictEqual(ids({ recherche: 'zebre' }), ['a']);
  assert.deepStrictEqual(ids({ categorie: 'jeux' }), ['b']);
  assert.deepStrictEqual(ids({ tri: 'nom' }), ['b', 'd', 'a']);
});

test('quand : libellé de la date en heure de Paris', () => {
  const soir = Date.UTC(2027, 2, 28, 23, 30); // lundi 29/03 à Paris
  const q = (prevue, statut) => C.quand({ prevue, statut: statut || 'expedie' }, soir);
  assert.strictEqual(q('2027-03-29'), 'Aujourd\'hui');
  assert.strictEqual(q('2027-03-30'), 'Demain');
  assert.strictEqual(q('2027-04-01'), 'Jeudi');
  assert.strictEqual(q('2027-04-12'), '12 Avril');
  // Jour sur deux chiffres ; l'année, sur deux chiffres aussi, seulement si ce n'est pas l'année en cours.
  assert.strictEqual(q('2027-05-03'), '03 Mai');
  assert.strictEqual(q('2028-04-02'), '02 Avril 28');
  assert.strictEqual(q('2027-03-27'), 'En retard');
  assert.strictEqual(q(''), 'Bientôt');
  assert.strictEqual(q('2027-03-27', 'livre'), 'Livré');
});

test('texte collé ou partagé : numéro, commande Amazon, lien de suivi', () => {
  const e = C.extraire;
  assert.deepStrictEqual(e('Ta commande n° 123-4567890-1234567 est partie'), { numero: '', transporteur: 'amazon', commande: '123-4567890-1234567' });
  assert.deepStrictEqual(e('Suivi : XN000000000JB, merci'), { numero: 'XN000000000JB', transporteur: 'chronopost', commande: '' });
  assert.deepStrictEqual(e('https://www.laposte.fr/outils/suivre-vos-envois?code=6Y00000000000'), { numero: '6Y00000000000', transporteur: 'colissimo', commande: '' });
  assert.deepStrictEqual(e('https://www.ups.com/track?tracknum=ABC123'), { numero: 'ABC123', transporteur: 'ups', commande: '' });
  assert.deepStrictEqual(e('bonjour'), { numero: '', transporteur: 'autre', commande: '' });
});

test('agenda : un événement d\'une journée, texte échappé, rien sans date', () => {
  const ics = C.agenda({ id: 'i1', nom: 'A, B; C', prevue: '2026-12-31', numero: '', transporteur: 'autre' }, MAINTENANT);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
  assert.match(ics, /SUMMARY:Livraison : A\\, B\\; C/);
  assert.strictEqual(C.agenda({ prevue: '' }, MAINTENANT), null);
});

test('compte à rebours : jours avant la date prévue, en jours de Paris', () => {
  // 23:30 à Paris le 23/12 : la veille en UTC ne doit pas fausser le compte.
  const soir = Date.parse('2026-12-23T22:30:00Z');
  const r = (prevue, statut) => C.rebours({ prevue, statut: statut || 'expedie' }, soir);
  assert.strictEqual(r('2027-02-02'), 'J-41');
  assert.strictEqual(r('2026-12-24'), 'J-1');
  assert.strictEqual(r('2026-12-23'), 'J-0');
  assert.strictEqual(r('2026-12-20'), 'J+3');
  // Changement d'heure du 29/03/2027 : un jour de 23 heures compte pour un jour.
  assert.strictEqual(C.rebours({ prevue: '2027-03-29', statut: 'expedie' }, Date.parse('2027-03-27T23:00:00Z')), 'J-1');
  assert.strictEqual(r(''), '');
  assert.strictEqual(r('2027-02-02', 'livre'), '');
  assert.strictEqual(r('2027-02-02', 'a_retirer'), '', 'en relais, la date prévue ne compte plus');
});

test('Amazon : le lien ouvre le suivi quand son numéro est connu', () => {
  const liste = C.lienSuivi({ transporteur: 'amazon' });
  assert.strictEqual(C.lienSuivi({ transporteur: 'amazon', commande: '123-1234567-1234567' }),
    'https://www.amazon.fr/progress-tracker/package?itemId=x&orderId=123-1234567-1234567');
  // Un numéro saisi à la main et mal formé ne doit pas mener à une page d'erreur.
  assert.strictEqual(C.lienSuivi({ transporteur: 'amazon', commande: 'abc&x=1' }), liste);
});

test('Amazon en plusieurs colis : la commande au lieu du suivi, et le choix se garde', () => {
  const saisie = { nom: 'Jeu', transporteur: 'amazon', commande: '123-1234567-1234567', plusieurs: '1' };
  const c = C.creerColis(saisie, 1000, 'a');
  assert.strictEqual(c.plusieurs, true);
  assert.strictEqual(C.lienSuivi(c), 'https://www.amazon.fr/gp/your-account/order-details?orderID=123-1234567-1234567');
  assert.strictEqual(C.appliquerMail(c, { statut: 'expedie' }, 2000, 'x').plusieurs, true, 'un mail ne décoche pas la case');
  // Case décochée : le formulaire n'envoie pas le champ.
  const d = C.modifierColis(c, { nom: 'Jeu', transporteur: 'amazon', commande: c.commande }, 3000);
  assert.ok(!d.plusieurs);
  assert.ok(C.lienSuivi(d).includes('progress-tracker'));
});

test('Amazon : livré depuis plus de 90 jours, la commande remplace le suivi', () => {
  const jour = 864e5, T = Date.parse('2026-12-24T12:00:00Z');
  const k = (statut, age) => ({ transporteur: 'amazon', commande: '123-1234567-1234567', statut, historique: [{ statut, le: T - age * jour }], majLe: T });
  assert.ok(C.lienSuivi(k('livre', 89), T).includes('progress-tracker'));
  assert.ok(C.lienSuivi(k('livre', 91), T).includes('order-details'));
  // Une précommande en cours, même ancienne, garde le suivi.
  assert.ok(C.lienSuivi(k('commande', 200), T).includes('progress-tracker'));
});

test('étapes cochées à la main : date choisie, point relais et « Retiré »', () => {
  const T = Date.parse('2026-12-24T12:00:00Z'), jour = (c, s) => C.jourParis(c.historique.filter((e) => e.statut === s).pop().le);
  let c = C.creerColis({ nom: 'Jeu', transporteur: 'amazon' }, Date.parse('2026-12-01T09:00:00Z'), 'a');
  c = C.cocher(c, 2, '2026-12-22', false, T);
  assert.deepStrictEqual([c.statut, jour(c, 'expedie')], ['expedie', '2026-12-22']);
  c = C.cocher(c, 3, '2026-12-23', true, T);
  assert.deepStrictEqual([c.statut, C.relais(c), C.nomStatut(c)], ['a_retirer', true, 'À retirer']);
  c = C.cocher(c, 4, '2026-12-24', true, T);
  assert.deepStrictEqual([c.statut, C.nomStatut(c), C.quand(c, T)], ['livre', 'Retiré', 'Retiré']);
  assert.ok(C.libelleLivraison(c, T).startsWith('Retiré le '));
  // « Marquer livré » (menu, glissement) d'un colis à retirer garde le relais.
  const d = C.modifierColis(c, Object.assign({}, c, { statut: 'livre' }), T);
  assert.strictEqual(C.nomStatut(d), 'Retiré');
  // Revenir en arrière efface les étapes d'après, sans inventer de date.
  const r = C.revenir(c, 2, T);
  assert.deepStrictEqual([r.statut, jour(r, 'expedie'), r.historique.length, C.relais(r)], ['expedie', '2026-12-22', 2, false]);
  // Changer « où » sur un colis retiré le remet en livraison à domicile.
  const m = C.dater(c, 4, '2026-12-24', false, T);
  assert.deepStrictEqual([C.relais(m), C.nomStatut(m)], [false, 'Livré']);
  assert.throws(() => C.cocher(c, 4, '2026-12-25', false, T), /futur/);
});

test('lieu de livraison : Mondial Relay en relais dès le départ, choix gardé avant et après l’étape', () => {
  const T = Date.parse('2026-12-24T12:00:00Z');
  const neuf = (transporteur) => C.creerColis({ nom: 'Robe', transporteur }, T - 864e5, 'a');
  assert.deepStrictEqual([C.lieuRelais(neuf('mondialrelay')), C.lieuRelais(neuf('colissimo'))], [true, false]);
  // Choisi avant l'étape : retenu, sans rien cocher, et conservé par une modification.
  let c = C.situer(neuf('colissimo'), true, T);
  assert.deepStrictEqual([c.statut, c.historique.length, C.lieuRelais(c)], ['commande', 1, true]);
  assert.strictEqual(C.lieuRelais(C.modifierColis(c, { nom: 'Robe', transporteur: 'colissimo', statut: 'expedie' }, T)), true);
  assert.strictEqual(C.lieuRelais(C.lire(C.ecrire([c]))[0]), true);
  // Sur une étape déjà cochée, le choix s'applique sans redonner la date.
  c = C.cocher(c, 3, '2026-12-24', false, T);
  const le = c.historique[c.historique.length - 1].le;
  c = C.situer(c, true, T + 1000);
  assert.deepStrictEqual([c.statut, C.nomStatut(c), c.historique[c.historique.length - 1].le], ['a_retirer', 'À retirer', le]);
  c = C.situer(c, false, T + 2000);
  assert.deepStrictEqual([c.statut, C.relais(c)], ['en_livraison', false]);
  // « Marquer livré » d'un Mondial Relay sans étape de livraison : il a été retiré.
  const m = neuf('mondialrelay');
  assert.strictEqual(C.nomStatut(C.modifierColis(m, Object.assign({}, m, { statut: 'livre' }), T)), 'Retiré');
});

test('cadrage de la photo : gardé avec une photo, refusé s\'il est mal formé', () => {
  const photo = 'data:image/jpeg;base64,AAAA', faire = (x) => C.creerColis(Object.assign({ nom: 'Jeu' }, x), 1, 'a').cadrage;
  assert.strictEqual(faire({ photo, cadrage: '50,20' }), '50,20');
  assert.strictEqual(faire({ photo, cadrage: '0,100' }), '0,100');
  for (const cadrage of ['50,50', '101,0', '-1,0', '10', 'left top', '1,2;color:red', undefined]) assert.strictEqual(faire({ photo, cadrage }), undefined, String(cadrage));
  assert.strictEqual(faire({ cadrage: '50,20' }), undefined, 'sans photo');
  const c = C.creerColis({ nom: 'Jeu', photo, cadrage: '50,20' }, 1, 'a');
  assert.strictEqual(C.modifierColis(c, Object.assign({}, c, { categorie: 'sport' }), 2).cadrage, '50,20');
});

test('intertitres de « En cours » : rangés par arrivée, en jours de Paris', () => {
  const soir = Date.parse('2026-12-22T23:30:00Z'); // déjà le 23 à Paris
  const g = (prevue, statut) => C.groupeArrivee({ prevue, statut: statut || 'expedie' }, soir);
  assert.deepStrictEqual(['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-29', '2026-12-30', ''].map((d) => g(d)),
    ['En retard', 'Aujourd’hui', 'Cette semaine', 'Cette semaine', 'Plus tard', 'Sans date']);
  assert.strictEqual(g('2027-01-30', 'a_retirer'), 'À retirer');
});
