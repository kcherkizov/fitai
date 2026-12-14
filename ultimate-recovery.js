(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.initUltimateRecovery=ctx=>api.init(ctx,root.FitIntelligence);
})(globalThis,()=>{
 'use strict';
 const groups=['Грудь','Спина','Плечи','Бицепс','Трицепс','Предплечья','Пресс','Ягодицы','Ноги'];
 const clamp=(n,max)=>Math.max(0,Math.min(max,n));
 const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
 const bound=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
 function readiness(index,records,I,date=index.asOf){
  const valid=w=>w&&bound(w.sleep,0,24)&&['quality','energy','fatigue','soreness','ready'].every(k=>bound(w[k],1,5));
  const recent=Array.from({length:7},(_,i)=>records?.[I.shift(date,-i)]).filter(valid);
  const w=records?.[date];
  const training=index.all.filter(x=>x.d<=date&&x.d>=I.shift(date,-13));
  if(!valid(w)||recent.length<3||new Set(training.map(x=>x.d)).size<2)return null;
  const wk=I.shift(date,-6),sets=training.reduce((n,x)=>n+(x.d>=wk?x.work.length:0),0),prior=training.reduce((n,x)=>n+(x.d<wk?x.work.length:0),0);
  const spike=prior>=4?Math.max(0,sets/prior-1):0;
  const recentSets=training.filter(x=>x.d>=I.shift(date,-1)).reduce((n,x)=>n+x.work.length,0);
  const factors=[
   ['Сон и субъективное качество',Math.round(clamp(w.sleep/8,1)*18+(w.quality-1)/4*7),25],
   ['Энергия и ощущение готовности',Math.round(mean([w.energy,w.ready].map(x=>(x-1)/4))*25),25],
   ['Усталость и болезненность',Math.round(mean([w.fatigue,w.soreness].map(x=>(5-x)/4))*30),30],
   ['Недавний записанный объём',Math.round(clamp(20-12*spike-Math.min(8,recentSets*.5),20)),20]
  ];
  const score=factors.reduce((a,f)=>a+f[1],0), caution=w.fatigue>=4||w.soreness>=4||w.sleep<6||w.ready<=2;
  return {score,factors,sets,prior,samples:recent.length,caution,advice:caution||score<60?'Не увеличивай нагрузку по этому индексу. Рассмотри лёгкую тренировку или отдых.':'Сохраняй запланированную нагрузку, если самочувствие не ухудшилось.'};
 }
 function profile(index,group,I){
  const from=I.shift(index.asOf,-6),rows=(index.groups.get(I.key(group))||[]).filter(x=>x.d>=from);
  return {sets:rows.reduce((n,r)=>n+r.work.length,0),volume:rows.reduce((n,r)=>n+r.work.reduce((a,s)=>a+s.weight*s.reps,0),0),rows};
 }
 function level(count,goal){return count===0?'empty':goal>0?(count<goal?'below':'met'):'logged'}
 function init(ctx,I){
  const {M,B,details,row,line,field,q,db,state,change,today,dateSel,shownWeight,tell,library}=ctx;
  const root=q('ultra-progress');
  const rec=details(root,'RECOVERY PRO · сон и готовность');
  const bod=details(q('body360')?.querySelector('.u-detail-inner')||root,'MUSCLE 360 PRO · карта недельной нагрузки');
  const base=[...root.querySelectorAll('details')].find(x=>x.firstElementChild?.textContent==='Самочувствие и восстановление');
  const legacy=root.querySelector('.i4-body');
  const svg=legacy?.cloneNode(true), muscleNodes=new Map();
  if(svg){
   svg.removeAttribute('aria-hidden');svg.setAttribute('role','group');svg.setAttribute('aria-label','Выбор мышечной группы спереди и сзади');
   const fronts=Array.from(svg.querySelectorAll('g'));
   const labels=[['Грудь','Грудь','Плечи','Плечи','Бицепс','Бицепс','Предплечья','Предплечья','Пресс','Ноги','Ноги'],['Спина','Трицепс','Трицепс','Ягодицы','Ягодицы']];
   for(const [i,view] of fronts.entries())Array.from(view.querySelectorAll('.i4-muscle')).forEach((el,j)=>{
    const g=labels[i]?.[j];if(!g)return;
    const a=muscleNodes.get(g)||[];a.push(el);muscleNodes.set(g,a);
    el.setAttribute('tabindex','0');el.setAttribute('role','button');el.setAttribute('aria-label',g);
    el.addEventListener('click',()=>pick(g));el.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();pick(g);}});
   });
   bod.b.append(svg);
  }
  const metrics=M('div',undefined,'u6-recovery'),history=M('div');
  const hist=details(rec.b,'История за 14 дней');
  hist.b.append(history);
  rec.b.prepend(metrics);
  if(base)rec.b.prepend(B('Открыть дневник сна и самочувствия',()=>{base.open=true;base.scrollIntoView({block:'start'});}));
  const goal=field('Личная цель подходов за 7 дней','number',{min:0,max:100,step:1,value:'0'});
  const info=M('div',undefined,'u6-muscle-information');
  let group=groups[0];
  const buttons=new Map(groups.map(g=>[g,B(g,()=>pick(g))]));
  const targets=()=>state().settings?.ultimateMuscleTargets||{};
  function pick(g){group=g;goal.input.value=String(targets()[g]||0);draw();}
  bod.b.append(row(...buttons.values()),M('p','Серый: нет записанных подходов. Голубой: есть записи без цели. Оранжевый: ниже выбранной цели. Зелёный: личная цель достигнута.','muted'),row(goal.l,B('Сохранить цель',()=>{
   const n=goal.input.valueAsNumber;if(!Number.isInteger(n)||n<0||n>100)return tell('Укажи цель от 0 до 100. Ноль отключает цель.');
   if(change(u=>{const t={...(u.settings.ultimateMuscleTargets||{})};if(n)t[group]=n;else delete t[group];u.settings.ultimateMuscleTargets=t;}))tell('Личная цель сохранена.');
  })),info);
  function draw(){
   if(!rec.d.open&&!bod.d.open)return;
   const source=db().days,at=today(),index=I.workoutIndex(source,at),data=state().recovery||{};
   if(rec.d.open){
    const value=readiness(index,data,I);
    const k=M('p',value?value.score+' / 100':'Пока недостаточно данных','u6-readiness');
    metrics.replaceChildren(k,M('p','Ориентировочная шкала по личным отметкам, не медицинское измерение.','muted'));
    if(value)metrics.append(M('p',value.advice),...value.factors.map(([s,n,cap])=>line(s,n+' / '+cap)),M('p','Отметок за 7 дней: '+value.samples+'. Подходы за 7 дней: '+value.sets+'; предыдущие 7 дней: '+value.prior+'.','muted'));
    else metrics.append(M('p','Нужны отметка сегодня, 3 отметки за неделю и 2 тренировочных дня за последние 14 дней. До этого индекс не рассчитывается.','muted'));
    if(hist.d.open){
     const rows=Array.from({length:14},(_,i)=>I.shift(at,-i)).filter(d=>data[d]);
     history.replaceChildren(...(rows.length?rows.map(d=>{const v=data[d],score=readiness(I.workoutIndex(source,d),data,I,d)?.score;return line(d,'Сон '+v.sleep+' ч · усталость '+v.fatigue+'/5 · болезненность '+v.soreness+'/5'+(Number.isInteger(score)?' · индекс '+score:''));}):[M('p','Нет записей.','muted')]));
    }
   }
   if(!bod.d.open)return;
   const ts=targets(), counts=groups.map(g=>[g,profile(index,g,I)]);
   for(const [g,p] of counts){
    buttons.get(g).setAttribute('aria-pressed',String(g===group));
    for(const node of muscleNodes.get(g)||[]){node.dataset.load=level(p.sets,ts[g]);node.setAttribute('aria-pressed',String(g===group));node.classList.toggle('picked',g===group);}
   }
   const detail=profile(index,group,I), lower=counts.filter(([g,p])=>ts[g]>0&&p.sets<ts[g]).map(([g])=>g);
   const zero=counts.filter(([,p])=>!p.sets).map(([g])=>g);
   const suggested=library().filter(x=>I.key(x.muscle)===I.key(group)).slice(0,5).map(x=>x.name+' ('+x.equipment+')');
   const listed=(index.groups.get(I.key(group))||[]).slice(-20).reverse();
   info.replaceChildren(M('h4',group),M('p',detail.sets+' подх. за 7 дней · объём '+shownWeight(detail.volume)+(ts[group]?' · цель '+ts[group]:' · цель не задана')),
    M('p','Ниже твоих целей: '+(lower.join(', ')||'нет')+'. Без записей: '+(zero.join(', ')||'нет')+'. Отсутствие записей не доказывает недостаток нагрузки.','muted'),
    M('p','Неделя по группам: '+counts.map(([g,p])=>g+' '+p.sets).join(' · ')),
    M('h4','Последние упражнения'),...listed.map(r=>line(r.d+' · '+r.name,r.work.length+' подх.')),
    ...(!listed.length?[M('p','Нет записей за последние 12 недель.','muted')]:[]),
    M('p','Варианты из библиотеки: '+(suggested.join(' · ')||'нет')+'. Выбери подходящее оборудование и нагрузку.','muted'),
    M('p','Учтена только указанная в дневнике основная группа, без разминки. Объём: внешний вес × повторы; собственный вес не прибавляется.','muted'));
  }
  goal.input.value=String(targets()[group]||0);
  for(const node of [rec.d,hist.d,bod.d])node.addEventListener('toggle',draw);
  return {refresh(page){if(page==='progress')draw();}};
 }
 return {readiness,profile,level,init};
});
