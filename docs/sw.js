// Réseau d'abord : une mise à jour publiée s'applique dès qu'on est en ligne ; le cache ne sert que hors ligne.
var CACHE = 'am31-v4';
var FICHIERS = ['./', 'index.html', 'style.css', 'version.js', 'icones.js', 'colis.js', 'mail/dates.js', 'mail/parsers/amazon.js', 'stockage.js', 'app.js',
  'manifest.webmanifest', 'logo/am31-masque-contour.png', 'logo/am31-masque-remplissage.png', 'logo/am31-masque-reflets.png',
  'icone-192.png', 'icone-512.png', 'icone-maskable-512.png',
  'polices/courier-prime-latin-700-normal.woff2'];

self.addEventListener('install', function (e) {
  // cache: 'reload' évite de figer une copie périmée du cache HTTP du navigateur.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (noms) {
    return Promise.all(noms.filter(function (n) { return n.indexOf('am31-') === 0 && n !== CACHE; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  // « Partager vers AM31 » met le texte du mail dans l'adresse : elle ne doit jamais partir vers le serveur.
  if (e.request.mode === 'navigate' && new URL(e.request.url).search) {
    e.respondWith(caches.match('index.html').then(function (r) { return r || Response.error(); }));
    return;
  }
  // « no-cache » oblige à redemander au serveur : sans lui, le navigateur ressert 10 minutes les anciens
  // fichiers et mélange deux versions de l'appli.
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(function (r) {
    if (!r.ok) return r;
    var copie = r.clone();
    e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(e.request, copie); }));
    // La page garderait sinon le fichier en mémoire pendant les 10 minutes annoncées par le serveur.
    var entetes = new Headers(r.headers);
    entetes.set('cache-control', 'no-cache');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: entetes });
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || Response.error(); });
  }));
});
