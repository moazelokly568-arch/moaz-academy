/* ME Learning service worker.
   Goal: make the academy installable and usable offline, fast to reopen, and never stuck on an old build.
   - The app shell paints from the cache at once and revalidates in the background. Waiting on the
     network before painting made every open sit on a blank page on a slow connection, which is what
     a student reads as the app hanging. A deploy is still picked up: the worker file changes with
     the build id, the new worker takes over, and the page reloads once on controllerchange.
   - A launch carrying ?refresh=1 (the app's update path) is network-first and replaces the cached
     shell, so «تحديث الآن» really does move the device forward.
   - The cache name carries the published build id, so a new deploy can never be served from an old
     cache, and the old caches are deleted on activate.
   - Same-origin static files are cache-first, so icons and the shell survive a dead connection.
   - Third-party requests (Tailwind CDN, Google Fonts, YouTube) are never intercepted. */

/* Bump BUILD with every publish. It names the cache, so a new deploy can never be answered from the
   previous build's cache, and the old cache is deleted on activate. */
const BUILD = '2027-01-01T16:05';
const CACHE_PREFIX = 'me-learning-';
let CACHE = CACHE_PREFIX + BUILD.replace(/[^0-9A-Za-z]/g, '');
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './tailwind.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './media/img-50d61186b9c7.jpg',
  './media/img-893577fb8fce.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    /* Build the new cache beside the old one, then promote it only if the document really landed.
       A half-filled cache that takes over leaves the phone with no shell at all: a black screen that
       never recovers, which is worse than staying one build behind. */
    const staging = CACHE + '-staging';
    try { await caches.delete(staging); } catch (e) {}
    const cache = await caches.open(staging);
    for (const url of SHELL) {
      try { await cache.add(url); } catch (e) {}
    }
    let haveShell = false;
    try { haveShell = !!(await cache.match('./index.html')); } catch (e) {}
    if (!haveShell) {
      try { await caches.delete(staging); } catch (e) {}
      /* No skipWaiting: the previous worker keeps the device working. */
      return;
    }
    try { await caches.delete(CACHE); } catch (e) {}
    const finalCache = await caches.open(CACHE);
    for (const req of await cache.keys()) {
      try { const res = await cache.match(req); if (res) await finalCache.put(req, res); } catch (e) {}
    }
    try { await caches.delete(staging); } catch (e) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    /* Only drop older caches when this build really has a shell to serve. Deleting them after a
       half-finished install would leave the phone with nothing to open. */
    let haveShell = false;
    try { const c = await caches.open(CACHE); haveShell = !!(await c.match('./index.html')); } catch (e) {}
    if (haveShell) {
      const keys = await caches.keys();
      await Promise.all(keys
        .filter((k) => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE && k !== CACHE + '-staging')
        .map((k) => caches.delete(k)));
    }
    await self.clients.claim();
  })());
});

/* Never answer a navigation with a network error: if nothing is cached and the network is gone,
   show a small page that says so and offers to try again. A blank screen is the one outcome that
   leaves a student with nothing to do. */
function lastResortPage() {
  const html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>ME Learning</title></head>' +
    '<body style="margin:0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#0f172a;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;text-align:center">' +
    '<div><div style="font-size:40px;margin-bottom:12px">&#128246;</div>' +
    '<h1 style="font-size:18px;margin:0 0 8px">\u0645\u0641\u064a\u0634 \u0646\u062a \u0648\u0627\u0644\u0645\u062d\u062a\u0648\u0649 \u0645\u0634 \u0645\u062d\u0641\u0648\u0638</h1>' +
    '<p style="font-size:14px;color:#cbd5e1;margin:0 0 18px">\u0627\u062a\u0623\u0643\u062f \u0645\u0646 \u0627\u0644\u0627\u062a\u0635\u0627\u0644 \u0648\u062c\u0631\u0628 \u062a\u0627\u0646\u064a.</p>' +
    '<button onclick="location.replace(location.pathname)" style="font:inherit;font-weight:700;background:#22c55e;color:#04240f;border:0;border-radius:12px;padding:12px 22px">\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629</button>' +
    '</div></body></html>';
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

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
        return (await caches.match('./index.html')) || (await caches.match('./')) || lastResortPage();
      }
    })());
    return;
  }

  if (isShell) {
    /* Network first, cache as the fallback. Cache-first meant a phone could open the previous build
       again and again after a publish (the worker update check itself can sit behind the browser's
       HTTP cache for ten minutes), which is what «التحديث مش واصل» looks like from the student's
       side. A launch now asks the network for four seconds; if it answers, that document is the one
       painted and the copy on the device is replaced. Offline still paints the last cached shell. */
    event.respondWith((async () => {
      const cached = (await caches.match('./index.html')) || (await caches.match('./'));
      const net = (async () => {
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok) {
          try {
            const cache = await caches.open(CACHE);
            cache.put('./index.html', res.clone()).catch(() => undefined);
            cache.put('./', res.clone()).catch(() => undefined);
          } catch (e) {}
        }
        return res;
      })().catch(() => null);
      const winner = await Promise.race([
        net,
        new Promise((res) => setTimeout(() => res('__slow__'), 4000))
      ]);
      if (winner && winner !== '__slow__' && winner.ok) return winner;
      if (cached) return cached;
      const fresh = await net;
      return fresh || (await caches.match('./')) || lastResortPage();
    })());
    return;
  }

  /* Media is streamed, never stored. A film cached whole on first play answers later range requests
     from the cached body, which is where seeking breaks, and it quietly fills the phone's storage
     with a file the student already watched. Any media extension goes straight to the network. */
  if (/\.(mp4|m4v|webm|mov|m4a|mp3|ogg|wav)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      try { return await fetch(req); }
      catch (e) { return (await caches.match(req)) || Response.error(); }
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
