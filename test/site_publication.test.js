// La version affichée est écrite à la publication : rien à penser à la main, et jamais de numéro périmé dans le dépôt.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const racine = path.join(__dirname, '..');
const git = (...a) => execFileSync('git', a, { cwd: racine, encoding: 'utf8' });

test('version.js : absent du dépôt, généré avec le commit court et l\'heure de Paris', () => {
  assert.strictEqual(git('ls-files', 'docs/version.js'), '');
  const copie = fs.mkdtempSync(path.join(os.tmpdir(), 'am31-'));
  fs.mkdirSync(path.join(copie, 'docs'));
  fs.mkdirSync(path.join(copie, 'outils'));
  fs.copyFileSync(path.join(racine, 'outils/version.sh'), path.join(copie, 'outils/version.sh'));
  execFileSync('sh', [path.join(copie, 'outils/version.sh')], { env: { ...process.env, GIT_DIR: path.resolve(racine, git('rev-parse', '--git-dir').trim()) } });
  assert.match(fs.readFileSync(path.join(copie, 'docs/version.js'), 'utf8'), /commit: '[0-9a-f]{7}', date: '\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}'/);
  fs.rmSync(copie, { recursive: true });
});

test('publication : seulement depuis main, après les contrôles rapides et navigateur', () => {
  const ci = fs.readFileSync(path.join(racine, '.github/workflows/ci.yml'), 'utf8');
  const publier = ci.slice(ci.indexOf('\n  publier:'));
  assert.ok(ci.includes('\n  publier:'), 'job de publication absent');
  assert.match(publier, /needs: \[rapide, lourd\]/);
  assert.match(publier, /if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/);
  assert.ok(publier.indexOf('sh outils/version.sh') > 0 && publier.indexOf('sh outils/version.sh') < publier.indexOf('upload-pages-artifact'));
});
