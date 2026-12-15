/* FitAI protected shell. Every byte in an installed release is checked before it is eligible to serve. */
const VERSION='10.0.1';
const FILES=[
 './',
 './ultra.css?v='+VERSION,
 './ultimate.css?v='+VERSION,
 './ultimate-coach.js?v='+VERSION,
 './ultimate-coach.css?v='+VERSION,
 './ultimate-passport.js?v='+VERSION,
 './ultimate-passport.css?v='+VERSION,
 './ultimate-recovery.js?v='+VERSION,
 './ultimate-recovery.css?v='+VERSION,
 './ultimate-food.js?v='+VERSION,
 './ultimate-food.css?v='+VERSION,
 './elite.css?v='+VERSION,
 './elite-live.css?v='+VERSION,
 './elite-nutrition.css?v='+VERSION,
 './elite-report.css?v='+VERSION,
 './elite-interface.js?v='+VERSION,
 './elite-backup.js?v='+VERSION,
 './elite-voice.js?v='+VERSION,
 './elite-live.js?v='+VERSION,
 './elite-nutrition.js?v='+VERSION,
 './elite-report.js?v='+VERSION,
 './neural-ocr.js?v='+VERSION,
 './neural-ocr.css?v='+VERSION,
 './neural-facts.js?v='+VERSION,
 './connect-data.js?v='+VERSION,
 './connect-data.css?v='+VERSION,
 './athlete-cycles.js?v='+VERSION,
 './athlete-cycles.css?v='+VERSION,
 './athlete-analytics.js?v='+VERSION,
 './ultra.js?v='+VERSION,
 './perfection-storage.js?v='+VERSION,
 './perfection-search.js?v='+VERSION,
 './perfection-search.css?v='+VERSION,
 './intelligence.js?v='+VERSION,
 './intelligence-ui.js?v='+VERSION,
 './photo-geometry.js?v=2',
 './food-photo.js?v='+VERSION,
 './zxing-browser.min.js',
 './manifest.webmanifest?v='+VERSION,
 './fitai-icon-192.png',
 './fitai-icon-512.png',
];
// Generated after all release files are final. See the release build instructions.
const RELEASE_ID='5edb36ac76bdf16aa69a';
const RELEASE_SHA={
 "./": "c47194321d9167ef00d1479a9ebd6a79a5fcc37d8fed29a659e9012399926f71",
 "./ultra.css?v=10.0.1": "17589a362251179b376066b6fac4b538481ae81a634cc0c202c3590d17eb2cee",
 "./ultimate.css?v=10.0.1": "58fa0ac416682841c9cdecb36f69c911c1b6e087a7c3d8c9e8823fc991d453f2",
 "./ultimate-coach.js?v=10.0.1": "e8e82c28572dbb6c0ecd3df24ffae111550a4d5f0ea7225e62e0776deee9d82e",
 "./ultimate-coach.css?v=10.0.1": "6d2c751922b1842f73e108044b921ac4d0bdff1c4dc98b4ea9efefa3ba6a1bf8",
 "./ultimate-passport.js?v=10.0.1": "51669ef99b5b30e41461d3a01797e7e80ba201e5b8c00bb24bea5a9a7fb4d423",
 "./ultimate-passport.css?v=10.0.1": "602f28607a72da10144a03b1996fa55da2874cfc324f2026dac3575be5de58d7",
 "./ultimate-recovery.js?v=10.0.1": "19d1b86872a409de16afe108decc73cdee1294856ef656bd4ab0cd642198cfa2",
 "./ultimate-recovery.css?v=10.0.1": "fa20a29fffd57e87ce6a2c473b313c28d19b0066d875c25810031fcd2828746e",
 "./ultimate-food.js?v=10.0.1": "ece18f7d7269a01a6abae5250bf39284d16929024fe95ab15861b242dac83c09",
 "./ultimate-food.css?v=10.0.1": "2be1db664f88ef7eded02edcc70ea6520f6eecdf59743e963d12ea0cf1df425b",
 "./elite.css?v=10.0.1": "dd46f4936a3fb1d7795ea7546a1846c0e544f3b0557a3caebb0903c90bb9acc6",
 "./elite-live.css?v=10.0.1": "c9c389f4597fe702ee180a71cd92b06685a97c96c23a25d63f5a32c4dc3a31c8",
 "./elite-nutrition.css?v=10.0.1": "488ea5a504927d2e5209d9d9aed9c2c027d031ea7c0f228b47a0c998c9c1ed54",
 "./elite-report.css?v=10.0.1": "73b95c50e3041365d67b88cb0f74a49786da9c7bfc0d8e4953cd0489bf4ad659",
 "./elite-interface.js?v=10.0.1": "469edd00258435d5fe7933eff3df6ee30ec98308177281e6087927e2d9c6140a",
 "./elite-backup.js?v=10.0.1": "04616d5ab877faf68eebc065575d3016a447df5c155d38a810e21a80cab2858e",
 "./elite-voice.js?v=10.0.1": "812404589581764f277a9026e96818e7b901e4541febaee01062925cd23e77bb",
 "./elite-live.js?v=10.0.1": "07123ae22ff208e34ced1a60f75a1af33ac0207e39853c7a66919e314ef25d93",
 "./elite-nutrition.js?v=10.0.1": "bf0355b543a53a9683fa8bd80828a6596d3d27bd9550c79aa44fe22b05500e93",
 "./elite-report.js?v=10.0.1": "70320693e111b94904b90c62a917bb115a27648f6199cc23a9bae28f0dc8c84a",
 "./neural-ocr.js?v=10.0.1": "72fa6d7075c8210f6285895f27ce1714a3d1c6ac6ba03a707af5e71af50f502e",
 "./neural-ocr.css?v=10.0.1": "aca51a770312fed74cbdb62ab778ce7b68a5885883e2650e62dd68a2818c52db",
 "./neural-facts.js?v=10.0.1": "a576be9ca701be4ff667fc619653a2c5c6954cbe78085bb06c414add9401b145",
 "./connect-data.js?v=10.0.1": "e1b4cfe67517da0bd34bb4892828b5d840905ee727067bc7218041ce0f27a626",
 "./connect-data.css?v=10.0.1": "1da21e9835ea43cba9c309e54de48667e33b024a943e2d240824f4af7c3849d2",
 "./athlete-cycles.js?v=10.0.1": "b9dc785953f547bb0841e989f0d4111f0ca7feecb77b4ce08ac8e3651e1d3c95",
 "./athlete-cycles.css?v=10.0.1": "b4a1afac044fef0bc6c95d5d0f30682ec2b1636303c6e3b4cafc37a29019f5e5",
 "./athlete-analytics.js?v=10.0.1": "060050a6ff935ead741532a3dd103014a6bf2b70e04e81894e6dc4c38a7b46c7",
 "./ultra.js?v=10.0.1": "c85eacf700541d968aa6cb4b9a5735ea3806043f7057d257827895af2d56d1b7",
 "./perfection-storage.js?v=10.0.1": "6656a5f3dacd9427941f89734c62b9533dae969bb2617902ab6e2f9684e16768",
 "./perfection-search.js?v=10.0.1": "b0bf3538572c6fa470a3bb6b2fdc2a37cf52253248223c299aba69ef087883e4",
 "./perfection-search.css?v=10.0.1": "14395a946eb3fa3e0ba538c9236b00e915acbb31c4901583caea806cb0c301b1",
 "./intelligence.js?v=10.0.1": "a18363e78255bd68ac78cb42407e4ab728493f4208a8a74b6750e32df986a05b",
 "./intelligence-ui.js?v=10.0.1": "4da92ee1c214b67b5b7467d7a0e2b055573ae48fa5b447821e4e48b0a976f321",
 "./photo-geometry.js?v=2": "58c1854939fab64b51ef2092328f56f49cb3f8ec95a52c51181f851ad0153abd",
 "./food-photo.js?v=10.0.1": "d8dbd360197e7859d9ac89dadecb2add7b022dd91b135e1e68305ff7ca99e1b4",
 "./zxing-browser.min.js": "b5ad3df920738ca7adcb74508d7e6b6a5b9024993fb9a0c702da1ad8964eca07",
 "./manifest.webmanifest?v=10.0.1": "d7e46d6f0d1cf99d01271eeb2b4c9b19a1169c5e5058b1f525d4695214ab301a",
 "./fitai-icon-192.png": "24f7068f79c286f950cdf16b8a605c0f84d4291ed0984e817e9553a77106ae00",
 "./fitai-icon-512.png": "cea4190072ce36638111bed51feaeb97dfa98cc8a043919ffeafb8494e2936c3"
};
// End of generated release manifest.

const root=new URL(self.registration.scope);
const PREFIX='fitai-sw:'+root.href+':';
const CACHE=PREFIX+VERSION+'-'+RELEASE_ID;
const MARK=new URL('__fitai_sw_complete__',root).href;
const NAV_TIMEOUT=1200, ASSET_TIMEOUT=4000, INSTALL_TIMEOUT=18000;
const assetByURL=new Map(FILES.map(path=>[new URL(path,root).href,path]));
const knownPaths=new Set([...assetByURL.keys()].map(x=>new URL(x).pathname));
const versionOk=v=>typeof v==='string'&&/^\d+\.\d+\.\d+$/.test(v);
const hashOk=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const sameScope=x=>x.origin===root.origin&&x.pathname.startsWith(root.pathname);
const noShell=()=>new Response('FitAI пока не загружен для работы без сети.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
const noAsset=()=>new Response('Этот файл версии FitAI недоступен. Открой приложение заново при подключении к сети.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
const htmlType=res=>res.headers.get('Content-Type')?.toLowerCase().includes('text/html');
function metaVersion(html){
 return /<meta\s+name=["']fitai-build["']\s+content=["'](\d+\.\d+\.\d+)["']/i.exec(html)?.[1]||null;
}
function mimeOk(res,path){
 const val=(res.headers.get('Content-Type')||'').toLowerCase();
 if(path==='./')return htmlType(res);
 const ext=path.split('?')[0];
 if(ext.endsWith('.js'))return /(?:java|ecma)script/.test(val);
 if(ext.endsWith('.css'))return val.includes('text/css');
 if(ext.endsWith('.webmanifest'))return /(?:manifest\+json|application\/json)/.test(val);
 if(ext.endsWith('.png'))return val.includes('image/png');
 if(ext.endsWith('.svg'))return val.includes('image/svg+xml');
 if(ext.endsWith('.wasm'))return val.includes('application/wasm');
 return !!val&&!htmlType(res);
}
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function matching(res,path,{navigation=false}={}){
 if(!res?.ok||res.redirected||(!navigation&&res.type!=='basic')||!mimeOk(res,path)||!hashOk(RELEASE_SHA[path]))return false;
 const bytes=await res.clone().arrayBuffer();
 if(path==='./'&&metaVersion(new TextDecoder().decode(bytes))!==VERSION)return false;
 return hex(await crypto.subtle.digest('SHA-256',bytes))===RELEASE_SHA[path];
}
function bounded(work,ms){
 const controller=new AbortController();
 let timer;
 const deadline=new Promise((_,fail)=>{timer=setTimeout(()=>{
  controller.abort();
  fail(new Error('FitAI request timed out'));
 },ms);});
 // The timer covers response body reading and validation, not just response headers.
 return Promise.race([Promise.resolve().then(()=>work(controller.signal)),deadline]).finally(()=>clearTimeout(timer));
}
async function completeMeta(cache){
 const marker=await cache.match(MARK);
 if(!marker)return null;
 try{
  const x=await marker.json();
  if(x.scope!==root.href||!versionOk(x.version)||!Number.isFinite(x.installedAt)||!Array.isArray(x.urls)||x.urls.length>250||
   !x.urls.includes(root.href)||x.urls.some(u=>typeof u!=='string'||!sameScope(new URL(u))))return null;
  return x;
 }catch{return null;}
}
async function installShell(){
 if(!/^[a-f0-9]{12,64}$/.test(RELEASE_ID)||!FILES.every(path=>hashOk(RELEASE_SHA[path])))throw Error('FitAI release manifest is incomplete');
 const cache=await caches.open(CACHE);
 const existing=await completeMeta(cache);
 if(existing&&(await Promise.all([...assetByURL.keys()].map(url=>cache.match(url)))).every(Boolean))return;
 try{
  // Uploading CDN files in several steps can leave a new HTML entry pointing at old bytes.
  // Read and verify every file before writing anything, and mark the cache complete only on success.
  const entries=await Promise.all([...assetByURL].map(([url,path])=>bounded(async signal=>{
   const res=await fetch(url,{cache:'reload',signal,credentials:'same-origin'});
   if(!await matching(res,path))throw Error('FitAI release resource does not match: '+path);
   return [url,res];
  },INSTALL_TIMEOUT)));
  for(const [url,res] of entries)await cache.put(url,res);
  await cache.put(MARK,new Response(JSON.stringify({version:VERSION,scope:root.href,installedAt:Date.now(),urls:[...assetByURL.keys()]}),{headers:{'Content-Type':'application/json'}}));
 }catch(e){
  if(!existing)await caches.delete(CACHE);
  throw e;
 }
}
async function legacyMeta(cache,name){
 const version=name.slice('fitai-ultra-'.length);
 if(!versionOk(version))return null;
 const keys=await cache.keys();
 if(!keys.length||keys.some(r=>!sameScope(new URL(r.url))))return null;
 const shell=await cache.match(root.href);
 if(!shell?.ok||!htmlType(shell))return null;
 const source=await shell.text();
 if(metaVersion(source)!==version)return null;
 const scripts=[...source.matchAll(/\b(?:src|href)=["'](\.\/[^"']+\.(?:js|css)\?[^"']+)["']/gi)]
  .map(x=>new URL(x[1],root).href);
 const urls=keys.map(x=>x.url);
 if(scripts.length<2||!scripts.every(url=>urls.includes(url)))return null;
 return {version,scope:root.href,installedAt:0,urls};
}
function compareVersion(a,b){
 const left=a.split('.').map(Number),right=b.split('.').map(Number);
 for(let i=0;i<3;i++)if(left[i]!==right[i])return right[i]-left[i];
 return 0;
}
async function previousCaches(){
 const c=[];
 for(const name of await caches.keys()){
  if(name===CACHE)continue;
  if(!name.startsWith(PREFIX)&&!/^fitai-ultra-\d+\.\d+\.\d+$/.test(name))continue;
  const cache=await caches.open(name);
  const own=name.startsWith(PREFIX), meta=await(own?completeMeta(cache):legacyMeta(cache,name));
  if(!meta)continue;
  c.push({name,cache,meta,own});
 }
 return c.sort((a,b)=>b.meta.installedAt-a.meta.installedAt||compareVersion(a.meta.version,b.meta.version));
}
let previousPromise;
async function activateShell(){
 const previous=await previousCaches();
 previousPromise=Promise.resolve(previous[0]||null);
 // Other applications on a Pages origin may own other cache names. Legacy generic caches
 // are called ours only after checking every cache key and an exact versioned shell.
 for(const item of previous.slice(1))try{await caches.delete(item.name);}catch{}
 await self.clients.claim();
}
function previousRelease(){
 previousPromise??=previousCaches().then(x=>x[0]||null,()=>null);
 return previousPromise;
}
async function navigation(r){
 const inst=await caches.open(CACHE);
 try{
  const remote=await bounded(async signal=>{
   const res=await fetch(r,{cache:'no-cache',signal});
   return await matching(res,'./',{navigation:true})?res:null;
  },NAV_TIMEOUT);
  if(remote)return remote;
 }catch{}
 // Do not hand a newer HTML release to an older controller, even on a successful network response.
 // In-place online updates are driven by the existing page's service worker registration.
 const current=await inst.match(root.href);
 if(current)return current;
 const previous=await previousRelease();
 return (previous&&await previous.cache.match(root.href))||noShell();
}
async function staticResource(r,u){
 const path=assetByURL.get(u.href);
 if(path){
  const c=await caches.open(CACHE),found=await c.match(r);
  if(found)return found;
  try{
   return await bounded(async signal=>{
    const res=await fetch(r,{cache:'reload',signal});
    if(!await matching(res,path))return noAsset();
    await c.put(r,res.clone());
    return res;
   },ASSET_TIMEOUT);
  }catch{return noAsset();}
 }
 const prior=await previousRelease();
 if(prior?.meta.urls.includes(u.href))return await prior.cache.match(r)||noAsset();
 return noAsset();
}
self.addEventListener('install',e=>e.waitUntil(installShell()));
self.addEventListener('activate',e=>e.waitUntil(activateShell()));
self.addEventListener('message',e=>{
 const type=e.data?.type;
 if(type!=='FITAI_ACTIVATE'&&type!=='FITAI_CACHE_INFO')return;
 try{if(e.source?.url&&!sameScope(new URL(e.source.url)))return;}catch{return;}
 if(type==='FITAI_CACHE_INFO'){
  if(e.source?.url)e.ports?.[0]?.postMessage({version:VERSION,scope:root.href,cache:CACHE});
  return;
 }
 e.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||!sameScope(u))return;
 if(r.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===root.pathname+'index.html')){
  e.respondWith(navigation(r));return;
 }
 const relative=u.pathname.slice(root.pathname.length);
 const versioned=knownPaths.has(u.pathname)&&u.searchParams.has('v') ||
  (/^[a-z0-9._-]+\.(?:js|css|png|svg|webmanifest|wasm)$/i.test(relative)&&versionOk(u.searchParams.get('v')));
 if(assetByURL.has(u.href)||versioned&&r.mode!=='navigate')
  e.respondWith(staticResource(r,u));
});
