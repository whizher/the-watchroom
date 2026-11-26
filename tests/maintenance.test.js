import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {CATALOG, BY_ID, ALL_UNIT_IDS, CORE, ARCHIVED_EPISODE, CATALOG_REVIEWED, getRouteDefinitions, unitsFor, episodeUnits, seasonUnits, viewingUnits} from '../src/catalog.js';
import {EMPTY, backupJSON, validateBackup, mergeBackup, setSeasonStatus, setStatus, statsFor, titleStats} from '../src/model.js';

const importing = data => validateBackup(data,{forImport:true}).state;
const originalIds = 'a8a3aad6c97035dfd2862b933b1c7fb0cf0dced7a064e4187ded5e803c8d7d25';
const routes = new Map(getRouteDefinitions().map(route=>[route.id,route]));
test('the v3 title, season and tracking identifiers are identical',()=>{
 const seasons=CATALOG.flatMap(t=>(t.seasons||[]).map(s=>t.id+':s'+s.number)).sort();
 assert.equal(seasons.length,46);
 const ids=[[...ALL_UNIT_IDS].sort(),CATALOG.map(t=>t.id).sort(),seasons];
 assert.equal(createHash('sha256').update(JSON.stringify(ids)).digest('hex'),originalIds);
 const fresh=EMPTY();
 assert.deepEqual(fresh.settings,{theme:'dark',spoilers:false});
 assert.equal(statsFor(fresh,CORE.filter(t=>!t.upcoming).flatMap(viewingUnits)).unknown,345);
 assert.equal(statsFor(fresh,[...ALL_UNIT_IDS]).unknown,551);
});
test('each of the seven fixed routes has exactly one reference to each of its stops and units',()=>{
 const expected={release:75,chronological:74,infinity:23,multiverse:38,defenders:16,'infinity-prep':12,'doomsday-prep':12};
 for(const [id,n] of Object.entries(expected)){
  const steps=routes.get(id).steps;
  assert.equal(steps.length,n,id);
  assert.equal(new Set(steps.map(s=>s.id)).size,n,id);
  const units=steps.flatMap(step=>{
   const t=BY_ID.get(step.titleId);assert.ok(t);
   const expansion=step.season?seasonUnits(t,step.season):unitsFor(t);
   assert.ok(expansion.length&&expansion.every(id=>ALL_UNIT_IDS.has(id)));
   return expansion;
  });
  assert.equal(new Set(units).size,units.length,id);
 }
});
test('US film and TV dates drive release order and keep scheduled films distinct',()=>{
 assert.equal(CATALOG_REVIEWED,'2026-11-23');
 for(const title of CATALOG){
  for(const row of [title,...(title.seasons||[])]) {
   assert.match(row.release,/^\d{4}-\d{2}-\d{2}$/);
   assert.equal(new Date(row.release).toISOString().slice(0,10),row.release);
   assert.equal(row.year,Number(row.release.slice(0,4)));
   assert.equal(row.release>CATALOG_REVIEWED,Boolean(title.upcoming));
  }
 }
 assert.deepEqual(CATALOG.filter(t=>t.upcoming).map(t=>[t.id,t.release,t.runtime]),[['avengers-doomsday','2026-12-18',null]]);
 assert.equal(BY_ID.get('punisher-one-last-kill').runtime,50);
 assert.equal(BY_ID.get('werewolf-by-night').runtime,54);
 const release=routes.get('release').steps;
 assert.deepEqual(release.map(s=>s.release),release.map(s=>s.release).slice().sort());
 assert.ok(release.findIndex(s=>s.id==='thor-ragnarok')<release.findIndex(s=>s.id==='the-punisher:s1'));
 assert.equal(release.find(s=>s.id==='daredevil:s3').release,'2018-10-19');
 assert.equal(release.at(-1).id,'avengers-doomsday');
 assert.ok(!routes.get('chronological').steps.some(s=>BY_ID.get(s.titleId).upcoming));
});
test('curated chronology keeps supported season groups in order',()=>{
 const list=routes.get('chronological').steps.map(s=>s.id);
 assert.equal(list[0],'eyes-of-wakanda:s1');
 const ordered=['daredevil:s1','jessica-jones:s1','avengers-age-ultron','ant-man','daredevil:s2','luke-cage:s1','iron-fist:s1','the-defenders:s1','captain-america-civil-war','the-punisher:s1','jessica-jones:s2','luke-cage:s2','iron-fist:s2','daredevil:s3','thor-ragnarok','the-punisher:s2','jessica-jones:s3','ant-man-wasp','avengers-infinity-war','avengers-endgame','loki:s1','what-if:s1','wandavision:s1','shang-chi','falcon-winter-soldier:s1','spider-man-far-from-home'];
 const indices=ordered.map(id=>list.indexOf(id));assert.ok(indices.every(n=>n>=0));
 assert.deepEqual(indices,indices.slice().sort((a,b)=>a-b));
});
test('legacy X-Men slot round-trips independently from released episodes and season edits',()=>{
 const title=BY_ID.get('x-men-97');assert.equal(title.continuity,'alternate');
 assert.equal(episodeUnits(title,2).length,9);assert.ok(ALL_UNIT_IDS.has(ARCHIVED_EPISODE));
 let state=setStatus(EMPTY(),ARCHIVED_EPISODE,'paused');
 state=setSeasonStatus(state,title.id,2,'watched');
 assert.equal(titleStats(state,title).watched,9);assert.equal(titleStats(state,title).total,19);
 const recovered=importing(JSON.parse(backupJSON(state)));
 assert.deepEqual(recovered.progress,state.progress);
 assert.deepEqual(setSeasonStatus(recovered,title.id,2,'unknown').progress,{[ARCHIVED_EPISODE]:state.progress[ARCHIVED_EPISODE]});
});
for(const [version,count] of [['v010',26],['v011',1]]){
 test('reads the unmodified '+version+' serializer output including optional record attributes',async()=>{
  const backup=JSON.parse(await readFile(new URL('./fixtures/'+version+'-synthetic.json',import.meta.url),'utf8'));
  const result=importing(backup);
  assert.equal(Object.keys(result.progress).length,count);
  assert.deepEqual(result.progress,backup.progress);assert.deepEqual(result.favorites,backup.favorites);assert.deepEqual(result.settings,backup.settings);
  assert.deepEqual(JSON.parse(backupJSON(result)).progress,backup.progress);
 });
}
test('explicit imports validate the whole document before applying any records',()=>{
 const prior=setStatus(EMPTY(),'thor','watched');
 const valid={'iron-man':{status:'paused'}};
 const invalid=[null,[],{}, {schemaVersion:2,progress:valid},{schemaVersion:1,progress:[]},
  {schemaVersion:1,progress:{...valid,bogus:{status:'watched'}}},
  ...[null,[],{status:'broken'},{status:'watched',updatedAt:'yesterday'},{status:'paused',source:false}].map(bad=>({schemaVersion:1,progress:{...valid,thor:bad}})),
  ...[null,'iron-man',['missing'],[7]].map(favorites=>({schemaVersion:1,progress:valid,favorites})),
  ...[null,[],{theme:7},{spoilers:'yes'}].map(settings=>({schemaVersion:1,progress:valid,settings}))];
 const before=JSON.stringify(prior);
 for(const bad of invalid){assert.throws(()=>mergeBackup(prior,importing(bad)));assert.equal(JSON.stringify(prior),before);}
 assert.deepEqual(importing({schemaVersion:1,progress:valid}).progress,valid);
});
test('merge keeps local preferences, unions favorites and uses incoming recorded statuses on conflicts',()=>{
 const existing={...EMPTY(),progress:{thor:{status:'paused',updatedAt:'2021-01-01T00:00:00Z'},'iron-man':{status:'watched'}},favorites:['thor'],settings:{theme:'light',spoilers:true}};
 const incoming=importing({schemaVersion:1,progress:{thor:{status:'watching',updatedAt:'2019-01-01T00:00:00Z'},'iron-man':{status:'unknown'}},favorites:['thor','daredevil'],settings:{theme:'dark',spoilers:false}});
 const merged=mergeBackup(existing,incoming);
 assert.deepEqual(merged.progress.thor,incoming.progress.thor);
 assert.deepEqual(merged.progress['iron-man'],existing.progress['iron-man']);
 assert.deepEqual(merged.favorites,['thor','daredevil']);assert.deepEqual(merged.settings,existing.settings);
 assert.equal(existing.progress.thor.status,'paused');
});

