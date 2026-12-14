(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.initPerfectionSearch=api.init;})(globalThis,()=>{
'use strict';
const list=x=>Array.isArray(x)?x:[];
const clean=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim();
const actions=[
 ['Главная','home','день цели графики'],
 ['Питание','food','еда продукты КБЖУ калории рецепты'],
 ['Зал','gym','тренировки упражнения подходы веса'],
 ['Прогресс','progress','вес замеры фото календарь история отчёт паспорт'],
 ['Профиль','profile','настройки тема данные копия резерв'],
 ['Открыть LIVE тренировку','live','зал таймер начать подходы'],
 ['Ввести продукт','food','добавить еда дневник','foodForm'],
 ['Записать вес тела','progress','взвеситься масса замеры','weightForm']
];
function collect(db){
 const out=actions.map(([title,page,terms,target])=>({title,kind:'Действие',page,terms,target}));
 const ultra=db?.ultra||{};
 const add=(title,kind,page,target,date,terms,extra)=>{if(clean(title))out.push({title,kind,page,target,date,terms,extra})};
 for(const f of list(ultra.foods))add(f?.name,'Каталог','food','ultra-food',null,'еда продукт '+f?.code);
 for(const r of list(ultra.recipes))add(r?.name,'Рецепт','food','ultra-food',null,'рецепт еда '+list(r?.items).map(x=>x?.name||'').join(' '));
 for(const d of Object.keys(db?.days||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort().reverse()){
  const x=db.days[d];if(!x)continue;
  for(const f of list(x.food))add(f?.name,'Дневник питания','food','foodList',d,'еда продукт '+(f?.meal||''));
  for(const f of list(x.gym))add(f?.name,'Тренировка','gym','gymList',d,'зал подходы упражнение '+(f?.muscle||''));
  if(typeof x.weight==='number'&&Number.isFinite(x.weight)&&x.weight>0)
   add('Вес тела: '+x.weight+' кг','Взвешивание','progress','weightList',d,'вес взвешивание масса '+String(x.weight).replace('.',','));
 }
 return out;
}
function search(index,query,limit=24){
 const v=clean(query).slice(0,120), words=v.split(/\s+/).filter(Boolean);
 if(!words.length)return index.filter(x=>x.kind==='Действие').slice(0,limit);
 const hits=[];
 for(const item of index){
  const title=clean(item.title), rest=clean([item.kind,item.terms,item.date].filter(Boolean).join(' '));
  if(!words.every(w=>title.includes(w)||rest.includes(w)))continue;
  const rank=(title===v?18:title.startsWith(v)?9:title.includes(v)?5:0)+words.filter(w=>title.includes(w)).length*2;
  hits.push([item,rank]);
 }
 return hits.sort((a,b)=>b[1]-a[1]||((b[0].date||'').localeCompare(a[0].date||''))).slice(0,limit).map(x=>x[0]);
}
function init({M,B,q,db,show,openLive,trigger:existing}){
 const header=document.querySelector('header');
 if(!header)return {};
 const trigger=existing||B('⌕',()=>open(),'secondary');trigger.classList.add('p7-search-trigger');
 trigger.setAttribute('aria-label','Поиск по FitAI');trigger.setAttribute('title','Поиск по FitAI · Ctrl/⌘ K');
 header.classList.add("p7-search-header");if(!existing)header.append(trigger);
 const dialog=M('dialog',undefined,'p7-search');dialog.setAttribute('aria-label','Поиск по FitAI');dialog.hidden=true;
 const top=M('div',undefined,'p7-search-top');
 const form=M('form');form.setAttribute('role','search');
 const input=M('input');input.type='search';input.autocomplete='off';input.maxLength=120;input.placeholder='Рецепт, упражнение, дата…';input.setAttribute('aria-label','Поисковый запрос');
 const closeButton=B('Закрыть',()=>close(),'secondary');
 const items=M('div',undefined,'p7-search-results');
 const status=M('p','','muted');status.setAttribute('role','status');
 top.append(M('h2','Поиск по FitAI'),closeButton);form.append(input);
 dialog.append(top,form,status,items);document.body.append(dialog);
 let entries=[],buttons=[],index=-1,previous=null,native=false,visible=false;
 const qDay=()=>q('day');
 function select(it){
  close();if(it.page==='live'){openLive?.();return;}
  if(it.date&&qDay())qDay().value=it.date;
  show(it.page);if(it.target)q(it.target)?.scrollIntoView?.({block:'start'});
 }
 function update(){
  const found=search(entries,input.value);index=-1;
  status.textContent=found.length?'Показано: '+found.length:'Совпадений нет.';
  buttons=found.map(it=>{
   const b=B('',()=>select(it),'secondary');
   b.append(M('strong',it.title),M('small',it.kind+(it.date?' · '+it.date:''),'muted'));
   return b;
  });items.replaceChildren(...buttons);items.scrollTop=0;
 }
 function open(){
  if(visible)return;
  if(document.querySelector('dialog[open]'))return;
  previous=document.activeElement;entries=collect(db());input.value='';update();visible=true;dialog.hidden=false;
  native=false;try{dialog.showModal();native=true;}catch{dialog.open=true;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');}
  input.focus({preventScroll:true});
 }
 function cleanClose(){
  if(!visible)return;
  visible=false;native=false;dialog.hidden=true;entries=[];buttons=[];items.replaceChildren();
  if(previous?.isConnected)previous.focus({preventScroll:true});previous=null;
 }
 function close(){
  if(!visible)return;
  if(native)dialog.close();else dialog.open=false;
  cleanClose();
 }
 dialog.addEventListener('close',cleanClose);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();close();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   if(!buttons.length)return;e.preventDefault();
   const pos=buttons.indexOf(document.activeElement);
   index=pos<0?(e.key==='ArrowDown'?0:buttons.length-1):(pos+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
   buttons[index].focus();return;
  }
  if(e.key==='Tab'&&!native){
   const order=[closeButton,input,...buttons],now=order.indexOf(document.activeElement);
   if(e.shiftKey&&now===0){e.preventDefault();order.at(-1).focus();}
   else if(!e.shiftKey&&now===order.length-1){e.preventDefault();order[0].focus();}
  }
 });
 form.addEventListener('submit',e=>{e.preventDefault();(buttons[index]||buttons[0])?.click();});
 input.addEventListener('input',update);
 document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&!e.altKey&&String(e.key).toLowerCase()==='k'&&!e.isComposing){
   if(document.querySelector('dialog[open]')&&!visible)return;e.preventDefault();
   if(visible)close();else open();
  }
 });
 return {open,refresh(){}};
}
return {collect,search,init};
});
