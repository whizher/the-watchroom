import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,BY_ID,ALL_UNIT_IDS,getRouteDefinitions,seasonUnits} from '../src/catalog.js';
import {EMPTY,statusOf,setStatus,setSeasonStatus,statsFor,titleStats,validateBackup,mergeBackup,backupJSON} from '../src/model.js';
test('all IDs unique, all episodes unique',()=>{
 assert.equal(new Set(CATALOG.map(x=>x.id)).size,CATALOG.length);
 let all=[];for(const t of CATALOG) if(t.kind==='series')for(const s of t.seasons)all.push(...seasonUnits(t,s.number));else{};
 assert.equal(new Set(all).size,all.length);
 assert.ok(ALL_UNIT_IDS.size>300);
});
test('new visitors have Unknown progress for all 551 units',()=>{
 const state=EMPTY();
 assert.equal(CATALOG.length,86);
 assert.equal(ALL_UNIT_IDS.size,551);
 assert.equal(getRouteDefinitions().length,7); // My List is built from favorites in the UI.
 assert.equal(statsFor(state,[...ALL_UNIT_IDS]).unknown,551);
 assert.deepEqual(state.progress,{});
});
test('episode updates change all route progress through shared IDs',()=>{
 const routes=getRouteDefinitions();const defenders=routes.find(r=>r.id==='defenders');const release=routes.find(r=>r.id==='release');
 assert.ok(defenders.steps.find(x=>x.id==='daredevil:s3'));
 assert.ok(release.steps.find(x=>x.id==='daredevil:s3'));
 let st=EMPTY();const ep=seasonUnits(BY_ID.get('daredevil'),3)[0];st=setStatus(st,ep,'watched');
 assert.equal(statusOf(st,ep),'watched');assert.equal(titleStats(st,BY_ID.get('daredevil')).watched,1);
});
test('season status changes only the selected season',()=>{
 let st=EMPTY();st=setSeasonStatus(st,'daredevil',3,'watched');
 assert.equal(titleStats(st,BY_ID.get('daredevil')).watched,13);
 st=setSeasonStatus(st,'daredevil',3,'unknown');
 assert.equal(titleStats(st,BY_ID.get('daredevil')).watched,0);
});
test('explicit not-started differs from unknown',()=>{
 let st=EMPTY();assert.equal(statusOf(st,'iron-man'),'unknown');st=setStatus(st,'iron-man','not-started');assert.equal(statusOf(st,'iron-man'),'not-started');st=setStatus(st,'iron-man','unknown');assert.equal(statusOf(st,'iron-man'),'unknown');
});
test('backup roundtrip validates schema and merges',()=>{
 let st=setStatus(EMPTY(),'iron-man','watched');st.favorites=['daredevil'];
 const result=validateBackup(JSON.parse(backupJSON(st)));
 assert.equal(result.accepted,1);assert.deepEqual(result.state.favorites,['daredevil']);
 const merged=mergeBackup(EMPTY(),result.state);assert.equal(statusOf(merged,'iron-man'),'watched');
});
test('rejects invalid backups and unknown IDs are skipped',()=>{
 assert.throws(()=>validateBackup({schemaVersion:2,progress:{}}));
 assert.throws(()=>validateBackup({schemaVersion:1,progress:{'iron-man':{status:'hacked'}}}));
 const result=validateBackup({schemaVersion:1,progress:{'unknown-key':{status:'watched'},'iron-man':{status:'watched'}}});
 assert.equal(result.skipped,1);assert.equal(result.accepted,1);
});
test('multiple routes, film and episode overlap, chronological ambiguity disclosed',()=>{
 const routes=getRouteDefinitions();for(const id of ['release','chronological','infinity','multiverse','defenders','infinity-prep','doomsday-prep'])assert.ok(routes.some(r=>r.id===id));
 assert.ok(routes.find(r=>r.id==='chronological').description.includes('approximate'));
 assert.ok(routes.find(r=>r.id==='infinity').steps.some(x=>x.id==='avengers-endgame'));
 assert.ok(routes.find(r=>r.id==='doomsday-prep').steps.some(x=>x.id==='loki:s1'));
});
