// Écran : tout texte saisi est posé par textContent, jamais par innerHTML.
(function () {
  'use strict';
  var CLE = 'am31.colis', CLE_THEME = 'am31.theme';
  var $ = function (s) { return document.querySelector(s); };
  var liste = [], enCours = null, illisible = false, ouverts = new Set(), archiveOuverte = false;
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

  function bouton(texte, nomIcone, classe, action) {
    var b = el('button', 'bouton ' + (classe || ''));
    b.type = 'button';
    b.append(icone(nomIcone), texte);
    b.addEventListener('click', action);
    return b;
  }

  function options(select, table, lib) {
    Object.keys(table).forEach(function (k) { select.add(new Option(lib(table[k]), k)); });
  }

  function carte(c) {
    var a = el('article', 'carte');
    var tete = el('button', 'tete');
    tete.type = 'button';
    var r = Colis.compteARebours(c, Date.now());
    var cpt = el('span', 'compte' + (r.unite === 'j de retard' ? ' retard' : ''));
    cpt.append(el('strong', '', r.valeur), el('span', '', r.unite));
    var texte = el('span', 'corps');
    var transporteur = Colis.TRANSPORTEURS[c.transporteur].nom;
    texte.append(el('span', 'titre', c.nom), el('span', 'sous', transporteur + ', ' + Colis.STATUTS[c.statut].toLowerCase()));
    // Décorative : le statut est déjà écrit sous le nom.
    var barreEtapes = el('span', 'etapes');
    barreEtapes.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 4; i++) barreEtapes.append(el('span', i < Colis.etapes(c.statut) ? 'fait' : ''));
    texte.append(barreEtapes);
    tete.append(cpt, texte);

    var detail = el('div', 'detail');
    detail.id = 'd-' + c.id;
    detail.hidden = !ouverts.has(c.id);
    tete.setAttribute('aria-expanded', String(!detail.hidden));
    tete.setAttribute('aria-controls', detail.id);
    tete.addEventListener('click', function () {
      detail.hidden = !detail.hidden;
      tete.setAttribute('aria-expanded', String(!detail.hidden));
      if (detail.hidden) ouverts.delete(c.id); else ouverts.add(c.id);
    });
    a.append(tete, detail);
    if (c.numero) detail.append(el('p', 'sous', 'N° ' + c.numero));
    var prevue = Colis.libellePrevue(c.prevue, Date.now());
    if (prevue && c.statut !== 'livre') detail.append(el('p', 'sous', 'Livraison prévue : ' + prevue));

    var lab = el('label', '', 'Statut');
    var s = el('select');
    s.setAttribute('aria-label', 'Statut de ' + c.nom);
    options(s, Colis.STATUTS, function (v) { return v; });
    s.value = c.statut;
    s.addEventListener('change', function () {
      if (!remplacer(Colis.modifierColis(c, Object.assign({}, c, { statut: s.value }), Date.now()))) s.value = c.statut;
    });
    lab.append(s);
    detail.append(lab);

    var barre = el('div', 'barre');
    var lien = Colis.lienSuivi(c);
    if (lien) {
      var l = el('a', 'bouton');
      l.href = lien; l.target = '_blank'; l.rel = 'noopener noreferrer';
      l.append(icone('open_in_new'), 'Suivre');
      barre.append(l);
    }
    barre.append(
      bouton('Modifier', 'edit', '', function () { ouvrirFiche(c); }),
      bouton('Supprimer', 'delete', 'danger', function () {
        if (confirm('Supprimer « ' + c.nom + ' » ? Ce colis sera effacé de cet appareil.')) {
          enregistrer(liste.filter(function (x) { return x.id !== c.id; }));
        }
      }));
    detail.append(barre);
    return a;
  }

  function afficher() {
    var zone = $('#liste');
    zone.replaceChildren();
    Colis.grouper(liste).forEach(function (g) {
      var cible = zone;
      if (g.titre === 'Livrés') {
        cible = el('details');
        cible.open = archiveOuverte;
        cible.addEventListener('toggle', function () { archiveOuverte = this.open; });
        cible.append(el('summary', '', 'Archive des livrés (' + g.colis.length + ')'));
        zone.append(cible);
      } else {
        zone.append(el('h2', '', g.titre));
      }
      g.colis.forEach(function (c) { cible.append(carte(c)); });
    });
    if (!liste.length && !illisible) zone.append(el('p', 'sous', 'Aucun colis. Appuie sur « Ajouter un colis ».'));
  }

  var form = $('#formulaire');
  function ouvrirFiche(c) {
    enCours = c;
    form.reset();
    dire('#erreur-fiche', '');
    // En modification, le transporteur déjà enregistré ne doit pas être remplacé par une supposition.
    transporteurChoisi = !!c && c.transporteur !== 'autre';
    $('#fiche-titre').textContent = c ? 'Modifier le colis' : 'Ajouter un colis';
    $('#champ-statut').hidden = !c;
    if (c) ['nom', 'numero', 'transporteur', 'prevue', 'statut'].forEach(function (k) { form.elements[k].value = c[k]; });
    $('#fiche').showModal();
  }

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
  $('#scanner').hidden = !('BarcodeDetector' in window && navigator.mediaDevices);
  $('#scanner').addEventListener('click', scanner);
  $('#arreter-scan').addEventListener('click', arreterScan);
  $('#fiche').addEventListener('close', arreterScan);

  options(form.elements.transporteur, Colis.TRANSPORTEURS, function (v) { return v.nom; });
  options(form.elements.statut, Colis.STATUTS, function (v) { return v; });
  document.querySelectorAll('[data-icone]').forEach(function (b) { b.prepend(icone(b.dataset.icone)); });
  document.querySelectorAll('[data-fermer]').forEach(function (b) {
    b.addEventListener('click', function () { b.closest('dialog').close(); });
  });
  $('#ajouter').addEventListener('click', function () { ouvrirFiche(null); });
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
    var a = el('a');
    // Si le stockage est illisible, on exporte le texte brut pour pouvoir le réparer.
    var contenu = illisible ? localStorage.getItem(CLE) : Colis.ecrire(liste);
    a.href = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
    a.download = 'am31-colis.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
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

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {
      dire('#message-reglages', 'Mode hors ligne indisponible. Recharge la page avec du réseau.', true);
    });
  }
})();
