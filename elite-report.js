/* FitAI ELITE: closed-period retrospective and private, dependency-free PDF export. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.initEliteReport=api.init;
})(globalThis,()=>{
 'use strict';
 const DAY=86400000,list=v=>Array.isArray(v)?v:[],num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
 const time=d=>Date.parse(d+'T00:00:00Z'),iso=t=>new Date(t).toISOString().slice(0,10);
 function periods(anchor,kind){
  const n=time(anchor);if(!Number.isFinite(n)||iso(n)!==anchor)throw RangeError('date');
  const a=new Date(n);
  const end=kind==='month'?Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),1):n-((a.getUTCDay()+6)%7)*DAY;
  const start=(kind==='month'?Date.UTC(a.getUTCFullYear(),a.getUTCMonth()-1,1):end-7*DAY);
  const previous=(kind==='month'?Date.UTC(a.getUTCFullYear(),a.getUTCMonth()-2,1):start-7*DAY);
  return [[start,end],[previous,start]];
 }
 function aggregate(days,[start,end]){
  const result={from:iso(start),to:iso(end-DAY),span:(end-start)/DAY,training:0,sets:0,foodDays:0,average:null,lifts:new Map()};
  const totals=[0,0,0,0],fields=['k','p','f','c'];
  for(let n=start;n<end;n+=DAY){
   const day=days?.[iso(n)];if(!day)continue;
   const food=list(day.food).filter(f=>fields.every(k=>num(f?.[k])));
   if(food.length){result.foodDays++;food.forEach(f=>fields.forEach((k,i)=>totals[i]+=f[k]));}
   const gym=list(day.gym);if(gym.length)result.training++;
   for(const e of gym){
    if(typeof e?.name!=='string'||!e.name.trim())continue;
    const valid=s=>num(s?.weight)&&Number.isInteger(s.reps)&&s.reps>0;
    const work=Array.isArray(e.setDetails)?e.setDetails.filter(s=>s?.kind!=='Разминка'&&valid(s)):valid(e)?[e]:[];
    result.sets+=Array.isArray(e.setDetails)?work.length:Number.isInteger(e.sets)&&e.sets>0?e.sets:0;
    const lift=work.reduce((best,s)=>!best||s.weight>best.weight||s.weight===best.weight&&s.reps>best.reps?s:best,null);
    if(!lift||lift.weight<=0)continue;
    const key=(e.name+'|'+(e.muscle||'')).normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ').replace(/ё/g,'е');
    const old=result.lifts.get(key);
    if(!old||lift.weight>old.weight||lift.weight===old.weight&&lift.reps>old.reps)result.lifts.set(key,{name:e.name,weight:lift.weight,reps:lift.reps});
   }
  }
  if(result.foodDays)result.average=totals.map(t=>t/result.foodDays);
  return result;
 }
 function analyze(days,anchor,kind='week'){
  const [now,before]=periods(anchor,kind).map(p=>aggregate(days,p));
  const strength=[];
  for(const [key,current] of now.lifts){
   const old=before.lifts.get(key);if(!old)continue;
   strength.push({name:current.name,weight:current.weight,reps:current.reps,previous:old.weight,previousReps:old.reps,delta:current.weight-old.weight});
  }
  strength.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.name.localeCompare(b.name,'ru'));
  return {kind,now,before,strength};
 }
 const dateLabel=p=>p.from+' — '+p.to;
 function format(r,fmt,weight){
  const digits=(t,n)=>t?.[n]===undefined?'Нет данных':fmt(t[n]);
  return [['Тренировочные дни',r.now.training+' / '+r.now.span,r.before.training+' / '+r.before.span],
   ['Подходы без разминки',r.now.sets,r.before.sets],
   ['Дни с записями о еде',r.now.foodDays+' / '+r.now.span,r.before.foodDays+' / '+r.before.span],
   ...['Энергия, ккал','Белки, г','Жиры, г','Углеводы, г'].map((l,i)=>[l,digits(r.now.average,i),digits(r.before.average,i)])];
 }
 const compare=(s,w)=>w(s.previous)+' × '+s.previousReps+' → '+w(s.weight)+' × '+s.reps+(s.delta?' ('+(s.delta>0?'+':'')+w(s.delta)+')':' (вес без изменений)');
 function packPDF(jpeg,width,height){
  // PDF offsets are byte lengths; embed JPEG as a standard DeviceRGB image.
  const text=new TextEncoder(), chunks=[], offsets=[0];let cursor=0;
  const write=v=>{const b=typeof v==='string'?text.encode(v):v;chunks.push(b);cursor+=b.byteLength;};
  const obj=(n,body)=>{offsets[n]=cursor;write(n+' 0 obj\n');body();write('\nendobj\n');};
  write('%PDF-1.4\n');
  obj(1,()=>write('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2,()=>write('<< /Type /Pages /Count 1 /Kids [3 0 R] >>'));
  obj(3,()=>write('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Graph 4 0 R >> >> /Contents 5 0 R >>'));
  obj(4,()=>{write('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.byteLength+' >>\nstream\n');write(jpeg);write('\nendstream');});
  const commands='q\n595 0 0 842 0 0 cm\n/Graph Do\nQ\n';
  obj(5,()=>write('<< /Length '+commands.length+' >>\nstream\n'+commands+'endstream'));
  const cross=cursor;
  write('xref\n0 6\n0000000000 65535 f \n');
  for(const o of offsets.slice(1))write(String(o).padStart(10,'0')+' 00000 n \n');
  write('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+cross+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
 }
 async function makePDF(r,fmt,weight){
  const c=document.createElement('canvas');c.width=1190;c.height=1684;
  const x=c.getContext('2d',{alpha:false});if(!x)throw Error('Canvas');
  x.scale(2,2);
  const rect=(color,a,b,w,h)=>{x.fillStyle=color;x.fillRect(a,b,w,h);};
  const label=(txt,px,a,b,color='#172940',strong=false,max=510)=>{
   x.font=(strong?'bold ':'')+px+'px system-ui, sans-serif';x.fillStyle=color;
   let t=String(txt);if(x.measureText(t).width>max){while(t.length>1&&x.measureText(t+'…').width>max)t=t.slice(0,-1);t+='…';}
   x.fillText(t,a,b);
  };
  rect('#f2f6f7',0,0,595,842);rect('#102338',0,0,595,155);rect('#75eac0',0,155,595,4);
  label('F I T A I  /  E L I T E',13,45,43,'#75eac0',true);
  label(r.kind==='month'?'Месячный фитнес-отчёт':'Недельный фитнес-отчёт',29,44,86,'#fff',true);
  label('Период: '+dateLabel(r.now),13,45,114,'#d9e7f0');
  label('Сравнение: '+dateLabel(r.before),12,45,134,'#d9e7f0');
  label('Регулярность тренировок',17,45,192,'#172940',true);
  for(const [i,p] of [r.now,r.before].entries()){
   const y=215+i*33;
   rect('#dce8ed',45,y,430,10);rect(i?'#7b9fae':'#279b79',45,y,430*p.training/p.span,10);
   label(p.training+' / '+p.span+' дн.',12,485,y+10,'#38596b',true,68);
  }
  label('Дневник и питание',17,45,303,'#172940',true);
  label('Текущий',11,315,325,'#426375',true);label('Ранее',11,438,325,'#426375',true);
  let y=335;
  for(const [key,a,b] of format(r,fmt,weight)){
   rect(y%2?'#ffffff':'#e9f1f3',38,y,519,24);
   label(key,12,45,y+16);label(a,12,315,y+16,'#173c39',true,115);label(b,12,438,y+16,'#38596b',false,109);y+=24;
  }
  y+=35;label('Силовые показатели',17,45,y,'#172940',true);
  y+=23;
  if(!r.strength.length)label('Нет упражнений с записанным весом в обоих периодах.',12,45,y,'#426375');
  for(const s of r.strength.slice(0,6)){
   label(s.name,11,45,y,'#172940',true,235);label(compare(s,weight),11,291,y,'#38596b',false,252);y+=22;
  }
  label('Сравнивается максимальный записанный рабочий вес, не оценка 1ПМ.',10,45,737,'#426375');
  label('Средние КБЖУ рассчитаны только по дням с записями, не по всем дням.',10,45,754,'#426375');
  if(r.strength.length>6)label('В PDF показаны первые 6 из '+r.strength.length+' сравнений. Остальные доступны в приложении.',10,45,771,'#426375');
  rect('#d4e4e9',45,792,505,1);label('FitAI PRO 5.0 · Локальный дневник',10,45,815,'#426375');label('01 / 01',10,505,815,'#426375');
  const jpeg=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.91));
  if(!jpeg)throw Error('JPEG');
  return packPDF(new Uint8Array(await jpeg.arrayBuffer()),c.width,c.height);
 }
 function init({q,M,B,details,row,field,db,today,fmt,shownWeight,tell,download}){
  const {d,b}=details(q('ultra-progress'),'Фитнес-отчёт · неделя и месяц');
  const kind=field('Период фитнес-отчёта','select',{options:[['week','Прошлая неделя'],['month','Прошлый месяц']]});
  const out=M('div',undefined,'er-out');
  const exportBtn=B('Скачать PDF',async()=>{
   try{
    exportBtn.disabled=true;const r=analyze(db().days,today(),kind.input.value);
    const pdf=await makePDF(r,fmt,shownWeight);
    download(pdf,'FitAI-report-'+r.now.to+'.pdf','application/pdf');
   }catch{tell('Не удалось создать PDF в этом браузере. Отчёт доступен на экране.');}
   finally{exportBtn.disabled=false;}
  },'u-primary');
  function draw(){
   if(!d.open)return;
   const r=analyze(db().days,today(),kind.input.value);
   const p=M('p','Текущий: '+dateLabel(r.now)+' · ранее: '+dateLabel(r.before),'muted');
   const table=M('table'),head=M('thead'),body=M('tbody'),tr=M('tr');
   for(const l of ['Показатель','Текущий','Ранее']){const th=M('th',l);th.scope='col';tr.append(th);}
   head.append(tr);
   for(const [l,a,b] of format(r,fmt,shownWeight)){
    const line=M('tr'), th=M('th',l);th.scope='row';line.append(th,M('td',a),M('td',b));body.append(line);
   }
   table.append(head,body);
   const lifts=M('ul',undefined,'er-lifts');
   for(const e of r.strength){const li=M('li');li.append(M('strong',e.name),M('span',compare(e,shownWeight)));lifts.append(li);}
   const bars=M('div',undefined,'er-bars');
   for(const [i,p] of [r.now,r.before].entries()){
    const bar=M('progress');bar.max=p.span;bar.value=p.training;
    const label=(i?'Ранее':'Текущий')+': '+p.training+' из '+p.span+' тренировочных дней';
    bar.setAttribute('aria-label',label);bars.append(M('span',label),bar);
   }
   out.replaceChildren(p,bars,table,M('h4','Силовые показатели'),r.strength.length?lifts:M('p','Нет упражнений с записанным весом в обоих периодах.','muted'),M('p','Сравнивается максимальный записанный вес и повторы с ним; это не оценка 1ПМ. Средние КБЖУ учитывают только дни с записями.','muted'));
  }
  d.addEventListener('toggle',draw);kind.input.addEventListener('change',draw);
  b.append(row(kind.l,exportBtn),out);
  return {refresh(page){if(page==='progress')draw();}};
 }
 return {periods,aggregate,analyze,packPDF,makePDF,init};
});
