(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.initEliteNutrition=api.init;
})(globalThis,()=>{
 'use strict';
 const fields=['k','p','f','c'], nutrients=[...fields,'fiber','sugar','salt'];
 const list=a=>Array.isArray(a)?a:[];
 const pos=x=>Number.isFinite(x)&&x>0;
 const nameKey=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim().replace(/\s+/gu,' ');
 const valid=x=>x&&nameKey(x.name)&&pos(x.grams)&&x.grams<=10000&&fields.every(k=>Number.isFinite(x[k])&&x[k]>=0);
 const total=a=>Object.fromEntries(fields.map(k=>[k,list(a).reduce((s,x)=>s+(Number.isFinite(x?.[k])&&x[k]>=0?x[k]:0),0)]));
 function remaining(goal,foods){
  const used=total(foods);
  return Object.fromEntries(fields.map(k=>[k,Math.max(0,(Number.isFinite(goal?.[k])?goal[k]:0)-used[k])]));
 }
 function pickRecipes(recipes,budget,limit=6){
  if(fields.every(k=>!pos(budget[k])))return [];
  return list(recipes).flatMap(r=>{
   if(!r||!nameKey(r.name)||!list(r.items).length||!r.items.every(valid))return [];
   const v=total(r.items);
   if(!pos(v.k))return [];
   let score=0,overs=[];
   for(const [i,k] of fields.entries()){
    const cap=budget[k],ref=Math.max(cap,[150,15,10,20][i]);
    const overflow=Math.max(0,v[k]-cap);
    if(overflow>.0001)overs.push(k);
    score+=[2.5,1.3,1,1][i]*(Math.abs(cap-v[k])+overflow*3)/ref;
   }
   return [{r,v,score,overs}];
  }).sort((a,b)=>a.score-b.score||a.r.name.localeCompare(b.r.name)).slice(0,limit);
 }
 function scaleFood(item,grams,meal){
  if(!valid(item)||!pos(grams)||grams>10000)return null;
  const f={...item,name:item.name.trim(),grams,meal};
  delete f.intelMenu;
  // Densities come only from recorded macro totals and the recorded portion.
  for(const k of nutrients)if(Number.isFinite(item[k])&&item[k]>=0)f[k]=Math.round(item[k]*grams/item.grams*10000)/10000;
  return f;
 }
 function analogs(item,catalog,limit=5){
  if(!valid(item))return [];
  return list(catalog).flatMap(x=>{
   if(!valid(x)||nameKey(item.name)===nameKey(x.name))return [];
   const f=scaleFood(x,item.grams,item.meal);
   const v=fields.reduce((s,k)=>s+Math.abs(item[k]-f[k])/Math.max(item[k],k==='k'?80:5),0);
   return [{f,v}];
  }).sort((a,b)=>a.v-b.v||a.f.name.localeCompare(b.f.name)).slice(0,limit);
 }
 function dates(start,n){
  if(typeof start!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(start))return [];
  const t=Date.parse(start+'T00:00:00Z');
  if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==start)return [];
  return Array.from({length:n},(_,i)=>new Date(t+i*864e5).toISOString().slice(0,10));
 }
 function groceries(days,start,source='foodPlan'){
  if(source!=='foodPlan'&&source!=='food')return [];
  const grouped=new Map();
  for(const d of dates(start,7)){
   for(const x of list(days?.[d]?.[source])){
    if(!nameKey(x?.name)||!pos(x.grams))continue;
    const k=nameKey(x.name),p=grouped.get(k);
    if(p){p.grams+=x.grams;p.parts++;}
    else grouped.set(k,{name:x.name.trim(),grams:x.grams,parts:1});
   }
  }
  return [...grouped.values()].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 }
 function init({M,B,details,row,field,q,db,state,change,needDay,fmt,dateSel,tell,effectiveGoals}){
  const host=q('ultra-food');
  if(!host)return {refresh(){}};
  const {d,b}=details(host,'SMART NUTRITION · конструктор и покупки');
  d.classList.add('elite-nutrition');
  const label={k:'ккал',p:'Б',f:'Ж',c:'У'};
  const macros=v=>fmt(v.k)+' ккал · Б '+fmt(v.p)+' · Ж '+fmt(v.f)+' · У '+fmt(v.c)+' г';
  const display=x=>fmt(x.grams)+' г · '+macros(x);
  const meals=['Завтрак','Обед','Ужин','Перекус','До тренировки','После тренировки'];
  const meal=field('Приём пищи','select',{options:meals});
  const recipe=field('Сохранённый рецепт','select',{options:[['','Выбери рецепт']]});
  const source=field('Продукт из записей','select',{options:[['','Выбери продукт']]});
  const grams=field('Граммы','number',{min:1,max:10000,step:'any',value:'100'});
  const start=field('Первый день списка','date',{value:dateSel()});
  const groceriesSource=field('Основа списка','select',{options:[['foodPlan','Запланированные блюда'],['food','Фактические записи']]});
  const info=M('p','','muted'), suggestions=M('div',undefined,'el-n-grid'), preview=M('div'), groceryList=M('div');
  info.setAttribute('role','status');
  let draft=[], catalogue=[], currentRecipes=[], applyText='';
  const alternatives=new Set();
  function findCatalog(){
   const found=new Map();
   const add=x=>{if(valid(x)&&!found.has(nameKey(x.name)))found.set(nameKey(x.name),x);};
   for(const f of list(state().foods))add(f);
   for(const r of list(state().recipes))for(const f of list(r?.items))add(f);
   const all=db().days||{};
   for(const day of Object.keys(all).filter(k=>k<=dateSel()).sort().reverse().slice(0,180))
    for(const f of list(all[day]?.food))add(f);
   return [...found.values()].sort((a,b)=>a.name.localeCompare(b.name,'ru')).slice(0,750);
  }
  function queue(xs){
   if(!xs.length||draft.length+xs.length>300)return tell('Проверь данные: до 300 позиций в черновике.');
   draft=draft.concat(xs);draw();
  }
  function recipeItems(r){
   return list(r?.items).map(x=>scaleFood(x,x?.grams,meal.input.value)).filter(Boolean);
  }
  function apply(type,xs){
   const date=dateSel();
   if(!xs.length||!dates(date,1).length)return tell('Нет позиций или не выбрана дата.');
   if(!confirm((type==='food'?'Записать в дневник как съеденное':'Добавить в план, не записывая как съеденное')+' на '+date+': '+xs.length+' поз.?'))return false;
   if(!change((u,next)=>{
    const day=needDay(next,date);
    (day[type] ||= []).push(...xs.map(x=>({...x})));
   }))return false;
   applyText=type==='food'?'Добавлено в дневник.':'Добавлено в план.';
   tell(applyText);return true;
  }
  const opts=(select,data,blank,make)=>{
   const prev=select.selectedOptions[0]?.textContent;
   select.replaceChildren(new Option(blank,''),...data.map((x,i)=>new Option(make(x),String(i))));
   const same=[...select.options].find(o=>o.textContent===prev);if(same)select.value=same.value;
  };
  function draw(){
   if(!d.open)return;
   const at=dateSel(),day=db().days[at]||{};
   const budget=remaining(effectiveGoals(day),[...list(day.food),...draft]);
   const picks=pickRecipes(currentRecipes,budget);
   info.textContent=at+' · Осталось после дневника и черновика: '+macros(budget)+'. '+applyText;
   suggestions.replaceChildren(...(picks.length?picks.map(({r,v,overs})=>{
    const a=M('article',undefined,'el-n-recipe');
    a.append(M('strong',r.name),M('p',macros(v),'muted'),M('small',overs.length?'Превышает остаток: '+overs.map(k=>label[k]).join(', ')+'.':'Помещается в текущий остаток.'),
     row(B('В конструктор: '+r.name,()=>queue(recipeItems(r))),B('В дневник: '+r.name,()=>{if(apply('food',recipeItems(r)))draw();})));
    return a;
   }):[M('p','Нет подходящих данных: проверь цели, остаток КБЖУ и сохранённые рецепты.','muted')]));
   const cards=draft.map((x,i)=>{
    const l=M('article',undefined,'el-n-recipe');
    const g=field('Граммы · '+x.name,'number',{min:1,max:10000,step:'any',value:String(x.grams)});
    g.input.addEventListener('change',()=>{
     const f=scaleFood(draft[i],g.input.valueAsNumber,x.meal);
     if(!f){tell('Введи от 1 до 10 000 г.');g.input.value=x.grams;return;}
     draft[i]=f;draw();
    });
    l.append(M('strong',x.name),M('p',x.meal+' · '+display(x),'muted'),row(g.l,B('Аналоги: '+x.name,()=>{alternatives.has(i)?alternatives.delete(i):alternatives.add(i);draw();}),B('Убрать: '+x.name,()=>{draft.splice(i,1);alternatives.clear();draw();},'del')));
    if(alternatives.has(i)){
     const options=analogs(x,catalogue);
     l.append(M('p','Сравнение КБЖУ на тот же вес. Это не гарантия совпадения состава или отсутствия аллергенов.','muted'));
     if(!options.length)l.append(M('p','Нет других продуктов с известными КБЖУ.','muted'));
     for(const {f} of options)l.append(row(M('span',f.name+' · '+display(f)),B('Заменить на '+f.name,()=>{draft[i]=f;alternatives.delete(i);draw();})));
    }
    return l;
   });
   preview.replaceChildren(...cards);
   if(!draft.length)preview.append(M('p','Добавь рецепт или отдельный продукт. Черновик не меняет дневник.','muted'));
   else {
    preview.append(M('p','Итого в черновике: '+macros(total(draft))),row(
     B('Сохранить рацион в план',()=>{if(apply('foodPlan',draft)){draft=[];alternatives.clear();draw();drawGroceries();}},'u-primary'),
     B('Записать рацион в дневник',()=>{if(apply('food',draft)){draft=[];alternatives.clear();draw();drawGroceries();}})));
   }
  }
  function drawGroceries(){
   if(!d.open)return;
   const xs=groceries(db().days,start.input.value,groceriesSource.input.value);
   const until=dates(start.input.value,7).at(-1);
   const text=xs.map(x=>x.name+' — '+fmt(x.grams)+' г').join('\n');
   groceryList.replaceChildren(M('p',until?start.input.value+' → '+until:'Выбери дату.','muted'));
   if(!xs.length){groceryList.append(M('p','На этом отрезке нет позиций с весом.','muted'));return;}
   const l=M('ul',undefined,'el-n-shopping');
   for(const x of xs)l.append(M('li',x.name+' — '+fmt(x.grams)+' г'));
   const fallback=field('Список покупок для ручного копирования','textarea',{readOnly:true,value:text});
   fallback.l.hidden=true;
   groceryList.append(l,B('Скопировать список покупок',async()=>{
    try{await navigator.clipboard.writeText(text);tell('Список скопирован.');}
    catch{fallback.l.hidden=false;fallback.input.focus();fallback.input.select();}
   }),fallback.l);
  }
  b.append(info,M('h4','Блюда под остаток КБЖУ'),suggestions,M('h4','Конструктор рациона'),row(meal.l,recipe.l),
   B('Добавить выбранный рецепт',()=>{if(recipe.input.value==='')return tell('Выбери рецепт.');queue(recipeItems(currentRecipes[Number(recipe.input.value)]));}),
   row(source.l,grams.l),B('Добавить продукт',()=>{
    const f=source.input.value===''?null:scaleFood(catalogue[Number(source.input.value)],grams.input.valueAsNumber,meal.input.value);
    if(!f)return tell('Выбери продукт и укажи вес до 10 000 г.');
    queue([f]);
   }),preview,M('h4','Список покупок на неделю'),row(start.l,groceriesSource.l),
   M('p','Суммируются записанные граммы одинаково названных позиций. Если рецепт сохранён как одно готовое блюдо, оно не раскладывается на ингредиенты. Вес не пересчитывается в сырой продукт, упаковки или потери при готовке.','muted'),groceryList);
  let draftDate=dateSel();
  const refresh=page=>{
   if(page!=='food'||!d.open)return;
   const now=dateSel();
   if(now!==draftDate&&draft.length){draft=[];alternatives.clear();applyText='На другой дате черновик очищен. Сохранённые данные не изменились.';}
   draftDate=now;
   catalogue=findCatalog();currentRecipes=list(state().recipes).filter(x=>x&&list(x.items).length);
   opts(recipe.input,currentRecipes,'Выбери рецепт',x=>x.name);
   opts(source.input,catalogue,'Выбери продукт',x=>x.name);
   draw();drawGroceries();
  };
  d.addEventListener('toggle',()=>refresh('food'));
  for(const f of [start,groceriesSource])f.input.addEventListener('change',drawGroceries);
  return {refresh};
 }
 return {init,remaining,pickRecipes,scaleFood,analogs,groceries,dates,total};
});
