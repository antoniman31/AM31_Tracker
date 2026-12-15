// Tests de la logique de mise à jour d'une commande (lot 1). Écrits avant le code.
const test = require('node:test');
const assert = require('node:assert');
const { planifierMail } = require('../apps-script/Logique.js');

const J = '2026-12-12';
function mail(type, statut, articles, extra) {
  return Object.assign({ type, statut, numeroCommande: '123-4567890-1234567', articles,
    livraisonPrevue: null, livraisonBrute: null, livreLe: null, creneau: null, expeditionId: null }, extra || {});
}
const ctx = (jour, id) => ({ jourReception: jour || J, idMessage: id || 'm1' });

test('nouvelle commande : une ligne, chaque article « commande », notification', () => {
  const r = planifierMail(mail('commande', 'commande', ['A', 'B'], { livraisonPrevue: '2026-12-16' }), null, ctx());
  assert.strictEqual(r.action, 'maj');
  assert.strictEqual(r.commande.numeroCommande, '123-4567890-1234567');
  assert.deepStrictEqual(r.commande.articles, [{ titre: 'A', statut: 'commande' }, { titre: 'B', statut: 'commande' }]);
  assert.strictEqual(r.commande.statut, 'commande');
  assert.strictEqual(r.commande.livraisonPrevue, '2026-12-16');
  assert.strictEqual(r.notification.statut, 'commande');
  assert.deepStrictEqual(r.notification.titres, ['A', 'B']);
  assert.strictEqual(r.evenement.idMessage, 'm1');
});

test('expédition partielle : seuls les articles du mail changent, la commande reste au moins avancé', () => {
  const c = planifierMail(mail('commande', 'commande', ['A', 'B', 'C']), null, ctx()).commande;
  const r = planifierMail(mail('expedie', 'expedie', ['A', 'B']), c, ctx('2026-12-15', 'm2'));
  assert.deepStrictEqual(r.commande.articles.map((a) => a.statut), ['expedie', 'expedie', 'commande']);
  assert.strictEqual(r.commande.statut, 'commande');
  assert.deepStrictEqual(r.notification.titres, ['A', 'B']);
  assert.strictEqual(r.notification.statut, 'expedie');
  assert.strictEqual(r.notification.sur, 3); // 2 articles sur 3 de la commande
});

test('dernier colis expédié : la commande passe à « expédié »', () => {
  let c = planifierMail(mail('commande', 'commande', ['A', 'B']), null, ctx()).commande;
  c = planifierMail(mail('expedie', 'expedie', ['A']), c, ctx()).commande;
  const r = planifierMail(mail('expedie', 'expedie', ['B']), c, ctx());
  assert.strictEqual(r.commande.statut, 'expedie');
});

test('mail en désordre (« commandé » après « expédié ») : rien ne recule, pas de notification, événement gardé', () => {
  let c = planifierMail(mail('commande', 'commande', ['A'], { livraisonPrevue: '2026-12-16' }), null, ctx()).commande;
  c = planifierMail(mail('expedie', 'expedie', ['A'], { livraisonPrevue: '2026-12-17' }), c, ctx()).commande;
  const r = planifierMail(mail('commande', 'commande', ['A'], { livraisonPrevue: '2026-12-16' }), c, ctx('2026-12-18', 'm9'));
  assert.strictEqual(r.commande.articles[0].statut, 'expedie');
  assert.strictEqual(r.commande.livraisonPrevue, '2026-12-17'); // la date du mail ancien n'écrase pas
  assert.strictEqual(r.notification, null);
  assert.strictEqual(r.evenement.idMessage, 'm9');
});

test('livré : statut livre, jour de livraison enregistré, notification', () => {
  let c = planifierMail(mail('expedie', 'expedie', ['A']), null, ctx()).commande;
  const r = planifierMail(mail('livre', 'livre', ['A'], { livreLe: '2026-12-15' }), c, ctx('2026-12-15'));
  assert.strictEqual(r.commande.statut, 'livre');
  assert.strictEqual(r.commande.livreLe, '2026-12-15');
  assert.strictEqual(r.notification.statut, 'livre');
});

test('« en livraison » : créneau et jour gardés, mentionnés dans la notification', () => {
  let c = planifierMail(mail('expedie', 'expedie', ['A']), null, ctx()).commande;
  const r = planifierMail(mail('en_livraison', 'en_livraison', ['A'], { livraisonPrevue: '2026-12-15', creneau: '15:15-16:15' }), c, ctx('2026-12-15'));
  assert.strictEqual(r.commande.creneau, '15:15-16:15');
  assert.strictEqual(r.notification.creneau, '15:15-16:15');
  assert.strictEqual(r.notification.livraisonPrevue, '2026-12-15');
});

test('article annulé : il sort du calcul de la commande, qui continue avec les autres', () => {
  let c = planifierMail(mail('commande', 'commande', ['A', 'B']), null, ctx()).commande;
  c = planifierMail(mail('expedie', 'expedie', ['A']), c, ctx()).commande;
  const r = planifierMail(mail('annule', 'annule', ['B']), c, ctx());
  assert.strictEqual(r.commande.articles[1].statut, 'annule');
  assert.strictEqual(r.commande.statut, 'expedie');
  assert.strictEqual(r.notification.statut, 'annule');
});

test('tous les articles annulés : la commande est annulée', () => {
  const c = planifierMail(mail('commande', 'commande', ['A', 'B']), null, ctx()).commande;
  const r = planifierMail(mail('annule', 'annule', ['A', 'B']), c, ctx());
  assert.strictEqual(r.commande.statut, 'annule');
});

test('annulation sans liste d\'articles : toute la commande est annulée', () => {
  const c = planifierMail(mail('commande', 'commande', ['A', 'B']), null, ctx()).commande;
  const r = planifierMail(mail('annule', 'annule', []), c, ctx());
  assert.deepStrictEqual(r.commande.articles.map((a) => a.statut), ['annule', 'annule']);
});

test('mise à jour de date : aucun statut ne change, la nouvelle date est enregistrée et notifiée', () => {
  const c = planifierMail(mail('commande', 'commande', ['A'], { livraisonPrevue: '2026-12-16' }), null, ctx()).commande;
  const r = planifierMail(mail('date_modifiee', null, ['A'], { livraisonPrevue: '2027-02-18' }), c, ctx('2026-12-14'));
  assert.strictEqual(r.commande.articles[0].statut, 'commande');
  assert.strictEqual(r.commande.livraisonPrevue, '2027-02-18');
  assert.strictEqual(r.notification.type, 'date_modifiee');
  assert.strictEqual(r.notification.livraisonPrevue, '2027-02-18');
});

test('mise à jour de date identique : pas de notification', () => {
  const c = planifierMail(mail('commande', 'commande', ['A'], { livraisonPrevue: '2026-12-16' }), null, ctx()).commande;
  const r = planifierMail(mail('date_modifiee', null, ['A'], { livraisonPrevue: '2026-12-16' }), c, ctx());
  assert.strictEqual(r.notification, null);
});

test('mise à jour de date sur une commande inconnue : commande créée au statut « commande »', () => {
  const r = planifierMail(mail('date_modifiee', null, ['A'], { livraisonPrevue: '2027-02-18' }), null, ctx());
  assert.strictEqual(r.commande.articles[0].statut, 'commande');
});

test('article d\'un mail absent de la commande : ajouté (commande modifiée à la main ou mail manqué)', () => {
  const c = planifierMail(mail('commande', 'commande', ['A']), null, ctx()).commande;
  const r = planifierMail(mail('expedie', 'expedie', ['Z']), c, ctx());
  assert.deepStrictEqual(r.commande.articles.map((a) => a.titre), ['A', 'Z']);
});

test('titres comparés sans tenir compte des espaces en trop', () => {
  const c = planifierMail(mail('commande', 'commande', ['Article  A ']), null, ctx()).commande;
  const r = planifierMail(mail('expedie', 'expedie', ['Article A']), c, ctx());
  assert.strictEqual(r.commande.articles.length, 1);
  assert.strictEqual(r.commande.articles[0].statut, 'expedie');
});

test('mail « ignore » ou « non_reconnu » : aucune modification de commande', () => {
  assert.strictEqual(planifierMail({ type: 'ignore', raison: 'promo' }, null, ctx()).action, 'ignorer');
  const r = planifierMail({ type: 'non_reconnu', raison: 'objet' }, null, ctx());
  assert.strictEqual(r.action, 'non_reconnu');
  assert.strictEqual(r.commande, undefined);
});

test('la commande reçue n\'est jamais modifiée en place', () => {
  const c = planifierMail(mail('commande', 'commande', ['A']), null, ctx()).commande;
  const copie = JSON.stringify(c);
  planifierMail(mail('expedie', 'expedie', ['A']), c, ctx());
  assert.strictEqual(JSON.stringify(c), copie);
});

test('un statut inconnu dans la Sheet (corrigée à la main) lève une erreur claire', () => {
  const c = { numeroCommande: '123-4567890-1234567', articles: [{ titre: 'A', statut: 'bidule' }], statut: 'bidule' };
  assert.throws(() => planifierMail(mail('expedie', 'expedie', ['A']), c, ctx()), /statut inconnu/);
});

test('la notification garde le statut d\'avant, pour écrire « expédié → livré »', () => {
  let c = planifierMail(mail('commande', 'commande', ['A']), null, ctx()).commande;
  assert.strictEqual(planifierMail(mail('commande', 'commande', ['A']), null, ctx()).notification.avant, null);
  const r = planifierMail(mail('expedie', 'expedie', ['A']), c, ctx());
  assert.strictEqual(r.notification.avant, 'commande');
});
