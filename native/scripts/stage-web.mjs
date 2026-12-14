import {cp,mkdtemp,readdir,rename,rm,lstat,readFile,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const mandatory=['index.html','manifest.webmanifest','sw.js','fitai-icon-192.png','fitai-icon-512.png'];
const fixed=new Set([...mandatory,'food-photo.js','photo-geometry.js','zxing-browser.min.js','ZXING-LICENSE.txt','ZXING-LIBRARY-LICENSE.txt','fitai-icon.svg']);
// Runtime files only; never scan subdirectories or load documents/backups.
export const allowed=name=>fixed.has(name)||/^(?:ultra|intelligence(?:-ui)?|elite(?:-[a-z][a-z-]*)?|ultimate(?:-[a-z][a-z-]*)?|master(?:-[a-z][a-z-]*)?|neural(?:-[a-z][a-z-]*)?|perfection(?:-[a-z][a-z-]*)?|connect(?:-[a-z][a-z-]*)?|athlete(?:-[a-z][a-z-]*)?)\.(?:js|css)$/.test(name);
export async function collect(root){
 const entries=await readdir(root,{withFileTypes:true});
 const files=entries.filter(e=>e.isFile()&&allowed(e.name)).map(e=>e.name).sort();
 for(const x of mandatory)if(!files.includes(x))throw Error('Missing regular runtime file: '+x);
 const sw=await readFile(join(root,'sw.js'),'utf8');
 // Ensure every static shell asset referenced by the SW is copied.
 for(const [,name] of sw.matchAll(/['"]\.\/([a-zA-Z0-9._-]+\.(?:js|css|svg|png|webmanifest))(?:\?|['"])/g)){
  if(!files.includes(name))throw Error('Runtime asset is missing or not allowlisted: '+name);
 }
 return files;
}
export async function stage(root,native){
 const files=await collect(root),target=join(native,'web'),temp=await mkdtemp(join(native,'.web-staging-'));
 try{
  for(const name of files){
   const src=join(root,name);
   if(!(await lstat(src)).isFile())throw Error('Not a regular runtime file: '+name);
   await cp(src,join(temp,name),{dereference:false,errorOnExist:true,force:false});
  }
  // GitHub Pages needs a SW. Capacitor already bundles the files; avoid attempting
  // to install the public SW in the Capacitor localhost origin.
  await writeFile(join(temp,'sw.js'),'/* Native shell serves bundled assets; no service worker required. */\n');
  await rm(target,{recursive:true,force:true});
  await rename(temp,target);
  return files;
 }finally{await rm(temp,{recursive:true,force:true});}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const native=dirname(dirname(fileURLToPath(import.meta.url))),root=dirname(native);
 console.log('Staged '+(await stage(root,native)).length+' public FitAI runtime files in native/web.');
}
