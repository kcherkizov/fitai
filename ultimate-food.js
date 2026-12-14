(function(root,factory){const api=Object.freeze(factory());if(typeof module==='object'&&module.exports)module.exports=api;else root.initUltimateFood=api.init})(globalThis,()=>{
'use strict';
const fields=['k','p','f','c'], list=x=>Array.isArray(x)?x:[], norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/gu,' ');
const finite=(x,l,h)=>typeof x==='number'&&Number.isFinite(x)&&x>=l&&x<=h;
const token=s=>typeof s==='string'&&/^[a-z0-9_]{2,64}$/.test(s);
const valid=x=>x&&norm(x.name)&&finite(x.grams,1,10000)&&fields.every(k=>finite(x[k],0,100000));
const median=a=>{const b=[...a].sort((a,b)=>a-b);return b.length?(b[(b.length-1)>>1]+b[b.length>>1])/2:null};
function labels(days,label,asOf){
 if(!token(label))return [];
 const matching=new Map();
 for(const date of Object.keys(days||{}).filter(d=>d<=asOf).sort().reverse().slice(0,200)){
  for(const f of list(days[date]?.food)){
   if(f?.ultimateFoodClass!==label||!valid(f))continue;
   const key=norm(f.name);const g=matching.get(key)||{sample:f,count:0,weights:[],density:Object.fromEntries(fields.map(k=>[k,[]]))};
   g.count++;
   if(g.weights.length<40){g.weights.push(f.grams);for(const k of fields)g.density[k].push(f[k]*100/f.grams);}
   matching.set(key,g);
  }
 }
 return [...matching.values()].sort((a,b)=>b.count-a.count).slice(0,3).map(g=>({name:g.sample.name,count:g.count,grams:Math.round(median(g.weights)),density:Object.fromEntries(fields.map(k=>[k,Math.round(median(g.density[k])*10)/10]))}));
}
function ingredients(recipes,query){
 const words=norm(query).split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean).slice(0,20);
 if(!words.length)return [];
 return list(recipes).filter(r=>r&&list(r.items).length&&r.items.every(valid)).map(r=>{
  const parts=r.items.map(x=>norm(x.name)), matched=words.filter(w=>parts.some(x=>x===w||x.split(/[^\p{L}\p{N}]+/u).includes(w)));
  return {r,matched,notListed:r.items.filter(x=>!matched.some(w=>norm(x.name)===w||norm(x.name).split(/[^\p{L}\p{N}]+/u).includes(w))).map(x=>x.name)};
 }).filter(x=>x.matched.length).sort((a,b)=>b.matched.length-a.matched.length||a.notListed.length-b.notListed.length).slice(0,8);
}
function slots(recipes,ids){
 if(!Array.isArray(ids)||ids.length!==3||ids.some(x=>typeof x!=='string'||!x)||new Set(ids).size!==3)return null;
 const names=['Завтрак','Обед','Ужин'];
 const rows=ids.map(id=>list(recipes).find(r=>r?.id===id));
 if(rows.some(r=>!r||!list(r.items).length||!r.items.every(valid)))return null;
 return rows.flatMap((r,i)=>r.items.map(x=>({...x,meal:names[i]})));
}
function parseLabel(text){
 const raw=String(text??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[  ]/g,' ').slice(0,5000);
 if(!raw||/на\s+порци[юя]|per\s+serving|на\s+1\s*порц/i.test(raw))return {};
 const num='(\\d{1,4}(?:[.,]\\d{1,3})?)';
 const patterns={
  k:[new RegExp(num+'\\s*(?:ккал|kcal)\\b','iu'),new RegExp(num+'\\s*(?:ккал|kcal)(?=[^\\p{L}]|$)','iu'),new RegExp('(?:ккал|kcal)\\s*[:=–-]\\s*'+num,'iu')],
  p:[new RegExp('(?:белок|белки|белков|protein)\\s*[:=–-]?\\s*'+num,'iu')],
  f:[new RegExp('(?:жир|жиры|жиров|fat)\\s*[:=–-]?\\s*'+num,'iu')],
  c:[new RegExp('(?:углеводы|углеводов|углевод|carbohydrates|carbs)\\s*[:=–-]?\\s*'+num,'iu')]
 };
 return Object.fromEntries(fields.flatMap(k=>{
  const vals=new Set(patterns[k].flatMap(p=>[...raw.matchAll(new RegExp(p.source,'giu'))].map(m=>Number(m[1].replace(',','.')))).filter(x=>finite(x,0,k==='k'?900:100)));
  return vals.size===1?[[k,[...vals][0]]]:[];
 }));
}
function cost(entries,prices){
 let total=0;const missing=new Map(), grouped=new Map();
 for(const x of list(entries)){
  if(!norm(x?.name)||!finite(x.grams,1,10000))continue;
  const key=norm(x.name),a=grouped.get(key)||{name:x.name,grams:0};
  a.grams+=x.grams;grouped.set(key,a);
 }
 const rows=[...grouped].map(([key,x])=>{
  const p=list(prices).find(r=>r?.key===key)?.perKg;
  const value=finite(p,0,1000000)?x.grams*p/1000:null;
  if(value===null)missing.set(key,x.name);else total+=value;
  return {...x,key,value};
 }).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 return {rows,missing:[...missing.values()],total};
}
function init({M,B,details,row,field,q,db,state,change,needDay,dateSel,today,effectiveGoals,fmt,tell,render}){
 const host=q('ultra-food'), form=q('foodForm');
 if(!host||!form)return {};
 const {d,b}=details(host,'FOOD AI 2.0 · меню, этикетка и бюджет');
 d.classList.add('ultimate-food');
 const p=(s='')=>M('p',s,'muted');
 const stored=()=>state()?.ultimateFood||{};
 const update=fn=>change(u=>{const old=u.ultimateFood;const x=old&&typeof old==='object'&&!Array.isArray(old)?old:{};u.ultimateFood=x;return fn(x);});
 const setStatus=p(), brief=p();
 const fmtN=x=>fmt(x.k)+' ккал · Б '+fmt(x.p)+' · Ж '+fmt(x.f)+' · У '+fmt(x.c);
 const inputLabel=field('Текст этикетки на 100 г','textarea',{placeholder:'Белки 12,5 г, жиры 4 г, углеводы 21 г, 175 ккал',maxLength:5000});
 const labelBox=M('div');
 const applyFields=(nutrients,options={})=>{
  const f=form.elements;
  if(!f)return;
  for(const k of fields)if(f[k]&&(Object.hasOwn(nutrients,k)||options.clear))f[k].value=nutrients[k]??'';
  const event=new Event('input',{bubbles:true});form.dispatchEvent(event);
  // Legacy portion handler only recomputes when a changed input dispatches.
  f.k?.dispatchEvent(new Event('input',{bubbles:true}));
 };
 const parseBtn=B('Разобрать текст этикетки',()=>{
  const vals=parseLabel(inputLabel.input.value);
  const known=Object.keys(vals);
  labelBox.replaceChildren();
  if(!known.length){labelBox.append(p('Не нашёл однозначные значения на 100 г. Проверь этикетку и заполни вручную.'));return;}
  labelBox.append(p(fields.map(k=>({k:'ккал',p:'Белки',f:'Жиры',c:'Углеводы'})[k]+': '+(vals[k]??'не распознано')).join(' · ')),
   B('Подтвердить и подставить в форму еды',()=>{
    clearPhoto();applyFields(vals,{clear:true});form.scrollIntoView({block:'start'});tell('Проверь поля и вес. Дневник пока не изменён.');
   }));
 });
 b.append(p('Введи или вставь значения с этикетки на 100 г. Приложение разбирает текст, но не распознаёт этикетку по фото.'),inputLabel.l,parseBtn,labelBox);
 const query=field('Что есть из продуктов','text',{maxLength:240,placeholder:'рис, яйца, курица'});
 const found=M('div');
 b.append(M('h4','Из имеющихся продуктов'),query.l,B('Найти среди рецептов',()=>{
  const match=ingredients(state().recipes,query.input.value);
  found.replaceChildren(...(match.length?match.map(({r,matched,notListed})=>p(r.name+' · совпало: '+matched.join(', ')+(notListed.length?' · проверь наличие: '+notListed.join(', '):' · все записанные позиции совпали'))):[p('Совпадений среди записанных рецептов нет.')]));
 }),found);
 const type=field('Тип дня для набора','select',{options:[['gym','Тренировочный день'],['rest','День отдыха']]});
 const selectors=['Завтрак набора','Обед набора','Ужин набора'].map(x=>field(x,'select'));
 const planDate=field('Дата плана','date',{value:dateSel()});
 const snapshot=()=>selectors.map(s=>s.input.value);
 const mealsTotal=(items)=>Object.fromEntries(fields.map(k=>[k,list(items).reduce((a,x)=>a+x[k],0)]));
 const preview=()=>{
  const rows=slots(state().recipes,snapshot());
  const reference=effectiveGoals(type.input.value==='gym'?{gymPlan:[{}]}:{});
  brief.textContent='Цель выбранного типа дня: '+fmtN(reference)+'. '+(rows?'По сохранённым порциям набора: '+fmtN(mealsTotal(rows))+'.':'Выбери три разных рецепта.');
 };
 function fill(persisted=false){
  const rs=list(state().recipes).filter(r=>r?.id&&list(r.items).length&&r.items.every(valid));
  const sets=stored().sets||{};
  selectors.forEach((s,i)=>{
   const prev=persisted?list(sets[type.input.value])[i]:s.input.value;
   s.input.options.length=0;s.input.add(new Option('Рецепт не выбран',''));
   for(const r of rs)s.input.add(new Option(r.name,r.id));
   if(prev&&rs.some(r=>r.id===prev))s.input.value=prev;
  });
  preview();
 }
 type.input.addEventListener('change',()=>fill(true));
 selectors.forEach(x=>x.input.addEventListener('change',preview));
 b.append(M('h4','Наборы на разные дни'),type.l,...selectors.map(x=>x.l),brief,
  B('Запомнить набор',()=>{
   const ids=snapshot(),key=type.input.value;
   if(!slots(state().recipes,ids))return tell('Выбери три разных действительных рецепта.');
   if(update(x=>{x.sets={...x.sets,[key]:ids};}))tell('Набор сохранён для выбранного типа дня.');
  }),planDate.l,B('Добавить набор в план еды',()=>{
   const rows=slots(state().recipes,snapshot()),at=planDate.input.value;
   if(!rows||!dateOK(at))return tell('Выбери три рецепта и дату.');
   if(!confirm('Добавить '+rows.length+' записей в план на '+at+'? Уже сохранённый план останется.'))return;
   if(change((u,next)=>{const a=needDay(next,at);(a.foodPlan ||= []).push(...rows.map(x=>({...x})));})){redrawCost();tell('Набор добавлен только в план.');}
  }));
 const priceName=field('Название как в списке','text',{maxLength:160});
 const priceValue=field('Цена, ₽/кг','number',{min:0,max:1000000,step:'any'});
 const limit=field('Недельный бюджет, ₽','number',{min:0,max:10000000,step:'any'});
 const start=field('Первый день недели для расчёта','date',{value:dateSel()});
 const table=M('div');
 function dateOK(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const n=Date.parse(x+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===x;}
 function redrawCost(){
  const at=start.input.value;
  if(!dateOK(at)){table.replaceChildren(p('Выбери дату начала.'));return;}
  const t=Date.parse(at+'T00:00:00Z'),dates=Array.from({length:7},(_,i)=>new Date(t+i*864e5).toISOString().slice(0,10));
  const menu=dates.flatMap(date=>list(db().days[date]?.foodPlan));
  const res=cost(menu,stored().prices), cap=stored().limit;
  table.replaceChildren(p(at+' → '+dates[6]+'. '+(res.rows.length?(res.missing.length===res.rows.length?'Пока нет введённых цен.':(res.missing.length?'Учтено по известным ценам: ':'Оценка плановых покупок: ')+fmt(res.total)+' ₽.'):'На эти даты нет запланированных покупок.')+(res.rows.length&&finite(cap,0,10000000)?' Лимит: '+fmt(cap)+' ₽.'+(!res.missing.length?' Остаток: '+fmt(cap-res.total)+' ₽.':' Сравнить весь план пока нельзя.'):'')));
  for(const x of res.rows){
   const select=B('Цена: '+x.name,()=>{priceName.input.value=x.name;priceValue.input.value=list(stored().prices).find(z=>z.key===x.key)?.perKg??'';priceValue.input.focus();});
   table.append(row(M('span',x.name+' · '+fmt(x.grams)+' г · '+(x.value===null?'цена неизвестна':fmt(x.value)+' ₽'),undefined),select));
  }
 }
 b.append(M('h4','Смета недельного плана'),p('Цены на килограмм вводятся вручную. Считается только масса из плана; упаковки, отходы и изменение цены не учитываются.'),start.l,table,row(priceName.l,priceValue.l),
  B('Сохранить цену',()=>{
   const key=norm(priceName.input.value),perKg=priceValue.input.valueAsNumber;
   if(!key||!finite(perKg,0,1000000))return tell('Введи название и цену на килограмм.');
   if(update(u=>{const rows=list(u.prices).filter(x=>x?.key!==key);if(rows.length>=500)return false;u.prices=[...rows,{key,perKg}];}))redrawCost();
  }),row(limit.l,B('Сохранить недельный бюджет',()=>{
   const n=limit.input.valueAsNumber;
   if(!finite(n,0,10000000))return tell('Введи бюджет в рублях.');
   if(update(x=>{x.limit=n;}))redrawCost();
  })),setStatus);
 start.input.addEventListener('change',redrawCost);
 d.addEventListener('toggle',()=>{if(d.open){fill(true);limit.input.value=stored().limit??'';redrawCost();}});
 const learned=field('Запомнить подтверждённое название и порцию для похожих результатов фото','checkbox');
 learned.l.hidden=true;
 form.append(learned.l);
 let activeLabel=null;
 function clearPhoto(){activeLabel=null;learned.input.checked=false;learned.l.hidden=true;}
 function selectPhoto(label){clearPhoto();if(token(label)){activeLabel=label;learned.l.hidden=false;}}
 function metadata(planned,editing){
  return !planned&&!editing&&activeLabel&&learned.input.checked?{ultimateFoodClass:activeLabel}:{};
 }
 function photoChoices(label){return labels(db().days,label,dateSel());}
 function fillPhoto(label,choice){
  if(!choice||!token(label))return;
  selectPhoto(label);
  form.elements.name.value=choice.name;
  form.elements.grams.value=choice.grams;
  applyFields(choice.density);
 }
 return {refresh(page){if(page==='food'&&d.open){fill(false);redrawCost();}},selectPhoto,clearPhoto,metadata,photoChoices,fillPhoto};
}
return {init,labels,ingredients,slots,parseLabel,cost};
});
