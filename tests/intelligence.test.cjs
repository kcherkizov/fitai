const test=require('node:test');
const A=require('node:assert/strict');
const I=require('../intelligence.js');
const now='2026-12-14';
const d=n=>I.shift(now,n);
const well={ready:4,energy:4,fatigue:1,soreness:1,sleep:8};
const sets=(weight=100,reps=12,rir=3,rpe=null)=>Array.from({length:3},()=>({weight,reps,kind:'Рабочий',rir,rpe}));
const exercise=(modify={})=>({name:'Жим лёжа',muscle:'Грудь',sets:3,reps:12,weight:100,setDetails:sets(),...modify});
const data=(a=exercise(),b=exercise(),off=-4)=>({[d(-10)]:{gym:[a]},[d(off)]:{gym:[b]}});
const plan=(days,w={[now]:well},cfg={})=>I.coach(I.workoutIndex(days,now),w,cfg);
test('calendar handles Monday, Sunday and month/year rollover',()=>{
 A.equal(I.monday('2026-12-14'),now);A.equal(I.monday('2026-12-13'),'2026-12-07');A.equal(I.shift('2026-01-01',-1),'2025-12-31');
});
test('nothing invented for empty, legacy, single date or future data',()=>{
 A.deepEqual(plan({}).recs,[]);A.deepEqual(plan(data(exercise({setDetails:undefined}))).recs,[]);
 A.deepEqual(plan({[d(-4)]:{gym:[exercise(),exercise()]},[d(1)]:{gym:[exercise()]}}).recs,[]);
});
test('eligible load change needs two history days and recent wellness',()=>{
 A.equal(plan(data()).recs[0].weight,102.5);
 A.equal(plan(data(),{}).recs[0].action,'hold');
 A.equal(plan(data(),{[d(-5)]:well}).recs[0].action,'hold');
 A.equal(plan(data(),{[now]:well},{step:10}).recs[0].action,'hold');
});
test('repeat range and actual effort: reps only when there is reserve',()=>{
 A.equal(plan(data(exercise({setDetails:sets(100,9)}),exercise({setDetails:sets(100,9)}))).recs[0].lo,10);
 A.equal(plan(data(exercise({setDetails:sets(100,9,3,9)}),exercise({setDetails:sets(100,9,3,9)}))).recs[0].action,'hold');
 A.equal(plan(data(exercise({setDetails:sets(100,12,null,8)}),exercise({setDetails:sets(100,12,null,8)}))).recs[0].action,'weight');
});
test('exclude warm-up and incomparable weight, fitness level never asserted',()=>{
 A.deepEqual(plan(data(exercise({setDetails:sets(95)}))).recs,[]);
 A.deepEqual(plan(data(exercise({setDetails:sets().map(s=>({...s,kind:'Разминка'}))}))).recs,[]);
 A.equal(plan(data(),{[now]:{...well,fatigue:5}}).recs[0].action,'ease');
 A.equal(plan(data(exercise(),exercise(),-1)).recs[0].action,'ease');
 const index=I.workoutIndex(data(),now);
 A.equal(I.load(index,'Спина',{}).state,'no-data');A.equal(I.load(index,'Грудь',{}).state,'unknown');
});
test('only flag deload after repeated fatigue and four regular weeks',()=>{
 const days=Object.fromEntries([-2,-5,-9,-12,-16,-19,-23,-26].map(n=>[d(n),{gym:[exercise()]}]));
 const fatigue=Object.fromEntries([-1,-2,-3].map(n=>[d(n),{...well,ready:1}]));
 A.equal(plan(days,fatigue).light.days,7);A.equal(plan(days).light,null);A.equal(plan(data(),fatigue).light,null);
});
test('recent, consistent weight series uses filled weekly medians, ignores future records',()=>{
 const days=Object.fromEntries(Array.from({length:6},(_,i)=>[-7*i,-7*i-2]).flat().map(i=>[d(i),{weight:80-i*.055}]));
 days[d(1)]={weight:140};
 const f=I.forecast(days,now,77);A.equal(f.n,12);A.ok(f.fast<=f.slow&&f.slow<=16);
 A.equal(I.forecast(days,now,85),null);A.equal(I.forecast(days,now,null),null);A.equal(I.forecast(days,d(15),77),null);
 A.equal(I.forecast(days,now,80).reached,true);
});
test('weekly report distinguishes a blank day from a logged day, excludes current week',()=>{
 const days={[d(-5)]:{food:[{k:1550}],gym:[exercise()],weight:80},[d(-2)]:{weight:81},[now]:{food:[{k:9000}]}};
 const r=I.report(days,{recovery:{}},now);A.equal(r.from,d(-7));A.equal(r.to,d(-1));A.equal(r.now.energy,1550);A.equal(r.now.food,1);A.equal(r.now.weight,80.5);A.equal(r.now.sets,3);
});
test('menu respects recipe slots, preferences, exclusions, goals and does not mutate recipes',()=>{
 const meals=['Завтрак','Обед','Ужин'];
 const recipes=[...meals.map((meal,i)=>({id:String(i),name:'Рецепт '+i,items:[{name:'гречка',meal,grams:400,k:600,p:30,f:20,c:80}]})),
 {id:'x',name:'Исключённый',items:[{name:'арахис',meal:'Завтрак',grams:400,k:600,p:30,f:20,c:80}]}];
 const before=JSON.stringify(recipes);
 const choices=I.menu(recipes,{exclude:'арахис',prefer:'гречка'},now,()=>({k:1800,p:90,f:60,c:240}),meals);
 A.equal(choices.length,7);
 for(const day of choices){A.equal(day.entries.length,3);A.equal(day.within,true);A.deepEqual(day.entries.map(e=>e.recipe.id),['0','1','2']);}
 A.equal(JSON.stringify(recipes),before);
 A.equal(I.menu(recipes,{exclude:'гречка'},now,()=>({k:1800,p:90,f:60,c:240}),meals),null);
});
test('calibration takes robust median, preserves numeric legacy factors, rejects extreme outliers',()=>{
 const reading=x=>({actual:100*x,baseline:100});
 A.equal(I.calibration([]),null);A.equal(I.calibration([1]),1);
 A.ok(I.calibration([reading(1.6)])>1&&I.calibration([reading(1.6)])<1.6);
 A.equal(I.calibration([reading(100),reading(.001)]),null);
 A.ok(I.calibration([reading(1.15),reading(1.2),reading(3)])<1.3);
});
