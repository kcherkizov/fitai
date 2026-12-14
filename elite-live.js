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
 const working=x=>detail(x)||(x?.kind==='Суперсет'&&typeof x.roundId==='string'&&legacy(x));
 const workCount=e=>types(e?.sets).filter(working).length;
 const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj??{},key);
 const allowedIndex=(s,n)=>Number.isInteger(n)&&n>=0&&n<types(s.exercises).length;
 const liveData=s=>s.eliteLive&&typeof s.eliteLive==='object'&&!Array.isArray(s.eliteLive)?s.eliteLive:{};
 function paired(s,i){
  const n=liveData(s).pairs?.[i];
  return allowedIndex(s,n)&&n!==i&&liveData(s).pairs?.[n]===i?n:null;
 }
 function group(s,i,j){
  if(!allowedIndex(s,i)||(j!==null&&(!allowedIndex(s,j)||i===j)))return false;
  const pairs={...liveData(s).pairs};
  for(const a of j===null?[i]:[i,j]){
   const b=paired(s,a);delete pairs[a];if(b!==null)delete pairs[b];
  }
  if(j!==null){pairs[i]=j;pairs[j]=i;}
  s.eliteLive={...liveData(s),pairs};return true;
 }
 function move(s,from,to){
  if(!allowedIndex(s,from)||!allowedIndex(s,to)||from===to)return false;
  const order=s.exercises.map((_,i)=>i);
  order.splice(to,0,order.splice(from,1)[0]);
  const index=new Map(order.map((old,n)=>[old,n]));
  const l=liveData(s), goals={},pairs={};
  for(const old of order){
   const n=index.get(old),g=l.goals?.[old],p=paired(s,old);
   if(Number.isInteger(g)&&finite(g,1,20))goals[n]=g;
   if(p!==null)pairs[n]=index.get(p);
  }
  const pending=l.pending&&{...l.pending,from:index.get(l.pending.from),to:index.get(l.pending.to)};
  s.exercises=order.map(i=>s.exercises[i]);
  s.eliteLive={...l,index:index.get(l.index)??to,orderRev:(Number.isInteger(l.orderRev)?l.orderRev+1:1),goals,pairs,pending:pending&&Number.isInteger(pending.from)&&Number.isInteger(pending.to)?pending:null};
  return true;
 }
 function stamp(s){
  const l=liveData(s);
  // Compare persisted active state including legacy changes; undo must never delete a different set.
  const text=JSON.stringify([s.id,s.exercises,s.restUntil,s.startedAt,s.pausedAt,s.elapsed,l.goals,l.pairs,l.pending]);
  let h=2166136261,g=16777619;for(let i=0;i<text.length;i++){h=Math.imul(h^text.charCodeAt(i),16777619);g=Math.imul(g^text.charCodeAt(i),1103515245);}
  return text.length+':'+(h>>>0)+':'+(g>>>0);
 }
 function beforeAction(s,label,op){
  const l=liveData(s),saved={};
  for(const k of ['index','goals','pairs','pending','firstAt'])if(own(l,k))saved[k]=l[k];
  return {label,op,live:saved,restUntil:s.restUntil,startedAt:s.startedAt,pausedAt:s.pausedAt,elapsed:s.elapsed};
 }
 function markAction(s,b){s.eliteLive={...liveData(s),undo:{...b,post:stamp(s)}};}
 function hasUndo(s){const u=liveData(s).undo;return u&&u.post===stamp(s)&&u.live&&u.op&&typeof u.label==='string';}
 function undoAction(s){
  if(!hasUndo(s))return false;
  const {live,restUntil,startedAt,pausedAt,elapsed,op}=s.eliteLive.undo;
  if(!finite(restUntil,0,9e15)||!finite(startedAt,0,9e15)||!(pausedAt===null||finite(pausedAt,0,9e15))||!finite(elapsed,0,864e7))return false;
  if(op.kind==='set'){
   if(!allowedIndex(s,op.index))return false;
   const ex=s.exercises[op.index];
   if(!Number.isInteger(op.length)||op.length<0||ex.sets.length!==op.length+1||ex.sets.at(-1)?.recordedAt!==op.at)return false;
   ex.sets.pop();
  }else if(op.kind==='add'){
   if(op.index!==s.exercises.length-1||!allowedIndex(s,op.index)||types(s.exercises[op.index].sets).length)return false;
   s.exercises.pop();
  }else if(op.kind==='move'){
   if(!move(s,op.to,op.from))return false;
  }else if(op.kind!=='state')return false;
  const l={...liveData(s)};
  for(const k of ['index','goals','pairs','pending','firstAt','undo'])delete l[k];
  for(const k of ['index','goals','pairs','pending','firstAt'])if(own(live,k))l[k]=live[k];
  s.eliteLive=l;s.restUntil=restUntil;s.startedAt=startedAt;s.pausedAt=pausedAt;s.elapsed=elapsed;return true;
 }
 function pendingFor(s){
  const p=liveData(s).pending;
  const ex=s.exercises[p?.from];
  const last=types(ex?.sets).at(-1);
  if(!p||!allowedIndex(s,p.from)||!allowedIndex(s,p.to)||!finite(p.at,1,9e15)||last?.recordedAt!==p.at)return null;
  if(p.kind==='pair'&&paired(s,p.from)===p.to&&p.from!==p.to&&last.kind==='Суперсет'&&typeof p.id==='string'&&last.roundId===p.id)return p;
  if(p.kind==='drop'&&p.from===p.to&&(working(last)||last.kind==='Дроп-сет'))return p;
  return null;
 }
 function addLiveSet(s,i,step,days,options){
  const e=s.exercises[i],t=options.now, restMs=options.restMs;
  if(!e||!step||s.pausedAt||e.sets.length>=maxSets)return {error:'Не удалось записать подход.'};
  const p=pendingFor(s), partner=paired(s,i), last=types(e.sets).at(-1);
  const wantsDrop=!!options.followDrop;
  if(p&&(p.to!==i||step.kind!==(p.kind==='pair'?'Суперсет':'Дроп-сет')))return {error:p.kind==='pair'?'Заверши вторую часть суперсета или закрой раунд.':'Запиши ступень дроп-сета или заверши серию.'};
  if(step.kind==='Дроп-сет'&&(!last||!(working(last)||last.kind==='Дроп-сет')||step.weight>=last.weight))return {error:'Дроп-сет требует предыдущего рабочего подхода и меньшего веса.'};
  if(step.kind==='Суперсет'&&(partner===null||(!p&&(s.exercises[partner].sets.length>=maxSets))))return {error:'Сначала свяжи два упражнения в суперсет. У обоих должно быть место для подхода.'};
  if(wantsDrop&&(step.kind==='Разминка'||(step.kind==='Суперсет'&&!p)||step.weight===0||e.sets.length>=maxSets-1))return {error:'После этого подхода нельзя открыть дроп-серию.'};
  const b=beforeAction(s,'запись подхода',{kind:'set',index:i,length:e.sets.length,at:t});
  const l=liveData(s);let next=i,pending=null,newRest=t+restMs;
  const record={...step,recordedAt:t};
  if(step.kind==='Суперсет'){
   const id=p?.id??(s.id+'-'+t+'-'+i+'-'+e.sets.length).slice(-100);
   record.roundId=id;
   if(!p){pending={kind:'pair',from:i,to:partner,id,at:t};next=partner;newRest=0;}
   else if(!wantsDrop)next=(workCount(e)+1<target(s,i,days)||workCount(s.exercises[p.from])<target(s,p.from,days))?p.from:i;
  }
  if(step.kind==='Дроп-сет')record.dropFromAt=finite(last.recordedAt,1,9e15)?last.recordedAt:null;
  e.sets.push(record);
  if(wantsDrop){pending={kind:'drop',from:i,to:i,at:t};next=i;newRest=0;}
  else if(step.kind==='Рабочий'&&options.advance)next=nextIndex(s,i,days);
  s.eliteLive={...l,index:next,pending,firstAt:l.firstAt??t};
  s.restUntil=newRest;markAction(s,b);
  return {next,pending,record};
 }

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
  const current=types(exercise?.sets).filter(working).at(-1);
  if(current)return {set:current,origin:'предыдущего рабочего подхода'};
  const past=history[0];
  return past?{set:past.last,origin:(past.detailed?'рабочего подхода':'краткой записи')+' за '+past.date}:null;
 }
 function summary(s,elapsed){
  const all=types(s.exercises).flatMap(e=>types(e?.sets));
  return {name:s.name,date:s.date,exercises:types(s.exercises).filter(e=>types(e?.sets).length).length,sets:all.length,working:all.filter(working).length,
   volume:all.filter(x=>x.kind!=='Разминка'&&legacy(x)).reduce((n,x)=>n+x.weight*x.reps,0),elapsed};
 }
 function init(ctx){
  const {M,B,title,row,field,q,db,state,change,shownWeight,show,tell,library,begin,finishSession,settings,activeElapsed,vibe}=ctx;
  const targetHost=q('ultra-gym');
  if(!targetHost)return null;
  const card=title(targetHost,'LIVE WORKOUT 2.0','Порядок упражнений, суперсеты, дроп-сеты и отмена последнего действия. Обычный редактор тренировки остаётся.');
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
   const pending=pendingFor(s);
   return {sessionId:s.id,exerciseIndex:i,name:s.exercises[i].name,orderRev:liveData(s).orderRev||0,
    ...(pending?.to===i?{kind:pending.kind==='pair'?'Суперсет':'Дроп-сет',pendingAt:pending.at}:{})};
  }
  function restDuration(){const n=Number(settings().rest);return (finite(n,15,600)?n:90)*1000;}
  function syncIndex(i){
   pos=activePos(get(),i);lastForm=null;
   const sel=selectAnchor();
   if(sel){sel.value=String(pos);sel.dispatchEvent(new Event('change'));}
  }
  function saveSet(raw){
   const info=selection(), step=valid(raw);
   if(!info)return showError('Начни тренировку и выбери упражнение.');
   if((raw?.sessionId!==undefined&&raw.sessionId!==info.sessionId)||(raw?.exerciseIndex!==undefined&&raw.exerciseIndex!==info.exerciseIndex)
      ||(raw?.name!==undefined&&raw.name!==info.name)||(raw?.orderRev!==undefined&&(raw.orderRev!==info.orderRev||raw.pendingAt!==info.pendingAt)))return showError('Упражнение или серия изменились. Повтори команду.');
   if(!step)return showError('Проверь вес, повторы и оценку усилия.');
   const s=get(),idx=info.exerciseIndex;
   if(s.pausedAt)return showError('Сначала возобнови тренировку.');
   if(s.exercises[idx].sets.length>=maxSets)return showError('В упражнении уже 100 подходов.');
   let result;
   const ok=change((u,d)=>{
    const a=u.active;if(!a||a.id!==s.id)return false;
    result=addLiveSet(a,idx,step,d.days,{now:Date.now(),restMs:restDuration(),advance:isOpen,followDrop:raw.followDrop===true});
    if(result.error)return false;
   });
   if(!ok)return showError(result?.error||'Подход не сохранён. Проверь место на устройстве.');
   if(typeof vibe==='function')vibe();
   if(isOpen){
    syncIndex(result.next);
    announce.textContent=result.pending?.kind==='pair'?'Первая часть суперсета записана. Теперь '+get()?.exercises[result.next]?.name+'; отсчёт ещё не начался.'
        :result.pending?'Ступень записана. Отметь следующий меньший вес или закончи серию.'
        :result.next===idx?'Подход сохранён.':'Подход сохранён · следующим будет '+get()?.exercises[result.next]?.name+'.';
    draw();
   }else tell('Подход сохранён.');
   return true;
  }
  function stateAction(s,label,fn){
   return change(u=>{const a=u.active;if(!a||a.id!==s.id)return false;
    const b=beforeAction(a,label,{kind:'state'});if(fn(a)===false)return false;markAction(a,b);});
  }
  function startRest(seconds,sessionId){
   const s=get();
   if(!s||(sessionId!=null&&s.id!==sessionId))return showError('Нет текущей тренировки для таймера.');
   if(!Number.isInteger(seconds)||!finite(seconds,5,600))return showError('Таймер принимает от 5 до 600 секунд.');
   if(!stateAction(s,'запуск таймера',a=>{a.restUntil=Date.now()+seconds*1000;}))return showError('Не удалось запустить таймер.');
   if(isOpen){announce.textContent='Отдых · '+seconds+' сек.';updateClock();}else tell('Таймер отдыха: '+seconds+' сек.');
   return true;
  }
  function changeIndex(n){
   const s=get();if(!s?.exercises.length)return;
   const i=activePos(s,n);
   if(pendingFor(s)?.to!==undefined&&pendingFor(s).to!==i)return showError('Закончи текущую серию, прежде чем выбрать другое упражнение.');
   syncIndex(i);
   // Save selected position without replacing undo; it is not itself a workout action.
   if(liveData(s).index!==i&&!change(u=>{if(u.active?.id!==s.id)return false;u.active.eliteLive={...liveData(u.active),index:i};},{quiet:true}))
      return showError('Позиция не сохранена. Можно продолжить тренировку.');
   draw();
  }
  function pause(){
   const s=get();if(!s)return;
   if(!stateAction(s,s.pausedAt?'возобновление тренировки':'пауза',a=>{
    if(a.pausedAt){a.pausedAt=null;a.startedAt=Date.now();}
    else{a.elapsed=activeElapsed(a);a.pausedAt=Date.now();}
   }))showError('Не удалось сохранить состояние.');
  }
  function reorder(from,to){
   const s=get();if(!s||pendingFor(s)||!allowedIndex(s,from)||!allowedIndex(s,to))return false;
   const old=pos;const order=s.exercises.map((_,i)=>i);order.splice(to,0,order.splice(from,1)[0]);
   const ok=change(u=>{const a=u.active;if(!a||a.id!==s.id)return false;
    const b=beforeAction(a,'порядок упражнений',{kind:'move',from,to});
    if(!move(a,from,to))return false;a.eliteLive.index=order.indexOf(old);markAction(a,b);
   });
   if(!ok)return showError('Не удалось переместить упражнение.');
   syncIndex(order.indexOf(old));draw();
   orderList?.querySelector('[data-move-index="'+to+'"]')?.focus({preventScroll:true});
   announce.textContent='Новое место: '+(to+1)+'.';return true;
  }
  function pairChange(){
   const s=get();if(!s||!allowedIndex(s,pos)||pendingFor(s))return showError('Сначала заверши открытую серию.');
   const j=pairPick.input.value===''?null:Number(pairPick.input.value);
   if(j!==null&&(!allowedIndex(s,j)||j===pos))return showError('Выбери другое упражнение.');
   if(j===paired(s,pos))return showError('Связь уже действует.');
   if(j!==null&&paired(s,j)!==null&&paired(s,j)!==pos&&!window.confirm('Разорвать предыдущую пару этого упражнения и создать новую?'))return;
   if(!stateAction(s,'настройка суперсета',a=>group(a,pos,j)))return showError('Не удалось сохранить суперсет.');
   lastForm=null;draw();announce.textContent=j===null?'Связь снята.':'Суперсет настроен: '+s.exercises[pos].name+' ↔ '+s.exercises[j].name+'.';
  }
  function closeSeries(){
   const s=get();if(!s||!pendingFor(s))return;
   if(!stateAction(s,'завершение серии',a=>{a.eliteLive={...liveData(a),pending:null};a.restUntil=Date.now()+restDuration();}))
      return showError('Не удалось завершить серию.');
   lastForm=null;draw();announce.textContent='Серия закрыта; отмеченные подходы не менялись. Таймер запущен.';
  }
  function undo(){
   const s=get();if(!s||!hasUndo(s))return showError('Нет действия для безопасной отмены.');
   const label=s.eliteLive.undo.label;
   if(!change(u=>u.active?.id===s.id&&undoAction(u.active)))return showError('Не удалось отменить действие.');
   syncIndex(liveData(get()).index??pos);
   announce.textContent='Отменено: '+label+'.';draw();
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
  let exercisePick,pickWrap,sortSelectFingerprint='',orderList,orderRef,orderFingerprint='',pairPick,pairRef,pairButton,pairHelp,pairFingerprint='',finishSeries,seriesStatus,dropToggle,undoBtn,fastRow;
  function steppers(input,label,step,min,max){
   const box=M('div',undefined,'e5l-stepper');
   const update=d=>{const v=Number.isFinite(input.node.valueAsNumber)?input.node.valueAsNumber:0;input.node.value=String(Math.round(Math.min(Number(input.node.max)||max,Math.max(min,v+d))*1000)/1000);};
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
   const heading=M('h2','LIVE WORKOUT 2.0');heading.id='elite-live-heading';
   const liveLabel=M('span','FITAI / ULTIMATE','e5l-kicker');
   const text=M('div');text.append(liveLabel,heading);
   const x=B('Выйти',close,'secondary');x.dataset.close='1';header.append(text,x);
   workView=M('div',undefined,'e5l-work');
   const clocks=M('div',undefined,'e5l-clocks'),restLabel=M('div',undefined,'e5l-timer');
   timer=M('p','—:—','e5l-elapsed');rest=M('output','—:—');rest.setAttribute('aria-label','Оставшееся время отдыха');
   restLabel.append(M('span','ОТДЫХ','e5l-kicker'),rest);
   const startLabel=B('Таймер отдыха',()=>startRest(Number(settings().rest)||90));
   const stopLabel=B('Пропустить',()=>{const s=get();if(s?.restUntil&&!stateAction(s,'пропуск отдыха',a=>{a.restUntil=0;}))showError('Не удалось остановить таймер.');});
   clocks.append(restLabel,row(startLabel,stopLabel));
   const meter=M('section',undefined,'e5l-card');
   moveName=M('h3','Упражнение');moveCaption=M('p','','e5l-caption');prevCaption=M('p','','e5l-caption');workStatus=M('progress');workStatus.setAttribute('aria-label','Рабочие подходы');
   goal=makeInput('e5l-goal','Цель подходов',3,1,20,'1');
   goal.node.addEventListener('change',()=>{
    const s=get(),n=goal.node.valueAsNumber;
    if(!s?.exercises[pos])return;
    if(!Number.isInteger(n)||!finite(n,1,20)){goal.node.value=target(s,pos,db().days);showError('Цель: от 1 до 20 рабочих подходов.');return;}
    if(!stateAction(s,'цель подходов',a=>{a.eliteLive={...liveData(a),goals:{...liveData(a).goals,[pos]:n}};}))showError('Не удалось сохранить цель.');
   });
   prevBtn=B('‹ Предыдущее',()=>changeIndex(pos-1));nextBtn=B('Следующее ›',()=>changeIndex(pos+1));
   meter.append(moveName,moveCaption,workStatus,prevCaption,goal.w,row(prevBtn,nextBtn));
   pickWrap=M('div',undefined,'e5l-card');exercisePick=field('Упражнение из библиотеки LIVE','select');
   const addMove=B('Добавить в LIVE',()=>{
    const s=get(),e=library()[Number(exercisePick.input.value)];
    if(!s||exercisePick.input.value===''||!e)return showError('Выбери упражнение.');
    if(s.exercises.length>=maxMoves)return showError('В тренировке уже 80 упражнений.');
    let next;
    if(change(u=>{if(u.active?.id!==s.id||u.active.exercises.length>=maxMoves||pendingFor(u.active))return false;
     const a=u.active;next=a.exercises.length;
     const b=beforeAction(a,'добавление упражнения',{kind:'add',index:next});
     a.exercises.push({name:e.name,muscle:e.muscle,equipment:e.equipment??'',note:'',sets:[]});a.eliteLive={...liveData(a),index:next};markAction(a,b);
    })){changeIndex(next);announce.textContent='Добавлено: '+e.name+'.';}else showError('Не удалось добавить упражнение. Заверши открытую серию, если она есть.');
   });
   pickWrap.append(exercisePick.l,addMove);
   orderRef=M('details',undefined,'e5l-card');orderRef.append(M('summary','Порядок упражнений'));
   orderList=M('ol',undefined,'e6l-order');orderRef.append(orderList);
   pairRef=M('details',undefined,'e5l-card');pairRef.append(M('summary','Связать упражнения в суперсет'));
   pairPick=field('Партнёр для суперсета','select');
   pairHelp=M('p','','e5l-caption');
   pairButton=B('Сохранить связь',pairChange);
   pairRef.append(M('p','Запиши два разных упражнения подряд. Таймер начнётся после второго; отметка «Суперсет» сохраняется в обоих подходах.','e5l-caption'),pairPick.l,pairButton,pairHelp);
   const seriesBanner=M('div',undefined,'e6l-series');
   seriesStatus=M('p','');finishSeries=B('Завершить серию',closeSeries);
   seriesBanner.append(seriesStatus,finishSeries);seriesBanner.hidden=true;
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
   dropToggle=field('Сразу продолжить дроп-сетом','checkbox');
   extra.append(kind.l,dropToggle.l,row(extraRpe.w,extraRir.w),extraNote.l);
   const updateDrop=()=>{dropToggle.input.disabled=kind.input.value==='Разминка'||(kind.input.value==='Суперсет'&&pendingFor(get()??{exercises:[]})?.kind!=='pair');};
   kind.input.addEventListener('change',()=>{updateDrop();if(dropToggle.input.disabled)dropToggle.input.checked=false;});
   const inputs=M('div',undefined,'e5l-inputs');inputs.append(steppers(weight,'вес',2.5,0,unit()==='фн'?11023:5000),steppers(reps,'число повторов',1,1,1000));
   fastRow=M('div',undefined,'e6l-fast');
   for(const n of [6,8,10,12,15]){
    const b=B(String(n),()=>{reps.node.value=String(n);});b.setAttribute('aria-label',n+' повторов');fastRow.append(b);
   }
   form.append(extra,inputs,fastRow);
   form.addEventListener('submit',e=>{
    e.preventDefault();
    const untouched=weight.node.value&&weight.node.value===weight.node.dataset.prefill;
    saveSet({weight:untouched?Number(weight.node.dataset.realKg):toKg(weight.node.valueAsNumber),reps:reps.node.valueAsNumber,kind:kind.input.value,followDrop:!dropToggle.input.disabled&&dropToggle.input.checked,rpe:extraRpe.node.value?extraRpe.node.valueAsNumber:null,rir:extraRir.node.value?extraRir.node.valueAsNumber:null,note:extraNote.input.value});
   });
   submit=M('button','Записать подход LIVE','u-primary');submit.type='submit';submit.setAttribute('form',form.id);
   pauseBtn=B('Пауза LIVE',pause);
   const finish=B('Завершить LIVE',()=>{
    const s=get();if(!s)return;
    const result={...summary(s,activeElapsed(s)),exercisesList:types(s.exercises).filter(x=>types(x.sets).length),finishedAt:Date.now()};if(!result.sets)return showError('Сначала запиши хотя бы один подход.');
    if(!window.confirm(pendingFor(s)?'Серия не закончена. Сохранить только отмеченные подходы и завершить тренировку?':'Завершить и записать тренировку в дневник?'))return;
    if(finishSession()===true){lastDone=result;draw();}
   });
   voiceHost.classList.add('e5l-voice');
   announce=M('p','','e5l-status');announce.setAttribute('role','status');
   undoBtn=B('Отменить действие',undo);
   dock.append(form,submit,voiceHost,row(pauseBtn,undoBtn,finish));
   pane.append(timer,clocks,seriesBanner,meter,orderRef,pickWrap,pairRef,history,series);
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
   return {meter,history,series,seriesBanner,updateDrop};
  }
  let refs;
  const when=ms=>finite(ms,1,8.64e15)?new Date(ms).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'';
  function setText(a,i){
   return [(i+1)+'. '+a.kind,shownWeight(a.weight)+' × '+a.reps,a.rpe==null?'':'RPE '+a.rpe,a.rir==null?'':'RIR '+a.rir,when(a.recordedAt),a.note].filter(Boolean).join(' · ');
  }
  function showFinish(done){
   workView.hidden=true;finishView.hidden=false;
   const badge=M('span','✓','e5l-badge');badge.setAttribute('aria-hidden','true');
   const cells=M('div',undefined,'e5l-summary-grid');
   for(const [label,value] of [['Время',clock(done.elapsed)],['Упражнения',done.exercises],['Рабочие подходы',done.working+' / '+done.sets],['Объём с весом',shownWeight(done.volume)]]){
    const c=M('div');c.append(M('span',label),M('strong',value));cells.append(c);
   }
   const detailsList=M('div',undefined,'e6l-result');
   for(const e of done.exercisesList){
    const sec=M('details',undefined,'e5l-card');sec.append(M('summary',e.name+' · '+e.sets.length+' подх.'));
    sec.addEventListener('toggle',()=>{if(sec.open&&sec.children.length===1){const data=M('div');data.append(...e.sets.map((a,i)=>M('p',setText(a,i))));sec.append(data);}});
    detailsList.append(sec);
   }
   finishView.replaceChildren(badge,M('h2','Тренировка сохранена'),M('p',done.name+' · '+done.date+' · '+when(done.finishedAt),'e5l-caption'),cells,detailsList,
    M('p','Объём — сумма внешнего веса × повторы, без разминки. Подходы с собственным весом в объём не входят.','e5l-caption'),
    B('Готово',close,'u-primary'));
   finishView.querySelector('button').focus();
  }
  function draw(){
   if(!isOpen||!refs)return;
   if(lastDone){if(finishView.hidden)showFinish(lastDone);return;}
   const s=get();
   if(!s){submit.disabled=true;pauseBtn.disabled=true;undoBtn.disabled=true;refs.meter.hidden=true;refs.history.hidden=true;refs.series.hidden=true;refs.seriesBanner.hidden=true;orderRef.hidden=true;pairRef.hidden=true;pickWrap.hidden=true;showError('Нет активной тренировки. Запусти её на вкладке «Зал».');return;}
   if(focusId!==s.id){focusId=s.id;pos=activePos(s,s.eliteLive?.index);lastForm=null;lastGraph=null;}
   const pending=pendingFor(s);
   pos=activePos(s,pending?.to??pos);
   const e=s.exercises[pos];
   refs.meter.hidden=!e;refs.history.hidden=!e;refs.series.hidden=!e;pickWrap.hidden=!!pending;orderRef.hidden=!e;pairRef.hidden=!e||s.exercises.length<2;
   refs.seriesBanner.hidden=!pending;finishSeries.disabled=!pending;
   if(pending)
    seriesStatus.textContent=pending.kind==='pair'?'Суперсет: '+s.exercises[pending.from].name+' ✓ → '+s.exercises[pending.to].name
      :'Дроп-сет: следующий вес меньше '+shownWeight(s.exercises[pending.from].sets.at(-1).weight)+'.';
   undoBtn.disabled=!hasUndo(s);
   if(!undoBtn.disabled)undoBtn.setAttribute('aria-label','Отменить действие: '+s.eliteLive.undo.label);else undoBtn.removeAttribute('aria-label');
   const lib=library(), sig=lib.map(x=>[x.name,x.muscle]).join('\u0000');
   if(sig!==sortSelectFingerprint||!exercisePick.input.options.length){
    sortSelectFingerprint=sig;exercisePick.input.replaceChildren(new Option('Выбрать упражнение',''),...lib.map((x,i)=>new Option(x.name+(x.muscle?' · '+x.muscle:''),i)));
   }
   submit.disabled=!e||!!s.pausedAt||e.sets.length>=maxSets;
   pauseBtn.disabled=false;pauseBtn.textContent=s.pausedAt?'Продолжить LIVE':'Пауза LIVE';
   [...dock.querySelectorAll('input,select')].forEach(n=>{if(n.closest('form#e5l-set-form'))n.disabled=!e||!!s.pausedAt;});
   if(!e){
    fastRow.querySelectorAll('button').forEach(b=>b.disabled=true);
    lastForm=null;updateClock();return;
   }
   const planned=target(s,pos,db().days),work=workCount(e);
   moveName.textContent=e.name;
   moveCaption.textContent=(pos+1)+' / '+s.exercises.length+' · '+e.muscle+' · '+work+' / '+planned+' рабочих'+(work>=planned?' · цель выполнена':'');
   goal.node.value=String(planned);workStatus.max=planned;workStatus.value=Math.min(work,planned);
   prevBtn.disabled=!!pending||pos===0;nextBtn.disabled=!!pending||pos>=s.exercises.length-1;
   pairButton.disabled=!!pending;
   const orderTag=JSON.stringify([s.id,s.exercises.map(x=>[x.name,x.muscle,x.sets.length]),liveData(s).pairs,pos,!!pending]);
   if(orderFingerprint!==orderTag){
    orderFingerprint=orderTag;
    orderList.replaceChildren(...s.exercises.map((x,i)=>{
     const li=M('li'),select=B((i+1)+'. '+x.name,()=>changeIndex(i));
     select.classList.add('e6l-select-move');select.setAttribute('aria-current',i===pos?'true':'false');select.disabled=!!pending;
     select.dataset.moveIndex=String(i);
     const up=B('↑',()=>reorder(i,i-1)),down=B('↓',()=>reorder(i,i+1));
     up.setAttribute('aria-label','Поднять '+x.name);down.setAttribute('aria-label','Опустить '+x.name);
     up.disabled=i===0||!!pending;down.disabled=i===s.exercises.length-1||!!pending;
     li.append(select,up,down);return li;
    }));
   }
   const partner=paired(s,pos);
   const pairTag=JSON.stringify([s.id,pos,partner,s.exercises.map(x=>x.name)]);
   if(pairFingerprint!==pairTag){
    pairFingerprint=pairTag;
    pairPick.input.replaceChildren(new Option('Без пары',''),...s.exercises.flatMap((x,i)=>i===pos?[]:[new Option((i+1)+'. '+x.name,i)]));
    pairPick.input.value=partner===null?'':String(partner);
   }
   pairHelp.textContent=partner===null?'Пара ещё не выбрана.':'В паре: '+s.exercises[partner].name+'. Для первого подхода выбери тип «Суперсет».';
   const formStamp=[s.id,pos,unit(),e.sets.length,e.sets.at(-1)?.weight,e.sets.at(-1)?.reps,pending?.kind,pending?.at,partner,liveData(s).orderRev].join('|');
   if(lastForm!==formStamp){
    lastForm=formStamp;const points=entries(db().days,e,s.date),old=previous(e,points);
    prevCaption.textContent=old?'Подстановка из '+old.origin+': '+shownWeight(old.set.weight)+' × '+old.set.reps+'.':'Рабочий вес ещё не записан. Введи актуальный вес и повторы.';
    reps.node.value=pending?.kind==='drop'?'':old?.set.reps??'';
    weight.w.firstChild.nodeValue='Вес, '+unit();weight.node.max=unit()==='фн'?11023.2:5000;
    weight.node.value=old&&pending?.kind!=='drop'?Math.round(display(old.set.weight)*100)/100:'';
    weight.node.dataset.prefill=weight.node.value;weight.node.dataset.realKg=String(old?.set.weight??'');
    kind.input.value=pending?.kind==='pair'?'Суперсет':pending?.kind==='drop'?'Дроп-сет':'Рабочий';
    dropToggle.input.checked=false;extraRpe.node.value='';extraRir.node.value='';extraNote.input.value='';
    const tag=[s.id,pos,unit(),...points.map(p=>p.date+'='+p.weight)].join('|');
    if(lastGraph!==tag){lastGraph=tag;graph.replaceChildren(chart(points));}
    setsList.replaceChildren(...(e.sets.length?e.sets.map((a,i)=>M('p',setText(a,i))): [M('p','Пока нет записей.','muted')]));
   }
   kind.input.disabled=!!pending||!!s.pausedAt;
   refs.updateDrop();if(s.pausedAt)dropToggle.input.disabled=true;
   fastRow.querySelectorAll('button').forEach(b=>b.disabled=!!s.pausedAt);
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
 return {init,valid,entries,previous,summary,target,nextIndex,workCount,paired,group,move,addLiveSet,hasUndo,undoAction,pendingFor};
});
