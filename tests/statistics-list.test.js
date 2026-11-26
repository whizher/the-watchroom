import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY} from '../src/model.js';
import {routesFor,routeUnits,scopeStats,scopeIds,visibleFavorites,moveFavorite} from '../src/viewing.js';
const progress=(...pairs)=>Object.fromEntries(pairs.map(([id,status])=>[id,{status}]));
test('all Unknown, empty and upcoming-only scopes have honest denominators',()=>{
 const state=EMPTY();
 const s=scopeStats(state,scopeIds('core'));assert.equal(s.total,345);assert.equal(s.unknown,345);
 assert.equal(s.completion,0);assert.equal(s.coverage,0);
 for(const ids of [[],['avengers-doomsday','x-men-97:s2:e10']]){
  const x=scopeStats(state,ids);assert.equal(x.total,0);assert.equal(x.coverage,null);assert.equal(x.completion,null);
 }
});
test('mixed-status percentages use unique movies and episodes; every recorded status counts',()=>{
 const ids=['iron-man','thor','daredevil:s1:e1','daredevil:s1:e2','daredevil:s1:e3','iron-man','x-men-97:s2:e10','avengers-doomsday'];
 const state={...EMPTY(),progress:progress(['iron-man','watched'],['thor','paused'],[ids[2],'watching'],[ids[3],'not-started'],[ids[6],'watched'])};
 const s=scopeStats(state,ids);
 assert.deepEqual([s.total,s.watched,s.watching,s.paused,s.notStarted,s.unknown,s.recorded,s.completion,s.coverage],[5,1,1,1,1,1,4,20,80]);
});
test('unequal seasons are weighted by underlying episodes and fully watched scope reaches 100%',()=>{
 const state={...EMPTY(),favorites:['iron-fist','iron-man']};
 const ids=routeUnits(routesFor(state).at(-1)).map(u=>u.id);
 assert.equal(ids.length,24);state.progress=progress(...ids.slice(0,13).map(id=>[id,'watched']));
 const s=scopeStats(state,ids);assert.equal(s.watched,13);assert.equal(s.completion,54.2);
 state.progress=progress(...ids.map(id=>[id,'watched']));assert.equal(scopeStats(state,ids).completion,100);
});
test('shared routes have no double-counted units',()=>{
 const state=EMPTY();const [release,chrono]=routesFor(state);
 assert.equal(scopeStats(state,[...routeUnits(release),...routeUnits(chrono)].map(u=>u.id)).total,345);
});
test('reordering visible favorites preserves hidden slots, membership and progress',()=>{
 const s={...EMPTY(),favorites:['iron-man','thor','daredevil','avengers-doomsday'],progress:progress(['thor','watched'],['daredevil:s1:e1','watched'])};
 const visible=visibleFavorites(s,true);assert.deepEqual(visible,['iron-man','daredevil','avengers-doomsday']);
 const moved=moveFavorite(s,'daredevil',-1,true);
 assert.deepEqual(moved.favorites,['daredevil','thor','iron-man','avengers-doomsday']);
 assert.equal(moved.progress,s.progress);
 assert.deepEqual(moveFavorite(moved,'daredevil',-1,true).favorites,moved.favorites);
 assert.deepEqual(routesFor(moved).at(-1).steps.slice(0,3).map(x=>x.titleId),Array(3).fill('daredevil'));
});

