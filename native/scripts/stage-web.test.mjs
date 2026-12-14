import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile,readdir,readFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {stage,collect} from './stage-web.mjs';

async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'fitai-staging-')),native=join(dir,'native');
 t.after(()=>rm(dir,{recursive:true,force:true}));
 await mkdir(native);
 for(const name of ['index.html','manifest.webmanifest','fitai-icon-192.png','fitai-icon-512.png','master-feature.js','private-backup.json','.env'])await writeFile(join(dir,name),name);
 await writeFile(join(dir,'sw.js'),"const assets=['./','./master-feature.js?v='+VERSION];");
 await symlink(join(dir,'private-backup.json'),join(dir,'master-private.js'));
 return {dir,native};
}
test('stage copies only file allowlist, skips symlinks, preserves root',async t=>{
 const {dir,native}=await fixture(t);await stage(dir,native);
 const names=await readdir(join(native,'web'));
 assert.ok(names.includes('master-feature.js'));
 assert.ok(names.includes('manifest.webmanifest'));
 assert.ok(!names.includes('.env')&&!names.includes('master-private.js')&&!names.includes('private-backup.json'));
 assert.match(await readFile(join(dir,'sw.js'),'utf8'), /assets/);
 assert.match(await readFile(join(native,'web','sw.js'),'utf8'), /Native shell/);
});
test('fail closed on a required shell asset not present in the staged bundle',async t=>{
 const {dir}=await fixture(t);await rm(join(dir,'master-feature.js'));
 await assert.rejects(collect(dir), /Runtime asset/);
});
