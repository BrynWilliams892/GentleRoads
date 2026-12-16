// Gentle Roads offline support: keep a copy of the page so it opens with no signal,
// and quietly pick up a newer version when there is one.
const CACHE = 'gentle-roads-v5';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = req.mode === 'navigate' ? './' : req;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key);
    const tag = r => r ? (r.headers.get('etag') || r.headers.get('last-modified') || r.headers.get('content-length')) : null;
    const fresh = fetch(req, { cache: 'no-cache' }).then(async r => {
      if (r && r.status === 200) {
        const changed = hit && req.mode === 'navigate' && tag(hit) !== tag(r);
        await c.put(key, r.clone());
        // a newer page has been saved: tell the open page so it can offer to reload
        if (changed) (await self.clients.matchAll({ type: 'window' })).forEach(w => w.postMessage('gentle-roads-updated'));
      }
      return r;
    }).catch(() => null);
    if (hit) { e.waitUntil(fresh); return hit; }
    return (await fresh) || new Response('Offline, and this page has not been saved yet.', { status: 503 });
  }));
});
