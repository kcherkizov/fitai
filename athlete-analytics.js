(function(root,factory){const api=Object.freeze(factory());if(typeof module==='object'&&module.exports)module.exports=api;else root.initAthleteAnalytics=api.init;})(globalThis,()=>{
 'use strict';
 const DAY=86400000,list=x=>Array.isArray(x)?x:[];
 const iso=n=>new Date(n).toISOString().slice(0,10);
 const time=d=>{if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return NaN;const n=Date.parse(d+'T00:00:00Z');return Number.isFinite(n)&&iso(n)===d?n:NaN;};
 function bounds(a,b){
  const first=time(a),last=time(b),n=(last-first)/DAY+1;
  if(!Number.isInteger(n)||n<1||n>366)throw Error('Выбери от 1 до 366 дней.');
  return {a,b,n,pa:iso(first-n*DAY),pb:iso(first-DAY)};
 }
 const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
 const round=n=>Math.round(n*100)/100;
 function summarize(data,recovery,a,b){
  const x=bounds(a,b);
  let gymDays=0,sets=0,volume=0,short=0,meals=0,daysFood=0,weights=[],k=0,p=0,f=0,c=0,sleep=0,sleeps=0;
  for(let n=time(a),end=time(b);n<=end;n+=DAY){
   const key=iso(n),d=data?.[key], w=recovery?.[key];
   if(valid(w?.sleep)&&w.sleep<=24){sleep+=w.sleep;sleeps++;}
   if(valid(d?.weight)&&d.weight>0)weights.push(d.weight);
   if(list(d?.food).length){daysFood++;for(const m of d.food){meals++;k+=valid(m.k)?m.k:0;p+=valid(m.p)?m.p:0;f+=valid(m.f)?m.f:0;c+=valid(m.c)?m.c:0;}}
   if(list(d?.gym).length){gymDays++;for(const g of d.gym){
    if(Array.isArray(g.setDetails)&&g.setDetails.length){
     for(const s of g.setDetails)if(s.kind!=='Разминка'&&valid(s.weight)&&valid(s.reps)&&s.reps>0){sets++;volume+=s.weight*s.reps;}
    }else if(valid(g.sets)&&valid(g.reps)&&valid(g.weight)){sets+=g.sets;short+=g.sets*g.reps*g.weight;}
   }}
  }
  return {a,b,gymDays,sets,volume:round(volume),estimated:round(short),meals,daysFood,k:daysFood?round(k/daysFood):null,p:daysFood?round(p/daysFood):null,f:daysFood?round(f/daysFood):null,c:daysFood?round(c/daysFood):null,weights:weights.length,delta:weights.length>1?round(weights.at(-1)-weights[0]):null,sleeps,sleep:sleeps?round(sleep/sleeps):null,days:x.n};
 }
 const normalize=x=>String(x??'').normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase().replace(/ё/g,'е');
 const exerciseKey=g=>JSON.stringify([normalize(g?.name),normalize(g?.muscle)]);
 const allowedSet=s=>valid(s?.weight)&&s.weight<=5000&&Number.isInteger(s.reps)&&s.reps>=1&&s.reps<=1000;
 function exerciseHistory(data,a,b){
  bounds(a,b);
  const groups=new Map();
  for(let n=time(a),end=time(b);n<=end;n+=DAY){
   const date=iso(n);
   for(const g of list(data?.[date]?.gym)){
    if(typeof g?.name!=='string'||!normalize(g.name))continue;
    const precise=list(g.setDetails).length>0;
    const sets=(precise?g.setDetails:[g]).filter(s=>s?.kind!=='Разминка'&&allowedSet(s));
    if(!sets.length)continue;
    const id=exerciseKey(g);
    if(!groups.has(id))groups.set(id,{id,name:g.name.trim(),muscle:String(g.muscle??'').trim(),days:new Map()});
    const group=groups.get(id);
    if(!group.days.has(date))group.days.set(date,{date,best:null,sets:0,volume:0,legacy:false});
    const day=group.days.get(date);
    day.legacy ||= !precise;
    for(const s of sets){
     if(!day.best||s.weight>day.best.weight||(s.weight===day.best.weight&&s.reps>day.best.reps)||(s.weight===day.best.weight&&s.reps===day.best.reps&&precise&&!day.best.precise))
      day.best={weight:s.weight,reps:s.reps,precise};
     if(precise){ day.sets++; day.volume+=s.weight*s.reps; }
    }
   }
  }
  return [...groups.values()].map(g=>({...g,days:[...g.days.values()].map(d=>({...d,volume:round(d.volume)}))})).sort((x,y)=>x.name.localeCompare(y.name,'ru')||x.muscle.localeCompare(y.muscle,'ru'));
 }
 const metrics=[
  ['gymDays','Тренировочных дней'],['sets','Подходов без разминки¹'],['volume','Объём по детальным подходам, кг'],['estimated','Оценочный объём кратких записей, кг'],
  ['daysFood','Дней с записями о еде'],['k','Средние ккал по заполненным дням'],['p','Средние белки, г'],['f','Средние жиры, г'],['c','Средние углеводы, г'],
  ['weights','Взвешиваний'],['delta','Разница первого и последнего веса, кг'],['sleeps','Дней с отметкой сна'],['sleep','Средний сон по отметкам, ч']
 ];
 const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 function exportCSV(now,old){
  return '\uFEFF'+[['Показатель',now.a+' — '+now.b,old.a+' — '+old.b],...metrics.map(([k,t])=>[t,now[k],old[k]])].map(r=>r.map(quote).join(';')).join('\r\n');
 }
 function init({q,M,B,details,row,field,db,state,today,download,fmt,tell}){
  const panel=details(q('ultra-progress'),'ATHLETE · сравнение периодов');
  const end=field('По дату','date',{value:today(),max:today()});
  const start=field('С даты','date',{value:iso(time(today())-29*DAY),max:today()});
  const out=M('div'), label=M('p','','muted');label.setAttribute('role','status');
  const choose=field('Упражнение за выбранный период','select'), exerciseOut=M('div');
  exerciseOut.setAttribute('role','status');
  let ready, histories=[];
  function drawExercise(){
   exerciseOut.replaceChildren();
   const g=histories.find(x=>x.id===choose.input.value);
   if(!g){exerciseOut.append(M('p','За этот период нет записанных рабочих подходов.','muted'));return;}
   const records=g.days, latest=records.at(-1), peak=records.reduce((m,d)=>d.best.weight>m.best.weight||(d.best.weight===m.best.weight&&d.best.reps>m.best.reps)?d:m);
   const name=d=>fmt(d.best.weight)+' кг × '+fmt(d.best.reps)+(d.best.precise?'':' · краткая запись');
   exerciseOut.append(M('p','Дней с упражнением: '+records.length+' · Лучший подход: '+name(peak)+' ('+peak.date+')'));
   const all=M('details');all.append(M('summary','История подходов по дням'));
   const ol=M('ul');
   for(const d of [...records].reverse())ol.append(M('li',d.date+' · '+name(d)+(d.sets?' · '+d.sets+' дет. подх., '+fmt(d.volume)+' кг объёма':'')+(d.legacy&&d.sets?' · краткие записи в объём не вошли':'')));
   all.append(ol);exerciseOut.append(M('p','Последний: '+name(latest)+' ('+latest.date+')','muted'),all);
  }
  choose.input.addEventListener('change',drawExercise);
  const resetExercise=()=>{histories=[];choose.input.replaceChildren();choose.input.disabled=true;exerciseOut.replaceChildren();};
  resetExercise();
  function show(){
   const prev=choose.input.value;ready=null;out.replaceChildren();csv.disabled=true;resetExercise();
   try{
    if(end.input.value>today())throw Error('Будущий период ещё не завершён.');
    const {a,b,pa,pb}=bounds(start.input.value,end.input.value), days=db().days, r=state().recovery;
    const now=summarize(days,r,a,b), old=summarize(days,r,pa,pb);
    histories=exerciseHistory(days,a,b);
    for(const g of histories)choose.input.add(new Option(g.name+(g.muscle?' · '+g.muscle:''),g.id));
    choose.input.disabled=histories.length===0;
    if(histories.some(g=>g.id===prev))choose.input.value=prev;
    drawExercise();
    label.textContent=a+' — '+b+' · сравнение с '+pa+' — '+pb;
    const table=M('table'),head=M('thead'),body=M('tbody'),titles=M('tr');
    for(const text of ['Показатель','Период','До него'])titles.append(M('th',text));
    head.append(titles);
    for(const [k,name] of metrics){const tr=M('tr'),th=M('th',name);th.scope='row';tr.append(th,M('td',now[k]===null?'—':fmt(now[k])),M('td',old[k]===null?'—':fmt(old[k])));body.append(tr);}
    table.style.width='100%';table.append(head,body);out.replaceChildren(table);ready={now,old};csv.disabled=false;
   }catch(e){label.textContent=e.message;}
  }
  const csv=B('Скачать сравнение CSV',()=>{
   if(!ready)return tell('Сначала рассчитай сравнение.');
   download(exportCSV(ready.now,ready.old),'FitAI-сравнение-'+ready.now.b+'.csv','text/csv;charset=utf-8');
  });csv.disabled=true;
  const period=B('Последние 30 дней',()=>{end.input.value=today();start.input.value=iso(time(today())-29*DAY);show();});
  const year=B('Последние 365 дней',()=>{end.input.value=today();start.input.value=iso(time(today())-364*DAY);show();});
  for(const f of [start,end])f.input.addEventListener('change',()=>{ready=null;csv.disabled=true;resetExercise();out.replaceChildren();label.textContent="Даты изменились. Нажми «Сравнить».";});
  panel.b.append(row(start.l,end.l),row(B('Сравнить',show,'u-primary'),period,year),label,out,M('p','¹ Для старых кратких записей тип подхода неизвестен. Пустые дни не считаются нулевой калорийностью или нулевым сном.','muted'),csv,M('h3','Динамика упражнения'),choose.l,exerciseOut);
  return {};
 }
 return {bounds,summarize,exerciseHistory,exportCSV,init};
});
