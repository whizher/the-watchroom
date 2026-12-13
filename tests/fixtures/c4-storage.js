import {ALL_UNIT_IDS,BY_ID} from '../../src/library-catalog.js';
import {EMPTY, STATES, STORAGE_KEY, statusOf, validateBackup} from '../../src/model.js';

export class StaleWriteError extends Error {}
export async function withWriteLock(manager,operation) {
 if (!manager) throw Error('This browser cannot lock edits across tabs. You can still read and export your history.');
 return manager.request(STORAGE_KEY+':write',{mode:'exclusive'},operation);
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

export function openStorage(getStorage) {
 let backend, lastStored, state=EMPTY(), problem='';
 try {
  backend=getStorage();
  lastStored=backend.getItem(STORAGE_KEY);
  if (lastStored!==null) {
   const saved=JSON.parse(lastStored);
   const {skipped}=validateBackup(saved,{forImport:true});
   if (skipped || !Array.isArray(saved.favorites) || saved.favorites.some(id=>!BY_ID.has(id)) ||
    !saved.settings || typeof saved.settings!=='object' || Array.isArray(saved.settings) ||
    ('theme' in saved.settings && !['dark','light'].includes(saved.settings.theme)) ||
    ('spoilers' in saved.settings && typeof saved.settings.spoilers!=='boolean')) throw Error('Invalid local state.');
   state=saved;
  }
 } catch {
  problem='Saved data could not be read. Saving and export are paused. Keep this browser’s data. Reopen a compatible Watchroom at this same address to recover your history.';
 }
 function verifyRevision() {
   if (problem) throw Error(problem);
   let current;
   try {current=backend.getItem(STORAGE_KEY);}
   catch {throw Error('Browser storage is unavailable. Your changes could not be saved.');}
   if (current!==lastStored) throw new StaleWriteError('Saved history changed in another tab. Reload before making changes.');
 }
 return {
  snapshot(){verifyRevision();return state;},
  get state(){return state;}, get problem(){return problem;},
  write(next) {
   verifyRevision();
   const raw=JSON.stringify(next);
   try {backend.setItem(STORAGE_KEY,raw);}
   catch {throw Error('Browser storage blocked the save. Check available space and browser settings.');}
   lastStored=raw;state=next;
  }
 };
}


// The expanded entry must not link against a cached, permissive v0.2.1 local opener.
export {openStorage as openCheckedStorage};
