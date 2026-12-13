/* SokeriPlate service worker — app shell offline cache. No meal data ever leaves the browser. */
// Stamped by the Vite build with a hash of dist/, so a new build is always a new
// cache instead of a number someone has to remember to bump.
const CACHE = 'sokeriplate-shell-__BUILD_HASH__';
const BASE = new URL(self.registration.scope).pathname;
const SHELL = [
  BASE,
  `${BASE}index.html`,
  `${BASE}manifest.webmanifest`,
  `${BASE}icons/icon.svg`,
  `${BASE}icons/icon-maskable.svg`,
  `${BASE}icons/icon-192.png`,
  `${BASE}icons/icon-512.png`,
  `${BASE}icons/icon-maskable-512.png`,
  `${BASE}icons/apple-touch-icon.png`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // The first page load happens before this worker controls the page, so
      // collect its hashed JS/CSS from index.html instead of waiting for a
      // later fetch. Without this, a cold offline load has HTML but no app.
      let html = '';
      try {
        const response = await fetch(`${BASE}index.html`, { cache: 'no-store' });
        if (response.ok) html = await response.text();
      } catch {
        /* offline install can still cache the shell */
      }
      const urls = new Set(SHELL);
      for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
        const value = match[1];
        if (!/\.(?:js|css|woff2?|svg|png|json)(?:\?|$)/.test(value)) continue;
        try {
          urls.add(new URL(value, `${self.location.origin}${BASE}`).href);
        } catch {
          /* ignore malformed asset URLs */
        }
      }
      for (const cssUrl of [...urls].filter((url) => url.endsWith('.css'))) {
        try {
          const response = await fetch(cssUrl, { cache: 'no-store' });
          if (!response.ok) continue;
          const css = await response.text();
          for (const match of css.matchAll(/url\(([^)]+)\)/g)) {
            const value = match[1].replace(/["']/g, '').trim();
            if (!value || value.startsWith('data:')) continue;
            try {
              urls.add(new URL(value, cssUrl).href);
            } catch {
              /* ignore malformed font URLs */
            }
          }
        } catch {
          /* the app still works with fallback fonts */
        }
      }
      await Promise.all(
        [...urls].map(async (url) => {
          try {
            await cache.add(url);
          } catch {
            /* one missing optional font must not break the shell */
          }
        }),
      );
    })().catch(() => undefined),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('sokeriplate-shell-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(`${BASE}index.html`, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() =>
          caches
            .match(`${BASE}index.html`)
            .then((cached) => cached || caches.match(BASE))
            .then((cached) => cached || new Response('You are offline and the cache is not ready.', { status: 503 })),
        ),
    );
    return;
  }

  const matchCached = async (input) => {
    let cached = await caches.match(input, { ignoreSearch: true, ignoreVary: true });
    if (cached) return cached;
    // Some browsers include Vary/mode details that differ between the install
    // request and the page request. Fall back to the cached pathname.
    const cache = await caches.open(CACHE);
    const path = new URL(request.url).pathname;
    const key = (await cache.keys()).find((item) => new URL(item.url).pathname === path);
    return key ? cache.match(key, { ignoreVary: true }) : undefined;
  };

  event.respondWith(
    matchCached(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => cached || new Response('', { status: 504 }));
      return cached || network;
    }),
  );
});
