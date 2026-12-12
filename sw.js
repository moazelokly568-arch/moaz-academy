/* ME Learning service worker.
   Goal: make the academy installable and usable offline, fast to reopen, and never stuck on an old build.
   - A normal launch paints from the cached shell at once and revalidates in the background.
   - A launch carrying ?refresh=1 (the app's update path) is network-first and replaces the cached
     shell, so «تحديث الآن» really does move the device forward.
   - The cache name carries the published build id, so a new deploy can never be served from an old
     cache, and the old caches are deleted on activate.
   - Same-origin static files are cache-first, so icons and the shell survive a dead connection.
   - Third-party requests (Tailwind CDN, Google Fonts, YouTube) are never intercepted. */

const CACHE_PREFIX = 'me-learning-';
let CACHE = CACHE_PREFIX + 'boot';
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

/* The published build id names the cache, so a new deploy always starts from an empty one. */
async function currentCacheName() {
  let ver = '';
  try {
    const res = await fetch('./app-version.json?ts=' + Date.now(), { cache: 'no-store' });
    const j = await res.json();
    ver = String((j && j.web) || '').replace(/[^0-9A-Za-z]/g, '');
  } catch (e) {}
  return CACHE_PREFIX + (ver || 'boot');
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    CACHE = await currentCacheName();
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL).catch(() => undefined);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    if (CACHE === CACHE_PREFIX + 'boot') CACHE = await currentCacheName();
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((k) => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE)
      .map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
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
  /* The app's update path: fetch the real file, replace the cached shell with it, and only fall back
     to the cache if the network is down. Without this the button reloads into the same old build. */
  if (isShell && url.searchParams.has('refresh')) {
    event.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok) {
          const cache = await caches.open(CACHE);
          cache.put('./index.html', res.clone()).catch(() => undefined);
        }
        return res;
      } catch (e) {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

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
