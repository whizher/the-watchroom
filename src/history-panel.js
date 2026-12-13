import {escapeHTML as e} from './layout.js';
import {review,returnPair} from './reconcile.js';
import {read,name,setting,describe,group} from './backup-review.js';
import {BY_ID} from './library-catalog.js';
import {countLabel,kinds} from './watchlist.js';

const titles={active:'Expanded history',legacy:'Earlier version now',previous:'Before the last restore, review or catalog update',original:'Original at setup'};
const summary=s=>countLabel(Object.keys(s.progress).length,'progress record')+' · '+countLabel(s.favorites.length,'favorite');
function preview(s){
 return `<p>${summary(s)}</p>
 ${group('Recorded progress',Object.keys(s.progress).map(id=>name(id)+' · '+describe(s.progress[id])))}
 ${group('My List in order',s.favorites.map(name))}
 ${group('Preferences',Object.keys(s.settings).map(k=>setting(k)+' · '+s.settings[k]))}`;
}
const later='<button class="button secondary" data-action="nav" data-value="watchlist">Later</button>';
export function historyPanel(v,recovery){
 const copy=v.mode==='copy',reviewing=v.mode==='review',locked=recovery||v.blocked||v.problem;
 const outputs=Object.entries(titles).filter(([k])=>v.backups[k] && (k!=='active'||locked) && !(copy&&k==='legacy'));
 const downloads=outputs.map(([k,title])=>`<button class="button secondary" data-snapshot="${k}">${title} · ${summary(v.backups[k])}</button>`).join('');
 const panel=(v.blocked||v.problem)&&!recovery?'<p>Use only verified recovery files. Keep your browser data.</p><button class="button secondary" data-retry-read>Retry check</button>':v.mode==='promote'&&!locked?`<p>The new catalog preserves this history. Earlier catalog writers will become read-only.</p>${preview(v.state)}<button class="button primary" data-promote>Confirm catalog update</button>`:copy&&!locked?`<p>Copy earlier history into the expanded catalog? The earlier version keeps its own history. That copy may be older than a lost expanded history. If so, restore a verified complete backup below instead.</p>
 ${preview(v.state)}<button class="button secondary" data-action="export">Back up earlier history</button>
 <div class="decision"><button class="button primary" data-copy-history>Copy history</button>${later}</div>`:
 reviewing&&!locked?`<p>Review changes from the earlier version. Choose what to bring over. Later leaves both copies unchanged.</p>
 ${v.raw===null?'<p>The earlier copy is missing. Continue independently without deleting any expanded records.</p>':v.db.anchor.lastPresent!==undefined?'<p>The earlier copy reappeared. Compare it with the last known version.</p>':''}
 `:'';
 const recover=downloads?`<details data-disclosure="snapshots" ${locked?'open':''}><summary>Recovery files</summary>
 <p>Export a verified snapshot separately. Check your download before relying on it. Recovery files may be older than the current history.</p>${downloads}</details>`:'';
 const returning=!locked && v.mode!=='promote' && v.db && v.raw!==null?`<details data-disclosure="downgrade" data-downgrade><summary>Returning after a downgrade?</summary>
 <p>Compare this browser’s earlier history with the starting files. Keep both. Without a matched pair, review each difference manually.</p>
 <label>Earlier version<select class="field" id="target-edition"><option value="v021">v0.2.1</option><option value="v013">v0.1.3</option></select></label>
 <label>Original complete backup<input class="file-input" type="file" id="full-before" accept=".json"></label>
 <label>Matching reduced copy<input class="file-input" type="file" id="reduced-before" accept=".json"></label>
 <div class="decision"><button class="button secondary" data-pair>Compare files</button><button class="button secondary" data-manual>Review manually</button></div></details>`:'';
 return !panel&&!recover&&!returning?'':`<section class="settings-group history-panel"><h2 tabindex="-1">${locked?'Recovery':copy?'Earlier history':reviewing?'Review changes':'Saved copies'}</h2><div class="settings-body">${panel}${returning}${(reviewing||returning)&&!locked?'<div data-comparison-slot hidden></div>':''}${recover}</div></section>`;
}
function label(c){
 if(c.area==='settings')return setting(c.id);
 const t=BY_ID.get(c.id.split(':')[0]);
 return name(c.id)+(t.title==='Agent Carter'?'':' · '+kinds[t.kind])+(c.area==='favorites'?' · My List':'');
}
function value(c,x){
 if(c.area==='progress')return describe(x);
 if(c.area==='favorites')return x?'Saved':'Removed';
 return x===undefined?'Missing (default)':String(x);
}

export function mountHistory(root,v,{save,exportSnapshot,toast}){
 root.querySelectorAll('[data-snapshot]').forEach(el=>el.onclick=()=>exportSnapshot(el.dataset.snapshot));
 const promotion=root.querySelector('[data-promote]');
 if(promotion)promotion.onclick=()=>save(v.state,'promote',()=>promotion.isConnected);
 const retry=root.querySelector('[data-retry-read]');
 if(retry)retry.onclick=()=>location.reload();
 const copy=root.querySelector('[data-copy-history]');
 if(copy)copy.onclick=()=>save(v.state,'copy',()=>copy.isConnected);
 const box=root.querySelector('[data-comparison-slot]');
 if(!box)return;
 let choices={},comparison=v,verifyPair;
 const files=root.querySelector('[data-downgrade]');
 if(files){
  const full=files.querySelector('#full-before'),reduced=files.querySelector('#reduced-before'),target=files.querySelector('select');
  function reset(){
   comparison=v;version++;choices={};selectedOrder=null;verifyPair=null;box.replaceChildren();box.hidden=true;box.removeAttribute('data-compare');
  }
  files.onchange=reset;
  files.ontoggle=()=>{reset();if(!files.open&&v.mode==='review')paint();};
  files.querySelector('[data-manual]').onclick=()=>{
   reset();comparison=returnPair(v);paint('[data-pending]');
  };
  files.querySelector('[data-pair]').onclick=async()=>{
   reset();const token=version;
   const a=full.files[0],b=reduced.files[0],choice=target.value;
   try{
    const x=await read(a,true),y=await read(b,true);
    if(!files.isConnected||version!==token)return;
    comparison=returnPair(v,x.data,y.data,choice);
    verifyPair=async()=>full.files[0]===a && reduced.files[0]===b && choice===target.value &&
      (await read(a,true)).text===x.text && (await read(b,true)).text===y.text;
    paint('[data-pending]');
   }catch(error){toast(error.message);}
  };
 }

 let selectedOrder,version=0;
 function paint(focus){
  version++;
  const plan=review(comparison,choices);
  const remaining=plan.changes.filter(c=>c.required&&!choices[c.key]).length;
  const list=selectedOrder||plan.proposed.favorites;
  const needs=plan.needsOrder&&!selectedOrder;
  const rows=plan.changes.map((c,i)=>{
   const selected=choices[c.key]||(!c.required?'earlier':'');
   return `<label>${e(label(c))} · ${c.required?'Decision required':'Independent change'}
   <select class="field" data-choice="${i}">
   ${c.required?'<option value="">Choose a value…</option>':''}
   <option value="expanded" ${selected==='expanded'?'selected':''}>Expanded · ${e(value(c,c.expanded))}</option>
   <option value="earlier" ${selected==='earlier'?'selected':''}>Earlier · ${e(value(c,c.earlier))}</option>
   </select><small>Expanded · ${e(value(c,c.expanded))}<br>Earlier · ${e(value(c,c.earlier))}</small></label>`;
  }).join('');
  const orderChanged=plan.needsOrder||plan.changes.some(c=>c.area==='favorites');
  const sorting=orderChanged?`<h3>Resulting My List</h3>
   ${group('Current expanded order',v.state.favorites.map(name))}${group('Earlier order',v.earlier.favorites.map(name))}
   ${plan.needsOrder?`<p>Confirm where each title belongs. Choose an order or use the arrows to adjust it.</p>
   <div class="decision"><button class="button secondary" data-list="expanded">Use expanded order</button>
   <button class="button secondary" data-list="earlier">Use earlier order</button></div>`:''}
   <ol>${list.map((id,i)=>`<li>${e(name(id))}<div class="decision">${[-1,1].map(n=>`<button class="button secondary" data-place="${i}" data-dir="${n}" aria-label="Move ${e(name(id))} ${n===1?'down':'up'}" ${list[i+n]?'':'disabled'}>${n===1?'↓':'↑'}</button>`).join('')}</div></li>`).join('')}</ol>`:'';
  box.hidden=false;box.setAttribute('data-compare','');
  box.innerHTML=`${comparison===v?'':comparison.manual?'<p>Manual comparison · Check all differences.</p>':'<p>Starting files matched · Review later edits.</p>'}${rows||(!orderChanged?'<p>No conflicting values. Keep the expanded history.</p>':'')}
   ${group('Protected from omission',plan.protectedItems.map(label))}
   ${sorting}
   <p role="status" tabindex="-1" data-pending>${remaining?countLabel(remaining,'choice')+' remaining':needs?'Choose the final list order.':'Ready for confirmation · '+summary(plan.proposed)}</p>
   <div class="decision"><button class="button primary" data-resolve ${remaining||needs?'disabled':''}>${v.raw===null?'Keep expanded history':'Confirm review'}</button>${later}</div>`;
  box.querySelectorAll('[data-choice]').forEach(el=>el.onchange=()=>{
   const c=plan.changes[+el.dataset.choice];choices[c.key]=el.value;
   if(c.area==='favorites')selectedOrder=null;
   paint('[data-choice="'+el.dataset.choice+'"]');
  });
  box.querySelectorAll('[data-list]').forEach(el=>el.onclick=()=>{
   selectedOrder=plan.orders[el.dataset.list].slice();paint('[data-list="'+el.dataset.list+'"]');
  });
  box.querySelectorAll('[data-place]').forEach(el=>el.onclick=()=>{
   const i=+el.dataset.place,j=i+(+el.dataset.dir);
   selectedOrder=list.slice();[selectedOrder[i],selectedOrder[j]]=[list[j],list[i]];
   paint('[data-place="'+j+'"][data-dir="'+(list[j+(+el.dataset.dir)]?el.dataset.dir:-el.dataset.dir)+'"]');
   toast('Moved '+name(list[i])+' to position '+(j+1)+'.');
  });
  box.querySelector('[data-resolve]').onclick=()=>{
   const token=version;
   save({...plan.proposed,favorites:list},v.mode==='review'?'review':'return',()=>box.isConnected && version===token,verifyPair);
  };
  if(focus)box.querySelector(focus)?.focus({preventScroll:true});
 }
 if(v.mode==='review')paint();
}
