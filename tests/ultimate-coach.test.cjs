const test=require('node:test');
const a=require('node:assert/strict');
const {canMove,plateau,draft,choose}=require('../ultimate-coach');
const I=require('../intelligence');
const now='2026-12-14';
test('moves only old plan with no actual to unused non-rest date',()=>{
 const d={'2026-12-10':{gymPlan:[{name:'a'}]}};
 a.equal(canMove(d,{},'2026-12-10','2026-12-14',now),true);
 a.equal(canMove(d,{[now]:true},'2026-12-10',now,now),false);
 a.equal(canMove({...d,[now]:{gymPlan:[{}]}},{},'2026-12-10',now,now),false);
 a.equal(canMove({...d,'2026-12-10':{...d['2026-12-10'],gym:[{}]}},{},'2026-12-10',now,now),false);
 a.equal(canMove(d,{},'2026-11-40',now,now),false);
});
test('four distinct comparable entries spanning two weeks required',()=>{
 const dates=['2026-11-24','2026-11-29','2026-12-06','2026-12-12'];
 const rows=dates.map(d=>({d,strict:[{weight:50,reps:8,rir:2}]}));
 a.equal(plateau(rows,now).sessions,4);
 a.equal(plateau(rows.slice(1),now),null);
 a.equal(plateau([...rows,rows[0]],now),null);
 a.equal(plateau(rows.map((r,i)=>i===3?{...r,strict:[{weight:52,reps:8,rir:2}]}:r),now),null);
});
test('draft skips conflict and rest, alternates dates, and respects time/equipment',()=>{
 const exercises=[{name:'bench',muscle:'Грудь',equipment:'Штанга'},{name:'body',muscle:'Грудь',equipment:'Свой вес'},{name:'row',muscle:'Спина',equipment:'Штанга'}];
 const h=I.workoutIndex({},now),model=I.coach(h,{});
 const out=draft({days:{[now]:{gymPlan:[{}]}},rest:{'2026-12-17':true},start:now,count:3,minutes:20,library:exercises,gear:['Штанга'],model,history:h,asOf:now});
 const gym=out.filter(x=>x.work);
 a.equal(out[0].skip,true);
 a.equal(out[3].skip,true);
 a.equal(gym.length,3);
 a.ok(gym.every(x=>x.estimate<=20&&x.work.every(y=>y.name!=='body'&&y.weight===0)));
 a.ok(gym.every(p=>!gym.some(q=>q.d===I.shift(p.d,-1))));
 a.deepEqual(choose(exercises[0], exercises,['Свой вес']).map(x=>x.name),['body']);
});
