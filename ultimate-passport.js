/* FitAI ULTIMATE fitness passport: local diary analytics and offline PDF. */
(function(root,factory){
 const pass=factory();if(typeof module==='object'&&module.exports)module.exports=pass;
 else root.initUltimatePassport=pass.init;
})(globalThis,()=>{
 'use strict';
 const list=x=>Array.isArray(x)?x:[], n=(x,max=100000)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max;
 const unit=new Map([['waist','Талия'],['chest','Грудь'],['biceps','Бицепс'],['forearm','Предплечье'],['thigh','Бедро'],['calf','Голень'],['neck','Шея'],['hips','Бёдра'],['fat','Доля жира']]);
 const time=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?Date.parse(d+'T00:00:00Z'):NaN;
 const date=d=>{const t=time(d);return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===d};
 const k=s=>typeof s==='string'?s.normalize('NFKC').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/gu,' '):'';
 const validSet=s=>n(s?.weight,5000)&&Number.isInteger(s.reps)&&s.reps>=1&&s.reps<=1000;
 const legacy=e=>validSet(e)&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=1000;
 const compare=(a,b)=>a.weight-b.weight||a.reps-b.reps;
 function build(db,until){
  const u=db?.ultra||{},days=db?.days||{}, measurements=u.measures||{}, wellness=u.recovery||{};
  const dates=[...new Set([...Object.keys(days),...Object.keys(measurements),...Object.keys(wellness),...Object.keys(u.restDays||{})])].filter(d=>date(d)&&d<=until).sort();
  const exercise=new Map(),sessionIds=new Set(),weights=[],measures=new Map(),achievements=[];
  const milestones=[1,5,10,25,50,100,250,500];
  let start=null,last=null,trainingDays=0,estSessions=0,sets=0,volume=0,estimatedVolume=0,foodDays=0,activeDays=0;
  for(const d of dates){
   const rec=days[d]||{};
   let active=false,trained=false,labelled=false,unclear=false;
   if(n(rec.weight,1000)&&rec.weight>0){weights.push({d,v:rec.weight});active=true;}
   for(const [a,label] of unit){
    const value=measurements[d]?.[a];
    if(n(value,a==='fat'?100:500)&&value>0){
     if(!measures.has(a))measures.set(a,{label,unit:a==='fat'?'%':'см',points:[]});
     measures.get(a).points.push({d,v:value});active=true;
    }
   }
   if(list(rec.food).some(f=>typeof f?.name==='string'&&f.name.trim())){active=true;foodDays++;}
   if(n(rec.water)&&rec.water>0||wellness[d]||u.restDays?.[d]===true)active=true;
   const recsToday=new Map();
   for(const e of list(rec.gym)){
    const name=k(e?.name);if(!name)continue;
    const precise=Array.isArray(e.setDetails);
    const work=precise?e.setDetails.filter(s=>s?.kind!=='Разминка'&&validSet(s)):legacy(e)?[e]:[];
    if(!work.length&&!(precise&&e.setDetails.some(validSet)))continue;
    const count=precise?work.length:e.sets;
    const v=work.reduce((s,p)=>s+p.weight*p.reps,0)*(precise?1:e.sets);
    sets+=count;
    if(precise)volume+=v;else estimatedVolume+=v;
    trained=true;active=true;
    if(typeof e.sessionId==='string'&&e.sessionId.trim()){labelled=true;sessionIds.add(e.sessionId);}
    else unclear=true;
    const id=name+'|'+k(e.muscle);
    const item=exercise.get(id)||{name:e.name,muscle:e.muscle||'',days:0,last:null,first:null,best:null};
    if(item.last!==d)item.days++;
    item.last=d;exercise.set(id,item);
    const best=work.filter(p=>p.weight>0).reduce((a,p)=>!a||compare(p,a)>0?p:a,null);
    if(best&&(!recsToday.has(id)||compare(best,recsToday.get(id))>0))recsToday.set(id,best);
   }
   for(const [id,best] of recsToday){
    const item=exercise.get(id),record={d,reps:best.reps,weight:best.weight};
    if(!item.first)item.first=record;
    item.current=record;
    if(!item.best||compare(best,item.best)>0){
     if(item.best)achievements.push({d,kind:'record',label:'Новый личный рекорд: '+item.name,data:record});
     item.best=record;
    }
   }
   if(trained){
    trainingDays++;
    if(unclear&&!labelled)estSessions++;
    if(milestones.includes(trainingDays))achievements.push({d,kind:'milestone',label:trainingDays===1?'Первый тренировочный день':trainingDays+' тренировочных дней'});
   }
   if(foodDays>0&&[1,10,30,100,365].includes(foodDays)&&list(rec.food).some(f=>typeof f?.name==='string'&&f.name.trim()))
    achievements.push({d,kind:'milestone',label:foodDays===1?'Первая запись о питании':foodDays+' дней с записями о питании'});
   if(active){start ||= d;last=d;activeDays++;}
  }
  const favorites=new Set(list(u.favoriteExercises).map(k).filter(Boolean));
  const explicit=[...exercise.values()].filter(e=>favorites.has(k(e.name))).sort((a,b)=>b.days-a.days||a.name.localeCompare(b.name,'ru'));
  const listed=new Set(explicit.map(e=>k(e.name)));
  for(const name of list(u.favoriteExercises)){
   const id=k(name);if(!id||listed.has(id))continue;
   const entry=list(u.exercises).find(e=>k(e?.name)===id);
   explicit.push({name:entry?.name||name,days:0});listed.add(id);
  }
  const frequent=[...exercise.values()].sort((a,b)=>b.days-a.days||a.name.localeCompare(b.name,'ru'));
  return {start,last,activeDays,trainingDays,sessionCount:sessionIds.size,estSessions,sets,volume,estimatedVolume,foodDays,weights,measures:[...measures.values()],explicit,frequent,
   records:frequent.filter(e=>e.best).sort((a,b)=>b.best.d.localeCompare(a.best.d)||a.name.localeCompare(b.name,'ru')),achievements:achievements.reverse()};
 }
 function createPDF(images,w,h){
  if(!images.length)throw Error('Empty PDF');
  const enc=new TextEncoder(), chunks=[], refs=[0];let cursor=0;
  const put=x=>{const b=typeof x==='string'?enc.encode(x):x;chunks.push(b);cursor+=b.byteLength;};
  const obj=(i,body)=>{refs[i]=cursor;put(i+' 0 obj\n');body();put('\nendobj\n');};
  put('%PDF-1.4\n');
  obj(1,()=>put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2,()=>put('<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>'));
  images.forEach((jpeg,i)=>{
   const p=3+i*3;
   obj(p,()=>put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Pass '+(p+1)+' 0 R >> >> /Contents '+(p+2)+' 0 R >>'));
   obj(p+1,()=>{put('<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.byteLength+' >>\nstream\n');put(jpeg);put('\nendstream');});
   const stream='q\n595 0 0 842 0 0 cm\n/Pass Do\nQ\n';
   obj(p+2,()=>put('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'));
  });
  const start=cursor;put('xref\n0 '+refs.length+'\n0000000000 65535 f \n');
  for(const p of refs.slice(1))put(String(p).padStart(10,'0')+' 00000 n \n');
  put('trailer\n<< /Size '+refs.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
 }
 const stamp=x=>x?.d||'';
 const signed=(x,f)=>x>0?'+'+f(x):x<0?'−'+f(-x):f(0);
 function stats(p,fmt){
  return [['Начало дневника',p.start||'Нет записей'],['Тренировки',fmt(p.sessionCount+p.estSessions)+(p.estSessions?' (из них ≈'+fmt(p.estSessions)+' по дням)':'')],
   ['Тренировочные дни',fmt(p.trainingDays)],['Рабочие подходы',fmt(p.sets)],['Суммарный объём',(p.estimatedVolume?'≈ ':'')+fmt(p.volume+p.estimatedVolume)+' кг·повт.'],
   ['Объём по точным подходам',fmt(p.volume)+' кг·повт.']];
 }
 function trendText(points,f){
  if(!points.length)return 'Нет записей';
  if(points.length===1)return f(points[0].v)+' · '+points[0].d+' · пока один замер';
  const first=points[0],last=points.at(-1);
  return f(first.v)+' → '+f(last.v)+' · '+signed(last.v-first.v,f);
 }
 function groups(p,fmt,w,limited=true){
  const out=[];
  const weight=p.weights;
  out.push(['Динамика веса и замеров',[
   ['Вес тела',trendText(weight,w),weight.length>1?stamp(weight[0])+' → '+stamp(weight.at(-1)):stamp(weight[0])],
   ...p.measures.map(m=>[m.label,trendText(m.points,v=>fmt(v)+' '+m.unit),m.points.length>1?stamp(m.points[0])+' → '+stamp(m.points.at(-1)):stamp(m.points[0])])
  ]]);
  const favorites=p.explicit.length?p.explicit:p.frequent;
  out.push([p.explicit.length?'Избранные упражнения':'Часто записываемые упражнения',favorites.slice(0,limited?10:undefined).map(e=>[e.name,e.days?fmt(e.days)+' тренировочных дн.':'Ещё нет записей',''])]);
  const lift=x=>w(x.weight)+' × '+x.reps;
  out.push(['Силовые: первые, последние, рекорд',p.records.slice(0,limited?30:undefined).map(e=>[e.name,lift(e.first)+' → '+lift(e.current),'Рекорд: '+lift(e.best)+' · '+e.best.d])]);
  out.push(['История достижений',p.achievements.slice(0,limited?40:undefined).map(a=>[a.label,a.data?lift(a.data):'',a.d])]);
  return out;
 }
 async function makePDF(p,fmt,w){
  const rows=groups(p,fmt,w);const content=[];
  for(const [title,entries] of rows){
   content.push({title});for(const [a,b,c] of (entries.length?entries:[['Нет данных','','']]))content.push({a,b,c});
  }
  const pages=[];
  let page=[...stats(p,fmt).map(([a,b])=>({a,b,c:''}))],weight=page.length*28,section='';
  for(const line of content){
   const size=line.title?39:28;
   if(weight+size+(line.title?28:0)>565){
    pages.push(page);page=[];weight=0;
    if(!line.title&&section){page.push({title:section+' · продолжение'});weight=39;}
   }
   if(line.title)section=line.title;
   page.push(line);weight+=size;
  }
  pages.push(page);
  const c=document.createElement('canvas'),images=[];c.width=1190;c.height=1684;
  const x=c.getContext('2d',{alpha:false});if(!x)throw Error('Canvas');x.scale(2,2);
  const rect=(color,a,b,w,h)=>{x.fillStyle=color;x.fillRect(a,b,w,h);};
  const text=(s,size,a,b,color='#193144',bold=false,width=508)=>{
   x.font=(bold?'bold ':'')+size+'px system-ui, sans-serif';x.fillStyle=color;
   let t=String(s).slice(0,500);if(x.measureText(t).width>width){while(t.length>1&&x.measureText(t+'…').width>width)t=t.slice(0,-1);t+='…';}
   x.fillText(t,a,b);
  };
  for(let i=0;i<pages.length;i++){
   rect('#f3f8f6',0,0,595,842);rect('#102d29',0,0,595,130);rect('#59deb3',0,130,595,4);
   text('F I T A I  /  U L T I M A T E',13,45,43,'#84f6d2',true);
   text('Фитнес-паспорт',31,44,86,'#fff',true);
   text(p.start?'Записи: '+p.start+' — '+p.last:'Пока нет записей',13,45,112,'#dae9e1');
   let y=166;
   for(const a of pages[i]){
    if(a.title){text(a.title,17,45,y+15,'#174637',true);y+=39;continue;}
    rect('#ffffff',40,y-5,515,26);text(a.a,11,45,y+5,'#193144',true,249);
    text(a.b,11,304,y+5,'#24554c',false,244);text(a.c,8,304,y+16,'#466960',false,243);y+=28;
   }
   text('Объём: внешний вес × повторы; разминка исключена из детальных записей.',9,45,751,'#466960');
   text('Старые дни без идентификатора сессии и старый объём оцениваются отдельно.',9,45,767,'#466960');
   text('PDF: до 10 избранных/частых, 30 рекордов и 40 достижений; полный список в приложении.',9,45,783,'#466960');
   rect('#cfe1d9',45,800,505,1);text('FitAI PRO 6.0 · Локальные данные',10,45,820,'#466960');text((i+1)+' / '+pages.length,10,507,820,'#466960');
   const b=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.91));if(!b)throw Error('JPEG');
   images.push(new Uint8Array(await b.arrayBuffer()));
  }
  return createPDF(images,c.width,c.height);
 }
 function init({q,M,B,details,row,field,db,today,fmt,shownWeight,tell,download}){
  const {d,b}=details(q('ultra-progress'),'Фитнес-паспорт · достижения и динамика');
  d.id='ultimate-passport';
  const content=M('div',undefined,'up-content');
  const panel=M('div',undefined,'up-history');
  const button=B('Скачать паспорт PDF',async()=>{
   try{button.disabled=true;const res=await makePDF(build(db(),today()),fmt,shownWeight);download(res,'FitAI-passport-'+today()+'.pdf','application/pdf');}
   catch{tell('PDF не удалось создать. Паспорт доступен на экране.');}
   finally{button.disabled=false;}
  },'u-primary');
  b.append(M('p','Паспорт собирается из фактических записей на этом устройстве. Планы и неподтверждённые цели сюда не входят.','muted'),button,content,panel);
  function paintChart(host,points,print){
   host.replaceChildren(M('p',trendText(points,print)));
   if(points.length>=2){
    const elems=points.length>180?points.filter((_,i)=>i===0||i===points.length-1||i%Math.ceil(points.length/180)===0):points;
    const min=Math.min(...elems.map(p=>p.v)),max=Math.max(...elems.map(p=>p.v)),lo=time(elems[0].d),hi=time(elems.at(-1).d);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 360 85');svg.setAttribute('role','img');svg.setAttribute('aria-label','Динамика показателя по датам');svg.classList.add('up-chart');
    const line=document.createElementNS(svg.namespaceURI,'polyline');line.setAttribute('points',elems.map(({d,v})=>(8+344*(time(d)-lo)/(hi-lo))+','+(max===min?42:77-68*(v-min)/(max-min))).join(' '));
    svg.append(line);host.append(svg,M('p',stamp(elems[0])+' → '+stamp(elems.at(-1)),'muted'));
   }
   if(points.length){
    const history=M('details'), ul=M('ul',undefined,'up-rows');
    history.append(M('summary','Последние замеры ('+Math.min(points.length,60)+' из '+points.length+')'),ul);
    history.addEventListener('toggle',()=>{if(history.open&&!ul.childElementCount)for(const m of points.slice(-60).reverse())ul.append(M('li',m.d+' · '+print(m.v)));});
    host.append(history);
   }
  }
  function draw(){
   if(!d.open)return;
   const p=build(db(),today()), cards=M('div',undefined,'up-grid');
   for(const [a,b] of stats(p,fmt)){
    const card=M('article',undefined,'up-card');card.append(M('h4',a),M('strong',b));cards.append(card);
   }
   content.replaceChildren(cards,M('p','В старом дневнике день без идентификатора считается одной тренировкой только если в этот день нет сессии с идентификатором. Суммарный объём — '+fmt(p.volume+p.estimatedVolume)+' кг·повт.'+(p.estimatedVolume?' (часть рассчитана приблизительно).':'.'),'muted'));
   const graph=M('section'), select=field('График паспорта','select',{options:[['weight','Вес тела'],...p.measures.map((m,i)=>[String(i),m.label])]});
   const plot=M('div');
   const prep=()=>{const m=p.measures[Number(select.input.value)];if(m)paintChart(plot,m.points,v=>fmt(v)+' '+m.unit);else paintChart(plot,p.weights,shownWeight);};
   select.input.addEventListener('change',prep);
   graph.append(select.l,plot);prep();
   const tables=groups(p,fmt,shownWeight,false).map(([label,entries])=>{
    const section=M('details'),ul=M('ul',undefined,'up-rows'),count=60;
    let shown=0;section.append(M('summary',label+(entries.length?' · '+entries.length:'')),ul);
    function more(){
     const items=entries.slice(shown,shown+count);
     for(const [a,b,c] of items){const li=M('li');li.append(M('strong',a));if(b)li.append(M('span',b));if(c)li.append(M('small',c,'muted'));ul.append(li);}
     shown+=items.length;next.hidden=shown>=entries.length;
    }
    const next=B('Показать ещё',more);
    next.hidden=true;section.append(next);
    if(!entries.length)ul.append(M('li','Нет данных.'));
    section.addEventListener('toggle',()=>{if(section.open&&shown===0&&entries.length)more();});
    return section;
   });
   panel.replaceChildren(graph,...tables);
  }
  d.addEventListener('toggle',draw);
  return {refresh(page){if(page==='progress')draw();}};
 }
 return {init,build,createPDF,makePDF,groups};
});
