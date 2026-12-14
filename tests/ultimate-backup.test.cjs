const test=require('node:test');
const assert=require('node:assert/strict');
const B=require('../elite-backup');
const day=(food=[],extras={})=>({food,gym:[],weight:null,water:0,...extras});
const diary=(days,profile={})=>({days,profile});
const validator=x=>x?.days&&x?.profile;
const entry=(name='овсянка')=>({name,meal:'Завтрак',grams:100,k:112,p:4,f:2,c:20});
const date='2026-12-14',date2='2026-12-13';
const img=Uint8Array.of(137,80,78,71,13,10,26,10,10,20,30,40,50,60,70);
const photo=(id,date='2026-12-14',bytes=img)=>({id,date,created:Date.UTC(2026,11,14),blob:new Blob([bytes],{type:'image/png'})});
test('diary V2 checksum covers payload and creation time, legacy format remains accepted',async()=>{
 const data=diary({[date]:day([entry()])},{name:'Кирилл'});
 const encoded=await B.encodeDiary(data,'2026-12-14T12:00:00.000Z');
 const decoded=await B.decodeDiary(encoded,validator);
 assert.equal(decoded.verified,true);assert.equal(decoded.created,'2026-12-14T12:00:00.000Z');
 assert.deepEqual(decoded.data,data);assert.equal(decoded.summary.food,1);
 await assert.rejects(B.decodeDiary(encoded.replace('112','111'),validator),/контрольная сумма/);
 await assert.rejects(B.decodeDiary(encoded.replace('12:00:00','13:00:00'),validator),/контрольная сумма/);
 assert.equal((await B.decodeDiary(JSON.stringify(data),validator)).verified,false);
 await assert.rejects(B.decodeDiary('{"profile":{},"days":{"__proto__":{}}}',()=>true));
});
test('merging is idempotent and keeps matched daily quantities, profile and workout draft',()=>{
 const a=entry(),b=entry('гречка');const active={id:'active'};
 const local={...diary({[date]:day([a],{water:290,weight:75}),[date2]:day([], {foodPlan:[a]})},{name:'Локальный'}),ultra:{active,settings:{theme:'dark'},foods:[{id:'one',name:'A'}]}};
 const remote={...diary({[date]:day([a,a,b],{water:999,weight:110}),[date2]:day([], {foodPlan:[a,b],weight:74})},{name:'Из копии'}),ultra:{active:{id:'imported'},settings:{theme:'light'},foods:[{id:'one',name:'Я не потерял старый'},{id:'two',name:'B'},{id:'two',name:'C'}]}};
 const before=JSON.stringify(local);
 const merged=B.mergeDiary(local,remote);
 assert.equal(JSON.stringify(local),before);
 assert.equal(merged.data.profile.name,'Локальный');assert.equal(merged.data.days[date].water,290);
 assert.equal(merged.data.days[date].weight,75);assert.equal(merged.data.days[date2].weight,74);
 assert.equal(merged.data.days[date].food.length,3);assert.equal(merged.data.days[date2].foodPlan.length,2);
 assert.equal(merged.data.ultra.settings.theme,'dark');assert.equal(merged.data.ultra.active.id,'active');
 assert.deepEqual(merged.data.ultra.foods,[{id:'one',name:'A'},{id:'two',name:'B'}]);
 assert.deepEqual(B.mergeDiary(merged.data,remote).data,merged.data);
});
function storage(before,throwAt){
 const items=new Map([['fitai_v1',before]]);
 return {getItem:k=>items.get(k)??null,setItem:(k,v)=>{if(k===throwAt)throw Error('quota');items.set(k,v);}};
}
test('duplicate/stale preview is refused, failures preserve canonical data, and successful import leaves checkpoint',()=>{
 const before='{"old":1}',next={new:2};
 const stale=storage(before);
 assert.throws(()=>B.commitDiary('{}',next,stale),/изменился/);assert.equal(stale.getItem('fitai_v1_pre_restore'),null);
 for(const key of ['fitai_v1_pre_restore','fitai_v1']){
  const s=storage(before,key);assert.throws(()=>B.commitDiary(before,next,s),/quota/);assert.equal(s.getItem('fitai_v1'),before);
 }
 const s=storage(before);assert.equal(B.commitDiary(before,next,s),true);
 assert.equal(s.getItem('fitai_v1_pre_restore'),before);assert.equal(s.getItem('fitai_v1'),JSON.stringify(next));
 assert.equal(B.checkpointDiary(before,'migration',s),true);assert.equal(s.getItem('fitai_v1_pre_migration'),before);
});
test('verified photo archive detects payload and manifest bit flips beyond header validation',async()=>{
 const blob=await B.packVerified([photo('first')]);
 const opened=await B.unpackArchive(blob);
 assert.equal(opened.verified,true);assert.equal(opened.photos.length,1);
 assert.match(opened.photos[0].backupSha,/^[0-9a-f]{64}$/);
 const bytes=new Uint8Array(await blob.arrayBuffer());
 const flip=bytes.slice();flip[flip.length-1]^=1;await assert.rejects(B.unpack(new Blob([flip])));
 const txt=new TextDecoder().decode(bytes);const pos=txt.indexOf('first');assert.ok(pos>10);
 const changed=bytes.slice();changed[pos]^=1;await assert.rejects(B.unpack(new Blob([changed])));
 assert.equal((await B.unpackArchive(B.pack([photo('first')]))).verified,false);
});
test('photo dedup respects IDs and same-date exact bytes, retaining different dates and different byte content',async()=>{
 const existing=(await B.unpack(await B.packVerified([photo('one')])))[0];
 const different=img.slice();different[14]^=1;
 const additions=await B.unpack(await B.packVerified([photo('duplicate'),photo('one',date2),photo('other-date',date2),photo('other-bytes',date,different),photo('second-copy',date,different)]));
 assert.deepEqual(B.selectPhotos([existing],additions).map(p=>p.id),['other-date','other-bytes']);
});
