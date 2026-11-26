// Serve only from a loopback QA directory. Every write is inside a disposable credentialless iframe.
const params=new URLSearchParams(location.search);
const log=document.querySelector('#log'),result=document.querySelector('#result');
const line=s=>log.append(s+'\n');
const assert=(value,label)=>{if(!value)throw Error(label);};
const eq=(a,b,label)=>assert(JSON.stringify(a)===JSON.stringify(b),label+' | '+JSON.stringify(a)+' vs '+JSON.stringify(b));
const wait=async fn=>{
 for(let i=0;i<160;i++){if(fn())return;await new Promise(r=>setTimeout(r,15));}
 throw Error('Timed out: '+String(fn));
};
const toggleId='daredevil:s1:e1',key='mcu-watch-tracker:v1';
const candidate=params.get('candidate') || '../index.html';
const baseline=params.get('baseline');
const rootUrl=p=>new URL(p,location.href).href;
const oldUrl=baseline && rootUrl(baseline),newUrl=rootUrl(candidate);
const widths=[320,360,390,1366];
let frame,w,d,width;
const el=s=>d.querySelector(s),all=s=>[...d.querySelectorAll(s)];
function idle(doc=d) {
 const app=doc.querySelector('#app');
 if(!app.hasAttribute('aria-busy'))return Promise.resolve();
 return new Promise(resolve=>{
  const observer=new MutationObserver(()=>{if(!app.hasAttribute('aria-busy')){observer.disconnect();resolve();}});
  observer.observe(app,{attributes:true,attributeFilter:['aria-busy']});
 });
}
const click=async s=>{const c=el(s);assert(c&&!c.disabled,'Unavailable: '+s);c.click();await idle();};
const action=(name,id)=>'[data-action="'+name+'"]'+(id?'[data-id="'+id+'"]':'');
const nav=v=>click((width<=700?'.mobile-nav':'.sidebar')+' [data-action="nav"][data-value="'+v+'"]');
const view=r=>click('[data-action="route"][data-value="'+r+'"]');
const raw=()=>w.localStorage.getItem(key),saved=()=>JSON.parse(raw());
const change=async(s,v)=>{const c=el(s);assert(c,'Missing '+s);c.value=v;c.dispatchEvent(new w.Event('change',{bubbles:true}));await idle();};
const fit=()=>{assert(w.innerWidth===width,'Viewport '+w.innerWidth);assert(d.documentElement.scrollWidth<=width,'Viewport overflow '+d.documentElement.scrollWidth+' at '+width);
 const p=el('#app .dialog');if(p)assert(p.scrollWidth<=p.clientWidth+1,'Dialog overflow '+p.scrollWidth+'/'+p.clientWidth);};
async function navigate(url){
 await new Promise(resolve=>{frame.addEventListener('load',resolve,{once:true});frame.src=url;});
 w=frame.contentWindow;d=frame.contentDocument;await wait(()=>el('#app h1'));
 assert(w.credentialless,'Need isolated browser storage');
}
async function start(size,url=newUrl){
 assert(['localhost','127.0.0.1'].includes(location.hostname),'Loopback preview required');
 if(frame){assert(w.credentialless,'Refuse to reset persistent history');w.localStorage.removeItem(key);frame.remove();}
 width=size;frame=document.createElement('iframe');assert('credentialless' in frame,'No credentialless support');
 frame.credentialless=true;frame.title='Disposable QA';frame.style.cssText='height:740px;border:0;width:'+size+'px';
 document.body.append(frame);await navigate(url);
 assert(raw()===null,'Unexpected pre-existing history in isolated frame');
}
async function openTitle(id){await nav('library');await click('.card[data-id="'+id+'"]');}
function search(term){
 const c=el('#library-search');c.value=term;c.dispatchEvent(new w.Event('input',{bubbles:true}));
}
function namesAndTargets(){
 const elements=all('#app button,#app input,#app select,#app summary').filter(c=>c.getClientRects().length&&!c.closest('[inert]')&&(!c.closest('details:not([open])')||c.matches('summary')));
 for(const c of elements){
  assert(c.labels?.length || c.getAttribute('aria-label') || c.textContent.trim(),'Unnamed control '+c.outerHTML.slice(0,110));
  const r=c.getBoundingClientRect(), label=c.closest('label')?.getBoundingClientRect();
  assert((r.width>=24&&r.height>=24)||(label&&label.width>=24&&label.height>=24),'Small control '+c.outerHTML.slice(0,130));
 }
}
async function benchmark(id,expected){
 await openTitle(id);await click(action('detail-toggle'));eq(all('.episode-editor select').length,expected,'Expanded episode count');
 namesAndTargets();fit();
 const toggle=action('episode-toggle',id+':s1:e1'),p=el('#app .dialog');
 p.scrollTop=p.scrollHeight;const entries=[];let replaced=0,shift=0,lost=0;
 for(let i=0;i<16;i++){
  const panel=el('#app .dialog');el(toggle).focus({preventScroll:true});
  const old=panel.scrollTop,start=performance.now();
  await click(toggle);el('#app .dialog').getBoundingClientRect();entries.push(performance.now()-start);
  replaced+=Number(!panel.isConnected);shift=Math.max(shift,Math.abs(el('#app .dialog').scrollTop-old));
  lost+=Number(d.activeElement!==el(toggle));
  eq(saved().progress[id+':s1:e1']?.status??'unknown',i%2?'unknown':'watched','Immediate toggle');
 }
 entries.sort((a,b)=>a-b);line('BENCH '+[width,id,entries[8].toFixed(2),entries.at(-1).toFixed(2),replaced,lost,shift].join(' | '));
 eq([replaced,lost,shift],[0,0,0],'Targeted episode update');assert(el('#app .dialog [role=status]').textContent.includes('Unknown'),'Meaningful live message');
 await click(action('close'));fit();
}
async function responsive(size) {
 await start(size);fit();namesAndTargets();eq(el(action('preferred-route')).value,'release','Neutral route');
 assert(el('.scope-stat').textContent.includes('0/345'),'Fresh core');assert(el('#next-heading').textContent==='Iron Man','Fresh hero');
 await click(action('dismiss-guide'));eq(saved().progress,{},'Dismissal wrote progress');assert(!el('.onboarding'),'Dismissal');
 await change(action('preferred-route'),'defenders');eq(saved().settings.preferredRoute,'defenders','Route saved');
 await click(action('open-unit'));eq(d.activeElement.dataset.id,toggleId,'Episode deep link');
 const quick=el(action('season-next')+'[data-season="1"]');quick.focus({preventScroll:true});
 await click(action('season-next')+'[data-season="1"]');eq(d.activeElement,quick,'Quick action retains focus');assert(el('[data-series-summary]').textContent.includes('1/39'),'Season quick edit');
 await click('.dialog '+action('undo'));eq(saved().progress,{},'Undo unknown');await click(action('close'));
 await click(action('watch-next'));assert(el('#next-heading').textContent.includes('S1 E2'),'Next advances');assert(el('.scope-stat').textContent.includes('1/345'),'Statistics refresh');
 await click('.dashboard-undo button');assert(el('#next-heading').textContent.includes('S1 E1'),'Undo rolls back recommendation and stats');
 await nav('library');eq(all('.card').length,88,'Library length');fit();search('groot');eq(all('.card').length,1,'Groot search');
 await change('[data-filter=kind]','movie');eq(all('.card').length,0,'Empty filter');await change('[data-filter=kind]','all');search('');
 await change('[data-filter=continuity]','mcu-shorts');eq(all('.card').length,1,'Optional shorts filter');
 await change('[data-filter=continuity]','all');await change('[data-filter=sort]','latest');eq(el('.card').dataset.id,'avengers-doomsday','Latest');
 for(const id of ['i-am-groot','thor','daredevil','avengers-doomsday']){
  await click('.card[data-id="'+id+'"]');await click(action('favorite'));await click(action('close'));
 }
 await nav('routes');fit();eq(all('.route-tab').length,8,'Eight routes');
 for(const id of all('.route-tab').map(n=>n.dataset.value))await view(id);
 await view('my-list');eq(all('.saved-title').length,4,'My List sync');
 await click(action('move-up','thor'));eq(saved().favorites[0],'thor','Order persisted');eq(saved().progress,{},'Reorder changed history');fit();namesAndTargets();
 await click(action('open','thor'));await change('[data-action=unit-status]','watched');await click(action('close'));
 await click(action('hide-watched'));eq(all('.saved-title').length,3,'Hide watched');eq(saved().favorites.length,4,'Filtered member lost');
 await click(action('move-down','i-am-groot'));eq(saved().favorites,['thor','daredevil','i-am-groot','avengers-doomsday'],'Visible reordered');
 await click(action('hide-watched'));await click(action('remove-favorite','thor'));eq(saved().progress.thor.status,'watched','Removed title lost history');
 await nav('dashboard');await change(action('preferred-route'),'my-list');await navigate(newUrl);
 eq(el(action('preferred-route')).value,'my-list','Route survived reload');assert(!el('.onboarding'),'Dismissal survived reload');eq(saved().favorites[0],'daredevil','Ordering survived reload');
 await nav('data');namesAndTargets();fit();await click('[data-setting=light]');eq(d.documentElement.dataset.theme,'light','Theme');fit();
 for(let i=0;i<4;i++){await nav('routes');await nav('dashboard');await click(action('open-unit'));await click(action('close'));}
 assert(!el('#app .overlay')&&!d.body.style.overflow,'Rapid navigation');
 await benchmark('daredevil',39);await benchmark('agents-of-shield',136);
 line('PASS layout, library, quick edits, Undo, preferences, list, both themes and rapid navigation at '+size+' CSS px');
}
async function backups() {
 await start(360);
 const legacy={schemaVersion:1,progress:{[toggleId]:{status:'paused',source:'archive'},'daredevil:s1:e2':{status:'not-started',updatedAt:'2019-02-03T00:00:00Z'}},favorites:['thor'],settings:{theme:'dark',spoilers:false},initialized:true};
 const historicRaw=JSON.stringify(legacy,null,3);w.localStorage.setItem(key,historicRaw);await navigate(newUrl);eq(raw(),historicRaw,'v4 startup bytes');
 await openTitle('daredevil');el(action('season-watched')+'[data-season="1"]').focus({preventScroll:true});const offset=el('.dialog').scrollTop;
 await click(action('season-watched')+'[data-season="1"]');assert(d.activeElement.matches(action('season-watched')+'[data-season="1"]'),'Bulk focus');eq(el('.dialog').scrollTop,offset,'Bulk scroll');
 el('.dialog '+action('undo')).focus({preventScroll:true});await click('.dialog '+action('undo'));assert(d.activeElement.matches(action('undo')),'Bulk Undo focus');eq(saved().progress,legacy.progress,'Exact mixed season Undo');
 await click(action('episode-toggle',toggleId));await click(action('close'));await nav('data');
 function attach(selector,data){
  const dt=new w.DataTransfer();dt.items.add(new w.File([typeof data==='string'?data:JSON.stringify(data)],'synthetic.json',{type:'application/json'}));el(selector).files=dt.files;
 }
 async function restore(data,merge=false,accept=true,invalid=false) {
  let called=0;w.confirm=()=>{called++;return accept;};el('.toast')?.remove();attach('#import-file',data);el('#merge-backup').checked=merge;
  const before=raw();await click(action('import'));if(invalid){await wait(()=>el('.toast')?.textContent.includes('rejected'));eq(raw(),before,'Rejected import mutated bytes');eq(called,0,'Invalid import confirmed');}
  else{await wait(()=>called);await idle();if(!accept)eq(raw(),before,'Cancelled import mutated bytes');}
 }
 await restore(legacy,false,false);
 for(const ver of ['v010','v011']){
  const hist=await (await fetch('./fixtures/'+ver+'-synthetic.json')).json();
  await restore(hist);eq(saved().progress,hist.progress,'Historical exporter '+ver);
 }
 await restore(legacy);await nav('dashboard');eq(el(action('undo')).getAttribute('aria-disabled'),'true','Import invalidates Undo');await change(action('preferred-route'),'my-list');await nav('data');
 const incoming={schemaVersion:1,progress:{[toggleId]:{status:'watching',updatedAt:'2010-03-01T00:00:00Z'},'daredevil:s1:e2':{status:'unknown'},'i-am-groot:s2:e5':{status:'watched'}},favorites:['i-am-groot','thor'],settings:{theme:'light',spoilers:true}};
 await restore(incoming,true);const merged=saved();eq(merged.settings.preferredRoute,'my-list','Merge route');eq(merged.settings.theme,'dark','Merge theme');
 eq(merged.progress[toggleId],incoming.progress[toggleId],'Older incoming wins');eq(merged.progress['daredevil:s1:e2'],legacy.progress['daredevil:s1:e2'],'Incoming Unknown');
 eq(merged.favorites,['thor','i-am-groot'],'Favorite union order');
 for(const bad of ['{',{schemaVersion:3,progress:{}},{...incoming,progress:{...incoming.progress,bad:{status:'watched'}}}])await restore(bad,false,true,true);
 let blob,name;w.URL.createObjectURL=b=>{blob=b;return 'blob:synthetic';};
 w.HTMLAnchorElement.prototype.click=function(){name=this.download;};
 await click(action('export'));const full=JSON.parse(await blob.text());eq(full.progress,merged.progress,'Full exported records');eq(full.favorites,merged.favorites,'Full favorite order');
 eq(full.settings,merged.settings,'Backup settings');const original=raw();attach('#legacy-file',full);await click(action('legacy-copy'));
 await wait(()=>name?.endsWith('-v013-copy.json'));const copy=JSON.parse(await blob.text());eq(raw(),original,'Compatibility export wrote storage');
 assert(!copy.progress['i-am-groot:s2:e5'] && full.progress['i-am-groot:s2:e5'],'Full versus older copy');
 await restore(full);eq(saved().settings,merged.settings,'Complete restore round trip');
 if(oldUrl){
  // Use the actual version 4 UI under the same disposable storage partition.
  const untouched=raw();await navigate(oldUrl);eq(raw(),untouched,'Rollback startup bytes');
  await nav('data');await click('[data-setting=light]');assert(saved().progress['i-am-groot:s2:e5'],'v4 ordinary settings write lost new progress');
  await restore(full,false,true,true);await restore(copy);assert(!saved().progress['i-am-groot:s2:e5'],'v4 replacement behavior');
  await navigate(newUrl);
 }
 await nav('dashboard');await change(action('preferred-route'),'release');await click(action('watch-next'));
 const external=JSON.stringify({...saved(),tabMarker:'other synthetic edit'});w.localStorage.setItem(key,external);
 await click(action('undo'));eq(raw(),external,'Stale undo overwrote another tab');assert(el('.toast').textContent.includes('another tab'),'Conflict feedback');
 await navigate(newUrl);await click(action('watch-next'));w.dispatchEvent(new w.StorageEvent('storage',{key,newValue:raw()}));
 eq(el(action('undo')).getAttribute('aria-disabled'),'true','Storage event did not invalidate Undo');
 w.localStorage.setItem(key,'broken synthetic bytes');await navigate(newUrl);assert(el('[role=alert]'),'Read warning');await click(action('watch-next'));eq(raw(),'broken synthetic bytes','Corrupt data overwritten');
 line('PASS exact startup bytes, historical files, export Blob, restore, cancel, merge, invalid imports, v4 round trip, blocked writes and stale Undo');
}
async function competingContexts() {
 await start(360);
 const peer=document.createElement('iframe');peer.credentialless=true;peer.title='Second disposable tab context';
 const loaded=new Promise(r=>peer.addEventListener('load',r,{once:true}));peer.src=newUrl;document.body.append(peer);await loaded;
 const other=peer.contentDocument;assert(peer.contentWindow.credentialless,'Second context isolation');
 const a=el(action('watch-next')),p=other.querySelector(action('preferred-route'));
 a.click();p.value='defenders';p.dispatchEvent(new peer.contentWindow.Event('change',{bubbles:true}));
 await Promise.all([idle(),idle(other)]);
 const result=saved(),watchWon=!!result.progress['iron-man'];assert(watchWon!==(result.settings.preferredRoute==='defenders'),'Both competing writes committed or neither did');
 eq(peer.contentWindow.localStorage.getItem(key),raw(),'Context partition');
 const loser=watchWon?other:d;
 loser.querySelector('[data-action="nav"][data-value="data"]').click();let exported=false;
 const loserWin=loser.defaultView;loserWin.URL.createObjectURL=()=>{exported=true;return 'blob:synthetic';};
 loser.querySelector(action('export')).click();assert(!exported && loser.querySelector('.toast').textContent.includes('another tab'),'Stale complete export');
 peer.remove();await navigate(newUrl);
 await click(action('watch-next'));const before=raw(),original=w.Storage.prototype.setItem;
 w.Storage.prototype.setItem=function(){throw Error('Synthetic quota failure');};
 await click(action('undo'));eq(raw(),before,'Failed Undo corrupted saved bytes');eq(el(action('undo')).getAttribute('aria-disabled'),'false','Failed save lost Undo');
 w.Storage.prototype.setItem=original;await click(action('undo'));assert(raw()!==before,'Failed Undo could not be retried');
 line('PASS simultaneous browser writers, stale export prevention and retry after a refused Undo write');
}
async function motion(){
 await start(360,rootUrl('./reduced-motion.html'));await openTitle('daredevil');await click(action('episode-toggle',toggleId));
 for(const selector of ['.dialog','.ep-button .state-symbol','.progress-fill']){
  const st=w.getComputedStyle(el(selector));eq([st.animationDuration,st.transitionDuration],['0s','0s'],'Controlled reduced motion '+selector);
 }
 await click('.dialog '+action('undo'));eq(saved().progress,{},'Reduced motion Undo');await click(action('close'));assert(d.activeElement.matches('.card'),'Restore focus');
 line('PASS reduced-motion CSS and JS fixture, feedback and focus');
}
async function scans() {
 for(const size of [360,1366]){
  await start(size);const script=d.createElement('script');script.src=rootUrl('./axe.min.js');
  await new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;d.head.append(script);});
  for(const theme of ['dark','light']){
   if(d.documentElement.dataset.theme!==theme)await click(action('theme'));
   for(const screen of ['dashboard','library','routes','list','data','dialog']){
    if(screen==='dialog'){await openTitle('daredevil');await click(action('detail-toggle'));}
    else if(screen==='list'){await openTitle('thor');if(el(action('favorite')).textContent.includes('Add'))await click(action('favorite'));await click(action('close'));await nav('routes');await view('my-list');}
    else await nav(screen);
    frame.scrollIntoView({block:'start'});
    await new Promise(r=>setTimeout(r,260));
    // Measure the settled page. Chromium can throttle animations in an offscreen frame.
    for(const animation of d.getAnimations()) if(animation.effect?.getTiming().iterations!==Infinity) animation.finish();
    await wait(()=>w.getComputedStyle(d.body).backgroundColor===(theme==='light'?'rgb(245, 243, 240)':'rgb(9, 10, 14)'));
    const r=await w.axe.run(d,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    line('AXE '+[size,theme,screen,r.violations.length,r.incomplete.map(i=>i.id).join(',')].join(' | '));
    for(const v of r.violations)line('VIOLATION '+v.id+' '+v.nodes.slice(0,3).map(n=>JSON.stringify(n.target)+' '+n.failureSummary).join(' | '));
    if(screen==='dialog')await click(action('close'));
   }
  }
 }
 assert(!log.textContent.includes('VIOLATION'),'See accessibility violations above');
}
async function run(){
 if(params.get('mode')==='axe')await scans();
 else{
  if(oldUrl){await start(360,oldUrl);line('BASELINE v0.1.3');await benchmark('daredevil',39);await benchmark('agents-of-shield',136);}
  line('CANDIDATE v0.2.0');for(const size of widths)await responsive(size);
  await backups();await competingContexts();await motion();
 }
 frame?.remove();result.textContent='PASS';
}
run().catch(error=>{result.textContent='FAIL';line(String(error.stack||error));});

