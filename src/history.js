import {epoch as current,identity} from './epochs.js';
import {EMPTY, STORAGE_KEY} from './model.js';
import {StaleWriteError} from './transactions.js';
import {parseInput,validated,hashRaw,portable,equal} from './portable.js';

export const DB='mcu-watch-tracker:history:v2';
const STORE='history', keys=['active','anchor','head','original','previous'];
const legacy=()=>localStorage.getItem(STORAGE_KEY);
const snapshot=raw=>raw===null?EMPTY():parseInput(raw,true);
const stale=()=>new StaleWriteError('History changed. Review the latest version before saving.');
const digest=x=>hashRaw(JSON.stringify(x));
function requireValid(ok,reason='Incomplete or inconsistent expanded history.'){
 if(!ok)throw Error(reason);
}
function predecessor(head){
 return current.predecessor!==null && equal(identity(head),current.predecessor);
}
function supported(head,allowPrevious=false){
 requireValid(head?.format===2 && (equal(identity(head),identity(current)) ||
  (allowPrevious && predecessor(head) && head.floor<current.floor)),
  'Incompatible history. Reopen a compatible Watchroom.');
}
function fields(db){
 requireValid(db.version===1 && db.objectStoreNames.length===1 && db.objectStoreNames[0]===STORE);
}
function collect(tx,callback,fail,strict){
 const store=tx.objectStore(STORE);
 const names=store.getAllKeys(),values=store.getAll();
 values.onsuccess=()=>{
  try{
   requireValid(store.keyPath===null && !store.autoIncrement && !store.indexNames.length);
   // A missing row prevents any write. Keep independently sealed rows readable.
   requireValid(strict?equal(names.result,keys):names.result.every(k=>keys.includes(k)));
   callback(Object.fromEntries(names.result.map((k,i)=>[k,values.result[i]])),store);
  }catch(e){fail(e);}
 };
}

// Only the first authorized save can commit an upgrade. Closing every connection
// allows a newer build to take over without requiring the visitor to close a tab.
function transact(plan){
 return new Promise((resolve,reject)=>{
  let settled=false,result,problem,transaction,absent=false;
  const create=plan && !plan.before;
  const request=indexedDB.open(DB,1);
  function abort(e){
   problem=e;
   try{transaction?.abort();}catch{/* A finished transaction requires readback. */}
  }
  function finish(err){
   if(settled)return;
   settled=true;clearTimeout(timer);
   if(err)reject(err);else resolve(result);
  }
  const timer=setTimeout(()=>{
   const err=Error('Database timed out. Reopen and check the last save.');
   abort(err);finish(err);
  },8000);
  function observe(tx){
   transaction=tx;
   tx.onabort=()=>{if(tx.mode!=='versionchange')finish(problem||tx.error||Error('Transaction aborted.'));};
   tx.oncomplete=()=>{if(tx.mode!=='versionchange')finish();};
  }
  request.onblocked=()=>finish(Error('Database access is blocked. Retry when the other version releases it.'));
  request.onerror=()=>absent?finish():finish(problem||request.error);
  request.onupgradeneeded=e=>{
   observe(request.transaction);
   if(settled || e.oldVersion!==0 || !create){
    absent=!settled && !plan && e.oldVersion===0;
    abort(stale());return;
   }
   try{
    plan.check();
    const store=request.result.createObjectStore(STORE);
    for(const k of keys)store.add(plan.next[k],k);
   }catch(err){abort(err);}
  };
  request.onsuccess=()=>{
   const db=request.result;
   try{
    if(settled)return;
    fields(db);
    if(create){
     if(transaction?.mode!=='versionchange')throw stale();
     finish();return;
    }
    const tx=db.transaction(STORE,plan?'readwrite':'readonly',plan?{durability:'strict'}:{});
    observe(tx);
    collect(tx,(existing,store)=>{
     if(!plan){result=existing;return;}
     supported(existing.head,plan.next.head.kind==='promote');
     if(!equal(existing,plan.before))throw stale();
     plan.check();
     for(const k of keys)if(k!=='original' && !equal(existing[k],plan.next[k]))store.put(plan.next[k],k);
    },abort,!!plan);
   }catch(err){abort(err);finish(err);}
   finally{db.close();}
  };
 });
}

const migration=async raw=>digest(['copy-1',STORAGE_KEY,raw!==null,await hashRaw(raw)]);
function checkAnchor(anchor,revision){
 requireValid(Number.isSafeInteger(anchor?.revision) && anchor.revision>0 && anchor.revision<=revision &&
  Array.isArray(anchor.touched) && anchor.touched.every(x=>typeof x==='string'));
 if(anchor.lastPresent!==undefined){
  requireValid(anchor.raw===null && typeof anchor.lastPresent==='string');snapshot(anchor.lastPresent);
 }
 snapshot(anchor.raw);requireValid(equal(validated(anchor.agreed),anchor.agreed));
}
async function validateDB(d,backups){
 const {head,active,original,anchor,previous}=d;
 supported(head,true);
 const {seal,...meta}=head;
 requireValid(seal===await digest(meta) && typeof head.lineage==='string' && !!head.lineage &&
  Number.isSafeInteger(head.revision) && head.revision>0);
 const failures=[];
 await Promise.all(['original','previous','active','anchor'].map(async k=>{
  try{
   requireValid(Object.hasOwn(d,k) && head.hashes[k]===await digest(d[k]));
   if(k==='original'){
    requireValid(original.key===STORAGE_KEY && (original.raw===null || typeof original.raw==='string') &&
      original.present===(original.raw!==null) && original.length===(original.raw?.length??0) &&
      head.migration===await migration(original.raw));
    if(original.present)backups.original=snapshot(original.raw);
   }
   if(k==='active'){requireValid(equal(validated(active),active));backups.active=active;}
   if(k==='anchor')checkAnchor(anchor,head.revision);
   if(k==='previous' && previous!==null){
    requireValid(previous.revision<head.revision && previous.lineage===head.lineage);
    checkAnchor(previous.anchor,previous.revision);
    requireValid(equal(validated(previous.active),previous.active));backups.previous=previous.active;
   }
  }catch{failures.push(k);}
 }));
 requireValid(!failures.length,'Unable to verify '+failures.join(', ')+'. Saving paused.');
}
let lockIssue='';
export function pauseForLock(){lockIssue='The browser denied the write lock. Saving is paused. Retry when locking is available.';}
export async function inspect(){
 let db,raw,earlier,problem='',blocked=lockIssue,backups={};
 try{
  if(!navigator.locks?.request)blocked='Web Locks unavailable. Read-only mode.';
 }catch{blocked='Browser locks unavailable. Read-only mode.';}
 try{
  if(indexedDB.databases){
   let timeout;
   try{
    await Promise.race([indexedDB.databases(),new Promise((_,reject)=>{
     timeout=setTimeout(()=>reject(Error('Storage discovery timed out.')),8000);
    })]);
   }finally{clearTimeout(timeout);}
  }
  db=await transact();
  if(db)await validateDB(db,backups);
 }catch(e){problem='Expanded history unavailable. '+e.message;}
 try{
  raw=legacy();earlier=snapshot(raw);
  portable(earlier);
  if(raw!==null)backups.legacy=earlier;
 }catch(e){problem+=' Earlier history unavailable. '+e.message;}
 const mode=problem?'blocked':db?(predecessor(db.head)?'promote':db.anchor.raw===raw?'active':'review'):raw===null?'fresh':'copy';
 const state=backups.active||earlier||EMPTY();
 const view={db,raw,earlier,problem,blocked,backups,mode,state};
 return view;
}
export function unchanged(a,b){
 return a.mode===b.mode && a.problem===b.problem && a.blocked===b.blocked && a.raw===b.raw && equal(a.db,b.db);
}
export async function refresh(view){
 const actual=await inspect();
 if(!unchanged(view,actual))throw stale();
 return actual;
}
function changes(before,after){
 const names=[];
 for(const section of ['settings','progress']){
  const ids=new Set([...Object.keys(before[section]),...Object.keys(after[section])]);
  for(const id of ids)if(!equal(before[section][id],after[section][id]))names.push(section+'.'+id);
 }
 if(!equal(before.favorites,after.favorites))names.push('favorites');
 return names;
}
async function prepare(view,active,kind,operation){
 const {db,raw}=view;
 const revision=(db?.head.revision||0)+1;
 requireValid(Number.isSafeInteger(revision));
 const lineage=db?.head.lineage??crypto.randomUUID();
 const original=db?.original??{raw,key:STORAGE_KEY,present:raw!==null,length:raw?.length??0,
  captured:new Date().toISOString(),policy:'copy-1',reader:current.manifest};
 const previous=db && ['review','return','replace','merge','promote'].includes(kind)?
  {lineage,revision:db.head.revision,active:db.active,anchor:db.anchor}:db?.previous??null;
 const anchor=(!db||kind==='review'||kind==='return')?{raw,agreed:active,revision,touched:[]}:
  {...db.anchor,touched:[...new Set([...db.anchor.touched,...changes(db.active,active)])]};
 if(raw===null && kind==='review' && typeof db.anchor.raw==='string')anchor.lastPresent=db.anchor.raw;
 const rows={original,active,anchor,previous};
 const hashes=Object.fromEntries(await Promise.all(Object.entries(rows).map(async ([k,v])=>
  [k,db && db[k]===v?db.head.hashes[k]:await digest(v)])));
 const id=db?.head.migration??await migration(raw);
 const head={format:2,...current,lineage,revision,kind,operation,hashes,migration:id};
 return {...rows,head:{...head,seal:await digest(head)}};
}

// Caller holds the shared origin lock, including any final file/proof rereads.
// The transaction compares all five records synchronously, not just an event hint.
export async function commit(view,next,kind='edit',live=()=>true,operation=crypto.randomUUID()){
 if(view.problem || view.blocked || lockIssue)throw Error(view.problem||view.blocked||lockIssue);
 if((view.mode==='promote')!==(kind==='promote') || (kind==='promote'&&!equal(next,view.db.active)))throw stale();
 if((view.mode==='copy' && kind!=='replace')!==(kind==='copy') || (view.mode==='review')!==(kind==='review'))throw stale();
 if(kind==='copy' && !equal(next,view.earlier))throw stale();
 requireValid(equal(validated(next),next));portable(next);
 const proposed=await prepare(view,next,kind,operation);
 const check=()=>{
  if(typeof checkPackage==='function')checkPackage();
  if(!live() || legacy()!==view.raw)throw stale();
  supported(proposed.head);
 };
 check();
 let failure;
 try{await transact({before:view.db,next:proposed,check});}catch(e){failure=e;}
 // Even on ambiguous acknowledgement, never reapply the plan. A reread
 // identifies an already committed operation or forces a fresh review.
 const result=await inspect();
 if(result.db && !result.backups.active)throw new StaleWriteError('Save could not be verified. Check recovery files before retrying.');
 if(!equal(result.db,proposed)){
  if(!result.problem && result.db?.head?.operation===operation && result.db.head.kind===kind &&
    (!view.db || result.db.head.lineage===view.db.head.lineage) && equal(result.db.active,next) &&
    result.db.head.revision===proposed.head.revision && result.db.head.migration===proposed.head.migration)return result;
  if(failure?.name==='QuotaExceededError')throw Error('Storage full. Keep your backups and check free space.');
  if(failure && unchanged(result,view))throw failure;
  throw stale();
 }
 return result;
}
