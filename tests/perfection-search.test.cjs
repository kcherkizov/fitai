const test=require('node:test');
const assert=require('node:assert/strict');
const {collect,search}=require('../perfection-search');
const data={ultra:{recipes:[{name:'Творожная запеканка',items:[{name:'Творог'}]}],foods:[{name:'Кефир',code:'1234'}]},days:{
'2026-12-10':{food:[{name:'Кефир',meal:'Ужин'}],gym:[{name:'Жим лёжа',muscle:'Грудь'}],weight:81.25},
'2026-12-11':{food:[{name:'Кефир',meal:'Завтрак'}]}
}};
test('search maps real diary results to matching date and tab',()=>{
 const i=collect(data);
 assert.equal(search(i,'жим лежа')[0].date,'2026-12-10');
 assert.equal(search(i,'кефир завтрак')[0].page,'food');
 assert.equal(search(i,'81,25')[0].kind,'Взвешивание');
 assert.equal(search(i,'творог')[0].kind,'Рецепт');
 assert.equal(search(i,'1234')[0].kind,'Каталог');
});
test('unknown content is never fabricated; empty search offers actions only',()=>{
 const i=collect({});
 assert.ok(search(i,'').every(r=>r.kind==='Действие'));
 assert.deepEqual(search(i,'жим 295'),[]);
 assert.equal(search(i,'live')[0].page,'live');
});
test('result limit and newest diary match ordering',()=>{
 const i=collect(data);
 const hits=search(i,'кефир',2);
 assert.equal(hits.length,2);
 assert.equal(hits[0].date,'2026-12-11');
});
