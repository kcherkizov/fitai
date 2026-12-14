const test=require('node:test');
const a=require('node:assert/strict');
const I=require('../intelligence');
const {readiness,profile,level}=require('../ultimate-recovery');
const today='2026-12-14';
const d=n=>I.shift(today,n);
const w={sleep:8,quality:4,energy:4,fatigue:1,soreness:1,ready:4};
const valid={[today]:w,[d(-1)]:w,[d(-4)]:w};
const e={name:'Жим',muscle:'Грудь',sets:3,reps:8,weight:55};
const days={[d(-4)]:{gym:[e]},[d(-9)]:{gym:[e]},[d(1)]:{gym:[e]}};
test('index requires valid current/latest history and actual training, not plans',()=>{
 const ix=I.workoutIndex(days,today);
 a.equal(readiness(ix,{[today]:w},I),null);
 a.equal(readiness(ix,{...valid,[today]:{...w,sleep:-1}},I),null);
 a.equal(readiness(I.workoutIndex({[today]:{gymPlan:[e]}},today),valid,I),null);
 a.equal(readiness(ix,valid,I).samples,3);
});
test('index is bounded and poor subjective signals prevent more intensity',()=>{
 const ix=I.workoutIndex(days,today);
 const baseline=readiness(ix,valid,I);
 const tired=readiness(ix,{...valid,[today]:{...w,ready:1,fatigue:5,sleep:3}},I);
 a.ok(tired.score<baseline.score);a.ok(tired.score>=0&&baseline.score<=100);
 a.match(tired.advice,/Не увеличивай/);
 a.equal(baseline.factors.reduce((a,x)=>a+x[1],0),baseline.score);
});
test('weekly group stats ignore warmups and future records and labels distinguish no data',()=>{
 const s={name:'Жим',muscle:'Грудь',setDetails:[{kind:'Рабочий',weight:55,reps:8},{kind:'Разминка',weight:30,reps:8}]};
 const ix=I.workoutIndex({...days,[today]:{gym:[s]}},today);
 const p=profile(ix,'Грудь',I);
 a.equal(p.sets,4);a.equal(p.volume,1760);
 a.equal(level(4,5),'below');a.equal(level(5,5),'met');a.equal(level(0,5),'empty');a.equal(level(5,0),'logged');
});
