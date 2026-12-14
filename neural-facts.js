(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.initNeuralFacts=api.init;
})(globalThis,()=>{
 const list=x=>Array.isArray(x)?x:[];
 const finite=x=>typeof x==='number'&&Number.isFinite(x);
 function facts(days,anchor,shift){
  const window=Array.from({length:7},(_,i)=>days?.[shift(anchor,-i)]||{});
  const food=window.filter(x=>list(x.food).some(f=>finite(f?.k)&&f.k>=0));
  const training=window.filter(x=>list(x.gym).length);
  return {days:training.length,sets:training.flatMap(x=>x.gym).reduce((a,e)=>a+(Array.isArray(e.setDetails)?e.setDetails.filter(s=>s.kind!=='Разминка').length:Math.max(0,Number.isInteger(e.sets)?e.sets:0)),0),
   foodDays:food.length,average:food.length?food.reduce((n,x)=>n+list(x.food).reduce((a,f)=>a+(finite(f?.k)&&f.k>=0?f.k:0),0),0)/food.length:null,
   plan:window.reduce((n,x)=>n+list(x.gymPlan).length,0)};
 }
 function init({M,B,details,row,q,db,today,fmt,show}){
  const el=details(q('ultra-gym'),'Вопросы к дневнику · локальные правила');
  const output=M('p','','neural-answer');output.setAttribute('role','status');
  const ask=topic=>{
   const I=window.FitIntelligence;
   if(!I){output.textContent='Дневник пока не готов.';return;}
   const r=facts(db().days,today(),I.shift);
   output.textContent={
    training:r.days?r.days+' дн. с тренировками и '+r.sets+' подходов без записанной разминки за 7 дней. Запланированное не входит.':'Нет завершённых тренировок в дневнике за 7 дней.',
    food:r.foodDays?'Среднее: '+fmt(r.average)+' ккал по '+r.foodDays+' дням с записями за неделю. Дни без записей не считаются нулями.':'Нет записей калорий за 7 дней.',
    plan:'За 7 дней в календаре осталось '+r.plan+' записей плана. Это не число пропущенных тренировок: записанные и плановые упражнения могут пересекаться.'
   }[topic];
  };
  el.b.append(M('p','Это быстрые ответы по дневнику, а не языковая модель. Ничего не отправляется и не изменяется.','muted'),row(B('Сколько я тренировался?',()=>ask('training')),B('Какое среднее по питанию?',()=>ask('food')),B('Что осталось в плане?',()=>ask('plan'))),output);
  return {refresh(){}};
 }
 return {facts,init};
});
