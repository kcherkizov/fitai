const path=require('node:path');
const http=require('node:http');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=path.join(__dirname,'..','neural-ocr.js');
const engine=process.env.FITAI_CHROMIUM_ENGINE?require(process.env.FITAI_CHROMIUM_ENGINE):null;
(async()=>{
 const server=http.createServer((req,res)=>{
 if(req.url==='/neural-ocr.js'){res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8'});res.end(fs.readFileSync(source));}
 else{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<script src="/neural-ocr.js"></script>');}
 }).listen(0,'127.0.0.1');
 let browser;
 try{
 const proxy=process.env.FITAI_TEST_PROXY;
 browser=await chromium.launch({...(engine?{executablePath:await engine.executablePath(),args:engine.args}:{}),...(proxy?{proxy:{server:proxy,bypass:'127.0.0.1,localhost'}}:{})});
 const context=await browser.newContext({ignoreHTTPSErrors:!!proxy});
 const page=await context.newPage();
 page.on('console',e=>console.log(e.text().slice(0,350)));
 page.on('requestfailed',e=>console.log('FAIL',e.url(),e.failure()));
 const sent=[];
 page.on('request',e=>{if(e.url().startsWith('https://cdn.jsdelivr.net/'))sent.push([e.method(),e.url(),e.postData()]);});
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=1180;canvas.height=450;
  const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#000';c.font='46px Arial, sans-serif';
  ['Пищевая ценность на 100 г','Белки 12,5 г / Protein 12,5 g','Жиры 4 г / Fat 4 g','Углеводы 21 г / Carbs 21 g','Энергия 175 ккал / 175 kcal'].forEach((l,i)=>c.fillText(l,36,70+i*73));
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));window.sample=new File([blob],'test-label.png',{type:'image/png'});
 });
 const run=()=>page.evaluate(async()=>FitNeuralOCR.recognize(sample,{onStage:s=>console.log(s)}));
 const text=await run();
 console.log('TEXT='+text);
 assert.match(text,/Белки\s+12[.,]5/u);assert.match(text,/Protein\s+12[.,]5/iu);assert.match(text,/175\s+kcal/iu);
 assert.equal(sent.length,4);assert.ok(sent.every(x=>x[0]==='GET'&&!x[2]));
 await context.setOffline(true);
 const second=await run();assert.equal(second,text);assert.equal(sent.length,4);
 const cancel=await page.evaluate(async()=>{
  const ctl=new AbortController();
  try{
   await FitNeuralOCR.recognize(sample,{signal:ctl.signal,onStage(s){if(s.startsWith('Читаю текст'))ctl.abort();}});
   return false;
  }catch(e){return e.name==='AbortError';}
 });
 assert.equal(cancel,true);
 console.log('PASS actual Tesseract Russian/English label OCR, four read-only model requests, same result offline, running OCR abort');
 }finally{if(browser)await browser.close();server.close();}
})().catch(err=>{console.error(err);process.exit(1)});
