const CACHE_NAME = 'love-pixel-0804-v3';
const CORE = [
  './', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icon-512.png',
  './fonts/fusion-pixel-12px-zh-hans.woff2',
  './assets/art/manifest.json',
  './assets/art/xiaotao_portraits.png', './assets/art/xiaoyang_portraits.png',
  './assets/art/xiaotao_campus_walk.png', './assets/art/xiaotao_daily_walk.png',
  './assets/art/xiaoyang_campus_walk.png', './assets/art/xiaoyang_daily_walk.png',
  './assets/art/xiaotao_photo_avatar.png', './assets/art/xiaoyang_photo_avatar.png'
];

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(CORE);
  const response = await fetch('./index.html');
  const html = await response.text();
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((path) => path.startsWith('./') || path.startsWith('/'));
  await cache.addAll([...new Set(assets)]);
  await self.skipWaiting();
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
      return response;
    }).catch(() => caches.match('./index.html', { ignoreVary: true })));
    return;
  }
  event.respondWith(caches.match(event.request, { ignoreVary: true }).then((cached) => {
    const network = fetch(event.request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    }).catch(() => cached);
    return cached || network;
  }));
});
