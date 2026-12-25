// Brawl Amped: 3D Arena — Fast Cache-First Static Asset Service Worker
const CACHE_NAME = 'brawl-amped-v10-assets';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for immutable art, 3D models, audio, icons, and hashed Vite chunks
  const isImmutable =
    url.pathname.startsWith('/art/') ||
    url.pathname.startsWith('/models/') && url.pathname.endsWith('.glb') ||
    url.pathname.startsWith('/audio/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/assets/');

  if (isImmutable) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
        })
      )
    );
  }
});
