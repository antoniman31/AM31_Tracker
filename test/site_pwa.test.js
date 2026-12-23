const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const docs = path.join(__dirname, '..', 'docs');
const lis = (f) => fs.readFileSync(path.join(docs, f), 'utf8');

test('hors ligne : tout ce que la page charge est mis en cache par le service worker', () => {
  const sw = lis('sw.js');
  // Les liens <a> mènent ailleurs : seuls link, script et img sont chargés par la page.
  const charges = [...lis('index.html').matchAll(/<(?:link|script|img)\b[^>]*?(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(charges.length > 4);
  for (const f of charges.concat('index.html')) {
    assert.ok(sw.includes(`'${f}'`), `${f} absent du cache`);
    assert.ok(fs.existsSync(path.join(docs, f)), `${f} introuvable`);
  }
});

test('manifeste : installable, et chaque icône a la taille annoncée', () => {
  const m = JSON.parse(lis('manifest.webmanifest'));
  assert.strictEqual(m.display, 'standalone');
  assert.ok(m.name && m.start_url);
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) {
    const png = fs.readFileSync(path.join(docs, i.src));
    assert.strictEqual(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, i.sizes);
  }
});

test('logo AM.31 : les trois masques existent et sont gardés hors ligne', () => {
  const css = lis('style.css'), sw = lis('sw.js');
  for (const c of ['contour', 'remplissage', 'reflets']) {
    const f = `logo/am31-masque-${c}.png`;
    assert.ok(css.includes(f), `${f} non utilisé`);
    assert.ok(sw.includes(`'${f}'`), `${f} absent du cache`);
    assert.ok(fs.existsSync(path.join(docs, f)), `${f} introuvable`);
  }
});

test('l\'appli s\'appelle AM31_Tracker partout où son nom s\'affiche', () => {
  const lire = (f) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8');
  const m = JSON.parse(lire('docs/manifest.webmanifest'));
  assert.deepStrictEqual([m.name, m.short_name], ['AM31_Tracker', 'AM31_Tracker']);
  assert.match(lire('docs/index.html'), /<title>AM31_Tracker<\/title>/);
  assert.match(lire('docs/colis.js'), /PRODID:-\/\/AM31_Tracker\/\//);
  assert.match(lire('apps-script/Sheet.js'), /SpreadsheetApp\.create\('AM31_Tracker'\)/);
});
