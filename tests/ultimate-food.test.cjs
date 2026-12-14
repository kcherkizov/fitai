const test=require('node:test');
const assert=require('node:assert/strict');
const F=require('../ultimate-food');
const f=(name,grams=100,k=200,p=8)=>({name,grams,k,p,f:5,c:25,meal:'Обед'});
const r=(id,name,items)=>({id,name,items});
test('confirmed examples only, groups corrected names and computes personal medians',()=>{
 const days={
  '2026-12-10':{food:[{...f('Рис',100,125),ultimateFoodClass:'fried_rice'},f('Просто повтор')]},
  '2026-12-11':{food:[{...f('Рис',200,250),ultimateFoodClass:'fried_rice'},{...f('Другое',100),ultimateFoodClass:'fried_rice'}]},
  '2026-12-20':{food:[{...f('Рис',999),ultimateFoodClass:'fried_rice'}]},
 };
 const got=F.labels(days,'fried_rice','2026-12-14');
 assert.equal(got[0].name,'Рис');assert.equal(got[0].count,2);assert.equal(got[0].grams,150);assert.equal(got[0].density.k,125);
 assert.deepEqual(F.labels(days,'__proto__','2026-12-14'),[]);
});
test('an ingredient match uses recorded ingredients and reports missing entries',()=>{
 const rows=F.ingredients([r('one','Первый',[f('Дикий рис'),f('варёное яйцо')]),r('two','Второй',[f('ирис')])],'рис, яйцо');
 assert.equal(rows.length,1);assert.deepEqual(rows[0].matched,['рис','яйцо']);
 assert.equal(F.ingredients([r('one','Первый',[f('Рис'),f('Яйцо')])],'рис')[0].notListed[0],'Яйцо');
});
test('meal sets use saved portions and assign three explicit slots without changing inputs',()=>{
 const a=[r('a','1',[f('Молоко')]),r('b','2',[f('Крупа',350)]),r('c','3',[f('Рыба')])];
 const out=F.slots(a,['a','b','c']);assert.equal(out[1].grams,350);
 assert.deepEqual(out.map(x=>x.meal),['Завтрак','Обед','Ужин']);
 assert.equal(a[0].items[0].meal,'Обед');assert.equal(F.slots(a,['a','a','c']),null);
});
test('label recognizes decimals, does not confuse kJ or per-serving amounts or conflicting lines',()=>{
 assert.deepEqual(F.parseLabel('На 100 г: 745 кДж / 178 ккал, белки 12,5 г, жиры 4 г, углеводы 21 г'),{k:178,p:12.5,f:4,c:21});
 assert.deepEqual(F.parseLabel('на порцию: 400 ккал, белки 20'),{});
 assert.deepEqual(F.parseLabel('Белки 10 г, белки 12 г, 120 ккал'),{k:120});
 assert.deepEqual(F.parseLabel('700 кДж'),{});
});
test('weekly cost sums normalized names, preserves zero price and lists unpriced entries',()=>{
 const c=F.cost([f('Рис',200),f(' рис ',300),f('Перец',10),f('Вода',10)],[{key:'рис',perKg:100},{key:'вода',perKg:0}]);
 assert.equal(c.total,50);assert.deepEqual(c.missing,['Перец']);assert.equal(c.rows.find(x=>x.key==='рис').grams,500);assert.equal(c.rows.find(x=>x.key==='вода').value,0);
});
