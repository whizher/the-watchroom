import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as old from '../src/v021/model.js';
import * as prior from '../src/v013/model.js';
import {ALL_UNIT_IDS as units21,BY_ID as titles21} from '../src/v021/library-catalog.js';
import {ALL_UNIT_IDS as units13,BY_ID as titles13} from '../src/v013/catalog.js';
import {EMPTY,validateBackup,backupJSON} from '../src/model.js';
import {openStorage} from './fixtures/c4-storage.js';
import * as review from '../src/compatibility.js';

const strict={forImport:true},carter='one-shot-agent-carter',consultant='one-shot-the-consultant',item='one-shot-item-47';
const sample=()=>({...EMPTY(),progress:{
 'iron-man':{status:'watched',source:'legacy'},
 'i-am-groot:s1:e1':{status:'paused',updatedAt:'2003-01-01T00:00:00+07:00'},
 'x-men-origins-wolverine':{status:'not-started'},
 [consultant]:{status:'watched'},[carter]:{status:'watching',updatedAt:'2026-12-01T03:04:05Z'}
},favorites:['iron-man',item,'i-am-groot'],settings:{theme:'light',spoilers:true,preferredRoute:'my-list',onboardingDismissed:true}});
test('R01 old validators and title manifests are pinned to original files',()=>{
 const hashes=JSON.parse(readFileSync('docs/v021-manifest.json')).sha256;
 for (const name of ['model','catalog','library-catalog']){
  const bytes=readFileSync('src/v021/'+name+'.js');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hashes['src/'+name+'.js']);
  if(name!=='library-catalog')assert.deepEqual(readFileSync('src/v013/'+name+'.js'),readFileSync('tests/fixtures/v013/src/'+name+'.js'));
 }
 assert.deepEqual([units21.size,titles21.size,units13.size,titles13.size],[562,88,551,86]);
});
test('R01 both old formats preserve archived progress, absent dates and source fields',()=>{
 for(const target of [old,prior]){
  const s={...target.EMPTY(),favorites:['thor'],progress:{'x-men-97:s2:e10':{status:'watched',source:'v1'}}};
  assert.deepEqual(validateBackup(JSON.parse(target.backupJSON(s)),strict).state,s);
 }
});
test('R02 untouched target validators reject unfamiliar favorites and status IDs independently',()=>{
 for(const target of [old,prior])for(const data of [{favorites:[item]},{progress:{[item]:{status:'watched'}}}])
  assert.throws(()=>target.validateBackup({...EMPTY(),...data},strict),/unrecognized/i);
});
for (const [id,target,kept,removed] of [['v021',old,['iron-man','i-am-groot'],[2,1,0]],['v013',prior,['iron-man'],[4,2,2]]]){
 test('R03 projected copy, losses and exact order for '+id,()=>{
  const state=sample(),before=JSON.stringify(state),result=review.compatibleCopy(state,id);
  assert.deepEqual(result.backup.favorites,kept);assert.equal(JSON.stringify(state),before);
  const actual=target.validateBackup(JSON.parse(backupJSON(result.backup)),strict).state;
  assert.deepEqual(actual,result.backup);
  assert.deepEqual(['progress','favorites','settings'].map(k=>result.omitted[k].length),removed);
  for(const [key,record] of Object.entries(actual.progress))assert.deepEqual(record,state.progress[key]);
  assert.deepEqual(actual.settings,id==='v013'?{theme:'light',spoilers:true}:state.settings);
  assert.deepEqual(review.compatibleCopy(EMPTY(),id).omitted,{progress:[],favorites:[],settings:[]});
  assert.deepEqual(review.compatibleCopy({...EMPTY(),favorites:[item],progress:{[carter]:{status:'paused'}}},id).backup,EMPTY());
 });
}
test('R03 validation runs before reduction and never treats a bad record as an omission',()=>{
 for(const data of [{progress:{[carter]:{status:'bad'}}},{progress:{[item]:{status:'watched',source:42}}},{favorites:['alien']},{settings:{theme:'green'}},{schemaVersion:2}])
  assert.throws(()=>review.compatibleCopy({...EMPTY(),...data},'v021'));
 assert.throws(()=>review.compatibleCopy(sample(),'v999'));
 const x=sample();x.settings.preferredRoute='future-route';
 assert.deepEqual(review.compatibleCopy(x,'v021').omitted.settings,['preferredRoute']);
});
test('R04 merge preview matches older incoming conflicts, Unknown omissions and ordering',()=>{
 const state=sample(),incoming={...EMPTY(),progress:{[carter]:{status:'paused',updatedAt:'2001-01-01'},thor:{status:'watched'},'iron-man':{status:'unknown'}},favorites:[item,'thor']};
 const d=review.restorePlan(state,incoming,'merge');
 assert.deepEqual(d.added,['thor']);assert.deepEqual(d.changed,[carter]);assert.deepEqual(d.removed,[]);
 assert.deepEqual(d.next.settings,state.settings);assert.deepEqual(d.next.favorites,[...state.favorites,'thor']);
 assert.deepEqual(d.next.progress['iron-man'],state.progress['iron-man']);assert.deepEqual(d.next.progress[carter],incoming.progress[carter]);
 const r=review.restorePlan(state,incoming,'replace');
 assert.equal(r.removed.length,4);assert.deepEqual(r.favorites.removed,['iron-man','i-am-groot']);
 assert.deepEqual(r.favorites.added,['thor']);assert.equal(r.settings.length,4);
 assert.deepEqual(r.next,validateBackup(incoming,strict).state);
 assert.throws(()=>review.restorePlan(state,incoming,''));
 assert.throws(()=>review.restorePlan(state,{...incoming,favorites:['invalid']},'replace'));
});
test('R04 selection, opaque record changes and matching destination backup',()=>{
 const s=sample(),file=JSON.parse(backupJSON(s));
 assert.ok(review.matchesDestination(s,file));assert.ok(!review.matchesDestination(s,{...file,favorites:[...s.favorites].reverse()}));
 const newer=sample();newer.progress[carter].updatedAt='2026-12-11';
 assert.ok(!review.matchesDestination(newer,file));
 assert.deepEqual(review.restorePlan(newer,file,'merge').changed,[carter]);
 assert.throws(()=>review.matchesDestination(s,{...file,favorites:['alien']}));
});
test('A08 unknown favorites or unreadable history never yield a writable or exportable empty snapshot',()=>{
 for(const raw of [JSON.stringify({...EMPTY(),favorites:['alien']}),'{',JSON.stringify({...EMPTY(),progress:{alien:{status:'watched'}}})]){
  let writes=0;const store=openStorage(()=>({getItem:()=>raw,setItem:()=>writes++}));
  assert.ok(store.problem);assert.throws(()=>store.snapshot());assert.throws(()=>store.write(EMPTY()));assert.equal(writes,0);
 }
});
test('R06 restore full first then reviewed old edits preserves both sparse records',()=>{
 const s=sample(),legacy=review.compatibleCopy(s,'v021').backup;
 legacy.progress['iron-man']={status:'paused',updatedAt:'2026-12-11'};
 legacy.favorites.push('thor');
 const d=review.restorePlan(s,legacy,'merge');
 assert.deepEqual(d.changed,['iron-man']);assert.deepEqual(d.next.progress[carter],s.progress[carter]);
 assert.equal(d.next.progress['iron-man'].status,'paused');assert.deepEqual(d.next.favorites,[...s.favorites,'thor']);
});

test('R04 restore and conversion are explicit distinct steps with omission labels',async()=>{
 const {settingsPage}=await import('../src/secondary-pages.js');
 const {routesFor}=await import('../src/viewing.js');
 const html=settingsPage(EMPTY(),routesFor(EMPTY()),'release',true);
 for(const name of ['Merge','Replace','Review restore','Preview omissions','v0.2.1','v0.1.3','Export complete JSON backup'])assert.ok(html.includes(name),name);
 assert.ok(review.restorePlan(sample(),review.compatibleCopy(sample(),'v021').backup,'replace').needsBackup);
 assert.equal(review.restorePlan(sample(),EMPTY(),'merge').needsBackup,false);
});
test('R08 reject mixed catalog or historical target IDs even with the right counts',async()=>{
 const {verifyCatalog,manifestRows}=await import('../src/catalog-guard.js');
 const rows=manifestRows();
 await verifyCatalog(rows);
 for(const row of rows){
  const changed=structuredClone(rows);changed[rows.indexOf(row)][0][0]='other';
  await assert.rejects(verifyCatalog(changed),/catalog/i);
 }
});

test('R08 a validator wired to the wrong catalog or preferences cannot unlock edits',async()=>{
 const {verifyReaders}=await import('../src/catalog-guard.js');
 verifyReaders();
 assert.throws(()=>verifyReaders([old.validateBackup,old.validateBackup,prior.validateBackup]));
 assert.throws(()=>verifyReaders([validateBackup,validateBackup,prior.validateBackup]));
 assert.throws(()=>verifyReaders([validateBackup,old.validateBackup,old.validateBackup]));
});
test('R03 both copies keep all target IDs in order including the archived unit',async()=>{
 const {ALL_UNIT_IDS,BY_ID}=await import('../src/library-catalog.js');
 const history={...EMPTY(),progress:Object.fromEntries([...ALL_UNIT_IDS].map(id=>[id,{status:'watched',source:'legacy'}])),favorites:[...BY_ID.keys()].reverse()};
 for (const [target,units,titles] of [['v021',units21,titles21],['v013',units13,titles13]]) {
  const plan=review.compatibleCopy(history,target);
  assert.deepEqual(Object.keys(plan.backup.progress),[...units]);
  assert.deepEqual(plan.backup.favorites,[...titles.keys()].reverse());
  assert.deepEqual(plan.backup.progress['x-men-97:s2:e10'],history.progress['x-men-97:s2:e10']);
 }
});
test('R04 restore proof cannot be a partial file, a reordered list or a different legacy source',()=>{
 const s=sample();
 assert.equal(review.matchesDestination(s,JSON.parse(backupJSON(s))),true);
 assert.equal(review.matchesDestination(s,{...s,favorites:s.favorites.slice().reverse()}),false);
 assert.equal(review.matchesDestination(s,{...s,progress:{...s.progress,'iron-man':{status:'watched'}}}),false);
 assert.equal(review.matchesDestination({...EMPTY(),favorites:[item]},{schemaVersion:1,progress:{},favorites:[item]}),false);
});
