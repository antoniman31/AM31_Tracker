// Contrôle des fixtures : le dépôt est public, aucune donnée personnelle ne doit y entrer.
// Limites assumées : ce test attrape les adresses mail et les téléphones, pas un nom,
// une adresse postale ou un n° de commande réel : ceux-là restent à relire à la main.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, 'fixtures');
// Domaines autorisés : adresses publiques d'expéditeurs et domaines factices.
const DOMAINES_OK = ['amazon.fr', 'chronopost.fr', 'pickup.fr', 'mondialrelay.fr', 'paack.co',
  'fedex.com', 'fnac.com', 'aliexpress.com', 'ebay.fr', 'ebay.com', 'example.com', 'example.org'];

function fichiers(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

test('aucune fixture ne contient d\'adresse mail hors domaines autorisés', () => {
  for (const f of fichiers(RACINE)) {
    const texte = fs.readFileSync(f, 'utf8');
    for (const [adresse] of texte.matchAll(/[\w.+-]+@([\w-]+\.)+[a-z]{2,}/gi)) {
      const domaine = adresse.split('@')[1].toLowerCase();
      const ok = DOMAINES_OK.some((d) => domaine === d || domaine.endsWith('.' + d));
      assert.ok(ok, `${path.relative(RACINE, f)} : adresse mail non autorisée (${adresse})`);
    }
  }
});

test('aucune fixture ne contient de numéro de téléphone', () => {
  const tel = /(?:\+33|0033|\b0)\s?[1-9](?:[\s.-]?\d{2}){4}\b/;
  for (const f of fichiers(RACINE)) {
    const texte = fs.readFileSync(f, 'utf8');
    assert.ok(!tel.test(texte), `${path.relative(RACINE, f)} : numéro de téléphone détecté`);
  }
});
