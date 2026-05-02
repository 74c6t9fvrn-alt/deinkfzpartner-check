// Service Worker für DeinKFZPartner Check
// Minimaler Cache — App-Shell offline-fähig.
// API-Aufrufe (Claude) werden nicht gecached (immer frisch).

const CACHE_NAME = 'dkp-check-v1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(c => c.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  // API niemals cachen
  if (request.url.includes('/api/')) return;
  // GET-Requests: cache-first für App-Shell
  if (request.method !== 'GET') return;

  e.respondWith(
    caches.match(request).then(cached =>
      cached || fetch(request).then(res => {
        // Erfolgreiche HTML/JS/CSS auch cachen
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(request, clone));
        }
        return res;
      }).catch(() => caches.match('/index.html'))
    )
  );
});
