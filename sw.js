// Service worker : met l'application en cache pour qu'elle fonctionne sans connexion.
// Change VERSION à chaque mise à jour pour que les téléphones récupèrent les nouveaux fichiers
// (et APP_VERSION dans js/version.js, affichée en bas de « Réglages et infos »).
const VERSION = 'v1.26.0';
const CACHE = `dnd-companion-${VERSION}`;
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/main.js',
  'js/backup.js',
  'js/data.js',
  'js/rules.js',
  'js/store.js',
  'js/ui.js',
  'js/views/list.js',
  'js/views/create.js',
  'js/views/sheet.js',
  'js/views/levelup.js',
  'js/views/history.js',
  'js/views/about.js',
  'js/views/library.js',
  'js/art.js',
  'fonts/cinzel-latin-700-normal.woff2',
  'fonts/cinzel-decorative-latin-700-normal.woff2',
  'fonts/alegreya-latin-400-normal.woff2',
  'fonts/alegreya-latin-700-normal.woff2',
  'fonts/alegreya-latin-400-italic.woff2',
  'js/library.js',
  'js/importer.js',
  'js/subclassPicker.js',
  'js/filters.js',
  'js/actions.js',
  'js/gear.js',
  'js/granted.js',
  'js/wildshape.js',
  'js/items.js',
  'js/mjcard.js',
  'js/lib/qrcode.mjs',
  'js/version.js',
  'data/srd-2014.json',
  'data/srd-2014-fr.json',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' : télécharge vraiment les fichiers, sans reprendre une ancienne copie du navigateur
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dnd-companion-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Fichiers de l'application : d'abord le cache (rapide, hors connexion).
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    // seulement notre cache : l'app MJ (dossier mj/) a le sien, avec sa propre version des fichiers communs
    caches.open(CACHE).then((cache) => cache.match(event.request, { ignoreSearch: true })).then((hit) => hit || fetch(event.request)),
  );
});
