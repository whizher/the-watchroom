import {ALL_UNIT_IDS} from './library-catalog.js';
import {STATES, STORAGE_KEY, statusOf} from './model.js';

export class StaleWriteError extends Error {}
export async function withWriteLock(manager,operation) {
 if (!manager) throw Error('This browser cannot lock edits across tabs. You can still read and export your history.');
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(Error('Write lock timed out. Review the last save.')),12000);
 try{
  return await manager.request(STORAGE_KEY+':write',{mode:'exclusive',signal:controller.signal},()=>{
   clearTimeout(timeout);return operation();
  });
 }finally{clearTimeout(timeout);}
}

export function editWatch(state, ids, status, updatedAt=new Date().toISOString()) {
 if (!STATES.includes(status)) throw Error('Invalid watch status.');
 const progress={...state.progress}, records=[];
 for (const id of new Set(ids)) {
  if (!ALL_UNIT_IDS.has(id)) throw Error('Unknown content ID.');
  if (statusOf(state,id)===status && !(status==='unknown' && Object.hasOwn(progress,id))) continue;
  const before = Object.hasOwn(progress,id) ? structuredClone(progress[id]) : null;
  if (status==='unknown') delete progress[id];
  else progress[id]={status,updatedAt};
  records.push({id,before,after:progress[id] ?? null});
 }
 return records.length ? {next:{...state,progress},undo:{records}} : {next:state,undo:null};
}
export function undoWatch(state, transaction) {
 if (!transaction || transaction.records.some(({id,after})=>
  JSON.stringify(state.progress[id] ?? null)!==JSON.stringify(after))) {
  throw new StaleWriteError('This edit has changed. Undo is no longer available.');
 }
 const progress={...state.progress};
 for (const {id,before} of transaction.records) {
  if (before===null) delete progress[id]; else progress[id]=structuredClone(before);
 }
 return {...state,progress};
}
