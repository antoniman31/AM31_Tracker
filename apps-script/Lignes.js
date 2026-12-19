// Conversion commande <-> ligne de l'onglet « Colis » (lot 1). Fonctions pures. La Sheet peut être
// corrigée à la main : la lecture tolère espaces, lignes vides, casse du statut et dates converties
// par Sheets en objets Date. Les écritures forcent le format texte (voir Sheet.js).
var ENTETES_COLIS = ['cle', 'marchand', 'numeroCommande', 'statut', 'articles', 'livraisonPrevue', 'creneau', 'livreLe', 'majLe'];

// En Node on importe ; dans Apps Script, jourParis est global (dates.js), résolu à l'appel
// (l'ordre de chargement des fichiers n'est pas garanti).
function jourParisLignes_(ms) {
  return ((typeof module !== 'undefined') ? require('./dates.js').jourParis : jourParis)(ms);
}

function cleCommande(marchand, numeroCommande) {
  return String(marchand).toLowerCase() + ':' + numeroCommande;
}

function vide_(v) { return v === '' || v === null || v === undefined; }

function jourDeCellule_(v) {
  if (vide_(v)) return null;
  if (Object.prototype.toString.call(v) === '[object Date]') return jourParisLignes_(v.getTime());
  return String(v).trim() || null;
}

// Un article par ligne, « statut|titre ». Le statut est d'abord : un titre peut contenir « | ».
function articlesVersCellule_(articles) {
  return articles.map(function (a) { return a.statut + '|' + a.titre; }).join('\n');
}

function celluleVersArticles_(cellule) {
  if (vide_(cellule)) return [];
  var res = [];
  String(cellule).split(/\r?\n/).forEach(function (l) {
    l = l.trim();
    if (!l) return;
    var i = l.indexOf('|');
    if (i === -1) { res.push({ titre: l, statut: 'commande' }); return; }
    var statut = l.slice(0, i).trim().toLowerCase(), titre = l.slice(i + 1).trim();
    if (titre) res.push({ titre: titre, statut: statut });
  });
  return res;
}

function commandeVersLigne(c, jourMaj) {
  return [cleCommande(c.marchand, c.numeroCommande), c.marchand, c.numeroCommande, c.statut || '',
    articlesVersCellule_(c.articles), c.livraisonPrevue || '', c.creneau || '', c.livreLe || '', jourMaj || ''];
}

function ligneVersCommande(ligne) {
  var texte = function (v) { return vide_(v) ? null : String(v).trim() || null; };
  return { marchand: texte(ligne[1]), numeroCommande: texte(ligne[2]), statut: texte(ligne[3]),
    articles: celluleVersArticles_(ligne[4]), livraisonPrevue: jourDeCellule_(ligne[5]),
    creneau: texte(ligne[6]), livreLe: jourDeCellule_(ligne[7]) };
}

if (typeof module !== 'undefined') module.exports = { ENTETES_COLIS: ENTETES_COLIS, commandeVersLigne: commandeVersLigne,
  ligneVersCommande: ligneVersCommande, cleCommande: cleCommande };
