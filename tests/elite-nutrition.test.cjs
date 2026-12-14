const test=require('node:test');
const A=require('node:assert/strict');
const E=require('../elite-nutrition');
const serving=(name,grams=100,k=150,p=15,f=4,c=8)=>({name,grams,k,p,f,c,meal:'Обед'});
test('remaining budget clamps overages; ignores invalid recorded numbers',()=>{
 A.deepEqual(E.remaining({k:500,p:10,f:10,c:10},[serving('Плов',200,300,30,8,21),{k:NaN}]),{k:200,p:0,f:2,c:0});
});
test('recommendations penalize overbudget recipes and report excess fields',()=>{
 const r=[{name:'Большой',items:[serving('Плов',500,600,42,18,70)]},{name:'Малый',items:[serving('Яйцо',100,150,15,4,8)]},{name:'Неполный',items:[{name:'Чай',grams:200}]}];
 const out=E.pickRecipes(r,{k:200,p:25,f:8,c:15});
 A.deepEqual(out.map(x=>x.r.name),['Малый','Большой']);
 A.deepEqual(out[0].overs,[]);A.deepEqual(out[1].overs,['k','p','f','c']);
 A.deepEqual(E.pickRecipes(r,{k:0,p:0,f:0,c:0}),[]);
});
test('scaled and replacement foods preserve actual measured weight and use recorded macros',()=>{
 const item={...serving('Рис'),fiber:3,intelMenu:true};
 const f=E.scaleFood(item,250,'Ужин');
 A.equal(f.grams,250);A.equal(f.p,37.5);A.equal(f.fiber,7.5);A.equal(f.intelMenu,undefined);
 const a=E.analogs(item,[serving('РОЛЛ',100,450,4,30,70),serving('рис'),serving('Овёс',200,290,29,8,16)]);
 A.deepEqual(a.map(x=>x.f.name),['Овёс','РОЛЛ']);A.equal(a[0].f.grams,100);A.equal(a[0].f.k,145);
});
test('weekly groceries aggregate only selected source, case/spacing, seven inclusive dates',()=>{
 const days={'2026-12-30':{foodPlan:[serving('  Рис   бурый',120)],food:[serving('Вода',500)]},
  '2027-01-05':{foodPlan:[serving('РИС бурый',80),serving('Яйцо',100)]},
  '2027-01-06':{foodPlan:[serving('Рис бурый',400)]}};
 const out=E.groceries(days,'2026-12-30');
 A.equal(out[0].grams,200);A.equal(out[0].parts,2);
 A.equal(E.groceries(days,'2026-12-30','food')[0].name,'Вода');
 A.deepEqual(E.groceries(days,'2026-02-31'),[]);
});
