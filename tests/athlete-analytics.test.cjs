const test=require('node:test'),A=require('node:assert/strict');
const t=require('../athlete-analytics');
test('prior range same length across leap day; invalid and long rejected',()=>{
 A.deepEqual(t.bounds('2024-02-29','2024-03-02'),{a:'2024-02-29',b:'2024-03-02',n:3,pa:'2024-02-26',pb:'2024-02-28'});
 A.throws(()=>t.bounds('2024-02-30','2024-03-02'));
 A.throws(()=>t.bounds('2023-02-01','2024-03-02'));
});
test('real and estimated volume separately; sleep and meals skip missing dates',()=>{
 const d={'2024-02-29':{food:[{k:100,p:20,f:5,c:40}],gym:[{sets:2,reps:5,weight:90},{setDetails:[{kind:'Рабочий',reps:8,weight:50},{kind:'Разминка',reps:3,weight:20}]}],weight:80}};
 const s=t.summarize(d,{'2024-02-29':{sleep:7}},'2024-02-29','2024-03-02');
 A.equal(s.k,100);A.equal(s.sleep,7);A.equal(s.volume,400);A.equal(s.estimated,900);A.equal(s.delta,null);A.ok(t.exportCSV(s,s).includes('400'));
});
