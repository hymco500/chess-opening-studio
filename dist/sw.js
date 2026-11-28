/* Bump this version whenever the app shell changes. */
const CACHE = 'chess-opening-studio-v22';
const ASSETS = ['./', './index.html', './style.css', './app.js', './audio.js', './pieces.svg', './install.js', './engine.js', './teaching.js', './vendor/stockfish/stockfish-17.1-lite-single-03e3232.js', './vendor/stockfish/stockfish-17.1-lite-single-03e3232.wasm', './vendor/stockfish/COPYING.txt', './openings.js', './vendor/chess.js', './manifest.webmanifest', './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png'];
const absolute = path => new URL(path, self.registration.scope).href;
const keys = ASSETS.map(absolute);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Fetch everything successfully before replacing any cached app shell.
    const entries = await Promise.all(keys.map(async url => {
      const response = await fetch(new Request(url, {cache:'reload', credentials:'same-origin'}));
      if (!response.ok || response.redirected) throw new Error('Cannot cache app shell');
      const type = response.headers.get('content-type') || '';
      const path = new URL(url).pathname;
      if ((path.endsWith('.js') && !/javascript/.test(type)) || (path.endsWith('.css') && !/text\/css/.test(type)) || (path.endsWith('.png') && !/image\/png/.test(type)) || (path.endsWith('.svg') && !/image\/svg\+xml/.test(type))) throw new Error('Unexpected app asset');
      if (path.endsWith('.wasm')) {
        const magic = new Uint8Array(await response.clone().arrayBuffer()).slice(0, 4);
        if (magic.length !== 4 || magic[0] !== 0 || magic[1] !== 97 || magic[2] !== 115 || magic[3] !== 109) throw new Error('Invalid WASM asset');
      }
      if (path.endsWith('/') || path.endsWith('.html')) {
        if (!(await response.clone().text()).includes('id="board"')) throw new Error('Not the chess app');
      }
      return [url, response];
    }));
    const cache = await caches.open(CACHE);
    await Promise.all(entries.map(([url, response]) => cache.put(url, response)));
    // Updates wait for explicit user action, preventing mixed app versions.
    if (!self.registration.active) await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('chess-opening-studio-') && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'CHECK_OFFLINE') event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const ready = (await Promise.all(keys.map(key => cache.match(key)))).every(Boolean);
    event.ports[0]?.postMessage({ready});
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url), scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  url.search = ''; url.hash = '';
  const navigation = event.request.mode === 'navigate';
  const key = navigation ? absolute('./index.html') : url.href;
  if (!keys.includes(key)) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(CACHE)).match(key);
    return cached || fetch(event.request);
  })());
});
