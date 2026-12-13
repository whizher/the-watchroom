import {validateBackup,backupJSON} from './model.js';
import {getRouteDefinitions} from './library-catalog.js';
import {validateBackup as read13} from './v013/model.js';
import {validateBackup as read21} from './v021/model.js';

export const LIMIT=2*1024*1024;
const routes=new Set([...getRouteDefinitions().map(r=>r.id),'my-list']);
const readers={current:validateBackup,v013:read13,v021:read21};
const length=s=>new TextEncoder().encode(s).length;
export const equal=(a,b)=>a===b || (!!a && !!b && typeof a==='object' && typeof b==='object' &&
 Array.isArray(a)===Array.isArray(b) && Object.keys(a).length===Object.keys(b).length &&
 Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k])));

export async function hashRaw(raw){
 // Tag null separately. UTF-8 alone would conflate unpaired UTF-16 surrogates.
 const data=new Uint8Array(1+(raw?.length??0)*2);
 if(raw!==null){
  data[0]=1;
  for(let i=0;i<raw.length;i++){
   const c=raw.charCodeAt(i);
   data[1+2*i]=c;data[2+2*i]=c>>>8;
  }
 }
 const d=await crypto.subtle.digest('SHA-256',data);
 return Array.from(new Uint8Array(d),n=>n.toString(16).padStart(2,'0')).join('');
}

// Scan all quoted tokens before parsing the object. JSON.parse checks the grammar,
// but would already have overwritten duplicates, including escaped key aliases.
export function parseUnique(text){
 const stack=[];
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='{'||ch==='['){
   if(stack.length>=32)throw Error('Unexpected JSON nesting.');
   stack.push(new Set());
  }else if(ch==='}'||ch===']')stack.pop();
  else if(ch==='"'){
   const start=i++;
   for(;i<text.length && text[i]!=='"';i++)if(text[i]==='\\')i++;
   let next=i+1;
   while(next<text.length && /\s/.test(text[next]))next++;
   if(text[next]===':' && stack.length){
    const key=JSON.parse(text.slice(start,i+1)),keys=stack.at(-1);
    if(keys.has(key))throw Error('Duplicate JSON key. Keep the original and check the file.');
    keys.add(key);
   }
  }
 }
 return JSON.parse(text);
}
function known(value,keys){
 for(const name of Object.keys(value))if(!keys.includes(name))throw Error('Unsupported field: '+name.slice(0,80));
}
export function validated(input,local=true){
 const {state}=validateBackup(input,{forImport:true});
 known(input,['schemaVersion','progress','favorites','settings','initialized','application','exportedAt']);
 if('initialized' in input && input.initialized!==true)throw Error('Incomplete history marker.');
 if(local && (!input.settings || !Array.isArray(input.favorites)))throw Error('Incomplete earlier history.');
 if(input.favorites && !equal(input.favorites,state.favorites))throw Error('Duplicate favorite. Review the original list.');
 if(input.settings){
  known(input.settings,['theme','spoilers','preferredRoute','onboardingDismissed']);
  if('preferredRoute' in input.settings && !routes.has(input.settings.preferredRoute))throw Error('Unsupported preferred route.');
  if(local && !equal(input.settings,state.settings))throw Error('Incomplete preferences. Preserve the original history.');
 }
 for(const [id,r] of Object.entries(input.progress)){
  if(r.status==='unknown'){
   if(local || Object.keys(r).length>1)throw Error('Ambiguous Unknown record. Review the original history.');
  }else if(!equal(r,state.progress[id]))throw Error('Unsupported record metadata: '+id);
 }
 return state;
}
export function parseInput(text,local=false){
 if(!local && length(text)>LIMIT)throw Error('Backup exceeds 2 MiB.');
 try{return validated(parseUnique(text),local);}
 catch(err){if(err instanceof SyntaxError)throw Error('Malformed JSON. Keep the original history.');throw err;}
}
export function portable(state,target='current'){
 if(!Object.hasOwn(readers,target))throw Error('Unsupported export.');
 let text=backupJSON(state);
 if(length(text)>LIMIT)text=JSON.stringify(JSON.parse(text));
 if(length(text)>LIMIT)throw Error('A complete backup would exceed 2 MiB. Change blocked. Keep the original history.');
 const actual=readers[target](JSON.parse(text),{forImport:true}).state;
 if(!equal(actual,state))throw Error('The destination cannot restore this history exactly.');
 return text;
}
