/* FitAI ELITE: focused workout UI backed by the same active session and diary. */
(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.initEliteLive=api.init;
})(globalThis,()=>{
 'use strict';
 const maxSets=100,maxMoves=80;
 const kinds=['Рабочий','Разминка','Дроп-сет','Суперсет'];
 const types=x=>Array.isArray(x)?x:[];
 const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const key=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase().replace(/ё/g,'е');
 const same=(a,b)=>a&&b&&key(a.name)===key(b.name)&&key(a.muscle)===key(b.muscle);
 const detail=s=>s?.kind==='Рабочий'&&finite(s.weight,0,5000)&&Number.isInteger(s.reps)&&finite(s.reps,1,1000);
 const legacy=s=>finite(s?.weight,0,5000)&&Number.isInteger(s.reps)&&finite(s.reps,1,1000);
 function valid(raw){
  if(!raw||!finite(raw.weight,0,5000)||!Number.isInteger(raw.reps)||!finite(raw.reps,1,1000))return null;
  const {kind='Рабочий',rpe=null,rir=null,tag='',note=''}=raw;
  if(!kinds.includes(kind)||(rpe!==null&&!finite(rpe,1,10))||(rir!==null&&(!finite(rir,0,20)||!Number.isInteger(rir)))||typeof tag!=='string'||typeof note!=='string')return null;
  return {weight:Math.round(raw.weight*1000)/1000,reps:raw.reps,kind,rpe,rir,tag:tag.trim().slice(0,50),note:note.trim().slice(0,220)};
 }
 const activePos=(session,n)=>Math.max(0,Math.min(session?.exercises?.length-1||0,Number.isInteger(n)?n:0));
 const stored=(s,i)=>s.eliteLive?.goals?.[i];
 function target(s,i,days){
  const n=stored(s,i);
  if(Number.isInteger(n)&&finite(n,1,20))return n;
  const p=types(days?.[s.date]?.gymPlan).find(e=>same(e,s.exercises[i]))?.sets;
  return Number.isInteger(p)&&finite(p,1,20)?p:3;
 }
 const workCount=e=>types(e?.sets).filter(detail).length;
 function nextIndex(s,i,days){
  if(s.exercises.length<2||workCount(s.exercises[i])<target(s,i,days))return i;
  for(let n=i+1;n<s.exercises.length;n++)if(workCount(s.exercises[n])<target(s,n,days))return n;
  return i;
 }
 function entries(days,exercise,before){
  const result=[];
  // Bound output and the amount of history processed by the open panel.
  const dates=Object.keys(days||{}).filter(d=>d<before&&/^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse();
  for(const date of dates.slice(0,420)){
   const records=types(days[date]?.gym).filter(r=>same(r,exercise));
   const detailed=records.flatMap(r=>types(r.setDetails).filter(detail));
   const quick=records.filter(r=>!Array.isArray(r.setDetails)).filter(legacy);
   const usable=detailed.length?detailed:quick;
   if(!usable.length)continue;
   result.push({date,weight:Math.max(...usable.map(e=>e.weight)),last:usable.at(-1),detailed:detailed.length>0});
   if(result.length>=16)break;
  }
  return result;
 }
 function previous(exercise,history){
  const current=types(exercise?.sets).filter(detail).at(-1);
  if(current)return {set:current,origin:'предыдущего рабочего подхода'};
  const past=history[0];
  return past?{set:past.last,origin:(past.detailed?'рабочего подхода':'краткой записи')+' за '+past.date}:null;
 }
 function summary(s,elapsed){
  const all=types(s.exercises).flatMap(e=>types(e?.sets));
  return {name:s.name,date:s.date,exercises:types(s.exercises).filter(e=>types(e?.sets).length).length,sets:all.length,working:all.filter(detail).length,
   volume:all.filter(x=>x.kind!=='Разминка'&&legacy(x)).reduce((n,x)=>n+x.weight*x.reps,0),elapsed};
 }
 function init(ctx){
  const {M,B,title,row,field,q,db,state,change,shownWeight,show,tell,library,begin,finishSession,settings,activeElapsed,vibe}=ctx;
  const targetHost=q('ultra-gym');
  if(!targetHost)return null;
  const card=title(targetHost,'LIVE WORKOUT','Крупные кнопки, предыдущие веса и отдых в одном экране. Обычный редактор тренировки остаётся.');
  card.classList.add('elite-live-entry');
  let dialog, header, rest, timer, announce, pane, dock, voiceHost, finishView, workView, openButton, lastFocused, tickId, pos=0, focusId=null, lastForm=null, lastGraph=null, lastDone=null;
  let isOpen=false, openedNative=false;
  const showError=s=>{if(announce&&isOpen)announce.textContent=s;else tell(s);return false;};
  const get=()=>state()?.active;
  const unit=()=>settings().unit==='lb'?'фн':'кг';
  const display=kg=>settings().unit==='lb'?kg*2.20462262:kg;
  const toKg=n=>settings().unit==='lb'?n/2.20462262:n;
  const clock=ms=>{const secs=Math.ceil(Math.max(0,ms||0)/1000);return String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0')};
  function selectAnchor(){
   return targetHost.querySelector('select[aria-label="Упражнение для подхода"]');
  }
  function selection(){
   const s=get();if(!s?.exercises.length)return null;
   const ext=selectAnchor(),v=ext?.value;
   const i=activePos(s,isOpen?pos:v!==''&&v!=null?Number(v):s.eliteLive?.index);
   return {sessionId:s.id,exerciseIndex:i,name:s.exercises[i].name};
  }
  function afterSave(){
   if(typeof vibe==='function')vibe();
   if(isOpen){lastForm=null;draw();}else tell('Подход сохранён. Таймер отдыха запущен.');
  }
  function saveSet(raw){
   const info=selection(), step=valid(raw);
   if(!info)return showError('Начни тренировку и выбери упражнение.');
   if((raw?.sessionId!==undefined&&raw.sessionId!==info.sessionId)||(raw?.exerciseIndex!==undefined&&raw.exerciseIndex!==info.exerciseIndex))return showError('Упражнение уже изменилось. Повтори команду.');
   if(!step)return showError('Проверь вес, повторы и оценку усилия.');
   const s=get(),idx=info.exerciseIndex;
   if(s.pausedAt)return showError('Сначала возобнови тренировку.');
   if(s.exercises[idx].sets.length>=maxSets)return showError('В упражнении уже 100 подходов.');
   let next=idx;
   const ok=change((u,d)=>{
    const a=u.active,e=a?.exercises[idx];
    if(!a||a.id!==s.id||!e||a.pausedAt||e.sets.length>=maxSets)return false;
    e.sets.push(step);
    next=isOpen&&step.kind==='Рабочий'?nextIndex(a,idx,d.days):idx;
    a.eliteLive={...a.eliteLive,index:next};
    const seconds=Number(settings().rest);
    a.restUntil=Date.now()+(finite(seconds,15,600)?seconds:90)*1000;
   });
   if(!ok)return showError('Подход не сохранён. Проверь место на устройстве.');
   pos=next;
   if(isOpen&&announce)announce.textContent=next===idx?'Подход сохранён.':'Подход сохранён · следующим будет '+get()?.exercises[next]?.name+'.';
   afterSave();
   return true;
  }
  function startRest(seconds,sessionId){
   const s=get();
   if(!s||(sessionId!=null&&s.id!==sessionId))return showError('Нет текущей тренировки для таймера.');
   if(!Number.isInteger(seconds)||!finite(seconds,5,600))return showError('Таймер принимает от 5 до 600 секунд.');
   if(!change(u=>{if(!u.active||u.active.id!==s.id)return false;u.active.restUntil=Date.now()+seconds*1000;}))return showError('Не удалось запустить таймер.');
   if(isOpen){announce.textContent='Отдых · '+seconds+' сек.';updateClock();}else tell('Таймер отдыха: '+seconds+' сек.');
   return true;
  }
  function changeIndex(n){
   const s=get();if(!s?.exercises.length)return;
   pos=activePos(s,n);lastForm=null;
   // Selecting a display position should not require write permission or save a set.
   const sel=selectAnchor();
   if(sel){sel.value=String(pos);sel.dispatchEvent(new Event('change'));}
   draw();
  }
  function pause(){
   const s=get();if(!s)return;
   change(u=>{
    const a=u.active;if(!a||a.id!==s.id)return false;
    if(a.pausedAt){a.pausedAt=null;a.startedAt=Date.now();}
    else{a.elapsed=activeElapsed(a);a.pausedAt=Date.now();}
   });
  }
  function updateClock(){
   if(!isOpen||lastDone||!timer)return;
   const s=get();if(!s)return;
   const session=(s.pausedAt?'Пауза · ':'Тренировка · ')+clock(activeElapsed(s));
   const gap=(s.restUntil||0)-Date.now();
   const restText=gap>0?clock(gap):'—:—';
   if(timer.textContent!==session)timer.textContent=session;
   if(rest.textContent!==restText)rest.textContent=restText;
   rest.classList.toggle('e5l-resting',gap>0);
  }
  function chart(points){
   if(!points.length)return M('p','Рабочих весов в истории пока нет.','muted');
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
   const p=[...points].reverse(), ws=p.map(x=>x.weight);
   const min=Math.min(...ws),max=Math.max(...ws);
   const spots=p.map((v,i)=>[p.length===1?150:12+(i/(p.length-1))*276, min===max?42:66-50*((v.weight-min)/(max-min))]);
   svg.setAttribute('viewBox','0 0 300 82');svg.setAttribute('aria-hidden','true');svg.classList.add('e5l-graph');
   const trace=document.createElementNS(ns,'polyline');trace.setAttribute('points',spots.map(x=>x.join(',')).join(' '));svg.append(trace);
   for(const [x,y] of spots){const c=document.createElementNS(ns,'circle');c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',3.6);svg.append(c);}
   const a=M('div');a.append(svg);
   const dates=M('div',undefined,'e5l-chart-meta');
   for(const e of p.length===1?p:[p[0],p.at(-1)])dates.append(M('span',e.date+' · '+shownWeight(e.weight)));
   a.append(dates);
   const details=M('details'), list=M('ul',undefined,'e5l-chart-list');
   details.append(M('summary','Значения по дням'),list);
   for(const e of p)list.append(M('li',e.date+' · '+shownWeight(e.weight)+(e.detailed?'':' · краткая запись')));
   a.append(details);return a;
  }
  function makeInput(id,label,value,min,max,step){
   const w=M('label',label,'e5l-input'),node=M('input');node.id=id;node.type='number';node.inputMode=step==='1'?'numeric':'decimal';
   node.min=min;node.max=max;node.step=step;node.value=value??'';w.append(node);return {w,node};
  }
  let reps,weight,kind,goal,workStatus,submit,prevBtn,nextBtn,pauseBtn,moveName,moveCaption,prevCaption,graph,setsList,extra,extraRpe,extraRir,extraNote;
  let exercisePick,pickWrap,sortSelectFingerprint='';
  function steppers(input,label,step,min,max){
   const box=M('div',undefined,'e5l-stepper');
   const update=d=>{const v=Number.isFinite(input.node.valueAsNumber)?input.node.valueAsNumber:0;input.node.value=String(Math.round(Math.min(max,Math.max(min,v+d))*1000)/1000);};
   const minus=B('−',()=>update(-step));minus.setAttribute('aria-label','Уменьшить '+label);
   const plus=B('+',()=>update(step));plus.setAttribute('aria-label','Увеличить '+label);
   box.append(minus,input.w,plus);return box;
  }
  function build(){
   dialog=M('dialog',undefined,'e5l-modal');dialog.id='elite-live-dialog';dialog.tabIndex=-1;
   dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','elite-live-heading');
   if(typeof dialog.showModal!=='function')dialog.hidden=true;
   const shell=M('div',undefined,'e5l-shell');
   header=M('header',undefined,'e5l-top');
   const heading=M('h2','LIVE WORKOUT');heading.id='elite-live-heading';
   const liveLabel=M('span','FITAI / ELITE','e5l-kicker');
   const text=M('div');text.append(liveLabel,heading);
   const x=B('Выйти',close,'secondary');x.dataset.close='1';header.append(text,x);
   workView=M('div',undefined,'e5l-work');
   const clocks=M('div',undefined,'e5l-clocks'),restLabel=M('div',undefined,'e5l-timer');
   timer=M('p','—:—','e5l-elapsed');rest=M('output','—:—');rest.setAttribute('aria-label','Оставшееся время отдыха');
   restLabel.append(M('span','ОТДЫХ','e5l-kicker'),rest);
   const startLabel=B('Таймер отдыха',()=>startRest(Number(settings().rest)||90));
   const stopLabel=B('Пропустить',()=>change(u=>{if(!u.active)return false;u.active.restUntil=0;}));
   clocks.append(restLabel,row(startLabel,stopLabel));
   const meter=M('section',undefined,'e5l-card');
   moveName=M('h3','Упражнение');moveCaption=M('p','','e5l-caption');prevCaption=M('p','','e5l-caption');workStatus=M('progress');workStatus.setAttribute('aria-label','Рабочие подходы');
   goal=makeInput('e5l-goal','Цель подходов',3,1,20,'1');
   goal.node.addEventListener('change',()=>{
    const s=get(),n=goal.node.valueAsNumber;
    if(!s?.exercises[pos])return;
    if(!Number.isInteger(n)||!finite(n,1,20)){goal.node.value=target(s,pos,db().days);showError('Цель: от 1 до 20 рабочих подходов.');return;}
    if(!change(u=>{const a=u.active;if(!a||a.id!==s.id)return false;const goals={...a.eliteLive?.goals,[pos]:n};a.eliteLive={...a.eliteLive,goals};}))showError('Не удалось сохранить цель.');
   });
   prevBtn=B('‹ Предыдущее',()=>changeIndex(pos-1));nextBtn=B('Следующее ›',()=>changeIndex(pos+1));
   meter.append(moveName,moveCaption,workStatus,prevCaption,goal.w,row(prevBtn,nextBtn));
   pickWrap=M('div',undefined,'e5l-card');exercisePick=field('Упражнение из библиотеки LIVE','select');
   const addMove=B('Добавить в LIVE',()=>{
    const s=get(),e=library()[Number(exercisePick.input.value)];
    if(!s||exercisePick.input.value===''||!e)return showError('Выбери упражнение.');
    if(s.exercises.length>=maxMoves)return showError('В тренировке уже 80 упражнений.');
    let next;
    if(change(u=>{if(u.active?.id!==s.id||u.active.exercises.length>=maxMoves)return false;
     const a=u.active;next=a.exercises.length;
     a.exercises.push({name:e.name,muscle:e.muscle,equipment:e.equipment??'',note:'',sets:[]});a.eliteLive={...a.eliteLive,index:next};
    })){changeIndex(next);announce.textContent='Добавлено: '+e.name+'.';}
   });
   pickWrap.append(exercisePick.l,addMove);
   pane=M('div',undefined,'e5l-pane');dock=M('div',undefined,'e5l-dock');
   const history=M('details',undefined,'e5l-card');history.append(M('summary','Силовой прогресс · рабочий вес'));
   graph=M('div');history.append(graph);
   const series=M('details',undefined,'e5l-card');series.append(M('summary','Подходы этого упражнения'));
   setsList=M('div',undefined,'e5l-set-history');series.append(setsList);
   const form=M('form',undefined,'e5l-form');form.id='e5l-set-form';form.noValidate=true;
   reps=makeInput('e5l-reps','Повторы',null,1,1000,'1');
   weight=makeInput('e5l-weight','Вес, '+unit(),null,0,5000,'any');
   kind=field('Тип подхода LIVE','select',{options:kinds});
   extra=M('details',undefined,'e5l-extra');extra.append(M('summary','Тип, усилие и заметка'));
   extraRpe=makeInput('e5l-rpe','RPE',null,1,10,'0.5');extraRir=makeInput('e5l-rir','RIR',null,0,20,'1');extraNote=field('Заметка LIVE','text',{maxLength:220});
   extra.append(kind.l,row(extraRpe.w,extraRir.w),extraNote.l);
   const inputs=M('div',undefined,'e5l-inputs');inputs.append(steppers(weight,'вес',2.5,0,unit()==='фн'?11023:5000),steppers(reps,'число повторов',1,1,1000));
   form.append(extra,inputs);
   form.addEventListener('submit',e=>{
    e.preventDefault();
    const untouched=weight.node.value&&weight.node.value===weight.node.dataset.prefill;
    saveSet({weight:untouched?Number(weight.node.dataset.realKg):toKg(weight.node.valueAsNumber),reps:reps.node.valueAsNumber,kind:kind.input.value,rpe:extraRpe.node.value?extraRpe.node.valueAsNumber:null,rir:extraRir.node.value?extraRir.node.valueAsNumber:null,note:extraNote.input.value});
   });
   submit=M('button','Записать подход LIVE','u-primary');submit.type='submit';submit.setAttribute('form',form.id);
   pauseBtn=B('Пауза LIVE',pause);
   const finish=B('Завершить LIVE',()=>{
    const s=get();if(!s)return;
    const result=summary(s,activeElapsed(s));if(!result.sets)return showError('Сначала запиши хотя бы один подход.');
    if(!window.confirm('Завершить и записать тренировку в дневник?'))return;
    if(finishSession()===true){lastDone=result;draw();}
   });
   voiceHost.classList.add('e5l-voice');
   announce=M('p','','e5l-status');announce.setAttribute('role','status');
   dock.append(form,submit,voiceHost,row(pauseBtn,finish));
   pane.append(timer,clocks,meter,pickWrap,history,series);
   workView.append(pane,announce,dock);finishView=M('div',undefined,'e5l-complete');finishView.hidden=true;
   shell.append(header,workView,finishView);dialog.append(shell);document.body.append(dialog);
   dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
   dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();return;}
    if(!openedNative&&e.key==='Tab'){
     const a=[...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled),select:not(:disabled),summary')].filter(n=>n.getClientRects().length);
     if(!a.length)return;
     if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus();}
     if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus();}
    }
   });
   return {meter,history,series};
  }
  let refs;
  function showFinish(done){
   workView.hidden=true;finishView.hidden=false;
   const badge=M('span','✓','e5l-badge');badge.setAttribute('aria-hidden','true');
   const cells=M('div',undefined,'e5l-summary-grid');
   for(const [label,value] of [['Время',clock(done.elapsed)],['Упражнения',done.exercises],['Рабочие подходы',done.working+' / '+done.sets],['Объём с весом',shownWeight(done.volume)]]){
    const c=M('div');c.append(M('span',label),M('strong',value));cells.append(c);
   }
   finishView.replaceChildren(badge,M('h2','Тренировка сохранена'),M('p',done.name+' · '+done.date,'e5l-caption'),cells,
    M('p','Объём — сумма внешнего веса × повторы, без разминки. Подходы с собственным весом в объём не входят.','e5l-caption'),
    B('Готово',close,'u-primary'));
   finishView.querySelector('button').focus();
  }
  function draw(){
   if(!isOpen||!refs)return;
   if(lastDone){if(finishView.hidden)showFinish(lastDone);return;}
   const s=get();
   if(!s){submit.disabled=true;pauseBtn.disabled=true;refs.meter.hidden=true;refs.history.hidden=true;refs.series.hidden=true;pickWrap.hidden=true;showError('Нет активной тренировки. Запусти её на вкладке «Зал».');return;}
   if(focusId!==s.id){focusId=s.id;pos=activePos(s,s.eliteLive?.index);lastForm=null;lastGraph=null;}
   pos=activePos(s,pos);
   const e=s.exercises[pos];
   refs.meter.hidden=!e;refs.history.hidden=!e;refs.series.hidden=!e;pickWrap.hidden=false;
   const lib=library(), sig=lib.map(x=>[x.name,x.muscle]).join('\u0000');
   if(sig!==sortSelectFingerprint||!exercisePick.input.options.length){
    sortSelectFingerprint=sig;exercisePick.input.replaceChildren(new Option('Выбрать упражнение',''),...lib.map((x,i)=>new Option(x.name+(x.muscle?' · '+x.muscle:''),i)));
   }
   submit.disabled=!e||!!s.pausedAt||e.sets.length>=maxSets;
   pauseBtn.disabled=false;pauseBtn.textContent=s.pausedAt?'Продолжить LIVE':'Пауза LIVE';
   [...dock.querySelectorAll('input,select')].forEach(n=>{if(n.closest('form#e5l-set-form'))n.disabled=!e||!!s.pausedAt;});
   if(!e){
    lastForm=null;updateClock();return;
   }
   const planned=target(s,pos,db().days),work=workCount(e);
   moveName.textContent=e.name;
   moveCaption.textContent=(pos+1)+' / '+s.exercises.length+' · '+e.muscle+' · '+work+' / '+planned+' рабочих'+(work>=planned?' · цель выполнена':'');
   goal.node.value=String(planned);workStatus.max=planned;workStatus.value=Math.min(work,planned);
   prevBtn.disabled=pos===0;nextBtn.disabled=pos>=s.exercises.length-1;
   const stamp=[s.id,pos,unit(),e.sets.length,e.sets.at(-1)?.weight,e.sets.at(-1)?.reps].join('|');
   if(lastForm!==stamp){
    lastForm=stamp;const points=entries(db().days,e,s.date),old=previous(e,points);
    prevCaption.textContent=old?'Подстановка из '+old.origin+': '+shownWeight(old.set.weight)+' × '+old.set.reps+'.':'Рабочий вес ещё не записан. Введи актуальный вес и повторы.';
    reps.node.value=old?.set.reps??'';
    weight.w.firstChild.nodeValue='Вес, '+unit();weight.node.max=unit()==='фн'?11023.2:5000;
    weight.node.value=old?Math.round(display(old.set.weight)*100)/100:'';
    weight.node.dataset.prefill=weight.node.value;weight.node.dataset.realKg=String(old?.set.weight??'');
    kind.input.value='Рабочий';extraRpe.node.value='';extraRir.node.value='';extraNote.input.value='';
    const tag=[s.id,pos,unit(),...points.map(p=>p.date+'='+p.weight)].join('|');
    if(lastGraph!==tag){lastGraph=tag;graph.replaceChildren(chart(points));}
    setsList.replaceChildren(...(e.sets.length?e.sets.map((a,i)=>M('p',(i+1)+'. '+a.kind+' · '+shownWeight(a.weight)+' × '+a.reps)): [M('p','Пока нет записей.','muted')]));
   }
   updateClock();
  }
  function close(){
   if(!isOpen)return false;
   isOpen=false;voiceHost.dispatchEvent(new Event("fitai-live-closed"));clearInterval(tickId);document.documentElement.classList.remove('e5l-open');
   if(openedNative){try{dialog.close();}catch{}}
   else{dialog.removeAttribute('open');dialog.hidden=true;}
   openedNative=false;lastDone=null;
   if(lastFocused?.isConnected)lastFocused.focus();
   return true;
  }
  voiceHost=M('div');
  function open(){
   if(isOpen)return true;
   const saved=get();
   if(!saved){
    begin([],'Тренировка LIVE');
    if(!get())return false;
   }else if(!q('gym')?.classList.contains('active'))show('gym');
   lastFocused=document.activeElement;const s=get();
   const sel=selectAnchor(),v=sel?.value;
   pos=activePos(s,Number.isInteger(s.eliteLive?.index)?s.eliteLive.index:v!==''&&v!=null?Number(v):0);
   focusId=s.id;lastDone=null;lastForm=null;
   refs??=build();workView.hidden=false;finishView.hidden=true;announce.textContent='';
   isOpen=true;document.documentElement.classList.add('e5l-open');
   if(typeof dialog.showModal==='function'){try{dialog.showModal();openedNative=true;}catch{}}
   if(!openedNative){dialog.setAttribute('open','');dialog.hidden=false;}
   draw();
   dialog.focus({preventScroll:true});tickId=setInterval(updateClock,350);
   return true;
  }
  openButton=B(get()?'Продолжить в LIVE':'Начать LIVE',open,'u-primary');card.append(openButton);
  function refresh(page){if(page==='gym'||!page)openButton.textContent=get()?'Продолжить в LIVE':'Начать LIVE';if(isOpen)draw();}
  return {open,close,refresh,saveSet,startRest,selection,voiceHost};
 }
 return {init,valid,entries,previous,summary,target,nextIndex,workCount};
});
