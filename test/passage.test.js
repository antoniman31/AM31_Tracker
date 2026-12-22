// Passage de bout en bout avec de FAUX services Google (en mémoire) : vérifie le câblage de Code.js,
// Sheet.js, Gmail.js et le chargement de tous les fichiers dans une portée globale partagée, comme
// Apps Script, dans plusieurs ordres. Ne prouve rien sur le vrai comportement de Google : seul un
// passage réel (à vérifier sur le compte d'Antoni) le fait.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RACINE = path.join(__dirname, '..', 'apps-script');
const FICHIERS = ['dates.js', 'statuts.js', 'parsers/amazon.js', 'Logique.js', 'Lignes.js', 'Discord.js', 'Alertes.js',
  'Sheet.js', 'Gmail.js', 'Code.js'];

function fixture(nom) {
  const brut = fs.readFileSync(path.join(__dirname, 'fixtures', 'amazon', 'reel', nom), 'utf8');
  const [entete, ...reste] = brut.split('\n\n');
  const champ = (cle) => entete.split('\n').find((l) => l.startsWith(cle + ':')).slice(cle.length + 1).trim();
  const jour = champ('Jour (Paris)');
  return { id: 'msg-' + nom, from: champ('De'), subject: champ('Objet'), ms: Date.parse(jour + 'T12:00:00Z'), body: reste.join('\n\n') };
}

function fausseFeuille() {
  const lignes = [];
  return {
    lignes,
    getLastRow: () => lignes.length,
    getMaxRows: () => 1000,
    getSheetId: () => 1,
    getRange(r, c, nr = 1, nc = 1) {
      return {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (lignes[r - 1 + i] || [])[c - 1 + j] ?? '')),
        setValues: (v) => v.forEach((l, i) => l.forEach((x, j) => { (lignes[r - 1 + i] = lignes[r - 1 + i] || [])[c - 1 + j] = x; })),
        setNumberFormat: () => {}
      };
    }
  };
}

// monde = { ctx, feuilles, envois, props, journal, gmail: { mails }, discord: { code } }
function creerMonde(ordre, options = {}) {
  const feuilles = {};
  const classeur = {
    getId: () => 'FAUX-ID', getUrl: () => 'faux://sheet',
    getSheetByName: (n) => feuilles[n] || null,
    insertSheet: (n) => (feuilles[n] = fausseFeuille()),
    getSheets: () => Object.values(feuilles), deleteSheet: () => {}
  };
  const stock = Object.assign({}, options.props || {});
  const monde = { feuilles, envois: [], journal: [], gmail: { mails: [] }, discord: { code: 204 }, verrou: true, stock };
  const ctx = vm.createContext({
    Logger: { log: (m) => monde.journal.push(String(m)) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (k in stock ? stock[k] : null), setProperty: (k, v) => { stock[k] = v; } }) },
    SpreadsheetApp: { create: () => classeur, openById: () => classeur, flush: () => {} },
    LockService: { getScriptLock: () => ({ tryLock: () => monde.verrou, releaseLock: () => {} }) },
    GmailApp: { search: () => [{ getMessages: () => monde.gmail.mails.map((m) => ({
      getId: () => m.id, getFrom: () => m.from, getSubject: () => m.subject,
      getDate: () => new Date(m.ms), getPlainBody: () => m.body })) }] },
    UrlFetchApp: { fetch: (url, opt) => {
      monde.envois.push(JSON.parse(opt.payload).content);
      return { getResponseCode: () => monde.discord.code, getContentText: () => '{"retry_after":0.01}' };
    } },
    Utilities: { sleep: () => {} },
    ScriptApp: {}
  });
  ordre.forEach((f) => vm.runInContext(fs.readFileSync(path.join(RACINE, f), 'utf8'), ctx, { filename: f }));
  monde.ctx = ctx;
  monde.passage = () => vm.runInContext('passage()', ctx);
  return monde;
}

const avecWebhook = { props: { DISCORD_WEBHOOK: 'https://discord.example.com/webhook' } };

test('premier passage : Sheet créée, commande écrite, mail marqué traité, bilan Discord envoyé', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  assert.deepStrictEqual(Object.keys(m.feuilles).sort(), ['Colis', 'Mails traités', 'Non reconnus', 'Réglages', 'Événements'].sort());
  assert.strictEqual(m.feuilles['Colis'].lignes.length, 2); // en-têtes + 1 commande
  assert.ok(m.feuilles['Colis'].lignes[1][4].startsWith('commande|Article exemple R1'));
  assert.strictEqual(m.feuilles['Mails traités'].lignes[1][3], 'ok');
  assert.strictEqual(m.envois.length, 1);
  assert.ok(m.envois[0].startsWith('Premier passage : 1 mail(s) lu(s), 1 commande(s)'), m.envois[0]); // historique non notifié ligne par ligne
  assert.ok(m.stock.SHEET_ID);
});

test('les fichiers se chargent dans n\'importe quel ordre (Apps Script charge selon l\'éditeur)', () => {
  const inverse = FICHIERS.slice().reverse();
  const melange = ['Code.js', 'Gmail.js', 'Sheet.js', 'Lignes.js', 'Logique.js', 'parsers/amazon.js', 'Alertes.js', 'Discord.js', 'statuts.js', 'dates.js'];
  [inverse, melange].forEach((ordre) => {
    const m = creerMonde(ordre, avecWebhook);
    m.gmail.mails = [fixture('reel_commande.txt')];
    m.passage(); // premier passage : silencieux (bilan seul)
    m.gmail.mails = [fixture('reel_commande.txt'), fixture('reel_expedie.txt')];
    m.passage();
    assert.strictEqual(m.envois.length, 2, ordre.join(','));
    assert.ok(m.envois[1].includes('expédié'), m.envois[1]);
  });
});

test('deuxième passage sans nouveauté : aucune écriture, aucun envoi, très court', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  const avant = JSON.stringify(m.feuilles['Colis'].lignes) + m.feuilles['Événements'].lignes.length;
  m.passage();
  assert.strictEqual(m.envois.length, 1);
  assert.strictEqual(JSON.stringify(m.feuilles['Colis'].lignes) + m.feuilles['Événements'].lignes.length, avant);
  assert.ok(m.journal.some((l) => l.includes('rien de nouveau')));
});

test('« commandé » puis « expédié » : la même ligne est mise à jour, pas de doublon', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  m.gmail.mails = [fixture('reel_commande.txt'), fixture('reel_expedie.txt')];
  m.passage();
  assert.strictEqual(m.feuilles['Colis'].lignes.length, 2);
  assert.ok(m.feuilles['Colis'].lignes[1][4].startsWith('expedie|'));
  assert.ok(m.envois[1].includes('commandé → expédié'), m.envois[1]);
});

test('ligne corrigée à la main (statut en majuscules, espaces) : tolérée au passage suivant', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  m.feuilles['Colis'].lignes[1][4] = '  EXPEDIE | Article exemple R1 jeu pour console ';
  m.gmail.mails = [fixture('reel_commande.txt'), fixture('reel_expedie.txt')];
  m.passage();
  // L'article est déjà « expédié » (corrigé à la main) : ce mail ne change rien, donc aucune notification.
  assert.strictEqual(m.envois.length, 1);
  assert.ok(!m.envois.some((e) => e.includes('Erreur')), m.envois.join('|'));
  assert.ok(m.feuilles['Colis'].lignes[1][4].startsWith('expedie|Article exemple R1 jeu pour console'));
});

test('webhook absent : la Sheet est écrite, la notification attend dans la file et part ensuite', () => {
  const m = creerMonde(FICHIERS);
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  assert.strictEqual(m.envois.length, 0);
  assert.strictEqual(m.feuilles['Colis'].lignes.length, 2);
  assert.strictEqual(JSON.parse(m.stock.FILE_DISCORD).length, 1);
  m.stock.DISCORD_WEBHOOK = 'https://discord.example.com/webhook';
  m.passage();
  assert.strictEqual(m.envois.length, 1);
  assert.strictEqual(JSON.parse(m.stock.FILE_DISCORD).length, 0);
});

test('Discord répond 500 : la notification est gardée, le mail n\'est pas rejoué', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.discord.code = 500;
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  assert.strictEqual(JSON.parse(m.stock.FILE_DISCORD).length, 1);
  assert.strictEqual(m.feuilles['Mails traités'].lignes.length, 2);
  m.discord.code = 204;
  m.passage();
  assert.strictEqual(m.feuilles['Mails traités'].lignes.length, 2); // pas rejoué
  assert.strictEqual(JSON.parse(m.stock.FILE_DISCORD).length, 0);
});

test('3 mails non reconnus du même expéditeur : alerte Discord, texte brut gardé dans « Non reconnus »', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  const bizarre = (i) => Object.assign(fixture('reel_commande.txt'), { id: 'x' + i, subject: 'Objet inconnu ' + i });
  m.gmail.mails = [bizarre(1), bizarre(2)];
  m.passage();
  assert.ok(!m.envois.some((e) => e.includes('Alerte')));
  m.gmail.mails = [bizarre(1), bizarre(2), bizarre(3)];
  m.passage();
  assert.ok(m.envois.some((e) => e.includes('Alerte : 3 mails non reconnus')), m.envois.join('|'));
  assert.strictEqual(m.feuilles['Non reconnus'].lignes.length, 4);
  m.gmail.mails = [bizarre(1), bizarre(2), bizarre(3), bizarre(4)];
  m.passage();
  assert.strictEqual(m.envois.filter((e) => e.includes('Alerte')).length, 1); // une seule alerte par 24 h
});

test('mail expédié par un tiers au domaine voisin : ignoré, aucune écriture de commande', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [Object.assign(fixture('reel_commande.txt'), { from: 'x <a@amazon.fr.example.com>' })];
  m.passage();
  assert.strictEqual(m.feuilles['Colis'].lignes.length, 1);
  assert.strictEqual(m.feuilles['Mails traités'].lignes[1][3], 'ignore');
});

test('statut inconnu dans la Sheet : erreur annoncée sur Discord, mail marqué en erreur, passage non interrompu', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  m.feuilles['Colis'].lignes[1][4] = 'bidule|Article exemple R1 jeu pour console';
  m.gmail.mails = [fixture('reel_commande.txt'), fixture('reel_expedie.txt')];
  m.passage();
  assert.ok(m.envois.some((e) => e.includes('Erreur sur un mail') && e.includes('statut inconnu')), m.envois.join('|'));
  assert.ok(m.feuilles['Mails traités'].lignes[2][3].startsWith('erreur'));
});

test('verrou déjà pris : le passage s\'abandonne sans lire Gmail ni écrire', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.verrou = false;
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  assert.strictEqual(Object.keys(m.feuilles).length, 0);
  assert.ok(m.journal.some((l) => l.includes('autre passage')));
});

test('tout premier passage : un seul message de bilan, pas une ligne par mail de l\'historique', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [fixture('reel_commande.txt'), fixture('reel_expedie.txt')];
  m.passage();
  assert.strictEqual(m.envois.length, 1);
  assert.ok(m.envois[0].startsWith('Premier passage : 2 mail(s) lu(s), 1 commande(s) enregistrée(s)'), m.envois[0]);
  assert.ok(!m.envois[0].includes('commandé'));
  assert.strictEqual(m.feuilles['Colis'].lignes.length, 2); // la Sheet est bien remplie
});

test('après le premier passage, les changements sont notifiés normalement', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [fixture('reel_commande.txt')];
  m.passage();
  m.gmail.mails = [fixture('reel_commande.txt'), fixture('reel_expedie.txt')];
  m.passage();
  assert.strictEqual(m.envois.length, 2);
  assert.ok(m.envois[1].includes('commandé → expédié'), m.envois[1]);
});

test('premier passage : une erreur sur un mail est quand même annoncée', () => {
  const m = creerMonde(FICHIERS, avecWebhook);
  m.gmail.mails = [Object.assign(fixture('reel_commande.txt'), { body: 'N° de commande\n123-4567890-1234567\nConsulter ou modifier cette commande\n* Article\n' }),
    Object.assign(fixture('reel_expedie.txt'), { subject: 'Expédié : "x"', body: null })];
  m.passage();
  assert.ok(m.envois.some((e) => e.startsWith('Premier passage')));
  assert.ok(m.envois.some((e) => e.includes('Erreur sur un mail')), m.envois.join('|'));
});
