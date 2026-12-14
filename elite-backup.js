/* Export/merge a separate, local binary archive of progress photos. */
(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FitEliteBackup=api;
})(globalThis,()=>{
 'use strict';
 const MAGIC=new TextEncoder().encode('FITAI-PHOTOS-1\n');
 const types=new Set(['image/jpeg','image/png','image/webp']);
 const MAX_BYTES=80*1024*1024,MAX_FILES=2400;
 const validDate=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;};
 const bad=()=>new Error('Файл не является корректной копией фото FitAI.');
 const meta=x=>x&&typeof x.id==='string'&&x.id.length>=1&&x.id.length<=120&&validDate(x.date)&&Number.isSafeInteger(x.created)&&x.created>=0&&x.created<=8640000000000000&&Number.isInteger(x.size)&&x.size>=12&&x.size<=10*1024*1024&&types.has(x.type);
 function pack(items){
  if(!Array.isArray(items)||items.length>MAX_FILES)throw Error('Слишком много фото для одного архива.');
  const entries=items.map(x=>({id:x.id,date:x.date,created:x.created,size:x.blob?.size,type:x.blob?.type}));
  if(entries.some(x=>!meta(x)))throw Error('Есть фото неподдерживаемого типа.');
  const json=new TextEncoder().encode(JSON.stringify(entries));
  const size=entries.reduce((a,x)=>a+x.size,0)+json.length+MAGIC.length+4;
  if(size>MAX_BYTES)throw Error('Архив больше 80 МБ. Крупные фото можно скачать по отдельности.');
  const len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,json.length);
  return new Blob([MAGIC,len,json,...items.map(x=>x.blob)],{type:'application/octet-stream'});
 }
 const headerMatches=(bytes,type)=>{
  if(type==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(type==='image/png')return [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  return [82,73,70,70].every((v,i)=>bytes[i]===v)&&[87,69,66,80].every((v,i)=>bytes[i+8]===v);
 };
 async function unpack(blob){
  if(!blob?.slice||blob.size>MAX_BYTES||blob.size<MAGIC.length+6)throw bad();
  const head=new Uint8Array(await blob.slice(0,MAGIC.length+4).arrayBuffer());
  if(!MAGIC.every((v,i)=>head[i]===v))throw bad();
  const len=new DataView(head.buffer).getUint32(MAGIC.length);
  let offset=MAGIC.length+4+len;
  if(len<2||len>1200000||offset>blob.size)throw bad();
  let entries;try{entries=JSON.parse(await blob.slice(MAGIC.length+4,offset).text());}catch{throw bad();}
  if(!Array.isArray(entries)||entries.length>MAX_FILES||!entries.every(meta)||new Set(entries.map(x=>x.id)).size!==entries.length)throw bad();
  const photos=[];
  for(const entry of entries){
   const next=offset+entry.size;if(next>blob.size)throw bad();
   const bytes=new Uint8Array(await blob.slice(offset,offset+12).arrayBuffer());
   if(!headerMatches(bytes,entry.type))throw bad();
   photos.push({id:entry.id,date:entry.date,created:entry.created,blob:blob.slice(offset,next,entry.type)});
   offset=next;
  }
  if(offset!==blob.size)throw bad();
  return photos;
 }
 function init(ctx){
  const {M,B,details,row,field,q,pictureTask,picturesDB,download,today}=ctx;
  const panel=details(q('ultra-profile'),'Резервная копия ELITE');
  const status=M('p','','muted');status.setAttribute('role','status');
  const getting=B('Скачать все фото одним файлом',async()=>{
   try{getting.disabled=true;
    const items=await pictureTask('readonly',s=>s.getAll());if(!items.length){status.textContent='Нет фото для выгрузки.';return;}
    download(pack(items),'FitAI-фото-'+today()+'.fitpics');
    status.textContent='Архив с '+items.length+' фото подготовлен. Храни его отдельно от JSON дневника.';
   }catch(e){status.textContent=e.message||'Архив не удалось подготовить.';}finally{getting.disabled=false}
  });
  const doc=B('Скачать JSON дневника',()=>window.backup());
  const prev=B('Скачать JSON до последнего восстановления',()=>{
   try{const before=localStorage.getItem('fitai_v1_pre_restore');if(!before){status.textContent='Предыдущая копия отсутствует.';return;}
    download(before,'FitAI-до-восстановления.json','application/json');}catch{status.textContent='Не удалось открыть локальную копию.';}
  });
  const restore=field('Добавить фото из архива','file',{accept:'.fitpics'});
  async function merge(photos){
   const db=await picturesDB();
   return new Promise((ok,fail)=>{
    const tx=db.transaction('photos','readwrite'), store=tx.objectStore('photos'), r=store.getAllKeys();
    let added=0;
    tx.oncomplete=()=>ok(added);
    tx.onabort=()=>fail(tx.error||Error('Не сохранилось: проверь свободное место.'));
    r.onsuccess=()=>{
     const keys=new Set(r.result);
     for(const photo of photos)if(!keys.has(photo.id)){store.add(photo);keys.add(photo.id);added++;}
    };
   });
  }
  restore.input.onchange=async()=>{
   const f=restore.input.files?.[0];if(!f)return;
   restore.input.disabled=true;
   try{
    const list=await unpack(f);
    if(!list.length){status.textContent='В архиве нет фотографий.';return;}
    if(!confirm('Добавить из архива до '+list.length+' фото? Существующие фото не заменятся, дневник не изменится.'))return;
    const n=await merge(list);
    status.textContent='Добавлено: '+n+' · уже было: '+(list.length-n)+'.';
   }catch(e){status.textContent=e.message||'Не удалось восстановить.';}
   finally{restore.input.value='';restore.input.disabled=false;}
  };
  panel.b.append(M('p','Полная копия состоит из двух файлов: JSON дневника с настройками и отдельный архив фото. В файлах есть личные данные. Храни их там, где никто посторонний не получит доступ.','muted'),row(doc,prev));
  if('indexedDB'in window)panel.b.append(getting,restore.l);
  else panel.b.append(M('p','Хранилище фото недоступно в этом режиме.','muted'));
  panel.b.append(status);
 }
 return {pack,unpack,init};
});
