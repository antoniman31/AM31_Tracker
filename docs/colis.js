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
  var CATEGORIES = {
    gaming: 'Accessoires gaming', alimentation: 'Alimentation', animaux: 'Animaux', photo: 'Appareil photo', auto: 'Auto',
    beaute: 'Beauté et cosmétique', bebe: 'Bébé', bijoux: 'Bijoux', bricolage: 'Bricolage et outils', cables: 'Câbles et chargeurs',
    cadeau: 'Cadeau', chaussures: 'Chaussures', coques: 'Coques et protections', courrier: 'Courrier et papiers', cuisine: 'Cuisine',
    deco: 'Décoration', domotique: 'Domotique et réseau', electromenager: 'Électroménager', menage: 'Entretien ménager', favori: 'Favori',
    figurines: 'Figurines', film: 'Film', fnac: 'Fnac', bureau: 'Fournitures de bureau', funko: 'Funko Pop',
    tech: 'High-tech', holy: 'Holy', important: 'Important', switch: 'Jeux Switch', switch2: 'Jeux Switch 2',
    jeux: 'Jeux vidéo', xone: 'Jeux Xbox One', xsx: 'Jeux Xbox Series X', jouets: 'Jouets', vapoteur: 'Le Petit Vapoteur',
    lego: 'LEGO', livres: 'Livres', lumiere: 'Lumière', maison: 'Maison et jardin', medicaments: 'Médicaments',
    meubles: 'Meubles', mobile: 'Mobile', montres: 'Montres et bracelets', musique: 'Musique', collection: 'Objets de collection',
    ordinateur: 'Ordinateur', passetemps: 'Passe-temps', piles: 'Piles et batteries', retours: 'Retours', retro: 'Rétro et modding',
    sdb: 'Salle de bain', sport: 'Sport', stockage: 'Stockage', tv: 'TV', vetements: 'Vêtements',
    autre: 'Autre' };

  var TRANSPORTEURS = {
    autre: { nom: 'Autre', lien: null },
    // Amazon ne donne pas de numéro : le lien mène à la liste des commandes.
    amazon: { nom: 'Amazon', lien: 'https://www.amazon.fr/gp/css/order-history', sansNumero: true },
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

  // Seule une adresse web est acceptée : un « javascript: » venu d'un fichier importé s'exécuterait au clic.
  function lienPerso_(v) {
    var t = texte_(v, 500);
    return /^https?:\/\/[^\s]+$/i.test(t) ? t : '';
  }

  function nettoyer_(x) {
    var nom = texte_(x.nom, 120);
    if (!nom) throw new Error('Le nom est vide : saisis un nom pour reconnaître le colis.');
    var c = {
      nom: nom,
      numero: texte_(x.numero, 200).replace(/\s+/g, '').slice(0, 40),
      transporteur: connu_(TRANSPORTEURS, x.transporteur) ? x.transporteur : 'autre',
      prevue: dateValide_(texte_(x.prevue, 10)),
      statut: connu_(STATUTS, x.statut) ? x.statut : 'commande',
      commande: texte_(x.commande, 40),
      note: texte_(x.note, 500),
      // « Cœur », retirée, faisait double emploi avec « Favori ».
      categorie: x.categorie === 'coeur' ? 'favori' : connu_(CATEGORIES, x.categorie) ? x.categorie : 'autre',
      retrait: dateValide_(texte_(x.retrait, 10)),
      lien: lienPerso_(x.lien),
      // Seule une image réduite par l'appli elle-même est acceptée : jamais d'adresse distante venue d'un fichier importé.
      photo: /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]{1,4000000}$/.test(x.photo || '') ? x.photo : ''
    };
    // Partie visible de la photo dans la vignette carrée, « x,y » en pourcentage ; au centre, rien à garder.
    var cadrage = /^(\d{1,3}),(\d{1,3})$/.exec(x.cadrage || '');
    if (c.photo && cadrage && Number(cadrage[1]) <= 100 && Number(cadrage[2]) <= 100 && x.cadrage !== '50,50') c.cadrage = x.cadrage;
    // Posé seulement quand il est vrai : les colis déjà enregistrés gardent leur forme.
    if (x.plusieurs === true || x.plusieurs === '1') c.plusieurs = true;
    // Lieu choisi à la main ; un statut de livraison ou de retrait le contredit et l'emporte.
    if (x.lieu === 'relais' || x.lieu === 'domicile') {
      c.lieu = c.statut === 'a_retirer' ? 'relais' : c.statut === 'en_livraison' ? 'domicile' : x.lieu;
    }
    return c;
  }

  function historique_(h) {
    return (Array.isArray(h) ? h : []).filter(function (e) { return e && connu_(STATUTS, e.statut) && Number(e.le) > 0; })
      .slice(-50).map(function (e) { return { statut: e.statut, le: Number(e.le) }; });
  }

  function assembler_(id, champs, archive, historique, creeLe, majLe) {
    return Object.assign({ id: id }, champs, { archive: archive === true, historique: historique, creeLe: creeLe, majLe: majLe });
  }

  function creerColis(saisie, maintenant, id) {
    var c = nettoyer_(saisie);
    return assembler_(id, c, false, [{ statut: c.statut, le: maintenant }], maintenant, maintenant);
  }

  function modifierColis(colis, saisie, maintenant) {
    // Le formulaire ne porte pas le lieu : sans lui, une modification l'effacerait.
    var c = nettoyer_(Object.assign({ lieu: colis.lieu }, saisie)), h = historique_(colis.historique);
    if (c.statut !== colis.statut) h = h.concat({ statut: c.statut, le: maintenant });
    return assembler_(colis.id, c, colis.archive, h, colis.creeLe, maintenant);
  }

  // Déplace un instant sur un autre jour de Paris en gardant l'heure ; près de minuit, un changement d'heure peut décaler d'un jour.
  function surLeJour_(le, jour, maintenant) {
    if (!dateValide_(jour)) throw new Error('Date incomplète : choisis un jour dans le calendrier.');
    if (jour > JOUR_PARIS.format(maintenant)) throw new Error('Cette date est dans le futur : choisis aujourd\'hui ou avant.');
    var t = le + (Date.parse(jour) - Date.parse(JOUR_PARIS.format(le)));
    for (var i = 0; i < 4 && JOUR_PARIS.format(t) !== jour; i++) t += JOUR_PARIS.format(t) < jour ? 3600000 : -3600000;
    return t;
  }

  function dateAjout(colis, jour, maintenant) {
    var le = surLeJour_(colis.creeLe, jour, maintenant);
    return Object.assign({}, colis, { creeLe: le, majLe: maintenant,
      historique: colis.historique.map(function (e) { return e.le === colis.creeLe ? { statut: e.statut, le: le } : e; }) });
  }

  // Les niveaux sont ceux de la frise (1 à 4) ; l'étape sans date en reçoit une.
  function dateEtape(colis, niveau, jour, maintenant) {
    var h = colis.historique.slice(), i = h.length - 1;
    while (i >= 0 && ETAPES[h[i].statut] !== niveau) i--;
    if (i >= 0) h[i] = { statut: h[i].statut, le: surLeJour_(h[i].le, jour, maintenant) };
    else {
      var statut = niveau === 3 && colis.statut === 'a_retirer' ? 'a_retirer' : ['commande', 'expedie', 'en_livraison', 'livre'][niveau - 1];
      h.push({ statut: statut, le: surLeJour_(maintenant, jour, maintenant) });
    }
    h.sort(function (a, b) { return a.le - b.le; });
    return Object.assign({}, colis, { historique: h.slice(-50), majLe: maintenant });
  }

  // Désarchiver un colis livré le remet en route : il reprend son statut d'avant la livraison.
  function archiver(colis, oui, maintenant) {
    var c = Object.assign({}, colis, { archive: oui === true, majLe: maintenant });
    if (oui !== true && c.statut === 'livre') {
      var avant = c.historique.filter(function (e) { return e.statut !== 'livre'; }).pop();
      c.statut = avant ? avant.statut : 'expedie';
      c.historique = c.historique.concat({ statut: c.statut, le: maintenant }).slice(-50);
    }
    return c;
  }

  // Le passage à « livré » ; à défaut (archivé sans avoir été livré), la dernière modification.
  // Où le colis est ou sera remis : le statut d'abord, puis le choix fait à la main, puis l'historique.
  // Sans rien de tout ça, Mondial Relay est supposé en relais (il livre surtout ainsi).
  function lieuRelais(c) {
    if (c.statut === 'a_retirer') return true;
    if (c.statut === 'en_livraison') return false;
    if (c.lieu) return c.lieu === 'relais';
    var e = (c.historique || []).filter(function (x) { return x.statut === 'en_livraison' || x.statut === 'a_retirer'; }).pop();
    return e ? e.statut === 'a_retirer' : c.transporteur === 'mondialrelay';
  }
  // Passé par un point relais : la livraison est atteinte et elle s'est faite là.
  function relais(c) { return etapes(c.statut) >= 3 && lieuRelais(c); }
  function nomStatut(c) { return c.statut === 'livre' && relais(c) ? 'Retiré' : STATUTS[c.statut]; }

  // Note sur l'étape 3 de l'historique où le colis est attendu : à la maison ou au relais.
  function situer_(h, auRelais, le) {
    var i = h.length - 1;
    while (i >= 0 && ETAPES[h[i].statut] !== 3) i--;
    if (i >= 0) h[i] = { statut: auRelais ? 'a_retirer' : 'en_livraison', le: h[i].le };
    else if (auRelais) h.push({ statut: 'a_retirer', le: le });
  }

  // Choisit le lieu sans toucher aux dates ; avant la livraison, seul le choix est retenu.
  function situer(colis, auRelais, maintenant) {
    var h = historique_(colis.historique), statut = colis.statut;
    if (etapes(statut) >= 3) situer_(h, auRelais, statut === 'livre' ? dateLivraison(colis) : maintenant);
    if (etapes(statut) === 3) statut = auRelais ? 'a_retirer' : 'en_livraison';
    h.sort(function (a, b) { return a.le - b.le; });
    return Object.assign({}, colis, { statut: statut, historique: h.slice(-50), lieu: auRelais ? 'relais' : 'domicile', majLe: maintenant });
  }

  // Coche une étape pas encore atteinte, au jour choisi.
  function cocher(colis, niveau, jour, auRelais, maintenant) {
    var h = historique_(colis.historique).filter(function (e) { return ETAPES[e.statut] < niveau; });
    var le = surLeJour_(maintenant, jour, maintenant);
    var statut = niveau === 3 ? (auRelais ? 'a_retirer' : 'en_livraison') : ['commande', 'expedie', null, 'livre'][niveau - 1];
    if (niveau === 4) situer_(h, auRelais, le);
    h.push({ statut: statut, le: le });
    var c = Object.assign({}, colis, { statut: statut, historique: h.slice(-50), majLe: maintenant });
    if (niveau >= 3) c.lieu = auRelais ? 'relais' : 'domicile';
    return c;
  }

  // Change la date (et le lieu) d'une étape déjà cochée.
  function dater(colis, niveau, jour, auRelais, maintenant) {
    var h = historique_(colis.historique), statut = colis.statut;
    if (niveau >= 3) situer_(h, auRelais, surLeJour_(maintenant, jour, maintenant));
    if (niveau >= 3 && ETAPES[statut] === 3) statut = auRelais ? 'a_retirer' : 'en_livraison';
    var c = Object.assign({}, colis, { statut: statut, historique: h });
    if (niveau >= 3) c.lieu = auRelais ? 'relais' : 'domicile';
    return dateEtape(c, niveau, jour, maintenant);
  }

  // Revient à une étape : les suivantes sont effacées, sans ajouter de date.
  function revenir(colis, niveau, maintenant) {
    var h = historique_(colis.historique).filter(function (e) { return ETAPES[e.statut] <= niveau; });
    var e = h.filter(function (x) { return ETAPES[x.statut] === niveau; }).pop();
    if (!e) h.push(e = { statut: ['commande', 'expedie', 'en_livraison', 'livre'][niveau - 1], le: maintenant });
    return Object.assign({}, colis, { statut: e.statut, historique: h, majLe: maintenant });
  }

  function dateLivraison(c) {
    var e = c.historique.filter(function (x) { return x.statut === 'livre'; }).pop();
    return e ? e.le : c.majLe;
  }

  function lienSuivi(colis, maintenant) {
    var t = connu_(TRANSPORTEURS, colis.transporteur) ? TRANSPORTEURS[colis.transporteur] : null;
    if (!t) return null;
    if (!t.lien) return lienPerso_(colis.lien) || null;
    // Amazon refuse l'affichage dans un cadre : on ouvre sa page de suivi. Elle exige un « itemId » mais n'en
    // vérifie pas la valeur (essayé par Antoni sur son S26 le 24/12/2026) ; rien ne garantit que cela dure.
    if (t.sansNumero) {
      if (!/^\d{3}-\d{7}-\d{7}$/.test(colis.commande || '')) return t.lien;
      // En plusieurs colis, la page de suivi échoue sans numéro d'expédition : on ouvre la commande.
      // Le suivi des vieilles commandes ne s'ouvre plus (constaté par Antoni au-delà d'environ 3 mois).
      var ancien = colis.statut === 'livre' && (maintenant || Date.now()) - dateLivraison(colis) > 90 * 864e5;
      return (colis.plusieurs || ancien ? 'https://www.amazon.fr/gp/your-account/order-details?orderID='
        : 'https://www.amazon.fr/progress-tracker/package?itemId=x&orderId=') + colis.commande;
    }
    return colis.numero ? t.lien + encodeURIComponent(colis.numero) : null;
  }

  function simple_(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  function choisir(liste, o) {
    var mot = simple_(o.recherche || '');
    var retenus = liste.filter(function (c) {
      var fini = c.archive || c.statut === 'livre';
      return fini === (o.vue === 'livres') &&
        (!o.categorie || c.categorie === o.categorie) &&
        (!o.transporteur || c.transporteur === o.transporteur) &&
        (!mot || simple_([c.nom, c.numero, c.commande, c.note, TRANSPORTEURS[c.transporteur].nom].join(' ')).indexOf(mot) >= 0);
    });
    var parDate = function (a, b) {
      return (b.statut === 'a_retirer') - (a.statut === 'a_retirer') ||
        (a.prevue || '9999').localeCompare(b.prevue || '9999') || b.majLe - a.majLe;
    };
    var tris = {
      date: o.vue === 'livres' ? function (a, b) { return dateLivraison(b) - dateLivraison(a); } : parDate,
      nom: function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); },
      transporteur: function (a, b) { return TRANSPORTEURS[a.transporteur].nom.localeCompare(TRANSPORTEURS[b.transporteur].nom, 'fr') || parDate(a, b); }
    };
    return retenus.sort(tris[o.tri] || tris.date);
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
        return assembler_(c.id, nettoyer_(c), c.archive, historique_(c.historique), Number(c.creeLe) || 0, Number(c.majLe) || 0);
      });
    } catch (e) {
      throw new Error('Fichier ou données illisibles : importe une sauvegarde faite par ce site.');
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

  var JOUR_SEMAINE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long' });
  // Jour toujours sur deux chiffres ; l'année (deux chiffres) seulement quand ce n'est pas l'année en cours.
  var JOUR_MOIS = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: '2-digit', month: 'long' });
  var JOUR_MOIS_AN = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: '2-digit', month: 'long', year: '2-digit' });

  // Le français écrit les mois en minuscules ; Antoni les veut avec une majuscule partout.
  function majMois(t) { return t.replace(/(\d{2} )(\p{Ll})/u, function (m, jour, l) { return jour + l.toUpperCase(); }); }

  var LIVRAISON = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: 'short' });
  var LIVRAISON_AN = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: 'short', year: '2-digit' });
  function libelleLivraison(colis, maintenant) {
    var le = dateLivraison(colis);
    var memeAnnee = JOUR_PARIS.format(le).slice(0, 4) === JOUR_PARIS.format(maintenant).slice(0, 4);
    return nomStatut(colis) + ' le ' + majMois((memeAnnee ? LIVRAISON : LIVRAISON_AN).format(le));
  }

  function quand(colis, maintenant) {
    if (colis.statut === 'livre') return nomStatut(colis);
    if (!colis.prevue) return 'Bientôt';
    var n = ecartJours_(colis.prevue, maintenant);
    if (n < 0) return 'En retard';
    if (n === 0) return 'Aujourd\'hui';
    if (n === 1) return 'Demain';
    var cetteAnnee = colis.prevue.slice(0, 4) === JOUR_PARIS.format(maintenant).slice(0, 4);
    var t = (n < 7 ? JOUR_SEMAINE : cetteAnnee ? JOUR_MOIS : JOUR_MOIS_AN).format(Date.parse(colis.prevue));
    return majMois(t.charAt(0).toUpperCase() + t.slice(1));
  }

  // Intertitre de « En cours » : mêmes jours de Paris et même ordre que le tri par date.
  function groupeArrivee(colis, maintenant) {
    if (colis.statut === 'a_retirer') return 'À retirer';
    if (!colis.prevue) return 'Sans date';
    var n = ecartJours_(colis.prevue, maintenant);
    return n < 0 ? 'En retard' : n === 0 ? 'Aujourd’hui' : n < 7 ? 'Cette semaine' : 'Plus tard';
  }

  // « J-41 », « J-0 » le jour même, « J+3 » en retard. Rien sans date, ni une fois livré ou en relais.
  function rebours(colis, maintenant) {
    if (!colis.prevue || colis.statut === 'livre' || colis.statut === 'a_retirer') return '';
    var n = ecartJours_(colis.prevue, maintenant);
    return n < 0 ? 'J+' + -n : 'J-' + n;
  }

  // Paramètres d'adresse des liens de suivi : un lien collé donne le numéro et le transporteur.
  var PARAMETRES = { code: 'colissimo', listeNumerosLT: 'chronopost', numeroExpedition: 'mondialrelay', tracknum: 'ups', trknbr: 'fedex', 'tracking-id': 'dhl', match: 'gls' };

  function extraire(texte) {
    var t = String(texte || '').slice(0, 5000);
    var commande = (t.match(/\b\d{3}-\d{7}-\d{7}\b/) || [''])[0];
    var p = t.match(new RegExp('[?&](' + Object.keys(PARAMETRES).join('|') + ')=([A-Za-z0-9]{6,40})'));
    if (p) return { numero: p[2].toUpperCase(), transporteur: PARAMETRES[p[1]], commande: commande };
    var mots = t.replace(commande, ' ').split(/[^A-Za-z0-9]+/);
    for (var i = 0; i < mots.length; i++) {
      var trouve = devinerTransporteur(mots[i]);
      if (trouve) return { numero: mots[i].toUpperCase(), transporteur: trouve, commande: commande };
    }
    return { numero: '', transporteur: commande ? 'amazon' : 'autre', commande: commande };
  }

  // Sans objet ni expéditeur fiables, la nature du mail se lit dans son texte. L'ordre compte :
  // la frise « Commandé, Expédié, En cours de livraison, Livré » est présente dans tous les mails.
  var SIGNES = [
    [/commande a été annulée|article (a été )?annulé/i, 'Article annulé'],
    [/tentative de livraison/i, 'Tentative de livraison'],
    [/colis a été livré|^\s*Livré aujourd['’]hui/im, 'Livraison : x'],
    [/date de livraison estimée|votre expédition est retardée/i, 'Mise à jour de la date de livraison estimée'],
    [/tranche horaire suivante|colis est en cours de livraison|en cours d['’]acheminement vers vous/i, 'En cours de livraison : x'],
    [/colis a été expédié|votre commande a été expédiée/i, 'Expédié : x'],
    [/merci pour votre commande/i, 'Commandé : x']
  ];
  var DATE_MAIL = /\b(\d{1,2})(?:er)?\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+(\d{4})\s+à\s+\d{1,2}:\d{2}/i;

  function lecteurs_() {
    return typeof module !== 'undefined'
      ? { parse: require('./mail/parsers/amazon.js').parseAmazon, jour: require('./mail/dates.js').jourMoisAnneeVersISO }
      : { parse: racine.parseAmazon, jour: racine.jourMoisAnneeVersISO };
  }

  function depuisMail(texte, maintenant) {
    var t = String(texte || '').slice(0, 60000);
    var signe = SIGNES.find(function (s) { return s[0].test(t); });
    if (!signe) return null;
    var lu = lecteurs_(), d = t.match(DATE_MAIL);
    var recu = (d && lu.jour(d[1], d[2], d[3])) || JOUR_PARIS.format(maintenant);
    var r = lu.parse({ from: 'order-update@amazon.fr', subject: signe[1], jourReception: recu, body: t });
    if (!r.numeroCommande) return null;
    var articles = r.articles || [];
    var tentative = r.statut === 'tentative_echouee';
    return {
      nom: articles.length ? articles[0] + (articles.length > 1 ? ' et ' + (articles.length - 1) + (articles.length > 2 ? ' autres' : ' autre') : '') : 'Commande Amazon',
      transporteur: 'amazon', commande: r.numeroCommande,
      statut: tentative ? 'en_livraison' : connu_(STATUTS, r.statut) ? r.statut : '',
      prevue: r.livraisonPrevue || '',
      note: tentative ? 'Tentative de livraison échouée.' : r.statut === 'annule' ? 'Commande ou article annulé.' : '',
      annule: r.statut === 'annule'
    };
  }

  var RANG = { commande: 0, expedie: 1, en_livraison: 2, a_retirer: 3, livre: 4 };

  // Un mail ancien collé après un plus récent ne doit ni faire reculer le statut ni changer la date.
  function appliquerMail(colis, mail, maintenant, id) {
    if (!colis) {
      var neuf = creerColis(Object.assign({}, mail, { statut: mail.statut || 'commande' }), maintenant, id);
      return mail.annule ? archiver(neuf, true, maintenant) : neuf;
    }
    var retard = mail.statut && RANG[mail.statut] < RANG[colis.statut];
    var champs = Object.assign({}, colis);
    if (!retard) {
      if (mail.statut) champs.statut = mail.statut;
      if (mail.prevue) champs.prevue = mail.prevue;
      if (mail.note && champs.note.indexOf(mail.note) < 0) champs.note = (champs.note + ' ' + mail.note).trim();
    }
    var maj = modifierColis(colis, champs, maintenant);
    return mail.annule ? archiver(maj, true, maintenant) : maj;
  }

  // En centimes pour éviter 0,1 + 0,2 = 0,30000000000000004.
  // Les dates sont celles d'ajout, en heure de Paris : la seule date que tous les colis ont.
  // « Autre » n'est pas une catégorie à classer : il fausserait le palmarès.
  function classement(colis) {
    var n = new Map();
    colis.forEach(function (c) { if (c.categorie !== 'autre') n.set(c.categorie, (n.get(c.categorie) || 0) + 1); });
    return Array.from(n, function (e) { return { cle: e[0], n: e[1] }; })
      .sort(function (a, b) { return b.n - a.n || CATEGORIES[a.cle].localeCompare(CATEGORIES[b.cle], 'fr'); });
  }
  function evolution(liste, cle) {
    var n = new Map();
    liste.forEach(function (c) {
      var a = JOUR_PARIS.format(c.creeLe).slice(0, 4);
      n.set(a, (n.get(a) || 0) + (c.categorie === cle ? 1 : 0));
    });
    return Array.from(n.keys()).sort().map(function (a) { return { annee: a, n: n.get(a) }; });
  }

  function statistiques(liste, maintenant, annee) {
    var jours = liste.map(function (c) { return JOUR_PARIS.format(c.creeLe); });
    function compter(cles) {
      var m = new Map();
      cles.forEach(function (k) { m.set(k, (m.get(k) || 0) + 1); });
      return m;
    }
    function premier(m) {
      return Array.from(m).sort(function (a, b) { return b[1] - a[1] || String(b[0]).localeCompare(a[0]); })[0];
    }
    var parAn = compter(jours.map(function (j) { return j.slice(0, 4); }));
    var annees = Array.from(parAn.keys()).sort().reverse();
    var choisis = liste.filter(function (c, i) { return !annee || jours[i].slice(0, 4) === annee; });
    var dates = jours.filter(function (j) { return !annee || j.slice(0, 4) === annee; });
    var mois = compter(dates.map(function (j) { return j.slice(0, 7); }));
    var record = premier(mois), meilleure = premier(compter(dates.map(function (j) { return j.slice(0, 4); })));
    var courante = annee || JOUR_PARIS.format(maintenant).slice(0, 4);
    var parMois = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], parJour = [0, 0, 0, 0, 0, 0, 0];
    dates.forEach(function (j) {
      parMois[+j.slice(5, 7) - 1]++;
      parJour[(new Date(j + 'T00:00:00Z').getUTCDay() + 6) % 7]++;
    });
    var croissant = annees.slice().reverse();
    return {
      annees: annees, total: choisis.length,
      enCours: choisis.filter(function (c) { return c.statut !== 'livre' && !c.archive; }).length,
      moyenne: mois.size ? choisis.length / mois.size : 0,
      record: record ? { mois: record[0], n: record[1] } : null,
      meilleure: meilleure ? { annee: meilleure[0], n: meilleure[1] } : null,
      courante: { annee: courante, n: parAn.get(courante) || 0, precedente: parAn.get(String(courante - 1)) || 0 },
      parAnnee: croissant.map(function (a) { return { annee: a, n: parAn.get(a) }; }),
      parMois: parMois, parJour: parJour,
      categories: classement(choisis),
      groupes: GROUPES.map(function (g) {
        return { nom: g.nom, n: choisis.filter(function (c) { return c.categorie !== 'autre' && g.cles.indexOf(c.categorie) >= 0; }).length };
      }).filter(function (g) { return g.n; }).sort(function (a, b) { return b.n - a.n; }),
      topAnnee: annees.filter(function (a) { return !annee || a === annee; }).map(function (a) {
        var premiere = classement(liste.filter(function (c, i) { return jours[i].slice(0, 4) === a; }))[0];
        return premiere ? { annee: a, cle: premiere.cle, n: premiere.n } : null;
      }).filter(Boolean),
      transporteurs: Array.from(compter(choisis.map(function (c) { return c.transporteur; })), function (e) { return { cle: e[0], n: e[1] }; })
        .sort(function (a, b) { return b.n - a.n; }),
      partAmazon: croissant.map(function (a) {
        var amazon = liste.filter(function (c, i) { return c.transporteur === 'amazon' && jours[i].slice(0, 4) === a; }).length;
        return { annee: a, pct: Math.round((amazon / parAn.get(a)) * 100) };
      })
    };
  }

  // Les onglets du choix de catégorie.
  var GROUPES = [
    { nom: 'Boutiques', cles: ['fnac', 'holy', 'vapoteur'] },
    { nom: 'Divers', cles: ['cadeau', 'courrier', 'favori', 'bureau', 'important', 'medicaments', 'retours', 'autre'] },
    { nom: 'Loisirs', cles: ['figurines', 'film', 'funko', 'jouets', 'lego', 'livres', 'musique', 'collection', 'passetemps', 'sport'],
      sous: [{ nom: 'Collection', cles: ['figurines', 'funko', 'lego', 'collection'] }, { nom: 'Culture', cles: ['film', 'livres', 'musique'] }, { nom: 'Activités', cles: ['jouets', 'passetemps', 'sport'] }] },
    { nom: 'Maison', cles: ['alimentation', 'animaux', 'auto', 'bricolage', 'cuisine', 'deco', 'electromenager', 'menage', 'lumiere', 'maison', 'meubles', 'sdb'],
      sous: [{ nom: 'Pièces et déco', cles: ['cuisine', 'deco', 'lumiere', 'maison', 'meubles', 'sdb'] }, { nom: 'Quotidien', cles: ['alimentation', 'animaux', 'electromenager', 'menage'] }, { nom: 'Travaux et auto', cles: ['auto', 'bricolage'] }] },
    { nom: 'Mode', cles: ['beaute', 'bebe', 'bijoux', 'chaussures', 'vetements'] },
    { nom: 'Tech', cles: ['gaming', 'photo', 'cables', 'coques', 'domotique', 'tech', 'switch', 'switch2', 'jeux', 'xone', 'xsx', 'mobile', 'montres', 'ordinateur', 'piles', 'retro', 'stockage', 'tv'],
      sous: [{ nom: 'Jeux', cles: ['gaming', 'switch', 'switch2', 'jeux', 'xone', 'xsx', 'retro'] }, { nom: 'Accessoires', cles: ['cables', 'coques', 'piles', 'stockage'] }, { nom: 'Appareils', cles: ['photo', 'domotique', 'tech', 'mobile', 'montres', 'ordinateur', 'tv'] }] }
  ];
  // Sur les 12 derniers mois (date d'ajout) : les habitudes d'il y a des années ne doivent plus peser.
  function frequentes(liste, maintenant) {
    var n = {}, j = JOUR_PARIS.format(maintenant);
    var depuis = (Number(j.slice(0, 4)) - 1) + j.slice(4);
    liste.forEach(function (c) { if (c.categorie !== 'autre' && JOUR_PARIS.format(c.creeLe) >= depuis) n[c.categorie] = (n[c.categorie] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 8);
  }

  // Jours depuis le dernier export (ou depuis le premier colis), signalés seulement au-delà de 30.
  // Rien ne s'archive, ne s'efface ni ne se remplit tout seul tant qu'on ne l'a pas demandé.
  var REGLAGES = {
    taille: ['normale', 'grande', 'tresgrande'],
    tri: ['date', 'nom', 'transporteur'], ouverture: ['encours', 'livres'],
    gauche: ['archiver', 'livrer', 'supprimer', 'rien'], droite: ['livrer', 'archiver', 'supprimer', 'rien'],
    transporteur: [''].concat(Object.keys(TRANSPORTEURS)), categorie: ['autre'].concat(Object.keys(CATEGORIES)),
    archiverApres: [0, 1, 7, 30, 90], effacerApres: [0, 90, 365, 730, 1825], rappel: [30, 7, 90, 0]
  };

  // Lu dans le stockage : chaque valeur hors liste retombe sur la première, celle par défaut.
  function reglages(texte) {
    var lu = null, r = {};
    try { lu = JSON.parse(texte); } catch (e) { lu = null; }
    Object.keys(REGLAGES).forEach(function (k) {
      r[k] = lu && REGLAGES[k].indexOf(lu[k]) >= 0 ? lu[k] : REGLAGES[k][0];
    });
    return r;
  }

  // Rend null quand il n'y a rien à faire, pour ne pas réécrire la liste à chaque ouverture.
  // Effacer est définitif : une archive n'est effacée que si le dernier export la contient déjà.
  function entretien(liste, r, maintenant, dernierExport) {
    var archives = 0, effaces = 0, attente = 0;
    var suite = liste.filter(function (c) {
      var trop = r.effacerApres && c.archive && maintenant - c.majLe > r.effacerApres * 86400000;
      if (!trop) return true;
      if (c.majLe > (dernierExport || 0)) { attente++; return true; }
      effaces++;
      return false;
    }).map(function (c) {
      if (!r.archiverApres || c.archive || c.statut !== 'livre' || maintenant - dateLivraison(c) <= r.archiverApres * 86400000) return c;
      archives++;
      return archiver(c, true, maintenant);
    });
    return archives || effaces || attente ? { liste: suite, archives: archives, effaces: effaces, attente: attente } : null;
  }

  function joursSansSauvegarde(liste, dernierExport, maintenant, seuil) {
    if (seuil === undefined) seuil = 30;
    if (!liste.length || !seuil) return 0;
    var depuis = dernierExport || Math.min.apply(null, liste.map(function (c) { return c.creeLe; }));
    var jours = Math.floor((maintenant - depuis) / 86400000);
    return jours > seuil ? jours : 0;
  }

  // Sorte « retrait » : événement à la date limite, avec une alarme la veille à 9 h.
  function agenda(colis, maintenant, sorte) {
    var date = sorte === 'retrait' ? colis.retrait : colis.prevue;
    if (!date) return null;
    var titre = (sorte === 'retrait' ? 'Retrait : ' : 'Livraison : ') + colis.nom;
    var jour = function (ms) { return new Date(ms).toISOString().slice(0, 10).replace(/-/g, ''); };
    var debut = Date.parse(date);
    var propre = function (v) { return String(v).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'); };
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AM31_Tracker//FR', 'BEGIN:VEVENT',
      'UID:' + colis.id + '@am31', 'DTSTAMP:' + new Date(maintenant).toISOString().replace(/[-:]|\.\d{3}/g, ''),
      'DTSTART;VALUE=DATE:' + jour(debut), 'DTEND;VALUE=DATE:' + jour(debut + 86400000),
      'SUMMARY:' + propre(titre)]
      .concat(sorte === 'retrait' ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + propre(titre), 'TRIGGER:-PT15H', 'END:VALARM'] : [])
      .concat('END:VEVENT', 'END:VCALENDAR', '').join('\r\n');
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
    STATUTS: STATUTS, CATEGORIES: CATEGORIES, TRANSPORTEURS: TRANSPORTEURS, creerColis: creerColis, modifierColis: modifierColis, archiver: archiver,
    relais: relais, lieuRelais: lieuRelais, situer: situer, nomStatut: nomStatut, cocher: cocher, dater: dater, revenir: revenir,
    lienSuivi: lienSuivi, choisir: choisir, quand: quand, rebours: rebours, groupeArrivee: groupeArrivee, extraire: extraire, agenda: agenda, depuisMail: depuisMail, libelleLivraison: libelleLivraison, statistiques: statistiques, joursSansSauvegarde: joursSansSauvegarde, appliquerMail: appliquerMail, ecrire: ecrire, lire: lire, fusionner: fusionner, libellePrevue: libellePrevue,
    devinerTransporteur: devinerTransporteur, etapes: etapes, reglages: reglages, entretien: entretien, GROUPES: GROUPES, frequentes: frequentes, dateLivraison: dateLivraison, majMois: majMois, evolution: evolution, dateAjout: dateAjout, dateEtape: dateEtape, jourParis: function (le) { return JOUR_PARIS.format(le); }
  };
  if (typeof module !== 'undefined') module.exports = api; else racine.Colis = api;
})(this);
