// Guarda o app no aparelho para abrir sem internet. Ao publicar mudanças, troque a versão.
const PREFIX = 'cacador-';
const CACHE = `${PREFIX}v1`;
const FILES = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/core.js', 'js/store.js',
  'fonts/rajdhani-latin-500-normal.woff2', 'fonts/rajdhani-latin-700-normal.woff2',
  'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  const fresh = FILES.map((f) => new Request(f, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(fresh)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(e.request, { ignoreSearch: true }))
    .then((hit) => hit ?? fetch(e.request)));
});
