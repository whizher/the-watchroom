const settings=new URLSearchParams(location.search);
const suite=settings.get('mode')||'all';
const qa=document.body.dataset.qa==='true';
const url=(parameter,fallback)=>new URL(settings.get(parameter)||fallback,location.href).href;
const current=url('candidate',qa?'./current/index.html':'../index.html');
const previous=url('previous','./fixtures/v020-dashboard/index.html');
const rollback=url('rollback','./fixtures/v013/index.html');
const fixtures=url('fixtures',qa?'./test-support/fixtures/':'./fixtures/');
const result=document.getElementById('result'), log=document.getElementById('log');
const line=t=>log.append(t+'\n');
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
function same(actual,expected,msg) {
 if(actual===expected)return;
 if(actual?.nodeType || expected?.nodeType)throw Error(msg+' (different DOM nodes)');
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 check(JSON.stringify(canonical(actual))===JSON.stringify(canonical(expected)),msg+' | '+JSON.stringify(actual)+' vs '+JSON.stringify(expected));
}
const key='mcu-watch-tracker:v1';
let iframe,w,d,width;
const el=(s,context=d)=>context.querySelector(s), all=(s,context=d)=>[...context.querySelectorAll(s)];
function action(name,id) {return '[data-action="'+name+'"]'+(id?'[data-id="'+id+'"]':'');}
const raw=()=>w.localStorage.getItem(key), saved=()=>JSON.parse(raw());
const idle=async(doc=d)=>{
 const app=doc.querySelector('#app');
 if(!app.hasAttribute('aria-busy'))return;
 await new Promise(resolve=>{const observer=new MutationObserver(()=>{if(!app.hasAttribute('aria-busy')){observer.disconnect();resolve();}});observer.observe(app,{attributes:true,attributeFilter:['aria-busy']});});
};
const wait=async pred=>{for(let i=0;i<260;i++){if(pred())return;await new Promise(r=>setTimeout(r,15));}throw Error('Timed out: '+String(pred));};
async function navigate(src) {
 await new Promise(resolve=>{iframe.addEventListener('load',resolve,{once:true});iframe.src=src;});
 w=iframe.contentWindow;d=iframe.contentDocument;await wait(()=>el('#app h1'));check(w.credentialless,'Isolated browser partition required');
}
function synthetic() {
 const progress={};
 for(let i=1;i<=4;i++)progress['daredevil:s1:e'+i]={status:'watched',updatedAt:'2026-11-23T12:00:00Z'};
 progress['daredevil:s1:e6']={status:'watching',updatedAt:'2026-11-24T12:00:00Z'};
 return {schemaVersion:1,initialized:true,progress,favorites:['daredevil','iron-man','i-am-groot'],settings:{theme:'dark',spoilers:false,preferredRoute:'defenders',onboardingDismissed:true}};
}
async function start(size,src=current,initial=null) {
 check(['localhost','127.0.0.1'].includes(location.hostname),'Loopback fixture required');
 if(iframe){check(w.credentialless,'Refusing non-isolated reset');w.localStorage.removeItem(key);iframe.remove();}
 width=size;iframe=document.createElement('iframe');check('credentialless' in iframe,'Need credentialless partition');
 iframe.credentialless=true;iframe.title='Disposable Watchroom QA';iframe.style.cssText='border:0;height:844px;width:'+width+'px';
 document.body.append(iframe);await navigate(src);same(raw(),null,'No writes on startup');
 if(initial!==null){const text=typeof initial==='string'?initial:JSON.stringify(initial,null,2);w.localStorage.setItem(key,text);await navigate(src);same(raw(),text,'Returning startup bytes');}
}
async function click(selector) {const node=typeof selector==='string'?el(selector):selector;check(node&&!node.disabled,'Unavailable control '+selector);node.click();await idle();}
async function choose(selector,value){const node=el(selector);check(node,'Missing '+selector);node.value=value;node.dispatchEvent(new w.Event('change',{bubbles:true}));await idle();}
function query(term){const input=el('#library-search');input.value=term;input.dispatchEvent(new w.Event('input',{bubbles:true}));}
function nav(page){return click((page==='settings'?'.mast-tools':width<=700?'.mobile-nav':'.desktop-nav')+' [data-value="'+page+'"]');}
function fit() {same(w.innerWidth,width,'Fixture width');check(d.documentElement.scrollWidth<=width,'Horizontal overflow at '+width+' ('+d.documentElement.scrollWidth+')');const panel=el('#app .dialog');if(panel)check(panel.scrollWidth<=panel.clientWidth+1,'Detail overflow');}
async function stage1() {
 await start(390);
 same(el('h1').textContent,'Watchlist','Default landing');
 same(all('.mobile-nav a').map(n=>n.textContent.trim()),['Watchlist','My List','Stats'],'Primary nav');
 same(el(action('preferred-route')).options.length,8,'Eight saved routes');
 await click(action('catalog'));same(all('.watch-row').length,88,'All 88 titles');same(raw(),null,'Browse without writing');
 await nav('my-list');same(el('h1').textContent,'My List','My List');await nav('stats');same(el('h1').textContent,'Stats','Stats');await nav('settings');check(el(action('export')),'Backup export');
 await nav('watchlist');await choose(action('preferred-route'),'defenders');same(saved().settings.preferredRoute,'defenders','Preferred route saved');
 same(all('.watch-row').length,16,'Sixteen curated stops');fit();
 line('PASS stage 1: landing, navigation, eight routes, full catalog, preference and compact layout');
}
async function stage2(){
 await start(390,current,synthetic());
 const repeat=new w.KeyboardEvent('keydown',{key:'Enter',repeat:true,bubbles:true,cancelable:true});
 el('.row-check').dispatchEvent(repeat);check(repeat.defaultPrevented,'Holding Enter must not drain episodes from a row');
 const initial=saved(),s1='daredevil:s1',ep=s1+':e6',next=s1+':e7',row='.watch-row[data-row="'+s1+'"]';
 same(el('#next-heading').textContent,'Daredevil · S1 E6','Explicit resume');
 check(el('.gap').textContent.includes('S1 E5')&&el('.gap').textContent.includes('Unknown'),'Earlier gap remains visible');
 query('jessica');check(!el(row),'Search narrower than recommendation');await click(action('jump'));
 same(el('#library-search').value,'jessica','Jump leaves the search intact');check(!el('.recommended'),'An unrelated row never gets the marker');
 same(d.activeElement.dataset.action,'reveal-entry','Hidden recommendation offers an explicit reveal');await click(action('reveal-entry'));
 same(d.activeElement.dataset.id,ep,'Jump focuses exact episode');check(el(row+' .episode-grid'),'Season expanded');
 await click(row+' '+action('inline-advanced'));same(el(row+' select').options.length,5,'All episode statuses');
 const button=el(row+' '+action('episode-toggle',ep));button.focus({preventScroll:true});
 await click(button);same(saved().progress[ep].status,'watched','Inline quick edit');same(el('#next-heading').textContent,'Daredevil · S1 E7','Next episode advances');
 same(d.activeElement,button,'Inline edit kept focus');check(button.isConnected,'Inline episode stayed attached');
 await click(row+' '+action('undo'));same(saved().progress,initial.progress,'Exact inline Undo');
 await choose(row+' select[data-id="'+next+'"]','paused');same(saved().progress[next].status,'paused','Advanced status writes');
 await click(row+' '+action('undo'));check(!(next in saved().progress),'Undo restores absent Unknown');
 await click(row+' '+action('season-watched'));same(saved().progress[s1+':e13'].status,'watched','Scoped season action');
 await click(row+' '+action('undo'));same(saved().progress,initial.progress,'Exact bulk Undo');
 await click(action('catalog'));query('groot');same(all('.watch-row').length,1,'Search across full catalog');await click(action('filters'));
 await choose('[data-filter=scope]','optional');await choose('[data-filter=kind]','series');
 await choose('[data-filter=continuity]','mcu-shorts');same(all('.watch-row').length,1,'Combined browse filters');
 await click(action('expand-row','i-am-groot'));await click(action('expand-season','i-am-groot')+'[data-season="2"]');
 same(all('.row-body .ep-button').length,5,'Five Groot shorts');await click(action('inline-advanced','i-am-groot')+'[data-season="2"]');same(all('.watch-row select').length,5,'Season-only editors');fit();
 await click(action('clear-filters'));query('x-men');await click(action('expand-row','x-men-97'));await click(action('expand-season','x-men-97')+'[data-season="2"]');
 check(!el(action('episode-toggle','x-men-97:s2:e10')),'Archived slot excluded');same(all('[data-row="x-men-97"] .ep-button').length,9,'Real nine episodes');
 await click(action('open','x-men-97'));check(el('.dialog select[data-id="x-men-97:s2:e10"]'),'Archived compatibility control still in details');await click(action('close'));fit();
 line('PASS stage 2: targeted jump, accurate recommendations, inline episodes, all statuses, exact Undo, filters and archive');
}

async function stage3() {
 await start(360,current,synthetic());
 await nav('stats');same(all('.stat-scope').length,3,'Three scopes');
 same(all('.stat-scope').map(n=>el('dd span',n).textContent),['4 / 345','4 / 560','4 / 179'],'Independent watched counts');
 same(all('.stat-scope').map(n=>all('dd span',n)[1].textContent),['5 / 345','5 / 560','5 / 179'],'Independent coverage counts');
 same(all('tbody tr').map(n=>n.lastElementChild.textContent),['4','1','0','0','174'],'Status breakdown');fit();
 await nav('my-list');const progress=saved().progress;
 same(all('.watch-row').map(n=>n.dataset.row),['daredevil','iron-man','i-am-groot'],'Initial favorite order');
 await click(action('row-watch','iron-man'));await click(action('hide-watched'));
 same(all('.watch-row').map(n=>n.dataset.row),['daredevil','i-am-groot'],'Hide fully watched');
 await click(action('move-up','i-am-groot'));same(saved().favorites,['i-am-groot','iron-man','daredevil'],'Filtered order preserves hidden position');
 await click(action('hide-watched'));await click(action('remove-favorite','iron-man'));same(saved().progress['iron-man'].status,'watched','Removal kept viewing');
 await click(action('expand-row','daredevil'));await click(action('expand-season','daredevil')+'[data-season="1"]');same(all('.ep-button').length,13,'My List inline season');
 await click(action('episode-toggle','daredevil:s1:e5'));check(el('[data-list-summary]').textContent.includes('Partially watched'),'List summary after watch');await click('.season-row '+action('undo'));
 same(saved().progress['daredevil:s1:e6'],progress['daredevil:s1:e6'],'Unrelated watching record intact');fit();
 await nav('settings');await click('[data-setting="light"]');same(d.documentElement.dataset.theme,'light','Appearance');
 await click('[data-setting="spoilers"]');same(saved().settings.spoilers,true,'Spoilers setting');
 await choose(action('preferred-route'),'my-list');check(el(action('export'))&&el('#import-file')&&el('#legacy-file'),'Backup controls retained');
 await navigate(current);same(el(action('preferred-route')).value,'my-list','Preference survived reload');
 same(saved().favorites,['i-am-groot','daredevil'],'Order survived reload');same(d.documentElement.dataset.theme,'light','Theme survived reload');
 await nav('stats');await nav('settings');w.history.back();await wait(()=>el('h1').textContent==='Stats');w.history.forward();await wait(()=>el('h1').textContent==='Settings');
 await nav('watchlist');await click(action('catalog'));query('Avengers: Doomsday');await click(action('favorite','avengers-doomsday'));await nav('my-list');
 for(const id of ['i-am-groot','daredevil'])await click(action('remove-favorite',id));
 await nav('watchlist');check(el('#next-heading').textContent==='Awaiting release','Upcoming-only My List');
 await nav('stats');check(all('.stat-scope').at(-1).textContent.includes('No released entries'),'Empty denominator');
 await nav('my-list');await click(action('remove-favorite','avengers-doomsday'));await nav('watchlist');same(el('#next-heading').textContent,'My List is empty','Empty preferred route retained');
 line('PASS stage 3: list membership and order, scope math, grouped Settings, reload, Back and Forward, empty and upcoming states');
}

function versionNav(build,page) {
 if(build==='v5')return click((width<=700?'.mobile-nav':'.sidebar')+' [data-action="nav"][data-value="'+page+'"]');
 return nav(page);
}
async function openComparisonTitle(build,id) {
 if(build==='v5'){
  await versionNav(build,'library');await click('.card[data-id="'+id+'"]');
 }else{
  await nav('watchlist');await click(action('catalog'));await click(action('expand-row',id));await click('[data-row="'+id+'"] '+action('open',id));
 }
}
async function measureInteractions() {
 const os=['v5','current'],counts={};
 for(const build of os){
  const src=build==='v5'?previous:current,old=build==='v5';
  const runTask=async(name,fn)=>{
   await start(390,src,synthetic());let count=0;
   const take=async(operation)=>{await operation();count++;};
   await fn(take);(counts[name]??={})[build]=count;
  };
  await runTask('Mark next episode watched',async take=>{
   await take(()=>click(action('watch-next')));same(saved().progress['daredevil:s1:e6'].status,'watched','Marked next');
  });
  await runTask('Open recommended episode status controls',async take=>{
   await take(()=>click((old?'.next-panel':'.next-actions')+' '+action('open-unit')));
   if(old)await take(()=>click(action('detail-toggle')));
   check(el('.dialog select[data-id="daredevil:s1:e6"]').getClientRects().length,'Recommended episode editor available');
   if(!old)same(d.activeElement.dataset.id,'daredevil:s1:e6','Precisely focused status selector');
  });
  await runTask('Change preferred route',async take=>{
   await take(()=>choose(action('preferred-route'),'infinity'));same(saved().settings.preferredRoute,'infinity','Changed route');
  });
  await runTask('Find X-Men Origins outside Defenders',async take=>{
   await take(()=>old?versionNav(build,'library'):click(action('catalog')));await take(()=>query('X-Men Origins'));
   same(all(old?'.card':'.watch-row').length,1,'Only the outside title found');check(el(old?'.card':'.watch-row').textContent.includes('Wolverine'),'Correct outside title');
  });
  await runTask('Add Jessica Jones to My List',async take=>{
   if(old){await take(()=>versionNav(build,'library'));await take(()=>click('.card[data-id="jessica-jones"]'));}
   await take(()=>click(action('favorite','jessica-jones')));check(saved().favorites.includes('jessica-jones'),'Favorite saved');
  });
  await runTask('Export a complete backup',async take=>{
   await take(()=>versionNav(build,old?'data':'settings'));const download=captureDownload();await take(()=>click(action('export')));
   same(JSON.parse(await download().blob.text()).favorites,synthetic().favorites,'Export matched seed');
  });
  await runTask('Review full status breakdown',async take=>{
   await take(()=>old?click('.status-breakdown summary'):nav('stats'));
   check(old?el('.status-breakdown').open:el('tbody').textContent.includes('Paused'),'Detailed statuses visible');
  });
 }
 for(const [name,pair] of Object.entries(counts))line('TASK '+name+' | '+pair.v5+' | '+pair.current);
}
function captureDownload() {
 let blob, filename;
 w.URL.createObjectURL=value=>{blob=value;return 'blob:disposable-test';};
 w.HTMLAnchorElement.prototype.click=function(){filename=this.download;};
 return ()=>({blob,filename});
}
function inputFile(id,file) {
 const dt=new w.DataTransfer();dt.items.add(new w.File([typeof file==='string'?file:JSON.stringify(file)],'synthetic.json',{type:'application/json'}));el(id).files=dt.files;
}
async function restore(data,{merge=false,accept=true,invalid=false}={}) {
 const disclosure=el('details.restore');if(disclosure&&!disclosure.open)await click('.restore summary');
 const before=raw();let confirmations=0;w.confirm=()=>{confirmations++;return accept;};
 inputFile('#import-file',data);el('#merge-backup').checked=merge;el('.toast')?.remove();await click(action('import'));
 if(invalid){await wait(()=>el('.toast')?.textContent.includes('rejected'));same(confirmations,0,'Invalid import never confirms');same(raw(),before,'Invalid import atomic');}
 else{await wait(()=>confirmations);await wait(()=>!accept||el('.toast')?.textContent.includes('Backup'));await idle();if(!accept)same(raw(),before,'Cancel leaves bytes intact');}
}
async function backupChecks() {
 await start(360,previous,synthetic());await versionNav('v5','data');let capture=captureDownload();await click(action('export'));const v5file=JSON.parse(await capture().blob.text());
 const original=raw();await navigate(current);same(raw(),original,'v5 to v6 startup byte preservation');
 await nav('settings');await restore(v5file,{accept:false});
 for(const ver of ['v010','v011']){
  const fixture=await (await fetch(fixtures+ver+'-synthetic.json')).json();await restore(fixture);same(saved().progress,fixture.progress,'Historical '+ver+' metadata');
 }
 await restore(v5file);await nav('watchlist');await click(action('watch-next'));await nav('settings');
 await restore(v5file);await nav('watchlist');same(el('.feedback-line '+action('undo')).getAttribute('aria-disabled'),'true','Successful replace invalidates Undo');
 const incoming={...synthetic(),favorites:['x-men-origins-wolverine','i-am-groot'],progress:{'daredevil:s1:e6':{status:'paused',source:'early file',updatedAt:'2010-01-04T00:00:00Z'},'daredevil:s1:e1':{status:'unknown'},'i-am-groot:s1:e2':{status:'watched'}},settings:{theme:'light',spoilers:true}};
 await nav('settings');await restore(incoming,{merge:true});same(saved().progress['daredevil:s1:e6'],incoming.progress['daredevil:s1:e6'],'Older explicit wins');
 same(saved().progress['daredevil:s1:e1'],synthetic().progress['daredevil:s1:e1'],'Incoming Unknown preserves existing record');
 same(saved().favorites,[...synthetic().favorites,'x-men-origins-wolverine'],'Combined favorite order');same(saved().settings,synthetic().settings,'Local preferences remain');
 for(const invalid of ['{', {schemaVersion:9,progress:{}},{...incoming,progress:{unexpected:{status:'watched'}}},{...incoming,favorites:['ghost']},{...incoming,settings:{preferredRoute:false}}])await restore(invalid,{invalid:true});
 capture=captureDownload();await click(action('export'));const complete=JSON.parse(await capture().blob.text()), rawComplete=raw();
 await click('.legacy-copy summary');inputFile('#legacy-file',complete);await click(action('legacy-copy'));await wait(()=>capture().filename?.includes('v013-copy'));const copy=JSON.parse(await capture().blob.text());
 same(raw(),rawComplete,'Separate copy left stored bytes intact');check(complete.progress['i-am-groot:s1:e2']&&!copy.progress['i-am-groot:s1:e2'],'Complete retained newer entries');
 await navigate(previous);same(raw(),rawComplete,'v6 to v5 startup bytes');await versionNav('v5','data');await restore(complete);same(saved().progress,complete.progress,'v5 read candidate backup');same(saved().settings,complete.settings,'v5 preferences');same(saved().favorites,complete.favorites,'v5 favorite order');
 await navigate(rollback);const oldBytes=raw();await versionNav('v5','data');await restore(complete,{invalid:true});same(raw(),oldBytes,'v4 refused new IDs atomically');await restore(copy);same(saved().progress,copy.progress,'Real v4 accepted separate copy');await navigate(current);await nav('settings');await restore(complete);same(saved().progress,complete.progress,'Full restoration after rollback trial');
 line('PASS historical backups, v5 ↔ candidate saves and files, v4 compatible copy, strict rejection, merge, cancel and stale Undo');
}
function capabilityFixture(mode,app){
 const fixture=new URL(url('capability','./capability.html'));fixture.searchParams.set('mode',mode);fixture.searchParams.set('app',app);return fixture.href;
}
async function safeguards() {
 await start(360,current,synthetic());const peer=document.createElement('iframe');peer.credentialless=true;peer.title='Second isolated writer';
 const loaded=new Promise(r=>peer.addEventListener('load',r,{once:true}));peer.src=current;document.body.append(peer);await loaded;
 const d2=peer.contentDocument;await wait(()=>d2.querySelector('h1'));
 const seed=synthetic();el(action('watch-next')).click();const pref=d2.querySelector(action('preferred-route'));pref.value='infinity';pref.dispatchEvent(new peer.contentWindow.Event('change',{bubbles:true}));
 await Promise.all([idle(),idle(d2)]);const one=saved().progress['daredevil:s1:e6'].status==='watched',two=saved().settings.preferredRoute==='infinity';check(one!==two,'Exactly one writer committed');
 const loser=one?d2:d;loser.querySelector('.mast-tools [data-value="settings"]').click();let exported=false;loser.defaultView.URL.createObjectURL=()=>{exported=true;return 'blob:unused';};loser.querySelector(action('export')).click();check(!exported&&loser.querySelector('.toast').textContent.includes('another tab'),'Stale export blocked');peer.remove();
 await navigate(current);await click(action('watch-next'));const before=raw(),setItem=w.Storage.prototype.setItem;
 w.Storage.prototype.setItem=function(){throw Error('Synthetic quota failure');};await click('.feedback-line '+action('undo'));same(raw(),before,'Failed Undo write retained original bytes');same(el('.feedback-line '+action('undo')).getAttribute('aria-disabled'),'false','Failed storage write retained Undo');
 w.Storage.prototype.setItem=setItem;await click('.feedback-line '+action('undo'));check(raw()!==before,'Retry succeeded');await click(action('watch-next'));
 w.dispatchEvent(new w.StorageEvent('storage',{key,newValue:raw()}));same(el('.feedback-line '+action('undo')).getAttribute('aria-disabled'),'true','External update invalidates Undo');
 for(const build of ['v5','current']){
  const legacy=build==='v5',fixture=capabilityFixture('no-locks',legacy?previous:current);
  await start(360,fixture,seed);const bytes=raw();check(el('[role=alert]').textContent.match(/edit|saving|read.only/i),'Read-only explanation');
  if(legacy){await click(action('watch-next'));same(raw(),bytes,'v5 blocked no-lock write');await versionNav('v5','data');}
  else{
   check(el(action('watch-next')).disabled,'Read-only visible before attempting save');query('daredevil');check(el('.row-check').disabled,'Search still marks editing unavailable');
   await click(action('expand-row','daredevil'));check(el('.ep-button').disabled,'Expanded edits disabled');
   await choose(action('preferred-route'),'infinity');same(raw(),bytes,'Session-only route preview');await nav('settings');check(el(action('import')).disabled,'No-lock import disabled');
  }
  const download=captureDownload();await click(action('export'));same(JSON.parse(await download().blob.text()).progress,seed.progress,'No-lock readable export');
 }
 await start(320,current,'damaged synthetic bytes');check(el('[role=alert]')&&el(action('watch-next')).disabled,'Unreadable storage guarded');await nav('settings');check(el(action('export')).disabled,'Refuse misleading complete export');same(raw(),'damaged synthetic bytes','Unreadable storage bytes intact');
 line('PASS competing writers, stale export, retry after quota error, storage invalidation, lockless v5/candidate and corrupt-data protection');
}

async function queuedIntents(){
 async function overlap(dispatch) {
  let unlock,started;
  const entered=new Promise(r=>started=r);
  const held=w.navigator.locks.request(key+':write',()=>{started();return new Promise(r=>unlock=r);});
  await entered;try{dispatch();}finally{unlock();}await held;await idle();
 }
 await start(360);
 await overlap(()=>{el(action('watch-next')).click();el(action('row-watch','iron-man')).click();});
 same(saved().progress['iron-man']?.status,'watched','Two displayed Mark watched actions keep the intended watched status');
 await overlap(()=>{el(action('favorite','thor')).click();el(action('favorite','iron-man')).click();});
 same(saved().favorites,['thor','iron-man'],'Independent queued bookmark edits both saved');
 await start(360,current,synthetic());await click(action('expand-row','daredevil'));await click(action('inline-advanced','daredevil'));
 const id='daredevil:s1:e5';
 await overlap(()=>{el(action('episode-toggle',id)).click();const c=el(action('unit-status',id));c.value='paused';c.dispatchEvent(new w.Event('change',{bubbles:true}));});
 same(saved().progress[id].status,'paused','Later chosen status preserved even when earlier edit patched select');
 const before=saved().progress;await overlap(()=>{el(action('season-next','daredevil')).click();el(action('season-next','daredevil')).click();});
 check(!saved().progress['daredevil:s1:e7'],'Two queued actions on the same displayed next episode cannot drain the next one');
 await nav('watchlist');await click(action('catalog'));await overlap(()=>{el(action('favorite','thor')).click();el('.mast-tools [data-value="settings"]').click();});
 check(!saved().favorites.includes('thor'),'Leaving a screen cancels detached pending input');
 line('PASS held-lock races: quick watch intent, explicit status selection, independent bookmarks, scoped season-next and navigation cancellation');
}

function namedTargets() {
 for(const node of all('#app button,#app input,#app select,#app summary,#app a[href]')){
  if(node.matches('.skip:not(:focus)')||!node.getClientRects().length||node.closest('[hidden],[inert]')||node.closest('details:not([open])')&&!node.matches('summary'))continue;
  check(node.labels?.length||node.getAttribute('aria-label')||node.textContent.trim(),'Control has no name: '+node.outerHTML.slice(0,100));
  const rect=node.getBoundingClientRect(),label=node.closest('label')?.getBoundingClientRect();
  check(rect.width>=24&&rect.height>=24||label?.width>=24&&label.height>=24,'Small target '+node.outerHTML.slice(0,130)+' '+rect.width+'x'+rect.height);
 }
}
function settle(){
 for(const animation of d.getAnimations())if(animation.effect?.getTiming().iterations!==Infinity)animation.finish();
}
async function responsive() {
 for(const size of [320,360,390,1366]){
  await start(size,current,synthetic());
  for(const theme of ['dark','light']){
   if(d.documentElement.dataset.theme!==theme){await nav('settings');await click('[data-setting=light]');await nav('watchlist');}
   if(el(action('scope-route')).getAttribute('aria-pressed')==='false')await click(action('scope-route'));
   query('');fit();namedTargets();
   if(size<700){
    for(const sel of ['.row-title','.row-save','.row-check','.mobile-nav a','.settings-link','.switcher button','.next-actions .button','.search-field']){
     const rect=el(sel).getBoundingClientRect();check(rect.width>=44&&rect.height>=44,sel+' below 44px ('+rect.width+'x'+rect.height+')');
    }
   }
   query('no synthetic title matches');await click('.empty '+action('clear-filters'));same(d.activeElement,el('#library-search'),'Clear empty results restores search focus');
   await click(action('catalog'));same(all('.watch-row').length,88,'Complete catalog');
   if(!el('#more-filters').getClientRects().length)await click(action('filters'));namedTargets();fit();
   query('Agents of S.H.I.E.L.D.');await click(action('expand-row','agents-of-shield'));
   if(!el('.season-disclosure')){await click(action('expand-row','agents-of-shield'));}
   const season='[data-season="1"]';
   if(el(action('expand-season','agents-of-shield')+season).getAttribute('aria-expanded')==='false')await click(action('expand-season','agents-of-shield')+season);
   if(el(action('inline-advanced','agents-of-shield')+season).getAttribute('aria-expanded')==='false')await click(action('inline-advanced','agents-of-shield')+season);
   fit();namedTargets();
   await click(action('open','agents-of-shield'));await click(action('detail-toggle'));same(all('.dialog .episode-editor select').length,136,'136 accessible episode editors');namedTargets();fit();
   await click(action('close'));check(d.activeElement.matches(action('open','agents-of-shield')),'Close restores opener');
   await nav('my-list');namedTargets();fit();await nav('stats');namedTargets();fit();await nav('settings');await click('.restore summary');namedTargets();fit();
   await nav('watchlist');await nav('my-list');await nav('stats');await nav('watchlist');
   line('PASS layout, names and target sizes | '+size+' | '+theme);
  }
 }
 const capability=capabilityFixture('motion',current);
 await start(360,capability,synthetic());await nav('settings');check(el('[data-motion]').textContent.includes('Reduced'),'Motion notice');await nav('watchlist');
 await click('.next-actions '+action('open-unit'));check(w.getComputedStyle(el('.dialog')).animationName==='none','No dialog motion');const b=el('.dialog .ep-button');await click(b);
 same(w.getComputedStyle(b.querySelector('.state-symbol')).animationName,'none','No episode animation');
 check(el('.dialog [role=status]').textContent.length>0,'Live episode feedback');await click(action('close'));
 check(!el('.panel-exit'),'Immediate reduced-motion close');line('PASS reduced-motion CSS and behavior, dialog feedback');
}

async function benchmarks() {
 const samples=new Map();
 async function measure(build,id,count,inline=false){
  await start(360,build==='v5'?previous:current,synthetic());
  if(inline){
   await click(action('catalog'));query(id==='daredevil'?'Daredevil':'Agents of S.H.I.E.L.D.');
   await click(action('expand-row',id));
   for(const button of all('[data-row="'+id+'"] .season-disclosure')){
    await click(button);await click(action('inline-advanced',id)+'[data-season="'+button.dataset.season+'"]');
   }
  }else {await openComparisonTitle(build,id);await click(action('detail-toggle'));}
  const rootSelector=inline?'[data-row="'+id+'"]':'.dialog';
  const root=el(rootSelector);same(all('.episode-editor select',root).length,count,'Benchmark editor count');
  const id1=id+':s1:e1',toggle=el(action('episode-toggle',id1),root);
  const position=()=>inline?w.scrollY:root.scrollTop;
  if(inline)toggle.scrollIntoView({block:'center'});else root.scrollTop=root.scrollHeight;
  settle();
  const group=[build,inline?'inline':'dialog',id].join(' | ');
  const data=samples.get(group)||{times:[],replaced:0,lost:0,shift:0,visual:0};samples.set(group,data);
  for(let i=0;i<16;i++){
   toggle.focus({preventScroll:true});const old=position(),top=toggle.getBoundingClientRect().top,prev=saved().progress[id1]?.status;
   const time=performance.now();await click(toggle);const nextRoot=el(rootSelector);nextRoot.getBoundingClientRect();data.times.push(performance.now()-time);
   data.replaced+=Number(root!==nextRoot||!toggle.isConnected);data.lost+=Number(d.activeElement!==toggle);
   data.shift=Math.max(data.shift,Math.abs(position()-old));data.visual=Math.max(data.visual,Math.abs(toggle.getBoundingClientRect().top-top));
   same(saved().progress[id1]?.status??'unknown',prev==='watched'?'unknown':'watched','Immediately correct benchmark edit');
  }
 }
 for(let round=0;round<3;round++){
  for(const [id,count] of [['daredevil',39],['agents-of-shield',136]]){
   for(const build of round%2?['current','v5']:['v5','current'])await measure(build,id,count);
   await measure('current',id,count,true);
  }
 }
 for(const [name,x] of samples){
  const t=x.times.sort((a,b)=>a-b),median=(t[t.length/2-1]+t[t.length/2])/2;
  line('BENCH '+name+' | '+[t.length,median.toFixed(2),t.at(-1).toFixed(2),x.replaced,x.lost,x.shift.toFixed(2),x.visual.toFixed(2)].join(' | '));
 }
 check([...samples.values()].every(x=>!x.replaced&&!x.lost&&!x.shift&&x.visual<1),'Benchmark focus, position or identity drift');
}
async function scans(){
 let violations=0;
 for(const size of [360,1366]){
  await start(size,current,synthetic());
  const script=d.createElement('script');script.src=url('axe',qa?'./test-support/axe.min.js':'./axe.min.js');
  await new Promise((r,j)=>{script.onload=r;script.onerror=()=>j(Error('QA-only axe source missing'));d.head.append(script);});
  for(const theme of ['dark','light']){
   await nav('settings');if(d.documentElement.dataset.theme!==theme)await click('[data-setting=light]');
   for(const screen of ['Watchlist','Catalog filters','Inline status','My List','Stats','Settings restore','Episode details']){
    if(screen==='Watchlist'){await nav('watchlist');await click(action('scope-route'));query('');if(el('#more-filters').getClientRects().length)await click(action('filters'));}
    if(screen==='Catalog filters'){await click(action('catalog'));query('Groot');await click(action('filters'));}
    if(screen==='Inline status'){
     if(el(action('expand-row','i-am-groot')).getAttribute('aria-expanded')==='false')await click(action('expand-row','i-am-groot'));
     if(el(action('expand-season','i-am-groot')).getAttribute('aria-expanded')==='false')await click(action('expand-season','i-am-groot'));
     if(el(action('inline-advanced','i-am-groot')).getAttribute('aria-expanded')==='false')await click(action('inline-advanced','i-am-groot'));
    }
    if(screen==='My List')await nav('my-list');if(screen==='Stats')await nav('stats');
    if(screen==='Settings restore'){await nav('settings');if(!el('.restore').open)await click('.restore summary');}
    if(screen==='Episode details'){await nav('watchlist');await click('.next-actions '+action('open-unit'));}
    iframe.scrollIntoView({block:'start'});settle();
    const report=await w.axe.run(d,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    violations+=report.violations.length;
    line('AXE '+[size,theme,screen,report.violations.length,report.incomplete.map(v=>v.id).join(',')||'none'].join(' | '));
    for(const v of report.violations)line('VIOLATION '+v.id+' '+v.nodes.slice(0,3).map(n=>JSON.stringify(n.target)+' '+n.failureSummary).join(' / '));
    if(screen==='Episode details')await click(action('close'));
   }
  }
 }
 check(!violations,violations+' accessibility violation groups');
}

function ratio(rgb1,rgb2){
 const light=value=>{
  const [r,g,b]=value.match(/\d+(\.\d+)?/g).slice(0,3).map(Number).map(n=>n/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
 };
 const a=light(rgb1),b=light(rgb2);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}
async function contrasts(){
 await start(360,current,synthetic());
 for(const theme of ['dark','light']){
  if(theme==='light'){await nav('settings');await click('[data-setting=light]');await nav('watchlist');}
  const color=(sel,prop,pseudo=null)=>w.getComputedStyle(el(sel),pseudo).getPropertyValue(prop);
  const textPairs=[
   ['h1','color','body','background-color'],['.meta','color','body','background-color'],
   ['.count-line strong','color','body','background-color'],['.reason','color','.next-strip','background-color'],
   ['.jump','color','.next-strip','background-color'],['.button.primary','color','.button.primary','background-color'],
   ['.button.secondary','color','.button.secondary','background-color'],['.settings-link','color','.mast','background-color'],
   ['.switcher [aria-pressed="true"]','color','.switcher [aria-pressed="true"]','background-color'],
   ['.search-field input','color','.search-field','background-color','::placeholder']
  ];
  const graphical=[
   ['.field','border-top-color','.field','background-color'],['.row-check .check-box','border-top-color','body','background-color'],
   ['.row-save','color','body','background-color'],['.g-settings','background-color','.mast','background-color'],
   ['.jump','color','.next-strip','background-color']
  ];
  const values=pairs=>pairs.map(([f,fp,b,bp,p])=>ratio(color(f,fp,p),color(b,bp)));
  const texts=values(textPairs),controls=values(graphical);check(Math.min(...texts)>=4.5,'Insufficient text contrast '+texts);check(Math.min(...controls)>=3,'Insufficient control contrast '+controls);
  line('CONTRAST '+theme+' | 10 text pairs min '+Math.min(...texts).toFixed(2)+' | 5 control/accent pairs min '+Math.min(...controls).toFixed(2));
 }
}
async function keyboardAndGuidance(){
 await start(390,current,synthetic());
 await click(action('skip'));same(d.activeElement.id,'main','Skip to main');
 const opener='.next-actions '+action('open-unit');await click(opener);
 same(d.activeElement.dataset.id,'daredevil:s1:e6','Exact episode focused after opening');
 const panel=el('.dialog'),first=el(action('undo'),panel),last=all('.episode-editor select',panel).at(-1);
 const keydown=(node,k,shift=false)=>{node.focus({preventScroll:true});node.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,shiftKey:shift,bubbles:true,cancelable:true}));};
 keydown(first,'Tab',true);same(d.activeElement,last,'Shift+Tab wraps to last editor');keydown(last,'Tab');same(d.activeElement,first,'Tab wraps to first control');
 keydown(first,'Escape');same(d.activeElement,el(opener),'Escape restores exact opener');
 await start(360);check(el('.guide')&&el('#overview').textContent.includes('345 Unknown'),'Fresh guide and empty history');
 await click('.guide summary');check(el('.guide').textContent.includes('JSON'),'Local transfer help');same(raw(),null,'Reading guide does not save');
 await click(action('watch-next'));check(!el('.guide'),'Guide hides with first watch');
 await click('.feedback-line '+action('undo'));check(el('.guide')&&!Object.keys(saved().progress).length,'Undo restores fresh guide and sparse history');
 await click('.guide summary');await click(action('dismiss-guide'));await navigate(current);check(!el('.guide'),'Dismissal persisted');same(saved().progress,{},'Dismissing guide leaves history empty');
 line('PASS keyboard boundaries, Escape, exact focus return, skip link, guide, empty Undo and dismissal');
}

async function refinement(){
 await start(320,current,synthetic());
 const selected=()=>el('.watch-row.recommended'),pin=()=>el('.row-marker:not([hidden])');
 same(selected().dataset.row,'daredevil:s1','Recommended route season');same(pin().textContent,'Up next','Text marker');
 const quick=el('.row-check',selected());same(quick.textContent.trim(),'Watch next','Visible quick action');
 check(quick.getAttribute('aria-label').includes('S1 E6'),'Row names the intended episode');
 await click(quick);same(el('#next-heading').textContent,'Daredevil · S1 E7','Quick next advances');
 await click('.feedback-line '+action('undo'));same(el('#next-heading').textContent,'Daredevil · S1 E6','Undo restores explicit activity');
 await click(action('catalog'));same(selected().dataset.row,'daredevil','Full catalog highlights corresponding title');
 for(const term of ["X-Men '97",'X-Men ’97','X–Men ’97','X-Men 97','   X‑MEN   97   ']){
  query(term);same(el('.list-caption span').textContent,'1 title',term);
  same(all('.watch-row').map(n=>n.dataset.row),['x-men-97'],'Consistent catalog result');check(!selected(),'No incorrect highlight');
 }
 query('DAREDEVIL');same(el('.list-caption span').textContent,'2 titles','Plural caption');
 query('No matching title');same(el('.list-caption span').textContent,'0 titles','Zero caption');same(el('#announcements').textContent,'0 titles','Search count announced');
 await click(action('filters'));await choose('[data-filter=kind]','series');await choose('[data-filter=sort]','title');
 await click(action('jump'));same(el('[data-filter=kind]').value,'series','Hidden Jump preserved type');await click(action('reveal-entry'));
 same(el('[data-filter=kind]').value,'series','Reveal retains compatible type');same(el('[data-filter=sort]').value,'title','Reveal retains explicit sorting');
 same(el(action('catalog')).getAttribute('aria-pressed'),'true','Reveal retains list scope');same(el('#library-search').value,'','Cleared only blocking search');
 same(d.activeElement.dataset.id,'daredevil:s1:e6','Full catalog jumps into exact season and episode');
 await click(action('jump'));same(d.activeElement.dataset.id,'daredevil:s1:e6','Already-expanded Jump');
 await click(selected().querySelector(action('inline-advanced','daredevil')));await click(selected().querySelector(action('season-watched','daredevil')));
 same(selected().dataset.row,'jessica-jones','Bulk watch points to the next model title');same(el('#next-heading').textContent,'Jessica Jones · S1 E1','Heading and row agree');
 await click('.feedback-line '+action('undo'));same(saved().progress,synthetic().progress,'Bulk Undo exact');
 await choose(action('preferred-route'),'infinity');same(selected()?.dataset.row,undefined,'Active filters keep an out-of-scope recommendation hidden');
 await click(action('clear-filters'));same(selected().dataset.row,el(action('jump')).dataset.row,'Changed route selects the model row');
 const movie=selected();await click(el('.row-check',movie));check(movie.classList.contains('completed'),'Completed movie retains its row');
 check(el('.row-title',movie)&&el('.row-save',movie)&&el('.row-check',movie).getAttribute('aria-disabled')==='false','Completed movie remains interactive');
 check(el('[data-row-meta]',movie).textContent.includes('Watched'),'Completion has a text label');await click('.feedback-line '+action('undo'));
 check(!movie.classList.contains('completed'),'Undo restores ordinary row style');fit();
 await click(action('row-watch','iron-man'));
 const fromPeer=synthetic();w.localStorage.setItem(key,JSON.stringify(fromPeer));
 w.dispatchEvent(new w.StorageEvent('storage',{key,newValue:raw()}));
 same(selected().dataset.row,'daredevil:s1','External history refreshes the marker');same(el('#next-heading').textContent,'Daredevil · S1 E6','External resume target');
 same(el('.feedback-line '+action('undo')).getAttribute('aria-disabled'),'true','External edit invalidates Undo');
 const peerBytes=raw();await click(action('watch-next'));same(raw(),peerBytes,'Refreshing the display preserves the stale-write guard');
 await start(360,current,synthetic());await click(action('catalog'));query('Agents of S.H.I.E.L.D.');
 await click(action('expand-row','agents-of-shield'));await click(action('expand-season','agents-of-shield')+'[data-season="1"]');
 const episode=el(action('episode-toggle','agents-of-shield:s1:e1'));episode.scrollIntoView({block:'center'});settle();
 const top=episode.getBoundingClientRect().top;episode.focus({preventScroll:true});
 await click(episode);same(d.activeElement,episode,'Expanded episode retains focus');
 check(Math.abs(episode.getBoundingClientRect().top-top)<1,'Changing Unknown to watched keeps the long-list target in place');
 await click(episode);check(Math.abs(episode.getBoundingClientRect().top-top)<1,'Returning to Unknown keeps the same target');
 line('PASS refinement: search variants and grammar, announcements, recommendation, exact reveal, scope, compact controls, completion and Undo');
}
async function main(){
 if(suite==='refinement')return refinement();
 if(suite==='contrast')return contrasts();
 if(suite==='axe')return scans();
 if(suite==='benchmark')return benchmarks();
 if(suite==='responsive')return responsive();
 if(suite==='queue')return queuedIntents();
 if(suite==='tasks')return measureInteractions();
 if(suite==='backups'){await backupChecks();await safeguards();return;}
 await stage1();if(suite!=='stage1')await stage2();if(!['stage1','stage2'].includes(suite))await stage3();
 if(suite==='all'){await refinement();await queuedIntents();await keyboardAndGuidance();await responsive();await contrasts();if(qa||settings.has('previous')){await measureInteractions();await backupChecks();await safeguards();}}
}
main().then(()=>{result.textContent='PASS';}).catch(err=>{result.textContent='FAIL';line(err.stack);});
