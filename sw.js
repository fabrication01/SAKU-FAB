const CACHE_NAME = 'saku-fabrikasi-pwa-v15';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.png'
];

const EXTERNAL_ASSETS = [
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://cdn.jsdelivr.net/npm/sweetalert2@11.14.5/dist/sweetalert2.all.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(url, { cache: 'reload' })
            .then((res) => { if (res && res.ok) return cache.put(url, res); })
            .catch(() => {})
        )
      );
      await Promise.allSettled(
        EXTERNAL_ASSETS.map((url) =>
          fetch(url)
            .then((res) => { if (res && (res.ok || res.type === 'opaque')) return cache.put(url, res); })
            .catch(() => {})
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = req.url;

  if (url.includes('script.google.com') || url.includes('script.googleusercontent.com')) {
    event.respondWith(fetch(req));
    return;
  }

  // Saat ikon aplikasi dibuka dari layar HP, langsung muat halaman dari cache lokal
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((cachedPage) => {
        if (cachedPage) {
          fetch(req).then((netRes) => {
            if (netRes && netRes.ok) {
              caches.open(CACHE_NAME).then((c) => c.put('./index.html', netRes));
            }
          }).catch(() => {});
          return cachedPage;
        }
        return fetch(req).catch(() => caches.match('./'));
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((networkRes) => {
          if (networkRes && (networkRes.status === 200 || networkRes.type === 'opaque')) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => new Response('', { status: 408, statusText: 'Offline' }));
    })
  );
});
