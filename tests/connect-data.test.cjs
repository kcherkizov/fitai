const test=require('node:test');
const a=require('node:assert/strict');
const S=require('../connect-data');
const H=['Дата','Приём','Продукт','Граммы','Ккал','Б','Ж','У','Клетчатка','Сахар','Соль','Источник'];
const r=['2026-12-10','Обед','"Ёж"; каша\n100%',100,112,4,2,20,'','','','.'];
const quote=x=>'"'+String(x).replace(/"/g,'""')+'"';
const csv=(...rows)=>'\uFEFF'+[H,...rows].map(x=>x.map(quote).join(';')).join('\r\n')+'\r\n';
test('canonical CSV handles BOM, semicolons, newlines and escaped quotes inside fields',()=>{
 const x=S.parse(csv(r))[0];
 a.equal(x.food.name,r[2]);a.equal(x.food.grams,100);a.equal(x.food.fiber,undefined);
 const second=[...r];second[2]="'=food";a.equal(S.parse(csv(second))[0].food.name,'=food');
});
test('rejects invalid date/number/format/columns before returning any row',()=>{
 const date=[...r];date[0]='2026-02-31';a.throws(()=>S.parse(csv(r,date)),/Строка 3/);
 const n=[...r];n[3]='1,2';a.throws(()=>S.parse(csv(n)),/Неверное число/);
 a.throws(()=>S.parse(csv(r).replace('"Продукт"','"Название"')),/экспортированный/);
 a.throws(()=>S.parse(csv(r).replace(';"100"',';"100";"extra"')),/Лишние/);
 a.throws(()=>S.parse(csv(r).trimEnd().slice(0,-1)),/Незакрытые/);
});
test('multiset preview dedupes replay, preserves real repeated meals without changes',()=>{
 const rows=S.parse(csv(r,r)), days={'2026-12-10':{food:[{...rows[0].food}]}};
 const p=S.preview(days,rows);a.equal(p.duplicates,1);a.equal(p.add.length,1);a.equal(days['2026-12-10'].food.length,1);
 days['2026-12-10'].food.push(p.add[0].food);a.equal(S.preview(days,rows).add.length,0);
});
test('only retired scoped release caches; keep current, rollback and protected versions',()=>{
 const scope='https://example.test/fitai/', f=v=>'fitai-sw:'+scope+':'+v, hash='-0123456789ab';
 const names=[f('8.0.0'+hash),f('9.0.0'+hash),f('7.5.0'+hash),f('7.0.0'),f('6.0.0'+hash),f('junk'),'fitai-ultra-6.0.0'];
 a.deepEqual(S.retired(names,scope,'9.0.0',['7.5.0']),[f('7.0.0'),f('6.0.0'+hash)]);
 a.deepEqual(S.retired(names,scope,'not a version',[]),[]);
});
