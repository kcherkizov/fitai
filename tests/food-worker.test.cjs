const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','food-photo.js'),'utf8').replace(/^import .*?;\n/,'');
const pass=(label,score)=>({label,score});
async function run(responses,retryCrop=true){
 const log=[],args=[];
 const scope={
  env:{backends:{onnx:{wasm:{}}}},
  console:{error(){}},
  pipeline:async()=>async image=>{
   args.push([image.width,image.height]);
   const res=responses.shift();
   if(res instanceof Error)throw res;
   return res;
  },
  RawImage:class{constructor(p,width,height){this.width=width;this.height=height;assert.equal(p.length,width*height*4)}},
  self:{postMessage(r){log.push(r)}}
 };
 vm.runInNewContext(source,scope);
 await scope.self.onmessage({data:{job:71,width:160,height:130,pixels:new Uint8ClampedArray(160*130*4),retryCrop}});
 return {log,args,final:log.at(-1)};
}
test('strong single photo keeps one pass; job ID returned',async()=>{
 const x=await run([[pass('pizza',.93),pass('sushi',.02)]]);
 assert.deepEqual(x.args,[[160,130]]);assert.equal(x.final.job,71);assert.equal(x.final.predictions[0].label,'pizza');
});
test('ambiguous image runs one smaller crop and merges results',async()=>{
 const x=await run([[pass('spaghetti',.48),pass('pizza',.41)],[pass('pizza',.90),pass('spaghetti',.01)]]);
 assert.deepEqual(x.args,[[160,130],[121,98]]);assert.equal(x.final.predictions[0].label,'pizza');
});
test('crop failure keeps base options; upstream failure is reported',async()=>{
 const x=await run([[pass('pizza',.31)],new Error('optional crop')]);assert.equal(x.final.status,'done');assert.equal(x.final.predictions[0].score,.31);
 const y=await run([new Error('load')]);assert.equal(y.final.status,'error');
});
test('multi-dish crop input retains single-pass behavior',async()=>{
 const x=await run([[pass('pizza',.16),pass('pita',.12)]],false);assert.equal(x.args.length,1);assert.equal(x.final.status,'done');
});
