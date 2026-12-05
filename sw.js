/* POS - sw.js: makes the POS installable as an app and lets it open without internet.
   - Only the POS's own files (this site) are handled. Data from Google (the backend) is never cached.
   - Network first: when online you always get the newest files; the saved copy is used only when offline. */
const CACHE = 'pos-app-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('pos-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // backend, CDNs: browser handles them as usual
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })
    .then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html', { ignoreSearch: true }) : undefined))
    .then(hit => hit || new Response('Offline', { status: 503, statusText: 'Offline' }))));
});
