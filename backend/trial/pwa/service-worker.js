/* MindCRM Legal shell cache. Bump CACHE_NAME for each reviewed shell release. */
const CACHE_NAME = 'mindcrm-legal-shell-v1';
const SHELL = [
  new URL('../legal.html', self.location.href).href,
  new URL('../legal-ui.css', self.location.href).href,
  new URL('./manifest.webmanifest', self.location.href).href,
  new URL('./icons/mindcrm-legal.svg', self.location.href).href,
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL);
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith('mindcrm-legal-shell-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const appShell = new Set(SHELL);
  if (!appShell.has(url.href)) return; // Never cache API responses or other user data.

  if (url.pathname.endsWith('/legal.html')) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return (await caches.match(request)) || Response.error();
      }
    })());
    return;
  }

  const update = fetch(request).then(async response => {
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  });
  event.waitUntil(update.catch(() => undefined));
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    return update;
  })());
});
