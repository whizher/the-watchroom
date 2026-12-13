import {parseInput,portable} from './portable.js';
import {BY_ID} from './library-catalog.js';
import {formatStatus} from './model.js';
import {escapeHTML as e} from './layout.js';
import {countLabel,displayName} from './watchlist.js';
import {compatibleCopy,matchesDestination,restorePlan} from './compatibility.js';

const labels={v021:'v0.2.1',v013:'v0.1.3',merge:'Merge',replace:'Replace'};
const pref={theme:'Theme',spoilers:'Spoilers visible',preferredRoute:'Preferred route',onboardingDismissed:'Welcome dismissed'};
export const name=id=>{
 const [title,season,episode]=id.split(':');
 const t=BY_ID.get(title);
 const label=t.title==='Agent Carter'?displayName(t):t.title+' ('+t.year+')';
 return label+(season?' · '+season.toUpperCase()+' '+episode.toUpperCase():'');
};
export const setting=key=>Object.hasOwn(pref,key)?pref[key]:key;
export const describe=r=>r?formatStatus(r.status)+(r.updatedAt?' · '+r.updatedAt:'')+(Object.hasOwn(r,'source')?' · Source '+r.source:''):'Unknown';
const list=values=>'<ul>'+values.map(s=>'<li>'+e(s)+'</li>').join('')+'</ul>';
export const group=(label,items)=>items.length?'<details><summary>'+e(label)+' ('+items.length+')</summary>'+list(items)+'</details>':'';
const prompt=(id,title,explanation,choices,submit)=>`
 <details data-disclosure="${id}" class="file-review" id="${id}-tools">
  <summary>${title}</summary><p>${explanation}</p>
  <label>${id==='copy'?'Complete backup':'JSON backup'}<input type="file" id="${id}-file" class="file-input" accept=".json,application/json"></label>
  <label>${id==='copy'?'Target version':'Restore method'}
   <select class="field" id="${id}-method">
    <option value="">Choose…</option>${choices.map(v=>'<option value="'+v+'">'+labels[v]+'</option>').join('')}
   </select>
  </label>
  <button class="button secondary" data-review="${id}">${submit}</button>
  <div class="review-output" hidden></div>
 </details>`;

export function backupTools(){
 return `<button class="button secondary" data-action="export">Export complete JSON backup</button>
 <p class="page-note">Keep the complete file for recovery. Check that your browser saved it.</p>`+
 prompt('import','Restore a backup','Merge keeps unrelated entries, existing favorite order and local preferences. Incoming records win even if older. Unknown and missing records do not erase progress. Replace overwrites this address’s history, favorites and settings. A missing route defaults to MCU Release Order.',['merge','replace'],'Review restore')+
 prompt('copy','Copy for an older version','Select your complete backup. Compatibility copies are intentionally incomplete. They cannot recover data already missing from the selected file.',['v021','v013'],'Preview omissions');
}

function projection(plan,source,target) {
 const {omitted,backup}=plan;
 const names=omitted.progress.map(id=>name(id)+' · '+describe(source.progress[id]));
 return `<h3>Copy for ${labels[target]}</h3>
 <p class="warning">Incomplete copy. Keep your original complete file.</p>
 <p>Keeping ${countLabel(Object.keys(backup.progress).length,'progress record')} and ${countLabel(backup.favorites.length,'favorite')} in their original order. Retained timestamps and sources are unchanged.</p>
 ${group('Progress kept',Object.keys(backup.progress).map(id=>name(id)+' · '+describe(backup.progress[id])))}
 ${group('Favorites kept',backup.favorites.map(name))}
 <p>Omitted from this copy · ${countLabel(names.length,'record')}, ${countLabel(omitted.favorites.length,'favorite')}, ${countLabel(omitted.settings.length,'preference')}.</p>
 ${list([...names,...omitted.favorites.map(id=>'Favorite · '+name(id)),...omitted.settings.map(k=>'Preference · '+setting(k))])}
 <p>Settings kept · ${Object.keys(backup.settings).map(setting).map(e).join(', ')}</p>
 <button class="button primary" data-confirm>Download ${labels[target]} copy</button>`;
}
function restore(plan,current,method){
 const {next,added,changed,removed,favorites,settings,needsBackup}=plan;
 const rows=ids=>ids.map(id=>name(id)+' · '+describe(current.progress[id])+' → '+describe(next.progress[id]));
 const replace=method==='replace';
 return `<h3>Review ${replace?'replacement':'merge'}</h3>
 <p class="warning">${replace?'This replaces local history, favorite order and preferences. An older copy can remove newer data.':'Incoming explicit statuses win even if older. Missing or Unknown entries keep your progress. New favorites are appended. Local settings stay.'}</p>
 <p>Progress · ${added.length} added, ${changed.length} overwritten, ${removed.length} removed.</p>
 ${group('Added',rows(added))}${group('Overwritten',rows(changed))}${group('Removed',rows(removed))}
 <p>Favorites · ${favorites.added.length} added, ${favorites.removed.length} removed.</p>
 ${group('New favorites',favorites.added.map(name))}${group('Removed favorites',favorites.removed.map(name))}
 ${favorites.changed?group('Resulting order',next.favorites.map((id,i)=>(i+1)+'. '+name(id))):''}
 <p>Preferences · ${settings.length} changed.</p>
 ${list(settings.map(k=>setting(k)+' · '+(current.settings[k]??'Default')+' → '+(next.settings[k]??'Default')))}
 <button class="button secondary" data-action="export">Back up current history</button>
 ${needsBackup?'<p>This action can replace existing data. Save the current complete backup above and select it to verify recovery before replacing.</p><label>Current complete backup<input type="file" id="proof-file" class="file-input" accept=".json,application/json"></label>':''}
 <button class="button primary" data-confirm>${replace?'Replace local history':'Merge into local history'}</button>`;
}
export async function read(file,complete=false) {
 if(!file)throw Error('Select a JSON file first.');
 if(file.size>2*1024*1024)throw Error('Backup exceeds the 2 MB safety limit.');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
 return {text,data:parseInput(text,complete)};
}

// Each review belongs to the current controls, chosen File, operation and storage snapshot.
// A rerender, cancel or re-selection revokes even a pending async review.
export function mountReviews(root,{snapshot,queueWrite,commit,download,toast,copyRequired,readOnly}){
 for(const tools of root.querySelectorAll('.file-review')){
  const output=tools.querySelector('.review-output'),input=tools.querySelector('input'),method=tools.querySelector('select');
  const button=tools.querySelector('[data-review]'),copy=button.dataset.review==='copy';
  if(!copy&&readOnly){button.disabled=true;continue;}
  let generation=0;
  function cancel(){
   generation++;output.replaceChildren();output.hidden=true;
  }
  input.onchange=method.onchange=cancel;
  tools.ontoggle=()=>{if(!tools.open)cancel();};
  button.onclick=async()=>{
   cancel();
   const n=generation,file=input.files[0],choice=method.value;
   const valid=()=>tools.isConnected&&tools.open&&n===generation&&file===input.files[0]&&choice===method.value;
   try{
    if(!choice)throw Error(copy?'Choose a target version.':'Choose Merge or Replace.');
    if(!copy&&copyRequired&&choice!=='replace')throw Error('Copy earlier history first, or choose Replace with a verified complete file.');
    const before=copy?null:await snapshot();
    const {text,data}=await read(file,copy||copyRequired);
    if(!valid())return;
    const plan=copy?compatibleCopy(data,choice):restorePlan(before,data,choice);
    if(!copy && choice==='replace' && (copyRequired||plan.changed.length||plan.removed.length||plan.favorites.removed.length||
      (plan.favorites.changed&&before.favorites.length)||plan.settings.length&&(Object.keys(before.progress).length||before.settings.theme!=='dark'||before.settings.spoilers||'preferredRoute' in before.settings||'onboardingDismissed' in before.settings)))plan.needsBackup=true;
    portable(copy?plan.backup:plan.next,copy?choice:'current');
    output.innerHTML=(copy?projection(plan,data,choice):restore(plan,before,choice))+
     '<button class="button secondary" data-cancel>Cancel</button>';
    output.hidden=false;
    const heading=output.querySelector('h3');
    heading.tabIndex=-1;heading.focus();
    output.querySelector('[data-cancel]').onclick=()=>{cancel();button.focus();};
    const confirm=output.querySelector('[data-confirm]');
    confirm.onclick=async()=>{
     if(!valid()||confirm.disabled)return;
     confirm.disabled=true;
     try{
      if(copy){
       const fileCheck=await read(file,true);
       if(!valid()||fileCheck.text!==text)throw Error('File changed. Review again.');
       download(plan.backup,file.name.replace(/\.json$/i,'')+'-'+choice+'-copy.json',choice);
       cancel();button.focus();toast('Copy download requested. Check Downloads and keep your complete file.');
       return;
      }
      const proof=output.querySelector('#proof-file');
      const selected=proof?.files[0];
      if(plan.needsBackup&&!selected)throw Error('Select the current complete backup before replacing.');
      const confirmation=selected?await read(selected,true):null;
      if(!valid()||selected!==proof?.files[0])return;
      if(plan.needsBackup&&!matchesDestination(before,confirmation.data))throw Error('This file does not match current history. Export the destination and select it again.');
      await queueWrite(async()=>{
       if(!valid())return;
       const reread=await read(file,copyRequired);
       const verified=selected?await read(selected,true):null;
       if(!valid()||selected!==proof?.files[0])return;
       if(reread.text!==text||verified?.text!==confirmation?.text||(await snapshot())!==before)throw Error('History or file changed. Review again.');
       await commit(plan.next,choice,()=>valid()&&selected===proof?.files[0]);
      });
     }catch(error){if(valid())toast(error.message);}
     finally{if(valid())confirm.disabled=false;}
    };
   }catch(error){if(valid())toast(error.message);}
  };
 }
}
