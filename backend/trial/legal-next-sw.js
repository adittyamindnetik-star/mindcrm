/* Preview shell only. Never cache API responses, sessions, or mutations. */
const CACHE='mindcrm-legal-next-v3';
const SHELL=['./legal-next.html','./legal-ui.css','./legal-a11y.css','./legal-next-pwa.js',
  './legal-next-directory.js','./legal-api.js','./legal-next-api-ui.js','./legal-next.webmanifest','./pwa-v2/icons/mindcrm-legal-v2.svg']
  .map(path=>new URL(path,self.location.href).href);
const ALLOWED=new Set(SHELL);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('message',event=>{
  if(event.data?.type==='ACTIVATE_PREVIEW_UPDATE')self.skipWaiting();
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('mindcrm-legal-next-')&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!ALLOWED.has(req.url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{const response=await fetch(req);if(response.ok)await cache.put(req,response.clone());return response;}
    catch{return (await cache.match(req))||Response.error();}
  })());
});
