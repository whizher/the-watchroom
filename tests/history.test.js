import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseInput, portable, hashRaw, validated, LIMIT} from '../src/portable.js';
import {EMPTY} from '../src/model.js';
import {ALL_UNIT_IDS,BY_ID} from '../src/library-catalog.js';

const earlier='one-shot-item-47', f=()=>({...EMPTY(),favorites:['iron-man',earlier]});
test('T05 raw member collisions and lossy legacy reads are errors',()=>{
 const raw=JSON.stringify(f());
 assert.throws(()=>parseInput(raw.replace('"progress":','"progr\\u0065ss":{},"progress":')),/duplicate/i);
 assert.throws(()=>parseInput(raw.replace('"dark"','"light","theme":"dark"')),/duplicate/i);
 for(const patch of [{favorites:['thor','thor']},{settings:{theme:'dark',spoilers:false,preferredRoute:'other'}},{progress:{thor:{status:'unknown'}}},{progress:{thor:{status:'watched',other:1}}},{initialized:false},{favorites:['bad']},{future:true}])
  assert.throws(()=>parseInput(JSON.stringify({...f(),...patch}),true));
 assert.deepEqual(parseInput(raw,true),f());
 assert.notDeepEqual(parseInput('{"progress":{"thor":{"status":"unknown"}},"schemaVersion":1}').progress,{thor:{}});
});
test('T02/T04 preserves legacy fields, sparse records and original code units',async()=>{
 const s=f();s.progress.thor={status:'watched',source:'{ "a\\":\\"b" }'};
 assert.deepEqual(validated(s),s);
 assert.notEqual(await hashRaw(null),await hashRaw(''));
 assert.notEqual(await hashRaw('\ud800'),await hashRaw('\ud801'));
 for(const v of ['010','011'])parseInput(readFileSync('tests/fixtures/v'+v+'-synthetic.json','utf8'));
});
test('T16 E18 and exact UTF-8 ceiling with non-ASCII and escapes',()=>{
 const s=f();s.favorites=[...BY_ID.keys()];
 for(const id of ALL_UNIT_IDS)s.progress[id]={status:'not-started',updatedAt:'2012-01-02T03:04:05+07:00',source:'synthetic-history'};
 Object.assign(s.settings,{preferredRoute:'my-list',onboardingDismissed:true});
 s.progress['iron-man'].source='x'.repeat(LIMIT-Buffer.byteLength(JSON.stringify(s))-2048);
 const text=portable(s);assert.equal(Buffer.byteLength(text),2095161);assert.deepEqual(parseInput(text),s);
 const t=s.progress.thor;t.source+='🌻"\\';
 t.source+='y'.repeat(LIMIT-Buffer.byteLength(portable(s)));
 assert.equal(Buffer.byteLength(portable(s)),LIMIT);
 t.source+='z';assert.throws(()=>portable(s),/2 MiB/);
});
import {review,arrange} from '../src/reconcile.js';
function pair(L0,E0,L,E,touched=[]){
 return review({db:{anchor:{raw:JSON.stringify(L0),agreed:E0,touched}},earlier:L,raw:JSON.stringify(L),state:E});
}
test('T12 compare both baselines, explicit deletion, divergent values, reversion and protected titles',()=>{
 const a=f();a.progress.thor={status:'watching',source:'legacy'};
 const e=structuredClone(a);e.progress.thor={status:'watched'};
 const l=structuredClone(a);l.settings.theme='light';
 assert.deepEqual(pair(a,e,l,e).changes.map(c=>c.id),['theme']);
 delete l.progress.thor;l.favorites=['iron-man'];
 let p=pair(a,e,l,e);assert.equal(p.changes.find(c=>c.id==='thor').required,true);
 assert.deepEqual(p.proposed.favorites,e.favorites);
 assert.deepEqual(p.proposed.progress,e.progress);assert.equal(p.proposed.settings.theme,'light');
 assert.equal(pair(a,a,l,a,['settings.theme']).changes.find(c=>c.id==='theme').required,true);
});
test('T13 crossed anchors and moved neighbors require a complete placement choice',()=>{
 const e=['iron-man',earlier,'thor'], l=['thor','iron-man'];
 const p=arrange(e,l,e);
 assert.equal(p.ambiguous,true);assert.deepEqual(p.expanded,e);
 assert.deepEqual(arrange(e,['iron-man','thor'],e).earlier,e);
});
test('T14 favorite-only membership removal and missing preference are choices',()=>{
 const e=f();e.settings.onboardingDismissed=false;
 const l=EMPTY(); const p=pair(e,e,l,e);
 assert.deepEqual(p.changes.filter(c=>c.required).map(c=>c.id).sort(),['iron-man','onboardingDismissed']);
});
import {returnPair} from '../src/reconcile.js';
import {compatibleCopy} from '../src/compatibility.js';
test('T18 proven projection recognizes later removals even if first legacy capture was empty',()=>{
 const original={...f(),progress:{thor:{status:'paused'},[earlier]:{status:'watched'}}};
 const reduced=compatibleCopy(original,'v021').backup;
 const view={state:original,db:{anchor:{touched:[],raw:null,agreed:original}},raw:'{}',earlier:EMPTY()};
 const compare=returnPair(view,original,reduced,'v021');
 assert.deepEqual(review(compare).changes.map(x=>x.id),['thor','iron-man']);
 assert.throws(()=>returnPair(view,original,EMPTY(),'v021'));
 const manual=returnPair(view);
 assert.ok(review(manual).changes.every(c=>c.required));
});
test('T16 count and size guards reject rather than trim',()=>{
 assert.throws(()=>parseInput(' '.repeat(2097153)),/2 MiB/);
 assert.throws(()=>parseInput(JSON.stringify({...EMPTY(),progress:Object.fromEntries(Array.from({length:10001},(_,i)=>[i,{}]))})),/too many/);
});

test('T13 removing the neighbor of a protected short needs explicit placement',()=>{
 const original={...f(),favorites:['iron-man',earlier,'thor']};
 const without={...f(),favorites:['thor']};
 const view={db:{anchor:{raw:JSON.stringify(original),agreed:original,touched:[]}},state:original,
   earlier:without,raw:JSON.stringify(without)};
 const plan=review(view,{'favorites.iron-man':'earlier'});
 assert.equal(plan.needsOrder,true);
 assert.deepEqual(plan.proposed.favorites,[earlier,'thor']);
});
test('T12 reappearance compares to the last good source even after a missing period',()=>{
 const original=f(),expanded={...f(),favorites:[earlier]};
 const view={db:{anchor:{raw:null,lastPresent:JSON.stringify(original),agreed:expanded,touched:[]}},
   state:expanded,earlier:original,raw:JSON.stringify(original)};
 assert.equal(review(view).changes.length,0);
 assert.deepEqual(review(view).proposed.favorites,[earlier]);
});
test('T12 metadata-only conflicts do not select a winner by date',()=>{
 const mk=t=>({...f(),progress:{thor:{status:'paused',updatedAt:'2020-01-0'+t+'T00:00:00Z'}}});
 const plan=pair(mk(1),mk(1),mk(3),mk(2));
 assert.equal(plan.changes[0].required,true);
 assert.deepEqual(plan.proposed,mk(2));
});
