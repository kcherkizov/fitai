(function(root,factory){const api=Object.freeze(factory());if(typeof module==='object'&&module.exports)module.exports=api;else root.initConnectData=api.init;})(globalThis,()=>{
'use strict';
const HEAD=['Дата','Приём','Продукт','Граммы','Ккал','Б','Ж','У','Клетчатка','Сахар','Соль','Источник'];
const MAX=4*1024*1024,LIMIT=25000;
function parse(text){
 if(typeof text!=='string'||text.length>MAX)throw Error('Размер CSV превышает 4 МБ.');
 const s=text.replace(/^\ufeff/,'');let i=0;
 const rows=[];
 while(i<s.length){
  const record=[];
  do{
   if(s[i++]!=='"')throw Error('Ожидалось поле CSV в кавычках.');
   let field='',closed=false;
   while(i<s.length){const c=s[i++];if(c!=='"')field+=c;else if(s[i]==='"'){field+='"';i++;}else{closed=true;break;}}
   if(!closed)throw Error('Незакрытые кавычки.');
   record.push(field);
   if(record.length>HEAD.length)throw Error('Лишние столбцы.');
   if(s[i]===';'){i++;continue;}
   break;
  }while(true);
  if(record.length!==HEAD.length)throw Error('Неполная строка CSV.');
  rows.push(record);if(rows.length>LIMIT+1)throw Error('Слишком много строк CSV.');
  if(i===s.length)break;
  if(s[i]==='\r'&&s[i+1]==='\n')i+=2;
  else if(s[i]==='\n')i++;
  else throw Error('Ожидался конец строки CSV.');
 }
 if(rows.length===0||rows[0].some((x,i)=>x!==HEAD[i]))throw Error('Нужен CSV питания, экспортированный из FitAI.');
 const unguard=x=>/^'\s*[=+\-@\t\r]/.test(x)?x.slice(1):x;
 const value=(x,low,high,optional=false)=>{
  if(optional&&x==='')return undefined;
  if(!/^(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(x))throw Error('Неверное число.');
  const n=Number(x);if(!Number.isFinite(n)||n<low||n>high)throw Error('Число вне допустимого диапазона.');
  return n;
 };
 return rows.slice(1).map((cells,i)=>{
  try{
   const [date,mealRaw,nameRaw,g,k,p,f,c,fiber,sugar,salt,sourceRaw]=cells;
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Неверная дата.');
   const meal=unguard(mealRaw),name=unguard(nameRaw),source=unguard(sourceRaw);
   if(!name.trim()||name.length>160||!meal.trim()||meal.length>80||source.length>85||[meal,name,source].some(x=>x.includes('\0')))throw Error('Неверное имя продукта, приём пищи или источник.');
   const food={name,meal,grams:value(g,1,10000),k:value(k,0,100000),p:value(p,0,100000),f:value(f,0,100000),c:value(c,0,100000)};
   if(source)food.source=source;
   for(const [key,num] of [['fiber',fiber],['sugar',sugar],['salt',salt]])if(num!=='')food[key]=value(num,0,10000,true);
   return {date,food};
  }catch(e){throw Error('Строка '+(i+2)+': '+e.message);}
 });
}
const signature=(x)=>JSON.stringify([x.name,x.meal,x.grams,x.k,x.p,x.f,x.c,x.fiber??null,x.sugar??null,x.salt??null,x.source||'']);
function preview(days,rows){
 const counts=new Map(),add=[];
 for(const item of rows){
  const {date,food}=item;
  if(!counts.has(date)){
   const remaining=new Map();
   for(const x of days?.[date]?.food||[]){const k=signature(x);remaining.set(k,(remaining.get(k)||0)+1);}
   counts.set(date,remaining);
  }
  const remaining=counts.get(date),k=signature(food),matched=remaining.get(k)||0;
  if(matched>0)remaining.set(k,matched-1);
  else add.push(item);
 }
 return {add,duplicates:rows.length-add.length};
}
const parts=v=>typeof v==='string'&&/^\d+\.\d+\.\d+$/.test(v)?v.split('.').map(Number):null;
function older(a,b){const x=parts(a),y=parts(b);if(!x||!y)return false;for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]<y[i];}return false;}
const cacheVersion=(name,scope)=>{
 const prefix='fitai-sw:'+scope+':';
 return name.startsWith(prefix)?/^(\d+\.\d+\.\d+)(?:-[a-f0-9]{12,64})?$/.exec(name.slice(prefix.length))?.[1]:null;
};
function retired(names,scope,current,protectedVersions){
 if(!parts(current)||!scope)return [];
 const olderNames=names.map(name=>({name,ver:cacheVersion(name,scope)})).filter(x=>older(x.ver,current));
 olderNames.sort((a,b)=>a.ver===b.ver?0:older(a.ver,b.ver)?1:-1);
 const rollback=olderNames[0]?.ver;
 return olderNames.filter(x=>x.ver!==rollback&&!protectedVersions.includes(x.ver)).map(x=>x.name);
}
function init(ctx){
 const {M,B,details,row,field,q,db,change,needDay,fmt}=ctx;
 const panel=details(q('ultra-profile'),'Центр данных CONNECT');
 const note=M('p','','muted');note.setAttribute('role','status');
 const diag=M('p','','muted');diag.setAttribute('role','status');
 const previewEl=M('div',undefined,'c9-preview');let entries=null;
 const f=field('Импорт CSV питания FitAI','file',{accept:'.csv,text/csv'});
 const sizeText=n=>Number.isFinite(n)?fmt(n/1024)+' КиБ':'недоступно';
 const update=B('Оценить занятое место',async()=>{
  update.disabled=true;
  try{
   const storage=localStorage.getItem('fitai_v1')||'';
   const diaryBytes=new Blob([storage]).size;
   let cachesCount=null, photos=null, origin=null;
   let cachedBytes=null;
   try{if('caches' in window){
    const scope=(await navigator.serviceWorker?.getRegistration())?.scope||new URL('./',location.href).href;
    const names=(await caches.keys()).filter(k=>cacheVersion(k,scope));
    cachesCount=names.length;
    let bytes=0, measured=0, total=0;
    for(const name of names){
     const cache=await caches.open(name), keys=await cache.keys();
     for(const request of keys){if(!request.url.startsWith(scope))continue;total++;
      const h=(await cache.match(request))?.headers.get('Content-Length');
      if(h!==null&&h!==undefined&&/^\d+$/.test(h)&&Number.isSafeInteger(Number(h))){bytes+=Number(h);measured++;}
     }
    }
    cachedBytes=measured?sizeText(bytes)+' по заголовкам ('+measured+' из '+total+' файлов)':null;
   }}catch{}
   try{if(navigator.storage?.estimate)origin=(await navigator.storage.estimate()).usage;}catch{}
   try{if('indexedDB' in window){const d=await ctx.picturesDB();photos=await new Promise((ok,fail)=>{
    const tx=d.transaction('photos','readonly'),r=tx.objectStore('photos').openCursor();let bytes=0;
    r.onsuccess=()=>{const c=r.result;if(c){bytes+=c.value?.blob?.size||0;c.continue();}};tx.oncomplete=()=>ok(bytes);tx.onabort=()=>fail(tx.error);tx.onerror=()=>fail(tx.error);
   });}}catch{}
   diag.textContent='Дневник (UTF-8): '+sizeText(diaryBytes)+' · фото: '+sizeText(photos)+' · кэши версий FitAI: '+(cachesCount??'недоступно')+' (размер: '+(cachedBytes??'недоступно')+') · оценка браузера по всему сайту: '+sizeText(origin)+'.';
  }catch{diag.textContent='Браузер не дал прочитать размер.';}finally{update.disabled=false;}
 });
 async function eligible(){
  if(!navigator.serviceWorker?.controller||!('caches' in window))return [];
  const controller=navigator.serviceWorker.controller, reg=await navigator.serviceWorker.getRegistration();
  if(!reg||reg.active!==controller||reg.waiting||reg.installing||!('MessageChannel'in window))return [];
  const prefix='fitai-sw:'+reg.scope+':';
  const info=await new Promise(ok=>{
   const channel=new MessageChannel();
   const finish=v=>{clearTimeout(timer);channel.port1.close();ok(v);};
   const timer=setTimeout(()=>finish(null),900);
   channel.port1.onmessage=e=>finish(e.data);
   try{controller.postMessage({type:'FITAI_CACHE_INFO'},[channel.port2]);}catch{finish(null);}
  });
  const current=info?.version;
  if(!current||info.scope!==reg.scope||cacheVersion(info.cache||'',reg.scope)!==current||current!==document.querySelector('meta[name="fitai-build"]')?.content)return [];
  const names=await caches.keys();
  if(navigator.serviceWorker.controller!==controller)return [];
  const safe=[];
  for(const name of names.filter(n=>n.startsWith(prefix))){
   const ver=cacheVersion(name,reg.scope);if(!ver)continue;
   const c=await caches.open(name), keys=await c.keys();
   if(keys.length===0||keys.some(r=>!r.url.startsWith(reg.scope)))continue;
   const marker=await c.match(new URL('__fitai_sw_complete__',reg.scope).href);
   try{const meta=await marker?.json();if(meta?.scope!==reg.scope||meta.version!==ver)continue;}catch{continue;}
   safe.push(name);
  }
  if(navigator.serviceWorker.controller!==controller||reg.waiting||reg.installing)return [];
  return retired(safe,reg.scope,current,[current]);
 }
 const clear=B('Удалить только старые кэши FitAI',async()=>{
  clear.disabled=true;
  try{
   const found=await eligible();
   if(!found.length){diag.textContent='Нет кэшей, которые можно безопасно удалить. Текущая и предыдущая версии сохранены.';return;}
   if(!confirm('Удалить '+found.length+' старых кэшей версий? Дневник, фото и резерв предыдущей версии не меняются.'))return;
   const still=await eligible();
   let done=0;for(const name of found.filter(x=>still.includes(x)))if(await caches.delete(name))done++;
   diag.textContent='Удалено старых кэшей: '+done+'. Дневник и фото не менялись.';
  }catch{diag.textContent='Не удалось проверить кэши. Дневник не затронут.';}finally{clear.disabled=false;}
 });
 function refresh(){
  previewEl.replaceChildren();
  if(!entries)return;
  const result=preview(db().days,entries);
  note.textContent='Строк: '+entries.length+'. Новых: '+result.add.length+'. Совпадающих: '+result.duplicates+'.';
  if(!result.add.length)return;
  const sample=M('ul');
  for(const {date,food} of result.add.slice(0,10))sample.append(M('li',date+' · '+food.meal+' · '+food.name+' · '+fmt(food.grams)+' г'));
  previewEl.append(sample,B('Подтвердить импорт CSV',()=>{
   if(!entries)return;
   const before=preview(db().days,entries);
   if(!before.add.length){refresh();return;}
   if(!confirm('Добавить '+before.add.length+' записей в фактический дневник питания? Существующие записи не заменятся.'))return;
   let n=0;
   const saved=change((u,next)=>{
    const current=preview(next.days,entries);
    if(current.add.length!==before.add.length||!current.add.every((x,i)=>x===before.add[i]))return false;
    for(const {date,food} of current.add){needDay(next,date).food.push({...food});n++;}
    return n>0;
   });
   if(saved){entries=null;previewEl.replaceChildren();note.textContent='Добавлено записей: '+n+'.';}
   else{refresh();note.textContent='Импорт не применён: проверь состояние данных и повтори при необходимости.';}
  },'u-primary'));
 }
 f.input.onchange=async()=>{
  const file=f.input.files?.[0];if(!file)return;
  f.input.disabled=true;entries=null;previewEl.replaceChildren();
  try{if(file.size>MAX)throw Error('Размер CSV превышает 4 МБ.');entries=parse(await file.text());refresh();}
  catch(e){note.textContent=e.message||'Не удалось прочитать CSV.';}
  finally{f.input.value='';f.input.disabled=false;}
 };
 const backup=B('Резервные копии и фото',()=>{
  const existing=[...q('ultra-profile').querySelectorAll('details')].find(x=>x.querySelector('summary')?.textContent?.startsWith('Резервная копия'));
  if(existing){existing.open=true;existing.scrollIntoView({block:'start'});}
  else note.textContent='Открой раздел «Резервная копия» в профиле.';
 });
 panel.b.append(M('p','Работает на устройстве, отправки в облако нет. Поддерживается только штатный CSV питания FitAI; JSON и фото остаются в разделе резервных копий.','muted'),f.l,note,previewEl,row(update,clear,backup),diag);
 return {refresh(){}};
}
return {parse,preview,retired,init};
});
