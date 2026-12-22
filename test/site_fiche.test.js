const test = require('node:test');
const assert = require('node:assert');
const C = require('../docs/colis.js');

const paris = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const T = Date.UTC(2026, 11, 22, 12);
const colis = () => C.creerColis({ nom: 'x', statut: 'commande' }, Date.UTC(2026, 9, 20, 10), 'a');

test('date d\'ajout corrigée : le premier passage suit, l\'heure reste', () => {
  const c = C.dateAjout(colis(), '2026-09-01', T);
  assert.strictEqual(paris.format(c.creeLe), '2026-09-01');
  assert.strictEqual(c.historique[0].le, c.creeLe);
  assert.strictEqual(c.majLe, T);
});

test('date d\'une étape : corrigée, ou ajoutée à sa place si elle manquait', () => {
  let c = C.modifierColis(colis(), Object.assign(colis(), { statut: 'livre' }), Date.UTC(2026, 11, 1, 9));
  c = C.dateEtape(c, 4, '2026-11-28', T);
  assert.strictEqual(paris.format(C.dateLivraison(c)), '2026-11-28');
  c = C.dateEtape(c, 2, '2026-10-22', T);
  assert.deepStrictEqual(c.historique.map((e) => [e.statut, paris.format(e.le)]),
    [['commande', '2026-10-20'], ['expedie', '2026-10-22'], ['livre', '2026-11-28']]);
  assert.strictEqual(c.statut, 'livre');
});

test('dates au bord de minuit et au changement d\'heure : le jour demandé, à Paris', () => {
  // 23 h 30 le 27/03/2027 à Paris ; le lendemain perd une heure.
  const c = C.creerColis({ nom: 'x' }, Date.UTC(2027, 2, 27, 22, 30), 'b');
  for (const jour of ['2027-03-28', '2027-03-29', '2026-10-25']) {
    assert.strictEqual(paris.format(C.dateAjout(c, jour, Date.UTC(2027, 5, 1)).creeLe), jour);
  }
});

test('date refusée si vide, impossible ou dans le futur', () => {
  for (const jour of ['', '2026-02-30', '2027-01-01']) {
    assert.throws(() => C.dateAjout(colis(), jour, T), /date/i, jour);
    assert.throws(() => C.dateEtape(colis(), 1, jour, T), /date/i, jour);
  }
});
