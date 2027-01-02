// Lets Hetk be installed on a phone and open without a connection.
// The network always comes first, so nobody is left on old events; the last copy is used only offline.
const CACHE = 'hetk-3';
const FILES = ['./', 'css/app.css', 'css/skyline.svg', 'js/app.js', 'js/i18n.js', 'js/config.js', 'js/core.js', 'js/map.js', 'js/covers.js', 'js/icons.js', 'events.json', 'venues.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hetk-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const {request: q} = e;
  if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  // A shared event page only leads on to the app, so offline we go there directly.
  const event = q.mode === 'navigate' && new URL(q.url).pathname.match(/^(.*\/)(?:e|et)\/([\w-]+)\/?$/);
  if (event) return e.respondWith(fetch(q).catch(() => Response.redirect(`${event[1]}#e-${event[2]}`)));
  e.respondWith(fetch(q).then(r => {
    if (r.ok && r.status === 200){ const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(q, copy)).catch(() => {})); }
    return r;
  }).catch(async () => await caches.match(q, {ignoreSearch:true}) || (q.mode === 'navigate' && await caches.match('./')) || Response.error()));
});
