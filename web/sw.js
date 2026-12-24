/* 一度開けばオフラインでも動く。つながるときは常に新しい方を使う */
const C = 'web-watch-1';
const FILES = ['./', 'manifest.webmanifest', 'css/fonts.css', 'css/app.css', 'js/lib.js', 'js/digital.js', 'js/analog.js', 'js/app.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['outfit-600', 'barlow-condensed-500', 'barlow-condensed-700', 'nixie-one-400', 'anton-400', 'bodoni-moda-500', 'jost-400', 'jost-600', 'shippori-mincho-600', 'zen-kaku-gothic-new-700'].map((f) => `fonts/${f}.woff2`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('web-watch-') && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then((c) => c.put(e.request, k))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
