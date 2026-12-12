/* ME Learning service worker.
   Goal: make the academy installable and usable offline, without ever serving a stale app for long.
   - The HTML shell is network-first: a new deploy shows up on the next load, and the cached copy is
     only used when the network fails.
   - Same-origin static files are cache-first, so icons and the shell survive a dead connection.
   - Third-party requests (Tailwind CDN, Google Fonts, YouTube) are never intercepted. */

const CACHE = 'me-learning-v3';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './media/img-50d61186b9c7.jpg',
  './media/img-893577fb8fce.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  const isShell = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');

  /* The app itself is stale-while-revalidate: a launch paints from the cached shell at once and the
     new build is fetched in the background, so a phone on a weak connection never waits for 1.1 MB it
     already has. The update card in the app announces the build that arrived. */
  if (isShell) {
    const cachePromise = caches.open(CACHE);
    const networkPromise = fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        cachePromise.then((c) => c.put('./index.html', copy)).catch(() => undefined);
      }
      return res;
    }).catch(() => null);
    event.waitUntil(networkPromise);
    event.respondWith((async () => {
      const cache = await cachePromise;
      const cached = await cache.match('./index.html');
      if (cached) return cached;
      const fresh = await networkPromise;
      return fresh || (await caches.match('./index.html')) || (await caches.match('./'));
    })());
    return;
  }

  /* The version file decides whether the app offers an update, so it must never come from the cache
     while the network is up. */
  if (url.pathname.endsWith('/app-version.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
        }
        return res;
      });
    })
  );
});
