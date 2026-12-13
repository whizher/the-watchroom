import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {once} from 'node:events';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {makePreview,projectPath} from '../scripts/preview.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const manifest=JSON.parse(await readFile(join(root,'release-manifest.json'),'utf8'));
const files=Object.keys(manifest.sha256).sort();
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

test('the complete static artifact contains only the reviewed application bytes',async()=>{
  const built=(await readdir(join(root,'dist'),{recursive:true,withFileTypes:true}))
    .filter(entry=>entry.isFile()).map(entry=>join(entry.parentPath,entry.name).slice(join(root,'dist').length+1).replaceAll('\\','/')).sort();
  assert.deepEqual(built,files);
  for(const name of files) assert.equal(digest(await readFile(join(root,'dist',name))),manifest.sha256[name],name);
});
test('entry assets, stylesheets and every JavaScript import resolve within a project subdirectory',async()=>{
  const origin='https://example.invalid',base=new URL(projectPath,origin);
  const html=await readFile(join(root,'dist','index.html'),'utf8');
  const roots=[...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(match=>match[1]);
  const visited=new Set(['index.html']);
  async function follow(parent,ref){
    const url=new URL(ref,parent);
    assert.equal(url.origin,origin);assert.ok(url.pathname.startsWith(projectPath),url.href);
    const name=url.pathname.slice(projectPath.length);
    assert.ok(files.includes(name),name);
    if(visited.has(name))return;
    visited.add(name);
    const text=await readFile(join(root,'dist',name),'utf8');
    const references=name.endsWith('.js')?[...text.matchAll(/^\s*(?:import|export)\s+(?:[^'"\n]*?\bfrom\s*)?(['"])([^'"\n]+)\1/gm), ...text.matchAll(/\bimport\s*\(\s*(['"])([^'"\n]+)\1/g)].map(x=>x[2]):
      [...text.matchAll(/url\(\s*['"]?([^)'"]+)/g)].map(x=>x[1]).filter(x=>!x.startsWith('data:'));
    for(const child of references) await follow(url,child);
  }
  for(const name of roots) await follow(base,name);
  assert.deepEqual([...visited].sort(),files);
});
test('an isolated project preview serves the correct MIME types, deep links and project-relative URLs',async(t)=>{
  const server=makePreview();
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const origin='http://127.0.0.1:'+server.address().port;
  for(const [name,type] of [['','text/html'],[files.find(f=>f.endsWith('.css')),'text/css'],[files.find(f=>f.endsWith('.js')),'text/javascript']]){
    const response=await fetch(origin+projectPath+name);assert.equal(response.status,200);
    assert.ok(response.headers.get('content-type').startsWith(type));assert.equal(digest(Buffer.from(await response.arrayBuffer())),manifest.sha256[name||'index.html']);
  }
  for(const hash of ['watchlist','my-list','stats','settings']) assert.equal((await fetch(origin+projectPath+'#'+hash)).status,200);
  for(const bad of ['/src/app.js',projectPath+'tests/fixtures/v010-synthetic.json',projectPath+'package.json','/qa/transfer-peer.html']){
    assert.equal((await fetch(origin+bad)).status,404,bad);
  }
  const redirect=await fetch(origin+projectPath.slice(0,-1),{redirect:'manual'});assert.equal(redirect.headers.get('location'),projectPath);
});
test('the standalone rollback test uses exact model and catalog bytes from the v0.1.3 commit',async()=>{
  const expected={catalog:'820e7110cae3e40862fd912204ca96a7d157684ff4f3b6f3fb1cf2c6e6ed6d4a',model:'32cb0bdc13151c055510de430cbd0fbafd28852c39530447c089d8366f5405c1'};
  for(const [name,hash] of Object.entries(expected)) assert.equal(digest(await readFile(join(root,'tests/fixtures/v013/src',name+'.js'))),hash);
});
