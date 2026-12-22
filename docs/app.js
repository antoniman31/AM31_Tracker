// Écran : tout texte saisi est posé par textContent, jamais par innerHTML.
(function () {
  'use strict';
  var CLE = 'am31.colis', CLE_THEME = 'am31.theme';
  var $ = function (s) { return document.querySelector(s); };
  var liste = [], enCours = null, illisible = false;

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
    a.append(el('div', 'titre', c.nom));
    var infos = [Colis.TRANSPORTEURS[c.transporteur].nom, c.numero].filter(Boolean).join(' · ');
    a.append(el('p', 'sous', infos));
    var prevue = Colis.libellePrevue(c.prevue, Date.now());
    if (prevue && c.statut !== 'livre') a.append(el('p', 'sous', 'Livraison prévue : ' + prevue));

    var lab = el('label', '', 'Statut');
    var s = el('select');
    s.setAttribute('aria-label', 'Statut de ' + c.nom);
    options(s, Colis.STATUTS, function (v) { return v; });
    s.value = c.statut;
    s.addEventListener('change', function () {
      if (!remplacer(Colis.modifierColis(c, Object.assign({}, c, { statut: s.value }), Date.now()))) s.value = c.statut;
    });
    lab.append(s);
    a.append(lab);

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
    a.append(barre);
    return a;
  }

  function afficher() {
    var zone = $('#liste');
    zone.replaceChildren();
    Colis.grouper(liste).forEach(function (g) {
      zone.append(el('h2', '', g.titre));
      g.colis.forEach(function (c) { zone.append(carte(c)); });
    });
    if (!liste.length && !illisible) zone.append(el('p', 'sous', 'Aucun colis. Appuie sur « Ajouter un colis ».'));
  }

  var form = $('#formulaire');
  function ouvrirFiche(c) {
    enCours = c;
    form.reset();
    dire('#erreur-fiche', '');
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

  options(form.elements.transporteur, Colis.TRANSPORTEURS, function (v) { return v.nom; });
  options(form.elements.statut, Colis.STATUTS, function (v) { return v; });
  document.querySelectorAll('[data-icone]').forEach(function (b) { b.prepend(icone(b.dataset.icone)); });
  document.querySelectorAll('[data-fermer]').forEach(function (b) {
    b.addEventListener('click', function () { b.closest('dialog').close(); });
  });
  $('#ajouter').addEventListener('click', function () { ouvrirFiche(null); });
  $('#ouvrir-reglages').addEventListener('click', function () { dire('#message-reglages', ''); $('#reglages').showModal(); });
  $('#version').textContent = 'Version ' + window.VERSION.commit + ' · ' + window.VERSION.date + ' (heure de Paris)';
  $('#logo').addEventListener('dblclick', function () { this.classList.toggle('bleu'); });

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
