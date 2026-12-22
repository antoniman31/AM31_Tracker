// Conversion commande <-> ligne de la Sheet (onglet Colis). La Sheet peut être corrigée à la main :
// la lecture tolère espaces, lignes vides et dates converties par Sheets.
const test = require('node:test');
const assert = require('node:assert');
const { ENTETES_COLIS, commandeVersLigne, ligneVersCommande, cleCommande } = require('../apps-script/Lignes.js');

const commande = { marchand: 'Amazon', numeroCommande: '123-4567890-1234567', statut: 'commande',
  articles: [{ titre: 'Article A', statut: 'expedie' }, { titre: 'Article | B', statut: 'commande' }],
  livraisonPrevue: '2026-12-16', creneau: '15:15-16:15', livreLe: null };

test('clé de ligne : marchand + n° de commande', () => {
  assert.strictEqual(cleCommande('Amazon', '123-4567890-1234567'), 'amazon:123-4567890-1234567');
});

test('aller-retour : la commande revient identique, même avec « | » dans un titre', () => {
  const ligne = commandeVersLigne(commande, '2026-12-15');
  assert.strictEqual(ligne.length, ENTETES_COLIS.length);
  assert.deepStrictEqual(ligneVersCommande(ligne), commande);
});

test('cellules vides : null, pas de chaîne vide', () => {
  const c = ligneVersCommande(['amazon:1', 'Amazon', '123-4567890-1234567', '', '', '', '', '', '']);
  assert.strictEqual(c.livraisonPrevue, null);
  assert.strictEqual(c.creneau, null);
  assert.deepStrictEqual(c.articles, []);
});

test('articles corrigés à la main : espaces, lignes vides, casse du statut tolérés', () => {
  const ligne = commandeVersLigne(commande, '2026-12-15');
  ligne[ENTETES_COLIS.indexOf('articles')] = '  Expedie |  Article A  \n\n livre|Article C\n';
  assert.deepStrictEqual(ligneVersCommande(ligne).articles, [{ titre: 'Article A', statut: 'expedie' }, { titre: 'Article C', statut: 'livre' }]);
});

test('une ligne d\'article sans statut compte comme « commande »', () => {
  const ligne = commandeVersLigne(commande, '2026-12-15');
  ligne[ENTETES_COLIS.indexOf('articles')] = 'Article seul';
  assert.deepStrictEqual(ligneVersCommande(ligne).articles, [{ titre: 'Article seul', statut: 'commande' }]);
});

test('Sheets convertit les dates en objets Date : lues comme des jours de Paris', () => {
  const ligne = commandeVersLigne(commande, '2026-12-15');
  ligne[ENTETES_COLIS.indexOf('livraisonPrevue')] = new Date(Date.UTC(2026, 11, 16, 0, 0, 0)); // minuit UTC = 01:00 à Paris
  assert.strictEqual(ligneVersCommande(ligne).livraisonPrevue, '2026-12-16');
});

test('un statut inconnu écrit à la main est gardé tel quel (l\'erreur claire vient de statuts.js)', () => {
  const ligne = commandeVersLigne(commande, '2026-12-15');
  ligne[ENTETES_COLIS.indexOf('articles')] = 'bidule|Article A';
  assert.strictEqual(ligneVersCommande(ligne).articles[0].statut, 'bidule');
});
