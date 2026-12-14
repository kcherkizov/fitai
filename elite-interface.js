/* Dashboard and Body 360. Pure point sampling and block order helpers are shared by tests. */
(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FitEliteInterface=api;
})(globalThis,()=>{
 'use strict';
 const DAY=86400000;
 const keys=['readiness','targets','energy','training','trends','water','quick','rest'];
 const titles={readiness:'Подсказки на сегодня',targets:'Цели и сводка дня',energy:'Энергия и КБЖУ',training:'Быстрые действия',trends:'График',water:'Вода',quick:'Быстрая запись воды',rest:'Остальные блоки дневника'};
 const valid=n=>typeof n==='number'&&Number.isFinite(n);
 const asDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?Date.parse(d+'T00:00:00Z'):NaN;
 const iso=n=>new Date(n).toISOString().slice(0,10);
 function arrangement(raw){
  const clean=x=>[...new Set((Array.isArray(x)?x:[]).filter(s=>keys.includes(s)))];
  return {order:clean([...(Array.isArray(raw?.order)?raw.order:[]),...keys]),hidden:clean(raw?.hidden)};
 }
 function series(days,measures,asOf,count,metric){
  const end=asDay(asOf);if(!Number.isFinite(end))return [];
  const span=Number.isInteger(count)?Math.min(180,Math.max(1,count)):30;
  const values=[];
  for(let i=span-1;i>=0;i--){
   const d=iso(end-i*DAY),entry=days?.[d];let value;
   if(metric==='workouts')value=Array.isArray(entry?.gym)&&entry.gym.length?entry.gym.reduce((n,e)=>n+(Array.isArray(e.setDetails)?e.setDetails.filter(s=>s.kind!=='Разминка').length:Number.isInteger(e?.sets)?Math.max(0,e.sets):0),0):null;
   else if(metric==='p'||metric==='k')value=Array.isArray(entry?.food)&&entry.food.length?entry.food.reduce((n,f)=>n+(valid(f[metric])&&f[metric]>=0?f[metric]:0),0):null;
   else if(metric==='weight')value=entry?.weight;
   else value=measures?.[d]?.[metric];
   if(valid(value)&&value>=0)values.push({d,value,i:span-i-1});
  }
  return values;
 }
 function init(ctx){
  const {M,B,details,row,line,field,q,db,state,change,fmt,shownWeight,today,show}=ctx;
  const pointsByLabel={weight:'Вес тела',k:'Калории',p:'Белок',workouts:'Рабочие подходы',waist:'Талия',chest:'Грудь',biceps:'Бицепс',forearm:'Предплечье',thigh:'Бедро',calf:'Голень',neck:'Шея',hips:'Бёдра',fat:'Жир по замерам'};
  const home=q('home'), h=q('ultra-home'), progress=q('ultra-progress');
  const top=M('div',undefined,'e5-dashboard-head');top.id='e5-home-tools';
  const stack=M('div',undefined,'e5-stack');
  h.after(top,stack);
  const oldRest=M('div');
  const homeNav=home.querySelector('.quick-actions'),energy=home.querySelector('.energy-card'),water=home.querySelector('.water-card');
  const quick=h.querySelector('.u-card')||null;
  const remaining=[...home.children].filter(x=>![top,stack,h,homeNav,energy,water].includes(x));
  oldRest.append(...remaining);oldRest.className='e5-rest';
  const recommendations=h.querySelector('.i4-feed')?.parentElement;
  const trends=M('section',undefined,'card e5-card');trends.id='e5-dashboard-trends';
  const controls=details(top,'Настроить главную');
  top.prepend(M('p','ELITE / ТВОЙ ДЕНЬ','e5-eyebrow'));
  const configList=M('div');controls.b.append(configList);
  const nodes=new Map(Object.entries({readiness:recommendations,targets:h.querySelector('.u-kpis'),energy,training:homeNav,trends,water,quick,rest:oldRest}).filter(([,n])=>n));
  for(const [k,n] of nodes)n.dataset.dashboard=k;
  function setting(){return arrangement(state().settings?.eliteDashboard)}
  function set(cfg){change(u=>{u.settings.eliteDashboard=cfg;});}
  let renderedOrder='', renderedConfig='';
  function drawOrder(){
   const cfg=setting(),signature=JSON.stringify(cfg.order)+'|'+JSON.stringify(cfg.hidden);
   if(signature!==renderedOrder){
    renderedOrder=signature;
    for(const k of cfg.order){const n=nodes.get(k);if(n){stack.append(n);n.hidden=cfg.hidden.includes(k);}}
   }
   if(!controls.d.open||signature===renderedConfig)return;
   renderedConfig=signature;
   configList.replaceChildren(...cfg.order.filter(k=>nodes.has(k)).map((k,i,all)=>{
    const checked=field(titles[k],'checkbox');checked.input.checked=!cfg.hidden.includes(k);
    checked.input.onchange=()=>{const p=setting();p.hidden=checked.input.checked?p.hidden.filter(x=>x!==k):[...p.hidden,k];set(p)};
    const move=delta=>{
     const p=setting(),j=p.order.indexOf(k),adj=p.order.indexOf(all[i+delta]);if(adj<0)return;
     [p.order[j],p.order[adj]]=[p.order[adj],p.order[j]];set(p);
     configList.querySelector('[data-move="'+k+(delta===1?'down':'up')+'"]')?.focus();
    };
    const up=B('↑',()=>move(-1)),down=B('↓',()=>move(1));
    up.dataset.move=k+'up';down.dataset.move=k+'down';
    up.disabled=i===0;down.disabled=i===all.length-1;
    up.setAttribute('aria-label','Выше: '+titles[k]);down.setAttribute('aria-label','Ниже: '+titles[k]);
    const r=row(checked.l,up,down);r.classList.add('e5-reorder');return r;
   }),B('Вернуть порядок по умолчанию',()=>set(arrangement(null))));
  }
  controls.d.addEventListener('toggle',drawOrder);
  function chart(host,label,options,defaultRange){
   host.append(M('h3',label));
   const metric=field('Показатель','select',{options:options.map(s=>[s,pointsByLabel[s]])});
   const period=field('Период','select',{options:[['7','7 дней'],['30','30 дней'],['90','90 дней'],['180','180 дней']],value:String(defaultRange)});
   const plot=M('div',undefined,'e5-plot'),last=M('p','','e5-plot-caption'),history=M('details');
   const values=M('ol',undefined,'e5-points');
   history.append(M('summary','Открыть значения за период'),values);
   const detail=M('output',undefined,'e5-plot-output');detail.setAttribute('aria-live','polite');
   const cursor=field('Точка на графике','range',{min:0,max:0,step:1,value:0});
   host.append(row(metric.l,period.l),last,plot,cursor.l,detail,history);
   const unit=(s,v)=>s==='weight'?shownWeight(v):fmt(v)+' '+({k:'ккал',p:'г',workouts:'подх.',fat:'%'}[s]||'см');
   const ns='http://www.w3.org/2000/svg';
   const svg=(tag,a={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(a))el.setAttribute(k,v);return el};
   let items=[],drawn='',seen='',nodeList=[];
   function selected(){
    const n=Number(cursor.input.value),p=items[n];if(!p)return;
    for(const [i,x] of nodeList.entries())x.classList.toggle('e5-point-current',i===n);
    detail.textContent=p.d+' · '+unit(metric.input.value,p.value);cursor.input.setAttribute('aria-valuetext',detail.textContent);
   }
   function refresh(){
    if(host.hidden||host.closest('details:not([open])'))return;
    const source=db(),s=metric.input.value,span=Number(period.input.value);
    const pts=series(source.days,state().measures,today(),span,s);
    const sig=JSON.stringify([span,s,pts,shownWeight(1)]);
    if(drawn===sig)return;drawn=sig;items=pts;
    detail.textContent='';cursor.l.hidden=pts.length<2;
    history.hidden=!pts.length;values.replaceChildren();
    nodeList=[];plot.replaceChildren();
    if(!pts.length){last.textContent='Нет записей за этот период.';return;}
    const v=pts.map(p=>p.value),min=Math.min(...v),max=Math.max(...v),delta=v.at(-1)-v[0];
    last.textContent=unit(s,v.at(-1))+(pts.length>1&&s!=='workouts'?' · '+(delta>=0?'+':'')+unit(s,delta)+' между записями':'')+' · '+pts.length+' дн. с данными';
    const board=svg('svg',{viewBox:'0 0 320 112',role:'img','aria-label':pointsByLabel[s]+' за выбранный период'});
    for(const y of [19,54,89])board.append(svg('path',{d:'M11 '+y+'H309',class:'e5-chart-grid'}));
    const coord=p=>[11+298*p.i/(span-1||1),min===max?54:91-72*(p.value-min)/(max-min)];
    if(pts.length>1)board.append(svg('polyline',{points:pts.map(p=>coord(p).join(',')).join(' '),class:'e5-chart-line'}));
    for(const [i,p] of pts.entries()){
     const [cx,cy]=coord(p),dot=svg('circle',{cx,cy,r:3,class:'e5-point'});nodeList.push(dot);board.append(dot);
     const tap=svg('circle',{cx,cy,r:10,class:'e5-chart-hit'});
     tap.addEventListener('click',()=>{cursor.input.value=String(i);selected()});board.append(tap);
    }
    plot.append(board);
    cursor.input.max=String(pts.length-1);cursor.input.value=String(pts.length-1);selected();
    if(history.open)drawValues();
   }
   function drawValues(){
    const sig=drawn;if(seen===sig&&values.childElementCount)return;seen=sig;
    values.replaceChildren(...[...items].reverse().map(p=>M('li',p.d+' · '+unit(metric.input.value,p.value))));
   }
   history.addEventListener('toggle',()=>{if(history.open)drawValues();});
   cursor.input.addEventListener('input',selected);
   for(const f of [metric,period])f.input.addEventListener('change',refresh);
   return refresh;
  }
  let drawTrend;
  const startTrend=()=>{
   if(drawTrend)return;
   trends.replaceChildren();
   drawTrend=chart(trends,'Тренды по записям',['weight','k','p','workouts'],30);
   drawTrend();
  };
  trends.append(M('h3','Тренды по записям'),B('Открыть график',startTrend));
  if('IntersectionObserver'in window){
   const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){observer.disconnect();startTrend();}
   },{rootMargin:'160px'});
   observer.observe(trends);
  }else startTrend();
  let body,drawBody;
  function setupBody(){if(body)return;
  body=details(progress,'BODY 360 · тело и нагрузка');
  body.d.id='body360';body.d.classList.add('e5-body360');
  progress.prepend(body.d);
  const take=(needle)=>[...progress.querySelectorAll('details')].find(x=>x.firstElementChild?.textContent?.startsWith(needle));
  const map=take('Карта мышц'),measures=take('Замеры тела'), photos=take('Фото прогресса');
  const drive=(d)=>{if(!d)return;d.open=true;d.scrollIntoView({block:'start'});};
  body.b.append(M('p','Смотри нагрузку на схеме спереди и сзади, тренды замеров и свои фотографии. Это история записей, а не диагностика или реконструкция тела.','muted'));
  body.b.append(row(B('Мышцы',()=>drive(map)),B('Замеры',()=>drive(measures)),...(photos?[B('Сравнить фото',()=>drive(photos))]:[])));
  const bodyTrend=M('div',undefined,'e5-body-trend');body.b.append(bodyTrend);
  drawBody=chart(bodyTrend,'Динамика замеров',['weight','waist','chest','biceps','thigh','hips','forearm','calf','neck','fat'],90);
  for(const el of [map,measures,photos])if(el)body.b.append(el);
  body.d.addEventListener('toggle',()=>{if(body.d.open)drawBody();});
  }
  const direct=B('BODY 360',()=>{show('progress');body.d.open=true;body.d.scrollIntoView({block:'start'});});
  direct.classList.add('e5-body-link');h.querySelector('.u-hero .u-row')?.append(direct);
  drawOrder();
  return {refresh(page){if(page==='home'){drawOrder();drawTrend?.();}if(page==='progress'){setupBody();drawBody();}}};
 }
 return {arrangement,series,init};
});
