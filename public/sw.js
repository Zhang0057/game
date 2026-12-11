const CACHE_NAME = 'love-pixel-0804-v4';
const ART = ['portraits', 'campus_portraits', 'campus_walk', 'daily_walk', 'campus_actions', 'daily_actions', 'photo_avatar', 'photo_polaroid'];
const CORE = [
  './', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icon-512.png',
  './fonts/fusion-pixel-12px-zh-hans.woff2', './assets/art/manifest.json',
  ...['xiaotao', 'xiaoyang'].flatMap((character) => ART.map((asset) => `./assets/art/${character}_${asset}.png`)),
  ...['campus', 'beijing', 'tianjin', 'qingdao', 'xian', 'station', 'starlight'].map((scene) => `./assets/art/tiles_${scene}.png`),
];

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(CORE);
  const response = await fetch('./index.html');
  const html = await response.text();
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]).filter((path) => path.startsWith('./'));
  await cache.addAll([...new Set(assets)]);
  await self.skipWaiting();
}

self.addEventListener('install', (event) => { event.waitUntil(precache()); });
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', response.clone()));
      return response;
    }).catch(() => caches.match('./index.html', { ignoreVary: true })));
    return;
  }
  event.respondWith(caches.match(event.request, { ignoreVary: true }).then((cached) => {
    const network = fetch(event.request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response.clone()));
      return response;
    }).catch(() => cached);
    return cached || network;
  }));
});
