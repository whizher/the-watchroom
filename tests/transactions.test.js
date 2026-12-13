import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY,STORAGE_KEY} from '../src/model.js';
import {openStorage} from './fixtures/c4-storage.js';
import {editWatch, undoWatch, withWriteLock} from '../src/transactions.js';

const clock = '2026-11-24T12:00:00Z';
const e1='daredevil:s1:e1', e2='daredevil:s1:e2', e3='daredevil:s1:e3';
function memory(raw=null) {
 return {raw,writes:0,getItem(k){assert.equal(k,STORAGE_KEY);return this.raw;},
  setItem(k,v){assert.equal(k,STORAGE_KEY);this.raw=v;this.writes++;}};
}
test('watch and Undo restore Unknown as absence, and preserve unrelated preferences',()=>{
 const before=EMPTY(), change=editWatch(before,[e1,e1],'watched',clock);
 assert.equal(change.undo.records.length,1);
 assert.deepEqual(change.next.progress[e1],{status:'watched',updatedAt:clock});
 const after=undoWatch({...change.next,favorites:['thor']},change.undo);
 assert.deepEqual(after.progress,{});assert.deepEqual(after.favorites,['thor']);assert.deepEqual(before.progress,{});
});
test('bulk Undo restores the exact mixed record set and leaves existing watched timestamps alone',()=>{
 const prior={...EMPTY(),progress:{[e1]:{status:'paused',source:'legacy',extra:'kept'},[e2]:{status:'watched',updatedAt:'2003-01-01Z'}}};
 const change=editWatch(prior,[e1,e2,e3],'watched',clock);
 assert.equal(change.undo.records.length,2);
 assert.deepEqual(change.next.progress[e2],prior.progress[e2]);
 assert.deepEqual(undoWatch(change.next,change.undo),prior);
 assert.equal(editWatch(change.next,[e1,e2,e3],'watched',clock).undo,null);
});
test('Undo rejects a newer change even if the status is identical and timestamp differs',()=>{
 const c=editWatch(EMPTY(),[e1],'watched',clock);
 const conflict={...c.next,progress:{[e1]:{status:'watched',updatedAt:'2027-01-01'}}};
 assert.throws(()=>undoWatch(conflict,c.undo),/changed|stale/i);
 assert.equal(conflict.progress[e1].updatedAt,'2027-01-01');
});
test('200 rapid alternations have one logical record and the latest edit can be undone',()=>{
 let s=EMPTY(), prior, u;
 for(let i=0;i<200;i++){prior=s;const c=editWatch(s,[e1],i%2?'unknown':'watched',clock);s=c.next;u=c.undo;}
 assert.equal(Object.keys(s.progress).length,0);assert.deepEqual(undoWatch(s,u),prior);
});
test('startup preserves exact legacy bytes and starts a fresh browser without writes',()=>{
 for(const raw of [null,JSON.stringify({...EMPTY(),progress:{thor:{status:'paused',source:'v0.1.0'}}},null,3)]){
  const db=memory(raw),store=openStorage(()=>db);
  assert.equal(store.problem,'');assert.equal(db.raw,raw);assert.equal(db.writes,0);
  assert.equal(store.state.progress.thor?.source,raw?'v0.1.0':undefined);
 }
});
test('competing tabs, unreadable storage and blocked writes all preserve the stored value',()=>{
 const db=memory(),a=openStorage(()=>db),b=openStorage(()=>db);const c=editWatch(a.state,[e1],'watched',clock);
 a.write(c.next);
 assert.throws(()=>b.write(EMPTY()),/another tab/i);
 db.raw='other bytes';assert.throws(()=>a.write(undoWatch(c.next,c.undo)),/another tab/i);assert.equal(db.raw,'other bytes');
 const bad=openStorage(()=>db);assert.ok(bad.problem);assert.throws(()=>bad.write(EMPTY()),/paused/i);
 const off=openStorage(()=>{throw Error('disabled')});assert.ok(off.problem);
 const full=memory(), fs=openStorage(()=>full);full.setItem=()=>{throw Error('quota')};
 assert.throws(()=>fs.write(c.next),/storage|save/i);assert.deepEqual(fs.state,EMPTY());
});


test('overlapping writes are serialized, stale complete exports refuse and a failed write can be retried',async()=>{
 const db=memory(),a=openStorage(()=>db),b=openStorage(()=>db);
 // The node implementation uses the same Web Locks request semantics as Chromium.
 const lock=navigator.locks;
 const results=await Promise.allSettled([[a,'thor'],[b,'iron-man']].map(([store,id])=>
  withWriteLock(lock,()=>store.write(editWatch(store.state,[id],'watched',clock).next))));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const stale=results[0].status==='rejected'?a:b, live=stale===a?b:a;
 assert.throws(()=>stale.snapshot(),/another tab/i);assert.deepEqual(live.snapshot().progress,JSON.parse(db.raw).progress);
 const fresh=openStorage(()=>db), edit=editWatch(fresh.state,[e1],'watched',clock);fresh.write(edit.next);
 const write=db.setItem;db.setItem=()=>{throw Error('quota')};
 assert.throws(()=>fresh.write(undoWatch(fresh.state,edit.undo)),/storage/i);
 db.setItem=write;fresh.write(undoWatch(fresh.state,edit.undo));assert.ok(!fresh.state.progress[e1]);
});
test('unavailable cross-tab locking leaves stored data readable and refuses mutations',async()=>{
 const db=memory(),store=openStorage(()=>db);await assert.rejects(withWriteLock(null,()=>store.write(EMPTY())),/browser|locking/i);
 assert.equal(db.raw,null);assert.deepEqual(store.snapshot(),EMPTY());
});
