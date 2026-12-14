/* FitAI UI adapter; existing diary and storage stay canonical. */
(() => {
 'use strict';
 const I=window.FitIntelligence;
 if(!I)return;
 const groups=['Грудь','Спина','Плечи','Бицепс','Трицепс','Предплечья','Пресс','Ягодицы','Ноги'];
 const slots=['Завтрак','Обед','Ужин'];
 const statusText={'no-data':'Нет записей','caution':'Не спеши повышать нагрузку','unknown':'Нет свежей отметки самочувствия','no-flags':'Нет сигналов усталости в записях'};
 window.initFitIntelligence=({M,B,title,details,row,line,field,q,db,state,change,needDay,fmt,shownWeight,today,effectiveGoals,show,tell})=>{
  const section=(where,label,desc)=>{
   const el=title(q(where),label,desc);return el;
  };
  const nav=(where,el)=>{show(where);el.scrollIntoView({block:'start'});};
  const get=()=>I.config(state().settings?.intel);
  const recText=r=>({
   ease:'Не прибавляй сейчас. По журналу лучше повторить легче или отдохнуть.',
   hold:'Последний рабочий вес: '+shownWeight(r.weight)+'. Данных для повышения пока нет.',
   reps:'Оставь '+shownWeight(r.weight)+' и попробуй '+r.lo+'–'+r.hi+' повторов, если техника и запас сохраняются.',
   weight:'Если самочувствие не ухудшилось: '+shownWeight(r.weight)+' × '+r.lo+'–'+r.hi+' повторов.'
  })[r.action];
  const home=section('ultra-home','Подсказки на сегодня','Только по твоим записям. Правила работают на устройстве.');
  const feed=M('div',undefined,'i4-feed');home.append(feed);
  const gym=section('ultra-gym','Тренер · Intelligence','Сопоставляет рабочие подходы одного упражнения. Разминка, черновики и краткие записи без подходов не повышают рекомендации.');
  const coachList=M('div');
  gym.append(coachList,M('p','Это подсказки для обычных тренировок, а не проверка готовности к нагрузке. При боли не ориентируйся на расчёт.','muted'));
  const progress=q('ultra-progress');
  const map=details(progress,'Карта мышц · нагрузка за 6 недель');
  const report=details(progress,'Автоотчёт · прошедшая неделя');
  const goals=details(progress,'Целевой вес · прогноз');
  const food=details(q('ultra-food'),'Меню на 7 дней · из моих рецептов');
  const form=details(q('ultra-profile'),'Intelligence · настройки тренера');
  const configField=(n,min,max,step)=>field(n,'number',{min,max,step});
  const lo=configField('От повторов',3,18,1), hi=configField('До повторов',4,25,1), step=configField('Минимальный шаг веса, кг',.25,20,.25), target=configField('Целевой вес, кг',30,350,.1);
  function fillSettings(){
   const c=get();lo.input.value=c.lo;hi.input.value=c.hi;step.input.value=c.step;target.input.value=c.target??'';
  }
  fillSettings();
  form.b.append(M('p','Повышение веса требует двух сопоставимых дней, запаса повторов, свежего самочувствия и шага не больше 5% текущего веса.','muted'),row(lo.l,hi.l,step.l,target.l),B('Сохранить параметры Intelligence',()=>{
   const a=lo.input.valueAsNumber,b=hi.input.valueAsNumber,s=step.input.valueAsNumber,t=target.input.valueAsNumber;
   if(!lo.input.reportValidity()||!hi.input.reportValidity()||!step.input.reportValidity()||!target.input.reportValidity()||!Number.isInteger(a)||!Number.isInteger(b)||b<=a||!Number.isFinite(s))return tell('Заполни диапазон повторов и корректный шаг.');
   if(change(u=>{u.settings.intel={...get(),lo:a,hi:b,step:s,target:Number.isFinite(t)?t:null}}))tell('Параметры сохранены.');
  },'u-primary'));
  form.d.addEventListener('toggle',()=>{if(form.d.open)fillSettings()});
  let chosen=groups[0];
  const ns='http://www.w3.org/2000/svg';
  function svg(tag,attrs){
   const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;
  }
  const shapes={
   'Грудь':[[0,'M17 29 L30 28 L29 40 L15 38 Z'],[0,'M33 28 L46 29 L48 38 L34 40 Z']],
   'Спина':[[1,'M16 28 L31 25 L47 28 L43 47 L34 54 L29 54 L20 47 Z']],
   'Плечи':[[0,'M9 29 L16 27 L15 39 L7 39 Z'],[0,'M47 27 L54 29 L56 39 L48 39 Z']],
   'Бицепс':[[0,'M7 41 L15 41 L13 51 L5 51 Z'],[0,'M48 41 L56 41 L58 51 L50 51 Z']],
   'Трицепс':[[1,'M8 37 L15 38 L13 51 L5 51 Z'],[1,'M48 38 L55 37 L58 51 L50 51 Z']],
   'Предплечья':[[0,'M5 53 L13 53 L10 66 L3 66 Z'],[0,'M50 53 L58 53 L60 66 L53 66 Z']],
   'Пресс':[[0,'M20 42 L43 42 L40 59 L23 59 Z']],
   'Ягодицы':[[1,'M18 53 L30 56 L30 69 L17 67 Z'],[1,'M33 56 L45 53 L46 67 L33 69 Z']],
   'Ноги':[[0,'M17 63 L30 64 L29 103 L20 104 Z'],[0,'M33 64 L46 63 L43 104 L34 103 Z']]
  };
  const diagram=svg('svg',{viewBox:'0 0 154 126','aria-hidden':'true',class:'i4-body'});
  const panels=[0,78].map(x=>{
   const g=svg('g',{transform:'translate('+(x+6)+' 0)'});
   g.append(svg('circle',{cx:31.5,cy:14,r:8,class:'i4-silhouette'}),svg('path',{d:'M24 24 L16 26 L9 28 L6 38 L0 68 L10 69 L17 46 L18 57 L15 69 L18 86 L18 108 L30 108 L32 72 L34 108 L46 108 L46 85 L49 68 L45 56 L46 47 L53 69 L63 68 L57 38 L54 28 L47 26 L39 24 Z',class:'i4-silhouette'}));
   const text=svg('text',{x:31.5,y:121,'text-anchor':'middle'});text.textContent=x?'Сзади':'Спереди';g.append(text);diagram.append(g);return g;
  });
  const musclePaths=new Map();
  function pick(g){chosen=g;drawMap();}
  for(const g of groups){
   const nodes=shapes[g].map(([i,d])=>{const p=svg('path',{d,class:'i4-muscle'});p.addEventListener('click',()=>pick(g));panels[i].append(p);return p;});
   musclePaths.set(g,nodes);
  }
  const muscleButtons=new Map(groups.map(g=>[g,B(g,()=>pick(g))]));
  const mapOut=M('div');mapOut.setAttribute('aria-live','polite');
  map.b.append(diagram,row(...muscleButtons.values()),mapOut,M('p','Подсчёт по основной группе, указанной в дневнике. Разминка не учитывается; старые краткие записи включены. Карта не измеряет состояние мышц.','muted'));
  let model;
  function refreshModel(){
   const at=today(),d=db(),s=state();
   const ix=I.workoutIndex(d.days,at), cfg=get(), recovery=s.recovery||{};
   model={at,ix,cfg,recovery,coach:I.coach(ix,recovery,cfg),forecast:I.forecast(d.days,at,cfg.target)};
  }
  function drawMap(){
   if(!map.d.open||!model)return;
   for(const g of groups){
    const l=I.load(model.ix,g,model.recovery);
    const button=muscleButtons.get(g);button.setAttribute('aria-pressed',String(g===chosen));
    for(const p of musclePaths.get(g)){
     p.dataset.level=l.since===null?'empty':l.state;p.classList.toggle('picked',g===chosen);
    }
   }
   const l=I.load(model.ix,chosen,model.recovery);
   const max=Math.max(1,...l.weeks.map(x=>x.sets));
   const bars=M('ul',undefined,'i4-bars');
   for(const w of l.weeks){
    const li=M('li'),bar=M('progress');bar.max=max;bar.value=w.sets;bar.setAttribute('aria-label','Подходы за неделю с '+w.start);
    li.append(M('span',w.start.slice(5)),bar,M('strong',w.sets));bars.append(li);
   }
   mapOut.replaceChildren(M('h4',chosen),M('p',statusText[l.state]+' · '+l.recent+' подх. за 7 дней'+(l.last?' · последний день '+l.last:'')),bars);
  }
  function weightText(){
   const f=model.forecast;
   if(!model.cfg.target)return 'Задай целевой вес в настройках.';
   if(!f)return 'Пока нет устойчивого тренда к цели. Нужно не меньше 10 свежих замеров, минимум четыре недели с несколькими замерами и стабильная динамика.';
   if(f.reached)return 'Типичный вес этой недели ('+shownWeight(f.w)+') уже близок к цели.';
   return 'Примерно '+f.fast+'–'+f.slow+' нед. при сохранении тренда · '+f.n+' замеров · '+(f.rate>0?'+':'')+shownWeight(f.rate)+' в неделю.';
  }
  function drawProgress(){
   if(!model)return;
   drawMap();
   if(report.d.open){
    const r=I.report(db().days,state(),model.at),n=r.now,p=r.before;
    const trend=(a,b)=>a!==null&&b!==null?' (было '+fmt(b)+')':'';
    report.b.replaceChildren(M('h4',r.from+' → '+r.to),line('Тренировочных дней',n.gym+trend(n.gym,p.gym)),line('Подходов без разминки',n.sets+trend(n.sets,p.sets)),line('Дней с записями о еде',n.food+' / 7'),line('Среднее по дням с едой',n.energy===null?'Нет данных':fmt(n.energy)+' ккал'+trend(n.energy,p.energy)),line('Медиана веса',n.weight===null?'Меньше 2 замеров':shownWeight(n.weight)+(p.weight===null?'':' (было '+shownWeight(p.weight)+')')),line('Отметок самочувствия',n.wellness+' / 7'),M('p','Собирается автоматически при открытии. Не считает незаполненные дни нулевым питанием.','muted'));
   }
   if(goals.d.open)goals.b.replaceChildren(M('p',weightText()),M('p','Это продолжение наблюдаемого тренда, а не обещание или рекомендация менять питание.','muted'),B('Настроить цель',()=>{nav('profile',form.d);form.d.open=true;}));
  }
  for(const d of [map,report,goals])d.d.addEventListener('toggle',drawProgress);
  const start=field('Начало меню','date',{value:today()});
  const include=field('Предпочтения через запятую','text',{maxLength:240,placeholder:'Например: гречка, курица'});
  const exclude=field('Исключить из меню','text',{maxLength:240,placeholder:'Например: молоко, арахис'});
  const menuOut=M('div');menuOut.setAttribute('aria-live','polite');
  let draft;
  function drawMenu(){
   if(!draft){menuOut.replaceChildren(M('p','Добавь сохранённые рецепты для завтрака, обеда и ужина.','muted'));return}
   const cards=draft.map(d=>{
    const section=M('div',undefined,'u-list-item');
    section.append(M('strong',d.date),M('p',d.entries.map(e=>e.meal+': '+e.recipe.name).join(' · ')),
     M('p',fmt(d.totals[0])+' ккал · Б '+fmt(d.totals[1])+' · Ж '+fmt(d.totals[2])+' · У '+fmt(d.totals[3])+(d.within?'':' · заметно отличается от цели по калориям'),'muted'));
    return section;
   });
   menuOut.replaceChildren(...cards,B('Добавить меню в план',()=>{
    const active=draft;if(!active)return;
    const days=db().days;
    const available=active.filter(d=>!days[d.date]?.foodPlan?.some(f=>f.intelMenu===true));
    if(!available.length)return tell('Меню на эти даты уже добавлено. Старый план не изменён.');
    if(!confirm('Добавить меню в план на '+available.length+' дн.? Готовые записи и существующий план останутся.'))return;
    if(change((u,next)=>{
     for(const d of available){
      const day=needDay(next,d.date);day.foodPlan ||= [];
      day.foodPlan.push(...d.entries.flatMap(r=>r.recipe.items.map(f=>({...f,meal:r.meal,intelMenu:true}))));
     }
    })){draft=null;drawMenu();tell('Меню добавлено только в план.')}
   },'u-primary'));
  }
  const invalidateMenu=()=>{draft=null;menuOut.replaceChildren();};
  for(const f of [start,include,exclude])f.input.addEventListener('input',invalidateMenu);
  food.d.addEventListener('toggle',()=>{if(food.d.open&&!draft){include.input.value=get().prefer;exclude.input.value=get().exclude;}});
  food.b.append(start.l,include.l,exclude.l,M('p','Фильтр ищет слова в названиях блюд и записанных ингредиентах, но не проверяет аллергены или полный состав. Порции и цели не меняются.','muted'),
   B('Собрать меню',()=>{
    const cfg={...get(),prefer:include.input.value,exclude:exclude.input.value};
    if(!start.input.value)return tell('Выбери дату начала.');
    if(!change(u=>{u.settings.intel=cfg},{quiet:true}))return;
    draft=I.menu(state().recipes,cfg,start.input.value,d=>effectiveGoals(db().days[d]||{}),slots);drawMenu();
   },'u-primary'),menuOut);
  const drawFeed=()=>{
   const {light,recs}=model.coach, out=[];
   if(light)out.push(['Разгрузочная неделя',light.reason+' Можно на неделю убрать часть подходов и не повышать вес.',()=>nav('gym',gym)]);
   if(recs.length)out.push([recs[0].name,recText(recs[0]),()=>nav('gym',gym)]);
   else out.push(['Тренер','Для подсказок нужны два свежих дня с сопоставимыми рабочими подходами. Записывай также запас повторов и самочувствие.',()=>nav('gym',gym)]);
   if(model.cfg.target)out.push(['Вес',weightText(),()=>{nav('progress',goals.d);goals.d.open=true;}]);
   const summary=I.report(db().days,state(),model.at).now;
   if(summary.food||summary.gym||summary.weighs||summary.wellness)out.push(['Итоги прошлой недели',summary.gym+' тренировочных дней · '+summary.food+' дней с записями о еде.',()=>{nav('progress',report.d);report.d.open=true;}]);
   feed.replaceChildren(...out.map(([label,msg,fn])=>{const a=M('article',undefined,'i4-note');a.append(M('strong',label),M('p',msg),B('Открыть: '+label,fn));return a;}));
  };
  const refresh=page=>{
   if(!['home','gym','progress'].includes(page))return;
   refreshModel();
   if(page==='home')drawFeed();
   if(page==='progress')drawProgress();
   if(page==='gym'){
    const {light,recs}=model.coach;
    const nodes=recs.slice(0,20).map(r=>{const el=M('article',undefined,'i4-note');el.append(M('strong',r.name),M('p',recText(r)),M('small','Дни сравнения: '+r.dates.join(' и '),'muted'));return el;});
    if(light)nodes.unshift(M('p',light.reason+' Можно одну неделю сократить число подходов и не повышать веса.','i4-note'));
    coachList.replaceChildren(...(nodes.length?nodes:[M('p','Пока нет двух сопоставимых дней с детальными рабочими подходами.','muted')]));
   }
  };
  const exerciseAdvice=ex=>{
   const rec=model?.coach.recs.find(r=>I.key(r.name)===I.key(ex.name)&&I.key(r.muscle)===I.key(ex.muscle));
   return rec?recText(rec):'';
  };
  return {refresh,exerciseAdvice};
 };
})();
