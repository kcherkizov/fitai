const test=require('node:test');
const assert=require('node:assert/strict');
const {periods,analyze,packPDF}=require('../elite-report');
const iso=n=>new Date(n).toISOString().slice(0,10);
test('closed Monday weeks and months handle boundaries and leap years',()=>{
 assert.deepEqual(periods('2026-01-02','week').map(p=>p.map(iso)),[['2025-12-22','2025-12-29'],['2025-12-15','2025-12-22']]);
 assert.deepEqual(periods('2024-03-20','month').map(p=>p.map(iso)),[['2024-02-01','2024-03-01'],['2024-01-01','2024-02-01']]);
 assert.throws(()=>periods('2026-02-31','week'));
});
test('consistency and intake compare closed months without counting absent intake as zero',()=>{
 const d={'2026-11-17':{food:[{k:900,p:40,f:35,c:150}],gym:[{name:'Тяга',sets:3,reps:5,weight:100}]},
  '2026-11-18':{food:[{k:1200,p:50,f:45,c:180}],gym:[]},'2026-11-23':{weight:80,gym:[]},
  '2026-12-01':{food:[{k:8888,p:88,f:88,c:88}]}};
 const r=analyze(d,'2026-12-14','month');
 assert.equal(r.now.training,1);assert.equal(r.now.sets,3);assert.equal(r.now.foodDays,2);assert.equal(r.now.span,30);
 assert.deepEqual(r.now.average,[1050,45,40,165]);assert.equal(r.before.average,null);
});
test('strength uses the heaviest working set and compares only matched exercise and muscle',()=>{
 const d={'2026-12-05':{gym:[{name:'Жим лёжа',muscle:'Грудь',sets:2,reps:8,weight:50}]},
  '2026-12-10':{gym:[{name:'Жим лежа',muscle:'Грудь',sets:12,reps:8,weight:99,setDetails:[
   {weight:65,reps:10,kind:'Разминка'},{weight:55,reps:7,kind:'Рабочий'}]},
   {name:'Тяга',muscle:'Спина',sets:3,reps:6,weight:70}]}};
 const r=analyze(d,'2026-12-14');
 assert.equal(r.now.sets,4);assert.deepEqual(r.strength,[{name:'Жим лежа',weight:55,reps:7,previous:50,previousReps:8,delta:5}]);
});
test('PDF export declares exact object offsets and binary JPEG length',async()=>{
 const p=packPDF(new Uint8Array([0xff,0xd8,0xff,0xd9]),10,10);
 const bin=Buffer.from(await p.arrayBuffer()).toString('latin1');
 assert.equal(p.type,'application/pdf');assert.match(bin,/\/Length 4 >>/);assert.match(bin,/^%PDF-1.4/);
 const n=Number(bin.match(/startxref\n(\d+)/)[1]);assert.equal(bin.slice(n,n+4),'xref');
 const refs=bin.slice(n).split('\n').slice(3,8).map(l=>+l.split(' ')[0]);
 refs.forEach((v,i)=>assert.equal(bin.slice(v,v+7),(i+1)+' 0 obj'));
});
