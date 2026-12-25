// Écran : tout texte saisi est posé par textContent, jamais par innerHTML.
(function () {
  'use strict';
  var CLE = 'am31.colis', CLE_THEME = 'am31.theme', CLE_AFFICHAGE = 'am31.affichage';
  var AFFICHAGES = { grandes: ['Grandes cartes', 'view_agenda'], petites: ['Petites cartes', 'view_stream'], liste: ['Liste', 'view_list'], grille: ['Grille', 'grid_view'] };
  var affichages = { encours: 'grandes', livres: 'grandes' }, onglet = 'suivi';
  var $ = function (s) { return document.querySelector(s); };
  var liste = [], enCours = null, illisible = false, vue = 'encours';
  // Tant que la lecture n'est pas finie, rien n'est écrit : on écraserait les colis par une liste vide.
  var pret = false, brut = null;
  var canal = window.BroadcastChannel ? new BroadcastChannel('am31-colis') : null;
  var transporteurFiltre = '', selection = null, avantAnnulation = [];
  var CLE_EXPORT = 'am31.export';
  var transporteurChoisi = false, flux = null;
  var CLE_REGLAGES = 'am31.reglages';
  var regles = Colis.reglages(lireLocal(CLE_REGLAGES));

  function lireLocal(cle) {
    try { return localStorage.getItem(cle); } catch (e) { return null; }
  }

  function icone(nom) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 -960 960 960');
    svg.setAttribute('class', 'icone');
    svg.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', window.ICONES[nom]);
    svg.appendChild(p);
    return svg;
  }

  function el(balise, classe, texte) {
    var e = document.createElement(balise);
    if (classe) e.className = classe;
    if (texte) e.textContent = texte;
    return e;
  }

  function dire(cible, texte, alerte) {
    var m = $(cible);
    // Le message des réglages suit la fiche ouverte, sinon il resterait caché derrière.
    if (cible === '#message-reglages') {
      var ouverte = document.querySelector('dialog.rubrique[open]');
      if (ouverte) ouverte.querySelector('.tete').after(m); else $('#reglages').prepend(m);
    }
    m.textContent = texte || '';
    m.hidden = !texte;
    m.classList.toggle('alerte', !!alerte);
  }

  // Les colis enregistrés par les versions précédentes sont dans localStorage : ils sont copiés,
  // relus, et seulement alors effacés de là-bas.
  async function transferer() {
    var ancien = localStorage.getItem(CLE);
    if (ancien === null) return;
    var texte = brut === null ? ancien : Colis.ecrire(Colis.fusionner(Colis.lire(brut), ancien));
    Colis.lire(texte);
    await Stockage.ecrire(texte);
    if (await Stockage.lire() !== texte) throw new Error('relecture différente');
    localStorage.removeItem(CLE);
    brut = texte;
  }

  async function charger() {
    try {
      brut = await Stockage.lire();
      await transferer();
      liste = Colis.lire(brut);
      illisible = false;
    } catch (e) {
      illisible = true;
      dire('#message', 'Colis illisibles, rien n\'est écrasé : dans Réglages, exporte puis importe une sauvegarde.', true);
    }
    pret = true;
  }

  // La liste change à l'écran tout de suite ; la promesse rend false si l'écriture échoue, et l'écran revient en arrière.
  function enregistrer(nouvelle) {
    if (!pret) {
      dire('#message', 'Lecture des colis en cours, recommence dans un instant.', true);
      return Promise.resolve(false);
    }
    var precedente = liste, texte = Colis.ecrire(nouvelle), etaitIllisible = illisible;
    liste = nouvelle;
    illisible = false;
    dire('#message', '');
    afficher();
    return Stockage.ecrire(texte).then(function () {
      brut = texte;
      // Ancienne copie illisible : l'utilisateur vient de la remplacer.
      if (etaitIllisible) localStorage.removeItem(CLE);
      if (canal) canal.postMessage('change');
      return true;
    }).catch(function () {
      if (liste === nouvelle) { liste = precedente; illisible = etaitIllisible; afficher(); }
      dire('#message', 'Enregistrement impossible : libère de la place ou quitte la navigation privée.', true);
      return false;
    });
  }

  function remplacer(c) {
    return enregistrer(liste.map(function (x) { return x.id === c.id ? c : x; }));
  }

  function changer(c, champs) {
    return remplacer(Colis.modifierColis(c, Object.assign({}, c, champs), Date.now()));
  }

  function bouton(texte, nomIcone, classe, action) {
    var b = el('button', 'bouton ' + (classe || ''));
    b.type = 'button';
    if (nomIcone) b.append(icone(nomIcone));
    if (texte) b.append(texte);
    b.addEventListener('click', action);
    return b;
  }

  function lien(texte, nomIcone, adresse) {
    var a = el('a', 'bouton');
    a.href = adresse; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.append(icone(nomIcone), texte);
    return a;
  }

  function options(select, table, lib) {
    Object.keys(table).forEach(function (k) { select.add(new Option(lib(table[k]), k)); });
  }

  var ICONE_CATEGORIE = {
    alimentation: 'restaurant', animaux: 'pets', photo: 'photo_camera', auto: 'directions_car',
    beaute: 'health_and_beauty', bebe: 'stroller', bijoux: 'diamond', bricolage: 'handyman', cadeau: 'featured_seasonal_and_gifts',
    chaussures: 'shoe_cleats', electromenager: 'kitchen', menage: 'vacuum', 
    favori: 'star', film: 'movie', bureau: 'attach_file', tech: 'devices',
    important: 'warning', jeux: 'joystick', jouets: 'toys', livres: 'menu_book', lumiere: 'lightbulb',
    maison: 'home_and_garden', medicaments: 'pill', meubles: 'chair', mobile: 'mobile', musique: 'music_note',
    ordinateur: 'laptop_mac', passetemps: 'interests', 
    fnac: 'storefront', funko: 'smart_toy', cuisine: 'skillet', stockage: 'hard_drive', deco: 'wall_art', xsx: 'sports_esports', xone: 'stadia_controller', switch: 'gamepad', switch2: 'gamepad_circle_up', gaming: 'headset_mic', cables: 'cable', coques: 'shield', piles: 'battery_charging_full', montres: 'watch', domotique: 'home_iot_device', retro: 'videogame_asset', courrier: 'mail', figurines: 'chess_knight', collection: 'cards_star', holy: 'local_drink', lego: 'brick', vapoteur: 'e_cigarette',
    retours: 'assignment_return', sdb: 'bathtub', sport: 'sports_soccer', tv: 'tv',
    vetements: 'apparel', autre: 'package_2' };

  // En bouton : un toucher change la catégorie, ou agrandit la photo s'il y en a une.
  function plusieursColis(c) { return !!c.plusieurs && c.transporteur === 'amazon'; }

  function tuile(c, inerte) {
    var t = el(inerte ? 'span' : 'button', 'tuile');
    t.dataset.categorie = c.categorie;
    if (c.photo) {
      var img = el('img');
      img.src = c.photo;
      img.alt = '';
      img.style.objectPosition = position(c.cadrage);
      // La photo remplace l'icône : la catégorie reste lisible dans un coin.
      var coin = el('span', 'badge-cat');
      coin.setAttribute('aria-hidden', 'true');
      coin.append(icone(ICONE_CATEGORIE[c.categorie]));
      t.append(img, coin);
    } else t.append(icone(ICONE_CATEGORIE[c.categorie]));
    var reste = Colis.rebours(c, Date.now());
    if (reste) t.append(pastille(reste));
    if (plusieursColis(c)) {
      var badge = el('span', 'badge-multi');
      badge.setAttribute('aria-hidden', 'true');
      badge.append(icone('stacks'));
      t.append(badge);
    }
    if (inerte) return t;
    t.type = 'button';
    t.setAttribute('aria-label', c.photo ? 'Agrandir la photo de ' + c.nom + ' (catégorie ' + Colis.CATEGORIES[c.categorie] + ')' : 'Catégorie ' + Colis.CATEGORIES[c.categorie] + '. Changer');
    t.addEventListener('click', function () { if (c.photo) montrerGrandePhoto(c); else choisirCategorie('Catégorie de « ' + c.nom + ' »', c.categorie, function (cle) { changer(c, { categorie: cle }); }); });
    return t;
  }

  function montrerGrandePhoto(c) {
    $('#photo-grande').src = c.photo;
    $('#photo-grande').alt = 'Photo de ' + c.nom;
    enPhoto = c;
    $('#photo').showModal();
  }

  // Traits d'union invisibles : un mot long se coupe là quand la police du téléphone est large, pas n'importe où.
  var CESURES = ['Électro|mé|nager', 'Médi|ca|ments', 'Alimen|ta|tion', 'Acces|soires', 'protec|tions', 'collec|tion', 'Four|ni|tures', 'Déco|ra|tion', 'Domo|tique', 'char|geurs', 'brace|lets', 'Ordi|na|teur', 'cosmé|tique'];
  function cesures(nom) {
    return CESURES.reduce(function (t, m) { return t.replace(m.split('|').join(''), m.split('|').join('\u00ad')); }, nom);
  }

  function choisirCategorie(titre, courante, action) {
    var frequentes = Colis.frequentes(liste, Date.now());
    var onglets = [{ nom: 'Fréquentes', cles: frequentes }].concat(Colis.GROUPES);
    $('#categories-titre').textContent = titre;
    function montrer(groupe) {
      $('#categories-onglets').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b.textContent === groupe.nom)); });
      function tuileChoix(cle) {
        var b = bouton(cesures(Colis.CATEGORIES[cle]), ICONE_CATEGORIE[cle], '', function () {
          fermer('#categories');
          action(cle);
        });
        b.dataset.categorie = cle;
        b.setAttribute('aria-pressed', String(cle === courante));
        return b;
      }
      var choix = groupe.sous ? [].concat.apply([], groupe.sous.map(function (s) {
        return [el('h3', 'intertitre', s.nom)].concat(s.cles.map(tuileChoix));
      })) : groupe.cles.map(tuileChoix);
      $('#categories-choix').replaceChildren.apply($('#categories-choix'), choix);
      if (!groupe.cles.length) $('#categories-choix').append(el('p', 'sous', 'Tes catégories les plus utilisées apparaîtront ici.'));
    }
    $('#categories-onglets').replaceChildren.apply($('#categories-onglets'), onglets.map(function (g) {
      return boutonOnglet(g.nom, function () { montrer(g); });
    }));
    montrer(frequentes.length ? onglets[0] : Colis.GROUPES.find(function (g) { return g.cles.indexOf(courante) >= 0; }));
    $('#categories').showModal();
  }

  // Les listes déroulantes du système sont remplacées par une fiche du bas. La liste reste dans la page,
  // cachée : elle garde la valeur, et le reste du code l'écoute comme avant.
  function habiller(select) {
    var etiquette = select.closest('label');
    var nom = etiquette.querySelector(':scope > span');
    var titre = (nom ? nom.textContent : etiquette.firstChild.textContent).trim();
    var b = el('button', 'bouton liste-choix');
    b.type = 'button';
    b.dataset.titre = titre;
    select.hidden = true;
    select.after(b);
    etiquette.addEventListener('click', function (e) {
      // Toucher le libellé ouvre la même fiche que le bouton.
      e.preventDefault();
      ouvrirChoix(select, titre);
    });
    etiqueter(select);
  }

  // Une valeur posée par le code ne prévient personne : on recopie son texte sur le bouton.
  function etiqueter(select) {
    var b = select.nextElementSibling;
    if (!b || !b.classList.contains('liste-choix')) return;
    var option = select.options[select.selectedIndex];
    var texte = option ? option.text : '';
    // Une action ronde de la fiche garde son icône et son libellé : seul son nom accessible suit le choix.
    if (!b.classList.contains('action')) b.replaceChildren(el('span', '', texte), icone('keyboard_arrow_down'));
    b.setAttribute('aria-label', b.dataset.titre + ' : ' + texte);
  }
  function etiqueterTout() { document.querySelectorAll('select').forEach(etiqueter); }

  function ouvrirChoix(select, titre) {
    function choisir(valeur) {
      select.value = valeur;
      etiqueter(select);
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (select.name === 'categorie' || select.id === 'r-categorie') return choisirCategorie(titre, select.value, choisir);
    $('#choix-titre').textContent = titre;
    $('#choix-liste').replaceChildren.apply($('#choix-liste'), Array.from(select.options, function (o) {
      var b = bouton(o.text, o.value === select.value ? 'check' : '', '', function () { fermer('#choix'); choisir(o.value); });
      b.dataset.valeur = o.value;
      b.setAttribute('aria-pressed', String(o.value === select.value));
      return b;
    }));
    $('#choix').showModal();
  }

  function boutonOnglet(nom, action) {
    var b = el('button', '', nom);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.addEventListener('click', action);
    return b;
  }

  // Décorative : le statut est écrit en toutes lettres à côté.
  function route(c) {
    var niveau = Colis.etapes(c.statut);
    var r = el('span', 'route');
    r.setAttribute('aria-hidden', 'true');
    ['Cmdé', 'Expédié', Colis.lieuRelais(c) ? 'Retrait' : 'Livraison', Colis.lieuRelais(c) ? 'Retiré' : 'Livré'].forEach(function (nom, i) {
      var pas = el('span', (i < niveau ? 'fait' : '') + (i + 1 === niveau ? ' ici' : ''));
      pas.append(el('i'), el('span', '', nom));
      r.append(pas);
    });
    return r;
  }

  var COURT = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
  var JOUR = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
  var HEURE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

  function badgeRetrait(c) {
    return c.retrait && c.statut !== 'livre' ? el('span', 'retrait', 'À retirer avant le ' + COURT.format(Date.parse(c.retrait))) : null;
  }



  // Glisser à gauche archive, à droite marque livré ; les mêmes actions restent dans le menu.
  function glissable(a, c) {
    var depart = null, ecart = 0, aGlisse = false, fond = null;
    // Ce que fera le geste, selon les réglages ; null quand il n'y a rien à faire.
    function geste() {
      var choix = ecart < 0 ? regles.gauche : regles.droite;
      if (choix === 'archiver') return { texte: c.archive ? 'Désarchiver' : 'Archiver', icone: c.archive ? 'unarchive' : 'archive',
        faire: function () { appliquer([c], function (x) { return Colis.archiver(x, !c.archive, Date.now()); }, c.archive ? 'désarchivé' : 'archivé'); } };
      if (choix === 'supprimer') return { texte: 'Supprimer', icone: 'delete', faire: function () { appliquer([c], null, 'supprimé'); } };
      var fait = Colis.lieuRelais(c) ? 'retiré' : 'livré';
      if (choix === 'livrer') return c.statut === 'livre' ? { texte: 'Déjà ' + fait, icone: 'check' }
        : { texte: 'Marquer ' + fait, icone: 'check', faire: function () { appliquer([c], livrer, 'marqué ' + fait); } };
      return null;
    }
    // L'action du geste en cours, écrite derrière la carte avant qu'on lâche.
    function annoncer() {
      var g = geste();
      fond.className = 'fond-glisse ' + (ecart < 0 ? 'gauche' : 'droite');
      fond.hidden = !g;
      if (!g) return;
      var etiquette = el('span');
      etiquette.append(icone(g.icone), g.faire && Math.abs(ecart) >= 100 ? 'Relâche : ' + g.texte.toLowerCase() : g.texte);
      fond.replaceChildren(etiquette);
    }
    a.classList.add('glisse');
    a.addEventListener('pointerdown', function (e) { depart = [e.clientX, e.clientY]; ecart = 0; aGlisse = false; });
    a.addEventListener('pointermove', function (e) {
      if (!depart) return;
      var x = e.clientX - depart[0], y = e.clientY - depart[1];
      if (!aGlisse && (Math.abs(x) < 12 || Math.abs(x) < Math.abs(y))) return;
      if (!aGlisse) {
        aGlisse = true;
        a.setPointerCapture(e.pointerId);
        a.classList.add('suit');
        fond = el('div');
        fond.style.cssText = 'left:' + a.offsetLeft + 'px;top:' + a.offsetTop + 'px;width:' + a.offsetWidth + 'px;height:' + a.offsetHeight + 'px';
        a.before(fond);
      }
      ecart = x;
      annoncer();
      a.style.transform = 'translateX(' + x + 'px)';
    });
    function fin(e) {
      if (!depart) return;
      depart = null;
      a.classList.remove('suit');
      a.style.transform = '';
      if (fond) { fond.remove(); fond = null; }
      if (e.type === 'pointercancel' || Math.abs(ecart) < 100) return;
      var g = geste();
      if (g && g.faire) g.faire();
    }
    a.addEventListener('pointerup', fin);
    a.addEventListener('pointercancel', fin);
    return function () { return aGlisse; };
  }

  function livrer(c) { return Colis.modifierColis(c, Object.assign({}, c, { statut: 'livre' }), Date.now()); }

  // Change ou supprime (transformation nulle) un lot de colis, en gardant de quoi annuler.
  function appliquer(colis, transformer, verbe) {
    var ids = new Set(colis.map(function (c) { return c.id; }));
    var nouvelle = liste.map(function (c) { return ids.has(c.id) ? (transformer ? transformer(c) : null) : c; }).filter(Boolean);
    var ecriture = enregistrer(nouvelle);
    if (!pret) return ecriture;
    avantAnnulation = colis;
    $('#annulation-texte').textContent = (colis.length === 1 ? '« ' + colis[0].nom + ' » ' + verbe : colis.length + ' colis ' + verbe + 's') + '.';
    $('#annulation').hidden = false;
    ecriture.then(function (ok) { if (!ok) $('#annulation').hidden = true; });
    return ecriture;
  }

  function basculer(id) {
    if (selection.has(id)) selection.delete(id); else selection.add(id);
    afficher();
  }

  function selectionner(ids) {
    selection = ids;
    $('#barre-selection').hidden = !selection;
    $('nav').hidden = $('#ajouter').hidden = !!selection;
    afficher();
  }

  function puces() {
    var presents = Array.from(new Set(Colis.choisir(liste, { vue: vue }).map(function (c) { return c.transporteur; })));
    if (transporteurFiltre && presents.indexOf(transporteurFiltre) < 0) transporteurFiltre = '';
    $('#puces').hidden = presents.length < 2;
    $('#puces').replaceChildren.apply($('#puces'), [''].concat(presents).map(function (t) {
      var b = el('button', '', t ? Colis.TRANSPORTEURS[t].nom : 'Tous');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(t === transporteurFiltre));
      b.addEventListener('click', function () { transporteurFiltre = t; afficher(); });
      return b;
    }));
  }

  function dernierExport() {
    try { return Number(localStorage.getItem(CLE_EXPORT)) || 0; } catch (e) { return 0; }
  }

  function exporter() {
    // Si le stockage est illisible, on exporte le texte brut pour pouvoir le réparer.
    fichier('am31-colis.json', 'application/json', illisible ? localStorage.getItem(CLE) || brut : Colis.ecrire(liste));
    try { localStorage.setItem(CLE_EXPORT, String(Date.now())); }
    catch (e) { dire('#message', 'Date d\'export non mémorisée : autorise le stockage pour ce site.', true); }
    afficher();
  }

  var statsAnnee = '', statsOnglet = 'Résumé';
  var NOMS_MOIS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];

  function chiffre(valeur, legende) {
    var d = el('div');
    d.append(el('strong', '', String(valeur)), el('span', 'sous', legende));
    return d;
  }
  function histogramme(titre, noms, valeurs, suffixe) {
    var bloc = el('div', 'bloc'), colonnes = el('div', 'colonnes');
    var max = Math.max.apply(null, valeurs.concat(1));
    valeurs.forEach(function (v, i) {
      var col = el('div'), barre = el('i');
      barre.style.height = Math.round((v / max) * 100) + 'px';
      col.append(el('strong', '', v + (suffixe || '')), barre, el('span', '', noms[i]));
      colonnes.append(col);
    });
    bloc.append(el('strong', '', titre), colonnes);
    return bloc;
  }
  function parts(titre, transporteurs, total) {
    var bloc = el('div', 'bloc');
    bloc.append(el('strong', '', titre));
    transporteurs.forEach(function (t) {
      var ligne = el('div', 'ligne'), piste = el('span'), barre = el('i');
      ligne.dataset.t = t.cle;
      barre.style.width = Math.round((t.n / transporteurs[0].n) * 100) + '%';
      piste.append(barre);
      ligne.append(el('span', '', Colis.TRANSPORTEURS[t.cle].nom), piste, el('span', '', total ? Math.round((t.n / total) * 100) + ' %' : String(t.n)));
      bloc.append(ligne);
    });
    return bloc;
  }

  var statsCategorie = '', statsTout = false;
  function barreRang(nom, n, max, total) {
    var ligne = el('span', 'rang-contenu'), barre = el('i');
    barre.style.width = Math.round((n / max) * 100) + '%';
    ligne.append(el('span', '', nom), el('strong', '', n + ' · ' + Math.round((n / total) * 100) + ' %'), barre);
    return ligne;
  }
  function blocsCategories(r) {
    var blocs = [], rangs = el('div', 'bloc');
    rangs.append(el('strong', '', 'Classement'));
    (statsTout ? r.categories : r.categories.slice(0, 10)).forEach(function (e) {
      var b = el('button', 'rang'), ouvert = e.cle === statsCategorie;
      b.type = 'button';
      b.setAttribute('aria-expanded', String(ouvert));
      b.append(barreRang(Colis.CATEGORIES[e.cle], e.n, r.categories[0].n, r.total));
      b.addEventListener('click', function () { statsCategorie = ouvert ? '' : e.cle; dessinerStats(); });
      rangs.append(b);
      if (ouvert) {
        var annees = Colis.evolution(liste, e.cle);
        rangs.append(histogramme(Colis.CATEGORIES[e.cle] + ', année par année', annees.map(function (a) { return a.annee.slice(2); }),
          annees.map(function (a) { return a.n; })));
      }
    });
    if (r.categories.length > 10) {
      var tout = el('button', 'bouton', statsTout ? 'Voir les 10 premières' : 'Tout voir (' + r.categories.length + ')');
      tout.type = 'button';
      tout.addEventListener('click', function () { statsTout = !statsTout; dessinerStats(); });
      rangs.append(tout);
    }
    var groupes = el('div', 'bloc');
    groupes.append(el('strong', '', 'Par grand groupe'));
    r.groupes.forEach(function (g) { groupes.append(barreRang(g.nom, g.n, r.groupes[0].n, r.total)); });
    var tops = el('div', 'bloc');
    tops.append(el('strong', '', 'Catégorie n° 1 par année'));
    r.topAnnee.forEach(function (t) {
      var ligne = el('div', 'palmares');
      ligne.append(el('strong', '', t.annee), el('span', '', Colis.CATEGORIES[t.cle]), el('strong', '', String(t.n)));
      tops.append(ligne);
    });
    if (r.categories.length) blocs.push(rangs, groupes, tops);
    else blocs.push(el('p', 'vide', 'Aucun colis avec une catégorie.'));
    return blocs;
  }

  function dessinerStats() {
    var r = Colis.statistiques(liste, Date.now(), statsAnnee);
    var court = function (a) { return a.annee.slice(2); };
    var puce = function (texte, annee) {
      var b = el('button', '', texte);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(annee === statsAnnee));
      b.addEventListener('click', function () { statsAnnee = annee; dessinerStats(); });
      return b;
    };
    $('#stats-annees').replaceChildren.apply($('#stats-annees'), [puce('Tout', '')].concat(r.annees.map(function (a) { return puce(a, a); })));
    $('#stats-onglets').replaceChildren.apply($('#stats-onglets'), ['Résumé', 'Temps', 'Transport', 'Catégories'].map(function (nom) {
      var b = boutonOnglet(nom, function () { statsOnglet = nom; dessinerStats(); });
      b.setAttribute('aria-selected', String(nom === statsOnglet));
      return b;
    }));
    var blocs = [];
    if (!r.total) blocs.push(el('p', 'vide', 'Aucun colis à compter.'));
    else if (statsOnglet === 'Résumé') {
      var chiffres = el('div', 'chiffres');
      chiffres.append(chiffre(r.total, statsAnnee ? 'colis en ' + statsAnnee : 'colis depuis ' + r.annees[r.annees.length - 1]),
        chiffre(r.enCours, 'en cours'),
        chiffre(r.moyenne.toFixed(1).replace('.', ','), 'par mois avec colis'),
        chiffre(r.record.n, 'record : ' + NOMS_MOIS[+r.record.mois.slice(5) - 1] + ' ' + r.record.mois.slice(0, 4)),
        statsAnnee ? chiffre(r.courante.precedente, 'en ' + (statsAnnee - 1)) : chiffre(r.meilleure.n, 'meilleure année : ' + r.meilleure.annee));
      if (!statsAnnee) chiffres.append(chiffre(r.courante.n, 'en ' + r.courante.annee + ' (' + r.courante.precedente + ' en ' + (r.courante.annee - 1) + ')'));
      blocs.push(chiffres, parts('Top transporteurs', r.transporteurs.slice(0, 3)));
    } else if (statsOnglet === 'Catégories') {
      blocs = blocsCategories(r);
    } else if (statsOnglet === 'Temps') {
      if (!statsAnnee) blocs.push(histogramme('Par année', r.parAnnee.map(court), r.parAnnee.map(function (a) { return a.n; })));
      blocs.push(histogramme(statsAnnee ? 'Par mois' : 'Par mois de l\'année', NOMS_MOIS.map(function (m) { return m.slice(0, 1).toUpperCase(); }), r.parMois),
        histogramme('Jour d\'ajout', ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], r.parJour));
    } else {
      blocs.push(parts('Part de chaque transporteur', r.transporteurs, r.total));
      if (!statsAnnee) blocs.push(histogramme('Part d\'Amazon par année (%)', r.partAmazon.map(court), r.partAmazon.map(function (a) { return a.pct; })));
    }
    $('#stats-contenu').replaceChildren.apply($('#stats-contenu'), blocs);
  }

  // La date et, à sa droite en grandes cartes et sur la fiche, le compte à rebours.
  // « J-18 » se lirait « J moins 18 » : le lecteur d'écran reçoit la phrase.
  function pastille(reste, classe) {
    var r = el('span', classe || 'rebours', reste), n = Number(reste.slice(2));
    var jours = n + (n > 1 ? ' jours' : ' jour');
    r.setAttribute('role', 'img');
    r.setAttribute('aria-label', !n ? "aujourd'hui" : reste.charAt(1) === '+' ? 'en retard de ' + jours : 'dans ' + jours);
    return r;
  }

  function ligneDate(c) {
    var quand = el('span', 'quand', c.statut === 'livre' ? Colis.libelleLivraison(c, Date.now()) : Colis.quand(c, Date.now()));
    if (c.statut === 'livre') quand.prepend(icone('check'));
    var date = el('span', 'ligne-date');
    date.append(quand);
    var reste = Colis.rebours(c, Date.now());
    if (reste) date.append(pastille(reste));
    return date;
  }

  function carte(c) {
    var a = el('article', 'carte' + (c.statut === 'livre' ? ' livre' : ''));
    a.dataset.t = c.transporteur;
    var ouvrir = el('button', 'ouvrir');
    ouvrir.type = 'button';
    var dedans = el('div', 'dedans');
    dedans.id = 'carte-' + c.id;
    ouvrir.setAttribute('aria-label', 'Ouvrir ' + c.nom);
    ouvrir.setAttribute('aria-describedby', dedans.id);
    var haut = el('span', 'haut');
    var corps = el('span', 'corps');
    var etat = el('span', 'etat', Colis.TRANSPORTEURS[c.transporteur].nom);
    if (plusieursColis(c)) etat.append(el('span', 'multi', ' · Plusieurs colis'));
    etat.append(el('span', 'statut', ', ' + Colis.nomStatut(c).toLowerCase()));
    // En liste, la carte est trop basse pour la pastille sur l'icône : elle passe au bout de la ligne du nom.
    var ligne = el('span', 'ligne-nom');
    ligne.append(el('span', 'titre', c.nom));
    var reste = Colis.rebours(c, Date.now());
    if (reste) ligne.append(pastille(reste));
    corps.append(ligne, etat);
    if (selection) {
      var coche = el('span', 'coche' + (selection.has(c.id) ? ' oui' : ''));
      if (selection.has(c.id)) coche.append(icone('check'));
      haut.append(coche);
    }
    haut.append(tuile(c, !!selection), corps);
    dedans.append(haut, ligneDate(c), route(c));
    var b = badgeRetrait(c);
    if (b) dedans.append(b);
    if (selection) {
      a.classList.toggle('choisie', selection.has(c.id));
      ouvrir.setAttribute('aria-pressed', String(selection.has(c.id)));
      ouvrir.addEventListener('click', function () { basculer(c.id); });
      a.append(ouvrir, dedans);
      return a;
    }
    var glisse = glissable(a, c);
    ouvrir.addEventListener('click', function () { if (!glisse()) ouvrirDetail(c.id); });
    // Appui long au doigt, clic droit à la souris.
    a.addEventListener('contextmenu', function (ev) { ev.preventDefault(); ouvrirMenu(c); });
    a.append(ouvrir, dedans);
    return a;
  }

  function afficher() {
    var zone = $('#liste');
    // « Ajouter » a pu être placé au milieu de la liste vide : le sortir avant de la redessiner.
    var ajouter = $('#ajouter');
    if (zone.contains(ajouter)) $('nav').before(ajouter);
    var enReglages = vue === 'reglages';
    $('#titre-vue').textContent = enReglages ? 'Réglages' : vue === 'livres' ? 'Livrés' : 'En cours';
    $('#reglages').hidden = !enReglages;
    ['.outils-tete', '#resume', '#liste'].forEach(function (s) { $(s).hidden = enReglages; });
    $('#ajouter').hidden = enReglages || !!selection;
    if (enReglages) {
      $('#outils').hidden = $('#puces').hidden = $('#sauvegarde').hidden = true;
      resumer();
      return;
    }
    $('#outils').hidden = $('#ouvrir-recherche').getAttribute('aria-expanded') !== 'true';
    puces();
    var filtres = { vue: vue, recherche: $('#recherche').value, categorie: $('#filtre').value, tri: $('#tri').value, transporteur: transporteurFiltre };
    var visibles = Colis.choisir(liste, filtres);
    var grille = el('div', 'grille');
    montrerAffichage();
    grille.dataset.affichage = affichages[ongletVue()];
    // Intertitres seulement quand l'ordre suit l'arrivée : triés par nom ou transporteur, les groupes se mélangeraient.
    var groupes = vue === 'encours' && filtres.tri === 'date' ? visibles.map(function (c) { return Colis.groupeArrivee(c, Date.now()); }) : [];
    if (groupes.every(function (g) { return g === 'Sans date'; })) groupes = [];
    visibles.forEach(function (c, i) {
      if (groupes[i] && groupes[i] !== groupes[i - 1]) grille.append(el('h2', 'intertitre', groupes[i]));
      grille.append(carte(c));
    });
    zone.replaceChildren(grille);
    $('#resume').textContent = visibles.length
      ? visibles.length + ' colis' : '';
    var jours = Colis.joursSansSauvegarde(liste, dernierExport(), Date.now(), regles.rappel);
    $('#sauvegarde').hidden = !jours || vue === 'reglages';
    $('#sauvegarde-texte').textContent = 'Pas exporté depuis ' + jours + ' jours';
    if (selection) $('#selection-texte').textContent = selection.size + (selection.size > 1 ? ' sélectionnés' : ' sélectionné');
    if (!visibles.length && !illisible && vue === 'encours' && !selection && !filtres.recherche && !filtres.categorie && !filtres.transporteur) {
      var accueil = el('div', 'vide-accueil');
      accueil.append(icone('package_2'), el('p', 'vide', 'Aucun colis'), ajouter);
      zone.append(accueil);
    } else if (!visibles.length && !illisible) {
      zone.append(el('p', 'vide', filtres.recherche || filtres.categorie ? 'Aucun colis ne correspond.'
        : vue === 'livres' ? 'Aucun colis livré ou archivé.' : 'Aucun colis.'));
    }
    etiqueterTout();
    if ($('#detail').open) dessinerDetail();
  }

  function fichier(nom, type, contenu) {
    var a = el('a');
    a.href = URL.createObjectURL(new Blob([contenu], { type: type }));
    a.download = nom;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function partager(c) {
    var texte = [c.nom, Colis.TRANSPORTEURS[c.transporteur].nom + (c.numero ? ' ' + c.numero : ''),
      c.prevue ? 'Prévu le ' + COURT.format(Date.parse(c.prevue)) : '', Colis.lienSuivi(c) || ''].filter(Boolean).join('\n');
    var copier = function () {
      navigator.clipboard.writeText(texte).then(function () { dire('#message', 'Colis copié dans le presse-papiers.'); })
        .catch(function () { dire('#message', 'Partage impossible : autorise le presse-papiers pour ce site.', true); });
    };
    // AbortError : la feuille de partage a été fermée, rien à signaler.
    if (navigator.share) navigator.share({ title: c.nom, text: texte }).catch(function (e) { if (e.name !== 'AbortError') copier(); });
    else copier();
  }

  function supprimer(c) { appliquer([c], null, 'supprimé'); }
  $('#annuler').addEventListener('click', function () {
    var anciens = new Map(avantAnnulation.map(function (c) { return [c.id, c]; }));
    var nouvelle = liste.map(function (c) {
      var ancien = anciens.get(c.id);
      anciens.delete(c.id);
      return ancien || c;
    }).concat(Array.from(anciens.values()));
    enregistrer(nouvelle);
    if (pret) { avantAnnulation = []; $('#annulation').hidden = true; }
  });

  function actions(c) {
    var l = [bouton('Modifier', 'edit', '', function () { fermer('#menu'); ouvrirFiche(c); }),
      bouton(c.archive ? 'Désarchiver' : 'Archiver', c.archive ? 'unarchive' : 'archive', '', function () {
        fermer('#menu'); fermer('#detail');
        remplacer(Colis.archiver(c, !c.archive, Date.now()));
      })];
    if (c.prevue) l.push(bouton('Ajouter à l\'agenda', 'event', '', function () { fichier('colis.ics', 'text/calendar', Colis.agenda(c, Date.now())); }));
    if (c.retrait && c.statut !== 'livre') l.push(bouton('Rappel de retrait', 'event', '', function () { fichier('retrait.ics', 'text/calendar', Colis.agenda(c, Date.now(), 'retrait')); }));
    l.push(bouton('Sélectionner', 'check', '', function () { fermer('#menu'); fermer('#detail'); selectionner(new Set([c.id])); }));
    l.push(bouton('Partager', 'share', '', function () { fermer('#menu'); partager(c); }),
      bouton('Supprimer', 'delete', 'danger', function () { fermer('#menu'); fermer('#detail'); supprimer(c); }));
    return l;
  }

  function fermer(selecteur) {
    if ($(selecteur).open) $(selecteur).close();
    // L'événement « close » arrive plus tard : la carte de la fiche serait encore comptée avec la liste.
    if (selecteur === '#detail') $(selecteur).replaceChildren();
  }

  function ouvrirMenu(c) {
    $('#menu-titre').textContent = c.nom;
    $('#menu-actions').replaceChildren.apply($('#menu-actions'), actions(c));
    if (!$('#menu').open) $('#menu').showModal();
  }

  // La fiche contient une carte : on la vide à la fermeture pour ne pas la compter avec celles de la liste.
  $('#detail').addEventListener('close', function () { if (!this.open) this.replaceChildren(); });
  var idDetail = null;
  function ouvrirDetail(id) {
    idDetail = id;
    onglet = 'suivi';
    dessinerDetail();
    // Grand écran : la fiche se range à droite et la liste reste utilisable.
    if (!$('#detail').open) $('#detail')[large.matches ? 'show' : 'showModal']();
  }
  var large = matchMedia('(min-width: 60em)');
  // Passer d'une forme à l'autre demande de rouvrir : on ferme.
  large.addEventListener('change', function () { if ($('#detail').open) fermer('#detail'); });
  // En panneau, ni Échap ni « toucher dehors » ne sont fournis par le navigateur. Une carte ou une fenêtre ne comptent pas comme « à côté ».
  function enPanneau() { return $('#detail').open && !$('#detail').matches(':modal'); }
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !enPanneau()) return;
    var dedans = e.composedPath().some(function (n) { return n.nodeName === 'DIALOG' || (n.classList && n.classList.contains('carte')); });
    if (!dedans) fermer('#detail');
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && enPanneau() && !document.querySelector('dialog:modal')) fermer('#detail');
  });

  function copiable(titre, valeur) {
    var d = el('div', 'copie bloc');
    var t = el('div');
    t.append(el('p', 'sous', titre), el('strong', '', valeur));
    var b = bouton('', 'content_copy', 'rond', function () {
      navigator.clipboard.writeText(valeur).then(function () { b.setAttribute('aria-label', 'Copié'); })
        .catch(function () { dire('#message', 'Copie impossible : autorise le presse-papiers pour ce site.', true); });
    });
    b.setAttribute('aria-label', 'Copier : ' + titre);
    d.append(t, b);
    return d;
  }

  var ONGLETS = { suivi: 'Suivi', infos: 'Infos' };
  var ETAPES_NOMS = ['Commandé', 'Expédié', 'En livraison', 'Livré'];
  function nomEtape(n, auRelais) {
    return auRelais && n === 3 ? 'À retirer' : auRelais && n === 4 ? 'Retiré' : ETAPES_NOMS[n - 1];
  }

  // Les quatre étapes, la plus avancée en haut ; la date est celle du dernier passage à ce niveau.
  function etapes(c) {
    var niveau = Colis.etapes(c.statut), auRelais = Colis.lieuRelais(c);
    var liste_ = el('ol', 'etapes bloc');
    for (var n = 4; n >= 1; n--) {
      var passage = c.historique.filter(function (e) { return Colis.etapes(e.statut) === n; }).pop();
      var li = el('li', n <= niveau ? 'fait' : '');
      var point = el('span', 'point');
      if (n <= niveau) point.append(icone('check'));
      var quand = n <= niveau && passage ? Colis.majMois(HEURE.format(passage.le)) : '';
      // Le rond vide suffit à l'œil ; un lecteur d'écran a besoin du mot.
      var aCocher = n > niveau ? el('span', 'lecteur-seul', ', à cocher') : '';
      var b = bouton('', '', '', ouvrirEtape.bind(null, c, n));
      b.className = 'etape';
      b.dataset.niveau = n;
      b.append(point, el('strong', '', nomEtape(n, auRelais)), el('span', 'sous', quand), aCocher);
      li.append(b);
      if (n === niveau) li.setAttribute('aria-current', 'step');
      liste_.append(li);
    }
    return liste_;
  }

  // Feuille du bas d'une étape : où (à partir de la livraison), puis quand.
  function ouvrirEtape(c, n) {
    var d = $('#etape'), coche = n <= Colis.etapes(c.statut);
    var auRelais = Colis.lieuRelais(c);
    // Le lieu se choisit une fois : la dernière étape ne le redemande pas (il se corrige à « En livraison »).
    var dejaChoisi = !!c.lieu || c.historique.some(function (e) { return e.statut === 'en_livraison' || e.statut === 'a_retirer'; });
    var erreur = el('p', 'erreur');
    erreur.setAttribute('role', 'alert');
    function faire(transformer) {
      var apres;
      try { apres = transformer(Date.now()); } catch (e) { erreur.textContent = e.message; return; }
      d.close();
      appliquer([c], function () { return apres; }, 'mis à jour');
    }
    function le(jour) {
      faire(function (t) { return (coche ? Colis.dater : Colis.cocher)(c, n, jour, auRelais, t); });
    }
    function dessiner() {
      $('#etape-titre').textContent = nomEtape(n, auRelais);
      var p = [];
      if (n === 3 || (n === 4 && !dejaChoisi)) {
        var lieux = el('div', 'lieux');
        [[false, 'À domicile'], [true, 'Point relais']].forEach(function (l) {
          var b = bouton(l[1], l[0] === auRelais ? 'check' : '', l[0] === auRelais ? 'principal' : '', function () {
            // Enregistré tout de suite, sans attendre une date : les noms des étapes suivent.
            c = Colis.situer(c, l[0], Date.now());
            remplacer(c);
            auRelais = l[0];
            dessiner();
          });
          b.setAttribute('aria-pressed', String(l[0] === auRelais));
          lieux.append(b);
        });
        p.push(el('p', 'sous', 'Où ?'), lieux);
      }
      var choix = el('div', 'choix');
      var aujourdhui = Colis.jourParis(Date.now());
      var hier = new Date(Date.parse(aujourdhui) - 864e5).toISOString().slice(0, 10);
      var champ = el('input');
      champ.type = 'date';
      champ.max = aujourdhui;
      champ.setAttribute('aria-label', 'Date de l’étape');
      var autre = el('div', 'choix');
      autre.hidden = true;
      autre.append(champ, bouton('Valider', '', 'principal', function () { le(champ.value); }));
      choix.append(bouton('Aujourd’hui', '', '', function () { le(aujourdhui); }),
        bouton('Hier', '', '', function () { le(hier); }),
        bouton('Choisir une date', 'event', '', function () { autre.hidden = false; champ.focus(); }), autre);
      if (coche && n < Colis.etapes(c.statut)) {
        choix.append(bouton('Revenir à cette étape', '', '', function () { faire(function (t) { return Colis.revenir(c, n, t); }); }));
      }
      p.push(el('p', 'sous', coche ? 'Changer la date' : 'Quand ?'), choix, erreur);
      $('#etape-corps').replaceChildren.apply($('#etape-corps'), p);
    }
    dessiner();
    d.showModal();
  }

  // Action de la fiche : une icône dans un rond, le libellé dessous.
  function rond(noeud, nomIcone, texte) {
    var r = el('span', 'rond-action');
    r.append(icone(nomIcone));
    noeud.className = 'action';
    noeud.replaceChildren(r, el('span', '', texte));
    return noeud;
  }

  // Suivi du transporteur, chez 17TRACK (dérogation du 24/12/2026) : un cadre isolé, qui ne peut rien lire
  // de l'appli, et aucun script tiers. Amazon est exclu : ses mails ne donnent pas de numéro.
  function cadreSuivi(c) {
    var bloc = el('section', 'bloc suivi-ext');
    var f = document.createElement('iframe');
    f.title = 'Suivi du colis par 17TRACK';
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    f.referrerPolicy = 'origin';
    f.src = 'https://extcall.17track.net/fr/track?apitype=1&uheight=560&fc=0&nums=' + encodeURIComponent(c.numero);
    bloc.append(el('p', 'sous', 'Suivi 17TRACK'), f);
    return bloc;
  }

  function panneauSuivi(c) {
    var p = [etapes(c)];
    if (c.numero && c.transporteur !== 'amazon') p.unshift(cadreSuivi(c));
    var barre = el('div', 'bloc actions');
    var suivi = Colis.lienSuivi(c);
    if (suivi) {
      var texte = c.transporteur === 'amazon' ? (suivi.indexOf('orderId=') > 0 ? 'Suivre le colis' : suivi.indexOf('orderID=') > 0 ? 'Détails' : 'Mes commandes') : 'Suivre';
      var a = rond(lien(texte, 'open_in_new', suivi), 'open_in_new', texte);
      a.classList.add('principal');
      barre.append(a);
    }
    barre.append(rond(bouton('', '', '', function () { partager(c); }), 'share', 'Partager'));
    p.push(barre);
    return p;
  }

  function panneauInfos(c) {
    var p = [];
    if (c.numero) p.push(copiable('N° de suivi', c.numero));
    if (c.commande) p.push(copiable('N° de commande', c.commande));
    var bloc = el('dl', 'bloc infos');
    function ligne(titre, valeur) {
      if (!valeur) return;
      var d = el('div');
      d.append(el('dt', '', titre), el('dd', '', valeur));
      bloc.append(d);
    }
    function jour(v) { return v ? JOUR.format(Date.parse(v)) : ''; }
    ligne('Transporteur', Colis.TRANSPORTEURS[c.transporteur].nom);
    ligne('Catégorie', Colis.CATEGORIES[c.categorie]);
    ligne('Livraison prévue', jour(c.prevue));
    ligne('À retirer avant le', jour(c.retrait));
    p.push(bloc);
    // La note et la photo suivent les numéros : un onglet à part pour elles seules était souvent vide.
    if (c.note) p.push(el('p', 'bloc note', c.note));
    if (c.photo) {
      var img = el('img', 'grande-photo');
      img.src = c.photo;
      img.alt = 'Photo de ' + c.nom;
      p.push(img);
    }
    return p;
  }

  var PANNEAUX = { suivi: panneauSuivi, infos: panneauInfos };

  function dessinerDetail() {
    var zone = $('#detail');
    var c = liste.find(function (x) { return x.id === idDetail; });
    if (!c) return fermer('#detail');
    zone.dataset.t = c.transporteur;
    // En-tête comme celui de la liste, puis la carte du colis en grand : la fiche ressemble au reste.
    var tete = el('div', 'barre-fiche');
    var retour = bouton('', 'arrow_back', 'rond', function () { fermer('#detail'); });
    retour.setAttribute('aria-label', 'Retour');
    var plus = bouton('', 'more_vert', 'rond', function () { ouvrirMenu(c); });
    plus.setAttribute('aria-label', 'Actions');
    var titre = el('h2', '', 'Détail du colis');
    titre.id = 'detail-titre';
    tete.append(retour, titre, plus);
    var fiche = el('article', 'carte entete' + (c.statut === 'livre' ? ' livre' : ''));
    fiche.dataset.t = c.transporteur;
    var dedans = el('div', 'dedans'), haut = el('span', 'haut'), corps = el('span', 'corps');
    // Ni statut ni barre à segments ici : le suivi, juste en dessous, les montre déjà.
    corps.append(el('span', 'titre', c.nom), el('span', 'etat', Colis.TRANSPORTEURS[c.transporteur].nom + (plusieursColis(c) ? ' · Plusieurs colis' : '')));
    haut.append(tuile(c), corps);
    dedans.append(haut, ligneDate(c));
    var b = badgeRetrait(c);
    if (b) dedans.append(b);
    fiche.append(dedans);

    var onglets = el('div', 'onglets');
    onglets.setAttribute('role', 'tablist');
    var panneau = el('div', 'contenu');
    panneau.id = 'panneau';
    panneau.setAttribute('role', 'tabpanel');
    panneau.setAttribute('aria-labelledby', 'onglet-' + onglet);
    Object.keys(ONGLETS).forEach(function (cle) {
      var t = el('button', '', ONGLETS[cle]);
      t.type = 'button';
      t.id = 'onglet-' + cle;
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-controls', 'panneau');
      t.setAttribute('aria-selected', String(cle === onglet));
      t.tabIndex = cle === onglet ? 0 : -1;
      t.addEventListener('click', function () { onglet = cle; dessinerDetail(); $('#onglet-' + cle).focus(); });
      // Flèches gauche et droite : usage attendu d'une barre d'onglets au clavier.
      t.addEventListener('keydown', function (ev) {
        var pas = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
        if (!pas) return;
        var cles = Object.keys(ONGLETS);
        onglet = cles[(cles.indexOf(cle) + pas + cles.length) % cles.length];
        dessinerDetail();
        $('#onglet-' + onglet).focus();
      });
      onglets.append(t);
    });
    panneau.append.apply(panneau, PANNEAUX[onglet](c));
    onglets.classList.add('pied');
    zone.replaceChildren(tete, fiche, panneau, onglets);
  }

  var form = $('#formulaire');
  var CHAMPS = ['nom', 'numero', 'transporteur', 'prevue', 'statut', 'categorie', 'commande', 'retrait', 'note', 'photo', 'cadrage', 'lien'];

  function montrerPhoto() {
    var p = form.elements.photo.value;
    $('#apercu').hidden = !p;
    if (p) $('#apercu').src = p; else $('#apercu').removeAttribute('src');
    $('#apercu').style.objectPosition = position(form.elements.cadrage.value);
    if (!p) $('#cadrer-photo').hidden = true;
    $('#retirer-photo').hidden = !p;
  }

  function montrerPlusieurs() { $('#case-plusieurs').hidden = form.elements.transporteur.value !== 'amazon'; }

  var depart = '';
  function empreinte() { return JSON.stringify(Array.from(new FormData(form))); }
  function ouvrirFiche(c, propose) {
    enCours = c;
    form.reset();
    // reset() ne vide pas un champ caché.
    form.elements.photo.value = '';
    form.elements.cadrage.value = '';
    dire('#erreur-fiche', '');
    $('#fiche-titre').textContent = c ? 'Modifier le colis' : 'Ajouter un colis';
    var valeurs = c || propose || {};
    CHAMPS.forEach(function (k) { if (valeurs[k]) form.elements[k].value = valeurs[k]; });
    // La liste est alphabétique : sans ce choix, un nouveau colis partirait dans la première catégorie.
    form.elements.categorie.value = valeurs.categorie || regles.categorie;
    if (!valeurs.transporteur && regles.transporteur) form.elements.transporteur.value = regles.transporteur;
    // Un transporteur déjà connu ne doit pas être remplacé par une supposition.
    transporteurChoisi = !!valeurs.transporteur && valeurs.transporteur !== 'autre';
    montrerPhoto();
    form.elements.plusieurs.checked = !!valeurs.plusieurs;
    montrerPlusieurs();
    remplirDates(c);
    montrerVolet('colis');
    etiqueterTout();
    depart = empreinte();
    $('#fiche').showModal();
  }

  // Les dates ne concernent qu'un colis existant : à l'ajout, l'onglet est masqué.
  function remplirDates(c) {
    // En point relais, on « retire » : les libellés suivent, à l'ouverture de la fiche.
    var auRelais = !!c && Colis.lieuRelais(c);
    [['date_3', auRelais ? 'À retirer le' : 'En livraison le'], ['date_4', auRelais ? 'Retiré le' : 'Livré le']].forEach(function (l) {
      form.elements[l[0]].parentElement.firstChild.textContent = l[1];
    });
    form.elements.statut.querySelector('option[value=livre]').textContent = auRelais ? 'Retiré' : 'Livré';
    $('#fiche [data-onglet=dates]').hidden = !c;
    if (!c) return;
    var valeurs = [['date_ajout', Colis.jourParis(c.creeLe)]];
    for (var n = 1; n <= 4; n++) {
      var passage = c.historique.filter(function (e) { return Colis.etapes(e.statut) === n; }).pop();
      valeurs.push(['date_' + n, passage && n <= Colis.etapes(c.statut) ? Colis.jourParis(passage.le) : '']);
    }
    // defaultValue garde la valeur d'ouverture : seul un champ changé est appliqué.
    valeurs.forEach(function (v) { form.elements[v[0]].defaultValue = v[1]; });
  }

  function appliquerDates(c, maintenant) {
    var change = function (nom) { var champ = form.elements[nom]; return champ.value && champ.value !== champ.defaultValue ? champ.value : ''; };
    if (change('date_ajout')) c = Colis.dateAjout(c, change('date_ajout'), maintenant);
    for (var n = 1; n <= 4; n++) {
      if (!change('date_' + n)) continue;
      if (n > Colis.etapes(c.statut)) throw new Error('Cette étape n\'est pas encore atteinte : change le statut dans l\'onglet Livraison.');
      c = Colis.dateEtape(c, n, change('date_' + n), maintenant);
    }
    return c;
  }

  // Gardée à sa taille jusqu'à 1200 px : au-delà, chaque photo alourdirait toute la liste, réécrite à chaque changement.
  async function reduirePhoto(f) {
    var image = await createImageBitmap(f);
    var echelle = Math.min(1, 1200 / Math.max(image.width, image.height));
    var toile = document.createElement('canvas');
    toile.width = Math.max(1, Math.round(image.width * echelle));
    toile.height = Math.max(1, Math.round(image.height * echelle));
    toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height);
    return toile.toDataURL('image/jpeg', 0.9);
  }
  $('#choisir-photo').addEventListener('click', function () { $('#fichier-photo').click(); });
  $('#retirer-photo').addEventListener('click', function () { form.elements.photo.value = ''; form.elements.cadrage.value = ''; montrerPhoto(); });
  $('#fichier-photo').addEventListener('change', function () {
    var f = this.files[0];
    this.value = '';
    if (!f) return;
    reduirePhoto(f).then(function (p) {
      form.elements.photo.value = p;
      form.elements.cadrage.value = '';
      montrerPhoto();
      // Une photo qui n'est pas carrée perd une partie dans la vignette : on demande laquelle garder.
      var image = new Image();
      image.onload = function () { if (rognee(image)) cadrerFiche(); };
      image.src = p;
    })
      .catch(function () { dire('#erreur-fiche', 'Image illisible : choisis une photo JPEG ou PNG.', true); });
  });

  // --- Cadrage : quelle partie de la photo montre la vignette carrée. La photo, elle, reste entière. ---
  function position(cadrage) { return (cadrage || '50,50').split(',').join('% ') + '%'; }
  function rognee(image) { return Math.abs(image.naturalWidth - image.naturalHeight) > 2; }

  var cadre = { x: 50, y: 50 }, enPhoto = null;
  function cadrer(photo, cadrage, fin) {
    var p = (cadrage || '50,50').split(',');
    cadre = { x: Number(p[0]), y: Number(p[1]), fin: fin };
    $('#cadrer').showModal();
    $('#cadre-image').src = photo;
  }
  function cadrerFiche() {
    cadrer(form.elements.photo.value, form.elements.cadrage.value, function (v) { form.elements.cadrage.value = v; montrerPhoto(); });
  }
  function placer() {
    var image = $('#cadre-image'), zone = $('#cadre-zone'), carre = $('#cadre-carre');
    var echelle = Math.min(zone.parentElement.clientWidth * 0.9 / image.naturalWidth, innerHeight * 0.5 / image.naturalHeight);
    var l = image.naturalWidth * echelle, h = image.naturalHeight * echelle, cote = Math.min(l, h);
    image.style.width = zone.style.width = l + 'px';
    image.style.height = h + 'px';
    carre.style.width = carre.style.height = cote + 'px';
    carre.style.left = (l - cote) * cadre.x / 100 + 'px';
    carre.style.top = (h - cote) * cadre.y / 100 + 'px';
  }
  // Le carré ne bouge que dans le sens où la photo dépasse.
  function deplacer(x, y) {
    var image = $('#cadre-image'), borne = function (v) { return Math.round(Math.min(100, Math.max(0, v))); };
    if (image.naturalWidth > image.naturalHeight) cadre.x = borne(x);
    else cadre.y = borne(y);
    placer();
  }
  $('#cadre-image').addEventListener('load', placer);
  var prise = null;
  $('#cadre-zone').addEventListener('pointerdown', function (e) {
    var c = $('#cadre-carre').getBoundingClientRect(), dedans = e.clientX >= c.left && e.clientX <= c.right && e.clientY >= c.top && e.clientY <= c.bottom;
    prise = dedans ? { x: e.clientX - c.left, y: e.clientY - c.top } : { x: c.width / 2, y: c.height / 2 };
    this.setPointerCapture(e.pointerId);
    glisser(e);
  });
  function glisser(e) {
    if (!prise) return;
    var z = $('#cadre-zone').getBoundingClientRect(), c = $('#cadre-carre').getBoundingClientRect();
    deplacer((e.clientX - z.left - prise.x) / (z.width - c.width || 1) * 100, (e.clientY - z.top - prise.y) / (z.height - c.height || 1) * 100);
  }
  $('#cadre-zone').addEventListener('pointermove', glisser);
  ['pointerup', 'pointercancel'].forEach(function (t) { $('#cadre-zone').addEventListener(t, function () { prise = null; }); });
  $('#cadre-carre').addEventListener('keydown', function (e) {
    var pas = { ArrowUp: -5, ArrowLeft: -5, ArrowDown: 5, ArrowRight: 5, Home: -100, End: 100 }[e.key];
    if (!pas) return;
    e.preventDefault();
    deplacer(cadre.x + pas, cadre.y + pas);
  });
  $('#cadrer-valider').addEventListener('click', function () { fermer('#cadrer'); cadre.fin(cadre.x + ',' + cadre.y); });
  $('#cadrer-photo').addEventListener('click', cadrerFiche);
  $('#apercu').addEventListener('load', function () { $('#cadrer-photo').hidden = !rognee(this); });
  $('#photo-grande').addEventListener('load', function () { $('#photo-cadrer').hidden = !rognee(this); });
  $('#photo-categorie').addEventListener('click', function () {
    var c = enPhoto;
    fermer('#photo');
    choisirCategorie('Catégorie de « ' + c.nom + ' »', c.categorie, function (cle) { changer(c, { categorie: cle }); });
  });
  $('#photo-cadrer').addEventListener('click', function () {
    var c = enPhoto;
    fermer('#photo');
    cadrer(c.photo, c.cadrage, function (v) { changer(c, { cadrage: v }); });
  });

  function depuisTexte(texte, nom) {
    var mail = Colis.depuisMail(texte, Date.now());
    fermer('#ajout');
    if (mail) return ajouterMail(mail);
    var trouve = Colis.extraire(texte);
    ouvrirFiche(null, Object.assign({ nom: (nom || '').slice(0, 120) }, trouve));
  }

  // Un mail reconnu s'enregistre sans formulaire ; la même commande est mise à jour, pas dupliquée.
  function ajouterMail(mail) {
    if (illisible) return dire('#message', 'Données illisibles : importe d\'abord une sauvegarde dans Réglages.', true);
    var ancien = liste.find(function (c) { return c.commande === mail.commande; });
    var c = Colis.appliquerMail(ancien || null, mail, Date.now(), crypto.randomUUID());
    // En cas d'échec, enregistrer() remplace ce message par l'erreur et retire le colis.
    enregistrer(ancien ? liste.map(function (x) { return x.id === c.id ? c : x; }) : liste.concat(c));
    if (!pret) return;
    dire('#message', (ancien ? 'Mis à jour : ' : 'Ajouté : ') + c.nom + ', ' + Colis.nomStatut(c).toLowerCase() + '.');
    ouvrirDetail(c.id);
  }

  $('#utiliser').addEventListener('click', function () {
    var t = $('#colle').value.trim();
    if (!t) return dire('#erreur-ajout', 'La zone est vide : colle un numéro, un lien ou un texte.', true);
    depuisTexte(t);
  });
  $('#presse-papiers').addEventListener('click', function () {
    navigator.clipboard.readText().then(function (t) { $('#colle').value = t; dire('#erreur-ajout', t ? '' : 'Le presse-papiers est vide.', true); })
      .catch(function () { dire('#erreur-ajout', 'Lecture impossible : autorise le presse-papiers ou colle dans la zone avec un appui long.', true); });
  });
  $('#manuel').addEventListener('click', function () { fermer('#ajout'); ouvrirFiche(null); });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var saisie = Object.fromEntries(new FormData(form));
    var nouvelle;
    try {
      if (illisible) throw new Error('Données illisibles : importe d\'abord une sauvegarde dans Réglages.');
      nouvelle = enCours
        ? liste.map(function (x) { return x.id === enCours.id ? appliquerDates(Colis.modifierColis(enCours, saisie, Date.now()), Date.now()) : x; })
        : liste.concat(Colis.creerColis(saisie, Date.now(), crypto.randomUUID()));
    } catch (e) {
      dire('#erreur-fiche', e.message, true);
      // L'onglet du champ en cause, sinon l'erreur ne dit pas où corriger.
      montrerVolet(!String(saisie.nom).trim() ? 'colis' : /lien/i.test(e.message) ? 'livraison' : /date|étape/i.test(e.message) ? 'dates' : 'colis');
      return;
    }
    var saisi = enregistrer(nouvelle);
    if (!pret) return dire('#erreur-fiche', 'Lecture des colis en cours, recommence dans un instant.', true);
    $('#fiche').close();
    // En cas d'échec, la fiche se rouvre avec la saisie intacte.
    saisi.then(function (ok) {
      if (ok || $('#fiche').open) return;
      $('#fiche').showModal();
      dire('#erreur-fiche', 'Enregistrement impossible : libère de la place ou quitte la navigation privée.', true);
    });
  });

  function montrerVolet(nom) {
    document.querySelectorAll('#fiche [data-volet]').forEach(function (v) { v.hidden = v.dataset.volet !== nom; });
    document.querySelectorAll('#fiche [data-onglet]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.onglet === nom)); });
  }
  document.querySelectorAll('#fiche [data-onglet]').forEach(function (b) {
    b.addEventListener('click', function () { montrerVolet(b.dataset.onglet); });
  });

  // Réglages : la taille du texte se pose sur la racine, le CSS fait le reste.
  function appliquerReglages() {
    document.documentElement.dataset.taille = regles.taille;
  }
  function entretenir() {
    var fait = pret && !illisible && Colis.entretien(liste, regles, Date.now(), dernierExport());
    if (!fait) return;
    var rappel = fait.attente ? 'Exporte pour pouvoir effacer les vieilles archives.' : '';
    if (!fait.archives && !fait.effaces) return dire('#message', rappel);
    enregistrer(fait.liste).then(function (ok) {
      if (ok) dire('#message', rappel || [fait.archives ? fait.archives + ' colis livrés archivés' : '', fait.effaces ? fait.effaces + ' archives effacées' : ''].filter(Boolean).join(', ') + '.');
    });
  }
  options($('#r-transporteur'), Colis.TRANSPORTEURS, function (t) { return t.nom; });
  options($('#r-categorie'), Colis.CATEGORIES, function (n) { return n; });
  // « Autre » veut dire ici : pas de transporteur imposé.
  $('#r-transporteur option[value=autre]').remove();
  Object.keys(regles).forEach(function (cle) {
    var champ = $('#r-' + cle);
    champ.value = String(regles[cle]);
    champ.addEventListener('change', function () {
      var suite = Object.assign({}, regles);
      suite[cle] = typeof regles[cle] === 'number' ? Number(champ.value) : champ.value;
      // L'effacement est définitif : on annonce le nombre avant.
      var perte = cle === 'effacerApres' && Colis.entretien(liste, Object.assign({}, suite, { archiverApres: 0 }), Date.now(), dernierExport());
      if (perte && !confirm(perte.effaces + perte.attente + ' colis archivés seront effacés définitivement (les non exportés, après ton prochain export). Continuer ?')) { champ.value = String(regles[cle]); etiqueter(champ); return; }
      regles = suite;
      try { localStorage.setItem(CLE_REGLAGES, JSON.stringify(regles)); }
      catch (e) { dire('#message-reglages', 'Réglage non mémorisé : autorise le stockage pour ce site.', true); }
      appliquerReglages();
      if (cle === 'tri') $('#tri').value = regles.tri;
      if (cle === 'archiverApres' || cle === 'effacerApres') entretenir();
    });
  });
  [['#r-affichage', 'encours'], ['#r-affichage-livres', 'livres']].forEach(function (p) {
    $(p[0]).addEventListener('change', function () { choisirAffichage(p[1], this.value); });
  });

  function appliquerTheme(t) {
    if (t === 'clair' || t === 'sombre') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
    $('#theme').value = document.documentElement.dataset.theme || '';
    etiqueter($('#theme'));
    teinterBarre();
  }
  // La barre d'état du téléphone prend le carton du thème affiché, choisi dans l'appli ou par le système.
  function teinterBarre() {
    $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--carton').trim();
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', teinterBarre);

  // L'en-tête se réduit au rythme du défilement (--k va de 0 à 1). La hauteur perdue est rendue en marge :
  // la page ne change pas de longueur, donc ni à-coup ni clignotement.
  var tailles = null;
  function regler(e, k) {
    e.style.setProperty('--k', k);
    e.classList.toggle('partiel', k > 0 && k < 1);
    e.classList.toggle('reduit', k === 1);
  }
  function mesurer(e) {
    e.style.marginBottom = '';
    regler(e, 0);
    var puces = e.querySelector('.puces');
    e.style.setProperty('--h-puces', (puces ? puces.offsetHeight : 0) + 'px');
    var plein = e.offsetHeight;
    regler(e, 1);
    // Sans filtres l'en-tête ne perd que quelques pixels : étalé sur 64 px au moins, sinon lui et « Ajouter » claquent d'un coup.
    tailles = { plein: plein, course: Math.max(64, plein - e.offsetHeight) };
  }
  // « Ajouter » avance du même pas que l'en-tête. La largeur de son texte est mesurée : sans elle il ne rétrécirait pas dès le début.
  function replier(k) {
    var b = $('#ajouter');
    b.style.setProperty('--l-texte', b.querySelector('.texte').scrollWidth + 'px');
    b.style.setProperty('--k', k);
    b.classList.toggle('replie', k === 1);
  }
  function ajusterEntete() {
    var e = document.querySelector('header');
    // Très zoomé, la feuille de style le décroche : il défile avec la page, en entier.
    if (getComputedStyle(e).position !== 'sticky') { regler(e, 0); replier(0); e.style.marginBottom = ''; tailles = null; return; }
    if (!tailles) mesurer(e);
    var k = Math.min(1, Math.max(0, scrollY / tailles.course));
    // Animations réduites : une bascule nette, sans étape intermédiaire.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) k = k < 1 ? 0 : 1;
    regler(e, k);
    replier(k);
    // La marge du contenu fusionne avec celle-ci (marges qui se chevauchent) : il faut l'ajouter.
    var perdu = tailles.plein - e.offsetHeight;
    e.style.marginBottom = perdu ? (perdu + parseFloat(getComputedStyle(document.querySelector('main')).marginTop)) + 'px' : '';
  }
  function remesurer() { tailles = null; ajusterEntete(); }
  addEventListener('scroll', ajusterEntete, { passive: true });
  addEventListener('resize', remesurer);
  // Filtres redessinés, onglet ou taille du texte changés : les hauteurs sont à reprendre.
  var suivi = new MutationObserver(remesurer);
  suivi.observe(document.querySelector('header'), { childList: true, subtree: true });
  suivi.observe(document.documentElement, { attributes: true, attributeFilter: ['data-taille'] });
  document.querySelector('.etiquette-titre').addEventListener('click', function () {
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  function proposerTransporteur() {
    if (!transporteurChoisi) form.elements.transporteur.value = Colis.devinerTransporteur(form.elements.numero.value) || regles.transporteur || 'autre';
    etiqueter(form.elements.transporteur);
    montrerPlusieurs();
  }
  form.elements.numero.addEventListener('input', proposerTransporteur);
  form.elements.transporteur.addEventListener('change', function () { transporteurChoisi = true; montrerPlusieurs(); });

  function arreterScan() {
    if (flux) flux.getTracks().forEach(function (t) { t.stop(); });
    flux = null;
    $('#video').srcObject = null;
    $('#camera').hidden = true;
  }

  // Lecteur intégré au navigateur : aucune bibliothèque ; le bouton reste caché s'il n'existe pas.
  async function scanner() {
    dire('#erreur-fiche', '');
    try {
      var detecteur = new BarcodeDetector();
      flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      // La fiche a pu être fermée pendant la demande d'autorisation.
      if (!$('#fiche').open) return arreterScan();
      var video = $('#video');
      video.srcObject = flux;
      $('#camera').hidden = false;
      await video.play();
      while (flux) {
        var codes = await detecteur.detect(video);
        if (codes.length && flux) {
          form.elements.numero.value = codes[0].rawValue;
          proposerTransporteur();
          arreterScan();
        } else {
          await new Promise(function (ok) { setTimeout(ok, 250); });
        }
      }
    } catch (e) {
      if (!flux && e.name === 'AbortError') return;
      arreterScan();
      dire('#erreur-fiche', 'Scan impossible : autorise l\'appareil photo pour ce site ou saisis le numéro.', true);
    }
  }
  $('#scanner').hidden = $('#scanner-ajout').hidden = !('BarcodeDetector' in window && navigator.mediaDevices);
  $('#scanner').addEventListener('click', scanner);
  $('#arreter-scan').addEventListener('click', arreterScan);
  $('#fiche').addEventListener('close', arreterScan);

  options(form.elements.transporteur, Colis.TRANSPORTEURS, function (v) { return v.nom; });
  options(form.elements.statut, Colis.STATUTS, function (v) { return v; });
  options(form.elements.categorie, Colis.CATEGORIES, function (v) { return v; });
  options($('#filtre'), Colis.CATEGORIES, function (v) { return v; });
  document.querySelectorAll('[data-icone]').forEach(function (b) { b.prepend(icone(b.dataset.icone)); });
  // Toutes les fiches du bas : titre et croix en haut, le reste dans un carton (sans ruban).
  document.querySelectorAll('dialog.feuille').forEach(function (d) {
    var boite = d.querySelector('form') || d, caisse = el('div', 'caisse');
    Array.from(boite.children).forEach(function (x) { if (!x.matches('.tete, .apropos')) caisse.append(x); });
    boite.append(caisse);
    // Les onglets passent en bas, sous le pouce ; dans le formulaire, sous Annuler et Enregistrer.
    var onglets = d.querySelector('.onglets');
    if (!onglets) return;
    d.classList.add('a-pied');
    var barre = d.querySelector('.barre.fin');
    if (!barre) { onglets.classList.add('pied'); caisse.append(onglets); return; }
    var pied = el('div', 'pied');
    pied.append(barre, onglets);
    caisse.append(pied);
  });
  // Rangées qui débordent (filtres, années, onglets) : barre de défilement masquée, un chevron indique le côté caché.
  function fleches(rang) {
    var boite = el('div', 'defile');
    rang.replaceWith(boite);
    boite.append(rang);
    // Une rangée collée en bas d'une fiche : c'est l'enveloppe qui doit coller, sinon elle défile avec le contenu.
    if (rang.classList.contains('pied')) { rang.classList.remove('pied'); boite.classList.add('pied'); }
    var cotes = ['gauche', 'droite'].map(function (cote) {
      var c = el('span', 'fleche ' + cote);
      c.hidden = true;
      c.setAttribute('aria-hidden', 'true');
      c.append(icone('keyboard_arrow_down'));
      boite.append(c);
      return c;
    });
    function voir() {
      // En-tête réduit : la rangée n'a plus de taille. Garder l'état évite un saut de côté à son retour.
      if (!rang.clientWidth) return;
      // Comparée à l'enveloppe, marges des chevrons comprises : sinon elles se déclencheraient elles-mêmes.
      boite.classList.toggle('deborde', rang.scrollWidth > boite.clientWidth + 1);
      cotes[0].hidden = rang.scrollLeft <= 1;
      cotes[1].hidden = rang.scrollLeft >= rang.scrollWidth - rang.clientWidth - 1;
    }
    rang.addEventListener('scroll', voir, { passive: true });
    // Largeur (fiche ouverte, rotation) et contenu (boutons recréés) changent les chevrons.
    var taille = new ResizeObserver(voir);
    var suivre = function () { Array.from(rang.children).forEach(function (x) { taille.observe(x); }); voir(); };
    taille.observe(rang);
    new MutationObserver(suivre).observe(rang, { childList: true });
    suivre();
  }
  // Après la mise en carton : elle déplace les onglets.
  document.querySelectorAll('.puces, #stats .onglets, #formulaire .onglets').forEach(fleches);
  // Croix, « Annuler », retour du téléphone ou toucher dehors : une saisie ne se perd pas sans le dire.
  function abandonner(d) {
    var modifie = d.id === 'fiche' ? empreinte() !== depart : d.id === 'ajout' && !!$('#colle').value.trim();
    return !modifie || confirm('Abandonner les changements ?');
  }
  function quitter(d) { if (abandonner(d)) d.close(); }
  document.querySelectorAll('dialog').forEach(function (d) {
    // La marge intérieure de la feuille a aussi la feuille pour cible : seule la position tranche.
    var dehors = function (e) {
      var r = d.getBoundingClientRect();
      return e.target === d && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right);
    };
    // Un glissement parti de l'intérieur et fini dehors ne ferme rien.
    var parti = false;
    d.addEventListener('pointerdown', function (e) { parti = dehors(e); });
    d.addEventListener('click', function (e) { if (parti && dehors(e)) quitter(d); parti = false; });
    d.addEventListener('cancel', function (e) { if (!abandonner(d)) e.preventDefault(); });
  });
  // Chaque tuile des réglages dit la valeur en cours.
  function resumer() {
    var choisi = function (s) { var o = $(s).selectedOptions[0]; return o ? o.textContent : ''; };
    var textes = {
      apparence: choisi('#theme') + ' · ' + choisi('#r-taille'), liste: choisi('#r-affichage'),
      gestes: choisi('#r-gauche') + ' · ' + choisi('#r-droite'), nouveaux: choisi('#r-categorie'),
      automatisme: 'Archiver : ' + choisi('#r-archiverApres').toLowerCase(),
      sauvegarde: 'Rappel : ' + choisi('#r-rappel').toLowerCase(), apropos: 'Version · Statistiques'
    };
    Object.keys(textes).forEach(function (k) { $('[data-ouvre=rg-' + k + '] small').textContent = textes[k]; });
  }
  document.querySelectorAll('[data-ouvre]').forEach(function (b) {
    b.addEventListener('click', function () { dire('#message-reglages', ''); $('#' + b.dataset.ouvre).showModal(); });
  });
  // En différé : un effacement refusé remet l'ancienne valeur après l'évènement.
  $('#reglages').addEventListener('change', function () { setTimeout(resumer); }, true);
  document.querySelectorAll('[data-fermer]').forEach(function (b) {
    b.addEventListener('click', function () { quitter(b.closest('dialog')); });
  });
  $('#ajouter').addEventListener('click', function () { $('#colle').value = ''; dire('#erreur-ajout', ''); $('#ajout').showModal(); });
  $('#scanner-ajout').addEventListener('click', function () { fermer('#ajout'); ouvrirFiche(null); scanner(); });
  // En cours et Livrés gardent chacun leur vue ; le bouton du haut change celle de l'onglet affiché.
  function ongletVue() { return vue === 'livres' ? 'livres' : 'encours'; }
  function cleAffichage(ou) { return ou === 'livres' ? CLE_AFFICHAGE + '.livres' : CLE_AFFICHAGE; }
  function montrerAffichage() {
    var a = affichages[ongletVue()], b = $('#affichage');
    b.replaceChildren(icone(AFFICHAGES[a][1]));
    b.setAttribute('aria-label', 'Affichage : ' + AFFICHAGES[a][0].toLowerCase() + '. Changer');
    [['#r-affichage', 'encours'], ['#r-affichage-livres', 'livres']].forEach(function (p) {
      $(p[0]).value = affichages[p[1]];
      etiqueter($(p[0]));
    });
  }
  function choisirAffichage(ou, a) {
    affichages[ou] = AFFICHAGES[a] ? a : 'grandes';
    try { localStorage.setItem(cleAffichage(ou), affichages[ou]); }
    catch (e) { dire('#message', 'Affichage non mémorisé : autorise le stockage pour ce site.', true); }
    montrerAffichage();
  }
  $('#affichage').addEventListener('click', function () {
    var cles = Object.keys(AFFICHAGES), ou = ongletVue();
    choisirAffichage(ou, cles[(cles.indexOf(affichages[ou]) + 1) % cles.length]);
    afficher();
  });
  $('#ouvrir-recherche').addEventListener('click', function () {
    var cache = !$('#outils').hidden;
    $('#outils').hidden = cache;
    this.setAttribute('aria-expanded', String(!cache));
    if (cache) { $('#recherche').value = ''; $('#filtre').value = ''; afficher(); } else $('#recherche').focus();
  });
  ['#recherche', '#filtre', '#tri'].forEach(function (s) { $(s).addEventListener('input', afficher); });
  document.querySelectorAll('nav [data-vue]').forEach(function (b) {
    b.addEventListener('click', function () {
      vue = b.dataset.vue;
      dire('#message-reglages', '');
      document.querySelectorAll('nav [data-vue]').forEach(function (x) { x.removeAttribute('aria-current'); });
      b.setAttribute('aria-current', 'page');
      afficher();
    });
  });
  $('#version').textContent = 'Version ' + window.VERSION.commit + '\n' + window.VERSION.date + ' (heure de Paris)';
  // Deux appuis rapprochés plutôt que « dblclick » : marche au doigt et au clavier (comme dans les autres applis AM.31).
  var dernierAppui = 0;
  $('#logo').addEventListener('click', function () {
    var maintenant = performance.now();
    if (dernierAppui > 0 && maintenant - dernierAppui < 350) {
      this.dataset.couleur = this.dataset.couleur === 'origine' ? 'app' : 'origine';
      dernierAppui = 0;
    } else dernierAppui = maintenant;
  });

  $('#theme').addEventListener('change', function () {
    appliquerTheme(this.value);
    try { localStorage.setItem(CLE_THEME, this.value); }
    catch (e) { dire('#message-reglages', 'Thème non mémorisé : autorise le stockage pour ce site.', true); }
  });

  // Deux écrans, et le bouton qui efface n'est pas sous le doigt au même endroit : pas de double appui accidentel.
  function etapeVidage(n) {
    $('#vider-1').hidden = n !== 1;
    $('#vider-2').hidden = n !== 2;
  }
  $('#vider').addEventListener('click', function () {
    if (!liste.length) return dire('#message-reglages', 'Il n\'y a aucun colis à supprimer.', true);
    $('#vider-titre').textContent = 'Supprimer les ' + liste.length + ' colis ?';
    etapeVidage(1);
    $('#vidage').showModal();
  });
  $('#vider-exporter').addEventListener('click', exporter);
  $('#vider-continuer').addEventListener('click', function () { etapeVidage(2); });
  $('#vider-confirmer').addEventListener('click', function () {
    var n = liste.length;
    fermer('#vidage');
    enregistrer([]).then(function (ok) {
      if (!ok) return dire('#message-reglages', 'Suppression impossible : autorise le stockage pour ce site.', true);
      avantAnnulation = [];
      $('#annulation').hidden = true;
      dire('#message-reglages', n + ' colis supprimés.');
    });
  });
  $('#exporter').addEventListener('click', exporter);
  $('#sauvegarder').addEventListener('click', exporter);
  $('#ouvrir-stats').addEventListener('click', function () { statsAnnee = ''; statsOnglet = 'Résumé'; dessinerStats(); $('#stats').showModal(); });
  $('#sel-fin').addEventListener('click', function () { selectionner(null); });
  $('#sel-tout').addEventListener('click', function () {
    var f = { vue: vue, recherche: $('#recherche').value, categorie: $('#filtre').value, transporteur: transporteurFiltre };
    selectionner(new Set(Colis.choisir(liste, f).map(function (c) { return c.id; })));
  });
  [['#sel-livres', livrer, 'marqué livré'], ['#sel-archiver', function (c) { return Colis.archiver(c, true, Date.now()); }, 'archivé'], ['#sel-supprimer', null, 'supprimé']]
    .forEach(function (a) {
      $(a[0]).addEventListener('click', function () {
        var choisis = liste.filter(function (c) { return selection.has(c.id); });
        if (!choisis.length) return dire('#message', 'Aucun colis coché : touche les cartes à traiter.', true);
        appliquer(choisis, a[1], a[2]);
        if (pret) selectionner(null);
      });
    });
  $('#importer').addEventListener('click', function () { $('#fichier').click(); });
  $('#fichier').addEventListener('change', function () {
    var f = this.files[0];
    this.value = '';
    if (!f) return;
    f.text().then(function (t) {
      var fusion = Colis.fusionner(liste, t);
      if (illisible && !confirm('Les données actuelles sont illisibles et seront remplacées. Les as-tu exportées ?')) return;
      return enregistrer(fusion).then(function (ok) {
        if (ok) dire('#message-reglages', 'Import terminé : ' + fusion.length + ' colis.');
        else dire('#message-reglages', 'Import non enregistré : libère de la place ou autorise le stockage.', true);
      });
    }).catch(function (e) { dire('#message-reglages', e.message, true); });
  });

  appliquerReglages();
  $('#tri').value = regles.tri;
  vue = regles.ouverture;
  document.querySelectorAll('nav [data-vue]').forEach(function (x) {
    if (x.dataset.vue === vue) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current');
  });
  try { appliquerTheme(localStorage.getItem(CLE_THEME)); } catch (e) { appliquerTheme(''); }
  // Un autre onglet a modifié la liste : on relit pour ne pas l'écraser.
  if (canal) canal.onmessage = function () { charger().then(afficher); };
  // Première fois après la séparation : les Livrés reprennent la vue déjà choisie, et la gardent ensuite pour eux.
  try {
    if (!localStorage.getItem(cleAffichage('livres'))) localStorage.setItem(cleAffichage('livres'), localStorage.getItem(CLE_AFFICHAGE) || 'grandes');
    ['encours', 'livres'].forEach(function (ou) {
      var a = localStorage.getItem(cleAffichage(ou));
      affichages[ou] = AFFICHAGES[a] ? a : 'grandes';
    });
  } catch (e) { /* stockage bloqué : les vues par défaut, l'écriture le signalera */ }
  montrerAffichage();
  charger().then(demarrer);

  function demarrer() {
    document.querySelectorAll('select').forEach(habiller);
    afficher();
    entretenir();
    // « Partager vers AM31_Tracker » depuis une autre appli (manifeste share_target) : l'adresse est nettoyée ensuite.
    var partage = new URLSearchParams(location.search);
    var recu = [partage.get('texte'), partage.get('lien')].filter(Boolean).join(' ');
    if (partage.has('ajouter')) {
      history.replaceState(null, '', location.pathname);
      $('#ajout').showModal();
    } else if (partage.has('coller')) {
      history.replaceState(null, '', location.pathname);
      $('#colle').value = '';
      $('#ajout').showModal();
      // La lecture sans toucher peut être refusée ou attendre une autorisation : la consigne est déjà à l'écran.
      dire('#erreur-ajout', 'Touche « Coller » pour reprendre le texte copié.');
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(function (t) {
          if (!t || $('#colle').value) return;
          $('#colle').value = t;
          dire('#erreur-ajout', '');
        }, function () {});
      }
    } else if (recu || partage.get('titre')) {
      history.replaceState(null, '', location.pathname);
      depuisTexte(recu, partage.get('titre'));
    }
  }

  // Les colis ne sont que sur cet appareil : demander au navigateur de ne pas les effacer pour faire de la place.
  // Un refus ne change rien à l'appli, le rappel d'export reste le filet.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {
      dire('#message-reglages', 'Mode hors ligne indisponible : recharge la page avec du réseau.', true);
    });
  }
})();
