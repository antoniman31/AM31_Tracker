// Écran : tout texte saisi est posé par textContent, jamais par innerHTML.
(function () {
  'use strict';
  var CLE = 'am31.colis', CLE_THEME = 'am31.theme';
  var $ = function (s) { return document.querySelector(s); };
  var liste = [], enCours = null, illisible = false, vue = 'encours';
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

  function charger() {
    try {
      liste = Colis.lire(localStorage.getItem(CLE));
      illisible = false;
    } catch (e) {
      illisible = true;
      dire('#message', 'Les colis enregistrés sont illisibles : rien ne sera écrasé. Importe une sauvegarde dans Réglages.', true);
    }
  }

  // Renvoie false si l'écriture échoue : l'appelant laisse alors le formulaire ouvert.
  function enregistrer(nouvelle) {
    try {
      localStorage.setItem(CLE, Colis.ecrire(nouvelle));
    } catch (e) {
      dire('#message', 'Enregistrement impossible (stockage plein ou bloqué). Libère de la place ou quitte la navigation privée.', true);
      return false;
    }
    liste = nouvelle;
    illisible = false;
    dire('#message', '');
    afficher();
    return true;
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

  var ICONE_CATEGORIE = { autre: 'package_2', tech: 'devices', jeux: 'sports_esports', maison: 'home', vetements: 'checkroom', livres: 'menu_book', cadeau: 'redeem' };

  function tuile(c) {
    var t = el('span', 'tuile');
    if (c.photo) {
      var img = el('img');
      img.src = c.photo;
      img.alt = '';
      t.append(img);
    } else t.append(icone(ICONE_CATEGORIE[c.categorie]));
    return t;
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
  var HEURE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function badgeRetrait(c) {
    return c.retrait && c.statut !== 'livre' ? el('span', 'retrait', 'À retirer avant le ' + COURT.format(Date.parse(c.retrait))) : null;
  }

  function carte(c, vedette) {
    var a = el('article', 'carte' + (vedette ? ' vedette' : ''));
    a.dataset.t = c.transporteur;
    var ouvrir = el('button', 'ouvrir');
    ouvrir.type = 'button';
    var haut = el('span', 'haut');
    var corps = el('span', 'corps');
    corps.append(el('span', 'titre', c.nom), el('span', 'etat', Colis.TRANSPORTEURS[c.transporteur].nom + ', ' + Colis.STATUTS[c.statut].toLowerCase()));
    haut.append(tuile(c), corps);
    ouvrir.append(haut, el('span', 'quand', Colis.quand(c, Date.now())), route(c));
    var b = badgeRetrait(c);
    if (b) ouvrir.append(b);
    ouvrir.addEventListener('click', function () { ouvrirDetail(c.id); });
    // Appui long au doigt, clic droit à la souris.
    a.addEventListener('contextmenu', function (ev) { ev.preventDefault(); ouvrirMenu(c); });
    var plus = el('button', 'plus');
    plus.type = 'button';
    plus.setAttribute('aria-label', 'Actions pour ' + c.nom);
    plus.append(icone('more_vert'));
    plus.addEventListener('click', function () { ouvrirMenu(c); });
    a.append(ouvrir, plus);
    return a;
  }

  var AUJ = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' });

  function afficher() {
    $('#aujourdhui').textContent = AUJ.format(Date.now());
    var zone = $('#liste');
    var filtres = { vue: vue, recherche: $('#recherche').value, categorie: $('#filtre').value, tri: $('#tri').value };
    var visibles = Colis.choisir(liste, filtres);
    var grille = el('div', 'grille');
    var enAvant = vue === 'encours' && filtres.tri === 'date' && !filtres.recherche && !filtres.categorie;
    visibles.forEach(function (c, i) { grille.append(carte(c, enAvant && i === 0)); });
    zone.replaceChildren(grille);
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

  var supprime = null;
  function supprimer(c) {
    if (!enregistrer(liste.filter(function (x) { return x.id !== c.id; }))) return;
    supprime = c;
    $('#annulation-texte').textContent = '« ' + c.nom + ' » supprimé.';
    $('#annulation').hidden = false;
  }
  $('#annuler').addEventListener('click', function () {
    if (supprime && enregistrer(liste.concat(supprime))) { supprime = null; $('#annulation').hidden = true; }
  });

  function actions(c) {
    var l = [bouton('Modifier', 'edit', '', function () { fermer('#menu'); ouvrirFiche(c); }),
      bouton(c.archive ? 'Désarchiver' : 'Archiver', c.archive ? 'unarchive' : 'archive', '', function () {
        fermer('#menu'); fermer('#detail');
        remplacer(Colis.archiver(c, !c.archive, Date.now()));
      })];
    if (c.prevue) l.push(bouton('Ajouter à l\'agenda', 'event', '', function () { fichier('colis.ics', 'text/calendar', Colis.agenda(c, Date.now())); }));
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
    var haut = el('div', 'haut');
    var corps = el('div', 'corps');
    var titre = el('h2', '', c.nom);
    titre.id = 'detail-titre';
    corps.append(titre, el('span', 'etat', Colis.TRANSPORTEURS[c.transporteur].nom + ', ' + Colis.CATEGORIES[c.categorie].toLowerCase()));
    haut.append(tuile(c), corps);
    tete.append(rangee, haut, el('span', 'quand', Colis.quand(c, Date.now())), route(c));
    var b = badgeRetrait(c);
    if (b) tete.append(b);

    var contenu = el('div', 'contenu');
    if (c.numero) contenu.append(copiable('N° de suivi', c.numero));
    if (c.commande) contenu.append(copiable('N° de commande', c.commande));
    if (c.note) contenu.append(el('p', '', c.note));
    var lab = el('label', '', 'Statut');
    var s = el('select');
    s.id = 'detail-statut';
    options(s, Colis.STATUTS, function (v) { return v; });
    s.value = c.statut;
    s.addEventListener('change', function () { if (!changer(c, { statut: s.value })) s.value = c.statut; });
    lab.append(s);
    contenu.append(lab, el('h3', '', 'Historique'));
    var h = el('ol', 'historique');
    c.historique.slice().reverse().forEach(function (e) {
      var li = el('li');
      li.append(el('strong', '', Colis.STATUTS[e.statut]), el('p', 'sous', HEURE.format(e.le)));
      h.append(li);
    });
    contenu.append(h);
    var suivi = Colis.lienSuivi(c);
    var barre = el('div', 'choix');
    if (suivi) barre.append(lien(c.transporteur === 'amazon' ? 'Voir mes commandes Amazon' : 'Suivre sur le site', 'open_in_new', suivi));
    barre.append.apply(barre, actions(c));
    contenu.append(barre);
    zone.replaceChildren(tete, contenu);
  }

  var form = $('#formulaire');
  var CHAMPS = ['nom', 'numero', 'transporteur', 'prevue', 'statut', 'categorie', 'commande', 'retrait', 'note', 'photo'];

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
    CHAMPS.forEach(function (k) { if (valeurs[k]) form.elements[k].value = valeurs[k]; });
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
    var ok = enregistrer(ancien ? liste.map(function (x) { return x.id === c.id ? c : x; }) : liste.concat(c));
    if (!ok) return;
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
    if (enregistrer(nouvelle)) $('#fiche').close();
    else dire('#erreur-fiche', 'Enregistrement impossible. Libère de la place ou quitte la navigation privée.', true);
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

  $('#exporter').addEventListener('click', function () {
    // Si le stockage est illisible, on exporte le texte brut pour pouvoir le réparer.
    fichier('am31-colis.json', 'application/json', illisible ? localStorage.getItem(CLE) : Colis.ecrire(liste));
  });
  $('#importer').addEventListener('click', function () { $('#fichier').click(); });
  $('#fichier').addEventListener('change', function () {
    var f = this.files[0];
    this.value = '';
    if (!f) return;
    f.text().then(function (t) {
      var fusion = Colis.fusionner(liste, t);
      if (illisible && !confirm('Les données actuelles sont illisibles et seront remplacées. Les as-tu exportées ?')) return;
      if (enregistrer(fusion)) dire('#message-reglages', 'Import terminé : ' + fusion.length + ' colis.');
      else dire('#message-reglages', 'Import non enregistré : stockage plein ou bloqué.', true);
    }).catch(function (e) { dire('#message-reglages', e.message, true); });
  });

  try { appliquerTheme(localStorage.getItem(CLE_THEME)); } catch (e) { appliquerTheme(''); }
  // Un autre onglet a modifié la liste : on relit pour ne pas l'écraser.
  window.addEventListener('storage', function () { charger(); afficher(); });
  charger();
  afficher();

  // « Partager vers AM31 » depuis une autre appli (manifeste share_target) : l'adresse est nettoyée ensuite.
  var partage = new URLSearchParams(location.search);
  var recu = [partage.get('texte'), partage.get('lien')].filter(Boolean).join(' ');
  if (recu || partage.get('titre')) {
    history.replaceState(null, '', location.pathname);
    depuisTexte(recu, partage.get('titre'));
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {
      dire('#message-reglages', 'Mode hors ligne indisponible. Recharge la page avec du réseau.', true);
    });
  }
})();
