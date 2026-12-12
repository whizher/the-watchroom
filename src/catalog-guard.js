import * as current from './library-catalog.js';
import * as old from './v021/library-catalog.js';
import * as prior from './v013/catalog.js';

// Pin ordered IDs and the association of each unit with a work, including fixed route order.
// This detects mixed packages. It is not a trust check on the host.
export function manifestRows(){
 return [current,old,prior].map(c=>[
  [...c.ALL_UNIT_IDS],c.CATALOG.map(t=>[t.id,t.title,t.kind,t.release,c.unitsFor(t)]),
  c.getRouteDefinitions().map(r=>[r.id,r.steps.map(s=>s.id)]),[...c.BY_ID.keys()]
 ]);
}
export async function verifyCatalog(rows=manifestRows()){
 const data=new TextEncoder().encode(JSON.stringify(rows));
 const digest=await crypto.subtle.digest('SHA-256',data);
 const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 if(hex!=='8630fd5e0f65ff7ee73ca653f59493f7cc842bad680d512270810be6c178d104')throw Error('Incompatible catalog. Reload before continuing.');
}

import {validateBackup as currentReader} from './model.js';
import {validateBackup as oldReader} from './v021/model.js';
import {validateBackup as priorReader} from './v013/model.js';

// Probe pure readers without opening browser storage. An old model may otherwise be
// linked to a newer ID set, even if each catalog was loaded correctly.
export function verifyReaders(readers=[currentReader,oldReader,priorReader]){
 const catalogs=[current,old,prior];
 for(const [index,read] of readers.entries()){
  const catalog=catalogs[index];
  const probe={schemaVersion:1,progress:Object.fromEntries([...catalog.ALL_UNIT_IDS].map(id=>[id,{status:'paused'}])),
   favorites:[...catalog.BY_ID.keys()],settings:{theme:'light',spoilers:true,preferredRoute:'my-list'}};
  const result=read(probe,{forImport:true}).state;
  if(result.favorites.length!==catalog.BY_ID.size||Object.keys(result.progress).length!==catalog.ALL_UNIT_IDS.size||
    result.settings.preferredRoute!==(index===2?undefined:'my-list'))throw Error('Incompatible backup reader.');
  const outside=['not-a-catalog-entry','one-shot-item-47','x-men-origins-wolverine'][index];
  for(const extra of [{favorites:[outside]},{progress:{[outside]:{status:'watched'}}}]){
   try{read({schemaVersion:1,progress:{},...extra},{forImport:true});}
   catch{continue;}
   throw Error('Incorrect backup boundary.');
  }
 }
}
