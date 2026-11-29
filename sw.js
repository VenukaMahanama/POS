/* POS - sw.js: lets the browser offer "Install app".
   It does NOT cache anything on purpose, so you always get the newest POS files and live data. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
