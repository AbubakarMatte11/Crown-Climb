/* Crown Climb service worker: cache-first for static assets, network-first for pages. */
const VERSION = 'v1';
const STATIC_CACHE = `crown-climb-static-${VERSION}`;
const PAGE_CACHE = `crown-climb-pages-${VERSION}`;
const FONT_CACHE = `crown-climb-fonts-${VERSION}`;
const KEEP = [STATIC_CACHE, PAGE_CACHE, FONT_CACHE];

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGE_CACHE)
      .then((cache) => cache.addAll(['./']).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('crown-climb-') && !KEEP.includes(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(url) {
  const p = url.pathname;
  return (
    p.includes('/assets/') ||
    /\/(icon-[\w-]+|apple-touch-icon)\.png$/.test(p) ||
    p.endsWith('.webmanifest') ||
    p.endsWith('.svg') ||
    p.endsWith('.png') ||
    p.endsWith('.json') ||
    p.endsWith('.ogg') ||
    p.endsWith('.mp3') ||
    p.endsWith('.wav')
  );
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone()).catch(() => undefined);
  return res;
}

async function networkFirst(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone()).catch(() => undefined);
    return res;
  } catch (err) {
    const hit = (await cache.match(request)) || (await cache.match('./'));
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (res.ok || res.type === 'opaque') cache.put(request, res.clone()).catch(() => undefined);
      return res;
    })
    .catch(() => hit);
  return hit || network;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cross-origin: only fonts get cached; everything else (PeerJS, etc.) goes straight to network
  if (url.origin !== self.location.origin) {
    if (FONT_HOSTS.includes(url.hostname)) event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // Never cache API calls
  if (url.pathname.includes('/api/')) return;

  if (request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
    event.respondWith(networkFirst(request));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
});
