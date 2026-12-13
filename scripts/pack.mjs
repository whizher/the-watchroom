// Small, deliberately restricted linker for this acyclic, dependency-free app.
// Reject unsupported module syntax. Keep all inter-module bindings in one file.
import {readFile} from 'node:fs/promises';
import {posix} from 'node:path';
import {createHash} from 'node:crypto';
const read=file=>readFile(new URL('../'+file,import.meta.url),'utf8');
const hash=(s,type='hex')=>createHash('sha256').update(s).digest(type);
const integrity=text=>'sha256-'+hash(text,'base64');
export async function packageFor(mode){
 const names=new Map(),visiting=new Set(),code=[],sources={};
 async function link(file){
  if(names.has(file))return names.get(file);
  if(visiting.has(file)||!/^src\/(?:(?:v013|v021)\/)?[a-z-]+\.js$/.test(file))throw Error('Unsupported module '+file);
  visiting.add(file);
  const source=await read(file);
  sources[file]=hash(source);
  const returned=[],imports=[];
  const pattern=/^(import|export) (\{[^}]*\}|\* as \w+) from '([^']+)';/gm;
  for(const [,type,bindings,path] of source.matchAll(pattern)){
   const ref=await link(posix.join(posix.dirname(file),path));
   if(type==='export'){
    for(const field of bindings.slice(1,-1).split(',').map(v=>v.trim()))returned.push(field+':'+ref+'.'+field);
   }else{
    const lhs=bindings.startsWith('*')?bindings.slice(5):bindings.replace(/\s+as\s+/g,':');
    imports.push('const '+lhs+'='+ref+';');
   }
  }
  const body=source.replace(pattern,'').replace(/^export ((?:async )?function|class|const) (\w+)/gm,(_,kind,key)=>{
   returned.push(key);return kind+' '+key;
  });
  if(/^\s*(import|export)\s|\bimport\s*\(/m.test(body))throw Error('Unlinked import or export in '+file);
  const id='__unit'+names.size;
  names.set(file,id);visiting.delete(file);
  code.push('// '+file+'\nconst '+id+'=await (async()=>{\n'+imports.join('\n')+'\n'+body+'\nreturn {'+returned.join(',')+'};\n})();');
  return id;
 }
 await link('src/app.js');
 const html=await read('index.html'),css=await read('styles.css'),body=code.join('\n');
 const build='wr-'+hash(JSON.stringify([mode,html,css,body,await read('scripts/pack.mjs')]));
 const style=css+'\n:root{--watchroom-build:'+build+'}\n';
 const guard=`// The browser checks both resources with SRI. Check HTML linkage too.
function checkPackage(){
 const root=document.documentElement,link=document.querySelector('link[rel="stylesheet"]'),script=document.querySelector('script');
 const hex=import.meta.url.split('/').pop().split('.')[0];
 if(root.dataset.build!=='${build}' || root.dataset.mode!=='${mode}' ||
    !/^[a-f0-9]{64}$/.test(hex) || script?.src!==import.meta.url ||
    script.integrity!=='sha256-'+btoa(String.fromCharCode(...hex.match(/../g).map(h=>parseInt(h,16)))) ||
    link?.integrity!=='${integrity(style)}' || link.getAttribute('href')!=='./${hash(style)}.css' ||
    getComputedStyle(root).getPropertyValue('--watchroom-build').trim()!=='${build}'){
     document.getElementById('app').textContent='Files do not match. Saving is paused. Keep your browser data and reopen a compatible Watchroom.';
     throw Error('Incompatible application package.');
 }
}
checkPackage();
`;
 const app=guard+body;
 const index=html.replace('<html lang="en">','<html lang="en" data-build="'+build+'" data-mode="'+mode+'">')
  .replace('href="./styles.css"','href="./'+hash(style)+'.css" integrity="'+integrity(style)+'"')
  .replace('src="./src/app.js"','src="./'+hash(app)+'.js" integrity="'+integrity(app)+'"');
 const files={'index.html':index,[hash(app)+'.js']:app,[hash(style)+'.css']:style};
 return {files,build,sha256:Object.fromEntries(Object.entries(files).map(([file,content])=>[file,hash(content)])),sources};
}
