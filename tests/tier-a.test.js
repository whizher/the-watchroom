import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as frozen from '../src/v021/library-catalog.js';
import * as now from '../src/library-catalog.js';
import {EMPTY,STATES} from '../src/model.js';
import {editWatch,undoWatch} from '../src/transactions.js';
import {routesFor,scopeStats,scopeIds,recommend} from '../src/viewing.js';
import {baseRows,emptyFilters,filterRows,blockingFilters} from '../src/watchlist.js';
import {listTools,unitName} from '../src/layout.js';
import {listRow} from '../src/list-rows.js';
import {dialog} from '../src/episodes.js';
import {statistics} from '../src/secondary-pages.js';

const shorts=['the-consultant','a-funny-thing-happened-on-the-way-to-thors-hammer','item-47','agent-carter','all-hail-the-king'].map(s=>'one-shot-'+s);
const s=EMPTY(),routes=routesFor(s),rows=baseRows(routes[0],true);
const find=(search='',rest={})=>filterRows(s,rows,{...emptyFilters(),search,...rest}).map(r=>r.id);
const entry=id=>rows.find(r=>r.id===id);
test('A01 old catalog by value, exact ordered routes and exactly five reviewed shorts',()=>{
 assert.deepEqual(now.CATALOG.slice(0,88),frozen.CATALOG);
 assert.deepEqual([...now.ALL_UNIT_IDS],[...frozen.ALL_UNIT_IDS,...shorts]);
 assert.deepEqual(now.CATALOG.slice(88).map(t=>t.release),['2011-09-13','2011-10-25','2012-09-25','2013-09-03','2014-02-04']);
 assert.deepEqual(routes.slice(0,7),frozen.getRouteDefinitions());
 assert.equal(now.CATALOG.flatMap(now.unitsFor).length,567);
 assert.equal(now.BY_ID.size,93);assert.equal(now.CATALOG.flatMap(t=>t.seasons||[]).length,48);
 for(const id of shorts){
  const t=now.BY_ID.get(id);assert.equal(t.kind,'short');assert.ok(t.optional);assert.equal(t.continuity,'mcu-shorts');
  assert.deepEqual(now.unitsFor(t),[id]);
 }
});
test('A02 eligibility keeps the scheduled and archived records distinct',()=>{
 assert.deepEqual([scopeIds('all').size,scopeIds('core').size],[565,345]);
 for(const id of ['avengers-doomsday','x-men-97:s2:e10']){
  assert.ok(now.ALL_UNIT_IDS.has(id));assert.ok(!scopeIds('all').has(id));
 }
 const count=scope=>find('',{scope}).map(id=>now.BY_ID.get(id)).filter(t=>!t.upcoming).flatMap(now.viewingUnits).length;
 assert.deepEqual([count('core'),count('optional')],[314,251]);
});
test('A03 collection intersects with all filters and reveals only actual blockers',()=>{
 const f={collection:'one-shots'};
 assert.deepEqual(find('',f),shorts);assert.deepEqual(find('',{kind:'short'}),shorts);
 assert.deepEqual(find('',{continuity:'mcu-shorts'}).sort(),[...shorts,'i-am-groot'].sort());
 for(const other of [{scope:'core'},{kind:'series'},{watch:'watched'},{continuity:'mcu'}])assert.deepEqual(find('',{...f,...other}),[]);
 assert.deepEqual(find('2011',{...f,scope:'optional',watch:'unknown',sort:'title',hide:true}),shorts.slice(0,2).reverse());
 assert.deepEqual(blockingFilters(s,entry('thor'),{...emptyFilters(),...f,search:'Thor',kind:'movie',sort:'latest'}),['collection']);
 const tools=catalog=>listTools(routes,routes[0],{catalog,filters:emptyFilters()},false);
 assert.match(tools(true),/data-filter="collection"/);assert.doesNotMatch(tools(false),/data-filter="collection"/);
 assert.match(tools(true),/>Essential</);assert.doesNotMatch(tools(true),/Essential \/ core/);
});
test('A04 names, years, format, punctuation and collision-free controls',()=>{
 assert.deepEqual(find('agent carter'),[shorts[3],'agent-carter']);
 assert.deepEqual(find('Agent Carter 2013'),[shorts[3]]);assert.deepEqual(find('agent carter 2015'),['agent-carter']);
 assert.deepEqual(find('Marvel One–Shots'),shorts);assert.deepEqual(find('Thor’s Hammer'),[shorts[1]]);
 assert.deepEqual(find('short film'),shorts);
 for(const id of [shorts[3],'agent-carter']){
  const r=entry(id),ui={expanded:new Set()};
  const name=id===shorts[3]?'Agent Carter, short, 2013':'Agent Carter, series, 2015';
  const row=listRow(s,r,ui,false),detail=dialog(s,now.BY_ID.get(id),{});
  assert.ok(row.includes('Add '+name+' to My List'));assert.ok(unitName(r).includes(name));assert.ok(detail.includes(name));
  if(id===shorts[3]){
   assert.doesNotMatch(row+detail,/expand-row|season-next|episode-toggle|Release planned/);
   assert.match(row,/Short · 2013/);assert.match(row,/Mark Agent Carter, short, 2013 watched/);
  }
 }
});
test('A05 explicit My List membership only, timestamps and unresolved earlier gaps',()=>{
 const a={...s,favorites:['iron-man',shorts[0],shorts[3]],progress:{[shorts[0]]:{status:'paused'},[shorts[3]]:{status:'watching'}}};
 const r=routesFor(a);
 for(const route of r.slice(0,7))assert.ok(!shorts.includes(recommend(a,route).unit?.id));
 const picked=recommend(a,r.at(-1));
 assert.equal(picked.unit.id,shorts[3]);assert.equal(picked.earlier.id,'iron-man');
 assert.equal(recommend({...a,progress:{...a.progress,[shorts[3]]:{status:'paused'}}},r.at(-1)).unit.id,'iron-man');
});
test('A06 every status and exact Undo for a single-unit short',()=>{
 const id=shorts[2],before={...s,progress:{[id]:{status:'paused',source:'legacy',updatedAt:'2024-01-02'}}};
 for(const status of STATES){
  if(status==='paused')continue;
  const edit=editWatch(before,[id],status);
  assert.equal(edit.next.progress[id]?.status??'unknown',status);
  assert.deepEqual(undoWatch(edit.next,edit.undo),before);
 }
});
test('A07 denominator, coverage and Undo preserve core',()=>{
 const edit=editWatch(s,[shorts[0]],'watched'),full=x=>scopeStats(x,scopeIds('all'));
 assert.equal(full(s).unknown,565);assert.equal(full(edit.next).watched,1);assert.equal(full(edit.next).recorded,1);
 assert.equal(full(edit.next).completion,0.2);assert.equal(full(edit.next).coverage,0.2);
 assert.equal(scopeStats(edit.next,scopeIds('core')).watched,0);
 assert.deepEqual(undoWatch(edit.next,edit.undo),s);
 assert.match(statistics(s,routes[0]),/Five optional shorts/);
});
test('A11 monograms only, no external images or CSP changes',async()=>{
 const css=await readFile('styles.css','utf8'),html=await readFile('index.html','utf8');
 assert.match(css,/aspect-ratio:\s*2\s*\/\s*3/);assert.match(html,/img-src 'self' data:;/);
 for(const id of shorts){
  const out=listRow(s,entry(id),{expanded:new Set()},false);
  assert.match(out,/class="art" aria-hidden="true"/);assert.doesNotMatch(out,/<img|https?:/);
 }
});

test('A07 C3 reference history, denominator change, one new watch and undo',()=>{
 const ids=[...scopeIds('all')].filter(id=>frozen.ALL_UNIT_IDS.has(id));
 assert.equal(ids.length,560);
 const history={...EMPTY(),progress:Object.fromEntries(ids.slice(0,320).map((id,i)=>[id,{status:i<280?'watched':'paused'}]))};
 const read=(state,scope)=>{const m=scopeStats(state,scope);return [m.watched,m.recorded,m.total,m.completion,m.coverage];};
 const all=scopeIds('all'),core=scopeIds('core');
 assert.deepEqual(read(history,ids),[280,320,560,50,57.1]);
 assert.deepEqual(read(history,all),[280,320,565,49.6,56.6]);
 const {next,undo}=editWatch(history,[shorts[0]],'watched');
 assert.deepEqual(read(next,all),[281,321,565,49.7,56.8]);
 assert.deepEqual(read(next,core),read(history,core));
 assert.deepEqual(undoWatch(next,undo),history);
});
