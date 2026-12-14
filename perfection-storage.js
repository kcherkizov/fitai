/* Detect competing-tab and failed localStorage writes. Never replace unreadable data. */
(function(root,factory){const api=Object.freeze(factory());if(typeof module==='object'&&module.exports)module.exports=api;else root.FitPerfectionStorage=api;})(globalThis,()=>{
 'use strict';
 const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 function decode(raw,fresh){
  if(raw===null)return fresh();
  const x=JSON.parse(raw);
  if(!obj(x)||!obj(x.days)||!obj(x.profile))throw new Error('Дневник не читается. Файл в браузере не заменён.');
  return x;
 }
 function create(getStorage,key,fresh){
  let raw=null,error=null;
  function recover(){
   try{raw=getStorage().getItem(key);const data=decode(raw,fresh);error=null;return data;}
   catch(e){error=e;return fresh();}
  }
  const initial=recover();
  function commit(value){
   if(error)return {ok:false,reason:'unreadable'};
   try{
    const disk=getStorage();
    if(disk.getItem(key)!==raw)return {ok:false,reason:'changed'};
    const next=JSON.stringify(value);
    if(next!==raw)disk.setItem(key,next);
    raw=next;return {ok:true};
   }catch{return {ok:false,reason:'storage'};}
  }
  return {initial,commit,recover,previous:()=>decode(raw,fresh),get blocked(){return !!error;}};
 }
 return {create,decode};
});
