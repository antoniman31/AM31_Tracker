// Réseau d'abord : une mise à jour publiée s'applique dès qu'on est en ligne ; le cache ne sert que hors ligne.
var CACHE = 'am31-v1';
var FICHIERS = ['./', 'index.html', 'style.css', 'version.js', 'icones.js', 'colis.js', 'app.js',
  'manifest.webmanifest', 'logo/am31-masque-contour.png', 'logo/am31-masque-remplissage.png', 'logo/am31-masque-reflets.png',
  'icone-192.png', 'icone-512.png', 'icone-maskable-512.png'];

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
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) {
      var copie = r.clone();
      e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(e.request, copie); }));
    }
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || Response.error(); });
  }));
});
