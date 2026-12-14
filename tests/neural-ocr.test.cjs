const test=require('node:test');
const assert=require('node:assert/strict');
const {dimensions,within,ASSETS}=require('../neural-ocr');
function png(w,h){const b=Buffer.from('89504e470d0a1a0a0000000d494844520000000000000000','hex');b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return b;}
test('validates PNG advertised dimensions before any image decode',()=>{
 assert.deepEqual(dimensions(png(1200,440)),{type:'png',width:1200,height:440});assert.equal(within(dimensions(png(9000,9000))),false);
 assert.equal(within(dimensions(png(1200,400))),true);assert.equal(within(dimensions(png(0,400))),false);
});
test('recognizes JPEG dimensions after metadata and rejects malformed offsets',()=>{
 const b=Buffer.from('ffd8ffe000040000ffc2000b08019004b001011100ffd9','hex');
 assert.deepEqual(dimensions(b),{type:'jpeg',width:1200,height:400});
 b.writeUInt16BE(64000,4);assert.equal(dimensions(b),null);
 assert.equal(dimensions(Buffer.from('not an image here')),null);
});
test('all remotely downloaded engine/model assets have explicit npm versions, distinct SHA-256 and size bounds',()=>{
 const entries=Object.values(ASSETS);
 assert.equal(entries.length,4);assert.ok(entries.every(x=>/@\d+\.\d+\.\d+\//.test(x.path)&&/^[0-9a-f]{64}$/.test(x.sha)&&x.max<5e6));
 assert.equal(new Set(entries.map(x=>x.sha)).size,4);
});
