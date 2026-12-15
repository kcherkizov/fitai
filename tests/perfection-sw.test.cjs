const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const scope='https://owner.github.io/fitai/';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes={
 './':'<!DOCTYPE html><meta name="fitai-build" content="10.0.1"><script src="./ultra.js?v=10.0.1"></script>',
 './ultra.js?v=10.0.1':'console.log("7.5")',
 './style.css?v=10.0.1':'body{}',
};
const types={'./':'text/html;charset=UTF-8','./ultra.js?v=10.0.1':'application/javascript','./style.css?v=10.0.1':'text/css'};
const relative=x=>new URL(x).href.replace(scope,'./');
const key=x=>typeof x==='string'?x:x.url;
const basic=(str,type,status=200)=>{
 const r=new Response(str,{status,headers:{'Content-Type':type}});
 Object.defineProperty(r,'type',{value:'basic'});
 return r;
};
const request=(href,mode='cors',method='GET')=>({url:new URL(href,scope).href,method,mode});
class MemoryCaches{
 constructor(){this.caches=new Map();}
 async open(name){
  if(!this.caches.has(name))this.caches.set(name,new Map());
  const m=this.caches.get(name);
  return {
   match:async href=>m.get(key(href))?.clone(),
   put:async (href,res)=>m.set(key(href),res.clone()),
   delete:async href=>m.delete(key(href)),
   keys:async ()=>[...m.keys()].map(href=>new Request(href)),
  };
 }
 async keys(){return [...this.caches.keys()];}
 async delete(name){return this.caches.delete(name);}
}
function sample(caches=new MemoryCaches(),override){
 const events={};const traces=[];let claims=0,skips=0;
 const self={registration:{scope},clients:{claim(){claims++;}},skipWaiting(){skips++;},addEventListener:(k,fn)=>events[k]=fn};
 const fetch=async (href,options)=>{
  const raw=key(href),p=relative(raw);traces.push([p,options?.cache]);
  if(override)return override(p,options,()=>basic(bytes[p]??'not found',types[p]||'text/plain',p in bytes?200:404));
  return basic(bytes[p]??'not found',types[p]||'text/plain',p in bytes?200:404);
 };
 const source=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8')
  .replace(/const FILES=\[[\s\S]*?\];/,'const FILES='+JSON.stringify(Object.keys(bytes))+';')
  .replace(/const RELEASE_ID='[^']+';/,"const RELEASE_ID='aaaa11112222';")
  .replace(/const RELEASE_SHA=\{[\s\S]*?\};/,'const RELEASE_SHA='+JSON.stringify(Object.fromEntries(Object.entries(bytes).map(([k,v])=>[k,sha(v)])))+';')
  .replace('const NAV_TIMEOUT=1200','const NAV_TIMEOUT=35');
 vm.runInNewContext(source,{URL,Request,Response,caches,self,fetch,setTimeout,clearTimeout,AbortController,TextDecoder,Uint8Array,crypto});
 const event=(type,props={})=>{let done;events[type]({...props,waitUntil:p=>{done=p},respondWith:p=>{done=p}});return done;};
 return {caches,event,traces,get claims(){return claims},get skips(){return skips},cacheName:'fitai-sw:'+scope+':10.0.1-aaaa11112222'};
}
async function legacy(caches,name,scopeForCache=scope,{oldExtra=false,missing=false}={}){
 const version=name.replace('fitai-ultra-','');
 const c=await caches.open(name);
 await c.put(scopeForCache,basic('<meta name="fitai-build" content="'+version+'"><script src="./ultra.js?v='+version+'"></script><link href="./style.css?v='+version+'">','text/html'));
 await c.put(new URL('./ultra.js?v='+version,scopeForCache).href,basic('old app '+version,'application/javascript'));
 if(!missing)await c.put(new URL('./style.css?v='+version,scopeForCache).href,basic('body{}','text/css'));
 if(oldExtra)await c.put(new URL('./removed-feature.js?v='+version,scopeForCache).href,basic('old lazy feature','application/javascript'));
 return c;
}
test('partial install with a wrong same-type JS response cannot leave an adoptable cache or erase prior release',async()=>{
 const caches=new MemoryCaches(),old=await legacy(caches,'fitai-ultra-6.0.0');
 const t=sample(caches,(p,_opts,next)=>p.includes('ultra.js')?basic('console.log("stale 6.0 bytes")','application/javascript'):next());
 await assert.rejects(t.event('install'),/resource does not match/);
 assert.deepEqual(await caches.keys(),['fitai-ultra-6.0.0']);
 assert.ok(await old.match(scope));
});
test('successful install validates root and creates immutable complete entry; repeated install of same build needs no network',async()=>{
 const t=sample();
 await t.event('install');
 assert.equal(t.traces.length,Object.keys(bytes).length);
 await t.event('install');
 assert.equal(t.traces.length,Object.keys(bytes).length);
 const box=await t.caches.open(t.cacheName);
 assert.ok(await box.match(scope+'__fitai_sw_complete__'));
 await t.event('activate');
 assert.equal(t.claims,1);
});
test('HTML network timeout aborts body read and returns same-release shell; never hands out other release HTML',async()=>{
 let phase='install',aborted=false;
 const t=sample(undefined,(p,options,next)=>{
  if(phase==='hang'){
   options.signal.addEventListener('abort',()=>{aborted=true;});
   return new Promise(()=>{});
  }
  if(phase==='future')return basic('<meta name="fitai-build" content="11.0.0">','text/html');
  return next();
 });
 await t.event('install');
 phase='hang';
 const at=performance.now();
 const html=await t.event('fetch',{request:request('./','navigate')});
 assert.equal(await html.text(),bytes['./']);
 assert.ok(aborted);
 assert.ok(performance.now()-at>=25&&performance.now()-at<1000);
 phase='future';
 const mixed=await t.event('fetch',{request:request('./','navigate')});
 assert.equal(await mixed.text(),bytes['./']);
});
test('activation adopts one complete prior scoped cache, leaves unrelated cache names/data and serves removed old lazy module',async()=>{
 const caches=new MemoryCaches();
 await legacy(caches,'fitai-ultra-6.0.0',scope,{oldExtra:true});
 await legacy(caches,'fitai-ultra-5.0.1');
 await legacy(caches,'fitai-ultra-5.0.0','https://owner.github.io/other/');
 await legacy(caches,'fitai-ultra-4.0.0',scope,{missing:true});
 await caches.open('other-application');
 const t=sample(caches);await t.event('install');await t.event('activate');
 const names=await caches.keys();
 assert.ok(names.includes('fitai-ultra-6.0.0'));
 assert.ok(!names.includes('fitai-ultra-5.0.1'));
 assert.ok(names.includes('fitai-ultra-5.0.0'));
 assert.ok(names.includes('fitai-ultra-4.0.0'));
 assert.ok(names.includes('other-application'));
 const old=await t.event('fetch',{request:request('./removed-feature.js?v=6.0.0')});
 assert.equal(await old.text(),'old lazy feature');
 const notOld=await t.event('fetch',{request:request('./removed-feature.js?v=5.0.1')});
 assert.equal(notOld.status,503);
 assert.equal(t.event('fetch',{request:request('/other/lib.js?v=6.0.0')}),undefined);
 assert.equal(t.event('fetch',{request:request('https://cdn.example.com/file.js?v=10.0.1')}),undefined);
 assert.equal(t.event('fetch',{request:request('./','navigate','POST')}),undefined);
});
test('if current shell has been purged and network is down, can use a visible prior build rather than a mixed shell',async()=>{
 const caches=new MemoryCaches();await legacy(caches,'fitai-ultra-6.0.0');
 let offline=false;
 const t=sample(caches,(_p,_opts,next)=>{if(offline)throw Error('offline');return next()});
 await t.event('install');await t.event('activate');
 const c=await caches.open(t.cacheName);await c.delete(scope);
 offline=true;
 const fallback=await t.event('fetch',{request:request('./','navigate')});
 assert.match(await fallback.text(),/content="6\.0\.0"/);
});
test('only an affirmative scoped message activates, never an unsolicited worker event',async()=>{
 const t=sample();
 t.event('message',{source:{url:scope},data:{type:'other'}});
 t.event('message',{source:{url:'https://owner.github.io/other/'},data:{type:'FITAI_ACTIVATE'}});
 assert.equal(t.skips,0);
 t.event('message',{source:{url:scope},data:{type:'FITAI_ACTIVATE'}});
 assert.equal(t.skips,1);
 let reply;
 t.event('message',{source:{url:'https://owner.github.io/other/'},data:{type:'FITAI_CACHE_INFO'},ports:[{postMessage:x=>reply=x}]});
 assert.equal(reply,undefined);
 t.event('message',{source:{url:scope},data:{type:'FITAI_CACHE_INFO'},ports:[{postMessage:x=>reply=x}]});
 assert.equal(reply.version,'10.0.1');assert.equal(reply.cache,t.cacheName);
});
test('cache miss of active script cannot serve stale same-type resource',async()=>{
 let deployFinished=false;
 const t=sample(undefined,(p,_opts,next)=>deployFinished&&p.includes('ultra.js')?basic('old app!','application/javascript'):next());
 await t.event('install');const c=await t.caches.open(t.cacheName);
 await c.delete(scope+'ultra.js?v=10.0.1');deployFinished=true;
 const v=await t.event('fetch',{request:request('./ultra.js?v=10.0.1')});
 assert.equal(v.status,503);
 assert.equal(await c.match(scope+'ultra.js?v=10.0.1'),undefined);
});
