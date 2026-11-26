import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY, validateBackup} from '../src/model.js';
import {routesFor, preferredRoute, recommend} from '../src/viewing.js';

const state = (progress={}, favorites=['daredevil','iron-man'], settings={}) =>
 ({...EMPTY(), progress, favorites, settings:{...EMPTY().settings,...settings}});
const record = (status,updatedAt) => updatedAt ? {status,updatedAt} : {status};
const rec = (s,route='my-list') => recommend(s,routesFor(s).find(r=>r.id===route));
const ep = n => 'daredevil:s1:e'+n;

test('neutral route, unavailable preference, strict preference types and old v1 defaults',()=>{
 assert.equal(preferredRoute(state()),'release');
 assert.equal(preferredRoute(state({},[],{preferredRoute:'retired'})),'release');
 const s=state({},[],{preferredRoute:'defenders'});
 assert.equal(preferredRoute(validateBackup(s,{forImport:true}).state),'defenders');
 assert.throws(()=>validateBackup(state({},[],{preferredRoute:42}),{forImport:true}));
 assert.equal(routesFor(s).length,8);
});
test('fresh, empty list and upcoming-only have separate states and cause no writes',()=>{
 const s=state({},[]), raw=JSON.stringify(s);
 assert.equal(rec(s,'release').kind,'fresh');
 assert.equal(rec(s,'release').unit.id,'iron-man');
 assert.equal(rec(s,'release').unit.status,'unknown');
 assert.equal(rec(s).kind,'empty');
 assert.equal(rec(state({},['avengers-doomsday'])).kind,'upcoming');
 assert.equal(JSON.stringify(s),raw);
});
test('explicitly active wins over recent watches and earlier gaps are identified',()=>{
 const s=state({[ep(5)]:record('watching'),[ep(8)]:record('watched','2026-10-03')});
 assert.equal(rec(s).unit.id,ep(5));
 assert.equal(rec(s).kind,'resume');
 assert.equal(rec(s).earlier.id,ep(1));
 assert.equal(rec(s).earlier.status,'unknown');
 s.progress['iron-man']=record('watching','2026-10-02');
 assert.equal(rec(s).unit.id,'iron-man');
});
test('equal or missing times use route order; neither reading nor ranking adds a timestamp',()=>{
 for (const date of [undefined,'2026-10-02']){
  const s=state({'iron-man':record('watching',date),[ep(4)]:record('watching',date)});
  const before=JSON.stringify(s);assert.deepEqual(rec(s),rec(s));
  assert.equal(rec(s).unit.id,ep(4));assert.equal(JSON.stringify(s),before);
 }
});
test('dated watch advances in its season and discloses the earlier gap',()=>{
 const s=state({[ep(1)]:record('watched','2026-10-03'),[ep(3)]:record('watched','2026-10-04')});
 assert.equal(rec(s).kind,'continuation');assert.equal(rec(s).unit.id,ep(4));assert.equal(rec(s).earlier.id,ep(2));
 s.progress[ep(2)]=record('watched','2026-10-05');
 assert.equal(rec(s).unit.id,ep(4));assert.equal(rec(s).unit.status,'unknown');
});
test('latest watched stop can lead onward while earlier history remains unresolved',()=>{
 const s=state({'iron-man-2':record('watched','2026-05-01')},['thor','iron-man-2','iron-man']);
 assert.equal(rec(s).unit.id,'iron-man');assert.equal(rec(s).earlier.id,'thor');
});
test('a paused series stays out of automatic suggestions until explicitly resumed',()=>{
 const s=state({[ep(1)]:record('watched'),[ep(2)]:record('paused')});
 assert.equal(rec(s).unit.id,'iron-man');
 s.favorites=['daredevil'];assert.equal(rec(s).kind,'paused');assert.equal(rec(s).unit,null);
 s.progress[ep(2)]=record('watching');assert.equal(rec(s).unit.id,ep(2));
});
test('route changes are scoped; unknown and confirmed not started are distinct',()=>{
 const s=state({'iron-man':record('watching')});
 assert.equal(rec(s,'release').unit.id,'iron-man');
 assert.equal(rec(s,'defenders').kind,'unconfirmed');
 s.progress[ep(1)]=record('not-started');assert.equal(rec(s,'defenders').unit.status,'not-started');
});
test('fully watched routes, scheduled entries and the historical slot never yield a candidate',()=>{
 const s=state({'iron-man':record('watched')},['avengers-doomsday','iron-man']);
 assert.equal(rec(s).kind,'complete');assert.equal(rec(s).unit,null);
 s.favorites=['x-men-97'];s.progress={'x-men-97:s2:e10':record('watching')};
 assert.equal(rec(s).unit.id,'x-men-97:s1:e1');
});


test('finishing an explicitly resumed fifth episode offers the sixth and keeps episode one visible',()=>{
 const s=state({[ep(5)]:record('watching','2026-11-24')});assert.equal(rec(s).unit.id,ep(5));
 s.progress[ep(5)]=record('watched','2026-11-24T10:00:00Z');assert.equal(rec(s).unit.id,ep(6));assert.equal(rec(s).earlier.id,ep(1));
 s.progress[ep(5)]=record('watched');assert.equal(rec(s).unit.id,ep(1));
});
