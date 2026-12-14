const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'),sw=read('sw.js'),manifest=JSON.parse(read('manifest.webmanifest'));
const v=html.match(/<meta name="fitai-build" content="(\d+\.\d+\.\d+)">/)?.[1];
if(!v||!sw.includes("'"+v+"'")||!read('ultra.js').includes("'"+v+"'"))throw Error('Release versions do not match.');
for(const [,tag,ref] of html.matchAll(/<(script|link)\b[^>]*(?:src|href)="\.\/([^"?]+)(?:\?[^"]*)?"/g)){
 if(!fs.existsSync(path.join(root,ref)))throw Error('Missing local asset '+ref);
 if(tag==='script')new vm.Script(read(ref),{filename:ref});
}
for(const [,body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(body,{filename:'index inline'});
new vm.Script(sw,{filename:'sw.js'});
if(manifest.id!=='./'||manifest.scope!=='./'||manifest.start_url!=='./')throw Error('Do not change installed app identity.');
for(const i of manifest.icons)if(!fs.existsSync(path.join(root,i.src)))throw Error('Missing icon '+i.src);
console.log('Release '+v+' shell assets, scripts and app identity checked.');
