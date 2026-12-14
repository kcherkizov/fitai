const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../elite-live.js');
const move=(name,muscle='Грудь')=>({name,muscle,equipment:'Штанга',note:'',sets:[]});
const session=()=>({id:'athlete',date:'2026-12-14',startedAt:1,elapsed:0,pausedAt:null,restUntil:0,
 exercises:[move('Жим'),move('Разводка'),move('Тяга','Спина')],eliteLive:{index:0,goals:{0:3,1:2,2:4}}});
const dto=(weight,kind='Рабочий')=>L.valid({weight,reps:8,kind});
const options=(now,followDrop=false)=>({now,restMs:90000,advance:true,followDrop});
test('ATHLETE: preferring exact plates and fewest discs with bounded pair inventory',()=>{
 const stock=L.parsePlates('20 × 2; 10 x 3; 5 х 1;\n2,5 * 2');
 assert.deepEqual(stock,[{weight:20,pairs:2},{weight:10,pairs:3},{weight:5,pairs:1},{weight:2.5,pairs:2}]);
 assert.deepEqual(L.plates(65,20,stock),{total:65,gap:0,exact:true,perSide:[{weight:20,perSide:1},{weight:2.5,perSide:1}]});
 assert.deepEqual(L.plates(66,20,stock),{total:65,gap:1,exact:false,perSide:[{weight:20,perSide:1},{weight:2.5,perSide:1}]});
 assert.deepEqual(L.plates(120,20,[{weight:10,pairs:1}]),{total:40,gap:80,exact:false,perSide:[{weight:10,perSide:1}]});
 assert.deepEqual(L.plates(20,20,[]),{total:20,gap:0,exact:true,perSide:[]});
 assert.equal(L.plates(15,20,stock),null);assert.equal(L.plates(20.001,20,stock),null);
 assert.equal(L.parsePlates('20 × -1'),null);
 assert.equal(L.parsePlates('20 × 21; 20 × 30'),null);
});
test('ATHLETE: bounded DP matches brute force, including cases a greedy choice misses',()=>{
 for(let z=0;z<80;z++){
  const stock=Array.from({length:3},(_,i)=>({weight:([7.5,5,2.25][i]+(z%7)*.25),pairs:1+((z+i*3)%4)}));
  const target=20+z*.75,n=stock.map(x=>x.pairs);
  let best=20,c=Infinity;
  for(let i=0;i<=n[0];i++)for(let j=0;j<=n[1];j++)for(let k=0;k<=n[2];k++){
   const total=20+2*(stock[0].weight*i+stock[1].weight*j+stock[2].weight*k);
   if(total<=target&&(total>best||total===best&&i+j+k<c)){best=total;c=i+j+k;}
  }
  const plan=L.plates(target,20,stock);
  assert.equal(plan.total,best);assert.equal(plan.perSide.reduce((a,x)=>a+x.perSide,0),c);
 }
});
test('ATHLETE: exercise-specific rest transfers on reorder and controls second superset movement only',()=>{
 let s=session();assert.equal(L.exerciseRest(s,0,85),85);
 assert.equal(L.setExerciseRest(s,0,4),false);
 assert.ok(L.setExerciseRest(s,0,25));assert.ok(L.setExerciseRest(s,1,55));L.group(s,0,1);
 assert.ok(L.move(s,0,1));assert.equal(L.exerciseRest(s,0,90),55);assert.equal(L.exerciseRest(s,1,90),25);
 assert.equal(L.addLiveSet(s,0,dto(35,'Суперсет'),{},options(100)).record.restSeconds,undefined);assert.equal(s.restUntil,0);
 assert.equal(L.addLiveSet(s,1,dto(45,'Суперсет'),{},options(101)).record.restSeconds,25);assert.equal(s.restUntil,25101);
 s=JSON.parse(JSON.stringify(s));assert.equal(L.exerciseRest(s,1,90),25);
 assert.ok(L.setExerciseRest(s,1,null));assert.equal(L.exerciseRest(s,1,90),90);
});
test('ATHLETE: substitution rejects across-group, same/duplicate, and paired exercises; unused move is undoable',()=>{
 const s=session();L.group(s,0,1);
 assert.ok(L.substitute(s,0,move('Жим 2'),{}).error);
 L.group(s,0,null);
 assert.ok(L.substitute(s,0,move('Тяга новая','Спина'),{}).error);
 assert.ok(L.substitute(s,0,move('Разводка'),{}).error);
 assert.ok(L.substitute(s,0,move('Жим'),{}).error);
 const r=L.substitute(s,0,move('Жим 2'),{});assert.deepEqual(r,{index:0,split:false});
 assert.equal(s.exercises[0].name,'Жим 2');assert.equal(L.target(s,0,{}),3);
 assert.ok(L.undoAction(s));assert.equal(s.exercises[0].name,'Жим');
});
test('ATHLETE: substitution after a set preserves the original and transfers only remaining sets',()=>{
 let s=session();L.setExerciseRest(s,0,70);L.setExerciseRest(s,1,40);
 L.addLiveSet(s,0,dto(60),{},options(100));
 const original=s.exercises[0], saved={...original,sets:[...original.sets]};
 const r=L.substitute(s,0,move('Жим 2'),{});assert.deepEqual(r,{index:1,split:true});
 assert.deepEqual(s.exercises[0],saved);assert.equal(L.target(s,1,{}),2);
 assert.equal(L.exerciseRest(s,1,90),70);assert.equal(L.exerciseRest(s,2,90),40);
 assert.ok(L.addLiveSet(s,0,dto(50),{},options(110)).error);
 s=JSON.parse(JSON.stringify(s));assert.ok(L.undoAction(s));
 assert.deepEqual(s.exercises.map(x=>x.name),['Жим','Разводка','Тяга']);
 assert.deepEqual(s.exercises[0],saved);assert.equal(L.exerciseRest(s,1,90),40);
});
test('ATHLETE: substitution is blocked during an open series and after target completion',()=>{
 const s=session();s.eliteLive.goals[0]=1;
 L.addLiveSet(s,0,dto(60),{},options(100,true));
 assert.ok(L.substitute(s,0,move('Жим 2'),{}).error);
 L.addLiveSet(s,0,dto(30,'Дроп-сет'),{},options(101));
 assert.ok(L.substitute(s,0,move('Жим 2'),{}).error);
 assert.equal(s.exercises[0].sets.length,2);
});
