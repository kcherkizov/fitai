const test=require('node:test');
const a=require('node:assert/strict');
const S=require('../connect-sync');
const item=(v={})=>({account:'test-A',kind:'weight',id:'item',opId:'op-1',base:0,deleted:false,payload:{value:82},...v});
test('new row and explicit edit proposals are pure, monotonic and cloned',()=>{
 const input=item();const start=S.propose('test-A',input);
 const next=S.propose('test-A',item({opId:'op-2',base:1,payload:{value:80}}),start.row);
 a.equal(start.row.revision,1);a.equal(next.row.revision,2);
 input.payload.value=0;a.equal(start.row.payload.value,82);
});
test('same record conflict keeps both changes and never writes stale updates',()=>{
 const original=S.propose('test-A',item()).row;
 const pending=item({opId:'second',base:0,payload:{value:81}});
 const output=S.propose('test-A',pending,original);
 a.equal(output.status,'conflict');a.equal(output.local.payload.value,81);a.equal(output.remote.payload.value,82);a.equal(output.row,undefined);
});
test('tombstone prevents stale resurrection and has no payload',()=>{
 const original=S.propose('test-A',item()).row;
 const result=S.propose('test-A',item({opId:'del',base:1,deleted:true,payload:null}),original);
 a.equal(result.row.deleted,true);a.equal(result.row.payload,null);
 a.equal(S.propose('test-A',item({opId:'edit',base:1}),result.row).status,'conflict');
});
test('receipts support exact retry with no duplicate new revision',()=>{
 const x=S.propose('test-A',item());
 a.equal(S.propose('test-A',item(),x.row,x.receipt).status,'duplicate');
 a.equal(S.propose('test-A',item({payload:{value:14}}),x.row,x.receipt).status,'op-id-conflict');
});
test('account scope checked for operations, snapshots, receipts and queue',()=>{
 const r=S.propose('test-A',item());
 a.equal(S.propose('test-B',item()).status,'scope-error');
 a.equal(S.propose('test-A',item(),{...r.row,account:'test-B'}).status,'scope-error');
 a.equal(S.enqueue('test-A',[],item({account:'test-B'})).status,'scope-error');
 a.throws(()=>S.queue('test-A',[item({account:'test-B'})]));
 a.equal(S.acknowledge('test-A',[item()],{...r.receipt,row:{...r.row,account:'test-B'}}).status,'scope-error');
});
test('queue does not drop pending work until an exact verified receipt',()=>{
 const q=S.enqueue('test-A',[],item()).queue;
 a.equal(S.enqueue('test-A',q,item()).status,'duplicate');
 a.equal(S.enqueue('test-A',q,item({opId:'other',payload:{value:99}})).status,'pending-conflict');
 const x=S.propose('test-A',item());
 a.equal(S.acknowledge('test-A',q,{...x.receipt,row:{...x.row,revision:3}}).status,'receipt-conflict');
 a.deepEqual(S.acknowledge('test-A',q,x.receipt).queue,[]);
 a.equal(q.length,1);
});
test('unsafe JSON and invalid revisions rejected',()=>{
 a.throws(()=>S.op(item({base:-1})));
 a.throws(()=>S.op(item({payload:JSON.parse('{"__proto__":{}}')})));
 a.throws(()=>S.op(item({payload:{value:NaN}})));
});
