/* Bump this version whenever the app shell changes. */
const CACHE = 'chess-opening-studio-v31';
const ASSETS = ['./', './index.html', './style.css', './redesign.css', './themes.css', './settings.css', './responsive.css', './layout.js', './app.js', './audio.js', './pieces.svg', './install.js', './engine.js', './teaching.js', './vendor/stockfish/stockfish-17.1-lite-single-03e3232.js', './vendor/stockfish/stockfish-17.1-lite-single-03e3232.wasm', './vendor/stockfish/COPYING.txt', './openings.js', './vendor/chess.js', './manifest.webmanifest', './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png'];
const absolute = path => new URL(path, self.registration.scope).href;
const keys = ASSETS.map(absolute);

// Validate one freshly fetched asset. Returns true only if it is safe to cache.
async function validate(url, response) {
  if (!response || !response.ok) return false;
  const path = new URL(url).pathname;
  const type = response.headers.get('content-type') || '';
  if (path.endsWith('.js') && !/javascript/.test(type)) return false;
  if (path.endsWith('.css') && !/text\/css/.test(type)) return false;
  if (path.endsWith('.png') && !/image\/png/.test(type)) return false;
  if (path.endsWith('.svg') && !/image\/svg\+xml/.test(type)) return false;
  if (path.endsWith('.wasm')) {
    const magic = new Uint8Array(await response.clone().arrayBuffer()).slice(0, 4);
    if (magic.length !== 4 || magic[0] !== 0 || magic[1] !== 97 || magic[2] !== 115 || magic[3] !== 109) return false;
  }
  if (path.endsWith('/') || path.endsWith('.html')) {
    if (!(await response.clone().text()).includes('id="board"')) return false;
  }
  return true;
}

// Bypass Safari's HTTP cache as well as the Service Worker cache on recovery.
async function fetchFresh(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try { return await fetch(request, { cache: 'no-store', credentials: 'same-origin', signal: controller.signal }); }
  finally { clearTimeout(timer); }
}
async function openCache() {
  try { return await caches.open(CACHE); } catch { return null; }
}
async function cached(cache, key) {
  try {
    const response = await cache?.match(key);
    if (await validate(key, response)) return response;
  } catch {}
}
async function save(cache, key, response) {
  try { await cache?.put(key, response.clone()); } catch {}
}
async function fillMissing() {
  const cache = await openCache();
  if (!cache) return false;
  await Promise.all(keys.map(async key => {
    if (await cached(cache, key)) return;
    try {
      const response = await fetchFresh(key);
      if (await validate(key, response)) await save(cache, key, response);
    } catch {}
  }));
  return (await Promise.all(keys.map(key => cached(cache, key)))).every(Boolean);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Missing or unavailable storage must not block online use or activation.
    await fillMissing();
    // Only auto-claim when there is no healthy active worker (i.e. the very
    // first install, or recovery from a previously stranded/broken registration).
    // This un-sticks older iOS devices without clearing history, while normal
    // later updates still wait for the explicit "更新并重新打开" button.
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      for (const name of await caches.keys()) if (name.startsWith('chess-opening-studio-') && name !== CACHE) await caches.delete(name);
    } catch { /* Safari may deny storage; online requests must still work. */ }
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'CHECK_OFFLINE') event.waitUntil((async () => {
    const cache = await openCache();
    const ready = (await Promise.all(keys.map(key => cached(cache, key)))).every(Boolean);
    event.ports[0]?.postMessage({ ready });
  })());
  if (event.data?.type === 'REPAIR_OFFLINE') event.waitUntil((async () => {
    event.ports[0]?.postMessage({ ready: await fillMissing() });
  })());
});

// Safari WebKit rejects navigation responses with redirected===true; strip it.
async function sanitize(response, isNavigation) {
  if (!response || !isNavigation || !response.redirected) return response;
  return new Response(await response.arrayBuffer(), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url), scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  url.search = ''; url.hash = '';
  const navigation = event.request.mode === 'navigate';
  const key = navigation ? absolute('./') : url.href;
  if (!keys.includes(key)) return;
  event.respondWith((async () => {
    const cache = await openCache();
    // The large, fixed-version engine is immutable. Mutable page assets check
    // the network first so a stale cache cannot permanently strand Safari.
    if (key.endsWith('.wasm')) {
      const hit = await cached(cache, key);
      if (hit) return hit;
    }
    try {
      const response = await fetchFresh(event.request);
      if (await validate(key, response)) {
        await save(cache, key, response);
        return await sanitize(response, navigation);
      }
      const fallback = await cached(cache, key);
      return fallback ? await sanitize(fallback, navigation) : new Response('资源暂不可用，请联网重试。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    } catch (error) {
      const fallback = await cached(cache, key);
      if (fallback) return await sanitize(fallback, navigation);
      throw error;
    }
  })());
});
