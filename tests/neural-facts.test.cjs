const test=require('node:test');
const assert=require('node:assert/strict');
const {facts}=require('../neural-facts');
const {shift}=require('../intelligence');
test('facts distinguish plans, logged food days and working sets',()=>{
 const x=facts({'2026-03-01':{gym:[{sets:3}],food:[{k:300}]},'2026-03-02':{gymPlan:[{}]},'2026-03-03':{food:[{k:2000}]}},'2026-03-02',shift);
 assert.deepEqual(x,{days:1,sets:3,foodDays:1,average:300,plan:1});
 assert.equal(facts({},'2026-03-02',shift).average,null);
});
