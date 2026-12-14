const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../athlete-cycles.js');
const templates=[{id:'a',name:'Верх',exercises:[{name:'Жим лёжа',muscle:'Грудь'}, {name:'Тяга гантели',muscle:'Спина'}]},
 {id:'b',name:'Низ',exercises:[{name:'Приседания',muscle:'Ноги'}]}];
const config={start:'2026-12-30',weeks:4,baseSets:3,increment:1,reps:8,deloadSets:2,slots:['','a','','b','','','']};
const need=(db,day)=>db.days[day]??(db.days[day]={gym:[],gymPlan:[],food:[],water:0,weight:null});
test('ATHLETE cycles: respects weekday mapping for a mid-week start across New Year',()=>{
 const plan=C.compile(config,templates,{});
 assert.equal(plan.end,'2027-01-26');assert.equal(plan.specs[0].to,'2027-01-05');
 assert.deepEqual(plan.specs[0].sessions.map(x=>[x.day,x.dow,x.template]),[['2026-12-30',3,'Низ'],['2027-01-04',1,'Верх']]);
 assert.deepEqual(plan.specs.map(x=>x.sets),[3,4,5,2]);
 assert.equal(plan.specs[3].sessions[0].deload,true);assert.equal(C.stage(plan).length,8);
});
test('ATHLETE cycles: no arbitrary or missing template fallback, corrupted date/settings refused',()=>{
 for(const bad of [{start:'2026-02-31'},{weeks:14},{baseSets:NaN},{reps:0},{increment:4},{deloadSets:3},{slots:['','','','','','','']},{slots:['','unknown','','','','','']},{baseSets:19,increment:3}]){
  assert.ok(C.compile({...config,...bad},templates,{}).error,JSON.stringify(bad));
 }
 const map=C.templateMap([...templates,{...templates[0]}]);
 assert.equal(map.has('a'),false);assert.equal(map.has('b'),true);
 assert.equal(C.templateMap([{id:'z',name:'Брак',exercises:[{name:'',muscle:'Грудь'}]}]).size,0);
});
test('ATHLETE cycles: preview is pure and never adds conflicting or newly freed dates implicitly',()=>{
 const db={days:{
  '2026-12-30':{gym:[{name:'Факт'}],food:[],water:500},
  '2027-01-04':{gym:[],gymPlan:[{name:'Мой план'}]}
 }};
 const pristine=JSON.stringify(db);
 const p=C.compile(config,templates,db.days);
 assert.equal(JSON.stringify(db),pristine);
 assert.deepEqual(p.specs[0].sessions.map(x=>x.skip),['уже есть записи тренировки','уже есть план тренировки']);
 // A workout was recorded and another day became free after the preview.
 db.days['2027-01-06']={gym:[{name:'Внесли после просмотра'}],food:[]};
 db.days['2026-12-30'].gym=[];
 const r=C.applyPlan(p,db,'cycle-1',need);
 assert.equal(r.added.length,5);assert.deepEqual(r.blocked,['2027-01-06']);
 assert.equal(db.days['2026-12-30'].gymPlan,undefined);
 assert.equal(db.days['2027-01-04'].gymPlan[0].name,'Мой план');
 assert.equal(db.days['2027-01-06'].gym[0].name,'Внесли после просмотра');
 const x=db.days[r.added[0]].gymPlan[0];
 assert.equal(x.cyclePlan.id,'cycle-1');assert.equal(x.cyclePlan.weightUnspecified,true);assert.equal(x.weight,0);
 assert.ok(r.added.every(d=>db.days[d].gym.length===0));
 const again=C.applyPlan(p,db,'cycle-2',need);
 assert.equal(again.added.length,0);
});
test('ATHLETE cycles: preserves independent food/water entries on conflict-free dates, supports steady plan',()=>{
 const db={days:{'2026-12-30':{gym:[],gymPlan:[],food:[{name:'Еда'}],water:200}}};
 const p=C.compile({...config,increment:0,deloadSets:null},templates,db.days);
 assert.ok(p.specs.every(w=>w.sets===3&&w.phase==='Рабочая'));
 const d=C.applyPlan(p,db,'cycle',need);
 assert.ok(d.added.includes('2026-12-30'));
 assert.deepEqual(db.days['2026-12-30'].food,[{name:'Еда'}]);assert.equal(db.days['2026-12-30'].water,200);
});
