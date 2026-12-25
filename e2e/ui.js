// Contrôles dans un vrai navigateur (CI « lourde ») : contraste, zones tactiles, logo, hors ligne, zoom 200 %.
// Hors du dossier test/ pour que « node --test » reste sans dépendance. Lancement : node e2e/ui.js
'use strict';
const assert = require('node:assert');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');

const RACINE = path.join(__dirname, '..', 'docs');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

// Contenu remplacé à la volée, pour simuler une publication ; le cache HTTP de 10 minutes imite GitHub Pages.
const remplaces = {};
const servir = () => new Promise((ok) => {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    try {
      const d = remplaces[p] || fs.readFileSync(path.join(RACINE, path.normalize(p)));
      r.setHeader('cache-control', 'max-age=600');
      r.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
      r.end(d);
    } catch { r.statusCode = 404; r.end(); }
  }).listen(0, () => ok(s));
});

// Contraste de chaque texte visible avec le premier fond opaque derrière lui.
// Brun cuir et crème le jour ; kraft clair et papier kraft la nuit.
const CHOIX = { light: 'rgb(90, 58, 24)', dark: 'rgb(220, 180, 119)' }, PAPIER = { light: 'rgb(241, 223, 185)', dark: 'rgb(227, 201, 155)' };
const CARTON = { light: 'rgb(237, 186, 129)', dark: 'rgb(110, 76, 43)' }, LIVRE = { light: 'rgb(184, 182, 178)', dark: 'rgb(81, 76, 69)' };
const cartonDe = async (page) => CARTON[await page.evaluate(() => { const t = document.documentElement.dataset.theme; return t ? (t === 'sombre' ? 'dark' : 'light') : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); })];
const textesPeuLisibles = (page) => page.evaluate(() => {
  const rvb = (c) => c.match(/[\d.]+/g).map(Number);
  const lum = (c) => rvb(c).slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  const fond = (n) => {
    for (; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (rvb(c)[3] !== 0) return c;
    }
    return 'rgb(255,255,255)';
  };
  const racine = document.querySelector('dialog[open]') || document.body;
  return [...racine.querySelectorAll('*')]
    .filter((e) => e.getClientRects().length && e.tagName !== 'OPTION' && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
    .map((e) => {
      const [a, b] = [lum(getComputedStyle(e).color), lum(fond(e))];
      return [e.textContent.trim().slice(0, 30), Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100];
    })
    .filter(([, ratio]) => ratio < 4.5);
});

const ciblesTropPetites = (page) => page.evaluate(() => {
  const racine = document.querySelector('dialog[open]') || document.body;
  return [...racine.querySelectorAll('button, a[href], select, summary, input:not([type=file])')]
    .filter((e) => e.getClientRects().length)
    .map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.textContent.trim().slice(0, 20), r.width, r.height]; })
    .filter(([, l, h]) => l < 48 || h < 48);
});

// Toute fenêtre a sa croix en haut à droite, encore là après avoir tout fait défiler.
const croixAbsente = (page) => page.evaluate(() => [...document.querySelectorAll('dialog[open]:not(.plein)')].filter((d) => {
  d.getAnimations().forEach((a) => a.finish());
  const avant = d.scrollTop;
  d.scrollTop = d.scrollHeight;
  const x = d.querySelector('.croix');
  let ok = false;
  if (x) {
    const r = x.getBoundingClientRect(), f = d.getBoundingClientRect();
    const dessus = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    // Une fiche sous une autre (choix ouvert par-dessus) n'est vérifiée que pour sa position.
    const couverte = dessus && dessus.closest('dialog') && dessus.closest('dialog') !== d;
    ok = r.top - f.top < 40 && f.right - r.right < 40 && r.top >= f.top && (couverte || x.contains(dessus));
  }
  d.scrollTop = avant;
  return !ok;
}).map((d) => d.id));

// Aucun texte collé au bord d'un bouton qui a un fond ou un contour : au moins 6 px de chaque côté.
// .rebours est exclu : la pastille chevauche exprès le bas de l'icône, un autre contrôle vérifie qu'elle reste entière et ne couvre aucun texte.
// « Ajouter » change de forme au défilement et avec la largeur : on laisse deux images au navigateur pour poser l'état.
const textesColles = (page) => page.evaluate(async () => { await new Promise((fin) => requestAnimationFrame(() => requestAnimationFrame(fin))); await Promise.all(document.querySelector('#ajouter').getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))); return Array.from(document.querySelectorAll('button, a.bouton, summary, .retrait')).flatMap((b) => {
  const r = b.getBoundingClientRect(), s = getComputedStyle(b);
  if (!r.width || !b.checkVisibility() || (parseFloat(s.borderLeftWidth) === 0 && s.backgroundColor === 'rgba(0, 0, 0, 0)')) return [];
  const marche = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), trop = [];
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    // Un texte en visibility: hidden (le libellé replié d'« Ajouter ») n'est pas à l'écran : il ne peut pas coller à un bord.
    if (!n.textContent.trim() || n.parentElement.closest('.statut, .rebours, [hidden]') || getComputedStyle(n.parentElement).visibility === 'hidden') continue;
    const plage = document.createRange();
    plage.selectNodeContents(n);
    for (const t of plage.getClientRects()) if (t.left - r.left < 6 || r.right - t.right < 6) trop.push(n.textContent.trim().slice(0, 30));
  }
  return trop;
}); });

async function controler(page, ou) {
  // En-tête : l'étiquette « AM31_Tracker » sur les trois onglets, entière, nom sur une ligne, code-barres compris.
  const PAPIER_EN_TETE = await page.evaluate(() => (matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'clair') || document.documentElement.dataset.theme === 'sombre') ? PAPIER.dark : PAPIER.light;
  assert.deepStrictEqual(await page.evaluate(() => {
    const h = document.querySelector('#titre-page'), e = h.querySelector('.etiquette-titre'), n = h.querySelector('.nom'), c = h.querySelector('.barres');
    if (!e || !n || !c) return ['pas d\'étiquette'];
    const r = e.getBoundingClientRect();
    return [h.textContent.trim(), getComputedStyle(e).backgroundColor, r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1, n.getClientRects().length === 1, !!h.closest('header.reduit') || c.getBoundingClientRect().height > 3];
  }), ['AM31_Tracker', PAPIER_EN_TETE, true, true, true], `étiquette de l'en-tête (${ou})`);
  // Deux passes : telle quelle, puis sur un écran étroit avec le plus grand texte, là où les libellés débordent.
  const colles = await textesColles(page), taille = page.viewportSize();
  const avant = await page.evaluate(() => { const r = document.documentElement, t = r.dataset.taille || ''; r.dataset.taille = 'tresgrande'; return t; });
  await page.setViewportSize({ width: 360, height: taille.height });
  colles.push(...await textesColles(page));
  await page.setViewportSize(taille);
  await page.evaluate((t) => { const r = document.documentElement; if (t) r.dataset.taille = t; else delete r.dataset.taille; }, avant);
  if (colles.length) { console.log('collé', ou, JSON.stringify([...new Set(colles)])); process.exitCode = 1; }
  assert.strictEqual(await page.locator('select:visible').count(), 0, `liste déroulante visible (${ou})`);
  // Toutes les barres d'onglets : un intercalaire accroché en haut, à la couleur de la sélection, sans trait.
  assert.deepStrictEqual(await page.evaluate(() => [...document.querySelectorAll('nav [aria-current=page], .onglets [aria-selected=true]')]
    .filter((b) => b.checkVisibility()).flatMap((b) => {
      const s = getComputedStyle(b), barre = getComputedStyle(b.parentElement), accent = getComputedStyle(b).getPropertyValue('--accent').trim();
      const rvb = `rgb(${[1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16)).join(', ')})`;
      // Sur un écran large la barre principale est un rail : l'intercalaire se couche et part du bord gauche.
      const rail = b.parentElement.tagName === 'NAV' && innerWidth >= 600;
      const ok = s.backgroundColor === rvb && s.borderTopWidth === '0px' && s.borderBottomWidth === '0px' && s.borderTopLeftRadius === '0px' && (rail
        ? s.borderBottomLeftRadius === '0px' && parseFloat(s.borderTopRightRadius) > 0 && Math.abs(b.getBoundingClientRect().left) < 1
        : parseFloat(s.borderBottomLeftRadius) > 0 && barre.paddingTop === '0px' && Math.abs(b.getBoundingClientRect().top - b.parentElement.getBoundingClientRect().top) < 1);
      return ok ? [] : [b.textContent.trim()];
    })), [], `onglet sans intercalaire (${ou})`);
  // Les sept onglets des catégories se voient tous, quitte à passer sur deux rangées.
  assert.deepStrictEqual(await page.evaluate(() => [...document.querySelectorAll('#categories .onglets')].filter((o) => o.checkVisibility() && o.scrollWidth > o.clientWidth).map((o) => o.scrollWidth)), [], `onglets coupés (${ou})`);
  // L'icône d'un bouton se voit sur son fond (3:1) : le contraste des textes ne regarde pas les dessins.
  assert.deepStrictEqual(await page.evaluate(() => {
    const lum = (c) => c.match(/[\d.]+/g).slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
    return [...document.querySelectorAll('button svg, a.bouton svg')].filter((i) => i.checkVisibility()).flatMap((i) => {
      let n = i; // certaines icônes portent leur propre fond
      while (n && /^rgba\(.*, 0\)$/.test(getComputedStyle(n).backgroundColor)) n = n.parentElement; // « rgb(148, 89, 0) » n’est pas transparent
      if (!n) return [];
      const [x, y] = [lum(getComputedStyle(i).fill), lum(getComputedStyle(n).backgroundColor)];
      const r = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), b = i.closest('button, a');
      return r < 3 ? [`${b.getAttribute('aria-label') || b.textContent || b.id} ${r.toFixed(1)}`] : [];
    });
  }), [], `icône peu visible (${ou})`);
  // Fiche ouverte : le haut dit où on est, le nom n'est écrit qu'une fois, sur la carte.
  const hautFiche = await page.evaluate(() => document.querySelector('#detail[open] #detail-titre')?.textContent ?? null);
  if (hautFiche !== null) assert.strictEqual(hautFiche, 'Détail du colis', ou);
  // Les cartes n'ont que le ruban : pas de languette de scotch, elle touchait le nom (23/12/2026).
  assert.deepStrictEqual(await page.evaluate(() => [...document.querySelectorAll('#liste .carte, #detail[open] .carte')]
    .filter((c) => c.checkVisibility() && getComputedStyle(c, '::after').content !== 'none').map((c) => c.querySelector('.titre').textContent.slice(0, 20))), [], `languette de scotch (${ou})`);
  // Toutes les feuilles du bas : entièrement en carton, sans ruban, onglets en bas et aucun vide sous le contenu.
  const fautes = await page.evaluate((carton) => [...document.querySelectorAll('dialog.feuille[open]')].flatMap((d) => {
    d.getAnimations().forEach((a) => a.finish());
    const f = d.getBoundingClientRect(), c = d.querySelector('.caisse'), out = [];
    if (getComputedStyle(d).backgroundColor !== carton || !c || getComputedStyle(c, '::before').content !== 'none') out.push(`${d.id} : pas en carton`);
    if (c && f.bottom - c.getBoundingClientRect().bottom > 32 && d.scrollHeight <= d.clientHeight) out.push(`${d.id} : vide sous le contenu`);
    const o = [...d.querySelectorAll('.onglets')].find((x) => x.checkVisibility());
    if (o && f.bottom - o.getBoundingClientRect().bottom > 40) out.push(`${d.id} : onglets pas en bas`);
    return out;
  }), await cartonDe(page));
  assert.deepStrictEqual(fautes, [], ou);
  // Aucun bouton noir : tout bouton visible est clair, ou brun cuir quand il est choisi.
  assert.deepStrictEqual(await page.evaluate(() => [...document.querySelectorAll('button, a.bouton')].filter((b) => {
    const [r, g, bl, a = 1] = (getComputedStyle(b).backgroundColor.match(/[\d.]+/g) || []).map(Number);
    return b.checkVisibility() && a > 0 && r < 60 && g < 60 && bl < 60;
  }).map((b) => b.textContent || b.id)), [], `bouton noir (${ou})`);
  // Aucun libellé d'onglet coupé sur deux lignes.
  assert.deepStrictEqual(await page.evaluate(() => [...document.querySelectorAll('dialog[open] .onglets button')].filter((b) => {
    const r = document.createRange(); r.selectNodeContents(b);
    return b.checkVisibility() && new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size > 1;
  }).map((b) => b.textContent)), [], `onglet coupé (${ou})`);
  assert.deepStrictEqual(await croixAbsente(page), [], `croix de fermeture absente ou partie avec le défilement (${ou})`);
  assert.deepStrictEqual(await textesPeuLisibles(page), [], `contraste insuffisant (${ou})`);
  assert.deepStrictEqual(await ciblesTropPetites(page), [], `cible sous 48 px (${ou})`);
}

// Réglages en accordéon : on ouvre le groupe qui contient l'élément visé.
async function fermerRubrique(page) {
  if (await page.locator('dialog.rubrique[open]').count()) await page.click('dialog.rubrique[open] > .tete .croix');
}
// Ouvre la fiche de la rubrique qui contient la cible.
async function groupe(page, cible) {
  const d = page.locator('dialog.rubrique', { has: page.locator(cible) });
  if (await d.evaluate((e) => e.open)) return;
  await fermerRubrique(page);
  await page.click(`[data-ouvre="${await d.getAttribute('id')}"]`);
}
const groupesOuverts = (page) => page.locator('dialog.rubrique[open] h2').allTextContents();
async function aller(page, vue) {
  await fermerRubrique(page);
  await page.click(`nav [data-vue=${vue}]`);
}

// Plus de liste déroulante : le choix se fait dans une fiche qui monte du bas.
async function choisir(page, liste, valeur) {
  await page.click(`${liste} ~ .liste-choix`);
  if (await page.locator('#categories[open]').count()) await categorie(page, valeur);
  else {
    await page.waitForFunction(() => Math.abs(document.querySelector('#choix').getBoundingClientRect().bottom - innerHeight) < 1);
    await controler(page, `fiche de choix ${liste}`);
    await page.click(`#choix [data-valeur="${valeur}"]`);
  }
  // La liste du détail est redessinée après le choix.
  assert.strictEqual(await page.inputValue(liste), String(valeur));
}

async function categorie(page, cle) {
  for (const nom of ['Mode', 'Maison', 'Tech', 'Loisirs', 'Boutiques', 'Divers']) {
    await page.click(`#categories-onglets >> text=${nom}`);
    if (await page.locator(`#categories [data-categorie=${cle}]`).count()) break;
  }
  await page.click(`#categories [data-categorie=${cle}]`);
}

async function onglet(page, nom) {
  const volet = await page.locator(`#formulaire [name=${nom}]`).evaluate((e) => e.closest('[data-volet]').dataset.volet);
  await page.click(`#fiche [data-onglet=${volet}]`);
}

async function ajouter(page, champs) {
  await page.click('#ajouter');
  // Panneau du bas : collé au bord inférieur, comme la modification.
  await page.waitForFunction(() => Math.abs(document.querySelector('#ajout').getBoundingClientRect().bottom - innerHeight) < 1);
  await page.click('#manuel');
  assert.strictEqual(await page.inputValue('#formulaire [name=categorie]'), 'autre', 'catégorie par défaut');
  for (const [nom, valeur] of Object.entries(champs)) {
    await onglet(page, nom);
    const champ = page.locator(`#formulaire [name=${nom}]`);
    if (await champ.evaluate((x) => x.tagName === 'SELECT')) await choisir(page, `#formulaire [name=${nom}]`, valeur); else await champ.fill(valeur);
  }
  await page.click('#formulaire [type=submit]');
}

// Le cadre de suivi est la seule requête permise hors du site (dérogation du 24/12/2026) ; les contrôles
// le remplacent par une page vide pour ne rien envoyer à 17TRACK.
const SUIVI = 'https://extcall.17track.net/';
const fauxSuivi = (contexte) => contexte.route(SUIVI + '**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>suivi factice</p>' }));

async function suiviDansLaFiche(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  await fauxSuivi(contexte);
  const page = await contexte.newPage();
  const dehors = [];
  page.on('request', (r) => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) dehors.push(r.url()); });
  await page.goto(url);
  await ajouter(page, { nom: 'Piece', transporteur: 'colissimo', numero: '6A123&x=1' });
  await ajouter(page, { nom: 'Jeu', transporteur: 'amazon', numero: 'FR999' });
  await ajouter(page, { nom: 'Sans', transporteur: 'colissimo' });
  assert.deepStrictEqual(dehors, [], 'rien n’est envoyé tant que la fiche est fermée');
  for (const [nom, attendu] of [['Piece', 1], ['Jeu', 0], ['Sans', 0]]) {
    await page.click(`[aria-label="Ouvrir ${nom}"]`);
    assert.strictEqual(await page.locator('#detail iframe').count(), attendu, `cadre de suivi : ${nom}`);
    if (attendu) {
      await page.frameLocator('#detail iframe').getByText('suivi factice').waitFor();
      const src = new URL(await page.getAttribute('#detail iframe', 'src'));
      assert.strictEqual(src.origin + '/', SUIVI);
      assert.strictEqual(src.searchParams.get('nums'), '6A123&x=1', 'numéro encodé');
      assert.ok(await page.getAttribute('#detail iframe', 'title'), 'cadre nommé pour les lecteurs d’écran');
    }
    await page.click('#detail [aria-label="Retour"]');
  }
  assert.strictEqual(dehors.length, 1, 'une seule requête dehors : ' + dehors.join(' '));
  await contexte.close();
}

async function plusieursColis(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();
  await page.goto(url);
  await ajouter(page, { nom: 'Jeu', transporteur: 'amazon', commande: '123-1234567-1234567' });
  const bouton = page.locator('#detail .actions a.principal'), etat = page.locator('#detail .carte .etat');
  const modifier = async (coche) => {
    await page.click('#detail [aria-label="Actions"]');
    await page.click('#menu >> text=Modifier');
    await page.getByLabel('Commande en plusieurs colis').setChecked(coche);
    await page.click('#formulaire [type=submit]');
  };
  await page.click('[aria-label="Ouvrir Jeu"]');
  assert.strictEqual(await bouton.textContent().then((t) => t.includes('Suivre le colis')), true);
  await modifier(true);
  assert.strictEqual((await bouton.textContent()).includes('Détails'), true, 'bouton vers la commande');
  assert.ok((await bouton.getAttribute('href')).includes('order-details'));
  assert.strictEqual(await etat.textContent(), 'Amazon · Plusieurs colis');
  await page.click('#detail [aria-label="Retour"]');
  // Sur les cartes : en toutes lettres en grandes, en pastille ailleurs (le texte reste lu).
  for (const vue of ['grandes', 'petites', 'liste', 'grille']) {
    await page.evaluate((v) => { document.querySelector('[data-affichage]').dataset.affichage = v; }, vue);
    const carte = page.locator('#liste .carte');
    const large = (await carte.locator('.multi').boundingBox()).width > 2;
    assert.strictEqual(large, vue === 'grandes', `texte visible : ${vue}`);
    assert.strictEqual(await carte.locator('.badge-multi').isVisible(), vue !== 'grandes', `pastille : ${vue}`);
    assert.ok((await carte.locator('.etat').textContent()).includes('Plusieurs colis'), `lu : ${vue}`);
  }
  assert.ok(await page.evaluate(() => !!window.ICONES.stacks && document.querySelector('#liste .badge-multi path').getAttribute('d') === window.ICONES.stacks), 'icône « pile » sur la pastille');
  await page.click('[aria-label="Ouvrir Jeu"]');
  assert.strictEqual(await page.locator('#detail .badge-multi').isVisible(), false, 'pas de pastille sur la fiche');
  await modifier(false);
  assert.strictEqual(await etat.textContent(), 'Amazon');
  await page.click('#detail [aria-label="Retour"]');
  assert.strictEqual(await page.locator('#liste .badge-multi').count(), 0);
  // La case n'a de sens que pour Amazon.
  await page.click('#ajouter');
  await page.click('#manuel');
  await choisir(page, '#formulaire [name=transporteur]', 'colissimo');
  assert.strictEqual(await page.getByLabel('Commande en plusieurs colis').isVisible(), false);
  await choisir(page, '#formulaire [name=transporteur]', 'amazon');
  assert.ok(await page.getByLabel('Commande en plusieurs colis').isVisible());
  assert.ok((await page.locator('#formulaire .case').boundingBox()).height >= 48, 'zone tactile');
  await contexte.close();
}

// Cocher une étape de la fiche : on la touche, puis « Aujourd’hui » dans la feuille qui sort.
async function cocherEtape(page, niveau) {
  await page.click(`#detail .etape[data-niveau="${niveau}"]`);
  await page.click('#etape >> text=Aujourd’hui');
}

async function etapesCochables(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();
  await page.goto(url);
  await ajouter(page, { nom: 'Jeu', transporteur: 'amazon' });
  // Sans les pointillés, la première carte suit l'en-tête de près (40 px mesurés, le nombre de colis compris).
  const ecart = await page.evaluate(() => Math.round(document.querySelector('.carte').getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().bottom));
  assert.ok(ecart <= 42, `espace sous l'en-tête : ${ecart} px`);
  await page.click('[aria-label="Ouvrir Jeu"]');
  assert.strictEqual(await page.locator('#detail-statut').count(), 0, 'plus de bouton Statut');
  assert.strictEqual(await page.locator('#detail .actions >> text=Marquer livré').count(), 0, 'plus de Marquer livré');
  assert.ok((await page.locator('#detail .etape').first().boundingBox()).height >= 48, 'étape : zone tactile');
  await page.click('#detail .etape[data-niveau="3"]');
  await page.click('#etape >> text=Point relais');
  await controler(page, 'feuille d\'étape');
  await page.click('#etape >> text=Hier');
  await page.locator('#etape').waitFor({ state: 'hidden' });
  assert.deepStrictEqual(await page.locator('#detail .etape strong').allTextContents(), ['Retiré', 'À retirer', 'Expédié', 'Commandé']);
  await cocherEtape(page, 4);
  assert.strictEqual(await page.locator('#detail .etapes li.fait').count(), 4);
  assert.match(await page.locator('#detail .quand').textContent(), /^Retiré le /);
  // En point relais, la modification et le geste disent aussi « retirer ».
  await page.click('#detail [aria-label=Actions]');
  await page.click('#menu-actions >> text=Modifier');
  assert.deepStrictEqual(await page.locator('#fiche [data-volet=dates] label').allTextContents(), ['Date d\'ajout', 'Commandé le', 'Expédié le', 'À retirer le', 'Retiré le']);
  assert.strictEqual(await page.locator('#formulaire [name=statut] option[value=livre]').textContent(), 'Retiré');
  await page.click('#fiche [data-fermer] >> nth=0');
  // Revenir en arrière depuis une étape déjà cochée.
  await page.click('#detail .etape[data-niveau="2"]');
  await page.click('#etape >> text=Revenir à cette étape');
  assert.strictEqual(await page.locator('#detail .etapes li.fait').count(), 2);
  // Une date choisie au calendrier ; une date à venir est refusée à l'écran.
  await page.click('#detail .etape[data-niveau="4"]');
  await page.click('#etape >> text=Choisir une date');
  await page.fill('#etape input[type=date]', '2099-01-01');
  await page.click('#etape >> text=Valider');
  assert.match(await page.textContent('#etape [role=alert]'), /futur/);
  await page.fill('#etape input[type=date]', '2025-03-06');
  await page.click('#etape >> text=Valider');
  assert.match(await page.textContent('#detail .etapes'), /06 Mars/);
  // Mondial Relay : « Point relais » est précoché, et reste modifiable. Les autres partent de « À domicile ».
  await page.click('#detail [aria-label=Retour]');
  await ajouter(page, { nom: 'Robe', transporteur: 'mondialrelay' });
  await page.click('[aria-label="Ouvrir Robe"]');
  const noms = () => page.locator('#detail .etape strong').allTextContents();
  assert.deepStrictEqual(await noms(), ['Retiré', 'À retirer', 'Expédié', 'Commandé'], 'relais dès le départ');
  await page.click('#detail .etape[data-niveau="3"]');
  assert.strictEqual(await page.locator('#etape .lieux [aria-pressed=true]').textContent(), 'Point relais');
  // Toucher un lieu change les noms tout de suite, sans date.
  await page.click('#etape >> text=À domicile');
  assert.deepStrictEqual(await noms(), ['Livré', 'En livraison', 'Expédié', 'Commandé'], 'lieu appliqué sans date');
  assert.strictEqual(await page.locator('#detail .etapes li.fait').count(), 1);
  await page.click('#etape >> text=Aujourd’hui');
  await page.click('#detail .etape[data-niveau="4"]');
  assert.strictEqual(await page.locator('#etape .lieux').count(), 0, 'lieu déjà choisi : pas redemandé');
  await page.locator('#etape [data-fermer]').click();
  // En sautant « En livraison » sans lieu choisi, la question reste.
  await page.click('#detail [aria-label=Retour]');
  await ajouter(page, { nom: 'Sac', transporteur: 'colissimo' });
  await page.click('[aria-label="Ouvrir Sac"]');
  await page.click('#detail .etape[data-niveau="4"]');
  assert.strictEqual(await page.locator('#etape .lieux').count(), 1, 'lieu jamais choisi : demandé');
  await page.click('#etape >> text=Aujourd’hui');
  // Ancien colis déjà livré : passer « En livraison » en point relais met tout le reste à jour.
  await page.click('#detail .etape[data-niveau="3"]');
  await page.click('#etape >> text=Point relais');
  await page.locator('#etape [data-fermer]').click();
  assert.deepStrictEqual(await noms(), ['Retiré', 'À retirer', 'Expédié', 'Commandé']);
  assert.match(await page.locator('#detail .quand').textContent(), /^Retiré le /);
  await page.click('#detail [aria-label=Retour]');
  await page.click('nav [data-vue=livres]');
  assert.match(await page.textContent('#liste'), /Retiré le /, 'la carte suit');
  await contexte.close();
}

// La barre de défilement d'Android traversait les boutons : elle est masquée, un chevron au bord dit de quel côté il en reste.
async function fleches(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
  const page = await contexte.newPage();
  await page.goto(url);
  await ajouter(page, { nom: 'A', transporteur: 'amazon' });
  await ajouter(page, { nom: 'B', transporteur: 'fedex' });
  const rang = page.locator('header .puces'), gauche = page.locator('header .fleche.gauche'), droite = page.locator('header .fleche.droite');
  assert.strictEqual(await page.locator('header .fleche:visible').count(), 0, 'rangée entière à l\'écran : pas de chevron');
  for (const t of ['chronopost', 'mondialrelay', 'colissimo']) await ajouter(page, { nom: t, transporteur: t });
  assert.strictEqual(await rang.evaluate((e) => getComputedStyle(e).scrollbarWidth), 'none', 'barre de défilement masquée');
  const aller = (part) => rang.evaluate((e, k) => { e.scrollLeft = (e.scrollWidth - e.clientWidth) * k; }, part);
  const voir = async (g, d, ou) => {
    await gauche.waitFor({ state: g ? 'visible' : 'hidden' });
    await droite.waitFor({ state: d ? 'visible' : 'hidden' });
  };
  await voir(false, true, 'au début');
  await aller(0.5); await voir(true, true, 'au milieu');
  await aller(1); await voir(true, false, 'au bout');
  await aller(0); await voir(false, true, 'revenu au début');
  // Le chevron ne recouvre aucun bouton.
  const [c, r] = [await droite.boundingBox(), await rang.boundingBox()];
  assert.ok(c.x >= r.x + r.width - 1, `chevron sur la rangée : ${c.x} < ${r.x + r.width}`);
  // En-tête qui rétrécit : le chevron s'estompe avec les boutons, et au retour rien ne saute de côté.
  const anim = await page.evaluate(async () => {
    const image = () => new Promise(requestAnimationFrame), x = () => Math.round(document.querySelector('header .puces button').getBoundingClientRect().left);
    document.body.style.minHeight = '3000px';
    const depart = x();
    scrollTo(0, 400); for (let i = 0; i < 5; i++) await image();
    scrollTo(0, 20); await image();
    const places = [];
    for (let i = 0; i < 5; i++) { places.push(x()); await image(); }
    const etat = { partiel: document.querySelector('header').classList.contains('partiel'), chevron: document.querySelector('header .fleche.droite').checkVisibility() };
    scrollTo(0, 0); await image(); document.body.style.minHeight = '';
    return { depart, places, etat };
  });
  assert.deepStrictEqual(anim.places, Array(5).fill(anim.depart), 'les filtres sautent de côté');
  assert.deepStrictEqual(anim.etat, { partiel: true, chevron: true }, 'chevron disparu pendant l\'animation');
  // Page rechargée avec des colis déjà là : les filtres se replient peu à peu, ils ne disparaissent pas d'un coup.
  await page.reload();
  await page.locator('header .puces button').first().waitFor();
  await page.waitForTimeout(300);
  const replie = await page.evaluate(async () => {
    const image = () => new Promise(requestAnimationFrame), puces = document.querySelector('header .puces'), plein = puces.getBoundingClientRect().height;
    document.body.style.minHeight = '3000px';
    scrollTo(0, 16); await image(); await image();
    const reste = puces.getBoundingClientRect().height;
    scrollTo(0, 0); await image(); document.body.style.minHeight = '';
    return { plein, reste };
  });
  assert.ok(replie.reste > replie.plein / 2 && replie.reste < replie.plein, `filtres après 16 px de défilement : ${replie.reste} sur ${replie.plein}`);
  await contexte.close();
}

// Une jaquette en hauteur débordait de sa case et cachait la date ; on choisit maintenant la partie visible.
// « Ajouter » se replie en « + » rond au même rythme que l'en-tête, et reprend son texte avec lui. Le rail du grand écran ne change pas.
async function repli(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 360, height: 600 }, serviceWorkers: 'block' });
  const page = await contexte.newPage();
  await page.goto(url);
  await page.click('#ajouter'); await page.click('#manuel'); await page.fill('#formulaire [name=nom]', 'Colis'); await page.click('#formulaire [type=submit]');
  await page.waitForFunction(async () => (await Stockage.lire() || '').includes('Colis'));
  await page.evaluate(async () => { const t = JSON.parse(await Stockage.lire()), l = Array.isArray(t) ? t : t.colis; for (let i = 0; i < 12; i++) l.push({ ...l[0], id: 'copie' + i, nom: 'Colis ' + i }); await Stockage.ecrire(JSON.stringify(t)); });
  await page.reload();
  await page.locator('.carte').nth(12).waitFor();
  const bouton = page.locator('#ajouter');
  const entier = (await bouton.boundingBox()).width;
  const attendre = async (replie, quand) => {
    await page.waitForFunction(([replie, entier]) => { const r = document.querySelector('#ajouter').getBoundingClientRect(); return replie ? Math.abs(r.width - r.height) < 1 && r.height >= 48 : Math.abs(r.width - entier) < 1; }, [replie, entier], { timeout: 3000 })
      .catch(async () => assert.fail(`${quand} : ${JSON.stringify(await bouton.boundingBox())}`));
  };
  await page.mouse.move(180, 300);
  await page.mouse.wheel(0, 500);
  await attendre(true, 'en descendant');
  assert.strictEqual(await page.getByRole('button', { name: 'Ajouter', exact: true }).count(), 1, 'le « + » seul a perdu son nom');
  // Comme l'en-tête : remonter un peu ne suffit pas, et à mi-course les deux en sont au même point.
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(300);
  await attendre(true, 'remonté sans atteindre le haut');
  const texte = await page.locator('#ajouter .texte').evaluate((t) => t.scrollWidth);
  // Sans filtres, l'en-tête ne perd que quelques pixels : la course est quand même d'au moins 64 px.
  for (const y of [16, 32, 48]) {
    await page.evaluate((y) => scrollTo(0, y), y);
    await page.waitForFunction((y) => scrollY === y, y);
    await page.waitForTimeout(100);
    const v = await page.evaluate(() => ({ k: Number(document.querySelector('header').style.getPropertyValue('--k')), l: document.querySelector('#ajouter .texte').getBoundingClientRect().width }));
    assert.ok(v.k > 0 && v.k < 1, `à ${y} px l'en-tête n'est pas à mi-course : ${v.k}`);
    assert.ok(Math.abs(v.l - texte * (1 - v.k)) < 1.5, `à ${y} px le bouton ne suit pas l'en-tête : ${JSON.stringify(v)}, texte ${texte}`);
  }
  await page.mouse.wheel(0, -5000);
  await attendre(false, 'en haut');
  await page.setViewportSize({ width: 900, height: 500 });
  const rail = await bouton.boundingBox();
  await page.mouse.wheel(0, 500);
  await page.waitForFunction(() => scrollY > 100);
  await page.waitForTimeout(300);
  assert.deepStrictEqual(await bouton.boundingBox(), rail, 'le bouton du rail a changé');
  assert.strictEqual(await page.locator('#ajouter .texte').isVisible(), true);
  await contexte.close();
}

// « En cours » trié par date : un intertitre par groupe d'arrivée, sur toute la largeur, dans les quatre affichages.
async function intertitres(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' });
  const page = await contexte.newPage();
  await page.goto(url);
  await page.click('#ajouter'); await page.click('#manuel'); await page.fill('#formulaire [name=nom]', 'Seul'); await page.click('#formulaire [type=submit]');
  await page.waitForFunction(async () => (await Stockage.lire() || '').includes('Seul'));
  assert.strictEqual(await page.locator('.intertitre').count(), 0, 'un seul groupe « Sans date » n\'apprend rien');
  await page.evaluate(async () => { const t = JSON.parse(await Stockage.lire()), l = Array.isArray(t) ? t : t.colis, m = l[0], jour = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); for (const [i, n] of [[1, 0], [2, 3], [3, 40]]) l.push({ ...m, id: 'd' + i, nom: 'Colis ' + i, prevue: jour(n) }); await Stockage.ecrire(JSON.stringify(t)); });
  await page.reload();
  await page.locator('.carte').nth(3).waitFor();
  for (let i = 0; i < 4; i++) {
    assert.deepStrictEqual(await page.locator('#liste .intertitre').allTextContents(), ['Aujourd’hui', 'Cette semaine', 'Plus tard', 'Sans date']);
    const [titre, grille] = [await page.locator('.intertitre').first().boundingBox(), await page.locator('#liste .grille').boundingBox()];
    assert.ok(titre.width > grille.width - 12, `intertitre pas sur toute la largeur : ${titre.width} / ${grille.width}`);
    await page.click('#affichage');
  }
  await contexte.close();
}

// « En cours » vide : un dessin, deux mots et « Ajouter » au milieu ; le bouton reprend sa place dès qu'un colis existe.
async function listeVide(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 360, height: 740 }, serviceWorkers: 'block' });
  const page = await contexte.newPage();
  await page.goto(url);
  const centre = async () => { const r = await page.locator('#ajouter').boundingBox(); return Math.abs(r.x + r.width / 2 - 180) < 4 && r.y < 500; };
  assert.strictEqual(await page.locator('#liste .vide-accueil svg').count() > 0, true, 'pas de dessin');
  assert.strictEqual(await page.locator('#liste .vide-accueil .vide').textContent(), 'Aucun colis');
  assert.ok(await centre(), `bouton pas au milieu : ${JSON.stringify(await page.locator('#ajouter').boundingBox())}`);
  await page.click('nav >> text=Réglages');
  assert.strictEqual(await page.locator('#ajouter').isVisible(), false);
  await page.click('nav >> text=Livrés');
  assert.strictEqual(await page.locator('.vide-accueil').count(), 0, '« Livrés » vide garde sa phrase');
  assert.strictEqual(await centre(), false);
  await page.click('nav >> text=En cours');
  await page.click('#ajouter'); await page.click('#manuel'); await page.fill('#formulaire [name=nom]', 'Seul'); await page.click('#formulaire [type=submit]');
  await page.locator('.carte').waitFor();
  assert.strictEqual(await page.locator('.vide-accueil').count(), 0);
  assert.strictEqual(await centre(), false, 'le bouton n\'est pas revenu en bas à droite');
  await contexte.close();
}

// Grand écran : la fiche s'ouvre à droite et la liste reste utilisable ; sur téléphone elle couvre tout, comme avant.
async function panneau(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  const page = await contexte.newPage();
  await page.goto(url);
  for (const nom of ['Premier', 'Second']) { await page.click('#ajouter'); await page.click('#manuel'); await page.fill('#formulaire [name=nom]', nom); await page.click('#formulaire [type=submit]'); await page.locator('.carte', { hasText: nom }).waitFor(); }
  const etat = () => page.evaluate(() => { const d = document.querySelector('#detail'); return { ouverte: d.open, modale: d.matches(':modal'), nom: d.open ? d.querySelector('.titre').textContent : '' }; });
  await page.locator('.carte', { hasText: 'Premier' }).locator('.ouvrir').click({ timeout: 3000 });
  assert.deepStrictEqual(await etat(), { ouverte: true, modale: false, nom: 'Premier' });
  const bord = (await page.locator('#detail').boundingBox()).x;
  for (const r of await page.locator('#liste .carte').evaluateAll((l) => l.map((c) => c.getBoundingClientRect().right))) assert.ok(r <= bord, `carte sous la fiche : ${r} > ${bord}`);
  await page.locator('#liste .carte', { hasText: 'Second' }).locator('.ouvrir').click({ timeout: 3000 });
  assert.strictEqual((await etat()).nom, 'Second');
  await page.locator('#detail .contenu').click({ position: { x: 5, y: 5 } });
  assert.strictEqual((await etat()).ouverte, true, 'cliquer dans la fiche la ferme');
  await page.keyboard.press('Escape');
  assert.strictEqual((await etat()).ouverte, false, 'Échap ne ferme pas la fiche');
  await page.locator('#liste .carte', { hasText: 'Second' }).locator('.ouvrir').click();
  await page.mouse.click(600, 650);
  assert.strictEqual((await etat()).ouverte, false, 'cliquer à côté ne ferme pas la fiche');
  await page.locator('#liste .carte', { hasText: 'Second' }).locator('.ouvrir').click();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.waitForFunction(() => !document.querySelector('#detail').open, null, { timeout: 2000 });
  await page.locator('#liste .carte', { hasText: 'Second' }).locator('.ouvrir').click();
  assert.strictEqual((await etat()).modale, true);
  await contexte.close();
}

// Le fond de l'icône installée est le même carton que l'appli (le marron de l'icône Amazon, choix d'Antoni).
async function iconeCarton(navigateur, url) {
  const page = await (await navigateur.newContext({ serviceWorkers: 'block' })).newPage();
  await page.goto(url);
  for (const f of ['icone-192.png', 'icone-512.png', 'icone-maskable-512.png']) {
    assert.strictEqual(await page.evaluate(async (f) => { const i = new Image(); i.src = f; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [...x.getImageData(Math.round(i.width * 0.08), i.height / 2, 1, 1).data].join(); }, f), '237,186,129,255', f);
  }
  await page.context().close();
}

// La barre de notification est un aplat : sa couleur doit être la teinte moyenne du carton à grain juste en dessous.
async function barre(navigateur, url) {
  for (const colorScheme of ['light', 'dark']) {
    const page = await (await navigateur.newContext({ viewport: { width: 390, height: 700 }, serviceWorkers: 'block', colorScheme })).newPage();
    await page.goto(url);
    await page.locator('#liste .vide').waitFor();
    const image = (await page.screenshot({ clip: { x: 0, y: 0, width: 390, height: 6 } })).toString('base64');
    const v = await page.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data, t = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) for (let j = 0; j < 3; j++) t[j] += d[k + j]; const barre = document.querySelector('meta[name=theme-color]').content; return { dessous: t.map((n) => Math.round(n / (d.length / 4))), barre: [1, 3, 5].map((n) => parseInt(barre.slice(n, n + 2), 16)) }; }, image);
    for (let j = 0; j < 3; j++) assert.ok(Math.abs(v.barre[j] - v.dessous[j]) <= 4, `${colorScheme} : barre ${v.barre}, en-tête ${v.dessous}`);
    await page.context().close();
  }
}

async function cadrage(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block', hasTouch: true });
  const page = await contexte.newPage();
  await page.goto(url);
  const jaquette = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 200; c.height = 300; const x = c.getContext('2d'); x.fillStyle = 'red'; x.fillRect(0, 0, 200, 150); x.fillStyle = 'blue'; x.fillRect(0, 150, 200, 150); return c.toDataURL().split(',')[1]; });
  await page.click('#ajouter'); await page.click('#manuel');
  await page.fill('#formulaire [name=nom]', 'Jeu');
  await onglet(page, 'note');
  await page.setInputFiles('#fichier-photo', { name: 'jaquette.png', mimeType: 'image/png', buffer: Buffer.from(jaquette, 'base64') });
  // Photo qui n'est pas carrée : l'écran de cadrage s'ouvre de lui-même.
  await page.locator('#cadrer[open]').waitFor();
  // La fiche monte du bas : mesurer une fois arrivée.
  await page.waitForFunction(() => Math.abs(document.querySelector('#cadrer').getBoundingClientRect().bottom - innerHeight) < 1);
  const carre = page.locator('#cadre-carre');
  const boite = async (sel) => page.locator(sel).boundingBox();
  const [image, depart] = [await boite('#cadre-image'), await carre.boundingBox()];
  assert.ok(Math.abs(depart.width - depart.height) < 1 && Math.abs(depart.width - image.width) < 1, 'carré aussi large que la photo');
  assert.ok(Math.abs(depart.y - image.y - (image.height - depart.height) / 2) < 2, 'centré au départ');
  // Glisser vers le haut, bien au-delà du bord : le carré s'arrête en haut.
  await page.mouse.move(depart.x + depart.width / 2, depart.y + depart.height / 2);
  await page.mouse.down(); await page.mouse.move(depart.x + depart.width / 2, image.y - 200, { steps: 8 }); await page.mouse.up();
  assert.ok(Math.abs((await carre.boundingBox()).y - image.y) < 2, 'arrêté au bord haut');
  await carre.press('ArrowDown');
  assert.ok((await carre.boundingBox()).y > image.y + 2, 'les flèches du clavier déplacent aussi le carré');
  await carre.press('ArrowUp');
  await controler(page, 'cadrage');
  await page.click('#cadrer-valider');
  assert.strictEqual(await page.locator('#cadrer[open]').count(), 0);
  assert.strictEqual(await page.locator('#apercu').evaluate((i) => i.style.objectPosition), '50% 0%');
  await page.click('#formulaire [type=submit]');
  for (const nom of ['grandes', 'petites', 'liste', 'grille']) {
    if (nom !== 'grandes') await page.click('#affichage');
    const v = await page.locator('.carte .tuile').evaluate((t) => { const i = t.querySelector('img'); return { case: [t.clientWidth, t.clientHeight], photo: [i.getBoundingClientRect().width, i.getBoundingClientRect().height].map(Math.round), place: i.style.objectPosition }; });
    assert.deepStrictEqual(v.photo, v.case, `${nom} : la photo déborde de sa case`);
    assert.strictEqual(v.place, '50% 0%', nom);
    // Avec une photo, la catégorie reste visible : petit carré au coin bas droit, à cheval sur la vignette.
    const coin = await page.locator('.carte .tuile').evaluate((t) => { const b = t.querySelector('.badge-cat'); if (!b) return null; const r = b.getBoundingClientRect(), v = t.getBoundingClientRect(); return { visible: b.checkVisibility() && !!b.querySelector('svg')?.getBoundingClientRect().width, droite: Math.round(r.right - v.right), bas: Math.round(r.bottom - v.bottom) }; });
    assert.ok(coin && coin.visible && coin.droite >= 0 && coin.droite <= 8 && coin.bas >= 0 && coin.bas <= 8, `${nom} : icône de catégorie ${JSON.stringify(coin)}`);
  }
  // Depuis la photo agrandie : changer la catégorie.
  await page.click('.carte button.tuile');
  await page.click('#photo-categorie');
  await categorie(page, 'sport');
  await page.waitForFunction(async () => (await Stockage.lire()).includes('"categorie":"sport"'));
  assert.strictEqual(await page.locator('.carte .tuile').getAttribute('data-categorie'), 'sport');
  // Depuis la photo agrandie : recadrer une photo déjà enregistrée.
  await page.click('.carte button.tuile');
  await page.click('#photo-cadrer');
  await page.locator('#cadrer[open]').waitFor();
  await page.locator('#cadre-carre').press('End');
  await page.click('#cadrer-valider');
  // L'écran change avant la fin de l'écriture : recharger trop tôt relirait l'ancien cadrage (vu en CI).
  await page.waitForFunction(async () => (await Stockage.lire()).includes('"cadrage":"50,100"'));
  await page.reload();
  await page.locator('.carte .tuile img').waitFor();
  assert.strictEqual(await page.locator('.carte .tuile img').evaluate((i) => i.style.objectPosition), '50% 100%');
  // La croix est posée dans le coin de la photo, et toucher à côté ferme aussi la photo, la fiche sur PC et « Vider ».
  const ferme = (s) => page.waitForFunction((s) => !document.querySelector(s).open, s, { timeout: 2000 }).catch(() => assert.fail(`${s} : toucher dehors ne ferme pas`));
  await page.click('.carte button.tuile');
  const [croix, photo] = [await page.locator('#photo .croix').boundingBox(), await page.locator('#photo-grande').boundingBox()];
  assert.ok(croix.y >= photo.y && croix.x >= photo.x && croix.x + croix.width <= photo.x + photo.width && croix.y - photo.y <= 16 && photo.x + photo.width - croix.x - croix.width <= 16, `croix hors du coin de la photo : ${JSON.stringify([croix, photo])}`);
  await page.mouse.click(4, 4);
  await ferme('#photo');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('.carte .ouvrir');
  await page.mouse.click(4, 400);
  await ferme('#detail');
  await page.click('nav >> text=Réglages');
  await groupe(page, '#vider');
  await page.click('#vider');
  await page.mouse.click(4, 4);
  await ferme('#vidage');
  assert.ok((await page.evaluate(() => Stockage.lire())).includes('"Jeu"'), 'toucher dehors a supprimé les colis');
  await page.keyboard.press('Escape');
  await page.click('nav >> text=En cours');
  await page.setViewportSize({ width: 360, height: 780 });
  // La qualité est gardée : une affiche reste à sa taille, une très grande image descend à 1200 px sans être perdue.
  for (const [l, h, attendu] of [[365, 547, [365, 547]], [2000, 2000, [1200, 1200]]]) {
    const png = await page.evaluate(([l, h]) => { const c = document.createElement('canvas'); c.width = l; c.height = h; const x = c.getContext('2d'), d = x.createImageData(l, h); for (let i = 0, g = 7; i < d.data.length; i++) { g = (g * 48271) % 2147483647; d.data[i] = i % 4 === 3 ? 255 : g & 255; } x.putImageData(d, 0, 0); return c.toDataURL().split(',')[1]; }, [l, h]);
    await page.click('#ajouter'); await page.click('#manuel');
    await page.fill('#formulaire [name=nom]', `Affiche ${l}`);
    await onglet(page, 'note');
    await page.setInputFiles('#fichier-photo', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    if (l !== h) await page.click('#cadrer [data-fermer] >> text=Annuler'); else await page.locator('#apercu').waitFor();
    await page.click('#formulaire [type=submit]');
    const image = page.locator(`[aria-label^="Agrandir la photo de Affiche ${l}"] img`);
    await image.waitFor();
    assert.deepStrictEqual(await image.evaluate(async (i) => { await i.decode(); return [i.naturalWidth, i.naturalHeight]; }), attendu, `photo ${l} × ${h}`);
  }
  await contexte.close();
}

async function parcours(navigateur, url, theme) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme });
  const page = await contexte.newPage();
  await fauxSuivi(contexte);
  const erreurs = [], dehors = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  page.on('request', (r) => { if (!r.url().startsWith(url) && !r.url().startsWith(SUIVI) && !/^(blob|data):/.test(r.url())) dehors.push(r.url()); });
  await page.goto(url);
  await controler(page, `${theme}, liste vide`);
  // Icônes de l'appli : carton seul et grand colis, sans ruban ni languette (coins arrondis transparents, sauf « maskable »).
  const dessin = (f) => page.evaluate(async (src) => {
    const i = new Image(); i.src = src; await i.decode();
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 512, 512);
    const d = x.getImageData(0, 0, 512, 512).data;
    const point = (a, b) => { const n = (b * 512 + a) * 4; return d[n + 3] < 200 ? 'vide' : `${d[n]},${d[n + 1]},${d[n + 2]}`; };
    // Étendue du colis (pixels sombres) : sa largeur, et son point le plus loin du centre.
    let g = 512, dr = 0, loin = 0;
    for (let b = 0; b < 512; b++) for (let a = 0; a < 512; a++) {
      const n = (b * 512 + a) * 4;
      if (d[n + 3] > 200 && d[n] < 90) { g = Math.min(g, a); dr = Math.max(dr, a); loin = Math.max(loin, Math.hypot(a - 256, b - 256)); }
    }
    return { points: [point(256, 30), point(256, 62), point(2, 2)], grand: dr - g > 300, sur: loin <= 204.8 };
  }, f);
  const carton = '237,186,129';
  assert.deepStrictEqual(await dessin('icone-512.png'), { points: [carton, carton, 'vide'], grand: true, sur: true });
  assert.deepStrictEqual(await dessin('icone-192.png'), { points: [carton, carton, 'vide'], grand: true, sur: true });
  assert.deepStrictEqual(await dessin('icone-maskable-512.png'), { points: [carton, carton, carton], grand: true, sur: true });
  // La police du titre est embarquée dans le site, pas empruntée au système.
  assert.deepStrictEqual(await page.evaluate(async () => { await document.fonts.ready; return [getComputedStyle(document.querySelector('.etiquette-titre .nom')).fontFamily, [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '') + ' ' + f.weight)]; }), ['"Courier Prime", monospace', ['Courier Prime 700']]);
  // Plus de pointillés sous l'en-tête.
  assert.strictEqual(await page.locator('main').evaluate((m) => getComputedStyle(m).borderTopStyle), 'none');

  await page.click('#ajouter');
  await controler(page, `${theme}, ajout`);
  await page.click('#manuel');
  await controler(page, `${theme}, formulaire`);
  await page.click('#formulaire [type=submit]');
  assert.match(await page.textContent('#erreur-fiche'), /nom/i);
  await page.click('#fiche [data-fermer]');

  // Toucher en dehors ferme la feuille ; une saisie en cours demande d'abord confirmation.
  const ouverte = (id) => page.evaluate((i) => document.querySelector(i).open, id);
  await page.click('#ajouter');
  await page.mouse.click(195, 5);
  assert.strictEqual(await ouverte('#ajout'), false, 'toucher dehors ferme');
  await page.click('#ajouter');
  await page.click('#manuel');
  await page.mouse.click(195, 5);
  assert.strictEqual(await ouverte('#fiche'), false, 'rien de saisi : fermeture directe');
  await page.click('#ajouter');
  await page.click('#manuel');
  await page.fill('#formulaire [name=nom]', 'Brouillon');
  const questions = [];
  const repondre = async (d) => { questions.push(d.message()); await (questions.length > 2 ? d.accept() : d.dismiss()); };
  page.on('dialog', repondre);
  await page.mouse.click(195, 5);
  await page.click('#fiche .croix');
  assert.strictEqual(await ouverte('#fiche'), true, 'refus : la saisie reste');
  await page.click('#fiche .croix');
  assert.strictEqual(await ouverte('#fiche'), false);
  assert.deepStrictEqual(questions, Array(3).fill('Abandonner les changements ?'));
  page.off('dialog', repondre);

  // Un colis par transporteur : chaque couleur doit rester lisible.
  const transporteurs = ['autre', 'amazon', 'colissimo', 'chronopost', 'mondialrelay', 'dpd', 'ups', 'fedex', 'dhl', 'gls'];
  for (const t of transporteurs) await ajouter(page, { nom: `<img src=x> ${t}`, transporteur: t, numero: 'A1', retrait: '2030-01-05', prevue: '2030-01-02' });
  assert.strictEqual(await page.locator('.carte').count(), 10);
  assert.strictEqual(await page.locator('#liste .titre img').count(), 0, 'le texte saisi ne doit pas devenir du HTML');
  await controler(page, `${theme}, liste`);
  // En-tête accroché : en défilant il s'amincit (ni code-barres ni filtres), et toucher le nom remonte en haut.
  const entete = () => page.evaluate(() => {
    const h = document.querySelector('header'), r = h.getBoundingClientRect(), b = h.querySelector('button.etiquette-titre');
    return { haut: Math.round(r.top), h: r.height, y: scrollY, barres: h.querySelector('.barres').checkVisibility(), filtres: h.querySelector('.puces')?.checkVisibility() ?? false, cible: !!b && b.getBoundingClientRect().height >= 48 };
  });
  const grand = await entete();
  // La réduction suit le défilement : à mi-course l'en-tête a une taille intermédiaire, et la page garde sa longueur.
  const longueur = () => page.evaluate(() => document.documentElement.scrollHeight);
  const avantDefil = await longueur(), paliers = [];
  for (const y of [15, 40]) {
    await page.evaluate((v) => scrollTo(0, v), y);
    await page.waitForTimeout(150);
    paliers.push((await entete()).h);
  }
  assert.ok(grand.h > paliers[0] && paliers[0] > paliers[1], `réduction progressive : ${grand.h} ${paliers}`);
  assert.strictEqual(await longueur(), avantDefil, 'la page ne change pas de longueur');
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(200);
  const fin = await entete();
  assert.deepStrictEqual([fin.haut, fin.h < grand.h, fin.barres, fin.filtres, fin.cible, grand.barres, grand.filtres], [0, true, false, false, true, true, true], 'en-tête réduit en défilant');
  await controler(page, `${theme}, liste défilée`);
  await page.click('header button.etiquette-titre');
  await page.waitForFunction(() => scrollY === 0 && document.querySelector('header .barres').checkVisibility(), null, { timeout: 3000 });
  const fonds = await page.evaluate(() => ['header', 'nav'].map((s) => getComputedStyle(document.querySelector(s)).backgroundColor));
  assert.deepStrictEqual(fonds, [CARTON[theme], CARTON[theme]], 'en-tête et barre en carton');
  // La barre d'état du téléphone suit le même carton.
  assert.strictEqual(await page.getAttribute('meta[name=theme-color]', 'content'), theme === 'dark' ? '#6a4922' : '#d9a96f');
  assert.strictEqual(await page.locator('header #puces button').count() > 1, true, 'filtres dans l\'en-tête');
  // La fiche d'un colis : en-tête comme la liste, la carte avec son ruban, onglets comme la barre du bas.
  await page.locator('.ouvrir').first().click();
  for (const nom of ['suivi', 'infos']) {
    await page.click(`#onglet-${nom}`);
    const fiche = await page.evaluate(() => {
      const st = (q, pseudo) => getComputedStyle(document.querySelector(q), pseudo);
      return [st('#detail').backgroundColor, st('#detail .barre-fiche').backgroundColor, st('#detail .carte.entete').backgroundColor,
        st('#detail .carte.entete', '::before').backgroundImage.startsWith('linear-gradient'), st('#detail .onglets [aria-selected=true]').backgroundColor,
        [...document.querySelectorAll('#detail .contenu .bloc')].map((b) => getComputedStyle(b).backgroundColor)];
    });
    const label = theme === 'dark' ? 'rgb(26, 18, 10)' : 'rgb(233, 216, 184)';
    assert.deepStrictEqual(fiche.slice(0, 5), [label, CARTON[theme], CARTON[theme], true, CHOIX[theme]], nom);
    assert.deepStrictEqual(fiche[5].filter((f) => f !== CARTON[theme]), [], `panneaux en carton (${nom})`);
    assert.deepStrictEqual(await page.locator('#detail .contenu .bouton:not(.principal)').evaluateAll((l, papier) => [...new Set(l.map((b) => getComputedStyle(b).backgroundColor))].filter((c) => c !== papier), PAPIER[theme]), [], `boutons crème (${nom})`);
    await controler(page, `${theme}, étiquette ${nom}`);
    // La fiche ne redit pas ce que le suivi montre : ni statut dans l'en-tête, ni barre à segments.
    assert.deepStrictEqual(await page.evaluate(() => {
      const e = document.querySelector('#detail .entete');
      return [e.querySelectorAll('.route').length, e.querySelector('.etat').textContent.includes(',')];
    }), [0, false], `en-tête de la fiche sans redite (${nom})`);
    // Sur la fiche comme en grandes cartes : une seule pastille, à droite de la date. 24 px et non plus 32 :
    // Antoni a choisi une date et une pastille plus petites que le nom (23/12/2026).
    assert.deepStrictEqual(await page.evaluate(() => {
      const vues = [...document.querySelectorAll('#detail .rebours')].filter((p) => p.checkVisibility());
      const q = document.querySelector('#detail .entete .quand').getBoundingClientRect(), r = vues[0].getBoundingClientRect();
      return [vues.length, r.left >= q.right, r.top < q.bottom && r.bottom > q.top, r.height >= 24];
    }), [1, true, true, true], `compte à rebours de la fiche (${nom})`);
    // Les actions sont des ronds sur un carton : crème, brun cuir pour la principale, 48 px au moins.
    // La note n'a plus de bloc « Modifier » : le « ⋮ » du haut le propose déjà (23/12/2026).
    if (nom === 'infos') assert.strictEqual(await page.locator('#detail .contenu .action').count(), 0, 'Infos sans bouton Modifier');
    if (nom === 'suivi') {
      const ronds = await page.locator('#detail .actions .action').evaluateAll((l) => l.map((b) => [b.classList.contains('principal') ? 'principal' : 'autre', getComputedStyle(b.firstElementChild).backgroundColor, b.getBoundingClientRect().height >= 48]));
      assert.ok(ronds.length, `des actions rondes (${nom})`);
      assert.deepStrictEqual(ronds, ronds.map(([r]) => [r, r === 'principal' ? CHOIX[theme] : PAPIER[theme], true]), nom);
    }
    assert.deepStrictEqual(await page.locator('#detail .contenu .bouton, #detail .action > span:last-child').evaluateAll((l) => l.filter((b) => {
      const t = [...b.childNodes].find((n) => n.nodeType === 3);
      if (!t) return false;
      return [...t.textContent.matchAll(/\S+/g)].some((m) => {
        const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
        return new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size > 1;
      });
    }).map((b) => b.textContent)), [], `mot coupé (${nom})`);
  }
  await page.click('#onglet-suivi');
  // Pas de menu sur la carte de la fiche : le nom va jusqu'à son bord, sans place réservée.
  assert.strictEqual(await page.locator('#detail .carte .haut').evaluate((h) => getComputedStyle(h).paddingRight), '0px', 'nom jusqu\'au bord de la carte');
  await page.click('#detail [aria-label=Retour]');

  // Feuille ouverte : la liste derrière ne défile pas.
  await page.evaluate(() => scrollTo(0, 0));
  await page.click('#ajouter');
  await page.mouse.move(195, 60);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
  assert.strictEqual(await page.evaluate(() => scrollY), 0, 'la page a défilé derrière la feuille');
  await page.click('#ajout .croix');
  await page.mouse.wheel(0, 600);
  await page.waitForFunction(() => scrollY > 0, null, { timeout: 2000 });
  await page.evaluate(() => scrollTo(0, 0));

  // Photo : réduite sur place et affichée sans requête extérieure.
  await page.locator('#liste .carte').first().click({ button: 'right' });
  await controler(page, `${theme}, menu`);
  // Le menu « ⋮ » monte du bas, comme les catégories.
  await page.waitForFunction(() => Math.abs(document.querySelector('#menu').getBoundingClientRect().bottom - innerHeight) < 1);
  await page.click('#menu-actions >> text=Modifier');
  await page.click('#fiche [data-onglet=note]');
  await page.setInputFiles('#fichier-photo', path.join(RACINE, 'icone-512.png'));
  await page.locator('#apercu').waitFor();
  await page.click('#formulaire [type=submit]');
  assert.strictEqual(await page.locator('.tuile img').count(), 1);

  // Les quatre affichages : même contenu, contraste et cibles vérifiés dans chacun ; le choix est gardé.
  for (const nom of ['petites cartes', 'liste', 'grille', 'grandes cartes']) {
    await page.click('#affichage');
    assert.match(await page.getAttribute('#affichage', 'aria-label'), new RegExp(nom));
    assert.strictEqual(await page.locator('.carte').count(), 10);
    await controler(page, `${theme}, ${nom}`);
    // Pas de « ⋮ » sur les cartes (23/12/2026) : le menu s'ouvre par appui long et depuis la fiche.
    assert.strictEqual(await page.locator('#liste .carte [aria-label^="Actions"]').count(), 0, `menu sur la carte (${nom})`);
    assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `défilement horizontal (${nom})`);
    // En liste : le nom va jusqu'au menu, la date passe en dessous et « livré » n'est pas écrit deux fois.
    // Compte à rebours : une seule pastille par carte, au-dessus du rebord. En grandes cartes à droite de la date, en grille à côté de l'icône, en liste au bout de la ligne du nom, en petites cartes au bout, après la date, sinon sur le bas de l'icône.
    assert.deepStrictEqual(await page.locator('.carte').evaluateAll((l, [liste, grandes, grille, petites]) => {
      const c = l.find((x) => x.querySelector('.rebours'));
      if (!c) return ['aucune pastille'];
      const vues = [...c.querySelectorAll('.rebours')].filter((x) => x.getClientRects().length);
      if (vues.length !== 1) return [`${vues.length} pastilles visibles`];
      const p = vues[0].getBoundingClientRect(), t = c.querySelector('.tuile').getBoundingClientRect(), n = c.querySelector('.titre').getBoundingClientRect(), k = c.getBoundingClientRect();
      const couvre = [...c.querySelectorAll('.titre, .etat, .quand')].some((x) => { const q = x.getBoundingClientRect(); return q.width > 1 && p.left < q.right - 0.5 && p.right > q.left + 0.5 && p.top < q.bottom - 0.5 && p.bottom > q.top + 0.5; });
      const d = c.querySelector('.quand').getBoundingClientRect();
      const place = grandes ? p.left >= d.right - 0.5 && p.top < d.bottom && p.bottom > d.top && k.right - p.right < 32 && p.height >= 24
        : grille ? p.left >= t.right && k.right - p.right < 16 && Math.abs((p.top + p.bottom) - (t.top + t.bottom)) < 3 && p.height >= 24
        : liste ? p.left >= n.right - 0.5 && p.top < n.bottom && p.bottom > n.top && p.left > t.right
        : petites ? p.left >= d.right - 0.5 && p.top < d.bottom && p.bottom > d.top && p.left > t.right
        : p.top < t.bottom && p.bottom > t.bottom && Math.abs((p.left + p.right) - (t.left + t.right)) < 3;
      return [/^J[-+]\d+$/.test(vues[0].textContent), p.width > 0 && p.left >= k.left && p.right <= k.right && p.bottom <= k.bottom - 4, place, !couvre];
    }, [nom === 'liste', nom === 'grandes cartes', nom === 'grille', nom === 'petites cartes']), [true, true, true, true], `pastille du compte à rebours (${nom})`);
    // Petites cartes comme la liste : la date partage la ligne du transporteur, le nom va jusqu'au menu.
    if (nom === 'petites cartes') {
      assert.deepStrictEqual(await page.locator('.carte').evaluateAll((l) => l.filter((c) => {
        const r = (q) => c.querySelector(q).getBoundingClientRect();
        return !(r('.quand').top >= r('.titre').bottom - 1 && c.getBoundingClientRect().right - r('.titre').right < 24);
      }).map((c) => c.querySelector('.titre').textContent)), [], 'petites : date sous le nom, nom jusqu\'au menu');
    }
    if (nom === 'liste') {
      assert.deepStrictEqual(await page.locator('.carte').evaluateAll((l) => l.filter((c) => {
        const r = (q) => c.querySelector(q).getBoundingClientRect();
        // En liste, le bout de la ligne du nom est pris par la pastille : c'est la ligne entière qui va jusqu'au menu.
        return !(r('.quand').top >= r('.titre').bottom - 1 && c.getBoundingClientRect().right - r('.ligne-nom').right < 24);
      }).map((c) => c.querySelector('.titre').textContent)), [], 'date sous le nom, nom jusqu\'au menu');
      assert.ok(await page.locator('.carte').first().evaluate((c) => {
        c.classList.add('livre');
        const w = c.querySelector('.statut').getBoundingClientRect().width;
        c.classList.remove('livre');
        return w <= 1;
      }), 'pas de « livré » à côté de la date');
    }
  }
  await page.click('#affichage');
  await page.reload();
  assert.strictEqual(await page.getAttribute('.grille', 'data-affichage'), 'petites');
  for (let i = 0; i < 3; i++) await page.click('#affichage');

  // Chaque onglet garde sa vue : changer celle des Livrés ne touche pas à celle d'En cours.
  await aller(page, 'livres');
  await page.click('#affichage');
  assert.match(await page.getAttribute('#affichage', 'aria-label'), /petites cartes/);
  await aller(page, 'encours');
  assert.match(await page.getAttribute('#affichage', 'aria-label'), /grandes cartes/);
  await page.reload();
  assert.deepStrictEqual(await page.evaluate(() => [document.querySelector('#r-affichage').value, document.querySelector('#r-affichage-livres').value]), ['grandes', 'petites']);
  await aller(page, 'livres');
  for (let i = 0; i < 3; i++) await page.click('#affichage');
  await aller(page, 'encours');

  // Des cartes en carton, avec un ruban à la couleur du transporteur.
  const rubans = await page.locator('.carte').evaluateAll((l) => l.map((c) => getComputedStyle(c, '::before').backgroundImage));
  assert.ok(rubans.every((r) => r.startsWith('linear-gradient')), 'ruban absent');
  assert.strictEqual(new Set(rubans).size, 10, 'un ruban par transporteur');

  // Un nom trop long finit par « … » ; les cartes gardent la même taille. Une ligne, sauf en grandes cartes :
  // deux lignes réservées, et le nom plus gros que la date (choix d'Antoni, 23/12/2026).
  await ajouter(page, { nom: 'Un nom de produit vraiment interminable '.repeat(3) });
  const lignesDe = (t) => Math.round(t.clientHeight / parseFloat(getComputedStyle(t).lineHeight));
  for (let i = 0; i < 4; i++) {
    await page.click('#affichage');
    const nom = page.locator('.carte .titre', { hasText: 'interminable' });
    const grandes = await nom.evaluate((t) => t.closest('[data-affichage]').dataset.affichage === 'grandes');
    assert.deepStrictEqual([await nom.evaluate(lignesDe), await nom.evaluate((t) => t.scrollWidth > t.clientWidth || t.scrollHeight > t.clientHeight)], [grandes ? 2 : 1, true], 'nom long coupé');
    if (grandes) assert.ok(await nom.evaluate((t) => parseFloat(getComputedStyle(t).fontSize) > parseFloat(getComputedStyle(t.closest('.carte').querySelector('.quand')).fontSize)), 'nom plus gros que la date');
    assert.deepStrictEqual(await page.locator('.carte :is(.titre, .etat):not([data-affichage="grandes"] .titre)').evaluateAll((l) => l.filter((t) => Math.round(t.clientHeight / parseFloat(getComputedStyle(t).lineHeight)) > 1).map((t) => t.textContent)), [], 'nom ou transporteur sur deux lignes');
    const hauteurs = await page.locator('.carte').evaluateAll((l) => l.filter((c) => !c.querySelector('.retrait')).map((c) => Math.round(c.querySelector('.dedans').getBoundingClientRect().height)));
    assert.strictEqual(new Set(hauteurs).size, 1, `cartes de tailles différentes : ${[...new Set(hauteurs)]}`);
  }
  // Pareil dans Livrés.
  await page.locator('.carte', { hasText: 'interminable' }).click({ button: 'right' });
  await page.click('#menu-actions >> text=Archiver');
  await aller(page, 'livres');
  const titre = page.locator('.carte .titre', { hasText: 'interminable' });
  assert.strictEqual(await titre.evaluate(lignesDe), await titre.evaluate((t) => t.closest('[data-affichage]').dataset.affichage === 'grandes' ? 2 : 1), 'Livrés : mêmes lignes');
  // La fiche est le seul endroit où le nom se lit en entier.
  await titre.locator('xpath=ancestor::article').locator('.ouvrir').click();
  assert.ok(await page.locator('#detail .carte .titre').evaluate((t) => t.scrollHeight <= t.clientHeight + 1 && t.scrollWidth <= t.clientWidth + 1), 'nom entier sur la fiche');
  assert.ok(await page.locator('#detail .carte .titre').evaluate((t) => parseFloat(getComputedStyle(t).fontSize) > parseFloat(getComputedStyle(t.closest('.carte').querySelector('.quand')).fontSize)), 'fiche : nom plus gros que la date');
  await page.click('#detail .barre-fiche button[aria-label=Retour]');
  await page.locator('.carte', { hasText: 'interminable' }).click({ button: 'right' });
  await page.click('#menu-actions >> text=Désarchiver');
  await aller(page, 'encours');
  await page.locator('.carte', { hasText: 'interminable' }).click({ button: 'right' });
  await page.click('#menu-actions >> text=Supprimer');

  // Toucher l'icône : choix de la catégorie, sans ouvrir la fiche ; dans les quatre affichages et dans la fiche.
  // Une carte sans photo, retrouvée par son nom : la modifier la fait remonter dans la liste.
  const tuileUps = page.locator('.carte', { hasText: ' ups' }).locator('button.tuile');
  for (const nom of ['petites', 'liste', 'grille', 'grandes']) {
    await page.click('#affichage');
    await tuileUps.click();
    await controler(page, `${theme}, catégories ${nom}`);
    for (const g of ['Fréquentes', 'Maison', 'Loisirs']) {
      await page.click(`#categories-onglets >> text=${g}`);
      await controler(page, `${theme}, catégories ${nom}, ${g}`);
    }
    await categorie(page, nom === 'grandes' ? 'sport' : 'jouets');
    assert.strictEqual(await page.locator('#categories[open], #detail[open]').count(), 0);
    assert.strictEqual(await tuileUps.getAttribute('data-categorie'), nom === 'grandes' ? 'sport' : 'jouets');
  }
  // Avec une photo, le même geste l'agrandit.
  await page.locator('.carte button.tuile:has(img)').click();
  await controler(page, `${theme}, photo`);
  assert.strictEqual(await page.locator('#photo[open] img').count(), 1);
  await page.click('#photo [data-fermer]');

  await page.locator('.carte .ouvrir').last().click();
  await page.click('#detail button.tuile');
  await categorie(page, 'chaussures');
  assert.strictEqual(await page.getAttribute('#detail button.tuile', 'data-categorie'), 'chaussures');
  await page.click('#detail [aria-label=Retour]');

  // Menu « Modifier » : les dates se corrigent dans l'onglet « Dates ».
  await page.locator('.ouvrir').first().click();
  await page.click('#detail [aria-label=Actions]');
  await page.click('#menu-actions >> text=Modifier');
  await page.click('#fiche [data-onglet=dates]');
  await controler(page, `${theme}, onglet dates`);
  await page.fill('#formulaire [name=date_ajout]', '2025-03-04');
  await page.fill('#formulaire [name=date_4]', '2025-03-05');
  await page.click('#formulaire [type=submit]');
  assert.match(await page.textContent('#erreur-fiche'), /pas encore atteinte/);
  await page.fill('#formulaire [name=date_4]', '');
  await page.fill('#formulaire [name=date_1]', '2025-03-06');
  await page.click('#formulaire [type=submit]');
  assert.match(await page.textContent('.etapes'), /06 Mars/);
  await page.click('#detail [aria-label=Retour]');

  await page.locator('.ouvrir').first().click();
  await controler(page, `${theme}, détail`);
  await cocherEtape(page, 2);
  assert.strictEqual(await page.locator('.etapes li.fait').count(), 2);
  for (const nom of ['infos']) {
    await page.click(`#onglet-${nom}`);
    await controler(page, `${theme}, onglet ${nom}`);
  }
  await page.keyboard.press('ArrowRight');
  assert.strictEqual(await page.getAttribute('#onglet-suivi', 'aria-selected'), 'true');
  assert.ok(await page.locator('#detail .onglets').evaluate((o) => innerHeight - o.getBoundingClientRect().bottom < 2), 'onglets de la fiche en bas');
  await page.click('#detail [aria-label=Actions]');
  const [agenda] = await Promise.all([page.waitForEvent('download'), page.click('#menu-actions >> text=agenda')]);
  assert.match(fs.readFileSync(await agenda.path(), 'utf8'), /DTSTART;VALUE=DATE:20300102/);
  await page.click('#menu-actions >> text=Archiver');
  assert.strictEqual(await page.locator('.carte').count(), 9);
  await aller(page, 'livres');
  assert.strictEqual(await page.locator('.carte').count(), 1);
  await controler(page, `${theme}, livrés`);
  await aller(page, 'encours');

  // Suppression réversible.
  await page.locator('#liste .carte').first().click({ button: 'right' });
  await page.click('#menu-actions >> text=Supprimer');
  assert.strictEqual(await page.locator('.carte').count(), 8);
  await controler(page, `${theme}, annulation`);
  await page.click('#annuler');
  assert.strictEqual(await page.locator('.carte').count(), 9);

  // Barre des cartes : quatre segments nommés, l'étape en cours repérée, aucun nom coupé.
  assert.deepStrictEqual(await page.locator('.route').first().locator('span > span').allTextContents().then((t) => [t.length, t[0], t[3]]), [4, 'Cmdé', 'Livré']);
  assert.strictEqual(await page.locator('.route > span').first().evaluate((e) => getComputedStyle(e).textAlign), 'center');
  assert.strictEqual(await page.locator('.route').first().locator('.ici').count(), 1);
  assert.strictEqual(await page.locator('.route > span > span').evaluateAll((e) => e.filter((x) => x.scrollWidth > x.clientWidth).length), 0, 'nom d\'étape coupé');

  // De l'air autour de la barre, dans les trois affichages qui la montrent.
  for (const nom of ['grandes', 'petites']) {
    const air = await page.locator('.carte').first().evaluate((c) => {
      const r = c.querySelector('.route'), i = r.querySelector('i'), avant = Array.from(c.querySelectorAll('.haut, .quand')).map((e) => e.getBoundingClientRect().bottom);
      return [i.getBoundingClientRect().top - Math.max(...avant), r.querySelector(':scope > span > span').getBoundingClientRect().top - i.getBoundingClientRect().bottom];
    });
    assert.ok(air[0] >= 12 && air[1] >= 8, `barre collée (${nom}) : ${air}`);
    // Le statut ne s'écrit qu'une fois : sous les segments, pas à côté du transporteur.
    assert.strictEqual(await page.locator('.carte .statut').first().evaluate((e) => e.getBoundingClientRect().width <= 1), true, `statut en double (${nom})`);
    for (let k = 0; k < (nom === 'grandes' ? 1 : 3); k++) await page.click('#affichage');
  }

  // Quatre colonnes de catégories, trois avec le plus grand texte, et aucun mot coupé hors césure prévue.
  await page.locator('.carte .tuile').first().click();
  for (const [taille, attendu] of [['', 4], ['tresgrande', 3]]) {
    await page.evaluate((t) => { document.documentElement.dataset.taille = t; }, taille);
    for (const nom of ['Mode', 'Maison', 'Tech', 'Loisirs', 'Boutiques', 'Divers']) {
      await page.locator('#categories-onglets button', { hasText: nom }).click();
      // Lettres élargies d'un demi-pixel : la marge pour une police de téléphone plus large que celle d'ici.
      await page.locator('#categories-choix').evaluate((e) => e.querySelectorAll('button').forEach((b) => { b.style.letterSpacing = '0.5px'; }));
      const r = await page.evaluate(() => {
        const coupes = [];
        for (const b of document.querySelectorAll('#categories-choix button')) {
          const marche = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
          for (let n = marche.nextNode(); n; n = marche.nextNode()) {
            // Un mot est coupé si sa dernière lettre est plus bas que la première. Lettre par lettre : la plage d'un mot entier
            // ramasse aussi le tiret de césure ou l'espace restés sur la ligne du dessus.
            const haut = (i) => { const p = document.createRange(); p.setStart(n, i); p.setEnd(n, i + 1); return Math.round(Array.from(p.getClientRects()).pop().top); };
            for (const m of n.textContent.matchAll(/[^ \u00ad-]+/g)) if (haut(m.index) !== haut(m.index + m[0].length - 1)) coupes.push(m[0]);
          }
        }
        return { coupes, colonnes: getComputedStyle(document.querySelector('#categories-choix')).gridTemplateColumns.split(' ').length, titres: document.querySelectorAll('#categories-choix h3').length };
      });
      assert.deepStrictEqual(r, { coupes: [], colonnes: attendu, titres: ['Maison', 'Tech', 'Loisirs'].includes(nom) ? 3 : 0 }, `${nom} ${taille}`);
    }
  }
  await page.evaluate(() => { document.documentElement.dataset.taille = ''; });
  await page.click('#categories [data-fermer]');

  // Pas de date du jour au-dessus du titre : le téléphone l'affiche déjà.
  assert.strictEqual(await page.locator('header p').count(), 0);

  // Textes courts : le compte sans redire le nom de l'onglet, et pas de phrase d'explication.
  assert.match(await page.textContent('#resume'), /^\d+ colis$/);

  await page.click('#ouvrir-recherche');
  await page.fill('#recherche', 'chronopost');
  assert.strictEqual(await page.locator('.carte').count(), 1);
  await controler(page, `${theme}, recherche`);
  await page.click('#ouvrir-recherche');

  // Filtre par transporteur, sélection multiple, glissement, statistiques. Plus rien sur les achats.
  await page.locator('#liste .carte').first().click({ button: 'right' });
  await page.click('#menu-actions >> text=Modifier');
  assert.deepStrictEqual(await page.locator('#fiche [data-onglet]').allTextContents(), ['Colis', 'Livraison', 'Note', 'Dates']);
  assert.strictEqual(await page.locator('[name=prix], [name=retour], [name=garantie], [name=rembourse], #r-retour').count(), 0);
  await page.click('#fiche .croix');
  await page.click('#puces >> text=UPS');
  assert.strictEqual(await page.locator('.carte').count(), 1);
  await controler(page, `${theme}, filtre`);
  await page.click('#puces >> text=Tous');
  const debut = await page.locator('.carte').count();

  await page.locator('#liste .carte').first().click({ button: 'right' });
  await page.click('#menu-actions >> text=Sélectionner');
  await page.locator('.ouvrir').nth(1).click();
  assert.match(await page.textContent('#selection-texte'), /^2 /);
  await controler(page, `${theme}, sélection`);
  await page.click('#sel-archiver');
  assert.strictEqual(await page.locator('.carte').count(), debut - 2);
  await page.click('#annuler');
  assert.strictEqual(await page.locator('.carte').count(), debut);

  const boite = await page.locator('.carte').first().boundingBox();
  await page.mouse.move(boite.x + 200, boite.y + 40);
  await page.mouse.down();
  // Pendant le geste, ce qui va se passer est écrit derrière la carte.
  await page.mouse.move(boite.x + 250, boite.y + 41, { steps: 4 });
  assert.strictEqual(await page.textContent('.fond-glisse'), 'Marquer livré');
  await controler(page, `${theme}, glissement à droite`);
  await page.mouse.move(boite.x + 140, boite.y + 41, { steps: 4 });
  assert.strictEqual(await page.textContent('.fond-glisse'), 'Archiver');
  await page.mouse.move(boite.x + 60, boite.y + 42, { steps: 8 });
  assert.strictEqual(await page.textContent('.fond-glisse'), 'Relâche : archiver');
  await page.mouse.up();
  assert.strictEqual(await page.locator('.fond-glisse').count(), 0);
  await page.waitForFunction((n) => document.querySelectorAll('.carte').length === n, debut - 1);
  assert.strictEqual(await page.locator('#detail[open]').count(), 0, 'glisser ne doit pas ouvrir le détail');
  await page.click('#annuler');

  await page.click('#ouvrir-reglages');
  await groupe(page, '#ouvrir-stats');
  await page.click('#ouvrir-stats');
  // Playwright fait défiler jusqu'au bouton : l'en-tête peut être pris à mi-repli (71 px sur 72 sur la CI),
  // état normal où le code-barres est presque refermé. On contrôle depuis le haut de page.
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForFunction(() => !document.querySelector('header').matches('.partiel, .reduit'));
  await controler(page, `${theme}, statistiques`);
  await page.waitForFunction(() => Math.abs(document.querySelector('#stats').getBoundingClientRect().bottom - innerHeight) < 1);
  assert.match(await page.textContent('#stats-contenu'), /par mois avec colis/);
  for (const nom of ['Temps', 'Transport']) {
    await page.click(`#stats-onglets >> text=${nom}`);
    await controler(page, `${theme}, statistiques ${nom}`);
  }
  assert.match(await page.textContent('#stats-contenu'), /Part de chaque transporteur/);
  await page.locator('#stats-annees button').nth(1).click();
  assert.strictEqual(await page.locator('#stats-annees button[aria-pressed=true]').textContent(), String(new Date().getFullYear()));
  await controler(page, `${theme}, statistiques d'une année`);
  await page.locator('#stats-annees button').first().click();
  await page.click('#stats-onglets >> text=Catégories');
  assert.match(await page.textContent('#stats-contenu'), /Par grand groupe/);
  await page.click('#stats-contenu button.rang >> nth=0');
  assert.match(await page.textContent('#stats-contenu'), /année par année/);
  await controler(page, 'statistiques des catégories');
  await page.click('#stats [data-fermer]');
  await aller(page, 'encours');

  // Tout supprimer : deux confirmations, et « Annuler » ne touche à rien.
  const combien = await page.locator('.carte').count();
  await page.click('#ouvrir-reglages');
  await groupe(page, '#vider');
  await page.click('#vider');
  await controler(page, `${theme}, vidage 1`);
  await page.click('#vider-1 [data-fermer]');
  await groupe(page, '#vider');
  await page.click('#vider');
  await page.click('#vider-continuer');
  await controler(page, `${theme}, vidage 2`);
  await page.click('#vider-2 [data-fermer]');
  await aller(page, 'encours');
  assert.strictEqual(await page.locator('.carte').count(), combien);
  await page.click('#ouvrir-reglages');
  await groupe(page, '#exporter');
  const [copie] = await Promise.all([page.waitForEvent('download'), page.click('#exporter')]);
  await groupe(page, '#vider');
  await page.click('#vider');
  await page.click('#vider-continuer');
  await page.click('#vider-confirmer');
  await page.waitForFunction(() => /supprimés/.test(document.querySelector('#message-reglages').textContent));
  await aller(page, 'encours');
  assert.strictEqual(await page.locator('.carte').count(), 0);
  await page.click('#ouvrir-reglages');
  await page.setInputFiles('#fichier', await copie.path());
  await page.waitForFunction(() => /Import terminé/.test(document.querySelector('#message-reglages').textContent));
  await aller(page, 'encours');

  // Rappel de sauvegarde : dernier export vieux de 40 jours.
  await page.evaluate(() => localStorage.setItem('am31.export', String(Date.now() - 40 * 86400000)));
  await page.reload();
  await controler(page, `${theme}, rappel de sauvegarde`);
  await Promise.all([page.waitForEvent('download'), page.click('#sauvegarder')]);
  assert.strictEqual(await page.isVisible('#sauvegarde'), false);

  await page.goto(`${url}?ajouter=1`);
  assert.strictEqual(await page.locator('#ajout[open]').count(), 1);
  await page.click('#ajout [data-fermer]');

  // Raccourci « Coller un mail » : le texte copié arrive dans le champ ; si le navigateur refuse, on dit quoi toucher.
  assert.ok((await page.evaluate(async () => (await (await fetch('manifest.webmanifest')).json()).shortcuts.map((s) => s.url))).includes('./?coller=1'), 'raccourci absent du manifeste');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText('6A12345678901'));
  await page.goto(`${url}?coller=1`);
  await page.waitForFunction(() => document.querySelector('#ajout').open && document.querySelector('#colle').value === '6A12345678901', null, { timeout: 3000 }).catch(() => assert.fail('?coller=1 ne remplit pas le champ'));
  assert.strictEqual(await page.evaluate(() => location.search), '');
  assert.strictEqual(await page.isVisible('#erreur-ajout'), false);
  const refus = await page.context().newPage();
  await refus.addInitScript(() => { navigator.clipboard.readText = () => Promise.reject(new Error('refus')); });
  await refus.goto(`${url}?coller=1`);
  assert.match(await refus.locator('#erreur-ajout').textContent(), /Coller/);
  await refus.close();
  await page.goto(url);

  // Mail Amazon collé : enregistré sans formulaire, puis mis à jour sans doublon.
  const mail = (n) => fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'amazon', 'reel', `${n}.txt`), 'utf8')
    .split('\n').filter((l) => !/^(De|Objet|Jour \(Paris\))\s*:/.test(l)).join('\n');
  const avant = await page.locator('.carte').count();
  for (const n of ['reel_commande', 'reel_expedie']) {
    await page.click('#ajouter');
    await page.fill('#colle', mail(n));
    await page.click('#utiliser');
    await controler(page, `${theme}, mail ${n}`);
    await page.click('#detail [aria-label=Retour]');
  }
  assert.strictEqual(await page.locator('.carte').count(), avant + 1);
  assert.match(await page.textContent('#message'), /Mis à jour/);

  // Texte collé, puis texte « partagé » par une autre appli.
  await page.click('#ajouter');
  await page.fill('#colle', 'Commande 123-4567890-1234567');
  await page.click('#utiliser');
  assert.strictEqual(await page.inputValue('#formulaire [name=transporteur]'), 'amazon');
  assert.strictEqual(await page.inputValue('#formulaire [name=commande]'), '123-4567890-1234567');
  await page.click('#fiche [data-fermer]');
  await page.goto(`${url}?titre=Casque&texte=XN000000000JB`);
  assert.strictEqual(await page.inputValue('#formulaire [name=nom]'), 'Casque');
  assert.strictEqual(await page.inputValue('#formulaire [name=numero]'), 'XN000000000JB');
  await page.click('#fiche [data-fermer]');

  await page.click('#ouvrir-reglages');
  await controler(page, `${theme}, réglages`);
  assert.match(await page.textContent('#reglages'), /Fait par AntoniMan31\/Claude Code/);
  assert.match(await page.textContent('#version'), /^Version [0-9a-f]{7}\n\d{2}\/\d{2}\/\d{4}/, 'version absente, ou date sur la même ligne');
  assert.strictEqual(await page.locator('#version').evaluate((v) => getComputedStyle(v).whiteSpace), 'pre-line', 'retour à la ligne affiché');
  // Focus visible au clavier.
  await page.keyboard.press('Shift+Tab'); // le bouton cliqué est le dernier de la page
  assert.deepStrictEqual(await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return [s.outlineStyle, parseFloat(s.outlineWidth) >= 2]; }), ['solid', true], 'focus invisible');
  await page.evaluate(() => document.activeElement.blur());
  // Un vrai onglet : pas de fenêtre, le bouton reste marqué, le bouton d'ajout disparaît.
  assert.strictEqual(await page.locator('dialog[open]').count(), 0);
  assert.strictEqual(await page.getAttribute('#ouvrir-reglages', 'aria-current'), 'page');
  assert.strictEqual(await page.isVisible('#ajouter'), false);
  // Sept tuiles en carton, sans ruban ; chacune ouvre sa fiche par le bas et dit la valeur en cours.
  await page.reload();
  await page.click('#ouvrir-reglages');
  assert.deepStrictEqual(await page.locator('#reglages .tuile-reglage b').allTextContents(), ['Apparence', 'Liste', 'Gestes', 'Nouveaux colis', 'Archivage', 'Sauvegarde', 'À propos']);
  assert.deepStrictEqual(await page.locator('.tuile-reglage').first().evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e, '::before').content, e.querySelector('small').textContent]), [CARTON[theme], 'none', 'Système · Normale']);
  for (const nom of ['Apparence', 'Liste', 'Gestes', 'Nouveaux colis', 'Archivage', 'Sauvegarde', 'À propos']) {
    await page.click(`.tuile-reglage >> text=${nom}`);
    assert.deepStrictEqual(await groupesOuverts(page), [nom]);
    await controler(page, `${theme}, réglages ${nom}`);
    await fermerRubrique(page);
  }
  assert.strictEqual(await page.locator('#r-couleur').count(), 0, 'réglage « Couleur » retiré');
  await groupe(page, '#r-taille');
  await choisir(page, '#r-taille', 'tresgrande');
  await controler(page, `${theme}, très grand texte`);
  assert.strictEqual(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), '20px');
  await groupe(page, '#r-gauche');
  await choisir(page, '#r-gauche', 'rien');
  await groupe(page, '#r-categorie');
  await choisir(page, '#r-categorie', 'film');
  await groupe(page, '#r-ouverture');
  await choisir(page, '#r-ouverture', 'livres');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('nav [data-vue=livres]').getAttribute('aria-current') === 'page');
  await page.click('#ouvrir-reglages');
  assert.deepStrictEqual(await page.evaluate(() => ['#r-taille', '#r-gauche', '#r-categorie'].map((i) => document.querySelector(i).value)), ['tresgrande', 'rien', 'film']);
  await aller(page, 'encours');
  await page.click('#ajouter');
  await page.click('#manuel');
  assert.strictEqual(await page.inputValue('#formulaire [name=categorie]'), 'film');
  await page.click('#fiche [data-fermer]');
  await page.click('#ouvrir-reglages');
  // Retour aux valeurs d'origine pour la suite des contrôles.
  await groupe(page, '#r-ouverture');
  await choisir(page, '#r-ouverture', 'encours');
  await groupe(page, '#r-taille');
  await choisir(page, '#r-taille', 'normale');
  // Le résumé de la tuile se met à jour juste après le choix.
  await page.waitForFunction(() => document.querySelector('[data-ouvre=rg-apparence] small').textContent === 'Système · Normale', null, { timeout: 2000 });
  // Fond « étiquette posée » : il suit le thème ; les boutons, eux, gardent leurs couleurs.
  await fermerRubrique(page);
  await aller(page, 'encours');
  const teintes = () => page.evaluate(() => ['body', 'main', 'nav [aria-current=page]', 'header .bouton'].map((s) => getComputedStyle(document.querySelector(s)).backgroundColor));
  const fond = theme === 'dark' ? ['rgb(26, 18, 10)', 'rgb(26, 18, 10)'] : ['rgb(233, 216, 184)', 'rgb(233, 216, 184)'];
  assert.deepStrictEqual(await teintes(), fond.concat(CHOIX[theme], PAPIER[theme]));
  // Le carton a le même grain de jour comme de nuit.
  assert.deepStrictEqual(await page.evaluate(() => ['header', 'nav', '.carte'].map((q) => getComputedStyle(document.querySelector(q)).backgroundImage.startsWith('url("data:image/svg+xml'))), Array(3).fill(true), 'fibres du carton');
  await page.click('#ouvrir-reglages');
  // Logo AM.31 : trois masques chargés, et deux appuis rapprochés alternent la couleur.
  assert.strictEqual(await page.locator('#logo i').count(), 3, 'logo AM.31 absent');
  for (const f of ['contour', 'remplissage', 'reflets']) {
    assert.ok((await page.request.get(`${url}logo/am31-masque-${f}.png`)).ok(), `masque ${f} absent`);
  }
  await groupe(page, '#logo');
  // Le logo est sur une étiquette à talon, intégrée au carton : aucun fond sous le logo lui-même.
  assert.deepStrictEqual(await page.evaluate(() => [getComputedStyle(document.querySelector('#logo')).backgroundColor, getComputedStyle(document.querySelector('#rg-apropos .apropos')).backgroundColor, getComputedStyle(document.querySelector('#rg-apropos .apropos p')).borderTopStyle]),
    ['rgba(0, 0, 0, 0)', theme === 'dark' ? 'rgb(26, 18, 10)' : 'rgb(233, 216, 184)', 'dashed']);
  // Logo à la couleur du carton du thème (dérogation datée dans CLAUDE.md).
  assert.strictEqual(await page.evaluate(() => getComputedStyle(document.querySelector('#logo')).getPropertyValue('--accent').trim()), theme === 'dark' ? '#6e4c2b' : '#edba81');
  await controler(page, `${theme}, étiquette du logo`);
  await page.dblclick('#logo');
  assert.strictEqual(await page.getAttribute('#logo', 'data-couleur'), 'origine');
  await aller(page, 'encours');

  // Un colis livré : carton gris et coche devant la date, ruban du transporteur conservé.
  // Saisie directe : ajouter() exige la catégorie par défaut, changée plus haut par les réglages.
  await page.click('#ajouter');
  await page.click('#manuel');
  await page.fill('#formulaire [name=nom]', 'Carton recu');
  await onglet(page, 'statut');
  await choisir(page, '#formulaire [name=statut]', 'livre');
  await page.click('#formulaire [type=submit]');
  await aller(page, 'livres');
  const livre = await page.locator('.carte.livre', { hasText: 'Carton recu' }).evaluate((c) => [getComputedStyle(c).backgroundColor, !!c.querySelector('.quand svg'), getComputedStyle(c, '::before').backgroundImage.startsWith('linear-gradient')]);
  assert.deepStrictEqual(livre, [LIVRE[theme], true, true]);
  await controler(page, `${theme}, carton livré`);
  // La fiche reprend le carton et son ruban.
  await page.locator('.ouvrir').first().click();
  const tete = await page.locator('#detail .entete').evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e, '::before').backgroundImage.startsWith('linear-gradient'), e.classList.contains('livre')]);
  assert.deepStrictEqual(tete, [LIVRE[theme], true, true]);
  await controler(page, `${theme}, fiche en carton`);
  await page.click('#detail [aria-label=Retour]');
  await aller(page, 'encours');

  await page.setViewportSize({ width: 195, height: 422 });
  assert.strictEqual(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'débordement à 200 %');
  assert.deepStrictEqual(erreurs, []);
  assert.deepStrictEqual(dehors, [], 'aucune requête vers un autre serveur');
  await contexte.close();
}

// Les autres applis de la même adresse partagent localStorage : plein, il ne doit plus bloquer les colis.
async function stockagePlein(navigateur, url) {
  const contexte = await navigateur.newContext({ serviceWorkers: 'block' });
  const page = await contexte.newPage();
  await page.goto(url);
  await page.evaluate(() => {
    localStorage.setItem('am31.colis', JSON.stringify({ version: 1, colis: [{ id: 'vieux', nom: 'Ancien colis', creeLe: 1, majLe: 1, historique: [] }] }));
    let bloc = 'x'.repeat(1 << 20), i = 0;
    while (bloc.length) {
      try { localStorage.setItem(`gl_${i++}`, bloc); } catch { bloc = bloc.slice(0, bloc.length >> 1); }
    }
  });
  await page.reload();
  await page.locator('.carte', { hasText: 'Ancien colis' }).waitFor();
  assert.strictEqual(await page.evaluate(() => localStorage.getItem('am31.colis')), null, 'les anciens colis sont transférés puis libérés');
  await page.evaluate(() => { try { localStorage.setItem('gl_reste', 'x'.repeat(1 << 16)); } catch { /* plein */ } });
  const gros = Array.from({ length: 2000 }, (_, i) => ({ id: `g${i}`, nom: `Colis ${i}`, note: 'n'.repeat(400), creeLe: 2, majLe: 2, historique: [] }));
  await page.click('#ouvrir-reglages');
  // Les « Fréquentes » suivent un import : elles se recalculent sur les colis présents.
  const frequents = Array.from({ length: 3 }, (_, i) => ({ id: `f${i}`, nom: `Lettre ${i}`, categorie: 'courrier', creeLe: Date.now(), majLe: 3, historique: [] }));
  await page.setInputFiles('#fichier', { name: 'frequents.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, colis: frequents })) });
  await page.waitForFunction(() => /Import terminé/.test(document.querySelector('#message-reglages').textContent));
  await aller(page, 'encours');
  await page.click('.tuile >> nth=0');
  assert.strictEqual(await page.locator('#categories [data-categorie=courrier]').count(), 1, 'fréquentes après import');
  await page.click('#categories [data-fermer]');
  await page.click('#ouvrir-reglages');
  await page.setInputFiles('#fichier', { name: 'gros.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, colis: gros })) });
  await page.waitForFunction(() => document.querySelector('#message-reglages').textContent);
  assert.match(await page.textContent('#message-reglages'), /Import terminé : 2004/);
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('.carte').length === 2004);
  await contexte.close();
}

async function horsLigne(navigateur, serveur, url) {
  const page = await (await navigateur.newContext()).newPage();
  await page.goto(url);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const { installabilityErrors } = await (await page.context().newCDPSession(page)).send('Page.getInstallabilityErrors');
  assert.deepStrictEqual(installabilityErrors, []);
  // Une nouvelle version publiée se voit au rechargement suivant, malgré le cache HTTP.
  await page.reload();
  remplaces['/version.js'] = "window.VERSION = { commit: 'nouveau', date: 'x' };";
  await page.reload();
  assert.match(await page.textContent('#version'), /nouveau/, 'fichier périmé servi après une publication');
  serveur.close();
  serveur.closeAllConnections();
  // Un partage est servi par le cache : le texte partagé ne quitte pas le téléphone.
  await page.goto(`${url}?titre=Partage`);
  assert.strictEqual(await page.inputValue('#formulaire [name=nom]'), 'Partage');
  await page.click('#fiche [data-fermer]');
  await ajouter(page, { nom: 'Hors ligne' });
  // L'écriture est asynchrone : recharger dans la même milliseconde l'interromprait, ce qu'un doigt ne peut pas faire.
  await page.waitForFunction(async () => (await window.Stockage.lire() || '').includes('Hors ligne'));
  await page.reload();
  await page.locator('.carte', { hasText: 'Hors ligne' }).waitFor();
}

// Audit du 23/12/2026 : conservation des données, zoom fort, compte à rebours lu en mots, titre d'écran.
async function accessibilite(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 206, height: 450 } });
  await contexte.addInitScript(() => { navigator.storage.persist = () => { window.__garde = true; return Promise.resolve(true); }; });
  const page = await contexte.newPage();
  await page.goto(url);
  assert.ok(await page.evaluate(() => window.__garde === true), 'conservation des données demandée');
  const jour = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  await page.setInputFiles('#fichier', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ colis: [
    { id: 'z1', nom: 'Casque', transporteur: 'colissimo', statut: 'expedie', prevue: jour(18), numero: 'AB123456789' },
    { id: 'z2', nom: 'Livre', transporteur: 'amazon', statut: 'expedie', prevue: jour(-3) }] })) });
  await page.locator('#liste .carte').first().waitFor();
  const lus = await page.locator('#liste .carte .ligne-date .rebours').evaluateAll((l) => l.map((e) => e.getAttribute('role') + ' ' + e.getAttribute('aria-label')).sort());
  assert.deepStrictEqual(lus, ['img dans 18 jours', 'img en retard de 3 jours']);
  for (const [vue, titre] of [['livres', 'Livrés'], ['reglages', 'Réglages'], ['encours', 'En cours']]) {
    await page.click(`nav [data-vue=${vue}]`);
    assert.strictEqual(await page.locator('main h2#titre-vue').textContent(), titre);
  }
  assert.strictEqual(await page.evaluate(() => getComputedStyle(document.querySelector('header')).position), 'static', 'en-tête non accroché au zoom fort');
  assert.strictEqual(await page.locator('#liste .etat').first().evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && getComputedStyle(e).whiteSpace), 'normal', 'transporteur et statut entiers');
  await page.evaluate(() => { document.querySelector('#sauvegarde').hidden = false; document.querySelector('#sauvegarde-texte').textContent = 'Pas exporté depuis 30 jours'; });
  assert.ok(await page.locator('#sauvegarder').evaluate((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= b.parentElement.getBoundingClientRect().right), '« Exporter » tient dans le bandeau');
  await contexte.close();
}

// Écran large (PC, tablette, paysage) : la navigation devient un rail à gauche, « Ajouter » en tête.
async function rail(navigateur, url, theme) {
  for (const [width, height] of [[1024, 640], [844, 390]]) {
    const contexte = await navigateur.newContext({ viewport: { width, height }, colorScheme: theme });
    const page = await contexte.newPage();
    await page.goto(url);
    await ajouter(page, { nom: 'Casque' });
    const boite = (s) => page.locator(s).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { g: r.left, d: r.right, h: r.top, b: r.bottom, l: r.width, ht: r.height }; });
    const nav = await boite('nav'), plus = await boite('#ajouter'), onglet = await boite('nav [data-vue=encours]');
    const ou = `${theme}, rail ${width}x${height}`;
    assert.deepStrictEqual([nav.g, nav.h, nav.ht, nav.l < 120], [0, 0, height, true], `barre en colonne à gauche (${ou})`);
    assert.ok(plus.g >= 0 && plus.d <= nav.d && plus.b <= onglet.h && plus.l >= 48 && plus.ht >= 48, `« Ajouter » en tête du rail (${ou})`);
    assert.ok((await boite('main')).g >= nav.d && (await boite('header')).g >= nav.d, `le contenu ne passe pas sous le rail (${ou})`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `rien ne déborde (${ou})`);
    await controler(page, ou);
    await page.click('#ajouter');
    assert.ok(await page.locator('#ajout').evaluate((d) => d.open), `« Ajouter » répond (${ou})`);
    await contexte.close();
  }
}

// La pastille est au même endroit et de la même largeur, quels que soient la date et le délai.
async function alignement(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();
  await page.goto(url);
  const jour = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  await page.setInputFiles('#fichier', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ colis:
    [3, 36, 100].map((n) => ({ id: 'p' + n, nom: 'Colis ' + n, transporteur: 'colissimo', statut: 'commande', prevue: jour(n) })) })) });
  await page.locator('#liste .carte').first().waitFor();
  // Les quatre affichages : la pastille commence et finit au même endroit dans chaque carte.
  for (let i = 0; i < 4; i++) {
    const nom = await page.getAttribute('#affichage', 'aria-label');
    const places = await page.locator('#liste .carte').evaluateAll((l) => l.map((c) => {
      const r = [...c.querySelectorAll('.rebours')].find((x) => x.getClientRects().length).getBoundingClientRect(), k = c.getBoundingClientRect();
      return `${Math.round(r.left - k.left)}-${Math.round(r.right - k.left)}`;
    }));
    assert.deepStrictEqual([places.length, new Set(places).size], [3, 1], `pastilles non alignées (${nom}) : ${places}`);
    await page.click('#affichage');
  }
  await contexte.close();
}

// La fiche : deux onglets, et la note sous les numéros dans « Infos ».
async function fiches(navigateur, url) {
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const page = await contexte.newPage();
  await page.goto(url);
  await page.setInputFiles('#fichier', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ colis:
    [{ id: 'f1', nom: 'Sac', transporteur: 'amazon', statut: 'commande', commande: '404-0000000-0000000', note: 'Ma note' }] })) });
  await page.locator('#liste .ouvrir').first().click();
  assert.deepStrictEqual(await page.locator('#detail [role=tab]').allTextContents(), ['Suivi', 'Infos'], 'onglets de la fiche');
  await page.click('#onglet-infos');
  assert.deepStrictEqual(await page.locator('#panneau > *').evaluateAll((l) => [l.length > 1, l[l.length - 1].textContent]), [true, 'Ma note'], 'note en bas de Infos');
  // Nom court : pas de ligne vide avant le transporteur. Colis livré : la date passe à droite.
  await page.click('#onglet-suivi');
  await cocherEtape(page, 4);
  assert.deepStrictEqual(await page.locator('#detail .entete').evaluate((c) => {
    const r = (q) => c.querySelector(q).getBoundingClientRect();
    return [r('.etat').top - r('.titre').bottom < 8, c.getBoundingClientRect().right - r('.quand').right < 32, r('.quand').left - c.getBoundingClientRect().left > 100];
  }), [true, true, true], 'en-tête d\'un colis livré');
  await contexte.close();
}

(async () => {
  const serveur = await servir();
  const url = `http://localhost:${serveur.address().port}/`;
  const navigateur = await chromium.launch();
  try {
    await suiviDansLaFiche(navigateur, url);
    await plusieursColis(navigateur, url);
    await cadrage(navigateur, url);
    await listeVide(navigateur, url);
    await panneau(navigateur, url);
    await iconeCarton(navigateur, url);
    await barre(navigateur, url);
    await repli(navigateur, url);
    await intertitres(navigateur, url);
    await fleches(navigateur, url);
    await etapesCochables(navigateur, url);
    for (const theme of ['light', 'dark']) await parcours(navigateur, url, theme);
    await stockagePlein(navigateur, url);
    await accessibilite(navigateur, url);
    await alignement(navigateur, url);
    await fiches(navigateur, url);
    for (const theme of ['light', 'dark']) await rail(navigateur, url, theme);
    await horsLigne(navigateur, serveur, url);
    console.log('Contrôles navigateur : tout est passé.');
  } catch (e) {
    console.error(e.message, (e.stack || '').split('\n').filter((l) => l.includes('ui.js:')).join(' '));
    process.exitCode = 1;
  } finally {
    await navigateur.close();
    serveur.close();
  }
})();
