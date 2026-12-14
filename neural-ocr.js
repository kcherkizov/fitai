/* FitAI LABEL AI: isolated Tesseract.js 5.1.1 worker. Images never leave this origin. */
(function(root,factory){const api=Object.freeze(factory(root));if(typeof module==='object'&&module.exports)module.exports=api;else{root.initNeuralOCR=api.init;root.FitNeuralOCR=api}})(globalThis,root=>{
'use strict';
const ORIGIN='https://cdn.jsdelivr.net/npm/';
const CACHE='fitai-label-model-5.1.1-rus-eng-v1';
const ASSETS=Object.freeze({
 worker:Object.freeze({path:'tesseract.js@5.1.1/dist/worker.min.js',sha:'aca1229639fc9907d86f96e825955a2b7c5716d17f3bc3acd71f9c7ab66181fc',max:160000}),
 core:Object.freeze({path:'tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js',sha:'8f04aa0cc81e7bde33f80e92fa01a7a665f0b4884d098acf5de9c7104a11dfaa',max:4300000}),
 rus:Object.freeze({path:'@tesseract.js-data/rus@1.0.0/4.0.0_best_int/rus.traineddata.gz',sha:'f51f5edc992249ff9b70a227b22f242dfa47b2b1bbc7ae0ea74908640c101f6a',max:3300000}),
 eng:Object.freeze({path:'@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz',sha:'45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91',max:3400000})
});
const FILE_LIMIT=12*1024*1024, PIXEL_LIMIT=32e6, SIDE_LIMIT=9000, OUTPUT_SIDE=2000;
const aborted=()=>new DOMException('Aborted','AbortError');
function check(signal){if(signal?.aborted)throw aborted();}
function dimensions(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<12)return null;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(v.getUint32(0)===0x89504e47&&v.getUint32(4)===0x0d0a1a0a&&bytes.length>=24&&v.getUint32(12)===0x49484452)
  return {type:'png',width:v.getUint32(16),height:v.getUint32(20)};
 if(v.getUint16(0)!==0xffd8)return null;
 const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
 let i=2;
 while(i+9<bytes.length){
  if(bytes[i++]!==255)return null;
  while(bytes[i]===255)i++;
  const marker=bytes[i++];
  if(marker===0xd9||marker===0xda)return null;
  if(marker===1||marker>=0xd0&&marker<=0xd7)continue;
  const length=v.getUint16(i);
  if(length<2||i+length>bytes.length)return null;
  if(sof.has(marker)&&length>=8)return {type:'jpeg',width:v.getUint16(i+5),height:v.getUint16(i+3)};
  i+=length;
 }
 return null;
}
function within(d){return !!d&&Number.isInteger(d.width)&&Number.isInteger(d.height)&&d.width>0&&d.height>0&&d.width<=SIDE_LIMIT&&d.height<=SIDE_LIMIT&&d.width*d.height<=PIXEL_LIMIT;}
async function asset(desc,signal,onCache){
 const url=ORIGIN+desc.path;
 let cache;
 try{cache=await root.caches?.open(CACHE);}catch{}
 check(signal);
 const cached=cache?await cache.match(url).catch(()=>null):null;
 if(cached){
  try{const a=await readVerified(cached,desc,signal);onCache(true);return a;}
  catch(e){if(signal?.aborted)throw e;await cache.delete(url).catch(()=>{});}
 }
 onCache(false);
 const res=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'default'});
 if(!res.ok)throw Error('Asset download failed');
 // Clone only after validating declared size; cache only verified model bytes.
 const data=await readVerified(res,desc,signal);
 if(cache)try{await cache.put(url,new Response(data,{headers:{'Content-Type':'application/octet-stream'}}));}catch{}
 return data;
}
async function readVerified(res,desc,signal){
 check(signal);
 if(Number(res.headers.get('content-length'))>desc.max)throw Error('Asset size');
 let a;
 if(res.body?.getReader){
  const reader=res.body.getReader(), chunks=[];
  let length=0;
  try{
   while(true){check(signal);const x=await reader.read();if(x.done)break;
    length+=x.value.byteLength;if(length>desc.max)throw Error('Asset size');
    chunks.push(x.value);
   }
  }catch(e){try{await reader.cancel();}catch{}throw e;}finally{reader.releaseLock();}
  a=new Uint8Array(length);let off=0;
  for(const x of chunks){a.set(x,off);off+=x.byteLength;}
 }else a=new Uint8Array(await res.arrayBuffer());
 if(a.byteLength>desc.max)throw Error('Asset size');
 const digest=new Uint8Array(await root.crypto.subtle.digest('SHA-256',a));
 const hex=Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
 if(hex!==desc.sha)throw Error('Asset integrity');
 check(signal);
 return a;
}
async function imageBytes(file,signal,angle=0){
 if(!file?.size||file.size>FILE_LIMIT)throw Error('Открой JPG или PNG размером до 12 МБ.');
 const header=new Uint8Array(await file.slice(0,Math.min(file.size,1024*1024)).arrayBuffer());
 const d=dimensions(header);
 if(!within(d))throw Error('Нужен JPG или PNG до 32 мегапикселей. Сделай снимок крупнее или обрежь фото.');
 check(signal);
 let bmp,url;
 const shrink=Math.min(1,OUTPUT_SIDE/Math.max(d.width,d.height));
 const canvas=root.document.createElement('canvas');
 try{
  // Decode with browser EXIF correction; bounded native pixels before allocation.
  if(typeof root.createImageBitmap==='function'){
   try{bmp=await root.createImageBitmap(file,{imageOrientation:'from-image'});}catch{}
  }
  if(!bmp){
   url=URL.createObjectURL(file);
   bmp=new Image();
   await new Promise((ok,fail)=>{bmp.onload=ok;bmp.onerror=fail;bmp.src=url;});
  }
  check(signal);
  const w=Math.max(1,Math.round((bmp.naturalWidth||bmp.width)*shrink));
  const h=Math.max(1,Math.round((bmp.naturalHeight||bmp.height)*shrink));
  canvas.width=angle%180!==0?h:w;canvas.height=angle%180!==0?w:h;
  const c=canvas.getContext('2d',{alpha:false});
  if(!c)throw Error('Image processing unsupported');
  c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);
  c.translate(canvas.width/2,canvas.height/2);c.rotate(angle*Math.PI/180);
  c.drawImage(bmp,-w/2,-h/2,w,h);
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
  check(signal);
  if(!blob)throw Error('Image processing unsupported');
  return new Uint8Array(await blob.arrayBuffer());
 }finally{
  bmp?.close?.();if(url)URL.revokeObjectURL(url);
  canvas.width=canvas.height=1;
 }
}
async function recognize(file,{signal,onStage=()=>{},angle=0,mode='rus+eng'}={}){
 if(!supported())throw Error('Локальное распознавание недоступно в этом браузере.');
 if(!['rus+eng','rus','eng'].includes(mode))throw Error('Unknown OCR language');
 let stop,worker,workerURL,coreURL;
 const ctl=new AbortController();
 const cancel=()=>{ctl.abort();worker?.terminate();stop?.(aborted());};
 signal?.addEventListener('abort',cancel,{once:true});
 if(signal?.aborted)cancel();
 const timeout=setTimeout(cancel,120000);
 const local=ctl.signal;
 try{
  onStage('Готовлю снимок…');
  const img=await imageBytes(file,local,angle);
  const langs=mode.split('+');
  onStage('Проверяю локальные модели…');
  const download=()=>onStage('Загружаю и проверяю модель OCR…');
  const get=desc=>asset(desc,local,cached=>{if(!cached)download();});
  const [ww,cc,...packs]=await Promise.all([get(ASSETS.worker),get(ASSETS.core),...langs.map(l=>get(ASSETS[l]))]);
  check(local);
  workerURL=URL.createObjectURL(new Blob([ww],{type:'application/javascript'}));
  coreURL=URL.createObjectURL(new Blob([cc],{type:'application/javascript'}));
  worker=new Worker(workerURL);
  let count=0,current;
  worker.onmessage=({data})=>{
   if(!current||data?.jobId!==current.id)return;
   if(data.status==='progress'){if(data.data?.status==='recognizing text'&&Number.isFinite(data.data.progress))onStage('Читаю текст · '+Math.round(Math.max(0,Math.min(1,data.data.progress))*100)+'%');return;}
   if(data.status==='resolve')current.ok(data.data);
   else if(data.status==='reject')current.fail(Error('OCR worker failed'));
  };
  worker.onerror=event=>{event.preventDefault();current?.fail(Error('OCR worker failed'));};
  worker.onmessageerror=()=>{current?.fail(Error('OCR worker message'));};
  function job(action,payload,transfer=[]){
   check(local);
   return new Promise((ok,fail)=>{
    const id=String(++count);current={id,ok,fail};stop=fail;
    worker.postMessage({workerId:'fitai-label-ocr',jobId:id,action,payload},transfer);
   });
  }
  onStage('Запускаю локальный OCR…');
  // Upstream 5.1.1 checks the final two characters to select a specific core file.
  await job('load',{options:{lstmOnly:true,corePath:coreURL+'#core.js',logging:false}});
  const model=langs.map((code,i)=>({code,data:packs[i]}));
  await job('loadLanguage',{langs:model,options:{cacheMethod:'none',gzip:true,lstmOnly:true}},packs.map(a=>a.buffer));
  await job('initialize',{langs:mode,oem:1,config:{}});
  onStage('Читаю текст…');
  const result=await job('recognize',{image:img,options:{tessedit_pageseg_mode:'6'},output:{text:true,blocks:false,hocr:false,tsv:false}},[img.buffer]);
  check(local);
  return String(result?.text??'').trim().slice(0,5000);
 }finally{
  clearTimeout(timeout);signal?.removeEventListener('abort',cancel);
  ctl.abort();worker?.terminate();if(workerURL)URL.revokeObjectURL(workerURL);if(coreURL)URL.revokeObjectURL(coreURL);
 }
}
function supported(){return !!(root.document&&root.Worker&&root.WebAssembly&&root.crypto?.subtle&&root.fetch&&root.URL?.createObjectURL);}
function init({M,B,details,row,field,q,tell}){
 const host=q('ultra-food');if(!host)return {};
 const {d,b}=details(host,'LABEL AI · текст с этикетки');
 d.classList.add('neural-ocr');
 const txt=field('Распознанный текст этикетки','textarea',{maxLength:5000,rows:6,placeholder:'Сверь текст с упаковкой. Исправь числа и единицы.'});
 const source=field('Язык этикетки','select',{options:[['rus+eng','Русский + English'],['rus','Русский'],['eng','English']]});
 const turn=field('Поворот снимка','select',{options:[['0','Без поворота'],['90','90°'],['180','180°'],['270','270°']]});
 const file=M('input');file.type='file';file.accept='image/jpeg,image/png,.jpg,.jpeg,.png';file.hidden=true;
 const status=M('p','','muted');status.setAttribute('role','status');
 const cancel=B('Отменить OCR',()=>stop(true));cancel.hidden=true;
 const pick=B('Выбрать фото этикетки',()=>file.click(),'u-primary');
 const transfer=B('Проверил текст · к разбору КБЖУ',()=>{
  const text=txt.input.value.trim();
  if(!text)return tell('Сначала введи или распознай текст.');
  if(typeof root.fitUltimateFood?.reviewLabel==='function'){root.fitUltimateFood.reviewLabel(text);return;}
  const target=host.querySelector('[aria-label="Текст этикетки на 100 г"]');
  const card=target?.closest('details');
  const parse=card&&[...card.querySelectorAll('button')].find(x=>x.textContent.trim()==='Разобрать текст этикетки');
  if(!target||!card||!parse)return tell('Пока недоступен разбор FOOD AI. Текст можно скопировать вручную.');
  card.open=true;target.value=text;
  parse.click();target.focus();target.scrollIntoView({block:'center'});
 });
 let job;
 function stop(message=false){
  if(!job)return;
  job.abort();job=null;file.value='';cancel.hidden=true;pick.disabled=!supported();
  if(message)status.textContent='Распознавание отменено. Черновик текста сохранён до закрытия страницы.';
 }
 pick.disabled=!supported();
 file.onchange=async()=>{
  const image=file.files?.[0];
  if(!image||!supported())return;
  stop();const current=new AbortController();job=current;
  cancel.hidden=false;pick.disabled=true;
  try{
   const out=await recognize(image,{signal:current.signal,mode:source.input.value,angle:Number(turn.input.value),onStage:s=>{if(job===current)status.textContent=s;}});
   if(job!==current)return;
   if(!out){status.textContent='Текст не найден. Попробуй более резкий снимок без бликов или введи значения вручную.';return;}
   txt.input.value=out;status.textContent='Сверь строки с упаковкой. Ошибки OCR особенно возможны в цифрах и запятых. Ничего не записано.';
  }catch(err){
   if(job!==current)return;
   status.textContent=current.signal.aborted?'Распознавание отменено.':err?.name==='AbortError'?'Не успел распознать за 2 минуты. Попробуй обрезать снимок.':String(err?.message||'').startsWith('Нужен')||String(err?.message||'').startsWith('Открой')?err.message:'OCR недоступен: проверь подключение для первой загрузки или введи текст вручную.';
  }finally{if(job===current){job=null;file.value='';cancel.hidden=true;pick.disabled=!supported();}}
 };
 d.addEventListener('toggle',()=>{if(!d.open)stop();});
 root.addEventListener('pagehide',()=>stop(),{passive:true});
 b.append(M('p',supported()?'Фото обрабатывается в отдельном локальном worker. При первом запуске языки и движок загружаются с CDN: около 9,7 МБ для двух языков. После загрузки возможна офлайн-работа, пока браузер хранит кэш.':'Этот браузер не поддерживает локальный OCR. Текст по-прежнему можно ввести вручную.','muted'),row(source.l,turn.l),row(pick,cancel),file,status,txt.l,transfer,
 M('p','Захвати один столбец на 100 г или сотри строки для порции и % нормы. Показатели будут отдельно подтверждены перед переносом в форму еды.','muted'));
 return {refresh(page){if(page!=='food')stop();},cancel:()=>stop()};
}
return {init,recognize,dimensions,within,ASSETS,CACHE};
});
