// Règles communes vérifiables sans navigateur : jetons de taille dans la feuille de style, erreurs en une phrase.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const lire = (f) => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');

test('tailles, espacements et couleurs : écrits dans les jetons seulement', () => {
  const css = lire('style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/:root[^{]*\{[^}]*\}/g, '');
  // Exceptions : épaisseurs de trait (border, outline, box-shadow), 1px (texte réservé aux lecteurs d'écran) et colonnes de grille.
  const tailles = css.match(/(?<![\w-])(font-size|padding|margin|gap|column-gap|border-radius|width|height|min-width|min-height|max-width|max-height|top|right|bottom|left)(-(top|right|bottom|left|inline|block))?:[^;}]*/g)
    .filter((d) => /(?<![\w.-])(?!1px)-?\d*\.?\d+(px|rem)/.test(d));
  assert.deepStrictEqual(tailles, []);
  assert.deepStrictEqual(css.match(/#[0-9a-fA-F]{6}\b|rgba?\([^)]*\)/g), null);
});

test('messages d\'erreur : une seule phrase', () => {
  const textes = [];
  for (const f of ['app.js', 'colis.js']) {
    for (const m of lire(f).matchAll(/(?:Error\(|dire\('#[\w-]+', (?:t \? '' : )?)'((?:[^'\\]|\\.)+)'/g)) textes.push(m[1]);
  }
  assert.ok(textes.length > 20, 'messages non trouvés');
  assert.deepStrictEqual(textes.filter((t) => /[.!?] +[A-ZÀÉ]/.test(t.replace(/AM\.31/g, ''))), []);
});
