// Logique du site : fonctions pures, partagées entre le navigateur et les tests Node.
// Tout ce qui vient du formulaire, du stockage ou d'un fichier importé passe par nettoyer_().
(function (racine) {
  'use strict';

  var STATUTS = {
    commande: 'Commandé', expedie: 'Expédié', en_livraison: 'En livraison',
    a_retirer: 'À retirer', livre: 'Livré'
  };

  var ETAPES = { commande: 1, expedie: 2, en_livraison: 3, a_retirer: 3, livre: 4 };
  function etapes(statut) { return ETAPES[statut]; }

  // Liens de suivi non vérifiés sur appareil : Antoni les essaie un par un.
  var TRANSPORTEURS = {
    autre: { nom: 'Autre', lien: null },
    colissimo: { nom: 'Colissimo / La Poste', lien: 'https://www.laposte.fr/outils/suivre-vos-envois?code=' },
    chronopost: { nom: 'Chronopost', lien: 'https://www.chronopost.fr/tracking-no-cms/suivi-page?listeNumerosLT=' },
    mondialrelay: { nom: 'Mondial Relay', lien: 'https://www.mondialrelay.fr/suivi-de-colis?numeroExpedition=' },
    dpd: { nom: 'DPD', lien: 'https://trace.dpd.fr/fr/trace/' },
    ups: { nom: 'UPS', lien: 'https://www.ups.com/track?tracknum=' },
    fedex: { nom: 'FedEx', lien: 'https://www.fedex.com/fedextrack/?trknbr=' },
    dhl: { nom: 'DHL', lien: 'https://www.dhl.com/fr-fr/home/suivi.html?tracking-id=' },
    gls: { nom: 'GLS', lien: 'https://gls-group.com/FR/fr/suivi-colis?match=' }
  };

  function connu_(table, cle) { return Object.prototype.hasOwnProperty.call(table, cle); }
  function texte_(v, max) { return String(v == null ? '' : v).trim().slice(0, max); }

  function dateValide_(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    var d = new Date(s + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === s ? s : '';
  }

  function nettoyer_(x) {
    var nom = texte_(x.nom, 120);
    if (!nom) throw new Error('Le nom est vide. Saisis un nom pour reconnaître le colis.');
    return {
      nom: nom,
      numero: texte_(x.numero, 200).replace(/\s+/g, '').slice(0, 40),
      transporteur: connu_(TRANSPORTEURS, x.transporteur) ? x.transporteur : 'autre',
      prevue: dateValide_(texte_(x.prevue, 10)),
      statut: connu_(STATUTS, x.statut) ? x.statut : 'commande'
    };
  }

  function creerColis(saisie, maintenant, id) {
    return Object.assign({ id: id }, nettoyer_(saisie), { creeLe: maintenant, majLe: maintenant });
  }

  function modifierColis(colis, saisie, maintenant) {
    return Object.assign({ id: colis.id }, nettoyer_(saisie), { creeLe: colis.creeLe, majLe: maintenant });
  }

  function lienSuivi(colis) {
    var t = connu_(TRANSPORTEURS, colis.transporteur) ? TRANSPORTEURS[colis.transporteur] : null;
    return t && t.lien && colis.numero ? t.lien + encodeURIComponent(colis.numero) : null;
  }

  var GROUPES = [
    { titre: 'À retirer', statuts: ['a_retirer'] },
    { titre: 'En route', statuts: ['en_livraison', 'expedie'] },
    { titre: 'Commandés', statuts: ['commande'] },
    { titre: 'Livrés', statuts: ['livre'] }
  ];

  function grouper(liste) {
    return GROUPES.map(function (g) {
      var colis = liste.filter(function (c) { return g.statuts.indexOf(c.statut) >= 0; })
        .sort(function (a, b) {
          return (a.prevue || '9999').localeCompare(b.prevue || '9999') ||
            g.statuts.indexOf(a.statut) - g.statuts.indexOf(b.statut) || b.majLe - a.majLe;
        });
      return { titre: g.titre, colis: colis };
    }).filter(function (g) { return g.colis.length; });
  }

  function ecrire(liste) { return JSON.stringify({ version: 1, colis: liste }); }

  // Une donnée illisible lève une erreur : la remplacer par une liste vide effacerait tout à la sauvegarde suivante.
  function lire(texte) {
    if (texte == null) return [];
    try {
      var d = JSON.parse(texte);
      if (!d || !Array.isArray(d.colis)) throw new Error();
      return d.colis.map(function (c) {
        if (!c || typeof c.id !== 'string' || !c.id) throw new Error();
        return Object.assign({ id: c.id }, nettoyer_(c), { creeLe: Number(c.creeLe) || 0, majLe: Number(c.majLe) || 0 });
      });
    } catch (e) {
      throw new Error('Fichier ou données illisibles. Importe une sauvegarde faite par ce site.');
    }
  }

  function fusionner(liste, texteImporte) {
    var parId = new Map(liste.map(function (c) { return [c.id, c]; }));
    lire(texteImporte == null ? '' : texteImporte).forEach(function (c) {
      var ici = parId.get(c.id);
      if (!ici || c.majLe > ici.majLe) parId.set(c.id, c);
    });
    return Array.from(parId.values());
  }

  var JOUR_PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });

  function ecartJours_(prevue, maintenant) {
    return Math.round((Date.parse(prevue) - Date.parse(JOUR_PARIS.format(maintenant))) / 86400000);
  }

  function compteARebours(colis, maintenant) {
    if (colis.statut === 'livre') return { valeur: 'OK', unite: 'livré' };
    if (!colis.prevue) return { valeur: '?', unite: 'date' };
    var n = ecartJours_(colis.prevue, maintenant);
    if (n < 0) return { valeur: String(-n), unite: 'j de retard' };
    return { valeur: String(n), unite: n === 0 ? 'auj.' : n === 1 ? 'jour' : 'jours' };
  }

  // Formats vus dans les mails d'Antoni ou publics (UPS, La Poste) : une proposition, toujours corrigeable.
  var FORMATS = [
    [/^1Z[0-9A-Z]{16}$/, 'ups'], [/^XN\d{9}JB$/, 'chronopost'], [/^[68][A-Z]\d{11}$/, 'colissimo'],
    [/^[A-Z]{2}\d{9}FR$/, 'colissimo'], [/^\d{12}$/, 'fedex'], [/^\d{8}$/, 'mondialrelay']
  ];

  function devinerTransporteur(numero) {
    var n = String(numero || '').replace(/\s+/g, '').toUpperCase();
    var f = FORMATS.find(function (x) { return x[0].test(n); });
    return f ? f[1] : null;
  }

  function libellePrevue(prevue, maintenant) {
    if (!prevue) return '';
    var ecart = ecartJours_(prevue, maintenant);
    var court = prevue.slice(8, 10) + '/' + prevue.slice(5, 7);
    if (ecart === 0) return 'aujourd\'hui';
    if (ecart === 1) return 'demain';
    return ecart < 0 ? court + ' (dépassée)' : court;
  }

  var api = {
    STATUTS: STATUTS, TRANSPORTEURS: TRANSPORTEURS, creerColis: creerColis, modifierColis: modifierColis,
    lienSuivi: lienSuivi, grouper: grouper, ecrire: ecrire, lire: lire, fusionner: fusionner, libellePrevue: libellePrevue,
    compteARebours: compteARebours, devinerTransporteur: devinerTransporteur, etapes: etapes
  };
  if (typeof module !== 'undefined') module.exports = api; else racine.Colis = api;
})(this);
