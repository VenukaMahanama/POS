/* POS - sw.js: makes the POS installable as an app and lets it open without internet.
   - Only the POS's own files (this site) are handled. Data from Google (the backend) is never cached.
   - Network first: when online you always get the newest files; the saved copy is used only when offline. */
const CACHE = 'pos-app-v1';
// Saved on the first visit, so the POS can open without internet straight away. (Add new files here.)
const SHELL = ['./', 'index.html', 'manifest.json', 'css/style.css', 'css/pos-theme.css', 'js/config.js', 'js/core.js', 'js/receipt.js',
  'js/dashboard.js', 'js/payments.js', 'js/pos.js', 'js/products.js', 'js/suppliers.js', 'js/sales.js', 'js/customers.js', 'js/reports.js',
  'js/settings.js', 'js/weborders.js', 'js/quotes.js', 'js/ui.js', 'js/apple.js', 'js/fx.js', 'js/offline.js', 'js/main.js', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => fetch(u, { cache: 'no-cache' }).then(r => r.ok && c.put(u, r)).catch(() => {})))));
});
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
