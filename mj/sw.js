// Service worker de l'app MJ : met l'application en cache pour qu'elle fonctionne sans connexion.
// Change VERSION (et MJ_VERSION dans mj/js/version.js) à chaque mise à jour de l'app MJ
// OU d'un fichier commun (../js, ../css, ../data) : les deux applis ont chacune leur copie.
const VERSION = 'v1.16.0';
const CACHE = `dnd-mj-${VERSION}`;
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'mj.css',
  'js/main.js',
  'js/version.js',
  'js/store.js',
  'js/fight.js',
  'js/monsters.js',
  'js/reference.js',
  'js/nav.js',
  'js/swipe.js',
  'js/picker.js',
  'js/caps.js',
  'js/import.js',
  'js/adapt.js', 'js/facts.js', 'js/multi.js',
  'js/lib/jsQR.js',
  'js/views/combat.js',
  'js/views/creature.js',
  'js/views/journal.js',
  'js/views/zone.js',
  'js/views/stats.js',
  'js/views/encounter.js',
  'js/views/group.js',
  'js/views/scan.js',
  'js/views/bestiary.js',
  'js/views/monster.js',
  'js/views/import.js',
  'js/views/rules.js',
  'js/views/about.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  // fichiers communs avec l'app joueur
  '../css/style.css',
  '../js/data.js',
  '../js/rules.js',
  '../js/store.js',
  '../js/ui.js',
  '../js/art.js',
  '../js/library.js',
  '../js/filters.js',
  '../js/gear.js',
  '../js/items.js',
  '../js/mjcard.js',
  '../data/srd-2014.json',
  '../data/srd-2014-fr.json',
  '../data/monsters.json',
  '../data/monsters-extra.json',
  '../fonts/cinzel-latin-700-normal.woff2',
  '../fonts/cinzel-decorative-latin-700-normal.woff2',
  '../fonts/alegreya-latin-400-normal.woff2',
  '../fonts/alegreya-latin-700-normal.woff2',
  '../fonts/alegreya-latin-400-italic.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dnd-mj-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Texte envoyé par le menu Partager du téléphone : gardé sur l'appareil le temps d'ouvrir l'écran d'import
  if (event.request.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/mj/partage')) {
    event.respondWith((async () => {
      const f = await event.request.formData();
      const cache = await caches.open('mj-partage');
      await cache.put('partage', Response.json(Object.fromEntries(['title', 'text', 'url'].map((k) => [k, String(f.get(k) || '')]))));
      return Response.redirect('./#/monstre/importer', 303);
    })());
    return;
  }
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(event.request, { ignoreSearch: true })).then((hit) => hit || fetch(event.request)),
  );
});
