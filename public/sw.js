const version = 'roamly-shell-v23';
const shell = ['/', '/styles.css', '/app.js', '/showcase.js', '/dashboard.js', '/distance.js', '/nepal-atlas.js', '/trip.js', '/trip-model.js',
  '/mountains.js', '/trail-catalog.js', '/data/nepal-peaks.json', '/data/nepal-districts.json', '/data/district-scenes.json',
  '/data/bhat-bhateni-branches.json', '/data/essentials-local.json', '/data/health-addresses.json',
  '/data/nightlife-addresses.json', '/data/sunsari-addresses.json', '/data/showcase-photos.json',
  '/brand/icon.svg', '/app.webmanifest', '/images/trail.webp', '/images/stupa.webp', '/images/food.webp', '/images/cafe.webp', '/images/market.webp'];
self.addEventListener('install', event => event.waitUntil(caches.open(version).then(cache => cache.addAll(shell))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys =>
  Promise.all(keys.filter(key => key.startsWith('roamly-shell-') && key !== version).map(key => caches.delete(key)))
)));
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(fetch(request).catch(() => caches.match(request).then(response =>
    response || (request.mode === 'navigate' ? caches.match('/') : Response.error())
  )));
});
