const CACHE_NAME = 'perfect-ayah-cache-v6';
const PRECACHE_URLS = [
  '/manifest.json',
  '/favicon.png',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((cacheName) => {
            // Preserve Tilawa's "tilawa-models" Cache API bucket; only prune old app caches.
            if (cacheName.startsWith('perfect-ayah-cache-') && cacheName !== CACHE_NAME) {
              return caches.delete(cacheName);
            }
            return Promise.resolve(false);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (/\.(onnx|wasm|bin)(\?|$)/i.test(url.pathname)) return;

  // Always revalidate HTML navigations; fetch via URL string to avoid navigate-Request TypeError.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, clone));
          }
          return response;
        })
        .catch(() =>
          caches
            .match(url.pathname)
            .then((cached) => cached || caches.match(event.request, { ignoreSearch: true }))
            .then((cached) => cached || caches.match('/'))
        )
    );
    return;
  }

  // Cache-first for immutable hashed bundles, Quran text files, recitation metadata, fonts, and bundled assets
  if (
    url.pathname.startsWith('/_expo/static/') ||
    url.pathname.startsWith('/quran-text/') ||
    url.pathname.startsWith('/recitations/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.startsWith('/assets/')
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Network-first with cache fallback for runtime bundles, manifest, and icons
  event.respondWith(
    fetch(event.request.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        if (response && !response.ok && response.status >= 500) {
          return caches.match(event.request).then((cached) => cached || response);
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
