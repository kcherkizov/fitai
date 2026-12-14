const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
let s=fs.readFileSync('sw.js','utf8');
const files=vm.runInNewContext(s.match(/const VERSION='[^']+';/)[0]+s.match(/const FILES=\[[\s\S]*?\];/)[0]+';FILES');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const h=Object.fromEntries(files.map(x=>[x,sha(fs.readFileSync(x==='./'?'index.html':x.slice(2).split('?')[0]))]));
const display='const RELEASE_ID=\''+sha(JSON.stringify(h)).slice(0,20)+'\';';
const digest='const RELEASE_SHA='+JSON.stringify(h,null,1)+';';
if(process.argv.includes('--check')){
 if(!s.includes(display)||!s.includes(digest))throw Error('Release shell hashes are stale. Run node scripts/hash-shell.cjs');
}else{
 s=s.replace(/const RELEASE_ID='[^']+';/,display).replace(/const RELEASE_SHA=\{[\s\S]*?\};/,digest);
 fs.writeFileSync('sw.js',s);
}
console.log(files.length+' checked PWA shell files.');
