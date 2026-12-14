/* ATHLETE cycles expand user-authored training templates only into planned dates. */
(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.initAthleteCycles=api.init;
})(globalThis,()=>{
 'use strict';
 const DAY=86400000, names=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
 const within=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
 const list=x=>Array.isArray(x)?x:[];
 const label=(s,n)=>typeof s==='string'&&!!s.trim()&&s.length<=n;
 const key=s=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase().replace(/ё/gu,'е');
 const date=t=>new Date(t).toISOString().slice(0,10);
 function ts(d){
  if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return NaN;
  const n=Date.parse(d+'T00:00:00Z');return Number.isFinite(n)&&date(n)===d?n:NaN;
 }
 function templateMap(items){
  const out=new Map(),ambiguous=new Set();
  for(const item of list(items)){
   if(!label(item?.id,110)||!label(item.name,100))continue;
   if(out.has(item.id)||ambiguous.has(item.id)){out.delete(item.id);ambiguous.add(item.id);continue;}
   const found=new Set();
   const exercises=list(item.exercises).flatMap(e=>{
    if(!label(e?.name,100)||!label(e.muscle,40))return [];
    const k=key(e.name)+'\0'+key(e.muscle);if(found.has(k))return [];found.add(k);
    return [{name:e.name.trim(),muscle:e.muscle.trim(),equipment:typeof e.equipment==='string'?e.equipment.slice(0,70):''}];
   }).slice(0,80);
   if(exercises.length)out.set(item.id,{id:item.id,name:item.name.trim(),exercises});
  }
  return out;
 }
 function collision(entry){
  if(!entry)return '';
  if(list(entry.gym).length||entry.gym!=null&&!Array.isArray(entry.gym))return 'уже есть записи тренировки';
  if(list(entry.gymPlan).length||entry.gymPlan!=null&&!Array.isArray(entry.gymPlan))return 'уже есть план тренировки';
  return '';
 }
 function compile(input,templates,days){
  const start=ts(input?.start),weeks=input?.weeks,base=input?.baseSets,increment=input?.increment,
   reps=input?.reps,deload=input?.deloadSets;
  if(!Number.isFinite(start)||!within(weeks,2,12)||start+(weeks*7-1)*DAY>ts('9999-12-31')||!within(base,1,20)||!within(increment,0,3)||!within(reps,1,100))
   return {error:'Укажи начало, 2–12 недель, число подходов и повторов. Прирост подходов: от 0 до 3 за неделю.'};
  if(deload!==null&&!within(deload,1,base-1))
   return {error:'Разгрузку можно оставить пустой. Если она нужна, задай число подходов меньше базового.'};
  const max=base+increment*(weeks-(deload===null?1:2));
  if(max>20)return {error:'На одной из недель получилось больше 20 подходов на упражнение. Уменьши базу или прирост.'};
  const slots=input?.slots;
  if(!Array.isArray(slots)||slots.length!==7||slots.some(x=>x!==''&&!label(x,110))||!slots.some(Boolean))
   return {error:'Выбери хотя бы один сохранённый шаблон в расписании.'};
  const stored=templateMap(templates);
  if(slots.some(x=>x&&!stored.has(x)))return {error:'Один из шаблонов больше не доступен. Выбери его заново.'};
  const specs=[];
  for(let w=0;w<weeks;w++){
   const first=start+w*7*DAY, light=deload!==null&&w===weeks-1,sets=light?deload:base+increment*w;
   const week={from:date(first),to:date(first+6*DAY),number:w+1,phase:light?'Разгрузочная':w>0&&increment>0?'Рабочая · добавлены подходы':'Рабочая',sets,sessions:[]};
   for(let j=0;j<7;j++){
    const current=first+j*DAY, dow=new Date(current).getUTCDay(), id=slots[dow];
    if(!id)continue;
    const t=stored.get(id), day=date(current), skip=collision(days?.[day]);
    week.sessions.push({day,dow,skip,template:t.name,templateId:t.id,exercises:t.exercises,sets,reps,deload:light,week:w+1});
   }
   specs.push(week);
  }
  return {start:input.start,end:specs.at(-1).to,specs};
 }
 function stage(plan){
  return list(plan?.specs).flatMap(w=>list(w.sessions)).filter(s=>!s.skip);
 }
 function applyPlan(plan,current,cycleId,needDay){
  const added=[],blocked=[];
  for(const spec of stage(plan)){
   if(collision(current.days[spec.day])){blocked.push(spec.day);continue;}
   const day=needDay(current,spec.day);
   const meta={id:cycleId,week:spec.week,template:spec.template,deload:spec.deload,weightUnspecified:true};
   day.gymPlan=[...(day.gymPlan||[]),...spec.exercises.map(e=>({...e,sets:spec.sets,reps:spec.reps,weight:0,
     note:'План цикла. Рабочий вес не задан.',cyclePlan:{...meta}}))];
   added.push(spec.day);
  }
  return {added,blocked};
 }
 function init(ctx){
  const {M,B,details,row,field,q,db,state,change,needDay,today,tell,dateSel,begin}=ctx;
  const a=details(q('ultra-gym'),'Цикл тренировок · 2–12 недель');
  a.d.classList.add('athlete-cycle');
  const start=field('Начало цикла','date',{value:today()});
  const weeks=field('Недель в цикле','number',{min:2,max:12,step:1,value:'4'});
  const baseSets=field('Подходов на упражнение в 1-ю неделю','number',{min:1,max:20,step:1});
  const reps=field('Повторов в подходе','number',{min:1,max:100,step:1});
  const increment=field('Дополнительных подходов на рабочую неделю','number',{min:0,max:3,step:1,value:'0'});
  const deload=field('Подходов на разгрузке, если нужна','number',{min:1,max:19,step:1,placeholder:'Не заполняй, если не нужна'});
  const fields=[0,1,2,3,4,5,6].map(d=>field('Шаблон · '+names[d],'select'));
  const slots=M('div',undefined,'a10c-days');
  for(const i of [1,2,3,4,5,6,0])slots.append(fields[i].l);
  const templateHint=M('p','','muted'),out=M('div',undefined,'a10c-preview'),msg=M('p','','muted');
  const launch=typeof begin==='function'&&typeof dateSel==='function'?B('Начать тренировку из плана даты',()=>{
   const day=dateSel(),planned=list(db().days[day]?.gymPlan).filter(e=>e.cyclePlan?.weightUnspecified===true);
   if(!planned.length||state().active)return;
   begin(planned,'Тренировка по циклу');
  }):null;
  if(launch)launch.hidden=true;
  msg.setAttribute('role','status');
  let chosen=null,fingerprint='';
  function invalidate(){
   if(!chosen)return;
   chosen=null;out.replaceChildren();msg.textContent='Параметры изменились. Собери новый предварительный план.';
  }
  function refresh(page){
   if(page&&page!=='gym'||!a.d.open)return;
   if(launch){launch.hidden=!list(db().days[dateSel()]?.gymPlan).some(e=>e.cyclePlan?.weightUnspecified===true);launch.disabled=!!state().active;}
   const entries=[...templateMap(state().templates).values()],next=JSON.stringify(entries);
   if(next===fingerprint)return;
   fingerprint=next;
   templateHint.textContent=entries.length?'Для каждого дня укажи свой сохранённый шаблон или оставь день свободным.':'Нет сохранённых шаблонов. Добавь один в «Шаблоны и программы».';
   for(const f of fields){
    const was=f.input.value;
    f.input.replaceChildren(new Option('Без тренировки',''),...entries.map(t=>new Option(t.name,t.id)));
    if(entries.some(t=>t.id===was))f.input.value=was;
   }
   invalidate();
  }
  function renderPlan(plan){
   const ready=stage(plan), blocked=plan.specs.reduce((n,w)=>n+w.sessions.filter(s=>s.skip).length,0);
   msg.textContent='Предпросмотр: '+ready.length+' дат для плана'+(blocked?' · '+blocked+' занятых дат пропущено':'')+'. Дневник не изменён.';
   const summaries=plan.specs.map(w=>{
    const d=M('details',undefined,'a10c-week');d.open=w.number===1;
    const total=w.sessions.filter(x=>!x.skip).reduce((n,x)=>n+x.sets*x.exercises.length,0);
    d.append(M('summary','Неделя '+w.number+' · '+w.phase+' · '+total+' подх. к добавлению'),M('p',w.from+' — '+w.to,'muted'));
    for(const s of w.sessions){
     const day=M('details',undefined,'a10c-session');
     day.append(M('summary',s.day+' · '+names[s.dow]+' · '+s.template),M('p',s.skip?'Пропущено: '+s.skip+'.':s.sets+' × '+s.reps+' на упражнение · вес не задан.','muted'));
     day.addEventListener('toggle',()=>{
      if(!day.open||day.children.length>2)return;
      const l=M('ul');for(const e of s.exercises)l.append(M('li',e.name));day.append(l);
     });
     d.append(day);
    }
    return d;
   });
   const apply=B('Добавить цикл в план',()=>{
    if(chosen!==plan||!ready.length)return;
    const free=ready.filter(x=>!collision(db().days[x.day]));
    if(!free.length){tell('Свободных дат больше нет. Существующий план не изменён.');invalidate();return;}
    if(!window.confirm('Добавить только план на '+free.length+' дат? Существующие планы и записанные тренировки не изменятся.'))return;
    const id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
    let result=null;
    const ok=change((u,next)=>{
     result=applyPlan(plan,next,id,needDay);
     return result.added.length>0;
    });
    if(!ok){tell(result&&!result.added.length?'Все даты теперь заняты. Ничего не добавлено.':'Не удалось сохранить цикл.');return;}
    chosen=null;out.replaceChildren();
    msg.textContent='План добавлен на '+result.added.length+' дат'+(result.blocked.length?' · занято после просмотра: '+result.blocked.length:'')+'. Выполненные тренировки не записывались.';
   },'u-primary');
   apply.disabled=!ready.length;out.replaceChildren(...summaries,apply);
  }
  const preview=B('Предпросмотр цикла',()=>{
   chosen=null;out.replaceChildren();
   const plan=compile({start:start.input.value,weeks:weeks.input.valueAsNumber,baseSets:baseSets.input.valueAsNumber,
    increment:increment.input.valueAsNumber,reps:reps.input.valueAsNumber,deloadSets:deload.input.value===''?null:deload.input.valueAsNumber,
    slots:fields.map(x=>x.input.value)},state().templates,db().days);
   if(plan.error){msg.textContent=plan.error;return;}
   chosen=plan;renderPlan(plan);
  },'u-primary');
  for(const f of [start,weeks,baseSets,reps,increment,deload,...fields]){
   f.input.addEventListener('input',invalidate);f.input.addEventListener('change',invalidate);
  }
  a.b.append(M('p','Цикл повторяет только твои шаблоны. Рабочий объём и разгрузку задаёшь сам. Вес приложение не выбирает. Даты с планом или записанной тренировкой пропускаются.','muted'),row(start.l,weeks.l),row(baseSets.l,reps.l),row(increment.l,deload.l),templateHint,slots,preview,msg,out);
  if(launch)a.b.append(launch);
  a.d.addEventListener('toggle',()=>refresh('gym'));
  return {refresh};
 }
 return {templateMap,collision,compile,stage,applyPlan,init};
});
