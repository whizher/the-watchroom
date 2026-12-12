import {BY_ID as frozen} from '../src/v021/library-catalog.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY} from '../src/model.js';
import {routesFor} from '../src/viewing.js';
import {baseRows,filterRows,emptyFilters,rowStatus} from '../src/watchlist.js';
const state=EMPTY(),routes=routesFor(state),route=routes.find(r=>r.id==='defenders');
test('route rows keep each curated stop and full catalog exposes all 88 titles independently',()=>{
 assert.deepEqual(baseRows(route,false).map(row=>row.id),route.steps.map(step=>step.id));
 const all=baseRows(route,true);assert.equal(new Set(all.map(r=>r.titleId)).size,93);
 const full=all.filter(r=>frozen.has(r.titleId));assert.equal(new Set(full.map(r=>r.titleId)).size,88);
 assert.equal(full.length,88);assert.ok(full.some(row=>row.titleId==='i-am-groot'));
 assert.equal(routes.length,8);
});
test('default watchlist ordering respects the preferred route and explicitly selected sort is stable',()=>{
 const rows=baseRows(route,false);assert.deepEqual(filterRows(state,rows,emptyFilters()).map(r=>r.id),rows.map(r=>r.id));
 const az=filterRows(state,rows,{...emptyFilters(),sort:'title'});assert.equal(az[0].titleId,'daredevil');assert.deepEqual(rows.map(r=>r.id),route.steps.map(r=>r.id));
});

test('a partially watched season with an explicit pause matches the Paused filter until explicitly resumed',()=>{
 const s={...EMPTY(),progress:{'daredevil:s1:e1':{status:'watched'},'daredevil:s1:e2':{status:'paused'}}};
 const season=route.steps[0],title=baseRows(route,true).find(r=>r.titleId==='daredevil');
 for(const row of [season,title]) assert.equal(rowStatus(s,row),'paused');
 s.progress['daredevil:s1:e3']={status:'watching'};assert.equal(rowStatus(s,season),'watching');
});
