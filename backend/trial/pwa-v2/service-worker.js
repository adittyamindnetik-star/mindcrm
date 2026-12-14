/* Standalone v2 proposal. Do not register until a reviewed integration. */
const VERSION = 'mindcrm-legal-shell-v2';
const SHELL = [
  new URL('../legal.html', self.location.href).href,
  new URL('../legal-ui.css', self.location.href).href,
  new URL('./manifest.webmanifest', self.location.href).href,
  new URL('./icons/mindcrm-legal-v2.svg', self.location.href).href,
];
const ALLOW = new Set(SHELL);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('mindcrm-legal-shell-') && name !== VERSION).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request=event.request;
  if(request.method!=='GET') return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin||!ALLOW.has(url.href)) return; // API, auth, and user data are network-only.
  if(url.pathname.endsWith('/legal.html')) {
    event.respondWith((async()=>{
      try { const live=await fetch(request);if(live.ok){const cache=await caches.open(VERSION);await cache.put(request,live.clone());}return live; }
      catch { return (await caches.match(request))||Response.error(); }
    })());
    return;
  }
  const refresh=fetch(request).then(async response=>{if(response.ok){const cache=await caches.open(VERSION);await cache.put(request,response.clone());}return response;});
  event.waitUntil(refresh.catch(()=>undefined));
  event.respondWith((async()=>{const cached=await caches.match(request);if(cached)return cached;return refresh;})());
});
