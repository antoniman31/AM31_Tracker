// Écran : tout texte saisi est posé par textContent, jamais par innerHTML.
(function () {
  'use strict';
  var CLE = 'am31.colis', CLE_THEME = 'am31.theme', CLE_AFFICHAGE = 'am31.affichage';
  var AFFICHAGES = { grandes: ['Grandes cartes', 'view_agenda'], petites: ['Petites cartes', 'view_stream'], liste: ['Liste', 'view_list'], grille: ['Grille', 'grid_view'] };
  var affichage = 'grandes', onglet = 'suivi';
  var $ = function (s) { return document.querySelector(s); };
  var liste = [], enCours = null, illisible = false, vue = 'encours';
  // Tant que la lecture n'est pas finie, rien n'est écrit : on écraserait les colis par une liste vide.
  var pret = false, brut = null;
  var canal = window.BroadcastChannel ? new BroadcastChannel('am31-colis') : null;
  var transporteurFiltre = '', selection = null, avantAnnulation = [];
  var CLE_EXPORT = 'am31.export';
  var transporteurChoisi = false, flux = null;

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
      dire('#message', 'Les colis enregistrés sont illisibles ou le stockage est bloqué : rien ne sera écrasé. Exporte, puis importe une sauvegarde dans Réglages.', true);
    }
    pret = true;
  }

  // La liste change à l'écran tout de suite ; la promesse rend false si l'écriture échoue, et l'écran revient en arrière.
  function enregistrer(nouvelle) {
    if (!pret) {
      dire('#message', 'Lecture des colis en cours. Recommence dans un instant.', true);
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
      dire('#message', 'Enregistrement impossible (stockage plein ou bloqué). Libère de la place ou quitte la navigation privée.', true);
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
    alimentation: 'restaurant', animaux: 'pets', photo: 'photo_camera', arrivant: 'move_to_inbox', auto: 'directions_car',
    beaute: 'spa', bebe: 'stroller', bijoux: 'diamond', bricolage: 'handyman', cadeau: 'redeem',
    chaussures: 'footprint', coeur: 'favorite', electromenager: 'kitchen', menage: 'cleaning_services', epicerie: 'local_bar',
    favori: 'star', film: 'movie', fleurs: 'local_florist', bureau: 'attach_file', tech: 'devices',
    important: 'warning', jeux: 'sports_esports', jouets: 'toys', livres: 'menu_book', lumiere: 'lightbulb',
    maison: 'home', medicaments: 'pill', meubles: 'chair', mobile: 'mobile', musique: 'music_note',
    ordinateur: 'laptop_mac', partant: 'outbox', passetemps: 'casino', peche: 'phishing', peinture: 'palette',
    pro: 'work', retours: 'undo', sdb: 'bathtub', sport: 'sports_soccer', tv: 'tv',
    vetements: 'checkroom', autre: 'package_2' };

  // En bouton : un toucher change la catégorie, ou agrandit la photo s'il y en a une.
  function tuile(c, inerte) {
    var t = el(inerte ? 'span' : 'button', 'tuile');
    t.dataset.categorie = c.categorie;
    if (c.photo) {
      var img = el('img');
      img.src = c.photo;
      img.alt = '';
      t.append(img);
    } else t.append(icone(ICONE_CATEGORIE[c.categorie]));
    if (inerte) return t;
    t.type = 'button';
    t.setAttribute('aria-label', c.photo ? 'Agrandir la photo de ' + c.nom : 'Catégorie ' + Colis.CATEGORIES[c.categorie] + '. Changer');
    t.addEventListener('click', function () { if (c.photo) montrerGrandePhoto(c); else choisirCategorie(c); });
    return t;
  }

  function montrerGrandePhoto(c) {
    $('#photo-grande').src = c.photo;
    $('#photo-grande').alt = 'Photo de ' + c.nom;
    $('#photo').showModal();
  }

  function choisirCategorie(c) {
    $('#categories-titre').textContent = 'Catégorie de « ' + c.nom + ' »';
    $('#categories-choix').replaceChildren.apply($('#categories-choix'), Object.keys(Colis.CATEGORIES).map(function (cle) {
      var b = bouton(Colis.CATEGORIES[cle], ICONE_CATEGORIE[cle], '', function () {
        fermer('#categories');
        changer(c, { categorie: cle });
      });
      b.dataset.categorie = cle;
      b.setAttribute('aria-pressed', String(cle === c.categorie));
      return b;
    }));
    $('#categories').showModal();
  }

  // Décorative : le statut est écrit en toutes lettres à côté.
  function route(c) {
    var r = el('span', 'route');
    r.dataset.etape = Colis.etapes(c.statut);
    r.setAttribute('aria-hidden', 'true');
    var camion = el('span', 'camion');
    camion.append(icone('local_shipping'));
    r.append(el('span', 'piste'), el('span', 'fait'), camion);
    return r;
  }

  var COURT = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
  var JOUR = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
  var HEURE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function badgeRetrait(c) {
    return c.retrait && c.statut !== 'livre' ? el('span', 'retrait', 'À retirer avant le ' + COURT.format(Date.parse(c.retrait))) : null;
  }

  var EUROS = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  function euros(v) { return EUROS.format(Number(v)); }

  function badgeRetour(c) {
    if (c.rembourse) return el('span', 'retrait', 'Remboursé');
    if (c.statut !== 'livre' || !c.retour) return null;
    return el('span', 'retrait', 'Retour jusqu\'au ' + COURT.format(Date.parse(c.retour)));
  }

  // Glisser à gauche archive, à droite marque livré ; les mêmes actions restent dans le menu.
  function glissable(a, c) {
    var depart = null, ecart = 0, aGlisse = false, fond = null;
    // L'action du geste en cours, écrite derrière la carte avant qu'on lâche.
    function annoncer() {
      var gauche = ecart < 0;
      var possible = gauche || c.statut !== 'livre';
      var texte = gauche ? (c.archive ? 'Désarchiver' : 'Archiver') : possible ? 'Marquer livré' : 'Déjà livré';
      if (possible && Math.abs(ecart) >= 100) texte = 'Relâche : ' + texte.toLowerCase();
      fond.className = 'fond-glisse ' + (gauche ? 'gauche' : 'droite');
      var etiquette = el('span');
      etiquette.append(icone(gauche ? (c.archive ? 'unarchive' : 'archive') : 'check'), texte);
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
      if (ecart < 0) appliquer([c], function (x) { return Colis.archiver(x, !c.archive, Date.now()); }, c.archive ? 'désarchivé' : 'archivé');
      else if (c.statut !== 'livre') appliquer([c], livrer, 'marqué livré');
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
    catch (e) { dire('#message', 'Date d\'export non mémorisée : le stockage est bloqué.', true); }
    afficher();
  }

  function dessinerStats() {
    var r = Colis.statistiques(liste, Date.now());
    var chiffres = el('div', 'chiffres');
    [[String(r.colisAnnee), 'colis en ' + r.annee], [euros(r.depense), 'dépensés (hors remboursés)']].forEach(function (p) {
      var d = el('div');
      d.append(el('strong', '', p[0]), el('span', 'sous', p[1]));
      chiffres.append(d);
    });
    var MOIS = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'short' });
    var parMois = el('div', 'bloc');
    var colonnes = el('div', 'colonnes');
    var max = Math.max.apply(null, r.mois.map(function (m) { return m.n; }).concat(1));
    r.mois.forEach(function (m) {
      var col = el('div'), barre = el('i');
      barre.style.height = Math.round((m.n / max) * 120) + 'px';
      col.append(el('strong', '', String(m.n)), barre, el('span', '', MOIS.format(Date.parse(m.mois + '-01'))));
      colonnes.append(col);
    });
    parMois.append(el('strong', '', 'Colis par mois'), colonnes);
    var parTransporteur = el('div', 'bloc');
    parTransporteur.append(el('strong', '', 'Par transporteur'));
    r.transporteurs.forEach(function (t) {
      var ligne = el('div', 'ligne'), piste = el('span'), barre = el('i');
      ligne.dataset.t = t.cle;
      barre.style.width = Math.round((t.n / r.transporteurs[0].n) * 100) + '%';
      piste.append(barre);
      ligne.append(el('span', '', Colis.TRANSPORTEURS[t.cle].nom), piste, el('span', '', String(t.n)));
      parTransporteur.append(ligne);
    });
    $('#stats-contenu').replaceChildren(chiffres, parMois, parTransporteur);
  }

  function carte(c) {
    var a = el('article', 'carte');
    a.dataset.t = c.transporteur;
    var ouvrir = el('button', 'ouvrir');
    ouvrir.type = 'button';
    var dedans = el('div', 'dedans');
    dedans.id = 'carte-' + c.id;
    ouvrir.setAttribute('aria-label', 'Ouvrir ' + c.nom);
    ouvrir.setAttribute('aria-describedby', dedans.id);
    var haut = el('span', 'haut');
    var corps = el('span', 'corps');
    corps.append(el('span', 'titre', c.nom), el('span', 'etat', Colis.TRANSPORTEURS[c.transporteur].nom + ', ' + Colis.STATUTS[c.statut].toLowerCase()));
    if (selection) {
      var coche = el('span', 'coche' + (selection.has(c.id) ? ' oui' : ''));
      if (selection.has(c.id)) coche.append(icone('check'));
      haut.append(coche);
    }
    haut.append(tuile(c, !!selection), corps);
    dedans.append(haut, el('span', 'quand', c.statut === 'livre' ? Colis.libelleLivraison(c, Date.now()) : Colis.quand(c, Date.now())), route(c));
    if (c.prix) dedans.append(el('span', 'prix', euros(c.prix)));
    var b = badgeRetrait(c) || badgeRetour(c);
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
    var plus = el('button', 'plus');
    plus.type = 'button';
    plus.setAttribute('aria-label', 'Actions pour ' + c.nom);
    plus.append(icone('more_vert'));
    plus.addEventListener('click', function () { ouvrirMenu(c); });
    a.append(ouvrir, dedans, plus);
    return a;
  }

  var AUJ = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' });

  function afficher() {
    $('#aujourdhui').textContent = AUJ.format(Date.now());
    var zone = $('#liste');
    puces();
    var filtres = { vue: vue, recherche: $('#recherche').value, categorie: $('#filtre').value, tri: $('#tri').value, transporteur: transporteurFiltre };
    var visibles = Colis.choisir(liste, filtres);
    var grille = el('div', 'grille');
    grille.dataset.affichage = affichage;
    grille.dataset.vue = vue;
    visibles.forEach(function (c) { grille.append(carte(c)); });
    zone.replaceChildren(grille);
    var somme = Colis.total(visibles);
    $('#resume').textContent = visibles.length
      ? (vue === 'encours' ? 'En cours : ' : 'Livrés : ') + visibles.length + ' colis' + (somme ? ', ' + euros(somme) : '') : '';
    var jours = Colis.joursSansSauvegarde(liste, dernierExport(), Date.now());
    $('#sauvegarde').hidden = !jours;
    $('#sauvegarde-texte').textContent = 'Sauvegarde : ' + jours + ' jours';
    if (selection) $('#selection-texte').textContent = selection.size + ' sélectionné(s)';
    if (!visibles.length && !illisible) {
      zone.append(el('p', 'vide', filtres.recherche || filtres.categorie ? 'Aucun colis ne correspond.'
        : vue === 'livres' ? 'Aucun colis livré ou archivé.' : 'Aucun colis. Appuie sur « Ajouter ».'));
    }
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
        .catch(function () { dire('#message', 'Partage impossible. Autorise le presse-papiers pour ce site.', true); });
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

  function fermer(selecteur) { if ($(selecteur).open) $(selecteur).close(); }

  function ouvrirMenu(c) {
    $('#menu-titre').textContent = c.nom;
    $('#menu-actions').replaceChildren.apply($('#menu-actions'), actions(c));
    if (!$('#menu').open) $('#menu').showModal();
  }

  var idDetail = null;
  function ouvrirDetail(id) {
    idDetail = id;
    onglet = 'suivi';
    dessinerDetail();
    $('#detail').showModal();
  }

  function copiable(titre, valeur) {
    var d = el('div', 'copie');
    var t = el('div');
    t.append(el('p', 'sous', titre), el('strong', '', valeur));
    var b = bouton('', 'content_copy', 'rond', function () {
      navigator.clipboard.writeText(valeur).then(function () { b.setAttribute('aria-label', 'Copié'); })
        .catch(function () { dire('#message', 'Copie impossible. Autorise le presse-papiers pour ce site.', true); });
    });
    b.setAttribute('aria-label', 'Copier : ' + titre);
    d.append(t, b);
    return d;
  }

  var ONGLETS = { suivi: 'Suivi', infos: 'Infos', notes: 'Notes' };
  var ETAPES_NOMS = ['Commandé', 'Expédié', 'En livraison', 'Livré'];

  // Les quatre étapes, la plus avancée en haut ; la date est celle du dernier passage à ce niveau.
  function etapes(c) {
    var niveau = Colis.etapes(c.statut);
    var liste_ = el('ol', 'etapes bloc');
    for (var n = 4; n >= 1; n--) {
      var passage = c.historique.filter(function (e) { return Colis.etapes(e.statut) === n; }).pop();
      var li = el('li', n <= niveau ? 'fait' : '');
      var point = el('span', 'point');
      if (n <= niveau) point.append(icone('check'));
      var nom = n === 3 && c.statut === 'a_retirer' ? 'À retirer' : ETAPES_NOMS[n - 1];
      li.append(point, el('strong', '', nom), el('span', 'sous', passage && n <= niveau ? HEURE.format(passage.le) : ''));
      if (n === niveau) li.setAttribute('aria-current', 'step');
      liste_.append(li);
    }
    return liste_;
  }

  function panneauSuivi(c) {
    var p = [etapes(c)];
    var lab = el('label', '', 'Statut');
    var s = el('select');
    s.id = 'detail-statut';
    options(s, Colis.STATUTS, function (v) { return v; });
    s.value = c.statut;
    s.addEventListener('change', function () { changer(c, { statut: s.value }); });
    lab.append(s);
    p.push(lab);
    var barre = el('div', 'barre boutons');
    var suivi = Colis.lienSuivi(c);
    if (suivi) {
      var a = lien(c.transporteur === 'amazon' ? 'Mes commandes' : 'Suivre', 'open_in_new', suivi);
      a.classList.add('principal');
      barre.append(a);
    }
    if (c.statut !== 'livre') barre.append(bouton('Livré', 'check', '', function () { appliquer([c], livrer, 'marqué livré'); }));
    barre.append(bouton('Partager', 'share', '', function () { partager(c); }));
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
    ligne('Retrait avant le', jour(c.retrait));
    ligne('Prix', c.prix ? euros(c.prix) + (c.rembourse ? ', remboursé' : '') : '');
    ligne('Retour jusqu\'au', jour(c.retour));
    ligne('Garantie jusqu\'au', jour(c.garantie));
    p.push(bloc);
    return p;
  }

  function panneauNotes(c) {
    var p = [];
    if (c.note) p.push(el('p', 'bloc note', c.note));
    if (c.photo) {
      var img = el('img', 'grande-photo');
      img.src = c.photo;
      img.alt = 'Photo de ' + c.nom;
      p.push(img);
    }
    if (!p.length) p.push(el('p', 'vide', 'Aucune note ni photo. Ajoute-les avec Modifier.'));
    var barre = el('div', 'barre boutons');
    barre.append(bouton('Modifier', 'edit', '', function () { ouvrirFiche(c); }));
    p.push(barre);
    return p;
  }

  var PANNEAUX = { suivi: panneauSuivi, infos: panneauInfos, notes: panneauNotes };

  function dessinerDetail() {
    var zone = $('#detail');
    var c = liste.find(function (x) { return x.id === idDetail; });
    if (!c) return fermer('#detail');
    zone.dataset.t = c.transporteur;
    var tete = el('div', 'entete');
    var rangee = el('div', 'rangee');
    var retour = bouton('', 'arrow_back', 'rond', function () { fermer('#detail'); });
    retour.setAttribute('aria-label', 'Retour');
    var plus = bouton('', 'more_vert', 'rond', function () { ouvrirMenu(c); });
    plus.setAttribute('aria-label', 'Actions');
    rangee.append(retour, plus);
    var titre = el('h2', '', c.nom);
    titre.id = 'detail-titre';
    tete.append(rangee, tuile(c), titre, el('span', 'etat', Colis.TRANSPORTEURS[c.transporteur].nom + ', ' + Colis.STATUTS[c.statut].toLowerCase()),
      el('span', 'quand', c.statut === 'livre' ? Colis.libelleLivraison(c, Date.now()) : Colis.quand(c, Date.now())));
    var b = badgeRetrait(c) || badgeRetour(c);
    if (b) tete.append(b);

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
    zone.replaceChildren(tete, onglets, panneau);
  }

  var form = $('#formulaire');
  var CHAMPS = ['nom', 'numero', 'transporteur', 'prevue', 'statut', 'categorie', 'commande', 'retrait', 'note', 'photo', 'lien', 'prix', 'retour', 'garantie'];

  function montrerPhoto() {
    var p = form.elements.photo.value;
    $('#apercu').hidden = !p;
    if (p) $('#apercu').src = p; else $('#apercu').removeAttribute('src');
    $('#retirer-photo').hidden = !p;
  }

  function ouvrirFiche(c, propose) {
    enCours = c;
    form.reset();
    // reset() ne vide pas un champ caché.
    form.elements.photo.value = '';
    dire('#erreur-fiche', '');
    $('#fiche-titre').textContent = c ? 'Modifier le colis' : 'Ajouter un colis';
    var valeurs = c || propose || {};
    CHAMPS.forEach(function (k) { if (valeurs[k]) form.elements[k].value = k === 'prix' ? valeurs[k].replace('.', ',') : valeurs[k]; });
    form.elements.rembourse.checked = !!valeurs.rembourse;
    // La liste est alphabétique : sans ce choix, un nouveau colis partirait dans la première catégorie.
    form.elements.categorie.value = valeurs.categorie || 'autre';
    // Un transporteur déjà connu ne doit pas être remplacé par une supposition.
    transporteurChoisi = !!valeurs.transporteur && valeurs.transporteur !== 'autre';
    montrerPhoto();
    $('#fiche').showModal();
  }

  // Réduite sur le téléphone : le stockage du navigateur est petit.
  async function reduirePhoto(f) {
    var image = await createImageBitmap(f);
    var echelle = Math.min(1, 240 / Math.max(image.width, image.height));
    var toile = document.createElement('canvas');
    toile.width = Math.max(1, Math.round(image.width * echelle));
    toile.height = Math.max(1, Math.round(image.height * echelle));
    toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height);
    return toile.toDataURL('image/jpeg', 0.8);
  }
  $('#choisir-photo').addEventListener('click', function () { $('#fichier-photo').click(); });
  $('#retirer-photo').addEventListener('click', function () { form.elements.photo.value = ''; montrerPhoto(); });
  $('#fichier-photo').addEventListener('change', function () {
    var f = this.files[0];
    this.value = '';
    if (!f) return;
    reduirePhoto(f).then(function (p) { form.elements.photo.value = p; montrerPhoto(); })
      .catch(function () { dire('#erreur-fiche', 'Image illisible. Choisis une photo JPEG ou PNG.', true); });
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
    dire('#message', (ancien ? 'Mis à jour : ' : 'Ajouté : ') + c.nom + ', ' + Colis.STATUTS[c.statut].toLowerCase() + '.');
    ouvrirDetail(c.id);
  }

  $('#utiliser').addEventListener('click', function () {
    var t = $('#colle').value.trim();
    if (!t) return dire('#erreur-ajout', 'La zone est vide. Colle un numéro, un lien ou un texte.', true);
    depuisTexte(t);
  });
  $('#presse-papiers').addEventListener('click', function () {
    navigator.clipboard.readText().then(function (t) { $('#colle').value = t; dire('#erreur-ajout', t ? '' : 'Le presse-papiers est vide.', true); })
      .catch(function () { dire('#erreur-ajout', 'Lecture impossible. Autorise le presse-papiers, ou colle dans la zone avec un appui long.', true); });
  });
  $('#manuel').addEventListener('click', function () { fermer('#ajout'); ouvrirFiche(null); });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var saisie = Object.fromEntries(new FormData(form));
    var nouvelle;
    try {
      if (illisible) throw new Error('Données illisibles : importe d\'abord une sauvegarde dans Réglages.');
      nouvelle = enCours
        ? liste.map(function (x) { return x.id === enCours.id ? Colis.modifierColis(enCours, saisie, Date.now()) : x; })
        : liste.concat(Colis.creerColis(saisie, Date.now(), crypto.randomUUID()));
    } catch (e) {
      dire('#erreur-fiche', e.message, true);
      return;
    }
    var saisi = enregistrer(nouvelle);
    if (!pret) return dire('#erreur-fiche', 'Lecture des colis en cours. Recommence dans un instant.', true);
    $('#fiche').close();
    // En cas d'échec, la fiche se rouvre avec la saisie intacte.
    saisi.then(function (ok) {
      if (ok || $('#fiche').open) return;
      $('#fiche').showModal();
      dire('#erreur-fiche', 'Enregistrement impossible. Libère de la place ou quitte la navigation privée.', true);
    });
  });

  function appliquerTheme(t) {
    if (t === 'clair' || t === 'sombre') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
    $('#theme').value = document.documentElement.dataset.theme || '';
  }

  function proposerTransporteur() {
    if (!transporteurChoisi) form.elements.transporteur.value = Colis.devinerTransporteur(form.elements.numero.value) || 'autre';
  }
  form.elements.numero.addEventListener('input', proposerTransporteur);
  form.elements.transporteur.addEventListener('change', function () { transporteurChoisi = true; });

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
      dire('#erreur-fiche', 'Scan impossible. Autorise l\'appareil photo pour ce site, ou saisis le numéro.', true);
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
  document.querySelectorAll('[data-fermer]').forEach(function (b) {
    b.addEventListener('click', function () { b.closest('dialog').close(); });
  });
  $('#ajouter').addEventListener('click', function () { $('#colle').value = ''; dire('#erreur-ajout', ''); $('#ajout').showModal(); });
  $('#scanner-ajout').addEventListener('click', function () { fermer('#ajout'); ouvrirFiche(null); scanner(); });
  function montrerAffichage(a) {
    affichage = AFFICHAGES[a] ? a : 'grandes';
    var b = $('#affichage');
    b.replaceChildren(icone(AFFICHAGES[affichage][1]));
    b.setAttribute('aria-label', 'Affichage : ' + AFFICHAGES[affichage][0].toLowerCase() + '. Changer');
  }
  $('#affichage').addEventListener('click', function () {
    var cles = Object.keys(AFFICHAGES);
    montrerAffichage(cles[(cles.indexOf(affichage) + 1) % cles.length]);
    try { localStorage.setItem(CLE_AFFICHAGE, affichage); }
    catch (e) { dire('#message', 'Affichage non mémorisé : le stockage est bloqué.', true); }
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
      document.querySelectorAll('nav [data-vue]').forEach(function (x) { x.removeAttribute('aria-current'); });
      b.setAttribute('aria-current', 'page');
      afficher();
    });
  });
  $('#ouvrir-reglages').addEventListener('click', function () { dire('#message-reglages', ''); $('#reglages').showModal(); });
  $('#version').textContent = 'Version ' + window.VERSION.commit + ' · ' + window.VERSION.date + ' (heure de Paris)';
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
    catch (e) { dire('#message-reglages', 'Thème non mémorisé : le stockage est bloqué.', true); }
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
      if (!ok) return dire('#message-reglages', 'Suppression impossible : stockage bloqué.', true);
      avantAnnulation = [];
      $('#annulation').hidden = true;
      dire('#message-reglages', n + ' colis supprimés.');
    });
  });
  $('#exporter').addEventListener('click', exporter);
  $('#sauvegarder').addEventListener('click', exporter);
  $('#ouvrir-stats').addEventListener('click', function () { dessinerStats(); $('#stats').showModal(); });
  $('#sel-fin').addEventListener('click', function () { selectionner(null); });
  $('#sel-tout').addEventListener('click', function () {
    var f = { vue: vue, recherche: $('#recherche').value, categorie: $('#filtre').value, transporteur: transporteurFiltre };
    selectionner(new Set(Colis.choisir(liste, f).map(function (c) { return c.id; })));
  });
  [['#sel-livres', livrer, 'marqué livré'], ['#sel-archiver', function (c) { return Colis.archiver(c, true, Date.now()); }, 'archivé'], ['#sel-supprimer', null, 'supprimé']]
    .forEach(function (a) {
      $(a[0]).addEventListener('click', function () {
        var choisis = liste.filter(function (c) { return selection.has(c.id); });
        if (!choisis.length) return dire('#message', 'Aucun colis coché. Touche les cartes à traiter.', true);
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
        else dire('#message-reglages', 'Import non enregistré : stockage plein ou bloqué.', true);
      });
    }).catch(function (e) { dire('#message-reglages', e.message, true); });
  });

  try { appliquerTheme(localStorage.getItem(CLE_THEME)); } catch (e) { appliquerTheme(''); }
  // Un autre onglet a modifié la liste : on relit pour ne pas l'écraser.
  if (canal) canal.onmessage = function () { charger().then(afficher); };
  try { montrerAffichage(localStorage.getItem(CLE_AFFICHAGE)); } catch (e) { montrerAffichage(''); }
  charger().then(demarrer);

  function demarrer() {
    afficher();
    // « Partager vers AM31 » depuis une autre appli (manifeste share_target) : l'adresse est nettoyée ensuite.
    var partage = new URLSearchParams(location.search);
    var recu = [partage.get('texte'), partage.get('lien')].filter(Boolean).join(' ');
    if (partage.has('ajouter')) {
      history.replaceState(null, '', location.pathname);
      $('#ajout').showModal();
    } else if (recu || partage.get('titre')) {
      history.replaceState(null, '', location.pathname);
      depuisTexte(recu, partage.get('titre'));
    }
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {
      dire('#message-reglages', 'Mode hors ligne indisponible. Recharge la page avec du réseau.', true);
    });
  }
})();
