const test=require('node:test');
const a=require('node:assert/strict');
const V=require('../elite-voice');
const I=require('../elite-interface');
const B=require('../elite-backup');
test('voice parses bounded Russian numeric commands',()=>{
 a.deepEqual(V.parse('Подход шестьдесят с половиной килограммов восемь повторов.'),{type:'set',weight:60.5,reps:8});
 a.deepEqual(V.parse('Таймер 1,5 минуты'),{type:'timer',seconds:90});
 a.deepEqual(V.parse('Еда рисовая каша сто пятьдесят граммов'),{type:'food',name:'рисовая каша',grams:150});
 a.equal(V.parse('подход 150 кг 1,5 повтора'),null);
 a.equal(V.parse('таймер -30 секунд'),null);
 a.equal(V.parse('таймер 30 минут'),null);
 a.equal(V.parse('удали мои тренировки'),null);
});
test('voice never makes up macros or chooses an ambiguous item',()=>{
 const cmd={name:'каша',grams:200};
 const first={name:'Каша',grams:100,k:98,p:4,f:2,c:16};
 a.equal(V.foodMatch(cmd,{foods:[first]},{}).k,196);
 a.equal(V.foodMatch(cmd,{foods:[first,{...first,k:140}]},{}),null);
 a.equal(V.foodMatch({...cmd,name:'другое'},{foods:[first]},{}),null);
});
test('dashboard rejects duplicate and unrecognized block keys',()=>{
 const p=I.arrangement({order:['water','trends','water','999'],hidden:['energy','energy','rest','junk']});
 a.deepEqual(p.order.slice(0,2),['water','trends']);
 a.equal(p.order.length,8);
 a.deepEqual(p.hidden,['energy','rest']);
});
test('body chart skips missing, planned-only and future days',()=>{
 const log={'2026-02-26':{weight:80,gym:[{sets:3}]},'2026-02-28':{weight:79.4},'2026-03-01':{gymPlan:[{sets:9}]},'2026-03-02':{weight:404}};
 a.deepEqual(I.series(log,{},'2026-03-01',7,'weight').map(x=>x.value),[80,79.4]);
 a.deepEqual(I.series(log,{},'2026-03-01',7,'workouts').map(x=>x.value),[3]);
 a.deepEqual(I.series({}, {'2026-02-28':{waist:83}},'2026-03-01',7,'waist').map(x=>x.value),[83]);
});
const data=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0]);
const photo=(id='one',blob=new Blob([data],{type:'image/png'}))=>({id,date:'2026-12-14',created:Date.UTC(2026,11,14),blob});
test('photo archives round-trip original metadata and bytes without Base64',async()=>{
 const v=await B.unpack(B.pack([photo(),photo('other')]));
 a.deepEqual(v.map(x=>x.id),['one','other']);
 a.equal(v[0].blob.type,'image/png');
 a.deepEqual(new Uint8Array(await v[0].blob.arrayBuffer()),data);
});
test('photo imports reject forged surfaces, duplicates and extra/truncated data',async()=>{
 await a.rejects(()=>B.unpack(new Blob(['anything'])));
 await a.rejects(()=>B.unpack(B.pack([photo(),photo()])));
 await a.rejects(()=>B.unpack(B.pack([photo('bad',new Blob([data],{type:'image/jpeg'}))])));
 const clean=B.pack([photo()]);
 await a.rejects(()=>B.unpack(clean.slice(0,-1)));
 await a.rejects(()=>B.unpack(new Blob([clean,Uint8Array.of(0)])));
});
