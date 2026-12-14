const test=require('node:test');
const assert=require('node:assert/strict');
const {build,groups,createPDF}=require('../ultimate-passport.js');
const cutoff='2026-03-01';
const e=(weight,extra={})=>({name:'Жим лёжа',muscle:'Грудь',weight,reps:6,sets:3,...extra});
test('passport excludes planned data, future and invalid dates, includes valid early body measurements',()=>{
 const p=build({days:{'2025-01-03':{foodPlan:[{}],gymPlan:[e(22)]},'2026-02-31':{gym:[e(10)]},'2026-03-02':{gym:[e(24)]}},ultra:{measures:{'2025-02-03':{waist:80}}}},cutoff);
 assert.equal(p.start,'2025-02-03');assert.equal(p.trainingDays,0);assert.equal(p.activeDays,1);assert.equal(p.measures[0].points[0].v,80);
});
test('weight volume excludes warm-ups and legacy volume retains its separate label',()=>{
 const p=build({days:{'2026-01-02':{gym:[e(90,{sessionId:'a',setDetails:[{weight:30,reps:12,kind:'Разминка'},{weight:90,reps:6,kind:'Рабочий'}]})]},'2026-01-03':{gym:[e(40)]}}},cutoff);
 assert.equal(p.volume,540);assert.equal(p.estimatedVolume,720);assert.equal(p.sets,4);assert.equal(p.sessionCount,1);assert.equal(p.estSessions,1);
});
test('deduplicates sessions across exercise lines and avoids inventing additional same-day session',()=>{
 const p=build({days:{'2026-01-02':{gym:[e(90,{sessionId:'a'}),e(60,{sessionId:'a'}),e(50)]},'2026-01-03':{gym:[e(45,{sessionId:'b'}),e(60,{sessionId:'c'})]}}},cutoff);
 assert.equal(p.sessionCount,3);assert.equal(p.estSessions,0);assert.equal(p.trainingDays,2);
});
test('first, latest and PR metrics differ; no baseline delta is invented',()=>{
 const p=build({days:{'2026-01-02':{weight:80,gym:[e(60)]},'2026-01-03':{weight:79,gym:[e(90)]},'2026-01-04':{gym:[e(75)]}},ultra:{favoriteExercises:['Жим лёжа'],measures:{'2026-01-03':{chest:91}}}},cutoff);
 const x=p.records[0];assert.deepEqual([x.first.weight,x.current.weight,x.best.weight],[60,75,90]);
 assert.equal(p.achievements.filter(a=>a.kind==='record').length,1);assert.equal(p.explicit[0].name,'Жим лёжа');
 assert.match(groups(p,String,String)[0][1][1][1],/один замер/);
});
test('multi-page PDF declares exact page count and offsets for binary streams',async()=>{
 const b=createPDF([new Uint8Array([255,216,255,217]),new Uint8Array([255,216,255,217])],10,10);
 const t=Buffer.from(await b.arrayBuffer()).toString('latin1');
 assert.equal(b.type,'application/pdf');assert.match(t,/\/Count 2/);
 const n=Number(t.match(/startxref\n(\d+)/)[1]);assert.equal(t.slice(n,n+4),'xref');
 const refs=t.slice(n).split('\n').slice(3,11).map(l=>+l.split(' ')[0]);refs.forEach((v,i)=>assert.equal(t.slice(v,v+7),(i+1)+' 0 obj'));
});
