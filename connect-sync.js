/* FitAI CONNECT: pure local sync model. No browser storage, auth or transport. */
(function(root,factory){const api=Object.freeze(factory());if(typeof module==='object'&&module.exports)module.exports=api;else root.FitConnectSync=api;})(globalThis,()=>{
'use strict';
const kinds=['food','workout','measure','weight','recipe','setting'];
const bad=new Set(['__proto__','prototype','constructor']);
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9._:-]{1,128}$/.test(s)&&!bad.has(s);
const validRev=n=>Number.isSafeInteger(n)&&n>=0;
function canonical(x,depth=0){
 if(depth>32)throw new TypeError('JSON nested too deeply');
 if(x===null||typeof x==='boolean'||typeof x==='string'||typeof x==='number'&&Number.isFinite(x))return x;
 if(Array.isArray(x))return Array.from(x,v=>canonical(v,depth+1));
 if(!x||typeof x!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(x)))throw new TypeError('Expected JSON');
 return Object.fromEntries(Object.keys(x).sort().map(k=>{if(bad.has(k))throw new TypeError('Unsupported key');return [k,canonical(x[k],depth+1)]}));
}
function op(value){
 const {account,kind,id,opId,base,deleted,payload}=value||{};
 if(![account,id,opId].every(validId)||!kinds.includes(kind)||!validRev(base)||typeof deleted!=='boolean'||deleted&&payload!=null||!deleted&&payload==null)throw new TypeError('Invalid mutation');
 return {account,kind,id,opId,base,deleted,payload:deleted?null:canonical(payload)};
}
function row(value){
 const {account,kind,id,revision,deleted,payload}=value||{};
 if(!validRev(revision)||revision<1)throw new TypeError('Invalid revision');
 const {opId,base,...v}=op({account,kind,id,opId:'snapshot',base:revision,deleted,payload});
 return {...v,revision};
}
const sameRecord=(a,b)=>a.account===b.account&&a.kind===b.kind&&a.id===b.id;
const sameData=(a,b)=>a.deleted===b.deleted&&JSON.stringify(a.payload)===JSON.stringify(b.payload);
const sameOperation=(a,b)=>a.opId===b.opId&&sameRecord(a,b)&&a.base===b.base&&sameData(a,b);
// This is only a comparison, never an authorization boundary.
function propose(account,candidate,serverRow=null,receipt=null){
 const local=op(candidate);
 if(!validId(account)||local.account!==account)return {status:'scope-error'};
 const remote=serverRow===null?null:row(serverRow);
 if(remote&&!sameRecord(local,remote))return {status:'scope-error'};
 if(receipt){
  const old=op(receipt.operation);
  const acknowledged=row(receipt.row);
  if(!sameRecord(local,old)||!sameRecord(local,acknowledged)||local.opId!==old.opId||old.account!==account)return {status:'scope-error'};
  if(!sameOperation(old,local)||!sameData(acknowledged,old)||acknowledged.revision!==old.base+1)return {status:'op-id-conflict'};
  return {status:'duplicate',receipt:{operation:old,row:acknowledged}};
 }
 if((remote?.revision||0)!==local.base)return {status:'conflict',local,remote};
 if(local.deleted&&!remote)return {status:'conflict',local,remote};
 if(local.base===Number.MAX_SAFE_INTEGER)return {status:'revision-exhausted'};
 const {base,opId,...shape}=local,result={...shape,revision:base+1};
 return {status:'proposed',row:result,receipt:{operation:local,row:result}};
}
function queue(account,items=[]){
 if(!validId(account)||!Array.isArray(items))throw new TypeError('Invalid account/queue');
 const normalized=items.map(op);
 if(normalized.some(x=>x.account!==account))throw new TypeError('Queue scope mismatch');
 if(new Set(normalized.map(x=>x.opId)).size!==normalized.length||new Set(normalized.map(x=>x.kind+':'+x.id)).size!==normalized.length)throw new TypeError('Duplicate queue identifiers');
 return normalized;
}
function enqueue(account,current,input){
 const previous=queue(account,current),candidate=op(input);
 if(candidate.account!==account)return {status:'scope-error',queue:previous};
 const id=previous.find(x=>x.opId===candidate.opId), pending=previous.find(x=>sameRecord(x,candidate));
 if(id)return {status:sameOperation(id,candidate)?'duplicate':'op-id-conflict',queue:previous};
 if(pending)return {status:'pending-conflict',queue:previous,pending,candidate};
 return {status:'queued',queue:[...previous,candidate]};
}
function acknowledge(account,current,receipt){
 const previous=queue(account,current), old=op(receipt?.operation), result=row(receipt?.row);
 if(old.account!==account||result.account!==account)return {status:'scope-error',queue:previous};
 const saved=previous.find(x=>x.opId===old.opId);
 if(!saved)return {status:'not-pending',queue:previous};
 if(!sameOperation(saved,old)||!sameRecord(old,result)||!sameData(old,result)||result.revision!==old.base+1)return {status:'receipt-conflict',queue:previous};
 return {status:'acknowledged',queue:previous.filter(x=>x.opId!==old.opId)};
}
return {canonical,op,row,propose,queue,enqueue,acknowledge};
});
