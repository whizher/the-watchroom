import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as v4 from './fixtures/v013/src/model.js';
import * as base from '../src/catalog.js';
import * as current from '../src/v021/library-catalog.js';
import {EMPTY, setStatus,validateBackup,mergeBackup,backupJSON} from '../src/model.js';
import {scopeIds,scopeStats,routesFor,recommend} from '../src/viewing.js';
import {openStorage} from './fixtures/c4-storage.js';
import {compatibleCopy} from '../src/compatibility.js';

const expected=['x-men-origins-wolverine',...[1,2].flatMap(s=>Array.from({length:5},(_,i)=>'i-am-groot:s'+s+':e'+(i+1)))].sort();
const full=()=>({...EMPTY(),favorites:['i-am-groot','thor','x-men-origins-wolverine'],settings:{theme:'light',spoilers:true,preferredRoute:'my-list',onboardingDismissed:true},
 progress:{thor:{status:'paused',source:'legacy'},'i-am-groot:s2:e5':{status:'watched',updatedAt:'2026-09-12T00:00:00Z'},'x-men-origins-wolverine':{status:'not-started'}}});
test('frozen v0.2.1 catalog includes the original fingerprint plus exactly the eleven approved units',()=>{
 const oldTitles=current.CATALOG.filter(t=>base.BY_ID.has(t.id));
 const ids=[oldTitles.flatMap(base.unitsFor).sort(),oldTitles.map(t=>t.id).sort(),oldTitles.flatMap(t=>(t.seasons||[]).map(s=>t.id+':s'+s.number)).sort()];
 assert.equal(createHash('sha256').update(JSON.stringify(ids)).digest('hex'),'a8a3aad6c97035dfd2862b933b1c7fb0cf0dced7a064e4187ded5e803c8d7d25');
 assert.deepEqual([...current.ALL_UNIT_IDS].filter(id=>!base.ALL_UNIT_IDS.has(id)).sort(),expected);
 assert.deepEqual([current.CATALOG.length,current.CATALOG.flatMap(t=>t.seasons??[]).length,current.ALL_UNIT_IDS.size,current.CATALOG.filter(t=>!t.upcoming).flatMap(current.viewingUnits).length,scopeIds('core').size,routesFor(EMPTY()).length],[88,48,562,560,345,8]);
 assert.equal(new Set(current.CATALOG.map(t=>t.id)).size,88);
 assert.equal(current.CATALOG.flatMap(current.unitsFor).length,562);
 assert.equal(current.CATALOG_REVIEWED,'2026-11-25');
 for(const id of expected)assert.equal(setStatus(EMPTY(),id,'watched').progress[id].status,'watched');
 assert.equal(scopeStats(EMPTY(),expected).unknown,11);
 assert.deepEqual(current.CATALOG.filter(t=>t.upcoming).map(t=>t.id),['avengers-doomsday']);
});
test('optional units appear in My List only, retain their dates and do not change core stats',()=>{
 const s=full(),routes=routesFor(s);
 for(const route of routes.slice(0,-1)) assert.ok(route.steps.every(step=>base.BY_ID.has(step.titleId)));
 const my=routes.at(-1);assert.equal(my.steps.length,4);
 assert.equal(current.BY_ID.get('x-men-origins-wolverine').release,'2009-05-01');
 assert.deepEqual(current.BY_ID.get('i-am-groot').seasons.map(s=>[s.release,s.episodes]),[['2022-08-10',5],['2023-09-06',5]]);
 assert.equal(scopeStats(s,scopeIds('all')).watched,1);assert.equal(scopeStats(s,scopeIds('core')).watched,0);
 assert.equal(recommend(s,my).unit.titleId,'i-am-groot');
});
test('new preferences round-trip, merge preserves local choices, replacement has neutral missing defaults',()=>{
 const s=full(), parsed=validateBackup(JSON.parse(backupJSON(s)),{forImport:true}).state;
 assert.deepEqual(parsed,s);assert.deepEqual(mergeBackup(EMPTY(),parsed).settings,EMPTY().settings);
 assert.deepEqual(validateBackup(EMPTY(),{forImport:true}).state.settings,{theme:'dark',spoilers:false});
 assert.throws(()=>validateBackup({...s,settings:{onboardingDismissed:'yes'}},{forImport:true}),/onboarding|preferences/i);
});
test('separate legacy copy reports omissions, preserves original and validates before filtering',()=>{
 const s=full(), before=JSON.stringify(s), {backup,removed}=compatibleCopy(s);
 assert.deepEqual(backup.progress,{thor:{status:'paused',source:'legacy'}});
 assert.deepEqual(backup.favorites,['thor']);assert.deepEqual(backup.settings,{theme:'light',spoilers:true});
 assert.deepEqual([removed.progress,removed.favorites],[2,2]);assert.equal(JSON.stringify(s),before);
 assert.throws(()=>compatibleCopy({...s,progress:{...s.progress,alien:{status:'watched'}}}),/unrecognized/i);
});
test('genuine version 4 model accepts historical-ID copies and rejects expanded backup atomically',()=>{
 const original=full(),raw=JSON.stringify(original),prior=v4.EMPTY();
 assert.throws(()=>v4.validateBackup(original,{forImport:true}),/unrecognized/i);
 assert.deepEqual(prior.progress,{});assert.equal(JSON.stringify(original),raw);
 assert.equal(v4.validateBackup(original).skipped,2);
 const copy=compatibleCopy(original).backup;
 assert.deepEqual(v4.validateBackup(copy,{forImport:true}).state.progress,copy.progress);
 const prefsOnly={...copy,settings:original.settings};
 assert.deepEqual(v4.validateBackup(prefsOnly,{forImport:true}).state.settings,copy.settings);
 const historical={...v4.EMPTY(),progress:{thor:{status:'paused',source:'v4'}},favorites:['thor']};
 const oldRaw=JSON.stringify(historical,null,2),db={getItem:()=>oldRaw,setItem(){throw Error('unexpected write')}};
 assert.deepEqual(openStorage(()=>db).state,historical);
 assert.deepEqual(validateBackup(JSON.parse(v4.backupJSON(historical)),{forImport:true}).state,historical);
});
