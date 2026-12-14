/* FitAI PRO 4.0: deterministic, local-only analytics. No model or backend. */
(function(root,factory){
 const api=Object.freeze(factory());
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FitIntelligence=api;
})(globalThis,()=>{
 'use strict';
 const DAY=86400000, fields=['k','p','f','c'], list=x=>Array.isArray(x)?x:[],
 finite=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
 const key=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim().replace(/\s+/gu,' ');
 const date=d=>{if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return NaN;const n=Date.parse(d+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===d?n:NaN};
 const iso=n=>new Date(n).toISOString().slice(0,10);
 const shift=(d,i)=>iso(date(d)+i*DAY);
 const monday=d=>shift(d,-(new Date(date(d)).getUTCDay()+6)%7);
 const sum=a=>a.reduce((s,v)=>s+v,0), avg=a=>a.length?sum(a)/a.length:null;
 const med=a=>{const b=[...a].sort((x,y)=>x-y),i=b.length>>1;return b.length?(b.length%2?b[i]:(b[i-1]+b[i])/2):null};
 const betweenDates=(days,from,to)=>{
  const found=[];if(!days)return found;
  for(let n=date(from),end=date(to);Number.isFinite(end)&&n<=end;n+=DAY){const d=iso(n);if(Object.hasOwn(days,d))found.push(d);}
  return found;
 };
 function config(raw){
  const c=raw||{},lo=Number.isInteger(c.lo)&&finite(c.lo,3,18)?c.lo:8,hi=Number.isInteger(c.hi)&&finite(c.hi,lo+1,25)?c.hi:Math.max(lo+1,12);
  return {lo,hi,step:finite(c.step,.25,20)?c.step:2.5,target:finite(c.target,30,350)?c.target:null,exclude:typeof c.exclude==='string'?c.exclude.slice(0,240):'',prefer:typeof c.prefer==='string'?c.prefer.slice(0,240):''};
 }
 const validWorkout=s=>finite(s?.weight,0,5000)&&Number.isInteger(s.reps)&&finite(s.reps,1,1000);
 // Legacy summary records cannot justify increasing load.
 function sets(e,strict=false){
  if(Array.isArray(e.setDetails))return e.setDetails.filter(s=>validWorkout(s)&&(strict?s.kind==='Рабочий':s.kind!=='Разминка'));
  return !strict&&validWorkout(e)&&Number.isInteger(e.sets)&&finite(e.sets,1,100)?Array.from({length:e.sets},()=>({weight:e.weight,reps:e.reps})):[];
 }
 function workoutIndex(days,asOf){
  const exercises=new Map(),groups=new Map(),all=[];
  for(const d of betweenDates(days,shift(asOf,-83),asOf)){
   for(const e of list(days[d]?.gym)){
    if(!e||!key(e.name))continue;
    const k=key(e.name)+'\0'+key(e.muscle);
    const rec={d,name:e.name,muscle:e.muscle,k,work:sets(e),strict:sets(e,true),session:e.sessionId||null};
    if(!rec.work.length)continue;
    all.push(rec);
    if(!exercises.has(k))exercises.set(k,[]);
    if(!groups.has(key(e.muscle)))groups.set(key(e.muscle),[]);
    exercises.get(k).push(rec);groups.get(key(e.muscle)).push(rec);
   }
  }
  return {exercises,groups,all,asOf};
 }
 function wellness(data,asOf,n=3){
  return betweenDates(data,shift(asOf,-n+1),asOf).map(d=>data[d]).filter(w=>finite(w?.ready,1,5)&&finite(w.fatigue,1,5)&&finite(w.soreness,1,5)&&finite(w.sleep,0,24)&&finite(w.energy,1,5));
 }
 const reserve=s=>s.rir!=null ? s.rir>=2&&(!s.rpe||s.rpe<=8) : s.rpe>0&&s.rpe<=8;
 const tired=w=>w.ready<=2||w.fatigue>=4||w.soreness>=4||w.sleep<6||w.energy<=2;
 function load(index,muscle,data){
  const rows=index.groups.get(key(muscle))||[];
  const toWeek=new Map();
  for(const r of rows){const d=monday(r.d);toWeek.set(d,(toWeek.get(d)||0)+r.work.length)}
  const wks=Array.from({length:6},(_,i)=>{const start=shift(monday(index.asOf),7*(i-5));return {start,sets:toWeek.get(start)||0}});
  const since=rows.length?(date(index.asOf)-date(rows.at(-1).d))/DAY:null;
  const volume=from=>sum(rows.filter(r=>r.d>=from).map(r=>r.work.length));
  const recent=volume(shift(index.asOf,-6)),prior=sum(rows.filter(r=>r.d>=shift(index.asOf,-13)&&r.d<shift(index.asOf,-6)).map(r=>r.work.length));
  const w=wellness(data,index.asOf,2), low=w.some(tired);
  const state=since===null?'no-data':since<=1||low||(prior>=4&&recent>=1.5*prior&&since<=3)?'caution':!w.length?'unknown':'no-flags';
  return {since,recent,prior,weeks:wks,state,wellness:w.length,last:rows.at(-1)?.d||null};
 }
 function deload(index,data){
  const last=Array.from({length:4},(_,i)=>shift(index.asOf,-7*(i+1)));
  const chunks=last.map(d=>index.all.filter(r=>r.d>d&&r.d<=shift(d,7)));
  const steady=chunks.every(c=>new Set(c.map(r=>r.d)).size>=2);
  const w=wellness(data,index.asOf,7);
  const setsByWeek=chunks.map(c=>sum(c.map(r=>r.work.length)));
  const baseline=med(setsByWeek.slice(1));
  if(!steady||w.length<3||baseline<6)return null;
  if(w.filter(tired).length<3)return null;
  return {days:7,reason:setsByWeek[0]>=baseline*1.25?'Объём вырос, и в трёх или более отметках есть признаки усталости.':'Четыре недели регулярных тренировок и три или более отметки с признаками усталости.'};
 }
 function recommendation(rows,context){
  const {asOf,recovery,light}=context,c=config(context.config);
  const dates=[...new Set(rows.map(r=>r.d))].sort().reverse().slice(0,2);
  if(dates.length<2||dates[0]<shift(asOf,-28)||dates[1]<shift(asOf,-55))return null;
  const a=dates.map(d=>rows.filter(r=>r.d===d));
  if(a.some(r=>r.length!==1))return null; // Could be more than one session, or differently loaded variants.
  const [last,prev]=a.map(r=>r[0]);
  const comparable=[last.strict,prev.strict];
  if(comparable.some(s=>s.length<2||s.length>12||!s.every(x=>finite(x.reps,1,35)&&x.weight===comparable[0][0].weight)))return null;
  const weight=comparable[0][0].weight;
  const all=comparable.flat();
  const recent=comparable[0];
  const base={name:last.name,muscle:last.muscle,weight,lo:c.lo,hi:c.hi,dates};
  if(light||recovery.state==='caution')return {...base,action:'ease',lo:null,hi:null};
  if(all.some(s=>s.reps<c.lo))return {...base,action:'hold',lo:null,hi:null};
  if(recovery.state==='no-flags'&&all.every(s=>s.reps>=c.hi&&reserve(s))){
   if(weight>0&&c.step/weight<=.05&&weight+c.step<=5000)return {...base,action:'weight',weight:Math.round((weight+c.step)*1000)/1000};
  }
  if(recovery.state==='no-flags'&&recent.every(s=>s.reps>=c.lo&&s.reps<c.hi&&reserve(s)))
   return {...base,action:'reps',lo:Math.min(c.hi,Math.min(...recent.map(s=>s.reps))+1)};
  return {...base,action:'hold',lo:null,hi:null};
 }
 function coach(index,data,cfg){
  const light=deload(index,data);
  return {light,recs:[...index.exercises.values()].map(rows=>recommendation(rows,{asOf:index.asOf,recovery:load(index,rows.at(-1).muscle,data),light,config:cfg})).filter(Boolean).sort((a,b)=>b.dates[0].localeCompare(a.dates[0])||a.name.localeCompare(b.name))};
 }
 function forecast(days,asOf,target){
  if(!finite(target,30,350))return null;
  const measurements=betweenDates(days,shift(asOf,-55),asOf).map(d=>({d,w:days[d]?.weight})).filter(x=>finite(x.w,30,350));
  if(measurements.length<10||measurements.at(-1).d<shift(asOf,-7))return null;
  const points=Array.from({length:8},(_,i)=>{
   const end=shift(asOf,7*(i-7)),m=measurements.filter(x=>x.d<=end&&x.d>shift(end,-7));
   return {i,w:m.length>=2?med(m.map(x=>x.w)):null};
  }).filter(x=>x.w!==null);
  if(points.length<4||points.at(-1).i!==7||points.at(-1).i-points[0].i<3)return null;
  const gaps=points.slice(1).map((p,i)=>p.i-points[i].i);
  if(gaps.some(g=>g>2))return null;
  const slopes=points.flatMap((p,i)=>points.slice(i+1).map(q=>(q.w-p.w)/(q.i-p.i))).sort((a,b)=>a-b);
  const central=med(slopes),w=points.at(-1).w,gap=target-w,sign=Math.sign(gap);
  if(Math.abs(gap)<.3)return {reached:true,w,n:measurements.length};
  const toward=slopes.map(x=>x*sign).sort((a,b)=>a-b);
  const low=toward[Math.floor((toward.length-1)*.2)],high=toward[Math.ceil((toward.length-1)*.8)];
  if(central*sign<.1||low<.08||high>w*.015||high/low>4)return null;
  const fast=Math.max(1,Math.floor(Math.abs(gap)/high)),slow=Math.ceil(Math.abs(gap)/low);
  if(slow>16)return null;
  return {w,n:measurements.length,rate:central,fast,slow};
 }
 function report(days,state,asOf){
  const to=shift(monday(asOf),-1),from=shift(to,-6);
  function period(start,end){
   const dates=betweenDates(days,start,end),foodDays=dates.filter(d=>list(days[d]?.food).length), gymDays=dates.filter(d=>list(days[d]?.gym).length);
   const kg=dates.map(d=>days[d]?.weight).filter(x=>finite(x,1,1000));
   return {food:foodDays.length,gym:gymDays.length,sets:sum(gymDays.flatMap(d=>days[d].gym.map(e=>sets(e).length))),energy:avg(foodDays.map(d=>sum(days[d].food.map(f=>finite(f?.k,0,100000)?f.k:0)))),weighs:kg.length,weight:kg.length>=2?med(kg):null,wellness:wellness(state?.recovery,end,7).length};
  }
  return {from,to,now:period(from,to),before:period(shift(from,-7),shift(to,-7))};
 }
 const terms=s=>key(s).split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean).slice(0,24);
 function menuOptions(recipes,cfg){
  const c=config(cfg), exclude=terms(c.exclude),prefer=terms(c.prefer);
  return list(recipes).flatMap(r=>{
   if(typeof r?.id!=='string'||typeof r.name!=='string'||!list(r.items).length||r.items.length>100||!r.items.every(f=>typeof f?.name==='string'&&finite(f.grams,1,10000)&&fields.every(k=>finite(f[k],0,100000))))return [];
   const blob=key(r.name+' '+r.items.map(f=>f.name).join(' '));
   if(exclude.some(x=>blob.includes(x)))return [];
   const v=fields.map(k=>sum(r.items.map(f=>f[k])));
   if(v[0]<40||v[0]>3500)return [];
   // Prefer recipes with an explicit meal slot; unlabelled/mixed goes in any slot.
   const names=[...new Set(r.items.map(f=>key(f.meal)))];
   return [{r,v,meal:names.length===1?names[0]:'',p:prefer.some(x=>blob.includes(x))}];
  });
 }
 function menu(recipes,cfg,start,goals,slots){
  const opts=menuOptions(recipes,cfg);
  const meals=list(slots).filter(s=>typeof s==='string').slice(0,4);
  if(!meals.length||opts.length<meals.length||!Number.isFinite(date(start)))return null;
  const used=new Map(), result=[];
  for(let i=0;i<7;i++){
   const d=shift(start,i),g=goals(d);
   if(!g||!fields.every(f=>finite(g[f],1,10000)))return null;
   const targets=fields.map(f=>g[f]);
   let beam=[{entries:[],totals:[0,0,0,0],cost:0,loss:0}];
   for(let j=0;j<meals.length;j++){
    const slot=key(meals[j]);
    const choices=opts.filter(x=>!x.meal||x.meal===slot||!meals.some(m=>key(m)===x.meal));
    const pool=choices.map(x=>({x,rank:Math.abs(x.v[0]/targets[0]-1/meals.length)+.10*(used.get(x.r.id)||0)-(x.p ? .12 : 0)})).sort((a,b)=>a.rank-b.rank).slice(0,18).map(x=>x.x);
    beam=beam.flatMap(b=>pool.filter(x=>!b.entries.some(e=>e.r.id===x.r.id)).map(x=>{
     const totals=b.totals.map((v,k)=>v+x.v[k]);
     const cost=b.cost+.09*(used.get(x.r.id)||0)-(x.p ? .13 : 0);
     const loss=sum(totals.map((v,k)=>[2,1.3,.55,.55][k]*Math.abs(v/targets[k]-(j+1)/meals.length)));
     return {entries:[...b.entries,x],totals,cost,loss};
    })).sort((a,b)=>a.cost+a.loss-b.cost-b.loss).slice(0,44);
   }
   if(!beam.length)return null;
   const b=beam[0];b.entries.forEach(e=>used.set(e.r.id,(used.get(e.r.id)||0)+1));
   result.push({date:d,entries:b.entries.map((e,j)=>({recipe:e.r,meal:meals[j]})),totals:b.totals,within:Math.abs(b.totals[0]/targets[0]-1)<=.15});
  }
  return result;
 }
 function calibration(samples){
  const ratios=list(samples).map(s=>typeof s==='number'?s:(s?.actual/s?.baseline)).filter(x=>finite(x,.25,4));
  if(!ratios.length)return null;
  const center=med(ratios),confidence=ratios.length/(ratios.length+2);
  return Math.max(.5,Math.min(2,1+(center-1)*confidence));
 }
 return {config,key,shift,monday,workoutIndex,load,coach,recommendation,deload,forecast,report,menu,menuOptions,calibration};
});
