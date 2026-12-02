/* Crown Climb service worker.
 * - Navigations / index.html: network-first (a fresh deploy is always picked up; cache is only an offline fallback).
 * - Hashed build output (/assets/*): cache-first (file names change on every deploy).
 * - Other same-origin static files (icons, manifest): stale-while-revalidate.
 * - Never touched: /api/*, /.netlify/*, non-GET requests and every cross-origin request.
 * Bump VERSION whenever this file's caching behaviour changes; old caches are deleted on activate.
 */
const VERSION = 'v3';
const PREFIX = 'crown-climb-';
const STATIC_CACHE = `${PREFIX}static-${VERSION}`;
const PAGE_CACHE = `${PREFIX}pages-${VERSION}`;
const KEEP = [STATIC_CACHE, PAGE_CACHE];
const NAV_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGE_CACHE)
      .then((cache) => cache.add(new Request('./', { cache: 'reload' })).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && !KEEP.includes(k)).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable().catch(() => undefined);
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

function isBypassed(url) {
  const p = url.pathname;
  return p.startsWith('/api/') || p.includes('/api/') || p.startsWith('/.netlify/');
}

function isHashedAsset(url) {
  return url.pathname.includes('/assets/');
}

function isStaticFile(url) {
  return /\.(png|svg|ico|webmanifest|woff2?|ogg|mp3|wav)$/i.test(url.pathname);
}

const MAX_STATIC_ENTRIES = 40;

/** Old hashed bundles from previous deploys pile up; drop the oldest entries. */
async function trimCache(cache) {
  try {
    const keys = await cache.keys();
    const extra = keys.length - MAX_STATIC_ENTRIES;
    for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
  } catch {
    /* ignore */
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === 'basic') {
    cache
      .put(request, res.clone())
      .then(() => trimCache(cache))
      .catch(() => undefined);
  }
  return res;
}

async function staleWhileRevalidate(event) {
  const { request } = event;
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res.ok && res.type === 'basic') cache.put(request, res.clone()).catch(() => undefined);
      return res;
    })
    .catch(() => undefined);
  if (hit) {
    event.waitUntil(network);
    return hit;
  }
  const res = await network;
  return res || Response.error();
}

async function networkFirst(event) {
  const { request } = event;
  const cache = await caches.open(PAGE_CACHE);
  try {
    const preloaded = await event.preloadResponse;
    const res = preloaded || (await fetchWithTimeout(request, NAV_TIMEOUT_MS));
    if (res.ok && res.type === 'basic') {
      // Store under the scope root so the offline fallback is always the latest shell
      cache.put('./', res.clone()).catch(() => undefined);
    }
    return res;
  } catch (err) {
    const hit = (await cache.match('./')) || (await cache.match(request, { ignoreSearch: true }));
    if (hit) return hit;
    throw err;
  }
}

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Cross-origin (fonts, PeerJS, TURN/ICE, analytics...): let the browser handle it, never cache.
  if (url.origin !== self.location.origin) return;
  // Never intercept API / Netlify function calls.
  if (isBypassed(url)) return;
  // Range requests (media) are not cacheable as full responses.
  if (request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(event));
    return;
  }

  if (isHashedAsset(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (isStaticFile(url)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
