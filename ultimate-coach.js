(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.initUltimateCoach=api.init;})(globalThis,()=>{
'use strict';
const arr=x=>Array.isArray(x)?x:[];
const key=x=>String(x??'').trim().normalize('NFKC').toLowerCase().replace(/ё/g,'е');
const validDate=d=>{if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const n=new Date(d+'T00:00:00Z');return Number.isFinite(+n)&&n.toISOString().slice(0,10)===d;};
const shift=(d,i)=>new Date(Date.parse(d+'T00:00:00Z')+86400000*i).toISOString().slice(0,10);
const known=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
function canMove(days,rest,from,to,now){
 return validDate(from)&&validDate(to)&&from<now&&to>=now&&!rest?.[to]&&arr(days[from]?.gymPlan).length>0&&!arr(days[from]?.gym).length&&!arr(days[to]?.gym).length&&!arr(days[to]?.gymPlan).length;
}
function plateau(rows,now){
 const logged=new Map();
 for(const r of rows){
  if(r.d>now||r.d<shift(now,-42))continue;
  const ss=arr(r.strict).filter(s=>known(s.weight,.01,5000)&&known(s.reps,1,15)&&((s.rir!=null&&s.rir<=4)||(s.rir==null&&s.rpe>=6)));
  if(ss.length!==arr(r.strict).length||!ss.length)continue;
  const w=Math.max(...ss.map(s=>s.weight));const reps=Math.max(...ss.filter(s=>s.weight===w).map(s=>s.reps));
  if(!logged.has(r.d))logged.set(r.d,{d:r.d,w,reps});else logged.set(r.d,null);
 }
 const series=[...logged.values()].filter(Boolean).sort((a,b)=>a.d.localeCompare(b.d)).slice(-4);
 if(series.length<4||series[0].d>shift(series.at(-1).d,-14)||series.at(-1).d<shift(now,-10))return null;
 const first=series[0], wins=series.slice(1).some(x=>(x.w>=first.w&&x.reps>=first.reps)&&(x.w>first.w||x.reps>first.reps));
 // Only report a stable, comparable workload; falling performance is not a plateau.
 if(wins||!series.every(x=>x.w===first.w&&x.reps===first.reps))return null;
 return {sessions:series.length,from:first.d,to:series.at(-1).d,w:first.w,reps:first.reps};
}
const choose=(item,library,gear)=>library.filter(e=>e.muscle===item.muscle&&key(e.name)!==key(item.name)&&gear.includes(e.equipment));
function draft({days,rest,start,count,minutes,library,gear,model,history,asOf}){
 if(!validDate(start)||!Number.isInteger(count)||!known(count,1,4)||!Number.isInteger(minutes)||!known(minutes,20,90)||!gear.length)return [];
 const available=library.filter(e=>gear.includes(e.equipment)&&!['Кардио','Растяжка','Всё тело','Все тело'].includes(e.muscle));
 const byGroup=new Map();
 for(const e of available){const a=byGroup.get(e.muscle)||[];a.push(e);byGroup.set(e.muscle,a);}
 const rank=[...byGroup.keys()].sort((a,b)=>{
  const n=x=>(history.groups.get(key(x))||[]).filter(r=>r.d>=shift(asOf,-6)).reduce((acc,r)=>acc+r.work.length,0);
  return n(a)-n(b)||a.localeCompare(b);
 });
 const per=Math.min(rank.length,Math.max(1,Math.min(5,Math.floor((minutes-8)/8))));
 const recentUnlogged=Array.from({length:7},(_,i)=>days[shift(asOf,i-7)]).some(v=>arr(v?.gymPlan).length&&!arr(v?.gym).length);
 let others=0;const out=[];
 for(let i=0;i<7;i++){
  const d=shift(start,i), v=days[d]||{};
  if(rest[d]||arr(v.gym).length||arr(v.gymPlan).length){out.push({d,skip:true});continue;}
  const neighbor=[shift(d,-1),shift(d,1)].some(k=>arr(days[k]?.gymPlan).length||arr(days[k]?.gym).length);
  if(neighbor||out.some(p=>p.work&&p.d===shift(d,-1))||others>=count||!per){out.push({d,rest:true});continue;}
  const work=[],why=[];
  for(let j=0;j<per;j++){
   const g=rank[(others*per+j)%rank.length], opts=byGroup.get(g);
   const prefer=opts.find(e=>history.exercises.has(key(e.name)+'\0'+key(e.muscle)));
   const e=prefer||opts[0], h=history.exercises.get(key(e.name)+'\0'+key(e.muscle))||[];
   const rc=model.recs.find(r=>key(r.name)===key(e.name)&&key(r.muscle)===key(e.muscle));
   const stall=plateau(h,asOf), gentle=!!model.light||rc?.action==='ease'||recentUnlogged&&others===0;
   const confident=rc&&['weight','hold','reps'].includes(rc.action)&&!gentle;
   const reps=rc?.lo||8, weight=confident?rc.weight:0;
   const note=gentle?(model.light?.reason||(rc?.action==='ease'?'Свежая нагрузка или усталость: не повышать вес.':'В прошедшую неделю есть план без записи. Если тренировка действительно была пропущена, не компенсируй её дополнительным объёмом; проверь нагрузку вручную.')):rc?.action==='weight'?'Два сопоставимых дня и запас: пробный вес после проверки.':rc?.action==='reps'?'Два сопоставимых дня: можно попробовать больше повторов.':stall?'Четыре одинаковых результата: возможное плато; менять одно условие за раз.':rc?'Есть история веса; повышения не рекомендовано.':'Нет сопоставимых подходов: вес не определён, 0 служит полем для ручного выбора.';
   work.push({name:e.name,muscle:e.muscle,sets:gentle?1:2,reps,weight,note});
   why.push({note, alternatives:choose(e,library,gear).slice(0,4)});
  }
  out.push({d,work,why,estimate:8+work.length*8});others++;
 }
 return out;
}
function init(ctx){
 const {M,B,details,row,field,q,db,state,change,needDay,dateSel,today,effectiveGoals,library,show,tell}=ctx;
 const I=window.FitIntelligence;
 const pane=details(q('ultra-gym'),'AI COACH 2.0 · адаптивный план');
 const start=field('Начало недели тренера','date',{value:today()});
 const amount=field('Тренировок за неделю','number',{min:1,max:4,value:3,step:1});
 const length=field('Лимит тренировки, мин','number',{min:20,max:90,value:40,step:5});
 const includeRest=field('Запланировать дни отдыха','checkbox'), meals=field('Добавить меню из моих рецептов','checkbox');
 const gear=[...new Set(library().map(x=>x.equipment).filter(Boolean))].map(g=>[g,field(g,'checkbox')]);
 const out=M('div',undefined,'u6-plan-output');out.setAttribute('aria-live','polite');
 let pending=null;
 function build(){
  const s=state(), d=db(), at=today();
  if(!validDate(start.input.value)||start.input.value<at){tell('Выбери сегодня или будущую дату.');return;}
  const equip=gear.filter(([,a])=>a.input.checked).map(([v])=>v);
  const h=I.workoutIndex(d.days,at), model=I.coach(h,s.recovery||{},s.settings?.intel);
  const entries=draft({days:d.days,rest:s.restDays||{},start:start.input.value,count:amount.input.valueAsNumber,minutes:length.input.valueAsNumber,library:library(),gear:equip,model,history:h,asOf:at});
  if(!entries.length){tell('Проверь длительность, число тренировок и выбери оборудование.');return;}
  let menu=null;
  if(meals.input.checked){
   menu=I.menu(s.recipes||[],s.settings?.intel,start.input.value,k=>{
    const added=entries.some(x=>x.d===k&&x.work);
    return effectiveGoals(added?{...d.days[k],gymPlan:[{}]}:d.days[k]||{});
   },['Завтрак','Обед','Ужин']);
  }
  pending={entries,menu,rest:includeRest.input.checked};
  draw();
 }
 function draw(){
  if(!pending){out.replaceChildren();return;}
  const {entries,menu,rest}=pending;
  const summary=arr(entries).map(e=>{
   const line=M('div',undefined,'u6-plan-day');
   line.append(M('strong',e.d+' · '+(e.skip?'существующая запись, без изменений':e.rest?(rest?'запланировать отдых':'без тренировки'):'около '+e.estimate+' мин')));
   for(const [i,w] of (e.work||[]).entries()){
    const explanation=e.why[i];
    line.append(M('p',w.name+' · '+w.sets+' × '+w.reps+(w.weight?' · '+w.weight+' кг':'')),M('small',explanation.note,'muted'));
    if(explanation.alternatives.length){
     const sel=field('Замена для '+w.name,'select',{options:[['','Оставить'],...explanation.alternatives.map((x,j)=>[String(j),x.name])]});
     line.append(sel.l);sel.input.onchange=()=>{
      if(sel.input.value==='')return;
      const ex=explanation.alternatives[Number(sel.input.value)];if(!ex)return;
      e.work[i]={...w,name:ex.name,muscle:ex.muscle,weight:0,note:'Замена под оборудование. Вес подбирается вручную.'};
      e.why[i]={note:e.work[i].note,alternatives:[]};draw();
     };
    }
   }
   const food=menu?.find(x=>x.date===e.d);
   if(food)line.append(M('p','Меню: '+food.entries.map(x=>x.recipe.name).join(' · '),'muted'));
   return line;
  });
  out.replaceChildren(...summary);
  if(meals.input.checked&&!menu)out.append(M('p','Сохранённых рецептов недостаточно для меню; план тренировок можно добавить отдельно.','muted'));
  out.append(B('Подтвердить и добавить план',()=>{
   if(!pending)return;
   let changes=0;
   if(change((u,next)=>{
    const at=today();u.restDays ||= {};
    for(const e of entries){
     if(e.d<at)continue;
     const day=next.days[e.d]||{};
     if(e.work&&!u.restDays[e.d]&&!arr(day.gym).length&&!arr(day.gymPlan).length){needDay(next,e.d).gymPlan=e.work.map(x=>({...x}));changes++;}
     else if(e.rest&&rest&&!u.restDays[e.d]&&!arr(day.gym).length&&!arr(day.gymPlan).length){u.restDays[e.d]=true;changes++;}
    }
    for(const e of menu||[])if(e.date>=at&&!arr(next.days[e.date]?.foodPlan).length){
     needDay(next,e.date).foodPlan=e.entries.flatMap(r=>r.recipe.items.map(f=>({...f,meal:r.meal})));changes++;
    }
    return !!changes;
   })){pending=null;draw();tell('План добавлен. Старые записи не изменились.');}
   else if(!changes)tell('Подходящих пустых дат нет.');
  },'u-primary'));
 }
 pane.b.append(M('p','Подсказки строятся по дневнику, а не языковой моделью. Длительность — оценка с запасом на разминку и паузы. Не используй план через боль.','muted'),
  row(start.l,amount.l,length.l),M('h4','Доступное оборудование'),row(...gear.map(([,e])=>e.l)),includeRest.l,meals.l,B('Собрать черновик недели',build,'u-primary'),out);
 for(const f of [start,amount,length,includeRest,meals,...gear.map(v=>v[1])])f.input.addEventListener('change',()=>{pending=null;draw()});
 const cal=details(q('ultra-progress'),'SMART CALENDAR · расписание');
 const period=field('Вид расписания','select',{options:[['week','Неделя'],['month','Месяц']]});
 const picked=field('Дата календаря','date',{value:today()});
 const listing=M('div',undefined,'u6-calendar');
 const info=M('p','','muted');info.setAttribute('role','status');
 const old=field('Пропущенная дата тренировки','date'), next=field('Куда перенести','date',{value:today()});
 function calendar(){
  if(!cal.d.open||!validDate(picked.input.value))return;
  const sel=picked.input.value, d=db().days, at=today(), u=state();
  const first=period.input.value==='week'?I.monday(sel):sel.slice(0,7)+'-01';
  const n=period.input.value==='week'?7:new Date(Date.UTC(+sel.slice(0,4),+sel.slice(5,7),0)).getUTCDate();
  const end=shift(first,n-1), records=new Set(), maxima=new Map();
  for(const date of Object.keys(d).sort()){
   if(date>end||date>at)break;
   for(const e of arr(d[date].gym)){
    const max=Array.isArray(e.setDetails)?e.setDetails.reduce((v,s)=>s.kind!=='Разминка'&&known(s.weight,0,5000)?Math.max(v,s.weight):v,0):known(e.weight,0,5000)?e.weight:0;
    const k=key(e.name)+'\0'+key(e.muscle);
    if(max>(maxima.get(k)||0)){maxima.set(k,max);if(date>=first)records.add(date);}
   }
  }
  let workouts=0,done=0,foodPlan=0,foodDone=0,missed=0;
  listing.replaceChildren(...Array.from({length:n},(_,i)=>{
   const date=shift(first,i), x=d[date]||{};
   const planned=arr(x.gymPlan).length, actual=arr(x.gym).length, f=arr(x.foodPlan).length, eaten=arr(x.food).length;
   const move=planned&&!actual&&date<at;
   workouts+=!!planned;done+=!!actual;foodPlan+=!!f;foodDone+=!!eaten;missed+=!!move;
   const tags=[planned?'план зала: '+planned:'',actual?'зал: '+actual:'',move?'план без записи':'',f?'план еды: '+f:'',eaten?'еда: '+eaten:'',u.restDays?.[date]?'отдых':'',u.measures?.[date]?'замеры':'',records.has(date)?'рекорд веса':''].filter(Boolean);
   const item=M('article',undefined,'u6-plan-day');
   const btn=B(date,()=>{q('day').value=date;show('home');});
   if(date===at)btn.setAttribute('aria-current','date');
   item.append(btn,M('p',tags.join(' · ')||'Нет записей','muted'));
   if(move)item.append(B('Выбрать для переноса',()=>{old.input.value=date;next.input.focus();}));
   return item;
  }));
  info.textContent='Дни: зал запланирован '+workouts+', записан '+done+', старых планов без записи '+missed+'; питание запланировано '+foodPlan+', записано '+foodDone+'.';
 }
 const setRest=B('Отметить отдых на выбранную дату',()=>{
  const date=picked.input.value;if(!validDate(date))return;
  if(!change((u,next)=>{if(arr(next.days[date]?.gym).length||arr(next.days[date]?.gymPlan).length){tell('На эту дату уже записана или запланирована тренировка.');return false;}u.restDays ||= {};u.restDays[date]=true;}))return;
  tell('День отдыха отмечен.');
 });
 cal.b.append(row(period.l,picked.l),info,listing,setRest,
 M('h4','Перенос тренировки без фактической записи'),row(old.l,next.l),
 B('Перенести с подтверждением',()=>{
  const a=old.input.value,b=next.input.value,at=today();
  if(!canMove(db().days,state().restDays,a,b,at)){tell('Выбери прошедший день с планом без записи и свободную дату без отдыха.');return;}
  if(!confirm('Перенести только план с '+a+' на '+b+'? Записанные тренировки и питание не меняются.'))return;
  if(change((u,data)=>{
   if(!canMove(data.days,u.restDays,a,b,today()))return false;
   needDay(data,b).gymPlan=data.days[a].gymPlan;
   delete data.days[a].gymPlan;
  })){old.input.value='';picked.input.value=b;calendar();tell('План перенесён.');}
 }));
 for(const f of [period,picked])f.input.addEventListener('change',calendar);
 cal.d.addEventListener('toggle',calendar);
 return {refresh(page){if(page==='progress')calendar();}};
}
return {init,canMove,plateau,draft,choose};
});
