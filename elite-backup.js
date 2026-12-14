/* Export/merge a separate, local binary archive of progress photos. */
(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FitEliteBackup=api;
})(globalThis,()=>{
 'use strict';
 const encoder=new TextEncoder();
 const MAGIC=encoder.encode('FITAI-PHOTOS-1\n');
 const MAGIC2=encoder.encode('FITAI-PHOTOS-2\n');
 const ROOT='fitai_v1',META='fitai_backup_meta',PRE='fitai_v1_pre_restore',MIG='fitai_v1_pre_migration';
 const DIARY_LIMIT=10*1024*1024;
 const digestCheck=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const digest=async data=>{
  if(!globalThis.crypto?.subtle)throw new Error('В этом режиме браузер не может проверить SHA-256. Открой приложение по HTTPS.');
  return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
 };
 const digestBlob=async blob=>digest(await blob.arrayBuffer());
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
 async function packVerified(items){
  // Validate and account for all declared bytes before hashing, then hash one Blob at a time.
  const baseline=pack(items), head=new Uint8Array(await baseline.slice(0,MAGIC.length+4).arrayBuffer());
  const end=MAGIC.length+4+new DataView(head.buffer).getUint32(MAGIC.length);
  const entries=JSON.parse(await baseline.slice(MAGIC.length+4,end).text());
  if(new Set(entries.map(x=>x.id)).size!==entries.length)throw bad();
  for(let i=0;i<entries.length;i++){
   const blob=items[i].blob;
   if(!headerMatches(new Uint8Array(await blob.slice(0,12).arrayBuffer()),entries[i].type))throw bad();
   entries[i].sha=await digestBlob(blob);
  }
  const manifest=JSON.stringify(entries), sha=await digest(encoder.encode(manifest));
  const json=encoder.encode(JSON.stringify({manifest,sha}));
  if(baseline.size-end+json.length+MAGIC2.length+4>MAX_BYTES)throw Error('Архив больше 80 МБ. Крупные фото можно скачать по отдельности.');
  const len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,json.length);
  return new Blob([MAGIC2,len,json,...items.map(x=>x.blob)],{type:'application/octet-stream'});
 }
 async function unpackArchive(blob){
  if(!blob?.slice||blob.size>MAX_BYTES||blob.size<MAGIC.length+6)throw bad();
  const head=new Uint8Array(await blob.slice(0,MAGIC.length+4).arrayBuffer());
  const verified=MAGIC2.every((v,i)=>head[i]===v);
  if(!verified&&!MAGIC.every((v,i)=>head[i]===v))throw bad();
  const len=new DataView(head.buffer).getUint32(MAGIC.length);
  let offset=MAGIC.length+4+len;
  if(len<2||len>1800000||offset>blob.size)throw bad();
  let entries;try{entries=JSON.parse(await blob.slice(MAGIC.length+4,offset).text());}catch{throw bad();}
  if(verified){
   if(typeof entries?.manifest!=='string'||!digestCheck(entries.sha)||await digest(encoder.encode(entries.manifest))!==entries.sha)throw bad();
   try{entries=JSON.parse(entries.manifest)}catch{throw bad();}
  }
  if(!Array.isArray(entries)||entries.length>MAX_FILES||!entries.every(x=>meta(x)&&(!verified||digestCheck(x.sha)))||new Set(entries.map(x=>x.id)).size!==entries.length)throw bad();
  const photos=[];
  for(const entry of entries){
   const next=offset+entry.size;if(next>blob.size)throw bad();
   const bytes=new Uint8Array(await blob.slice(offset,offset+12).arrayBuffer());
   if(!headerMatches(bytes,entry.type))throw bad();
   const piece=blob.slice(offset,next,entry.type);
   if(verified&&await digestBlob(piece)!==entry.sha)throw bad();
   photos.push({id:entry.id,date:entry.date,created:entry.created,blob:piece,...(verified?{backupSha:entry.sha}:{})});
   offset=next;
  }
  if(offset!==blob.size)throw bad();
  return {photos,verified};
 }
 const unpack=async blob=>(await unpackArchive(blob)).photos;
 const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const objectKeysSafe=x=>{
  let visited=0;const work=[[x,0]];
  while(work.length){
   const [node,depth]=work.pop();if(++visited>600000||depth>32)return false;
   if(node&&typeof node==='object'){
    for(const k of Object.keys(node)){
     if(k==='__proto__'||k==='constructor'||k==='prototype')return false;
     const child=node[k];if(child&&typeof child==='object')work.push([child,depth+1]);
    }
   }
  }
  return true;
 };
 function explainDiary(data){
  const ds=Object.keys(data.days).sort();
  const to={dates:ds.length,first:ds[0]||null,last:ds.at(-1)||null,food:0,gym:0,plannedFood:0,plannedGym:0};
  for(const d of Object.values(data.days)){
   to.food+=d.food.length;to.gym+=d.gym.length;
   to.plannedFood+=d.foodPlan?.length||0;to.plannedGym+=d.gymPlan?.length||0;
  }
  return to;
 }
 async function encodeDiary(data,created=new Date().toISOString()){
  const body=JSON.stringify(data);
  const bytes=encoder.encode(body);
  if(bytes.length>DIARY_LIMIT)throw Error('Дневник слишком большой для этого формата.');
  return JSON.stringify({format:'FitAI-diary',version:2,created,sha256:await digest(encoder.encode(created+'\n'+body)),body});
 }
 async function decodeDiary(source,validate){
  if(typeof source!=='string'||encoder.encode(source).length>DIARY_LIMIT+3*1024*1024)throw Error('Файл дневника слишком большой.');
  let obj=JSON.parse(source);
  let verified=false,created=null;
  if(obj?.format==='FitAI-diary'){
   if(obj.version!==2||typeof obj.body!=='string'||typeof obj.created!=='string'||!digestCheck(obj.sha256)||await digest(encoder.encode(obj.created+'\n'+obj.body))!==obj.sha256)
    throw Error('Не совпала контрольная сумма JSON. Не импортирую повреждённую копию.');
   if(typeof obj.created==='string'&&Number.isFinite(Date.parse(obj.created)))created=new Date(obj.created).toISOString();
   obj=JSON.parse(obj.body);verified=true;
  }
  if(!objectKeysSafe(obj)||!validate(obj))throw Error('Данные не похожи на резервную копию дневника FitAI.');
  return {data:obj,verified,created,summary:explainDiary(obj)};
 }
 const canonical=(x)=>{
  if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
  if(!plain(x))return JSON.stringify(x);
  return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 };
 function mergeList(old,fresh,identity=canonical,unique=false){
  const counts=new Map();
  for(const x of old){const k=identity(x);counts.set(k,(counts.get(k)||0)+1);}
  const kept=[...old];let added=0,skipped=0;
  for(const x of fresh){
   const k=identity(x),n=counts.get(k)||0;
   if(n){if(!unique)counts.set(k,n-1);skipped++;}else{kept.push(x);if(unique)counts.set(k,1);added++;}
  }
  return {kept,added,skipped};
 }
 const keyOf=x=>typeof x?.id==='string'&&x.id?'id:'+x.id:canonical(x);
 const groupOf=x=>x?.name&&x?.muscle?String(x.name).toLocaleLowerCase('ru')+'\0'+String(x.muscle).toLocaleLowerCase('ru'):canonical(x);
 function mergeDiary(local,remote){
  const data={...remote,...local, profile:{...remote.profile,...local.profile},days:{...local.days}};
  const tally={newDates:0,added:0,skipped:0};
  const add= (a,b,identity,unique)=>{const r=mergeList(a,b,identity,unique);tally.added+=r.added;tally.skipped+=r.skipped;return r.kept;};
  for(const [date, rd] of Object.entries(remote.days)){
   const ld=data.days[date];
   if(!ld){
    tally.newDates++;
    tally.added+=rd.food.length+rd.gym.length+(rd.foodPlan?.length||0)+(rd.gymPlan?.length||0);
    data.days[date]=rd;continue;
   }
   const merged={...rd,...ld};
   if(ld.weight==null&&rd.weight!=null)merged.weight=rd.weight;
   for(const k of ['food','gym','foodPlan','gymPlan'])
    if(Array.isArray(rd[k]))merged[k]=add(ld[k]||[],rd[k]);
   data.days[date]=merged;
  }
  if(plain(local.profile?.photoWeightCalibration)&&plain(remote.profile?.photoWeightCalibration))
   data.profile.photoWeightCalibration={...remote.profile.photoWeightCalibration,...local.profile.photoWeightCalibration};
  if(plain(local.ultra)&&plain(remote.ultra)){
   const a=local.ultra,b=remote.ultra;data.ultra={...b,...a,settings:{...b.settings,...a.settings},active:a.active??null};
   for(const k of ['recipes','foods','templates','sessions','exercises','favoriteExercises']){
    if(Array.isArray(b[k]))data.ultra[k]=add(a[k]||[],b[k],['recipes','foods','templates','sessions'].includes(k)?keyOf:k==='exercises'?groupOf:canonical,true);
   }
   for(const k of ['measures','recovery','waterLog','restDays'])if(plain(b[k])){
    const merged={...b[k],...a[k]};
    if(k==='measures')for(const [d,z] of Object.entries(b[k]))if(plain(a[k]?.[d]))merged[d]={...z,...a[k][d]};
    // Water total is kept from the local day when it conflicts, so its timeline must stay aligned.
    if(k==='waterLog')for(const d of Object.keys(b[k]))if(Object.hasOwn(local.days,d)&&!Object.hasOwn(a[k]||{},d))delete merged[d];
    data.ultra[k]=merged;
   }
  }
  // An imported in-progress workout never replaces the local one, even if the device has no ULTRA state.
  if(data.ultra?.active&&data.ultra.active!==local.ultra?.active)
   data.ultra={...data.ultra,active:null};
  return {data,tally};
 }
 function checkpointDiary(raw,reason='restore',storage=globalThis.localStorage){
  if(raw==null)return false;
  storage.setItem(reason==='migration'?MIG:PRE,raw);
  return true;
 }
 function commitDiary(beforeRaw,next,storage=globalThis.localStorage){
  const after=JSON.stringify(next);
  if(storage.getItem(ROOT)!==beforeRaw)throw new Error('Дневник изменился после предпросмотра. Открой копию заново.');
  if(!checkpointDiary(beforeRaw,'restore',storage)&&beforeRaw!==null)throw new Error('Не удалось создать контрольную точку.');
  storage.setItem(ROOT,after);return true;
 }
 const photoKey=(date,hash)=>date+'|'+hash;
 async function comparablePhotos(photos){
  const out=[];
  for(const p of photos){
   if(!p?.blob?.arrayBuffer||typeof p.date!=='string')continue;
   const sha=digestCheck(p.backupSha)?p.backupSha:await digestBlob(p.blob);
   out.push({date:p.date,id:p.id,backupSha:sha});
  }
  return out;
 }
 function selectPhotos(existing,incoming){
  const keys=new Set(existing.map(p=>p.id));
  const sums=new Set(existing.filter(p=>digestCheck(p.backupSha)).map(p=>photoKey(p.date,p.backupSha)));
  const add=[];
  for(const p of incoming){
   const sig=photoKey(p.date,p.backupSha);
   if(keys.has(p.id)||sums.has(sig))continue;
   keys.add(p.id);if(digestCheck(p.backupSha))sums.add(sig);
   add.push(p);
  }
  return add;
 }
 function init(ctx){
  const {M,B,details,row,field,q,pictureTask,picturesDB,download,today,db,validateDiary,adoptDiary}=ctx;
  const panel=details(q('ultra-profile'),'Резервная копия ULTIMATE');
  const status=M('p','','muted');status.setAttribute('role','status');
  const last=M('p','','muted');
  const diaryReview=M('div',undefined,'u-list-item');diaryReview.hidden=true;
  const photoReview=M('div',undefined,'u-list-item');photoReview.hidden=true;
  const dateLabel=new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short'});
  const showDate=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?dateLabel.format(new Date(x)):'нет отметки';
  function refreshLast(){
   let state={};try{state=JSON.parse(localStorage.getItem(META))||{};}catch{}
   last.textContent='Последняя подготовка файла: дневник · '+showDate(state.diary)+'; фото · '+showDate(state.photos)+'.';
  }
  function mark(kind){
   try{
    let meta;try{meta=JSON.parse(localStorage.getItem(META));}catch{}
    localStorage.setItem(META,JSON.stringify({...meta,[kind]:new Date().toISOString()}));refreshLast();
   }catch{}
  }
  const exportDiary=async()=>{
   try{
    doc.disabled=true;const snapshot=await encodeDiary(db());
    download(snapshot,'FitAI-дневник-'+today()+'.json','application/json');mark('diary');
    status.textContent='JSON-дневник с SHA-256 подготовлен. Фото в него не входят.';
   }catch(e){status.textContent=e.message||'Не удалось подготовить копию.';}
   finally{doc.disabled=false;}
  };
  const doc=B('Скачать проверяемый JSON',exportDiary,'u-primary');
  const getting=B('Скачать все фото одним файлом',async()=>{
   try{getting.disabled=true;
    const items=await pictureTask('readonly',s=>s.getAll());if(!items.length){status.textContent='Нет фото для выгрузки.';return;}
    download(await packVerified(items),'FitAI-фото-'+today()+'.fitpics');mark('photos');
    status.textContent='Архив с '+items.length+' фото и SHA-256 подготовлен. Храни его отдельно от JSON дневника.';
   }catch(e){status.textContent=e.message||'Архив не удалось подготовить.';}finally{getting.disabled=false}
  });
  const prev=B('Скачать контрольную точку',()=>{
   try{const before=localStorage.getItem(PRE)||localStorage.getItem(MIG);if(!before){status.textContent='Контрольной точки пока нет.';return;}
    download(before,'FitAI-контрольная-точка.json','application/json');}
   catch{status.textContent='Не удалось открыть локальную точку.';}
  });
  const savePoint=B('Создать контрольную точку',()=>{
   try{
    if(!confirm('Сохранить текущий дневник как новую локальную контрольную точку вместо предыдущей? Фото в точку не входят.'))return;
    if(checkpointDiary(localStorage.getItem(ROOT)??JSON.stringify(db())))
     status.textContent='Контрольная точка создана. Скачай её, чтобы сохранить вне браузера.';
   }catch{status.textContent='Не удалось создать точку. Основной дневник не изменён.';}
  });
  const diary=field('Выбрать JSON для объединения','file',{accept:'.json,application/json'});
  const restore=field('Добавить фото из архива','file',{accept:'.fitpics'});
  let showDiary=0,showPhoto=0;
  const clear=(box)=>{box.hidden=true;box.replaceChildren();};
  async function previewDiary(file,legacyStatus){
   const attempt=++showDiary;
   clear(diaryReview);panel.d.open=true;
   if(legacyStatus)legacyStatus.textContent='Предпросмотр открывается в разделе «Резервная копия ULTIMATE».';
   status.textContent='Проверяю файл дневника…';
   try{
    if(file.size>DIARY_LIMIT+3*1024*1024)throw Error('Файл дневника слишком большой.');
    const incoming=await decodeDiary(await file.text(),validateDiary);
    if(attempt!==showDiary)return;
    const c=incoming.summary, before=localStorage.getItem(ROOT);
    const plan=before===null?{data:incoming.data,tally:{newDates:c.dates,added:c.food+c.gym+c.plannedFood+c.plannedGym,skipped:0}}:mergeDiary(JSON.parse(before),incoming.data);
    if(!validateDiary(plan.data))throw Error('Объединённый дневник не проходит проверку. Текущие записи не изменены.');
    const range=c.first?' · '+c.first+' – '+c.last:'';
    const msg=before===null?'Новый дневник можно заполнить из этого файла.':
     'Совпадения не дублируются. При конфликте текущие настройки, вес, вода и замеры останутся на устройстве; завершённые записи из архива добавятся.';
    diaryReview.replaceChildren(M('strong','Предпросмотр дневника'),M('p',c.dates+' дат'+range+' · '+c.food+' продуктов · '+c.gym+' упражнений. В планах: '+c.plannedFood+' продуктов и '+c.plannedGym+' упражнений.'),
     M('p',incoming.verified?'Контрольная сумма SHA-256 совпала. Дата файла: '+showDate(incoming.created)+'.':'Старый формат: структура проверена, контрольной суммы нет.','muted'),
     M('p','Добавится записей: '+plan.tally.added+' · пропустится совпадений: '+plan.tally.skipped+'. '+msg),
     row(B('Объединить дневник',()=>{
      try{
       commitDiary(before,plan.data);
       adoptDiary(plan.data);clear(diaryReview);
       status.textContent='Дневник объединён. Фото не изменены.'+(before===null?'':' Локальная точка создана.');
      }catch(e){status.textContent=e.name==='QuotaExceededError'?'Мало места. Старый дневник остался на месте; скачай копии и освободи место.':(e.message||'Не удалось записать новый дневник.');}
     },'u-primary'),B('Отмена',()=>{clear(diaryReview);status.textContent='Импорт отменён.';})));
    diaryReview.hidden=false;status.textContent='Файл проверен. Без подтверждения изменения не записываются.';
    if(legacyStatus)diaryReview.scrollIntoView?.({block:'nearest'});
   }catch(e){if(attempt===showDiary)status.textContent=e instanceof SyntaxError?'В файле некорректный JSON.':e.message;}
  }
  async function merge(photos,known){
   const db=await picturesDB();
   return new Promise((ok,fail)=>{
    const tx=db.transaction('photos','readwrite'), store=tx.objectStore('photos'), r=store.getAll();
    let added=0;
    tx.oncomplete=()=>ok(added);
    tx.onabort=()=>fail(tx.error||Error('Не сохранилось: проверь свободное место.'));
    r.onsuccess=()=>{
     const current=r.result.map(p=>({id:p.id,date:p.date,backupSha:p.backupSha||known.get(p.id)}));
     for(const p of selectPhotos(current,photos)){store.add(p);added++;}
    };
   });
  }
  diary.input.onchange=async()=>{
   const f=diary.input.files?.[0];if(!f)return;
   diary.input.disabled=true;
   try{await previewDiary(f);}finally{diary.input.value='';diary.input.disabled=false;}
  };
  restore.input.onchange=async()=>{
   const f=restore.input.files?.[0];if(!f)return;
   const attempt=++showPhoto;
   clear(photoReview);restore.input.disabled=true;
   status.textContent='Проверяю архив фото…';
   try{
    const archive=await unpackArchive(f);
    if(!archive.photos.length){status.textContent='В архиве нет фотографий.';return;}
    // Old archives did not carry digests; calculate hashes to avoid duplicates across different IDs.
    const incoming=[];
    for(const p of archive.photos)incoming.push({...p,backupSha:p.backupSha||await digestBlob(p.blob)});
    const existing=await comparablePhotos(await pictureTask('readonly',s=>s.getAll()));
    if(attempt!==showPhoto)return;
    const result=selectPhotos(existing,incoming),first=archive.photos.map(p=>p.date).sort();
    photoReview.replaceChildren(M('strong','Предпросмотр фото'),M('p',incoming.length+' фото · '+first[0]+' – '+first.at(-1)+'. Будет добавлено: '+result.length+'; совпадений: '+(incoming.length-result.length)+'.'),
     M('p',archive.verified?'Целостность архива и фото проверена по SHA-256.':'Старый архив: структура и типы проверены, исходной контрольной суммы нет.','muted'),
     row(B('Подтвердить импорт фото',async()=>{
      const buttons=[...photoReview.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
      try{
       const n=await merge(incoming,new Map(existing.map(p=>[p.id,p.backupSha])));
       clear(photoReview);status.textContent='Добавлено: '+n+' · уже было: '+(incoming.length-n)+'.';
      }catch(e){status.textContent=e.message||'Не удалось восстановить фото.';buttons.forEach(b=>b.disabled=false);}
     },'u-primary'),B('Отмена',()=>{clear(photoReview);status.textContent='Импорт фото отменён.';})));
    photoReview.hidden=false;status.textContent='Фото не записываются до подтверждения.';
   }catch(e){status.textContent=e.message||'Не удалось восстановить.';}
   finally{restore.input.value='';restore.input.disabled=false;}
  };
  panel.b.append(M('p','Полная копия состоит из двух файлов: JSON дневника и отдельный архив фото. Контрольные точки на устройстве тоже могут исчезнуть при очистке данных сайта или удалении приложения. Храни скачанные файлы вне браузера в приватном месте.','muted'),
   last,row(doc,prev),savePoint,diary.l,diaryReview);
  if('indexedDB'in window)panel.b.append(getting,restore.l,photoReview);
  else panel.b.append(M('p','Хранилище фото недоступно в этом режиме.','muted'));
  panel.b.append(status);refreshLast();
  return {exportDiary,previewDiary};
 }
 return {pack,unpack,init,packVerified,unpackArchive,encodeDiary,decodeDiary,explainDiary,mergeDiary,checkpointDiary,commitDiary,selectPhotos};
});
