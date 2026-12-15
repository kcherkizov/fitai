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
test('exercise history unifies aliases, keeps muscle variants separate and ignores warm-up',()=>{
 const d={'2024-02-29':{gym:[{name:' Жим  лёжа ',muscle:'Грудь',setDetails:[{kind:'Рабочий',weight:60,reps:5},{kind:'Разминка',weight:100,reps:8}]},{name:'Жим лёжа',muscle:'Грудь',weight:60,reps:5,sets:3},{name:'Жим лёжа',muscle:'Руки',weight:80,reps:5}]},'2024-03-01':{gym:[{name:'жим лежа',muscle:'грудь',weight:65,reps:4}]},'2024-03-03':{gym:[{name:'жим лежа',muscle:'грудь',weight:300,reps:2}]}};
 const history=t.exerciseHistory(d,'2024-02-28','2024-03-02');
 A.equal(history.length,2);
 const g=history.find(x=>x.muscle==='Грудь');
 A.deepEqual(g.days.map(x=>[x.date,x.best.weight,x.best.precise,x.sets,x.volume,x.legacy]),[
  ['2024-02-29',60,true,1,300,true],['2024-03-01',65,false,0,0,true]
 ]);
});
test('exercise history has no fake stats for empty and warmup-only days',()=>{
 const d={'2024-03-01':{gym:[null,{name:'Тяга',setDetails:[{kind:'Разминка',weight:20,reps:8},{kind:'Рабочий',weight:-1,reps:8}]}]}};
 A.deepEqual(t.exerciseHistory(d,'2024-03-01','2024-03-07'),[]);
});
