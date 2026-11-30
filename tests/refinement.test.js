import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY} from '../src/model.js';
import {routesFor} from '../src/viewing.js';
import {baseRows, countLabel, emptyFilters, filterRows, normalizeSearchText} from '../src/watchlist.js';
import {seriesSummary} from '../src/episodes.js';

const state=EMPTY();
const defenders=routesFor(state).find(route=>route.id==='defenders');
const catalog=baseRows(defenders,true);
const matches=(search,filters={},rows=catalog)=>filterRows(state,rows,{...emptyFilters(),...filters,search}).map(row=>row.id);

test('zero, one and multiple items use the correct visible and spoken noun',()=>{
 for(const noun of ['title','stop','episode','season','status record','newer favorite','unit']){
  for(const n of [0,1,2])assert.equal(countLabel(n,noun),n+' '+noun+(n===1?'':'s'));
 }
 assert.match(seriesSummary({watched:1,total:1,unknown:0}),/^1\/1 episode watched/);
});

test('straight, curly, omitted apostrophes, equivalent dashes and whitespace match the same title',()=>{
 for(const term of ["X-Men '97",'X-Men ’97','X–Men ’97','X-Men 97','  X‑MEN   ‘97  ','X—Men 97']){
  assert.deepEqual(matches(term),['x-men-97'],term);
 }
 assert.deepEqual(matches('DAREDEVIL'),matches('daredevil'));
 assert.deepEqual(matches('Daredevil'),['daredevil','daredevil-born-again']);
});

test('normalization preserves periods, ampersands, unrelated punctuation and word boundaries',()=>{
 assert.equal(normalizeSearchText(' S.H.I.E.L.D. & + / '),'s.h.i.e.l.d. & + /');
 for(const term of ['xmen 97','x.men 97',"’","X-Men: 97"]){assert.deepEqual(matches(term),[],term);}
 assert.equal(matches('    ').length,88);
 assert.deepEqual(matches('S.H.I.E.L.D.'),['agents-of-shield']);
});

test('search combines with filters and preserves original release, continuity and route-season metadata',()=>{
 const rows=baseRows(defenders,false);
 assert.deepEqual(matches('defenders season 1',{kind:'series'},rows),
  ['daredevil:s1','jessica-jones:s1','luke-cage:s1','iron-fist:s1','the-defenders:s1','the-punisher:s1']);
 assert.deepEqual(matches('X–Men 97',{kind:'movie'}),[]);
 assert.deepEqual(matches('X-Men 97',{kind:'series',watch:'unknown'}),['x-men-97']);
 assert.ok(matches('2008').includes('iron-man'));
});

