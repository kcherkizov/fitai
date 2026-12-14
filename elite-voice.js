/* FitAI ELITE voice commands. The browser handles speech; text parsing is local. */
(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FitEliteVoice=api;
})(globalThis,()=>{
 'use strict';
 const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim().replace(/\s+/gu,' ');
 const units={ноль:0,один:1,одна:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,одиннадцать:11,двенадцать:12,тринадцать:13,четырнадцать:14,пятнадцать:15,шестнадцать:16,семнадцать:17,восемнадцать:18,девятнадцать:19};
 const tens={двадцать:20,тридцать:30,сорок:40,пятьдесят:50,шестьдесят:60,семьдесят:70,восемьдесят:80,девяносто:90};
 const hundreds={сто:100,двести:200,триста:300,четыреста:400,пятьсот:500,шестьсот:600,семьсот:700,восемьсот:800,девятьсот:900};
 function num(text){
  const v=norm(text);if(v==="полтора"||v==="полторы")return 1.5;
  if(/^\d{1,5}([.,]\d{1,3})?$/.test(v))return +v.replace(',','.');
  if(v.endsWith(' с половиной')){const n=num(v.replace(/ с половиной$/u,''));return n===null?null:n+.5}
  if(!v)return null;
  let n=0,limit=1000;
  for(const w of v.split(' ')){
   const value=units[w]??tens[w]??hundreds[w];
   if(!Number.isInteger(value)||value>=limit)return null;
   n+=value;limit=value>=100?100:value>=20?10:0;
  }
  return n;
 }
 const safe=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
 function parse(input){
  const s=norm(input).slice(0,200).replace(/[.!?;]+$/,'').replace(/,\s+/gu,' ');
  let m=s.match(/^(?:таймер|отдых)\s+(?:на\s+)?(.+?)\s*(мин(?:ут[аыу]?)?|сек(?:унд[аыу]?)?)$/u);
  if(m){
   const base=num(m[1]),seconds=base===null?null:base*(m[2].startsWith('мин')?60:1);
   return safe(seconds,5,600)&&Number.isInteger(seconds)?{type:'timer',seconds}:null;
  }
  m=s.match(/^(?:подход\s+)?(.+?)\s*(?:кг|килограмм(?:а|ов)?)\s*(?:на\s+)?(.+?)\s*(?:повтор(?:а|ов|ение|ения|ений)?)$/u);
  if(m){
   const weight=num(m[1]),reps=num(m[2]);
   return safe(weight,0,5000)&&safe(reps,1,1000)&&Number.isInteger(reps)?{type:'set',weight,reps}:null;
  }
  if(/^(?:еда|добавь|запиши)\s/.test(s)){
   const body=s.replace(/^\S+\s+/,'').replace(/\s*(?:грамм(?:а|ов)?|г)$/u,'');
   if(body===s.replace(/^\S+\s+/,''))return null;
   const tokens=body.split(' ');
   for(let i=1;i<tokens.length;i++){
    const name=tokens.slice(0,i).join(' '),grams=num(tokens.slice(i).join(' '));
    if(safe(grams,1,10000)&&/[а-яa-z]/u.test(name)&&name.length<=120&&!/(?:^|\s)[−-]$/.test(name))
     return {type:'food',name,grams};
   }
  }
  return null;
 }
 function foodMatch(cmd,profile,day){
  const matches=new Map();
  const take=f=>{
   if(norm(f?.name)!==cmd.name||!safe(f.grams,1,10000)||!['k','p','f','c'].every(k=>safe(f[k],0,100000)))return;
   const factor=cmd.grams/f.grams;
   const item={name:f.name,grams:cmd.grams,source:f.source||'Мой дневник',meal:'Перекус'};
   for(const k of ['k','p','f','c','fiber','salt','sugar'])if(safe(f[k],0,100000))item[k]=Math.round(f[k]*factor*1000)/1000;
   if(!['k','p','f','c'].every(k=>safe(item[k],0,100000)))return;
   const signature=['k','p','f','c'].map(k=>Math.round(item[k]*10)).join('|');
   if(!matches.has(signature))matches.set(signature,item);
  };
  (profile?.foods||[]).forEach(take);
  Object.keys(day||{}).sort().reverse().slice(0,60).forEach(d=>(day[d].food||[]).forEach(take));
  return matches.size===1?[...matches.values()][0]:null;
 }
 function init(ctx){
  const {M,B,details,row,field,q,db,state,change,needDay,dateSel,fmt,tell,show,live}=ctx;
  let recognition,sequence=0,activeStop=null;
  function cancel(){
   if(activeStop){activeStop();activeStop=null;}
   sequence++;try{recognition?.abort()}catch{}recognition=null;
  }
  function ui(host,mode){
   const form=details(host,'Голос и текст · команды');
   const input=field('Команда на русском','text',{maxLength:200,placeholder:mode==='food'?'Еда гречка 150 граммов':'Подход 60 кг 8 повторов'});
   const message=M('p','','muted');message.setAttribute('role','status');
   const result=M('div',undefined,'e5-voice-preview');
   const clear=()=>{result.replaceChildren();};
   input.input.addEventListener('input',clear);
   const preview=()=>{
    clear();
    const cmd=parse(input.input.value);
    if(!cmd||(mode==='food'&&cmd.type!=='food')||(mode==='gym'&&cmd.type==='food')){
     message.textContent=mode==='food'?'Пример: «еда гречка 150 граммов». Нужно точное имя из дневника или каталога.':'Примеры: «подход 60 килограммов 8 повторов» или «таймер 90 секунд».';
     return;
    }
    message.textContent='Проверь данные перед подтверждением.';
    const current=live?.selection?.();
    if(cmd.type==='food'){
     const date=dateSel(), food=foodMatch(cmd,state(),db().days);
     if(!food){message.textContent='Нет однозначной записи с таким названием. Введи продукт и КБЖУ вручную или выбери его из каталога.';return;}
     const meal=field('Приём пищи','select',{options:['Завтрак','Обед','Ужин','Перекус'],value:food.meal});
     result.append(M('p',food.name+' · '+fmt(food.grams)+' г · '+fmt(food.k)+' ккал · Б '+fmt(food.p)+' / Ж '+fmt(food.f)+' / У '+fmt(food.c)+' г · '+date),
      meal.l,B('Подтвердить: записать продукт',()=>{
       if(dateSel()!==date){clear();message.textContent='Дата изменилась. Проверь команду заново.';return}
       if(change((u,data)=>needDay(data,date).food.push({...food,meal:meal.input.value}))){clear();input.input.value='';message.textContent='Продукт записан.';}
      },'u-primary'));
    }else{
     if(!current?.sessionId||(cmd.type==='set'&&(!current.name||!Number.isInteger(current.exerciseIndex)))){message.textContent='Сначала начни тренировку'+(cmd.type==='set'?' и выбери упражнение.':'.');return;}
     result.append(M('p',cmd.type==='set'?current.name+': '+fmt(cmd.weight)+' кг × '+cmd.reps:'Таймер отдыха: '+cmd.seconds+' сек.'),
      B(cmd.type==='set'?'Подтвердить: записать подход':'Подтвердить: запустить таймер',()=>{
       const ok=cmd.type==='set'?live.saveSet({...cmd,...current}):live.startRest(cmd.seconds,current.sessionId);
       if(ok){clear();input.input.value='';message.textContent=cmd.type==='set'?'Подход записан.':'Таймер запущен.';}
       else {clear();message.textContent='Тренировка или выбранное упражнение изменились. Проверь команду заново.';}
      },'u-primary'));
    }
   };
   const recCtor=window.SpeechRecognition||window.webkitSpeechRecognition;
   const mic=B('Сказать команду',()=>{
    cancel();clear();
    let r;
    try{r=new recCtor()}catch{message.textContent='Речь недоступна. Введи команду вручную.';return}
    const token=++sequence;recognition=r;
    r.lang='ru-RU';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
    message.textContent='Слушаю…';mic.disabled=true;let done=false,timer;
    activeStop=()=>{clearTimeout(timer);mic.disabled=false;message.textContent='Прослушивание остановлено. Можно набрать команду.';};
    const end=()=>{clearTimeout(timer);mic.disabled=false;recognition=null;activeStop=null;};
    r.onresult=e=>{
     if(token!==sequence)return;
     const text=e.results?.[0]?.[0]?.transcript;
     if(!text)return;
     done=true;input.input.value=text.slice(0,200);preview();
    };
    r.onerror=()=>{if(token!==sequence)return;done=true;end();message.textContent='Распознавание недоступно. Проверь разрешение на микрофон или набери команду.';};
    r.onend=()=>{if(token!==sequence)return;end();if(!done)message.textContent='Не услышал команду. Повтори или набери её.';};
    try{r.start();timer=setTimeout(()=>{if(token===sequence)cancel();},18000);}catch{end();message.textContent='Не удалось включить микрофон. Набери команду.';}
   });
   const actions=row(B('Проверить команду',preview));
   if(typeof recCtor==='function'&&window.isSecureContext)actions.prepend(mic);
   else message.textContent='В этом режиме нет распознавания речи. Используй текст или обычную форму.';
   form.b.append(M('p','Запуск только по кнопке. Браузер может использовать свой сервис распознавания. FitAI не записывает аудио и ничего не сохраняет без подтверждения.','muted'),input.l,actions,message,result);
   form.d.addEventListener('toggle',()=>{if(!form.d.open){cancel();clear();}});
  }
  ui(q('ultra-food'),'food');ui(q('ultra-gym'),'gym');
  if(live?.voiceHost)ui(live.voiceHost,'gym');
  let lastPage;
  window.addEventListener('pagehide',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  return {refresh(page){if(lastPage&&page!==lastPage)cancel();lastPage=page;},cancel};
 }
 return {parse,num,foodMatch,init};
});
