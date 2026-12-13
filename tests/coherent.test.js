import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {createHash} from 'node:crypto';
import {nextEpoch,works,epoch} from '../src/epochs.js';
test('T21 additive proof pins earlier ownership, identity, archive, epoch and writer floor',async()=>{
 const larger=structuredClone(works);larger.push(['fixture','Fixture','movie',2099,['fixture']]);
 const next=await nextEpoch(epoch,works,larger);
 assert.equal(next.floor,2);assert.equal(next.predecessor.manifest,epoch.manifest);
 for(const which of [0,1,2,3,4]){
  const bad=structuredClone(larger);bad[0][which]=which===4?['fixture']:'renamed';
  await assert.rejects(nextEpoch(epoch,works,bad));
 }
 await assert.rejects(nextEpoch(epoch,works,works.slice(1)));
 await assert.rejects(nextEpoch(epoch,works,[...larger,larger[0]]));
});
test('T20 deterministic entry, integrity and coherent style, no mutable imports or storage writes',()=>{
 for(const dir of ['dist','fallback']){
  const html=read(dir+'/index.html','utf8');
  assert.equal(html.includes('data-mode="recovery"'),dir==='fallback');
  const refs=[...html.matchAll(/(?:src|href)="\.\/([a-f0-9]{64}\.(css|js))" integrity="sha256-([^"]+)"/g)];
  assert.equal(refs.length,2);
  for(const [,path,type,digest] of refs){
   const text=read(dir+'/'+path,'utf8');
   assert.equal(createHash('sha256').update(text).digest('hex'),path.split('.')[0]);
   assert.equal(createHash('sha256').update(text).digest('base64'),digest);
   if(type==='js')assert.doesNotMatch(text,/^\s*(?:import|export)\s|\bimport\s*\(|\.setItem\(|\.removeItem\(|localStorage\.clear\(/m);
   if(type==='css')assert.ok(text.includes(html.match(/data-build="([^"]+)"/)[1]));
  }
 }
});
