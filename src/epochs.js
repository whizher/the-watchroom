import {CATALOG,unitsFor,ARCHIVED_EPISODE} from './library-catalog.js';
import {hashRaw,equal} from './portable.js';

// The production legacy formats have no expanded writer. Epoch 1 is the root.
// Successors must pin the reviewed predecessor, including its exact work map.
export const works=CATALOG.map(t=>[t.id,t.title,t.kind,t.year,unitsFor(t)]);
export const epoch=Object.freeze({
 epoch:1,floor:1,predecessor:null,
 manifest:'8630fd5e0f65ff7ee73ca653f59493f7cc842bad680d512270810be6c178d104',
 ownership:'141a2e4961c475b93479e36820107565c41da0cbd123c05e415ac1fc7eb4cc37'
});
export const identity=x=>({epoch:x.epoch,manifest:x.manifest,ownership:x.ownership,floor:x.floor});
export async function nextEpoch(previous,oldRows,rows){
 if(await hashRaw(JSON.stringify(oldRows))!==previous.ownership)throw Error('Wrong predecessor mapping.');
 const units=rows.flatMap(t=>t[4]);
 const byId=new Map(rows.map(t=>[t[0],t]));
 if(byId.size!==rows.length||new Set(units).size!==units.length||!units.includes(ARCHIVED_EPISODE))
  throw Error('Duplicate or missing mapping.');
 for(const [id,title,kind,year,ids] of oldRows){
  const t=byId.get(id);
  if(!t||!equal(t.slice(0,4),[id,title,kind,year])||!equal(t[4].slice(0,ids.length),ids))
   throw Error('Historical mapping changed.');
 }
 const ownership=await hashRaw(JSON.stringify(rows));
 if(ownership===previous.ownership)throw Error('Expected an additive manifest.');
 const predecessor=identity(previous);
 return {epoch:previous.epoch+1,floor:previous.floor+1,predecessor,ownership,
  manifest:await hashRaw(JSON.stringify([predecessor,ownership,ARCHIVED_EPISODE]))};
}
