// Frozen readers are byte-for-byte copies. Never edit them to accept a newer catalog.
import * as catalog13 from './v013/catalog.js';
import * as catalog21 from './v021/library-catalog.js';
import {validateBackup as read13} from './v013/model.js';
import {validateBackup as read21} from './v021/model.js';
import {validateBackup,mergeBackup} from './model.js';

const strict={forImport:true};
const routes21=new Set([...catalog21.getRouteDefinitions().map(r=>r.id),'my-list']);
const targets={
 v013:{catalog:catalog13,read:read13,keys:['theme','spoilers']},
 v021:{catalog:catalog21,read:read21,keys:['theme','spoilers','preferredRoute','onboardingDismissed']}
};
const only=(a,b)=>a.filter(key=>!b.includes(key));
function equal(a,b) {
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
}
export function compatibleCopy(input,target='v013') {
 const {state}=validateBackup(input,strict);
 if(!Object.hasOwn(targets,target))throw Error('Choose a supported target.');
 const {catalog,read,keys}=targets[target];
 const progress=Object.fromEntries(Object.entries(state.progress).filter(([id])=>catalog.ALL_UNIT_IDS.has(id)));
 const favorites=state.favorites.filter(id=>catalog.BY_ID.has(id));
 const settings=Object.fromEntries(Object.entries(state.settings).filter(([key,value])=>
  keys.includes(key)&&(key!=='preferredRoute'||routes21.has(value))));
 const omitted={
  progress:only(Object.keys(state.progress),Object.keys(progress)),
  favorites:only(state.favorites,favorites),
  settings:only(Object.keys(input.settings??{}),Object.keys(settings))
 };
 const backup={...state,progress,favorites,settings};
 if(!equal(read(backup,strict).state,backup))throw Error('Target validation changed this copy. Keep the original.');
 return {backup,omitted,removed:{progress:omitted.progress.length,favorites:omitted.favorites.length}};
}

export function matchesDestination(destination,input) {
 const {state}=validateBackup(input,strict);
 return ['progress','favorites','settings'].every(key=>Object.hasOwn(input,key)&&equal(destination[key],state[key]));
}

export function restorePlan(current,input,mode) {
 if(mode!=='merge'&&mode!=='replace')throw Error('Choose Merge or Replace.');
 const {state}=validateBackup(input,strict);
 const next=mode==='merge'?mergeBackup(current,state):state;
 const before=Object.keys(current.progress),after=Object.keys(next.progress);
 const added=only(after,before),removed=only(before,after);
 const changed=after.filter(key=>Object.hasOwn(current.progress,key)&&!equal(current.progress[key],next.progress[key]));
 const favorites={
  added:only(next.favorites,current.favorites),
  removed:only(current.favorites,next.favorites),
  changed:!equal(current.favorites,next.favorites)
 };
 const keys=new Set([...Object.keys(current.settings),...Object.keys(next.settings)]);
 const settings=[...keys].filter(key=>current.settings[key]!==next.settings[key]);
 // A reduced restore must not erase catalog additions without a recoverable original.
 const needsBackup=removed.some(id=>!catalog13.ALL_UNIT_IDS.has(id))||
  favorites.removed.some(id=>!catalog13.BY_ID.has(id));
 return {next,added,changed,removed,favorites,settings,needsBackup};
}
