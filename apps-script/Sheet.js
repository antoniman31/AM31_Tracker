// Accès à la Google Sheet (lot 1). Colle Apps Script : la logique est dans Logique.js et Lignes.js.
// La Sheet est créée au premier lancement ; son identifiant est gardé dans les propriétés du script
// (jamais dans le dépôt). Elle peut être corrigée à la main : la lecture est tolérante (Lignes.js).
var ONGLETS_ = {
  colis: { nom: 'Colis', entetes: null }, // en-têtes : ENTETES_COLIS (Lignes.js)
  evenements: { nom: 'Événements', entetes: ['jour', 'cle', 'idMessage', 'type', 'statut', 'nbArticles'] },
  traites: { nom: 'Mails traités', entetes: ['idMessage', 'jour', 'type', 'resultat'] },
  nonReconnus: { nom: 'Non reconnus', entetes: ['jour', 'expediteur', 'objet', 'raison', 'texte'] },
  reglages: { nom: 'Réglages', entetes: ['cle', 'valeur'] }
};
var MAX_TRAITES_LUS_ = 5000; // borne la lecture à chaque passage

function entetesOnglet_(cle) {
  return cle === 'colis' ? ENTETES_COLIS : ONGLETS_[cle].entetes;
}

function classeur_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  var ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create('AM31_Tracker');
    props.setProperty('SHEET_ID', ss.getId());
    Logger.log('Sheet créée : ' + ss.getUrl());
  }
  Object.keys(ONGLETS_).forEach(function (cle) {
    var sh = ss.getSheetByName(ONGLETS_[cle].nom) || ss.insertSheet(ONGLETS_[cle].nom);
    var entetes = entetesOnglet_(cle);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, entetes.length).setValues([entetes]);
      // Texte brut partout : Sheets transformerait sinon « 2026-12-16 » en date et « 15:15-16:15 » en heure.
      sh.getRange(1, 1, sh.getMaxRows(), entetes.length).setNumberFormat('@');
    }
  });
  ['Sheet1', 'Feuille 1'].forEach(function (nom) {
    var sh = ss.getSheetByName(nom);
    if (sh && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  return ss;
}

function onglet_(ss, cle) { return ss.getSheetByName(ONGLETS_[cle].nom); }

// État en mémoire : { commandes: { cle: { commande, ligne|null, modifiee } } }.
function chargerEtat_(ss) {
  var sh = onglet_(ss, 'colis'), n = sh.getLastRow() - 1, etat = { commandes: {} };
  if (n < 1) return etat;
  sh.getRange(2, 1, n, ENTETES_COLIS.length).getValues().forEach(function (l, i) {
    if (!String(l[2]).trim()) return; // ligne sans n° de commande : ignorée
    var c = ligneVersCommande(l);
    etat.commandes[cleCommande(c.marchand || 'Amazon', c.numeroCommande)] = { commande: c, ligne: i + 2, modifiee: false };
  });
  return etat;
}

function sauverEtat_(ss, etat, jour) {
  var sh = onglet_(ss, 'colis'), nouvelles = [];
  Object.keys(etat.commandes).forEach(function (cle) {
    var e = etat.commandes[cle];
    if (!e.modifiee) return;
    var ligne = commandeVersLigne(e.commande, jour);
    if (e.ligne) sh.getRange(e.ligne, 1, 1, ligne.length).setValues([ligne]);
    else nouvelles.push(ligne);
  });
  if (nouvelles.length) sh.getRange(sh.getLastRow() + 1, 1, nouvelles.length, ENTETES_COLIS.length).setValues(nouvelles);
}

function ajouterLignes_(ss, cle, lignes) {
  if (!lignes.length) return;
  var sh = onglet_(ss, cle);
  sh.getRange(sh.getLastRow() + 1, 1, lignes.length, lignes[0].length).setValues(lignes);
}

function idsTraites_(ss) {
  var sh = onglet_(ss, 'traites'), dernier = sh.getLastRow(), ids = {};
  if (dernier < 2) return ids;
  var debut = Math.max(2, dernier - MAX_TRAITES_LUS_ + 1);
  sh.getRange(debut, 1, dernier - debut + 1, 1).getValues().forEach(function (l) { ids[String(l[0])] = true; });
  return ids;
}
