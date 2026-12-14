const VERSION='6.0.0', CACHE='fitai-ultra-'+VERSION;
const root=new URL(self.registration.scope);
const assets=['./','./ultra.css?v='+VERSION,'./ultimate.css?v='+VERSION,'./ultimate-coach.js?v='+VERSION,'./ultimate-coach.css?v='+VERSION,'./ultimate-passport.js?v='+VERSION,'./ultimate-passport.css?v='+VERSION,'./ultimate-recovery.js?v='+VERSION,'./ultimate-recovery.css?v='+VERSION,'./ultimate-food.js?v='+VERSION,'./ultimate-food.css?v='+VERSION,'./elite.css?v='+VERSION,'./elite-live.css?v='+VERSION,'./elite-nutrition.css?v='+VERSION,'./elite-report.css?v='+VERSION,'./elite-interface.js?v='+VERSION,'./elite-backup.js?v='+VERSION,'./elite-voice.js?v='+VERSION,'./elite-live.js?v='+VERSION,'./elite-nutrition.js?v='+VERSION,'./elite-report.js?v='+VERSION,'./ultra.js?v='+VERSION,'./intelligence.js?v='+VERSION,'./intelligence-ui.js?v='+VERSION,'./photo-geometry.js?v=2','./food-photo.js?v='+VERSION,'./zxing-browser.min.js','./manifest.webmanifest','./fitai-icon-192.png','./fitai-icon-512.png'].map(x=>new URL(x,root).href);
const approved=new Set(assets);
const htmlVersion=res=>res.headers.get('Content-Type')?.includes('text/html')&&res.clone().text().then(text=>text.includes('<meta name="fitai-build" content="'+VERSION+'">'));
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await Promise.all(assets.map(async url=>{
  const res=await fetch(url,{cache:'reload'});
  if(!res.ok||res.type!=='basic'||(url===root.href&&!await htmlVersion(res)))throw Error('FitAI release resources are not ready');
  return c.put(url,res);
 }));
})()));
self.addEventListener('message',e=>{if(e.data?.type==='FITAI_ACTIVATE')e.waitUntil(self.skipWaiting())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 for(const key of await caches.keys())if(key.startsWith('fitai-ultra-')&&key!==CACHE)await caches.delete(key);
})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==root.origin||!u.href.startsWith(root.href))return;
 if(r.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===root.pathname+'index.html')){
   e.respondWith((async()=>{
     const c=await caches.open(CACHE);
     try{
      const res=await fetch(r,{cache:'no-cache'});
      if(res.ok&&await htmlVersion(res))await c.put(root.href,res.clone());
      if(res.ok||res.status<500)return res;
      return await c.match(root.href)||res;
     }catch{
      return await c.match(root.href)||new Response('FitAI пока не загружен для работы без сети.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
     }
   })());return;
 }
 if(!approved.has(u.href))return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);const cached=await c.match(r);if(cached)return cached;
  const res=await fetch(r);if(res.ok&&res.type==='basic')await c.put(r,res.clone());return res;
 })());
});
