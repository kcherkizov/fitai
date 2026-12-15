/* FitAI PRO 10.0.1 ATHLETE — additive local features; legacy fitai_v1 remains canonical. */
(()=>{'use strict';
const q=id=>document.getElementById(id);
const ver='10.0.1', DAY=86400000, num=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
const fmt=x=>num.format(x);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const vals=(a)=>Array.isArray(a)?a:[];
const number=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);
const today=()=>localDate();
const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const key=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru').replace(/ё/gu,'е');
const fresh=()=>({version:1,settings:{theme:'dark',rest:90,haptics:true,unit:'kg',goals:{},reminders:{}},foods:[],recipes:[],exercises:[],favoriteExercises:[],templates:[],measures:{},recovery:{},waterLog:{},restDays:{},sessions:[],active:null});
const state=()=>object(db.ultra)?db.ultra:fresh();
const settings=()=>({...fresh().settings,...state().settings});
const M=(tag,t,cl)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=String(t);if(cl)e.className=cl;return e};
function B(t,fn,cl='secondary'){const b=M('button',t,cl);b.type='button';b.addEventListener('click',fn);return b}
function title(root,s,muted){const c=M('div',undefined,'card u-card');c.append(M('h3',s));if(muted)c.append(M('p',muted,'muted'));root.append(c);return c}
function details(root,s,open=false){const d=M('details',undefined,'card u-card u-details');d.open=open;d.append(M('summary',s));const b=M('div',undefined,'u-detail-inner');d.append(b);root.append(d);return {d,b}}
function row(...children){const d=M('div',undefined,'u-row');d.append(...children);return d}
function line(a,b){return row(M('span',a),M('strong',b))}
function listInto(host,items,empty){host.replaceChildren(...(items.length?items:[M('p',empty,'muted')]));}
function field(name,type='text',opts={}){const l=M('label',name,'u-field');const input=M(type==='select'?'select':type==='textarea'?'textarea':'input');if(type!=='select'&&type!=='textarea')input.type=type;input.setAttribute('aria-label',name);if(opts.options)for(const opt of opts.options){const [v,t]=Array.isArray(opt)?opt:[opt,opt];input.add(new Option(t,v))}for(const [k,v] of Object.entries(opts))if(k!=='options') input[k]=v;l.append(input);return {l,input}}
function panelRef(root,id){const out=M('p','','muted');out.id=id;out.setAttribute('role','status');root.append(out);return out}
const U={};let intelligence;const elite=[];const homeDateFormat=new Intl.DateTimeFormat('ru-RU',{dateStyle:'full',timeZone:'UTC'});
function tell(s){if(U.toast){U.toast.textContent=s;U.toast.hidden=false;clearTimeout(U.toastTimer);U.toastTimer=setTimeout(()=>U.toast.hidden=true,3200)}}
function vibe(){if(settings().haptics&&typeof navigator.vibrate==='function')navigator.vibrate(12)}
function safeWrite(next){const r=commitFitDiary(next);if(!r.ok){tell(reportDiaryWrite(r.reason));return false;}q('fitStorageNote').hidden=true;return true}
function change(fn,{quiet=false}={}){
  const next=JSON.parse(JSON.stringify(db));
  if(!object(next.ultra))next.ultra=fresh();
  if(fn(next.ultra,next)===false)return false;
  if(!safeWrite(next))return false;
  // Preserve object identity used by the legacy editor on unrelated saves.
  for(const d of new Set([diaryEdits.food?.date,diaryEdits.gym?.date].filter(Boolean))){
   if(next.days?.[d]&&db.days?.[d]&&JSON.stringify(next.days[d])===JSON.stringify(db.days[d]))next.days[d]=db.days[d];
  }
  db=next;
  if(!quiet)render();
  return true;
}
function dateSel(){return diaryDate()}
function needDay(d,date=dateSel()){return d.days[date]||(d.days[date]={food:[],gym:[],water:0,weight:null})}
function avg(list){return list.length?list.reduce((a,b)=>a+b,0)/list.length:null}
function boundStr(v,n=200){return typeof v==='string'&&v.length<=n}
function validSet(x){return object(x)&&Number.isInteger(x.reps)&&number(x.reps,1,1000)&&number(x.weight,0,5000)&&['Рабочий','Разминка','Дроп-сет','Суперсет'].includes(x.kind)&&number(x.rpe??0,0,10)&&number(x.rir??0,0,20)&&boundStr(x.tag??'',50)&&boundStr(x.note??'',220)}
function validExercise(x){return object(x)&&boundStr(x.name,100)&&x.name.trim()&&boundStr(x.muscle,40)&&boundStr(x.equipment??'',70)&&boundStr(x.note??'',220)}
function validFood(x){return object(x)&&boundStr(x.name,160)&&x.name.trim()&&number(x.grams,1,10000)&&['k','p','f','c'].every(f=>number(x[f],0,100000))&&['fiber','sugar','salt'].every(f=>x[f]===undefined||number(x[f],0,10000))&&boundStr(x.source??'',85)}
function validateBackup(data){
  if (Object.entries(data.days||{}).some(([,d])=>[...vals(d.gym),...vals(d.gymPlan)].some(e=>e.setDetails!==undefined&&(!Array.isArray(e.setDetails)||e.setDetails.length>100||!e.setDetails.every(validSet)))))return false;
  if(data.ultra===undefined)return true;
  const x=data.ultra;if(!object(x)||x.version!==1||!object(x.settings))return false;
  const arr=(k,n,fn)=>Array.isArray(x[k])&&x[k].length<=n&&x[k].every(fn);
  const rec=(k,n,fn)=>object(x[k])&&Object.keys(x[k]).length<=n&&Object.entries(x[k]).every(([d,v])=>dateOk(d)&&fn(v));
  const sf=z=>object(z)&&typeof z.id==='string'&&dateOk(z.date)&&number(z.startedAt,0,9e15)&&number(z.elapsed,0,10*DAY)&&
    (z.pausedAt===null||number(z.pausedAt,0,9e15))&&number(z.restUntil,0,9e15)&&Array.isArray(z.exercises)&&z.exercises.length<=150&&z.exercises.every(e=>validExercise(e)&&Array.isArray(e.sets)&&e.sets.length<=100&&e.sets.every(validSet));
  const cfg=x.settings;const goalOk=g=>object(g)&&['k','p','f','c'].every(k=>number(g[k],k==='k'?1200:1,k==='k'?7000:900));
  return (!cfg.theme||['dark','light','auto','oled'].includes(cfg.theme))&&(!cfg.unit||['kg','lb'].includes(cfg.unit))&&number(cfg.rest??90,15,600)&&
    (cfg.goals===undefined||object(cfg.goals)&&Object.keys(cfg.goals).every(k=>['gym','rest'].includes(k)&&goalOk(cfg.goals[k])))&&
    (cfg.reminders===undefined||object(cfg.reminders)&&Object.values(cfg.reminders).every(v=>v===''||/^([01]\d|2[0-3]):[0-5]\d$/.test(v)))&&
    arr('foods',1000,f=>validFood(f)&&boundStr(f.id,110)&&typeof f.favorite==='boolean')&&
    arr('recipes',300,r=>object(r)&&boundStr(r.id,110)&&boundStr(r.name,100)&&Array.isArray(r.items)&&r.items.length<=100&&r.items.every(validFood))&&
    arr('exercises',300,validExercise)&&arr('favoriteExercises',500,z=>boundStr(z,150))&&
    arr('templates',300,t=>object(t)&&boundStr(t.id,110)&&boundStr(t.name,100)&&Array.isArray(t.exercises)&&t.exercises.length<=80&&t.exercises.every(e=>validExercise(e)&&(!e.sets||Array.isArray(e.sets)&&e.sets.length<=100&&e.sets.every(validSet))))&&
    rec('measures',5000,v=>object(v)&&Object.entries(v).every(([k,n])=>measureFields.some(([a])=>k===a)&&number(n,0.1,k==='fat'?100:500)))&&
    rec('recovery',5000,v=>object(v)&&number(v.sleep,0,24)&&['quality','energy','fatigue','soreness','mood','ready'].every(k=>Number.isInteger(v[k])&&number(v[k],1,5)))&&
    rec('waterLog',5000,v=>Array.isArray(v)&&v.length<=250&&v.every(z=>object(z)&&number(z.ml,1,5000)&&boundStr(z.at,40)))&&
    (x.restDays===undefined||rec('restDays',5000,v=>v===true))&&
    arr('sessions',5000,z=>object(z)&&dateOk(z.date)&&number(z.elapsed,0,10*DAY)&&boundStr(z.id,110)&&boundStr(z.name,100))&&
    (x.active===null||sf(x.active));
}
const measureFields=[['waist','Талия'],['chest','Грудь'],['biceps','Бицепс'],['forearm','Предплечье'],['thigh','Бедро'],['calf','Голень'],['neck','Шея'],['hips','Бёдра'],['fat','Жир (если известен)']];
const baseExercise=[
['Жим лёжа','Грудь','Штанга','Грудь и трицепс','Опускай штангу подконтрольно, держи стопы на полу.','Не отбивай гриф от груди; при тяжёлых подходах используй страховку.'],
['Жим гантелей','Грудь','Гантели','Грудь и передние дельты','Опускай гантели ровно, не теряя положения лопаток.','Не форсируй глубину, если плечам некомфортно.'],
['Отжимания','Грудь','Свой вес','Грудь и трицепс','Держи корпус ровным; регулируй сложность высотой опоры.','Не проваливай поясницу и не делай движение через боль.'],
['Тяга гантели','Спина','Гантели','Широчайшие и бицепс','Тяни локоть к тазу, не разворачивая корпус.','Не раскачивайся и не тяни рывком.'],
['Вертикальная тяга','Спина','Тренажёр','Широчайшие и бицепс','Тяни рукоять к верхней части груди, контролируй возврат.','Не заводи рукоять за голову.'],
['Подтягивания','Спина','Турник','Широчайшие и бицепс','Начни движение лопатками, поднимайся без рывков.','Подбирай посильную амплитуду.'],
['Приседания','Ноги','Свой вес','Квадрицепсы и ягодицы','Опускайся подконтрольно с полной опорой стопы.','Не форсируй глубину и не своди колени.'],
['Жим ногами','Ноги','Тренажёр','Квадрицепсы и ягодицы','Держи таз на опоре, сгибай ноги в удобной амплитуде.','Не отрывай поясницу и не защёлкивай колени.'],
['Выпады назад','Ягодицы','Свой вес','Ягодицы и квадрицепсы','Шагни назад и опустись, сохраняя устойчивость.','Уменьши амплитуду, если теряешь баланс.'],
['Ягодичный мост','Ягодицы','Свой вес','Ягодицы и задняя поверхность бедра','Подними таз, не переразгибая поясницу.','Не переноси нагрузку на шею.'],
['Румынская тяга','Ноги','Гантели','Задняя поверхность бедра и ягодицы','Отводи таз назад, держи гантели рядом с ногами.','Не округляй спину и не опускай вес рывком.'],
['Жим вверх','Плечи','Гантели','Дельты и трицепс','Выжимай гантели вверх без избыточного прогиба.','Не поднимай вес через дискомфорт плеча.'],
['Разведения в стороны','Плечи','Гантели','Средние дельты','Поднимай руки плавно в комфортной амплитуде.','Не раскачивай корпус.'],
['Сгибание рук','Бицепс','Гантели','Бицепс и предплечья','Сохраняй локти близко к телу.','Не подбрасывай вес.'],
['Разгибание на блоке','Трицепс','Тренажёр','Трицепс','Выпрямляй руки, удерживая локти у корпуса.','Не прогибай спину и не дави плечами.'],
['Фермерская прогулка','Предплечья','Гантели','Хват и мышцы корпуса','Иди коротким ровным шагом, держи плечи спокойно.','Не бери вес, который не можешь контролировать.'],
['Планка','Пресс','Свой вес','Мышцы корпуса и плечи','Удерживай корпус ровным, дыши спокойно.','Закончи подход, если теряешь нейтральное положение спины.'],
['Скручивания','Пресс','Свой вес','Прямые мышцы живота','Плавно приподнимай лопатки.','Не тяни голову руками.'],
['Ходьба','Кардио','Свой вес','Ноги, общая выносливость','Подбери комфортный темп.','Не продолжай при плохом самочувствии.'],
['Велотренажёр','Кардио','Тренажёр','Ноги, общая выносливость','Настрой высоту сиденья, крути педали ровно.','Не повышай нагрузку резко.'],
['Мягкая растяжка задней поверхности бедра','Растяжка','Свой вес','Задняя поверхность бедра','Удерживай комфортное натяжение без рывков.','Не растягивайся через боль.']
].map(([name,muscle,equipment,note,technique,care])=>({name,muscle,equipment,note,technique,care}));
const muscleList=[...new Set(baseExercise.map(x=>x.muscle))];
const gearList=['Свой вес','Гантели','Штанга','Тренажёр','Турник','Резинки','Другое'];
const library=()=>[...baseExercise,...vals(state().exercises)];
function activeElapsed(s){return s.elapsed+(s.pausedAt?0:Math.max(0,Date.now()-s.startedAt))}
const displayTimer=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const toKg=n=>settings().unit==='lb'?n/2.20462262:n;
const shownWeight=kg=>fmt(settings().unit==='lb'?kg*2.20462262:kg)+' '+(settings().unit==='lb'?'фн':'кг');
function begin(list=[],name='Тренировка'){
  if(state().active){show('gym');tell('Сначала закончи или сохрани текущую тренировку.');return}
  if(!change(x=>{x.active={id:id(),date:dateSel(),name:String(name).slice(0,100),startedAt:Date.now(),elapsed:0,pausedAt:null,restUntil:0,exercises:list.map(e=>({name:e.name,muscle:e.muscle,equipment:e.equipment??'',note:e.note??'',sets:[]}))}}))return;
  show('gym');
}
function sessionCard(root){
  const c=title(root,'Тренировка','Подходы сохраняются на устройстве после каждого изменения.');
  U.sessionEmpty=row(B('Начать тренировку',()=>begin(),'u-primary'),B('Повторить прошлую',()=>{
     const dates=Object.keys(db.days).filter(d=>d<dateSel()&&vals(db.days[d].gym).length).sort();
     const day=db.days[dates.at(-1)];
     if(!day){tell('В дневнике пока нет предыдущей тренировки.');return}
     const items=[...new Map(day.gym.map(x=>[key(x.name),x])).values()].filter(validExercise).slice(0,80);
     if(!items.length){tell('Не удалось найти упражнения в прошлой записи.');return}
     begin(items,'Повтор тренировки');
  }));
  U.sessionActive=M('div');
  U.sessionCaption=M('p','','muted');
  U.clock=M('output','00:00','u-clock');U.restClock=M('output','—','u-clock');
  U.sessionAdd=field('Упражнение из библиотеки','select');const sel=U.sessionAdd.input;
  const note=field('Заметка к упражнению','text',{maxLength:220});
  U.activeExercise=field('Упражнение для подхода','select');const chosen=U.activeExercise.input;
  U.sessionPrev=M('p','','muted');
  const reps=field('Повторы','number',{min:1,max:1000,step:'1',value:'10',required:true});
  U.weightField=field('Вес, кг','number',{min:0,max:5000,step:'any',value:'0',required:true});const weight=U.weightField;
  const kind=field('Тип подхода','select',{options:['Рабочий','Разминка','Дроп-сет','Суперсет']});
  const group=field('Метка группы (A, B…)','text',{maxLength:50});
  const rpe=field('RPE (по желанию)','number',{min:1,max:10,step:'0.5'});
  const rir=field('RIR (по желанию)','number',{min:0,max:20,step:'1'});
  const setNote=field('Заметка к подходу','text',{maxLength:220});
  const form=M('form');
  const submit=M('button','Записать подход','u-primary');submit.type='submit';
  form.append(row(chosen.parentNode),U.sessionPrev,row(reps.l,weight.l,kind.l),row(rpe.l,rir.l,group.l),setNote.l,submit);
  U.lastSets=M('div');U.sessionPause=B('Пауза',()=>change(x=>{
     const s=x.active;if(!s)return false;
     if(s.pausedAt){s.pausedAt=null;s.startedAt=Date.now()}else{s.elapsed=activeElapsed(s);s.pausedAt=Date.now()}
  }));
  U.sessionActive.append(U.sessionCaption,row(U.clock,U.restClock),row(U.sessionPause,B('+ таймер отдыха',()=>{
    change(x=>{if(!x.active)return false;x.active.restUntil=Date.now()+settings().rest*1000},{quiet:true});refreshTimers()
  })),row(sel.parentNode,B('Добавить упражнение',()=>{
    const ex=library().find(v=>key(v.name)===sel.value);
    if(!ex){tell('Выбери упражнение.');return}
    const ok=change(x=>{
      if(!x.active||x.active.exercises.length>=80)return false;
      x.active.exercises.push({name:ex.name,muscle:ex.muscle,equipment:ex.equipment,note:note.input.value.trim(),sets:[]});U.exerciseIndex=x.active.exercises.length-1;
    });if(ok)note.input.value='';
  })),note.l,form,U.lastSets,row(B('Завершить и записать',finishSession,'u-primary'),B('Отменить тренировку',()=>{
    if(confirm('Удалить только незавершённую тренировку? Дневник не изменится.'))change(x=>{x.active=null})
  })));
  c.append(U.sessionEmpty,U.sessionActive);
  chosen.addEventListener('change',()=>{U.exerciseIndex=Number(chosen.value);renderSession()});
  form.onsubmit=e=>{
    e.preventDefault();const step={reps:reps.input.valueAsNumber,weight:Math.round(toKg(weight.input.valueAsNumber)*1000)/1000,kind:kind.input.value,tag:group.input.value.trim(),rpe:rpe.input.value?rpe.input.valueAsNumber:null,rir:rir.input.value?rir.input.valueAsNumber:null,note:setNote.input.value.trim()};
    if(!validSet(step)){tell('Проверь вес, повторы и оценку усилия.');return}
    const ok=change(x=>{const ex=x.active?.exercises[U.exerciseIndex??0];if(!ex||x.active.pausedAt||ex.sets.length>=100){tell('Выбери упражнение или возобнови тренировку.');return false}ex.sets.push(step);x.active.restUntil=Date.now()+settings().rest*1000});
    if(ok){vibe();setNote.input.value='';tell('Подход сохранён')}
  };
}
function priorFor(ex,date){
 const past=workoutHistory(db.days,addDays(date,-1)).get(workoutKey(ex.name))?.latest;
 return past?'Раньше: '+workoutLabel(past)+' · '+workoutDisplayDate(past.date):'Предыдущей записи пока нет.';
}
function renderSession(){
 if(!U.sessionActive)return;const s=state().active;const sel=U.sessionAdd.input,old=sel.value;
 if(!sel.dataset.ready||sel.options.length!==library().length+1){sel.replaceChildren(new Option('Выбрать упражнение',''),...library().map(x=>new Option(x.name,key(x.name))));sel.dataset.ready='1';sel.value=old}
 U.sessionEmpty.hidden=!!s;U.sessionActive.hidden=!s;if(!s)return;
 U.sessionCaption.textContent=s.name+' · '+s.date+(s.pausedAt?' · пауза':'');
 U.sessionPause.textContent=s.pausedAt?'Продолжить':'Пауза';
 q('ultra-gym').querySelector('form button[type=submit]').disabled=!!s.pausedAt||!s.exercises.length;
 const pick=U.activeExercise.input;const idx=Math.max(0,Math.min(U.exerciseIndex??0,s.exercises.length-1));
 U.exerciseIndex=idx;pick.replaceChildren(...s.exercises.map((e,i)=>new Option(e.name,i)));if(s.exercises.length)pick.value=String(idx);
 const weightLabel=settings().unit==='lb'?'Вес, фн':'Вес, кг';U.weightField.l.firstChild.nodeValue=weightLabel;U.weightField.input.setAttribute('aria-label',weightLabel);
 const ex=s.exercises[idx];U.sessionPrev.textContent=ex?priorFor(ex,s.date):'Добавь упражнение из библиотеки.';
 if(ex&&s.date===today()){const tip=intelligence?.exerciseAdvice(ex);if(tip)U.sessionPrev.textContent+=' · '+tip;}
 if(ex?.sets.length){
  U.lastSets.replaceChildren(...ex.sets.map((set,i)=>{const a=M('div',undefined,'item');const display=M('span',(i+1)+'. '+set.kind+(set.tag?' '+set.tag:'')+' · '+set.reps+' × '+shownWeight(set.weight)+(set.rpe!==null&&set.rpe!==undefined?' · RPE '+fmt(set.rpe):'')+(set.rir!==null&&set.rir!==undefined?' · RIR '+fmt(set.rir):'')+(set.note?' · '+set.note:''));a.append(display,B('Убрать',()=>change(x=>{x.active.exercises[idx].sets.splice(i,1)}),'del'));return a}));
 }else U.lastSets.replaceChildren(M('p','Подходов пока нет.','muted'));
 refreshTimers();
}
function finishSession(){
 const s=state().active;if(!s)return;
 const records=s.exercises.filter(x=>x.sets.length);
 if(!records.length){tell('Сначала запиши хотя бы один подход.');return}
 const prev=workoutHistory(db.days,s.date);let prs=0;
 const ok=change((x,next)=>{
   const d=needDay(next,s.date);
   for(const e of records){const heavy=e.sets.filter(v=>v.kind!=='Разминка').sort((a,b)=>b.weight-a.weight||b.reps-a.reps)[0]||e.sets[0];
    const record={name:e.name,muscle:e.muscle,sets:e.sets.length,reps:heavy.reps,weight:heavy.weight,setDetails:e.sets,note:e.note,sessionId:s.id};
    if(heavy.weight>0&&heavy.kind!=='Разминка'&&heavy.weight>(prev.get(workoutKey(e.name))?.best?.weight??0))prs++;
    d.gym.push(record);
   }
   x.sessions.push({id:s.id,date:s.date,elapsed:Math.min(activeElapsed(s),10*DAY),name:s.name,endedAt:Date.now()});
   x.active=null;
 });
 if(ok){vibe();tell(prs?'Тренировка сохранена. Новых рекордов веса: '+prs:'Тренировка сохранена в дневнике.')}
 return ok;
}
function libraryCard(root){
 const {d,b}=details(root,'Библиотека упражнений');
 const find=field('Поиск','search',{placeholder:'Название упражнения'});
 const muscle=field('Группа','select',{options:[['','Все'],...muscleList]});
 const gear=field('Оборудование','select',{options:[['','Любое'],...gearList]});
 const fav=field('Только избранное','checkbox');
 const list=M('div');
 function redraw(){
  if(!d.open)return;const favorite=vals(state().favoriteExercises);
  const items=library().filter(e=>(!key(find.input.value)||key(e.name).includes(key(find.input.value)))&&(!muscle.input.value||e.muscle===muscle.input.value)&&(!gear.input.value||e.equipment===gear.input.value)&&(!fav.input.checked||favorite.includes(key(e.name))));
  listInto(list,items.map(e=>{
   const wrap=M('div',undefined,'u-list-item');
   const d=M('details');d.append(M('summary',e.name+' · '+e.muscle));d.append(M('p','Оборудование: '+e.equipment+' · '+e.note,'muted'));
   if(e.technique)d.append(M('p',e.technique),M('p',e.care,'muted'));d.append(M('p',priorFor(e,addDays(dateSel(),1)),'muted'));
   const toggle=B(favorite.includes(key(e.name))?'Убрать из избранного':'В избранное',()=>{
    change(x=>{const f=new Set(x.favoriteExercises),k=key(e.name);f.has(k)?f.delete(k):f.add(k);x.favoriteExercises=[...f]});redraw()
   });
   wrap.append(d,row(toggle,B('В тренировку',()=>{
    if(!state().active){begin([e]);return}
    change(x=>{if(x.active.exercises.length>=80)return false;x.active.exercises.push({name:e.name,muscle:e.muscle,equipment:e.equipment,note:'',sets:[]});U.exerciseIndex=x.active.exercises.length-1});tell('Упражнение добавлено');
   })));return wrap;
  }),'Подходящих упражнений нет.');
 }
 const mine=field('Своё упражнение','text',{maxLength:100,placeholder:'Название'});
 const mm=field('Группа','select',{options:muscleList});
 const eq=field('Оборудование','select',{options:gearList});
 const notes=field('Заметка','text',{maxLength:220});
 const add=B('Сохранить упражнение',()=>{
   const next={name:mine.input.value.trim(),muscle:mm.input.value,equipment:eq.input.value,note:notes.input.value.trim()};
   if(!validExercise(next)){tell('Введи название упражнения.');return}
   if(library().some(z=>key(z.name)===key(next.name))){tell('Такое упражнение уже есть.');return}
   if(change(x=>{if(x.exercises.length>=300){tell('Достигнут лимит библиотеки.');return false}x.exercises.push(next)})){mine.input.value='';notes.input.value='';redraw();tell('Упражнение сохранено')}
 });
 b.append(row(find.l,muscle.l,gear.l),fav.l,list,M('h4','Своё упражнение'),row(mine.l,mm.l,eq.l),notes.l,add);
 d.addEventListener('toggle',redraw);for(const el of [find.input,muscle.input,gear.input,fav.input])el.addEventListener('input',redraw);
 U.refreshLibrary=redraw;
}
function templatesCard(root){
 const {d,b}=details(root,'Шаблоны и программы');
 const name=field('Название шаблона','text',{maxLength:100,placeholder:'Например, тренировка A'});
 const list=M('div');
 const saveTemplate=B('Сохранить упражнения активной или прошлой тренировки',()=>{
  const text=name.input.value.trim();if(!text){tell('Введи название шаблона.');return}
  const prior=Object.keys(db.days).filter(z=>z<=dateSel()&&vals(db.days[z].gym).length).sort().at(-1);
  const a=state().active?.exercises||vals(db.days[prior]?.gym);
  const es=[...new Map(a.filter(validExercise).map(e=>[key(e.name),{name:e.name,muscle:e.muscle,note:e.note||'',equipment:e.equipment||''}])).values()].slice(0,80);
  if(!es.length){tell('Добавь упражнения или сначала запиши тренировку.');return}
  if(change(x=>{if(x.templates.length>=300){tell('Достигнут лимит шаблонов.');return false}x.templates.push({id:id(),name:text,exercises:es})})){name.input.value='';showList()}
 });
 function showList(){
  if(!d.open)return;
  listInto(list,vals(state().templates).map(t=>{
   const o=M('div',undefined,'u-list-item');o.append(M('strong',t.name),M('p',t.exercises.map(e=>e.name).join(' · '),'muted'),row(B('Начать',()=>begin(t.exercises,t.name)),B('Удалить',()=>{if(confirm('Удалить только этот шаблон?'))change(x=>{x.templates=x.templates.filter(z=>z.id!==t.id)});showList()})));return o;
  }),'Пока нет сохранённых шаблонов.');
 }
 b.append(name.l,saveTemplate,list);d.addEventListener('toggle',showList);U.refreshTemplates=showList;
 const coach=details(b,'FitAI Coach · локальный план');
 const goal=field('Цель','select',{options:['Набор массы','Снижение веса','Поддержание формы','Сила','Выносливость']});
 const style=field('Программа','select',{options:['Full Body','Push Pull Legs','Верх / Низ','Трёхдневный сплит','Четырёхдневный сплит','Пятидневный сплит','Домашние тренировки','Без оборудования']});
 const level=field('Опыт','select',{options:['Начинающий','Есть опыт']});
 const count=field('Дней в неделю','number',{min:1,max:5,value:'3'});
 const duration=field('Минут за тренировку','number',{min:15,max:120,value:'40'});
 const equipment=field('Доступ','select',{options:['Весь зал','Гантели и свой вес','Только свой вес']});
 const limits=field('Ограничения (необязательно)','textarea',{maxLength:500,placeholder:'Если есть ограничения, программа не подбирается автоматически'});
 const advice=M('p','','muted'),pres=M('div');
 let pendingPlan=[];
 const build=B('Составить неделю',()=>{
  pendingPlan=[];pres.replaceChildren();if(limits.input.value.trim()){advice.textContent='Автоматически не подбираю нагрузку при указанных ограничениях. Используй свой план или обсуди ограничения со специалистом.';return}
  const profile=db.profile?.adult;if(number(profile?.age,0,17)){advice.textContent='Этот шаблонизатор рассчитан на взрослых.';return}
  const n=count.input.valueAsNumber,minutes=duration.input.valueAsNumber;if(!Number.isInteger(n)||!number(n,1,5)||!number(minutes,15,120)){tell('Проверь число тренировок и длительность.');return}
  const push=['Грудь','Плечи','Трицепс'],pull=['Спина','Бицепс','Предплечья'],legs=['Ноги','Ягодицы','Пресс'],full=['Ноги','Грудь','Спина','Плечи','Пресс'];
  const splits={
   'Full Body':[full], 'Push Pull Legs':[push,pull,legs],'Верх / Низ':[[...push,...pull],legs],
   'Трёхдневный сплит':[[...push],pull,legs],'Четырёхдневный сплит':[[...push],pull,legs,['Грудь','Спина','Пресс']],
   'Пятидневный сплит':[['Грудь'],['Спина'],legs,['Плечи'],['Бицепс','Трицепс','Пресс']],
   'Домашние тренировки':[full],'Без оборудования':[full]
  };
  if(style.input.value==='Push Pull Legs'&&n<3){advice.textContent='Для Push Pull Legs поставь хотя бы 3 дня либо выбери Full Body.';return}
  const pool=library().filter(e=>equipment.input.value==='Только свой вес'||style.input.value==='Без оборудования'?e.equipment==='Свой вес':equipment.input.value==='Гантели и свой вес'||style.input.value==='Домашние тренировки'?['Свой вес','Гантели'].includes(e.equipment):true);
  const offsets={1:[0],2:[0,3],3:[0,2,4],4:[0,1,3,5],5:[0,1,2,4,5]}[n];
  let max=minutes<30?3:minutes<55?4:6;
  if(level.input.value==='Начинающий')max=Math.min(max,4);
  for(let i=0;i<n;i++){
   const groups=splits[style.input.value][i%splits[style.input.value].length];
   const perDay=groups.map(m=>pool.find(e=>e.muscle===m)).filter(Boolean);
   if(!perDay.length)perDay.push(...pool.filter(e=>full.includes(e.muscle)).slice(0,2));
   if(goal.input.value==='Выносливость'&&pool.some(e=>e.muscle==='Кардио'))perDay.unshift(pool.find(e=>e.muscle==='Кардио'));
   const ex=[...new Set(perDay)].slice(0,max);
   if(ex.length)pendingPlan.push({date:addDays(dateSel(),offsets[i]),ex});
  }
  if(!pendingPlan.length){advice.textContent='Для этого оборудования и сплита упражнений пока нет.';return}
  for(const p of pendingPlan)pres.append(M('p',p.date+' · '+p.ex.map(e=>e.name).join(' · ')));
  advice.textContent='Это локальный шаблон, не назначение. Начинай с контролируемой нагрузки. Если прошлые подходы были лёгкими и техника стабильна, можно обсудить небольшой шаг нагрузки; автоматически вес не повышается.';
 });
 const apply=B('Добавить предварительный план в дневник',()=>{
  if(!pendingPlan.length){tell('Сначала составь неделю.');return}
  if(!confirm('Добавить план на '+pendingPlan.length+' дат, не заменяя текущие записи?'))return;
  if(change((x,next)=>{for(const p of pendingPlan){const d=needDay(next,p.date);d.gymPlan=d.gymPlan||[];for(const e of p.ex)if(!d.gymPlan.some(z=>key(z.name)===key(e.name)))d.gymPlan.push({name:e.name,muscle:e.muscle,sets:2,reps:8,weight:0,note:'Шаблон: уточни нагрузку перед записью'})}})){
   pendingPlan=[];pres.replaceChildren();tell('План добавлен, старые записи сохранены.')
  }
 });
 coach.b.append(M('p','Прозрачный локальный шаблонизатор без ИИ и медицинских советов.','muted'),row(goal.l,style.l,level.l),row(count.l,duration.l,equipment.l),limits.l,row(build,apply),advice,pres);
}
let lastFinishedRest=0, reminded={};
function refreshTimers(){
 const s=state().active;
 if(document.hidden)return;
 const paint=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value};
 if(q('gym').classList.contains('active')){
  paint(U.clock,s?'Тренировка '+displayTimer(activeElapsed(s)):'00:00');
  paint(U.restClock,s?.restUntil?'Отдых '+displayTimer(s.restUntil-Date.now()):'Отдых —');
 }
 if(s?.restUntil&&s.restUntil<=Date.now()&&lastFinishedRest!==s.restUntil){
   lastFinishedRest=s.restUntil;if(Date.now()-s.restUntil<45000){tell('Отдых между подходами закончен.');vibe()}
 }
 const d=new Date();const time=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
 const names={water:'попить воды',gym:'проверить план тренировки',weight:'записать вес',diary:'заполнить дневник',week:'посмотреть сводку за неделю'};
 if(!document.hidden)for(const [k,v] of Object.entries(settings().reminders||{}))if(v===time&&reminded[k]!==today()&&(k!=='week'||d.getDay()===0)){reminded[k]=today();tell('Напоминание: '+names[k]+'.');}
}
let foodOrigin=null,foodRequest=null,lastSearch=0;
const extrasFood=['fiber','sugar','salt'];
function sourceText(){const e=q('u-food-source');if(e)e.textContent='Источник: '+(foodOrigin||'ручной ввод')+'. Необязательные нутриенты оставь пустыми, если данных нет.'}
function setFoodExtras(entry){
 foodOrigin=entry?.source??null;
 for(const k of extrasFood){const f=q('foodForm').elements[k+'100'];if(f)f.value=number(entry?.[k],0,10000)&&entry.grams>0?Number((entry[k]*100/entry.grams).toPrecision(10)):''}
 sourceText();
}
function foodMetadata(grams){
 const more={source:foodOrigin||(q('foodEstimate')&&!q('foodEstimate').hidden?'Справочная оценка по фото':'Вручную')};
 for(const k of extrasFood){const v=q('foodForm').elements[k+'100']?.valueAsNumber;if(number(v,0,100))more[k]=v*grams/100}
 return more;
}
function fillFood(f){if(diaryEdits.food){tell('Сначала сохрани или отмени правку записи.');return}
 if(!validFood(f)){tell('Проверь данные о продукте.');return}
 fillDiaryFood(f);
 if(f.meal&&[...q('foodForm').elements.meal.options].some(o=>o.value===f.meal))q('foodForm').elements.meal.value=f.meal;
 setFoodExtras(f);q('foodForm').scrollIntoView?.({block:'start'});tell('Данные подставлены. Проверь порцию и сохрани.')
}
function offProduct(x){
 const n=x?.nutriments||{};const f={name:String(x?.product_name_ru||x?.product_name||'').trim().slice(0,160),grams:100,source:'Open Food Facts',code:String(x?.code||'').slice(0,14)};
 const keys={k:'energy-kcal_100g',p:'proteins_100g',f:'fat_100g',c:'carbohydrates_100g',fiber:'fiber_100g',sugar:'sugars_100g',salt:'salt_100g'};
 for(const [k,v] of Object.entries(keys)){const raw=n[v];if((typeof raw==='number'||typeof raw==='string'&&raw.trim())&&number(Number(raw),0,k==='k'?10000:100))f[k]=Number(raw)}
 return f;
}
function saveFoodCatalog(f,favorite=false,quiet=false){
 if(!validFood(f))return false;
 return change(x=>{
  const i=x.foods.findIndex(z=>key(z.name)===key(f.name)&&(!z.code||!f.code||z.code===f.code));
  const old=x.foods[i];const item={...f,id:old?.id||id(),favorite:favorite||!!old?.favorite};
  if(i>=0)x.foods[i]=item;
  else if(x.foods.length<1000)x.foods.push(item);
  else return false;
 },{quiet});
}
function useBarcodeCache(code){const hit=vals(state().foods).find(z=>z.code===code);if(!hit||diaryEdits.food)return false;fillFood(hit);q('barcodeStatus').textContent='Локальный кэш Open Food Facts. Проверь упаковку и вес порции.';return true}
function barcodeProduct(result,code){
 const f=offProduct({...result,code});setFoodExtras(f);
 if(validFood(f))saveFoodCatalog(f,false,true);
}
function catalogCard(root){
 const {d,b}=details(root,'Питание PRO · продукты и рецепты');
 const find=field('Поиск по истории и своим продуктам','search',{placeholder:'Название продукта'});
 const view=field('Показать','select',{options:[['recent','Недавние'],['often','Частые'],['favorite','Избранное'],['own','Мои продукты']]});
 const list=M('div');
 const offSearch=field('Поиск по названию в Open Food Facts','search',{maxLength:90,placeholder:'Отправляется только название'});
 const offStatus=M('p','','muted'),offList=M('div');
 function redraw(){
  if(!d.open)return;
  const by=new Map();
  for(const date of Object.keys(db.days).sort())for(const f of vals(db.days[date].food))if(validFood(f)){
    const k=key(f.name),z=by.get(k)||{count:0};by.set(k,{f,count:z.count+1,date})
  }
  let merged=view.input.value==='favorite'||view.input.value==='own'?vals(state().foods).filter(f=>view.input.value==='own'||f.favorite).map(f=>({f,count:by.get(key(f.name))?.count||0,date:''})):
   [...by.values()].sort((a,b)=>view.input.value==='often'?b.count-a.count||b.date.localeCompare(a.date):b.date.localeCompare(a.date));
  merged=merged.filter(x=>key(x.f.name).includes(key(find.input.value))).slice(0,40);
  listInto(list,merged.map(({f,count})=>{
   const wrap=M('div',undefined,'u-list-item');
   const exists=vals(state().foods).find(x=>key(x.name)===key(f.name));
   wrap.append(M('strong',f.name),M('p',fmt(f.grams)+' г · '+formatNutrition(f)+(count?' · записей '+count:'')+(f.source?' · '+f.source:''),'muted'),
    row(B('Подставить',()=>fillFood(f)),B(exists?.favorite?'Убрать из избранного':'В избранное',()=>{
    if(exists){change(x=>{x.foods.find(z=>z.id===exists.id).favorite=!exists.favorite});redraw()}else{saveFoodCatalog(f,true);redraw()}
   })));
   return wrap;
  }),'Подходящих продуктов нет.');
 }
 const saveOwn=B('Сохранить текущий продукт как свой',()=>{
  const f=q('foodForm').elements,grams=f.grams.valueAsNumber,units=Object.fromEntries(['k','p','f','c'].map(k=>[k,f[k].valueAsNumber]));
  const nutrients=portionValues(grams,units);const entry=nutrients?{name:f.name.value.trim(),meal:f.meal.value,grams,...nutrients,...foodMetadata(grams)}:null;
  if(!validFood(entry)){tell('Сначала заполни продукт и КБЖУ в форме питания.');return}
  if(saveFoodCatalog(entry)){tell('Продукт сохранён');redraw()}
 });
 const search=B('Найти продукт',async()=>{
   const qv=offSearch.input.value.trim();if(qv.length<3){offStatus.textContent='Введи не меньше трёх символов.';return}
   if(Date.now()-lastSearch<6500){offStatus.textContent='Пауза несколько секунд перед следующим поиском.';return}
   foodRequest?.abort();const req=new AbortController();foodRequest=req;lastSearch=Date.now();
   const timeout=setTimeout(()=>req.abort(),9500);search.disabled=true;offStatus.textContent='Ищу…';offList.replaceChildren();
   try{
    const url=new URL('https://world.openfoodfacts.org/cgi/search.pl');
    url.search=new URLSearchParams({search_terms:qv,search_simple:'1',action:'process',json:'1',page_size:'12',fields:'code,product_name,product_name_ru,nutriments'});
    const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:req.signal});if(!r.ok)throw Error('search');
    const data=await r.json();if(foodRequest!==req)return;
    const products=vals(data.products).map(offProduct).filter(x=>x.name).slice(0,12);
    offStatus.textContent=products.length?'Источник: Open Food Facts. Сверяй с упаковкой.':'Подходящих продуктов нет.';
    for(const f of products){
      const o=M('div',undefined,'u-list-item');const full=validFood(f);
      o.append(M('strong',f.name),M('p',full?formatNutrition(f)+' на 100 г':'Неполные данные — дополни вручную.','muted'));
      o.append(B('Выбрать',()=>{
       if(full){fillFood(f);return}
       if(diaryEdits.food){tell('Сначала выйди из правки.');return}
       const fields=q('foodForm').elements;fields.name.value=f.name;fields.grams.value=100;
       for(const k of ['k','p','f','c'])fields[k].value=f[k]??'';
       setFoodExtras(f);q('foodEstimate').hidden=true;q('photoPortionHint').hidden=true;updatePortion();q('foodForm').scrollIntoView?.({block:'start'});
      }));
      offList.append(o);
    }
   }catch{if(foodRequest===req)offStatus.textContent='Поиск пока недоступен. Можно продолжать вручную или из истории.'}
   finally{clearTimeout(timeout);if(foodRequest===req){foodRequest=null;search.disabled=false}}
 });
 const foot=M('div');
 const recipeName=field('Название блюда или рецепта','text',{maxLength:100,placeholder:'Свой завтрак'});
 const listRecipes=M('div');
 function recipes(){
   listInto(listRecipes,vals(state().recipes).map(r=>{
    const a=M('div',undefined,'u-list-item');a.append(M('strong',r.name),M('p',r.items.map(x=>x.name+' '+fmt(x.grams)+' г').join(' · '),'muted'),
    row(B('В дневник',()=>{if(confirm('Добавить '+r.items.length+' записей на '+dateSel()+'?'))change((x,next)=>{needDay(next).food.push(...r.items.map(z=>({...z})))})}),
        B('В план',()=>{change((x,next)=>{const a=needDay(next);a.foodPlan=a.foodPlan||[];a.foodPlan.push(...r.items.map(z=>({...z})))})}),
        B('Удалить',()=>{if(confirm('Удалить только рецепт?'))change(x=>{x.recipes=x.recipes.filter(z=>z.id!==r.id)})})));return a;
   }),'Сохранённых блюд пока нет.');
 }
 const saveRecipe=B('Сохранить текущий приём пищи как рецепт',()=>{
   const meal=q('foodForm').elements.meal.value;
   const items=readDay().food.filter(f=>f.meal===meal&&validFood(f));
   const name=recipeName.input.value.trim();
   if(!name||!items.length||items.length>100){tell('Введи название и выбери заполненный приём пищи в форме.');return}
   if(change(x=>{if(x.recipes.length>=300){tell('Достигнут лимит рецептов.');return false}x.recipes.push({id:id(),name,items:items.map(x=>({...x}))})})){recipeName.input.value='';tell('Рецепт сохранён')}
 });
 const fromDate=field('Копировать весь рацион с даты','date');
 const copyDay=B('Добавить в выбранный день',()=>{
   const from=fromDate.input.value;const f=db.days[from]?.food;
   if(!f?.length||from===dateSel()){tell('Выбери другую дату с записями.');return}
   if(confirm('Добавить '+f.length+' продуктов на '+dateSel()+'? Текущий рацион не заменится.'))change((x,next)=>needDay(next).food.push(...f.map(z=>({...z}))));
 });
 const week=field('План на дату','date',{value:dateSel()});
 const planLast=B('Запланировать весь текущий рацион',()=>{
   const f=readDay().food;const date=week.input.value;
   if(!f.length||!dateOk(date)){tell('Нужны записи питания и дата.');return}
   if(confirm('Добавить текущий рацион в план на '+date+'?')) change((x,next)=>{const a=needDay(next,date);a.foodPlan=a.foodPlan||[];a.foodPlan.push(...f.map(y=>({...y})))});
 });
 foot.append(M('h4','Рецепты и дни'),recipeName.l,saveRecipe,listRecipes,fromDate.l,copyDay,week.l,planLast);
 b.append(row(find.l,view.l),saveOwn,list,M('h4','Открытый каталог'),row(offSearch.l,search),offStatus,offList,foot);
 for(const el of [find.input,view.input])el.addEventListener('input',redraw);
 d.addEventListener('toggle',()=>{redraw();recipes()});
 U.refreshFood=()=>{if(d.open){redraw();recipes()}};
}
function activeDay(a){return !!(a&&((a.food?.length||0)+(a.gym?.length||0)>0||a.water>0||a.weight!==null&&a.weight!==undefined))}
function sessionsOn(date){return vals(state().sessions).filter(s=>s.date===date)}
function effectiveGoals(day){const g=settings().goals||{};return (day.gym?.length||day.gymPlan?.length?g.gym:g.rest)||db.profile;}
function initHome(){
 const host=q('ultra-home');U.toast=M('div','','u-toast');U.toast.hidden=true;U.toast.setAttribute('role','status');document.body.append(U.toast);
 U.greeting=M('div',undefined,'u-hero');
 U.heroName=M('h2','FitAI PRO');U.heroDate=M('p','','muted');U.heroName.className='u-title';
 U.greeting.append(M('div','FITAI / 10.0.1 ATHLETE','u-kicker'),U.heroName,U.heroDate);
 U.dashboard=M('div',undefined,'u-kpis');
 const go=(page,target)=>{show(page);q(target)?.scrollIntoView?.({block:'start'});};
 U.greeting.append(row(B('Фото еды',()=>{show('food');q('foodPhoto')?.click()}),B('Штрихкод',()=>go('food','barcode')),B('Тренировка',()=>{if(state().active)show('gym');else begin()})));
 host.append(U.greeting,U.dashboard);
 const w=title(host,'Вода и быстрые действия');U.hydration=M('p','','muted');U.waterEntries=M('div');
 const custom=field('Объём, мл','number',{min:1,max:5000,step:'1',value:'250'});
 w.append(U.hydration,row(...[150,250,330,500,750].map(n=>B('+'+n,()=>drink(n)))),
  row(custom.l,B('Добавить воду',()=>drink(custom.input.valueAsNumber)),B('Записать вес',()=>go('progress','weightForm'))),U.waterEntries);
}
function drink(ml){if(!Number.isInteger(ml)||!number(ml,1,5000)){tell('Укажи объём от 1 до 5000 мл.');return}
 if(change((x,next)=>{const a=x.waterLog[dateSel()]||(x.waterLog[dateSel()]=[]);if(a.length>=250){tell('Достигнут лимит записей за день.');return false}a.push({ml,at:new Date().toISOString()});needDay(next).water+=ml}))vibe();}
function adjustWater(n){
 if(n>0){drink(n);return}
 if(!Number.isFinite(n)||n>=0)return;
 change((x,d)=>{
  const day=needDay(d),list=x.waterLog[dateSel()]||[];let remain=Math.min(day.water,-n);
  day.water-=remain;
  while(remain>0&&list.length){
   const last=list.at(-1),cut=Math.min(last.ml,remain);last.ml-=cut;remain-=cut;if(last.ml===0)list.pop();
  }
 });
}
function renderHome(){
 if(!U.dashboard)return;
 const d=readDay(),date=dateSel(),p=db.profile,effective=effectiveGoals(d),v=totals(d);
 U.heroName.textContent=p.name.trim()?'Привет, '+p.name.trim():'Твой день';
 U.heroDate.textContent=homeDateFormat.format(new Date(date+'T00:00:00Z'));
 const from=addDays(date,-6);let now=null,first=null,week=0,plan=null;
 for(const k in db.days){const a=db.days[k];
  if(k<=date){if(number(a.weight,1,1000)){if(!now||k>now)now=k;if(k>=from&&(!first||k<first))first=k;}if(k>=from&&a.gym.length)week++;}
  if(k>=date&&(!plan||k<plan)&&vals(a.gymPlan).length)plan=k;
 }
 const target=effective.k||p.k;
 let streak=0;let start=activeDay(db.days[date])?date:addDays(date,-1);while(streak<3660&&activeDay(db.days[start])){streak++;start=addDays(start,-1)}
 const highlights=new Map(),normalized=new Map();
 for(const k of Object.keys(db.days)){
  if(k>date)continue;
  for(const entry of db.days[k].gym){
   if(!Number.isInteger(entry.sets)||entry.sets<1||!Number.isInteger(entry.reps)||entry.reps<1||!number(entry.weight,0,5000))continue;
   let id=normalized.get(entry.name);
   if(id===undefined){id=workoutKey(entry.name);normalized.set(entry.name,id);}
   if(!id)continue;
   const prev=highlights.get(id);
   if(!prev){highlights.set(id,{latest:k,label:entry.name,bestDate:k,weight:entry.weight});continue;}
   if(k>=prev.latest){prev.latest=k;prev.label=entry.name;}
   if(entry.weight>prev.weight||entry.weight===prev.weight&&k<prev.bestDate){prev.weight=entry.weight;prev.bestDate=k;}
  }
 }
 const records=[...highlights.values()].filter(g=>g.weight>0&&g.bestDate>=from).sort((a,b)=>b.bestDate.localeCompare(a.bestDate)).slice(0,2);
 U.dashboard.replaceChildren(...[
  ['До цели по энергии',v.k<=target?fmt(target-v.k)+' ккал':'Лимит превышен на '+fmt(v.k-target)+' ккал'],
  ['Белки · жиры · углеводы',fmt(v.p)+' / '+fmt(v.f)+' / '+fmt(v.c)+' г'],
  ['Вода',fmt(d.water)+' / '+fmt(p.water)+' мл'],
  ['Последний вес',now?shownWeight(db.days[now].weight)+(first&&first!==now?' · '+(db.days[now].weight-db.days[first].weight>=0?'+':'')+shownWeight(db.days[now].weight-db.days[first].weight)+' за неделю':''):'Пока нет замеров'],
  ['Тренировки за 7 дней',String(week)+' дн.'],
  ['Ближайший план',plan?plan+' · '+db.days[plan].gymPlan[0].name:'Нет запланированных'],
  ['Серия дневника',String(streak)+' дн.'],
  ['Рекорды недели',records.length?records.map(g=>g.label+' '+shownWeight(g.weight)).join(' · '):'Пока нет']
 ].map(([label,value])=>{const box=M('div',undefined,'u-kpi');box.append(M('span',label),M('strong',value));return box}));
 U.hydration.textContent='Дневная цель: '+fmt(p.water)+' мл · текущий день '+fmt(d.water)+' мл.';
 const water=vals(state().waterLog[date]);
 listInto(U.waterEntries,water.map((x,i)=>row(M('span',fmt(x.ml)+' мл'),B('Исправить',()=>{
  const raw=prompt('Новый объём воды, мл',String(x.ml));if(raw===null)return;
  const n=Number(raw);if(!Number.isInteger(n)||!number(n,1,5000)){tell('Введите от 1 до 5000 мл.');return}
  change((a,next)=>{const old=a.waterLog[date][i];needDay(next,date).water=Math.max(0,needDay(next,date).water-old.ml+n);old.ml=n});
 }),B('Убрать',()=>change((a,next)=>{const old=a.waterLog[date].splice(i,1)[0];const day=needDay(next,date);day.water=Math.max(0,day.water-old.ml)}),'del'))),'Нет отдельных записей воды за день. Старый итог дня сохранён.');
}
function calendarCard(root){
 const {d,b}=details(root,'Календарь активности',true);
 const mode=field('Период','select',{options:[['week','Неделя'],['month','Месяц']],value:'month'});
 const grid=M('div',undefined,'u-calendar');
 const legend=M('p','Т — тренировка · П — питание · О — отмеченный отдых · В — вес · З — замер · ◇ — план','muted');
 const step=row(B('‹ Назад',()=>shift(-1)),B('Сегодня',()=>openDay(today())),B('Вперёд ›',()=>shift(1)));
 function shift(delta){const anchor=dateSel();if(mode.input.value==='week')openDay(addDays(anchor,7*delta));else{const v=new Date(anchor+'T00:00:00Z');v.setUTCDate(1);v.setUTCMonth(v.getUTCMonth()+delta);openDay(v.toISOString().slice(0,10))}}
 function draw(){
  if(!d.open)return;const at=dateSel(),m=mode.input.value,first=m==='week'?at:at.slice(0,7)+'-01';
  const date=new Date(first+'T00:00:00Z');const monday=(date.getUTCDay()+6)%7;
  const start=addDays(first,-monday);grid.replaceChildren();
  for(const name of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])grid.append(M('span',name,'u-wd'));
  for(let i=0;i<(m==='week'?7:42);i++){
   const k=addDays(start,i),a=db.days[k],measure=state().measures?.[k],letters=[];
   if(a?.gym?.length)letters.push('Т');
   else if(state().restDays?.[k])letters.push('О');
   if(a?.gymPlan?.length)letters.push('◇');
   if(a?.food?.length)letters.push('П');
   if(number(a?.weight,1,1000))letters.push('В');
   if(measure&&Object.keys(measure).length)letters.push('З');
   const btn=B(k.slice(8),()=>openDay(k),'u-day');
   btn.append(M('small',letters.join(' ')||'·'));
   if(k===at)btn.setAttribute('aria-current','date');
   if(m==='month'&&k.slice(0,7)!==at.slice(0,7))btn.classList.add('other');
   btn.setAttribute('aria-label',k+' '+letters.join(' '));grid.append(btn);
  }
 }
 mode.input.addEventListener('change',draw);d.addEventListener('toggle',draw);b.append(mode.l,step,legend,grid,B('Отметить / снять отдых на выбранную дату',()=>change(x=>{x.restDays=x.restDays||{};const k=dateSel();if(x.restDays[k])delete x.restDays[k];else x.restDays[k]=true})));U.calendar=draw;
}
function chartBars(values,label,unit){
 const c=M('div',undefined,'u-chart');c.append(M('strong',label));
 if(!values.length){c.append(M('p','Нет записей','muted'));return c}
 const max=Math.max(...values.map(x=>Math.abs(x.value)),1);
 for(const x of values.slice(-15)){
  const r=row(M('span',x.label),M('strong',fmt(x.value)+' '+unit));
  const bar=M('meter');bar.min=0;bar.max=max;bar.value=Math.abs(x.value);bar.setAttribute('aria-label',x.label+' '+fmt(x.value)+' '+unit);
  c.append(r,bar);
 }
 return c;
}
function analyticsCard(root){
 const {d,b}=details(root,'Аналитика ULTRA');
 const period=field('Период','select',{options:[[7,'7 дней'],[14,'14 дней'],[30,'30 дней'],[90,'90 дней'],[180,'180 дней'],[365,'Год'],[0,'Весь период']],value:'30'});
 const out=M('div');
 function redraw(){
  if(!d.open)return;const end=dateSel(),n=Number(period.input.value);const dates=Object.keys(db.days).filter(k=>k<=end&&(!n||k>=addDays(end,-n+1))).sort();const days=dates.map(k=>[k,db.days[k]]);
  const foodDays=days.filter(([,a])=>a.food.length);const weights=days.filter(([,a])=>number(a.weight,1,1000));
  const water=days.filter(([,a])=>a.water>0);const gym=days.filter(([,a])=>a.gym.length);
  const recentMonth=weights.filter(([date])=>date>=addDays(end,-6));
  const average=field=>avg(foodDays.map(([,a])=>totals(a)[field]));
  const sessions=vals(state().sessions).filter(s=>s.date<=end&&(!n||s.date>=addDays(end,-n+1)));
  const label=(x,s)=>x===null?'—':fmt(x)+' '+s;
  const macro=['p','f','c'].map(k=>label(average(k),'г')).join(' / ');
  const measured=Object.entries(state().measures||{}).filter(([date])=>date<=end&&(!n||date>=addDays(end,-n+1))).sort(([a],[b])=>a.localeCompare(b));
  const mus=new Map();for(const [,a] of gym)for(const m of new Set(a.gym.map(x=>x.muscle)))mus.set(m,(mus.get(m)||0)+1);
  let onGoal=0;
  for(const [,a] of foodDays){const goal=effectiveGoals(a);if(Math.abs(totals(a).k-goal.k)<=goal.k*.1)onGoal++}
  out.replaceChildren(
    line('Средний вес · последние 7 дней',label(avg(recentMonth.map(([,a])=>a.weight)),'кг')),
    line('Средние калории · дни с едой',label(average('k'),'ккал')),
    line('Средние Б / Ж / У',macro),
    line('Дни в пределах ±10% цели',foodDays.length?onGoal+' из '+foodDays.length:'—'),
    line('Средняя вода · дни с записями',label(avg(water.map(([,d])=>d.water)),'мл')),
    line('Дни с тренировкой',gym.length),
    line('Длительность · измеренные сессии',sessions.length?fmt(sessions.reduce((a,s)=>a+s.elapsed,0)/60000)+' мин · '+sessions.length+' сесс.':'—'),
    line('Объём с отягощением',fmt(gym.reduce((s,[,d])=>s+diaryGymVolume(d.gym),0))+' кг'),
    line('Дни с записями',days.filter(([,a])=>activeDay(a)).length),
    line('Дни с замерами тела',measured.length),
    chartBars(weights.map(([k,a])=>({label:workoutDisplayDate(k),value:a.weight})),'Вес','кг'),
    chartBars(water.map(([k,a])=>({label:workoutDisplayDate(k),value:a.water})),'Вода','мл'),
    chartBars([...mus].map(([label,value])=>({label,value})),'Частота групп мышц','дн.'));
 }
 period.input.addEventListener('change',redraw);d.addEventListener('toggle',redraw);b.append(period.l,out);U.analytics=redraw;
}
function recordCard(root){
 const {d,b}=details(root,'Личные рекорды ULTRA');
 const out=M('div');
 function redraw(){
  if(!d.open)return;const groups=[...workoutHistory(db.days,dateSel()).values()];
  listInto(out,groups.slice(0,40).map(g=>{
   const a=M('details',undefined,'u-list-item');a.append(M('summary',g.latest.name));
   let reps=0,one=0,vol=0;
   for(const date of Object.keys(db.days)){
    if(date>dateSel())continue;
    const es=vals(db.days[date].gym).filter(e=>workoutKey(e.name)===g.key);
    if(!es.length)continue;
    vol=Math.max(vol,diaryGymVolume(es));
    for(const e of es){
      const sets=Array.isArray(e.setDetails)?e.setDetails.filter(s=>s.kind!=='Разминка'):[e];
      for(const s of sets){
       if(!number(s.reps,1,1000)||!number(s.weight,0,5000))continue;
       reps=Math.max(reps,s.reps);if(s.weight>0&&s.reps<=10)one=Math.max(one,s.reps===1?s.weight:s.weight*(1+s.reps/30));
      }
    }
   }
   a.append(line('Лучший записанный вес',g.best?shownWeight(g.best.weight):'—'),line('Больше всего повторений',reps||'—'),
    line('Объём упражнения за день',vol?fmt(vol)+' кг':'—'),
    line('Оценка 1ПМ · до 10 повторений',one?shownWeight(one):'—'));
   return a;
  }),'Пока нет записанных упражнений.');
  const daily=Object.entries(db.days).filter(([date,a])=>date<=dateSel()&&a.gym.length).map(([date,a])=>({date,v:diaryGymVolume(a.gym)})).sort((a,b)=>b.v-a.v)[0];
  if(daily)out.prepend(line('Самый большой дневной объём',fmt(daily.v)+' кг · '+daily.date));
 }
 d.addEventListener('toggle',redraw);b.append(M('p','1ПМ — формула Эпли, а не вес, который нужно пробовать.','muted'),out);U.records=redraw;
}
function measuresCard(root){
 const {d,b}=details(root,'Замеры тела');
 const f=M('form'),fields=[];
 for(const [k,l] of measureFields)fields.push([k,field(l+(k==='fat'?', %':', см'),'number',{min:.1,max:k==='fat'?100:500,step:'any'})]);
 for(let i=0;i<fields.length;i+=3)f.append(row(...fields.slice(i,i+3).map(([,v])=>v.l)));
 const submit=M('button','Сохранить замеры','u-primary');submit.type='submit';f.append(submit);
 const target=field('График показателя','select',{options:measureFields});
 const out=M('div');
 function draw(){
  if(!d.open)return;const k=target.input.value;const rs=Object.entries(state().measures||{}).filter(([x,m])=>x<=dateSel()&&number(m[k],0.1,500)).sort(([a],[b])=>a.localeCompare(b));
  const recent=rs.at(-1),first=rs[0],prev=rs.at(-2);
  out.replaceChildren(chartBars(rs.map(([date,x])=>({label:workoutDisplayDate(date),value:x[k]})),'История',k==='fat'?'%':'см'));
  if(recent&&prev)out.prepend(line('К прошлому замеру',fmt(recent[1][k]-prev[1][k])+(k==='fat'?' п.п.':' см')));
  if(recent&&first!==recent)out.prepend(line('От первого замера',fmt(recent[1][k]-first[1][k])+(k==='fat'?' п.п.':' см')));
 }
 function fill(){if(!d.open||U.measuresDate===dateSel())return;U.measuresDate=dateSel();const v=state().measures?.[dateSel()]||{};for(const [k,x] of fields)x.input.value=v[k]??''}
 f.onsubmit=e=>{e.preventDefault();const m={};for(const [k,f] of fields)if(f.input.value&&number(f.input.valueAsNumber,.1,k==='fat'?100:500))m[k]=f.input.valueAsNumber;
  if(!Object.keys(m).length){tell('Введи хотя бы один замер.');return}
  if(change(x=>{x.measures[dateSel()]=m}))tell('Замеры сохранены.')
 };
 d.addEventListener('toggle',()=>{fill();draw()});target.input.addEventListener('change',draw);
 b.append(f,target.l,out);U.measures=()=>{fill();draw()};
}
function recoveryCard(root){
 const {d,b}=details(root,'Самочувствие и восстановление');
 const sleep=field('Сон, часов','number',{min:0,max:24,step:'.25',required:true});
 const group=[['quality','Качество сна'],['energy','Энергия'],['fatigue','Усталость'],['soreness','Болезненность'],['mood','Настроение'],['ready','Готовность']];
 const opts=[1,2,3,4,5].map(x=>[x,x===1?'1 · низко':x===5?'5 · высоко':String(x)]);
 const fs=group.map(([k,a])=>[k,field(a,'select',{options:opts,value:'3'})]);
 const f=M('form');const btn=M('button','Сохранить самочувствие','u-primary');btn.type='submit';
 const out=M('p','','muted');f.append(sleep.l,row(...fs.map(([,x])=>x.l)),btn);
 f.onsubmit=e=>{e.preventDefault();if(!number(sleep.input.valueAsNumber,0,24)){tell('Проверь длительность сна.');return}const v={sleep:sleep.input.valueAsNumber,...Object.fromEntries(fs.map(([k,x])=>[k,Number(x.input.value)]))};if(change(x=>{x.recovery[dateSel()]=v}))tell('Самочувствие сохранено.')};
 function render(){
  if(!d.open)return;const date=dateSel(),v=state().recovery?.[date];if(U.recoveryDate!==date){U.recoveryDate=date;sleep.input.value=v?.sleep??'';for(const [k,x] of fs)x.input.value=v?.[k]??3}
  out.textContent=!v?'Отметки необязательны. Это заметки о самочувствии, не диагноз.':v.fatigue>=4||v.ready<=2?'Если сегодня чувствуешь себя уставшим, можно выбрать более лёгкий день или отдых.':'Самочувствие записано. Выбирай нагрузку по ощущениям и своему плану.';
 }
 d.addEventListener('toggle',render);b.append(f,out);U.recovery=render;
}
function achievementsCard(root){
 const {d,b}=details(root,'Достижения и регулярность');
 function draw(){
  if(!d.open)return;const date=dateSel(),all=Object.keys(db.days).filter(k=>k<=date);const n=all.filter(k=>db.days[k].gym.length).length,active=all.filter(k=>activeDay(db.days[k])).length;
  const recent=all.filter(k=>k>=addDays(date,-6)&&db.days[k].gym.length).length;
  const prs=[...workoutHistory(db.days,date).values()].filter(g=>g.best&&g.best.date>=addDays(date,-6)).length;
  const hasGoal=all.some(k=>{const a=db.days[k];return !!a.food.length&&Math.abs(totals(a).k-effectiveGoals(a).k)<=effectiveGoals(a).k*.1});
  b.replaceChildren(...[
   ['Первая тренировка',n>=1],['10 тренировочных дней',n>=10],['50 тренировочных дней',n>=50],['100 тренировочных дней',n>=100],
   ['Рекорд веса за неделю',prs>0],['Неделя по своему плану',recent>0&&recent>=Math.min(3,db.profile.adult?.trainingDays||3)],['30 дней с дневником',active>=30],['Дневная цель отмечена',hasGoal]
  ].map(([label,ok])=>line(label,ok?'Выполнено':'Ещё впереди')));
 }
 d.addEventListener('toggle',draw);U.achievements=draw;
}
let photoDB,photoURLs=[];
function picturesDB(){return photoDB||(photoDB=new Promise((resolve,reject)=>{
 const r=indexedDB.open('fitai-ultra-local-photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
}))}
async function pictureTask(type,fn){const dbp=await picturesDB();return new Promise((ok,fail)=>{const tx=dbp.transaction('photos',type);const r=fn(tx.objectStore('photos'));tx.oncomplete=()=>ok(r.result);tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error)})}
function photoCard(root){
 const {d,b}=details(root,'Фото прогресса · только на устройстве');
 const inp=field('Добавить фото на выбранную дату','file',{accept:'image/jpeg,image/png,image/webp,image/heic,image/heif'});
 const grid=M('div',undefined,'u-photos');let token=0;
 const opt1=field('Первое фото для сравнения','select'),opt2=field('Второе фото для сравнения','select');
 let visible=false,paint=0;
 const display=()=>d.open&&!d.closest('details:not([open])')&&q('progress').classList.contains('active');
 const free=()=>{paint++;for(const x of photoURLs)URL.revokeObjectURL(x);photoURLs=[];grid.replaceChildren();};
 async function photoIndex(){
  const local=await picturesDB();
  return new Promise((ok,fail)=>{
   const tx=local.transaction('photos','readonly'),r=tx.objectStore('photos').openCursor(),out=[];
   r.onsuccess=()=>{const c=r.result;if(c){const {id,date,created}=c.value;out.push({id,date,created});c.continue();}};
   tx.oncomplete=()=>ok(out);tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error);
  });
 }
 async function draw(){
  const mine=++token;if(!display())return;
  try{
   const photos=(await photoIndex()).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created);
   if(mine!==token||!display())return;
   for(const [i,f] of [opt1,opt2].entries()){
    const prev=f.input.value;f.input.replaceChildren(new Option('Не выбрано',''),...photos.map(x=>new Option(x.date+' · '+new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'}).format(new Date(x.created)),x.id)));
    f.input.value=photos.some(p=>p.id===prev)?prev:(photos[i]?.id||'');
   }
   showPics();
  }catch{if(mine===token&&display())grid.textContent='Хранилище фото пока недоступно.'}
 }
 async function showPics(){
  free();const mine=paint;if(!display())return;
  try{
   const ids=[...new Set([opt1.input.value,opt2.input.value].filter(Boolean))];
   const images=(await Promise.all(ids.map(id=>pictureTask('readonly',s=>s.get(id))))).filter(Boolean);
   if(mine!==paint||!display())return;
   listInto(grid,images.map(p=>{
    const c=M('figure');const im=M('img');im.alt='Фото за '+p.date;im.loading='lazy';
    const u=URL.createObjectURL(p.blob);photoURLs.push(u);im.src=u;
    c.append(im,M('figcaption',p.date),row(B('Скачать',()=>download(p.blob,'FitAI-photo-'+p.date+({'image/png':'.png','image/webp':'.webp'}[p.blob.type]||'.jpg'))),B('Удалить',async()=>{
     if(!confirm('Удалить это фото только с устройства?'))return;
     try{await pictureTask('readwrite',s=>s.delete(p.id));draw()}catch{tell('Не удалось удалить фото.')}
    })));return c;
   }),'Нет локальных фотографий.');
  }catch{if(mine===paint&&display())grid.textContent='Не удалось открыть выбранное фото.'}
 }
 inp.input.onchange=async()=>{
  const f=inp.input.files?.[0];if(!f)return;
  if(f.size>20_000_000){inp.input.value='';tell('Выбери фото до 20 МБ.');return}
  const date=dateSel(),u=URL.createObjectURL(f);
  try{
   const img=new Image();img.src=u;
   if(typeof img.decode==='function'){try{await img.decode()}catch(e){if(!img.complete||!img.naturalWidth)throw e}}
   else if(!img.complete)await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail});
   if(!img.naturalWidth)throw Error('image');
   const ratio=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
   const can=M('canvas');can.width=Math.max(1,Math.round(img.naturalWidth*ratio));can.height=Math.max(1,Math.round(img.naturalHeight*ratio));
   const ctx=can.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,can.width,can.height);ctx.drawImage(img,0,0,can.width,can.height);
   const blob=await new Promise(r=>can.toBlob(r,'image/jpeg',.78));
   if(!blob)throw Error('image');await pictureTask('readwrite',s=>s.put({id:id(),date,created:Date.now(),blob}));tell('Фото сохранено только на устройстве.');draw();
  }catch{tell('Не удалось сохранить фото. Попробуй JPEG или проверь память.')}finally{inp.input.value='';URL.revokeObjectURL(u)}
 };
 for(const v of [opt1,opt2])v.input.onchange=showPics;
 const update=()=>{const now=display();if(now===visible)return;visible=now;if(now)draw();else{token++;free();}};
 d.addEventListener('toggle',update);U.photos=update;queueMicrotask(()=>d.parentElement?.closest('details')?.addEventListener('toggle',update));
 window.addEventListener('pagehide',()=>{visible=false;token++;free();});window.addEventListener('pageshow',update);
 b.append(M('p','Фото не отправляются наружу и не входят в JSON-копию. Сохраняй нужные снимки отдельной кнопкой.','muted'),inp.l,row(opt1.l,opt2.l),grid);
}
function download(data,name,type){const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));const a=M('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2500)}
function csv(rows,name){const cell=x=>{let s=String(x??'');if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};download('\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n'),name,'text/csv;charset=utf-8')}
function exportKind(kind){
 const dates=Object.keys(db.days).sort();
 if(kind==='food')csv([['Дата','Приём','Продукт','Граммы','Ккал','Б','Ж','У','Клетчатка','Сахар','Соль','Источник'],...dates.flatMap(d=>db.days[d].food.map(x=>[d,x.meal,x.name,x.grams,x.k,x.p,x.f,x.c,x.fiber,x.sugar,x.salt,x.source]))],'FitAI-food.csv');
 if(kind==='gym')csv([['Дата','Упражнение','Мышцы','Подходы','Повторы','Кг','Суммарный объём','Тип','RPE','RIR','Группа','Заметка'],...dates.flatMap(d=>db.days[d].gym.flatMap(x=>x.setDetails?.length?x.setDetails.map(y=>[d,x.name,x.muscle,1,y.reps,y.weight,y.reps*y.weight,y.kind,y.rpe,y.rir,y.tag,y.note]):[[d,x.name,x.muscle,x.sets,x.reps,x.weight,x.sets*x.reps*x.weight,'Ранее записано','','','',x.note]]))],'FitAI-training.csv');
 if(kind==='measures'){const meas=state().measures||{};const keys=[...new Set([...dates.filter(d=>number(db.days[d].weight,1,1000)),...Object.keys(meas)])].sort();csv([['Дата','Вес, кг',...measureFields.map(([,label])=>label)],...keys.map(d=>[d,db.days[d]?.weight,...measureFields.map(([k])=>meas[d]?.[k])])],'FitAI-measures.csv')}
}
const themeQuery=typeof matchMedia==='function'?matchMedia('(prefers-color-scheme: light)'):{matches:false};
function applyTheme(){const choice=settings().theme;const effective=choice==='auto'?(themeQuery.matches?'light':'dark'):choice;document.documentElement.dataset.ultraTheme=effective;document.documentElement.dataset.ultimateAccent=settings().accent||'mint';document.querySelector('[name=theme-color]').content={light:'#eef4fb',oled:'#000000',dark:'#0c111b'}[effective]||'#101217'}
themeQuery.addEventListener?.('change',applyTheme);
function settingsCard(root){
 const c=title(root,'Настройки ELITE','Версия '+ver+' · данные на устройстве');
 const theme=field('Тема','select',{options:[['auto','Системная'],['dark','Тёмная'],['light','Светлая'],['oled','OLED']]});
 const accent=field('Акцент','select',{options:[['mint','Мятный'],['violet','Лавандовый'],['amber','Янтарный'],['ice','Ледяной']],value:settings().accent||'mint'});
 const rest=field('Отдых между подходами, сек.','number',{min:15,max:600,required:true});
 const unit=field('Рабочие веса в тренировке','select',{options:[['kg','Килограммы'],['lb','Фунты']]});
 const haptics=field('Вибрация, если поддерживается','checkbox');
 const setForm=M('form'),submit=M('button','Сохранить настройки','u-primary');submit.type='submit';
 for(const [f,v] of [[theme,settings().theme],[rest,settings().rest],[unit,settings().unit]])f.input.value=v;
 haptics.input.checked=settings().haptics;
 setForm.append(row(theme.l,accent.l),row(rest.l,unit.l),haptics.l,submit);
 setForm.onsubmit=e=>{e.preventDefault();if(!number(rest.input.valueAsNumber,15,600))return;
  if(change(x=>{x.settings={...settings(),theme:theme.input.value,accent:accent.input.value,rest:rest.input.valueAsNumber,unit:unit.input.value,haptics:haptics.input.checked}})){applyTheme();tell('Настройки сохранены.')}
 };
 c.append(setForm);
 const g=details(c,'Разные цели для тренировки и отдыха');
 const when=field('Тип дня','select',{options:[['gym','Тренировочный день'],['rest','День отдыха']]});
 const ks=[['k','Калории'],['p','Белки, г'],['f','Жиры, г'],['c','Углеводы, г']];
 const fs=ks.map(([k,n])=>[k,field(n,'number',{min:k==='k'?1200:1,max:k==='k'?7000:900,step:'any',required:true})]);
 const goals=M('form');const gsub=M('button','Сохранить цель','u-primary');gsub.type='submit';
 const fill=()=>{const v=settings().goals?.[when.input.value]||db.profile;for(const [k,f] of fs)f.input.value=v[k]};
 goals.onsubmit=e=>{e.preventDefault();const p=Object.fromEntries(fs.map(([k,f])=>[k,f.input.valueAsNumber]));if(Object.entries(p).some(([k,n])=>!number(n,k==='k'?1200:1,k==='k'?7000:900)))return;
  if(change(x=>{x.settings={...settings(),goals:{...settings().goals,[when.input.value]:p}}}))tell('Настройка цели сохранена.');
 };
 when.input.onchange=fill;g.d.addEventListener('toggle',fill);fill();
 goals.append(when.l,row(...fs.map(([,f])=>f.l)),gsub,B('Использовать обычную цель',()=>{change(x=>{const c={...settings(),goals:{...settings().goals}};delete c.goals[when.input.value];x.settings=c});fill()}));
 g.b.append(M('p','Это ручные ориентиры, не медицинские назначения.','muted'),goals);
 const rem=details(c,'Напоминания');
 const fields=[['water','Вода'],['gym','Тренировка'],['weight','Вес'],['diary','Дневник'],['week','Сводка в воскресенье']].map(([k,l])=>[k,field(l,'time',{value:settings().reminders?.[k]||''})]);
 rem.b.append(M('p','Показываются только когда приложение открыто. Фоновая отправка на iPhone не включена.','muted'),row(...fields.map(([,f])=>f.l)),B('Сохранить время',()=>{change(x=>{x.settings={...settings(),reminders:Object.fromEntries(fields.map(([k,f])=>[k,f.input.value]))}});tell('Напоминания сохранены.')}));
 const privacy=details(c,'Данные и версия');
 privacy.b.append(M('p','Для копии дневника, программ и настроек используй JSON. Архив фото скачивается отдельно в разделе «Резервная копия ELITE».','muted'),
  row(B('Питание CSV',()=>exportKind('food')),B('Тренировки CSV',()=>exportKind('gym')),B('Замеры CSV',()=>exportKind('measures'))),
  M('p','10.0.1 ATHLETE · тренировки по подходам, локальные фото, календарь и офлайн. Apple Health, Watch и облачная синхронизация не подключены.','muted'),
  B('Полностью сбросить данные',async()=>{
   if(prompt('Это удалит дневники, локальные фото и настройки. Сначала скачай копии. Для подтверждения введи УДАЛИТЬ:')!=='УДАЛИТЬ')return;
   try{if('indexedDB'in window)await pictureTask('readwrite',s=>s.clear());for(const k of ['fitai_v1','fitai_v1_pre_restore','fitai_v1_pre_migration','fitai_backup_meta'])localStorage.removeItem(k);location.reload()}
   catch{tell('Сброс не завершён: проверь настройки хранилища.')}
  },'secondary u-danger'));
}
const paths=[
 'M3 11 12 3l9 8v9h-6v-6H9v6H3z',
 'M6 3v7m4-7v7M8 3v18m8-18c-2 2-3 6-2 9h3v9m0-18v9',
 'M4 9v6m4-9v12m8-12v12m4-9v6M8 12h8',
 'M4 20V4m0 16h16M8 16l4-5 3 2 5-7',
 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8c0-3 3-5 7-5s7 2 7 5'
];
function navIcons(){
 const ns='http://www.w3.org/2000/svg';
 document.querySelectorAll('nav button').forEach((b,i)=>{
   const icon=document.createElementNS(ns,'svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('width','24');icon.setAttribute('height','24');
   const p=document.createElementNS(ns,'path');p.setAttribute('d',paths[i]);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.65');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');icon.append(p);
   b.querySelector('span')?.replaceChildren(icon);
 });
}
function initPWA(){
 if(!('serviceWorker'in navigator)||!/^https?:/.test(location.protocol))return;
 const control=M('aside',undefined,'u-update');control.hidden=true;control.setAttribute('aria-label','Обновление приложения');
 document.body.append(control);
 let reloadArmed=false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloadArmed) location.reload()});
 navigator.serviceWorker.getRegistration().then(existing=>{
  const prior=existing?.active?.scriptURL||existing?.waiting?.scriptURL;
  // Keep the installed script URL. The worker's verified release manifest defines the build,
  // not its registration query string, so subsequent activations do not repeat the prompt.
  const allowed=prior&&new URL(prior).origin===location.origin&&new URL(prior).pathname===new URL('./sw.js',location.href).pathname;
  return navigator.serviceWorker.register(allowed?prior:'./sw.js',{updateViaCache:'none'});
 }).then(reg=>{
  const ready=w=>{if(!w||!navigator.serviceWorker.controller)return;control.hidden=false;control.replaceChildren(M('span','Доступна новая версия FitAI.'),B('Обновить',()=>{reloadArmed=true;w.postMessage({type:'FITAI_ACTIVATE'})},'u-primary'))};
  ready(reg.waiting);
  reg.onupdatefound=()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed')ready(w)})};
  let lastCheck=0;
  const check=()=>{if(navigator.onLine&&Date.now()-lastCheck>60000){lastCheck=Date.now();reg.update().catch(()=>{});}};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  window.addEventListener('online',check);
  check();
 }).catch(()=>{});
}
function refresh(){
 applyTheme();
 const page=document.querySelector('.page.active')?.id;
 ensureLegacy(page);
 intelligence?.refresh(page);
 if(q('home').classList.contains('active'))renderHome();
 if(q('food').classList.contains('active'))U.refreshFood?.();
 if(q('gym').classList.contains('active')){renderSession();U.refreshLibrary?.();U.refreshTemplates?.()}
 if(page==='progress'){U.calendar?.();U.analytics?.();U.records?.();U.measures?.();U.recovery?.();U.achievements?.()}
 U.photos?.(page);
 for(const mod of elite)mod?.refresh?.(page);
 loadOnVisit(page);
}
function editSavedSet(i,j){
 const date=dateSel(),saved=db.days[date]?.gym[i],item=saved?.setDetails?.[j];if(!validSet(item))return;
 const prevWeight=settings().unit==='lb'?Math.round(item.weight*2.20462262*1000)/1000:item.weight;
 const text=prompt((settings().unit==='lb'?'Вес в фунтах':'Вес в кг')+'; повторы. Разделитель — точка с запятой.',prevWeight+'; '+item.reps);if(text===null)return;
 const [w,r,...extra]=text.split(';').map(x=>x.trim().replace(',','.'));
 if(extra.length||!/^\d+(?:\.\d+)?$/.test(w)||!/^\d+$/.test(r||'')){tell('Пример: 45,5; 8.');return}
 const replacement={...item,weight:Math.round(toKg(Number(w))*1000)/1000,reps:Number(r)};if(!validSet(replacement)){tell('Проверь вес и повторы.');return}
 if(diaryEdits.gym)clearDiaryEdit('gym');
 if(change((u,next)=>{const a=next.days[date]?.gym[i];if(!a?.setDetails?.[j])return false;a.setDetails[j]=replacement;
   const peak=(a.setDetails.filter(x=>x.kind!=='Разминка').sort((x,y)=>y.weight-x.weight||y.reps-x.reps)[0]||a.setDetails[0]);
   a.sets=a.setDetails.length;a.reps=peak.reps;a.weight=peak.weight;
 }))tell('Подход обновлён. Остальные подходы сохранены.');
}
window.FitUltra={refresh,validateBackup,foodMetadata,setFoodExtras,useBarcodeCache,barcodeProduct,effectiveGoals,sourceText,adjustWater,editSavedSet};
initHome();
const openedPages=new Set();
function ensureLegacy(page){
 if(!page||openedPages.has(page))return;
 openedPages.add(page);
 if(page==='food')catalogCard(q('ultra-food'));
 if(page==='gym'){sessionCard(q('ultra-gym'));libraryCard(q('ultra-gym'));templatesCard(q('ultra-gym'));}
 if(page==='progress'){
  const host=q('ultra-progress');
  calendarCard(host);analyticsCard(host);recordCard(host);measuresCard(host);recoveryCard(host);achievementsCard(host);
  if('indexedDB'in window&&typeof URL.createObjectURL==='function')photoCard(host);
 }
 if(page==='profile')settingsCard(q('ultra-profile'));
}
intelligence=window.initFitIntelligence?.({M,B,title,details,row,line,field,q,db:()=>db,state,change,needDay,fmt,shownWeight,today,effectiveGoals,show,tell});
const eliteCtx={M,B,title,details,row,line,field,q,db:()=>db,state,change,needDay,fmt,shownWeight,today,dateSel,show,tell,render,library,begin,finishSession,settings,activeElapsed,vibe,download,effectiveGoals,pictureTask,picturesDB,validateDiary:d=>validBackup(d)&&validateBackup(d),adoptDiary:d=>{db=diaryWriter.recover();loadProfile();weighHistoryUndo=null;refreshScanButtons();renderWeighHistories();render();}};
elite.push(window.FitEliteInterface?.init(eliteCtx));
const loadedElite=new Map();
function openElite(key,file,build){
 if(loadedElite.has(key))return loadedElite.get(key);
 const css=['elite-live','elite-nutrition','elite-report','ultimate-coach','ultimate-passport','ultimate-recovery','ultimate-food','neural-ocr','connect-data','athlete-cycles'].includes(file)
  ? new Promise(ok=>{const link=M('link');link.rel='stylesheet';link.href='./'+file+'.css?v='+ver;link.onload=ok;link.onerror=()=>{link.remove();ok();};document.head.append(link);})
  : Promise.resolve();
 const js=new Promise((ok,fail)=>{
  const script=M('script');script.src='./'+file+'.js?v='+ver;
  script.onload=ok;script.onerror=()=>{script.remove();fail(Error('FitAI module'));};
  document.head.append(script);
 });
 const promise=Promise.all([css,js]).then(async()=>{
  const mod=await build();
  if(mod!==undefined){elite.push(mod);mod?.refresh?.(document.querySelector('.page.active')?.id);}
  return mod;
 }).catch(error=>{loadedElite.delete(key);throw error;});
 loadedElite.set(key,promise);return promise;
}
const loadLive=()=>openElite('live','elite-live',()=>window.initEliteLive(eliteCtx));
let searchReady=false;
const searchTrigger=B('⌕',activateSearch,'secondary');
searchTrigger.classList.add('p7-search-trigger');
searchTrigger.setAttribute('aria-label','Поиск по FitAI');
searchTrigger.setAttribute('title','Поиск по FitAI · Ctrl/⌘ K');
const searchHeader=document.querySelector('header');
searchHeader?.classList.add('p7-search-header');
searchHeader?.append(searchTrigger);
function activateSearch(){
 openElite('perfection-search','perfection-search',()=>{
  const mod=window.initPerfectionSearch({...eliteCtx,trigger:searchTrigger,openLive:()=>loadLive().then(x=>x.open()).catch(()=>tell('Не удалось открыть LIVE.'))});
  searchReady=true;
  return mod;
 }).then(mod=>mod.open()).catch(()=>tell('Поиск пока не загрузился. Повтори попытку.'));
}
document.addEventListener('keydown',e=>{
 if(searchReady||e.isComposing||e.altKey||!(e.metaKey||e.ctrlKey)||String(e.key).toLowerCase()!=='k'||document.querySelector('dialog[open]'))return;
 e.preventDefault();activateSearch();
});
const loadCoach=()=>openElite('ultimate-coach','ultimate-coach',()=>window.initUltimateCoach(eliteCtx));
const loadPassport=()=>openElite('ultimate-passport','ultimate-passport',()=>window.initUltimatePassport(eliteCtx));
const loadRecovery=()=>openElite('ultimate-recovery','ultimate-recovery',()=>window.initUltimateRecovery(eliteCtx));
const loadFoodPro=()=>openElite('ultimate-food','ultimate-food',()=>{const f=window.initUltimateFood(eliteCtx);window.fitUltimateFood=f;return f;});
const loadOCR=()=>openElite('neural-ocr','neural-ocr',()=>window.initNeuralOCR(eliteCtx));
const loadFacts=()=>openElite('neural-facts','neural-facts',()=>window.initNeuralFacts(eliteCtx));
const loadCycles=()=>openElite('athlete-cycles','athlete-cycles',()=>window.initAthleteCycles(eliteCtx));
const loadAnalytics=()=>openElite('athlete-analytics','athlete-analytics',()=>window.initAthleteAnalytics(eliteCtx));
const loadDataCenter=()=>openElite('connect-data','connect-data',()=>window.initConnectData(eliteCtx));
const loadBackup=()=>openElite('backup','elite-backup',()=>{const b=window.FitEliteBackup.init(eliteCtx);window.fitUltimateBackup=b;return b;});
const loadVoice=()=>openElite('voice','elite-voice',async()=>{
 const live=await loadLive();
 const voice=window.FitEliteVoice.init({...eliteCtx,live});
 live.voiceHost?.addEventListener('fitai-live-closed',()=>voice.cancel());
 return voice;
});
let previousPage;
const panelStatus=new Map();
function loadOnVisit(page){
 const old=previousPage;previousPage=page;
 if(old===page)return;
 const tasks={
  gym:['ultra-gym',()=>Promise.all([loadLive(),loadVoice(),loadCoach(),loadFacts(),loadCycles()])],
  food:['ultra-food',()=>Promise.all([openElite('nutrition','elite-nutrition',()=>window.initEliteNutrition(eliteCtx)),loadVoice(),loadFoodPro().then(loadOCR)])],
  progress:['ultra-progress',()=>Promise.all([openElite('report','elite-report',()=>window.initEliteReport(eliteCtx)),loadCoach(),loadPassport(),loadRecovery(),loadAnalytics()])],
  profile:['ultra-profile',()=>Promise.all([loadBackup(),loadDataCenter()])]
 };
 if(!tasks[page]||panelStatus.get(page)==='ready'||panelStatus.get(page)==='loading')return;
 const [host,start]=tasks[page];
 panelStatus.set(page,'loading');
 const status=M('p','Открываю инструменты ELITE…','muted');status.setAttribute('role','status');q(host).append(status);
 start().then(()=>{panelStatus.set(page,'ready');status.remove();}).catch(()=>{
  panelStatus.delete(page);
  status.replaceChildren(M('span','Инструменты ELITE ещё недоступны. Обычный дневник работает. '),B('Повторить загрузку',()=>{status.remove();previousPage=null;loadOnVisit(page);}));
 });
}
q('home').querySelector('.quick-actions')?.append(B('LIVE',async()=>{
 try{const live=await loadLive();if(q('home').classList.contains('active')||q('gym').classList.contains('active'))live.open();}
 catch{tell('Не удалось открыть LIVE. Обычная тренировка доступна в Зале.');}
},'u-primary'));
navIcons();sourceText();render();window.FitUltra.booted=true;initPWA();refreshTimers();
setInterval(refreshTimers,500);document.addEventListener('visibilitychange',refreshTimers);
})();
