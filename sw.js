/* Travel Planner service worker: the app opens without a connection (say, in the subway).
   Pages: network first, cached copy when offline. City data: cached copy at once, refreshed in the background.
   Map tiles and photos come from other sites without CORS, so they are not stored (opaque responses would eat storage). */
const V="tp-v1",PAGES="tp-pages-"+V,DATA="tp-data-"+V;
self.addEventListener("install",e=>{e.waitUntil(caches.open(PAGES).then(c=>c.addAll(["./","./index.html"]).catch(()=>{})));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("tp-")&&![PAGES,DATA].includes(k))await caches.delete(k);await self.clients.claim()})())});
self.addEventListener("fetch",e=>{const req=e.request;if(req.method!=="GET")return;const u=new URL(req.url);
  if(req.mode==="navigate"||(u.origin===location.origin&&/\.html$|\/$/.test(u.pathname))){
    e.respondWith((async()=>{try{const res=await fetch(req);if(res.ok)(await caches.open(PAGES)).put(req,res.clone());return res}
      catch(err){return(await caches.match(req,{ignoreSearch:true}))||(await caches.match("./index.html"))||Response.error()}})());return}
  if(u.origin===location.origin&&u.pathname.includes("/cities/")){
    e.respondWith((async()=>{const c=await caches.open(DATA),hit=await c.match(req,{ignoreSearch:true});
      const net=fetch(req).then(res=>{if(res.ok)c.put(req,res.clone());return res}).catch(()=>null);
      return hit||(await net)||Response.error()})());return}
});
