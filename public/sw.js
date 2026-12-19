// Minimal service worker: enables "Add to Home Screen" / installability.
// Network-first for pages so people always see the latest UI after an
// update; cache-first for static assets (icons etc.) since those rarely
// change and benefit most from being instant. Deliberately never caches
// API responses — movies/ratings must always come from the network live.
const CACHE_PREFIX = 'cozy-movie-roulette-shell-';
const CACHE_NAME = CACHE_PREFIX + 'public-v3';
const SHELL_URLS = ['/', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (request.headers.has('RSC') || url.searchParams.has('_rsc')) return;
  if (request.mode === 'navigate' || url.pathname === '/manifest.json') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok && !response.redirected) await cache.put(request, response.clone()).catch(() => {});
        return response;
      } catch {
        return await cache.match(request) || (request.mode === 'navigate' && await cache.match('/')) || Response.error();
      }
    })());
    return;
  }
  if (!url.pathname.startsWith('/_next/static/') && !url.pathname.startsWith('/icons/')) return;

  // Static assets: cache-first, filling the cache in the background.
  event.respondWith(
    caches.match(request, { cacheName: CACHE_NAME }).then(
      (cached) =>
        cached ||
        fetch(request).then(async response => {
          if (response.ok) {
            const copy = response.clone();
            await caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
    )
  );
});
