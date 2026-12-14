const CACHE='fitai-ultra-3.0.1';
const root=new URL(self.registration.scope);
const assets=['./','./ultra.css?v=3.0.1','./ultra.js?v=3.0.1','./photo-geometry.js?v=2','./food-photo.js','./manifest.webmanifest','./fitai-icon-192.png','./fitai-icon-512.png'].map(x=>new URL(x,root).href);
const approved=new Set(assets);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(async c=>{
  for(const url of assets){
    const res=await fetch(url,{cache:'reload'});
    if (res.ok&&res.type==='basic') await c.put(url,res);
    else throw Error('A FitAI shell resource is unavailable');
  }
})));
self.addEventListener('message',e=>{if(e.data?.type==='FITAI_ACTIVATE') self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('fitai-ultra-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==root.origin||!u.href.startsWith(root.href))return;
 if(r.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===root.pathname+'index.html')){
   e.respondWith((async()=>{
     const c=await caches.open(CACHE);
     try{const res=await fetch(r,{cache:'no-cache'});const type=res.headers.get('Content-Type')||'';if(res.ok&&type.includes('text/html')){await c.put(root.href,res.clone());return res}if(res.status<500)return res;return await c.match(root.href)||res}
     catch{return await c.match(root.href)||new Response('FitAI пока не загружен для работы без сети.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})}
   })());return;
 }
 if(!approved.has(u.href))return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);const cached=await c.match(r);if(cached)return cached;
  const res=await fetch(r);if(res.ok&&res.type==='basic')await c.put(r,res.clone());return res;
 })());
});
