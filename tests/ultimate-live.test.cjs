const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../elite-live.js');
const s=()=>({id:'s',date:'2026-12-14',startedAt:1,elapsed:0,pausedAt:null,restUntil:0,exercises:[
 {name:'Грудь',sets:[]},{name:'Спина',sets:[]},{name:'Ноги',sets:[]}],eliteLive:{index:0,goals:{0:2,1:3,2:4}}});
const dto=(weight,kind='Рабочий')=>L.valid({weight,reps:8,kind});
const options=(now,followDrop=false)=>({now,restMs:90000,advance:true,followDrop});
test('reordering retains each exercise goal, sets, current selection and logical pair',()=>{
 const a=s();L.group(a,0,1);a.exercises[0].sets.push(dto(30));
 assert.ok(L.move(a,0,2));assert.deepEqual(a.exercises.map(x=>x.name),['Спина','Ноги','Грудь']);
 assert.equal(a.eliteLive.index,2);assert.equal(L.target(a,0,{}),3);assert.equal(L.target(a,2,{}),2);
 assert.equal(a.exercises[2].sets[0].weight,30);assert.equal(L.paired(a,0),2);assert.equal(L.paired(a,2),0);
 assert.equal(L.move(a,2,99),false);
});
test('super set stamps the linked pair, starts rest on the second movement only, and is reversible',()=>{
 let a=s();L.group(a,0,1);
 let r=L.addLiveSet(a,0,dto(40,'Суперсет'),{},options(100));assert.equal(r.next,1);assert.equal(a.restUntil,0);assert.equal(L.pendingFor(a).kind,'pair');
 assert.ok(L.addLiveSet(a,1,dto(30),{},options(101)).error);
 a=JSON.parse(JSON.stringify(a));
 r=L.addLiveSet(a,1,dto(30,'Суперсет'),{},options(101));assert.equal(r.next,0);assert.equal(a.restUntil,90101);assert.equal(L.pendingFor(a),null);
 assert.equal(a.exercises[0].sets[0].roundId,a.exercises[1].sets[0].roundId);assert.equal(L.workCount(a.exercises[1]),1);
 assert.equal(L.summary(a,1).working,2);
 assert.equal(a.exercises[1].sets[0].recordedAt,101);
 assert.ok(L.undoAction(a));assert.deepEqual(a.exercises[1].sets,[]);assert.equal(a.restUntil,0);assert.equal(L.pendingFor(a).to,1);assert.equal(L.undoAction(a),false);
});
test('drop series requires strictly decreasing weight and keeps rest stopped until its last entry',()=>{
 const a=s();assert.ok(L.addLiveSet(a,0,dto(40,'Дроп-сет'),{},options(99)).error);
 assert.equal(L.addLiveSet(a,0,dto(40),{},options(100,true)).pending.kind,'drop');assert.equal(a.restUntil,0);
 assert.ok(L.addLiveSet(a,1,dto(30,'Дроп-сет'),{},options(101)).error);
 assert.ok(L.addLiveSet(a,0,dto(41,'Дроп-сет'),{},options(101)).error);
 assert.equal(L.addLiveSet(a,0,dto(30,'Дроп-сет'),{},options(102,true)).record.dropFromAt,100);
 assert.equal(L.addLiveSet(a,0,dto(20,'Дроп-сет'),{},options(103)).pending,null);assert.equal(a.restUntil,90103);
 assert.equal(L.workCount(a.exercises[0]),1);assert.equal(L.summary(a,0).volume,720);
});
test('undo survives JSON restore but never deletes a set after another editor changed it',()=>{
 let a=s();L.addLiveSet(a,0,dto(20),{},options(100));
 a=JSON.parse(JSON.stringify(a));a.eliteLive.index=1;assert.ok(L.hasUndo(a));assert.ok(L.undoAction(a));
 assert.equal(a.exercises[0].sets.length,0);assert.equal(a.restUntil,0);
 L.addLiveSet(a,0,dto(20),{},options(100));a.exercises[0].sets.unshift(dto(30));
 assert.equal(L.undoAction(a),false);assert.equal(a.exercises[0].sets.length,2);
});
test('legacy malformed pair does not route; pairing a busy exercise does not leave an orphan',()=>{
 const a=s();a.eliteLive.pairs={0:1,1:2};
 assert.equal(L.paired(a,0),null);
 L.group(a,0,1);assert.equal(L.paired(a,1),0);
 L.group(a,1,2);assert.equal(L.paired(a,0),null);assert.equal(L.paired(a,1),2);assert.equal(L.paired(a,2),1);
});
