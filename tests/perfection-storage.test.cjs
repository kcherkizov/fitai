const test=require('node:test'),a=require('node:assert/strict');
const S=require('../perfection-storage.js');
const fresh=()=>({profile:{},days:{}});
const storage=initial=>{let v=initial;return {getItem:()=>v,setItem:(_,s)=>{v=s},replace:s=>{v=s}}};
test('old tab cannot silently replace a new committed diary',()=>{
 const s=storage(null),first=S.create(()=>s,'fitai_v1',fresh),second=S.create(()=>s,'fitai_v1',fresh);
 const firstValue={...fresh(),days:{'2026-12-01':{gym:[1]}}};a.equal(first.commit(firstValue).ok,true);
 a.equal(second.commit(fresh()).reason,'changed');
 a.deepEqual(JSON.parse(s.getItem()),firstValue);
 a.deepEqual(second.recover(),firstValue);
 a.equal(second.commit({...firstValue,extra:true}).ok,true);
});
test('unreadable state is never replaced with an empty diary',()=>{
 const s=storage('bad'),writer=S.create(()=>s,'d',fresh);
 a.equal(writer.blocked,true);a.equal(writer.commit(fresh()).reason,'unreadable');a.equal(s.getItem(),'bad');
});
test('quota failure keeps the last persisted data available',()=>{
 const s=storage(JSON.stringify(fresh())),writer=S.create(()=>s,'d',fresh);
 s.setItem=()=>{throw new Error('quota')};
 a.equal(writer.commit({...fresh(),x:7}).ok,false);a.deepEqual(writer.previous(),fresh());
});
