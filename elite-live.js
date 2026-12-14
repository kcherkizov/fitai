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
 const cents=(x,max)=>finite(x,0,max)&&Math.abs(x*100-Math.round(x*100))<1e-6?Math.round(x*100):null;
 function parsePlates(text){
  if(typeof text!=='string'||text.length>500)return null;
  const rows=text.split(/[;\n]+/).map(x=>x.trim()).filter(Boolean);
  if(rows.length>16)return null;
  const found=new Map();
  for(const row of rows){
   const m=/^(\d{1,3}(?:[.,]\d{1,2})?)\s*[xх×*]\s*(\d{1,2})$/iu.exec(row);
   if(!m)return null;
   const weight=Number(m[1].replace(',','.')),count=Number(m[2]),n=cents(weight,500);
   if(!n||count<1||count+(found.get(n)||0)>50)return null;
   found.set(n,count+(found.get(n)||0));
  }
  return [...found].map(([n,pairs])=>({weight:n/100,pairs}));
 }
 function plates(target,bar,inventory){
  const goal=cents(target,11023.2),bare=cents(bar,11023.2);
  if(goal===null||bare===null||bare>goal||!Array.isArray(inventory)||inventory.length>16)return null;
  const joined=new Map();
  for(const item of inventory){
   const mass=cents(item?.weight,500), count=item?.pairs;
   if(!mass||!Number.isInteger(count)||count<1||count+(joined.get(mass)||0)>50)return null;
   joined.set(mass,count+(joined.get(mass)||0));
  }
  const items=[...joined].sort((a,b)=>b[0]-a[0]);
  const gcd=(x,y)=>y?gcd(y,x%y):x;
  const scale=items.reduce((a,[x])=>gcd(a,x),0)||1;
  const cap=Math.min(Math.floor((goal-bare)/(2*scale)),items.reduce((n,[x,c])=>n+x/scale*c,0));
  const inf=32767;
  let prev=new Int16Array(cap+1);prev.fill(inf);prev[0]=0;
  const history=[],queue=new Int32Array(cap+1);
  // Bounded knapsack. One sliding minimum per residue class gives the
  // fewest plates at each reachable symmetric weight without exponential search.
  for(const [mass,maxPairs] of items){
   const w=mass/scale,next=new Int16Array(cap+1),take=new Uint8Array(cap+1);next.fill(inf);
   for(let r=0;r<w&&r<=cap;r++){
    let tail=0, head=0;
    for(let i=0,v=r;v<=cap;i++,v+=w){
     while(head<tail&&queue[head]<i-maxPairs)head++;
     const score=prev[v]-i;
     if(prev[v]!==inf){
      while(tail>head&&prev[r+w*queue[tail-1]]-queue[tail-1]>=score)tail--;
      queue[tail++]=i;
     }
     if(head<tail){const k=i-queue[head];next[v]=prev[v-k*w]+k;take[v]=k;}
    }
   }
   history.push(take);prev=next;
  }
  let reached=cap;while(reached>0&&prev[reached]===inf)reached--;
  const actual=bare+2*reached*scale, plan=[];
  for(let i=items.length-1;i>=0;i--){
   const [mass]=items[i],n=history[i][reached];
   if(n){plan.push({weight:mass/100,perSide:n});reached-=n*mass/scale;}
  }
  return {total:actual/100,gap:(goal-actual)/100,exact:goal===actual,perSide:plan.reverse()};
 }
 const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj??{},key);
 const allowedIndex=(s,n)=>Number.isInteger(n)&&n>=0&&n<types(s.exercises).length;
 const liveData=s=>s?.eliteLive&&typeof s.eliteLive==='object'&&!Array.isArray(s.eliteLive)?s.eliteLive:{};
 const skipped=(s,i)=>liveData(s).skipped?.[i]===true;
 const validRest=s=>Number.isInteger(s)&&finite(s,5,600);
 function exerciseRest(s,i,fallback){
  const value=liveData(s).rests?.[i];
  return validRest(value)?value:validRest(fallback)?fallback:90;
 }
 function setExerciseRest(s,i,seconds){
  if(!allowedIndex(s,i)||!(seconds===null||validRest(seconds)))return false;
  const rests={...liveData(s).rests};if(seconds===null)delete rests[i];else rests[i]=seconds;
  s.eliteLive={...liveData(s),rests};return true;
 }
 function paired(s,i){
  const n=liveData(s).pairs?.[i];
  return allowedIndex(s,n)&&n!==i&&liveData(s).pairs?.[n]===i?n:null;
 }
 function group(s,i,j){
  if(!allowedIndex(s,i)||skipped(s,i)||(j!==null&&(!allowedIndex(s,j)||skipped(s,j)||i===j)))return false;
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
  const l=liveData(s), goals={},pairs={},rests={},halted={};
  for(const old of order){
   const n=index.get(old),g=l.goals?.[old],p=paired(s,old);
   if(Number.isInteger(g)&&finite(g,1,20))goals[n]=g;
   if(p!==null)pairs[n]=index.get(p);
   if(validRest(l.rests?.[old]))rests[n]=l.rests[old];
   if(skipped(s,old))halted[n]=true;
  }
  const pending=l.pending&&{...l.pending,from:index.get(l.pending.from),to:index.get(l.pending.to)};
  s.exercises=order.map(i=>s.exercises[i]);
  s.eliteLive={...l,index:index.get(l.index)??to,orderRev:(Number.isInteger(l.orderRev)?l.orderRev+1:1),goals,pairs,rests,skipped:halted,pending:pending&&Number.isInteger(pending.from)&&Number.isInteger(pending.to)?pending:null};
  return true;
 }
 const snapKeys=['index','goals','pairs','rests','skipped','pending','firstAt'];
 function stamp(s){
  const l=liveData(s);
  // Compare persisted active state including legacy changes; undo must never delete a different set.
  const text=JSON.stringify([s.id,s.exercises,s.restUntil,s.startedAt,s.pausedAt,s.elapsed,l.goals,l.pairs,l.rests,l.skipped,l.pending]);
  let h=2166136261,g=16777619;for(let i=0;i<text.length;i++){h=Math.imul(h^text.charCodeAt(i),16777619);g=Math.imul(g^text.charCodeAt(i),1103515245);}
  return text.length+':'+(h>>>0)+':'+(g>>>0);
 }
 function beforeAction(s,label,op){
  const l=liveData(s),saved={};
  for(const k of snapKeys)if(own(l,k))saved[k]=l[k];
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
  }else if(op.kind==='replace'){
   if(!allowedIndex(s,op.index)||types(s.exercises[op.index].sets).length||
      !op.original||!nameOK(op.original.name,100)||!nameOK(op.original.muscle,40)||
      !nameOK(op.original.equipment??'',70,true)||!nameOK(op.original.note??'',220,true)||
      !Array.isArray(op.original.sets)||op.original.sets.length)return false;
   s.exercises[op.index]=op.original;s.eliteLive={...liveData(s),orderRev:nextRev(s)};
  }else if(op.kind==='split'){
   if(!allowedIndex(s,op.index)||types(s.exercises[op.index].sets).length)return false;
   const end=s.exercises.length-1;
   if(op.index!==end&&!move(s,op.index,end))return false;
   s.exercises.pop();s.eliteLive={...liveData(s),orderRev:nextRev(s)};
  }else if(op.kind!=='state')return false;
  const l={...liveData(s)};
  for(const k of [...snapKeys,'undo'])delete l[k];
  for(const k of snapKeys)if(own(live,k))l[k]=live[k];
  s.eliteLive=l;s.restUntil=restUntil;s.startedAt=startedAt;s.pausedAt=pausedAt;s.elapsed=elapsed;return true;
 }
 const nextRev=s=>Number.isSafeInteger(liveData(s).orderRev)?liveData(s).orderRev+1:1;
 const nameOK=(x,max,empty=false)=>typeof x==='string'&&x.length<=max&&(empty||!!x.trim());
 function substitute(s,i,candidate,days){
  if(!allowedIndex(s,i)||pendingFor(s)||skipped(s,i))return {error:'Заверши текущую серию и выбери незаменённое упражнение.'};
  const original=s.exercises[i], l=liveData(s);
  if(paired(s,i)!==null)return {error:'Сними связь суперсета перед заменой.'};
  if(!nameOK(candidate?.name,100)||!nameOK(candidate?.muscle,40)||!nameOK(candidate?.equipment??'',70,true)||
     key(original.muscle)!==key(candidate.muscle)||same(original,candidate)||s.exercises.some(e=>same(e,candidate)))
     return {error:'Нужен другой аналог из той же группы, которого ещё нет в тренировке.'};
  const sets=types(original.sets),rest=l.rests?.[i],remaining=target(s,i,days)-workCount(original);
  if(sets.length&&remaining<=0)return {error:'Цель уже выполнена. Для дополнительного упражнения используй «Добавить в LIVE».'};
  if(sets.length&&s.exercises.length>=maxMoves)return {error:'В тренировке уже 80 упражнений. Записанные подходы не менялись.'};
  const replacement={name:candidate.name,muscle:candidate.muscle,equipment:candidate.equipment??'',note:'',sets:[]};
  if(!sets.length){
   const b=beforeAction(s,'замена упражнения',{kind:'replace',index:i,original});
   s.exercises[i]=replacement;s.eliteLive={...l,index:i,orderRev:nextRev(s)};markAction(s,b);
   return {index:i,split:false};
  }
  const next=i+1,b=beforeAction(s,'замена упражнения',{kind:'split',index:next});
  s.exercises.push(replacement);
  if(next!==s.exercises.length-1)move(s,s.exercises.length-1,next);
  const fresh=liveData(s);
  s.eliteLive={...fresh,index:next,orderRev:nextRev(s),goals:{...fresh.goals,[next]:remaining},skipped:{...fresh.skipped,[i]:true}};
  if(validRest(rest))setExerciseRest(s,next,rest);
  markAction(s,b);return {index:next,split:true};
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
  const e=s.exercises[i],t=options.now, restMs=exerciseRest(s,i,options.restMs/1000)*1000;
  if(!e||!step||skipped(s,i)||s.pausedAt||e.sets.length>=maxSets)return {error:skipped(s,i)?'Это упражнение заменено. Его подходы сохранены; продолжи на замене.':'Не удалось записать подход.'};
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
  if(newRest>0)record.restSeconds=restMs/1000;
  s.restUntil=newRest;markAction(s,b);
  return {next,pending,record};
 }

 function nextIndex(s,i,days){
  if(s.exercises.length<2||workCount(s.exercises[i])<target(s,i,days))return i;
  for(let n=i+1;n<s.exercises.length;n++)if(!skipped(s,n)&&workCount(s.exercises[n])<target(s,n,days))return n;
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
  const card=title(targetHost,'LIVE WORKOUT · ATHLETE','Отдых по упражнениям, расчёт дисков и замены без удаления подходов. Суперсеты, дроп-сеты и отмена остались.');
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
   const p=pendingFor(s),at=p.kind==='pair'?p.from:p.to;
   if(!stateAction(s,'завершение серии',a=>{a.eliteLive={...liveData(a),pending:null};a.restUntil=Date.now()+exerciseRest(a,at,restDuration()/1000)*1000;}))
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
  function replaceMove(){
   const s=get(),i=pos,v=replacePick.input.value;
   if(!s||v==='')return showError('Выбери замену из этой мышечной группы.');
   const candidate=library()[Number(v)];
   const hasSets=types(s.exercises[i]?.sets).length>0;
   if(hasSets&&!window.confirm('Оставить записанные подходы у исходного упражнения и перенести невыполненную цель на замену?'))return;
   let result;
   const ok=change((u,d)=>{if(u.active?.id!==s.id)return false;
    result=substitute(u.active,i,candidate,d.days);if(result.error)return false;
   });
   if(!ok)return showError(result?.error||'Не удалось сохранить замену.');
   syncIndex(result.index);draw();
   announce.textContent=result.split?'Исходные подходы сохранены. Остальные запиши на замене.':'Упражнение заменено. Дневник не менялся.';
  }
  function putRest(raw){
   const s=get(),i=pos;
   if(!s||!allowedIndex(s,i)||skipped(s,i))return false;
   if(!(raw===null||validRest(raw)))return showError('Отдых на упражнение: целое число от 5 до 600 секунд.');
   if(!stateAction(s,'отдых упражнения',a=>setExerciseRest(a,i,raw)))return showError('Не удалось сохранить отдых.');
   announce.textContent=raw===null?'Вернули общий отдых.':'Отдых между подходами: '+raw+' сек. Уже запущенный таймер не изменён.';
   draw();return true;
  }
  const plateLabel=x=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(x)+' '+unit();
  function updatePlates(){
   const inventory=parsePlates(plateInventory.input.value), n=plateTarget.node.valueAsNumber, b=plateBar.node.valueAsNumber;
   const result=inventory&&plates(n,b,inventory);
   plateOutput.replaceChildren();
   if(!result){
    plateOutput.textContent=inventory?'Введи массу грифа и цель (не ниже грифа), до двух знаков после запятой.':'Введи пары в формате «20 × 2; 2,5 × 1». Не смешивай килограммы и фунты.';
    return;
   }
   plateOutput.append(M('strong',(result.exact?'Ровно ':'Ближайший вес снизу: ')+plateLabel(result.total)));
   if(!result.exact)plateOutput.append(M('p','До цели не хватает '+plateLabel(result.gap)+'.','e5l-caption'));
   plateOutput.append(M('p',result.perSide.length?'На каждую сторону: '+result.perSide.map(x=>x.perSide+' × '+plateLabel(x.weight)).join(' + ')+'.':'Только гриф, без дисков.','e5l-caption'));
   const forExercise=selection();
   if(forExercise)plateOutput.append(B('Подставить рассчитанный вес',()=>{
    const sel=selection();
    if(!sel||JSON.stringify(sel)!==JSON.stringify(forExercise)||get()?.pausedAt||skipped(get(),sel.exerciseIndex))return showError('Упражнение или серия изменились. Пересчитай вес.');
    const kg=toKg(result.total);
    if(!finite(kg,0,5000))return showError('Вес выходит за пределы формы.');
    weight.node.value=String(result.total);weight.node.dataset.prefill='';
    announce.textContent='Вес подставлен в форму. Подход ещё не записан.';
   }));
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
  let restField,restHint,restReset,restFingerprint='',startLabel,replaceRef,replacePick,replaceHint,replaceAction,replaceFingerprint='';
  let plateRef,plateTarget,plateBar,plateInventory,plateOutput,plateUnit='';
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
   const heading=M('h2','LIVE WORKOUT · ATHLETE');heading.id='elite-live-heading';
   const liveLabel=M('span','FITAI / MASTER','e5l-kicker');
   const text=M('div');text.append(liveLabel,heading);
   const x=B('Выйти',close,'secondary');x.dataset.close='1';header.append(text,x);
   workView=M('div',undefined,'e5l-work');
   const clocks=M('div',undefined,'e5l-clocks'),restLabel=M('div',undefined,'e5l-timer');
   timer=M('p','—:—','e5l-elapsed');rest=M('output','—:—');rest.setAttribute('aria-label','Оставшееся время отдыха');
   restLabel.append(M('span','ОТДЫХ','e5l-kicker'),rest);
   startLabel=B('Таймер отдыха',()=>startRest(exerciseRest(get(),pos,restDuration()/1000)));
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
   const restAdjust=M('details',undefined,'e10l-adjust');restAdjust.append(M('summary','Отдых этого упражнения'));
   restField=makeInput('e10l-rest','Отдых, секунд',null,5,600,'1');
   restField.node.addEventListener('change',()=>{
    const raw=restField.node.value===''?null:restField.node.valueAsNumber;
    if(!putRest(raw)){const s=get();restField.node.value=liveData(s).rests?.[pos]??'';}
   });
   restReset=B('Вернуть общий отдых',()=>putRest(null));
   restHint=M('p','','e5l-caption');
   restAdjust.append(restField.w,restReset,restHint);
   meter.append(moveName,moveCaption,workStatus,prevCaption,goal.w,row(prevBtn,nextBtn),restAdjust);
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
   replaceRef=M('details',undefined,'e5l-card');replaceRef.append(M('summary','Замена упражнения'));
   replacePick=field('Аналог упражнения','select');replaceHint=M('p','','e5l-caption');replaceAction=B('Заменить упражнение',replaceMove);
   replaceRef.append(replaceHint,replacePick.l,replaceAction);
   plateRef=M('details',undefined,'e5l-card');plateRef.append(M('summary','Калькулятор штанги'));
   plateTarget=makeInput('e10l-target','Целевой вес',null,0,5000,'.01');plateBar=makeInput('e10l-bar','Масса грифа',null,0,5000,'.01');
   plateInventory=field('Диски в наличии, по парам','textarea',{placeholder:'20 × 2; 2,5 × 1',maxLength:500,rows:2});
   plateOutput=M('div',undefined,'e10l-plates-output');plateOutput.setAttribute('role','status');
   for(const input of [plateTarget.node,plateBar.node,plateInventory.input])input.addEventListener('input',()=>plateOutput.replaceChildren());
   plateRef.append(M('p','Указывай вес одного диска и число одинаковых пар. Два диска в паре кладутся по одному с каждой стороны. Массу замков учти в массе грифа.','e5l-caption'),row(plateTarget.w,plateBar.w),plateInventory.l,
    row(B('Взять цель из подхода',()=>{
     if(weight.node.value){plateTarget.node.value=weight.node.value;plateOutput.replaceChildren();}
     else showError('Вес в форме подхода пока не задан.');
    }),B('Рассчитать диски',updatePlates)),plateOutput);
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
   pane.append(timer,clocks,seriesBanner,meter,orderRef,pickWrap,pairRef,replaceRef,plateRef,history,series);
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
   return [(i+1)+'. '+a.kind,shownWeight(a.weight)+' × '+a.reps,a.rpe==null?'':'RPE '+a.rpe,a.rir==null?'':'RIR '+a.rir,when(a.recordedAt),validRest(a.restSeconds)?'отдых '+a.restSeconds+' с':'',a.note].filter(Boolean).join(' · ');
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
   if(!s){submit.disabled=true;pauseBtn.disabled=true;undoBtn.disabled=true;refs.meter.hidden=true;refs.history.hidden=true;refs.series.hidden=true;refs.seriesBanner.hidden=true;orderRef.hidden=true;pairRef.hidden=true;replaceRef.hidden=true;pickWrap.hidden=true;showError('Нет активной тренировки. Запусти её на вкладке «Зал».');return;}
   if(focusId!==s.id){focusId=s.id;pos=activePos(s,s.eliteLive?.index);lastForm=null;lastGraph=null;}
   const pending=pendingFor(s);
   pos=activePos(s,pending?.to??pos);
   const e=s.exercises[pos];
   const replaced=skipped(s,pos);
   refs.meter.hidden=!e;refs.history.hidden=!e;refs.series.hidden=!e;pickWrap.hidden=!!pending;orderRef.hidden=!e;pairRef.hidden=!e||replaced||s.exercises.length<2;replaceRef.hidden=!e||replaced;
   refs.seriesBanner.hidden=!pending;finishSeries.disabled=!pending;
   if(pending)
    seriesStatus.textContent=pending.kind==='pair'?'Суперсет: '+s.exercises[pending.from].name+' ✓ → '+s.exercises[pending.to].name
      :'Дроп-сет: следующий вес меньше '+shownWeight(s.exercises[pending.from].sets.at(-1).weight)+'.';
   undoBtn.disabled=!hasUndo(s);
   if(!undoBtn.disabled)undoBtn.setAttribute('aria-label','Отменить действие: '+s.eliteLive.undo.label);else undoBtn.removeAttribute('aria-label');
   const lib=library(), sig=JSON.stringify(lib.map(x=>[x.name,x.muscle,x.equipment]));
   if(sig!==sortSelectFingerprint||!exercisePick.input.options.length){
    sortSelectFingerprint=sig;exercisePick.input.replaceChildren(new Option('Выбрать упражнение',''),...lib.map((x,i)=>new Option(x.name+(x.muscle?' · '+x.muscle:''),i)));
   }
   submit.disabled=!e||replaced||!!s.pausedAt||e.sets.length>=maxSets;
   pauseBtn.disabled=false;pauseBtn.textContent=s.pausedAt?'Продолжить LIVE':'Пауза LIVE';
   [...dock.querySelectorAll('input,select')].forEach(n=>{if(n.closest('form#e5l-set-form'))n.disabled=!e||replaced||!!s.pausedAt;});
   if(plateUnit!==unit()){
    const switching=!!plateUnit;plateUnit=unit();
    for(const [input,text] of [[plateTarget,'Целевой вес'],[plateBar,'Масса грифа']]){
     input.w.firstChild.nodeValue=text+', '+plateUnit;input.node.max=plateUnit==='фн'?11023.2:5000;
     if(switching)input.node.value='';
    }
    if(switching){plateInventory.input.value='';plateOutput.replaceChildren();}
   }
   if(!e){
    fastRow.querySelectorAll('button').forEach(b=>b.disabled=true);
    lastForm=null;updateClock();return;
   }
   const planned=target(s,pos,db().days),work=workCount(e);
   moveName.textContent=e.name;
   moveCaption.textContent=(pos+1)+' / '+s.exercises.length+' · '+e.muscle+' · '+work+' / '+planned+' рабочих'+(replaced?' · заменено, подходы сохранены':work>=planned?' · цель выполнена':'');
   goal.node.value=String(planned);workStatus.max=planned;workStatus.value=Math.min(work,planned);
   goal.node.disabled=replaced;
   const rest=liveData(s).rests?.[pos], configured=exerciseRest(s,pos,restDuration()/1000);
   const restTag=JSON.stringify([s.id,pos,rest]);
   if(restFingerprint!==restTag){restFingerprint=restTag;restField.node.value=validRest(rest)?String(rest):'';}
   restField.node.placeholder=String(configured);restField.node.disabled=replaced;restReset.disabled=replaced||!validRest(rest);
   restHint.textContent=(validRest(rest)?'На упражнение: ':'Общее время: ')+configured+' сек. У суперсета отдых берётся у второго упражнения.';
   startLabel.title='Запустить отдых на '+configured+' сек.';
   prevBtn.disabled=!!pending||pos===0;nextBtn.disabled=!!pending||pos>=s.exercises.length-1;
   pairButton.disabled=!!pending;
   const orderTag=JSON.stringify([s.id,s.exercises.map(x=>[x.name,x.muscle,x.sets.length]),liveData(s).pairs,liveData(s).skipped,pos,!!pending]);
   if(orderFingerprint!==orderTag){
    orderFingerprint=orderTag;
    orderList.replaceChildren(...s.exercises.map((x,i)=>{
     const li=M('li'),select=B((i+1)+'. '+x.name+(skipped(s,i)?' · заменено':''),()=>changeIndex(i));
     select.classList.add('e6l-select-move');select.setAttribute('aria-current',i===pos?'true':'false');select.disabled=!!pending;
     select.dataset.moveIndex=String(i);
     const up=B('↑',()=>reorder(i,i-1)),down=B('↓',()=>reorder(i,i+1));
     up.setAttribute('aria-label','Поднять '+x.name);down.setAttribute('aria-label','Опустить '+x.name);
     up.disabled=i===0||!!pending;down.disabled=i===s.exercises.length-1||!!pending;
     li.append(select,up,down);return li;
    }));
   }
   const partner=paired(s,pos);
   const pairTag=JSON.stringify([s.id,pos,partner,liveData(s).skipped,s.exercises.map(x=>x.name)]);
   if(pairFingerprint!==pairTag){
    pairFingerprint=pairTag;
    pairPick.input.replaceChildren(new Option('Без пары',''),...s.exercises.flatMap((x,i)=>i===pos||skipped(s,i)?[]:[new Option((i+1)+'. '+x.name,i)]));
    pairPick.input.value=partner===null?'':String(partner);
   }
   pairHelp.textContent=partner===null?'Пара ещё не выбрана.':'В паре: '+s.exercises[partner].name+'. Для первого подхода выбери тип «Суперсет».';
   const replaceTag=JSON.stringify([s.id,pos,sig,s.exercises.map(x=>[x.name,x.muscle])]);
   if(replaceFingerprint!==replaceTag){
    replaceFingerprint=replaceTag;
    replacePick.input.replaceChildren(new Option('Выбрать аналог',''),...lib.flatMap((x,i)=>key(x.muscle)!==key(e.muscle)||s.exercises.some(y=>same(y,x))?[]:
       [new Option(x.name+(x.equipment?' · '+x.equipment:''),i)]));
   }
   replaceAction.disabled=!!pending||partner!==null||work>=planned||replacePick.input.options.length<=1;
   replaceHint.textContent=pending?'Сначала заверши открытую серию.':partner!==null?'Сначала сними связь суперсета.':work>=planned?'Цель уже выполнена; новое упражнение можно добавить отдельно.':
    replacePick.input.options.length<=1?'Другого упражнения из этой группы в библиотеке нет.':
    e.sets.length?'Записанные подходы останутся у исходного упражнения; '+(planned-work)+' оставшихся рабочих подх. перейдут на замену.':
    'Замена возможна внутри той же мышечной группы. Группа не гарантирует одинаковую технику или нагрузку.';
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
   kind.input.disabled=!!pending||replaced||!!s.pausedAt;
   refs.updateDrop();if(s.pausedAt||replaced)dropToggle.input.disabled=true;
   fastRow.querySelectorAll('button').forEach(b=>b.disabled=!!s.pausedAt||replaced);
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
 return {init,valid,entries,previous,summary,target,nextIndex,workCount,paired,group,move,addLiveSet,hasUndo,undoAction,pendingFor,plates,parsePlates,exerciseRest,setExerciseRest,substitute};
});
