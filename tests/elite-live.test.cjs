const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../elite-live.js');
const work=(weight=52.5,reps=8)=>({kind:'Рабочий',weight,reps});
const exercise=(name='Жим лёжа',muscle='Грудь',sets=[])=>({name,muscle,sets});
test('working sets reject blank data and respect valid reps, weight, RPE and RIR',()=>{
 assert.equal(L.valid({weight:0,reps:5}).weight,0);
 assert.equal(L.valid({weight:'0',reps:5}),null);
 assert.equal(L.valid({weight:50,reps:0}),null);
 assert.equal(L.valid({weight:50,reps:9.5}),null);
 assert.equal(L.valid({weight:50,reps:8,rir:2.5}),null);
 assert.equal(L.valid({weight:50,reps:8,rpe:10.1}),null);
 assert.equal(L.valid({weight:50,reps:8,kind:'глюк'}),null);
 assert.equal(L.valid({weight:50.12399,reps:8,note:' техника '}).weight,50.124);
 assert.equal(L.valid({weight:50.12399,reps:8,note:' техника '}).note,'техника');
});
test('historical suggestion uses same muscle and equivalent spelling; no future or warm-up inference',()=>{
 const ex=exercise(), days={
  '2026-12-09':{gym:[{...ex,setDetails:[work(50,9),work(55,8),{...work(500),kind:'Разминка'}]}, {...exercise('жим лежа','Спина'),setDetails:[work(999)]}]},
  '2026-12-08':{gym:[{...exercise('жим лежа'),weight:43,reps:10,sets:3}]},
  '2026-12-10':{gym:[{...ex,setDetails:[{...work(100),kind:'Разминка'}]}]},
  '2026-12-15':{gym:[{...ex,setDetails:[work(1000)]}]}
 };
 const entries=L.entries(days,ex,'2026-12-11');
 assert.deepEqual(entries.map(r=>[r.date,r.weight,r.detailed]),[['2026-12-09',55,true],['2026-12-08',43,false]]);
 assert.equal(L.previous(ex,entries).set.weight,55);
 assert.equal(L.previous({...ex,sets:[work(57.5)]},entries).set.weight,57.5);
 assert.equal(L.previous(ex,[]),null);
});
test('only completed working sets count for goal and transition',()=>{
 const session={date:'2026-12-14',exercises:[exercise(),exercise('Тяга','Спина'),exercise('Планка','Пресс')],eliteLive:{goals:{0:2,1:1}}};
 session.exercises[0].sets.push(work(),{...work(2),kind:'Разминка'});
 assert.equal(L.nextIndex(session,0,{}),0);
 session.exercises[0].sets.push(work());
 assert.equal(L.nextIndex(session,0,{}),1);
 session.exercises[1].sets.push(work());
 assert.equal(L.nextIndex(session,0,{}),2);
 assert.equal(L.target(session,2,{'2026-12-14':{gymPlan:[{...exercise('Планка','Пресс'),sets:5}]}}),5);
 assert.equal(L.nextIndex(session,2,{}),2);
});
test('summary counts logged moves, all sets and weighted volume without warm-up',()=>{
 const session={name:'Зал',date:'2026-12-14',exercises:[
  exercise('Жим лёжа','Грудь',[work(50,8),{...work(20,10),kind:'Разминка'}]),
  exercise('Отжимания','Грудь',[work(0,20)]),exercise('Тяга','Спина')
 ]};
 assert.deepEqual(L.summary(session,90_000),{name:'Зал',date:'2026-12-14',exercises:2,sets:3,working:2,volume:400,elapsed:90_000});
});
