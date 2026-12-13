import {inspect,unchanged,commit,refresh,pauseForLock} from './history.js';
import {historyPanel,mountHistory} from './history-panel.js';
import {portable} from './portable.js';
import {verifyCatalog,verifyReaders} from './catalog-guard.js';
import {statistics, settingsPage, listDescription} from './secondary-pages.js';
import {listRow, rowBody, describeRow} from './list-rows.js';
import {seasonBlock, dialog, nextInRow, nextEpisodeLabel, episodeLabel, episodeSymbol, seasonSummary, seriesSummary, rating, undoButton as undoMarkup} from './episodes.js';
import {escapeHTML as e, frame, pageFromHash, icon, routeSummary, nextSection, listTools} from './layout.js';
import {countLabel, displayName, emptyFilters, baseRows, filterRows, blockingFilters, recommendedRowId, titleRow} from './watchlist.js';
import {mountReviews} from './backup-review.js';
import {editWatch, undoWatch, withWriteLock, StaleWriteError} from './transactions.js';
import {preferredRoute, recommend, routesFor, visibleFavorites, moveFavorite} from './viewing.js';
import {BY_ID, episodeUnits, ARCHIVED_EPISODE} from './library-catalog.js';
import {STORAGE_KEY, statusOf, titleStats, titleStatus, statsFor, formatStatus} from './model.js';

const app=document.getElementById('app');
const SPOILER_NOTES={
 'daredevil':'Season 2: The Hand takes Elektra’s body after her apparent death.',
 'avengers-endgame':'Tony Stark sacrifices himself to defeat Thanos.',
 'spider-man-no-way-home':'The world forgets Peter Parker after Doctor Strange’s final spell.'
};
if(typeof checkPackage!=='function' || app.dataset.catalog!=='tier-a') {
 app.textContent='Open a complete, verified Watchroom build. Keep this browser’s data.';
 throw Error('Incompatible page.');
}
try{
 await verifyCatalog();
 verifyReaders();
}catch(error){
 app.textContent='Incompatible catalog or backup reader. Keep this browser’s data and reload before editing.';
 throw error;
}
const recovery=document.documentElement.dataset.mode==='recovery'||new URLSearchParams(location.search).get('recovery')==='1';
let storage=await inspect(),channel,lockManager;
try{lockManager=navigator.locks;}catch{/* read-only */}
try{channel=new BroadcastChannel('watchroom-history-revision');}catch{/* always reread */}
function reason(v){
 if(v.problem)return v.problem+(v.backups.active?' Showing verified expanded history.':v.backups.legacy?' Showing the earlier copy only.':' No verified history to display. Counts are placeholders.');
 if(recovery&&!v.db)return v.backups.legacy?'Recovery mode. Only the earlier copy is available. Keep any complete expanded backup.':'No saved history found here. Keep existing backups and check the original browser and address.';
 return v.blocked||(recovery?'Recovery mode. Saving is paused. Keep this browser’s data and check your downloads.':
  v.mode==='promote'?'Catalog update available. Review in Settings before saving.':v.mode==='copy'?'Earlier history found. Review in Settings before saving.':
  v.mode==='review'?'An earlier version changed this history. Review both copies in Settings before saving.':'');
}
let storageProblem=reason(storage),state=storage.state;
let sawExpanded=!!storage.db;
let undoTransaction=null,lastWatchFeedback='';
function install(view){
 sawExpanded=sawExpanded||!!view.db;
 storage=view;state=view.state;storageProblem=reason(view);
 if(sawExpanded&&!view.db&&!view.problem){
  storageProblem='Expanded history disappeared. Reopen and check your complete backup before saving.';
  storage={...view,blocked:storageProblem};
 }
 undoTransaction=null;lastWatchFeedback='';
}
function revision(){return storage.db?.head.seal;}
async function persist(next,kind='edit',live=()=>true,operation){
 if(recovery||storage.problem||storage.blocked)throw new StaleWriteError(storageProblem);
 const before=storage;
 const latest=await commit(before,next,kind,()=>storage===before&&live(),operation);
 install(latest);
 try{channel?.postMessage(latest.db.head.revision);}catch{/* hint only */}
 if(storageProblem){
  uiGeneration++;render();
  throw new StaleWriteError('Expanded save committed. Review the other history before editing again.');
 }
}
async function snapshot(){
 const before=storage;
 await refresh(before);
 if(before!==storage || before.problem)throw new StaleWriteError('Recheck this history before continuing.');
 return state;
}
let focusReturn=null;
let uiGeneration=0;
const ui={view:recovery?'settings':pageFromHash(location.hash),sessionRoute:null,catalog:false,hideWatched:false,filters:emptyFilters(),filtersOpen:false,selected:null,details:false,expanded:new Set(),advanced:new Set()};
function selectedRoute() {
 const id=ui.sessionRoute || preferredRoute(state);
 return routesFor(state).find(r=>r.id===id);
}
function activeFilters() {
 return ui.catalog?ui.filters:{...ui.filters,collection:'all'};
}
function visibleRows() {
 if(ui.view==='my-list') return visibleFavorites(state,ui.hideWatched).map(id=>titleRow(BY_ID.get(id)));
 return filterRows(state,baseRows(selectedRoute(),ui.catalog),activeFilters());
}
function rowOrder(index,len) {return ui.view==='my-list'?{first:index===0,last:index===len-1}:null;}
function rowsHTML(rows,recommendedId=null) {return rows.map((r,i)=>listRow(state,r,ui,!!undoTransaction,rowOrder(i,rows.length),recommendedId)).join('');}
function listCaption(count) {
 const route=selectedRoute();
 return `<h2 tabindex="-1">${e(ui.catalog?'Full catalog':route.name)}</h2><span data-result-count>${countLabel(count,ui.catalog?'title':'stop')}</span>`;
}
function noResults() {
 if(ui.view==='my-list')return state.favorites.length?'All saved titles are hidden. Turn off Hide watched to see them.':'Your list is empty. Save a title using its bookmark.';
 if(ui.catalog && ui.filters.collection==='one-shots')return 'No matches in Marvel One-Shots.';
 return ui.catalog||selectedRoute().steps.length?'No entries match your search or filters.':'Your route is empty. Save titles from the full catalog.';
}
function emptyActions(route) {
 if(!ui.catalog&&!route.steps.length)return '<button class="plain-link" data-action="browse-all">Browse full catalog</button>';
 const f=activeFilters(), actions=[];
 if(f.hide && filterRows(state,baseRows(route,ui.catalog),{...f,hide:false}).length)
  actions.push('<button class="plain-link" data-action="show-watched">Show watched</button>');
 if(f.collection!=='all')actions.push('<button class="plain-link" data-action="all-collections">All collections</button>');
 if(!ui.catalog && f.search.trim())actions.push('<button class="plain-link" data-action="search-all">Search full catalog</button>');
 return actions.join(' ')+' <button class="plain-link" data-action="clear-filters">Clear filters</button>';
}
function results(route=selectedRoute(),selection=recommend(state,route)) {
 const rows=visibleRows(),recommendedId=recommendedRowId(selection.unit,ui.catalog);
 return `<div class="list-caption">${listCaption(rows.length)}</div><div class="watch-rows">${rowsHTML(rows,recommendedId)}</div>
 <div class="empty" ${rows.length?'hidden':''}>${e(noResults())} ${rows.length?'':emptyActions(route)}</div>
 ${!ui.catalog?`<details class="about-route" data-disclosure="about-route"><summary>About this order</summary><p>${e(selectedRoute().description)}</p></details>`:''}`;
}
function toggleRow(target) {
 uiGeneration++;
 const rowNode=target.closest('.watch-row');
 const title=BY_ID.get(target.dataset.id);
 const n=Number(target.dataset.season);
 const rowKey=rowNode.dataset.row;
 const key=n?title.id+':s'+n:rowKey;
 const opened=!ui.expanded.has(key);
 if(opened)ui.expanded.add(key);else ui.expanded.delete(key);
 target.setAttribute('aria-expanded',String(opened));
 const body=n?rowNode.querySelector('[data-sub-body="'+n+'"]'):rowNode.querySelector('.row-body');
 const row=visibleRows().find(r=>r.id===rowKey);
 if(n)body.innerHTML=opened?seasonBlock(state,title,title.seasons.find(s=>s.number===n),{inline:true,advanced:ui.advanced.has(key),undo:!!undoTransaction}):'';
 else body.innerHTML=rowBody(state,row,ui,!!undoTransaction);
 body.classList.toggle('editor-enter',opened);
 applyAccess(body);
}
function toggleInlineEditor(control) {
 uiGeneration++;
 const title=BY_ID.get(control.dataset.id),n=Number(control.dataset.season),key=title.id+':s'+n;
 const opened=!ui.advanced.has(key);
 if(opened)ui.advanced.add(key);else ui.advanced.delete(key);
 const row=control.closest('.season-row'), parent=row.parentNode;
 const pos=controlPosition(control),offset=control.getBoundingClientRect().top;
 row.outerHTML=seasonBlock(state,title,title.seasons.find(s=>s.number===n),{inline:true,advanced:opened,undo:!!undoTransaction});
 applyAccess(parent);restoreControl(pos);
 const button=parent.querySelector('[data-action="inline-advanced"][data-season="'+n+'"]');
 if(button)window.scrollBy({top:button.getBoundingClientRect().top-offset,behavior:'instant'});
}
function updateJumpNotice() {
 const notice=app.querySelector('[data-jump-notice]');
 if(!notice)return;
 notice.hidden=!!app.querySelector('.watch-row.recommended');
 if(!notice.hidden){
  const route=selectedRoute(),{unit}=recommend(state,route);
  const row=baseRows(route,ui.catalog).find(r=>r.id===recommendedRowId(unit,ui.catalog));
  if(row)notice.querySelector('[data-blockers]').textContent=hiddenReason(blockingFilters(state,row,activeFilters()));
 }
}
function hiddenReason(blocked){
 const labels={collection:'Collection',search:'Search',kind:'Content type',scope:'Importance',hide:'Hide watched',watch:'Viewing status',continuity:'Continuity'};
 return 'Hidden by '+blocked.map(k=>labels[k]).join(', ')+'.';
}
function jumpTo(reveal=false) {
 const route=selectedRoute(), {unit}=recommend(state,route);
 if(!unit)return;
 const rowId=recommendedRowId(unit,ui.catalog);
 const row=baseRows(route,ui.catalog).find(r=>r.id===rowId);
 if(!row)return;
 const blocked=blockingFilters(state,row,activeFilters());
 if(blocked.length && !reveal){
  const notice=app.querySelector('[data-jump-notice]');
  const why=hiddenReason(blocked);
  notice.querySelector('[data-blockers]').textContent=why;
  notice.hidden=false;
  notice.querySelector('button').focus({preventScroll:true});
  announce(why);
  return;
 }
 const defaults=emptyFilters();
 for(const key of blocked)ui.filters[key]=defaults[key];
 if(unit.season){
  ui.expanded.add(row.id);
  ui.expanded.add(unit.titleId+':s'+unit.season);
 }
 uiGeneration++;
 render();
 const el=app.querySelector('.watch-row.recommended');
 const destination=el?.querySelector('.ep-button[data-id="'+CSS.escape(unit.id)+'"]')||el?.querySelector('.row-title');
 if(destination){destination.focus({preventScroll:true});destination.scrollIntoView({block:'center',behavior:'instant'});}
}

function guide() {
 return !state.settings.onboardingDismissed && !Object.keys(state.progress).length ?
 `<details class="guide" data-disclosure="guide"><summary>New to tracking?</summary><p>Unknown means you haven’t recorded a status. Mark anything you’ve already seen. Your preferred route guides recommendations. Progress stays in this browser. A JSON backup moves it between devices.</p><button class="button secondary" data-action="dismiss-guide">Dismiss guide</button></details>`:'';
}
function watchlist() {
 const route=selectedRoute(),selection=recommend(state,route);
 return `<div id="overview">${routeSummary(state,route)}</div><div id="recommendation">${nextSection(state,route,selection)}</div>
 <div class="feedback-line"><span data-watch-feedback>${e(lastWatchFeedback)}</span>${undoButton()}</div>
 <div id="guide-slot">${guide()}</div>${listTools(routesFor(state),route,ui,!!storageProblem)}<div id="results">${results(route,selection)}</div>`;
}
function listPage() {
 const rows=visibleRows(),desc=listDescription(state,routesFor(state).at(-1));
 return `<h1 tabindex="-1">My List</h1><div class="my-list-heading"><p data-list-summary>${e(desc)}</p>
 <label class="switch"><input type="checkbox" data-action="hide-watched" ${ui.hideWatched?'checked':''}> Hide watched</label></div>
 <div class="feedback-line"><span data-watch-feedback>${e(lastWatchFeedback)}</span>${undoButton()}</div>
 <div id="results"><div class="watch-rows">${rowsHTML(rows)}</div>
 <div class="empty" ${rows.length?'hidden':''}>${e(noResults())} <button class="plain-link" data-action="browse-all">Browse full catalog</button></div></div>`;
}
function refreshMyListSummary() {
 const summary=app.querySelector('[data-list-summary]');
 if(summary)summary.textContent=listDescription(state,routesFor(state).at(-1));
}

function shell(content) {
 return frame(ui.view,content,{modal:ui.selected?detailsDialog():'',spoilers:state.settings.spoilers,problem:storageProblem});
}

function detailsDialog() {
 const t=BY_ID.get(ui.selected);return dialog(state,t,{advanced:ui.details,undo:!!undoTransaction,plot:SPOILER_NOTES[t.id]});
}
const motionAllowed = window.matchMedia('(prefers-reduced-motion: no-preference)');
let closingOverlay;
function announce(message) {
 const live=app.querySelector('[data-episode-announcement]') || document.getElementById('announcements');
 live.textContent=message;
}
function toast(message) {
 let notice = document.querySelector('.toast');
 if (!notice) {
  notice = document.createElement('div');
  notice.className = 'toast';
  notice.setAttribute('aria-hidden','true');
  document.body.append(notice);
 }
 announce(message);
 notice.textContent = message;
 clearTimeout(toast.timer);
 toast.timer = setTimeout(()=>notice.remove(),3800);
}

// Data attributes identify controls across renders. The index distinguishes
// repeated launchers for the same title on a route or dashboard.
function controlPosition(el) {
 if (!el || !app.contains(el)) return null;
 const attrs = [...el.attributes].filter(a=>a.name.startsWith('data-'));
 if (!attrs.length) return null;
 const selector = el.localName + attrs.map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join('');
 return {selector,index:[...app.querySelectorAll(selector)].indexOf(el)};
}
function restoreControl(position) {
 if (!position) return;
 app.querySelectorAll(position.selector)[position.index]?.focus({preventScroll:true});
}
function applyAccess(root) {
 if(!storageProblem)return;
 const selectors=[...savingClicks].map(name=>'[data-action="'+name+'"]');
 selectors.push('[data-action="import"]','[data-action="unit-status"]','[data-setting]');
 if(ui.view==='settings')selectors.push('[data-action="preferred-route"]');
 if(storage.problem||(recovery&&!storage.db&&!storage.backups.legacy))selectors.push('[data-action="export"]');
 root.querySelectorAll(selectors.join(',')).forEach(n=>{n.disabled=true;});
}
function applyTheme(theme) {
 document.documentElement.dataset.theme=theme;
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.content=theme==='dark'?'#0d0e12':'#f7f5f2';
}
function render() {
 const focus = controlPosition(document.activeElement);
 applyTheme(state.settings.theme);
 document.body.style.overflow = ui.selected ? 'hidden' : '';
 const openDetails=[...app.querySelectorAll('details[data-disclosure][open]')].map(el=>el.dataset.disclosure);
 const content = ({watchlist,'my-list':listPage,stats:()=>statistics(state,selectedRoute()),settings:()=>settingsPage(state,routesFor(state),preferredRoute(state),!motionAllowed.matches)})[ui.view]();
 const message=storageProblem && ui.view!=='settings'?'<button class="button secondary review-shortcut" data-action="nav" data-value="settings">Review history</button>':'';
 app.innerHTML = shell(message+content);
 if(ui.view==='settings'){
  app.querySelector('h1').insertAdjacentHTML('afterend',historyPanel(storage,recovery));
  mountHistory(app,storage,{save:confirmHistory,exportSnapshot,toast});
 }
 updateJumpNotice();
 for(const name of openDetails){const el=app.querySelector('details[data-disclosure="'+CSS.escape(name)+'"]');if(el)el.open=true;}
 applyAccess(app);
 if(ui.view==='settings')mountReviews(app,{
  snapshot,queueWrite,commit:commitRestore,download:downloadBackup,toast,
  copyRequired:storage.mode==='copy',readOnly:!!(recovery||storage.problem||storage.blocked||['review','promote'].includes(storage.mode))
 });
 restoreControl(focus);
}
function refreshDialog() {
 const panel = app.querySelector('.dialog');
 const offset = panel.scrollTop;
 const focus = controlPosition(document.activeElement);
 const meter = panel.querySelector('.progress-fill');
 const oldFraction = meter && getComputedStyle(meter).getPropertyValue('--fraction');
 panel.parentElement.outerHTML = detailsDialog();
 const next = app.querySelector('.dialog');
 applyAccess(next);
 next.scrollTop = offset;
 restoreControl(focus);
 if (!next.contains(document.activeElement)) next.querySelector('[data-action="close"]').focus({preventScroll:true});
 const fill = next.querySelector('.progress-fill');
 if (fill && oldFraction && oldFraction !== fill.style.getPropertyValue('--fraction')) {
  fill.style.setProperty('--previous',oldFraction);
  fill.classList.add('meter-changed');
 }
}
function updateSeasonBlock(container,title,n,ids) {
 const seasonIds=episodeUnits(title,n),s=statsFor(state,seasonIds);
 for(const id of ids) {
  const i=seasonIds.indexOf(id);if(i<0)continue;
  const status=statusOf(state,id), tag='[data-id="'+CSS.escape(id)+'"]';
  const b=container.querySelector('.ep-button'+tag);
  if(b){
   b.className='ep-button '+status;b.title=formatStatus(status);b.setAttribute('aria-label',episodeLabel(n,i+1,status));
   const symbol=b.querySelector('.state-symbol');symbol.textContent=episodeSymbol(status);symbol.classList.add('status-changed');
  }
  const select=container.querySelector('select'+tag);if(select)select.value=status;
 }
 container.querySelector('[data-season-summary]').textContent=seasonSummary(s);
 const next=nextInRow(state,title,n),button=container.querySelector('[data-action="season-next"]');
 button.setAttribute('aria-disabled',String(!next));
 button.setAttribute('aria-label',nextEpisodeLabel(next,n));
 container.querySelector('[data-action="season-watched"]').setAttribute('aria-disabled',String(s.watched===s.total));
 container.querySelector('[data-action="season-unknown"]').setAttribute('aria-disabled',String(s.unknown===s.total));
}
function refreshEpisode(id,message) {
 const panel=app.querySelector('.dialog'),title=BY_ID.get(ui.selected),status=statusOf(state,id);
 if(id===ARCHIVED_EPISODE) {
  const archived=panel.querySelector('select[data-id="'+CSS.escape(id)+'"]');
  if(archived)archived.value=status;
 } else {
  const n=Number(id.split(':s').at(-1).split(':')[0]);
  updateSeasonBlock(panel.querySelector('[data-season-number="'+n+'"]'),title,n,[id]);
  const s=titleStats(state,title),meter=panel.querySelector('[role="meter"]'),overall=titleStatus(state,title);
  meter.setAttribute('aria-valuenow',s.watched);meter.setAttribute('aria-label',s.watched+' of '+countLabel(s.total,'unit')+' watched');
  meter.firstElementChild.style.setProperty('--fraction',s.watched/s.total);
  panel.querySelector('[data-series-summary]').textContent=seriesSummary(s);
  const chip=panel.querySelector('.route-meta .chip:last-child');chip.textContent=formatStatus(overall);chip.className='chip '+rating(overall);
 }
 panel.querySelector('[data-episode-announcement]').textContent=message;
}
function updateRow(el,row,ids) {
 const title=BY_ID.get(row.titleId),info=describeRow(state,row);
 el.classList.toggle('completed',info.complete);
 el.querySelector('[data-row-meta]').textContent=info.meta;
 const b=el.querySelector('.row-check');
 if(b){
  b.classList.toggle('done',info.complete);b.setAttribute('aria-disabled',String(!info.available));b.title=info.label;b.setAttribute('aria-label',info.label);
  if(info.next)b.dataset.unit=info.next;else delete b.dataset.unit;
  b.firstElementChild.innerHTML=info.symbol;
 }
 for(const panel of el.querySelectorAll('[data-season-number]')){
  const n=Number(panel.dataset.seasonNumber);
  if(ids.some(id=>id.startsWith(title.id+':s'+n+':')))updateSeasonBlock(panel,title,n,ids);
 }
 for(const button of el.querySelectorAll('[data-action="expand-season"]')){
  const n=Number(button.dataset.season);
  button.querySelector('[data-sub-summary]').textContent=seasonSummary(statsFor(state,episodeUnits(title,n)));
 }
}
function refreshListProgress(ids) {
 const container=app.querySelector('.watch-rows');if(!container)return render();
 const rows=visibleRows(), existing=new Map([...container.children].map(node=>[node.dataset.row,node]));
 const route=selectedRoute(),selection=ui.view==='watchlist'?recommend(state,route):null;
 const recommendedId=recommendedRowId(selection?.unit,ui.catalog);
 const focused=document.activeElement, oldRow=focused.closest?.('.watch-row');
 const oldIndex=oldRow?[...container.children].indexOf(oldRow):-1;
 const affected=new Set(ids.map(id=>id.split(':')[0]));
 rows.forEach((row,i)=>{
  let node=existing.get(row.id);existing.delete(row.id);
  if(!node){
   const tpl=document.createElement('template');tpl.innerHTML=listRow(state,row,ui,!!undoTransaction,rowOrder(i,rows.length),recommendedId);node=tpl.content.firstElementChild;
  }else if(affected.has(row.titleId))updateRow(node,row,ids);
  const recommended=row.id===recommendedId;
  if(node.classList.contains('recommended')!==recommended){
   node.classList.toggle('recommended',recommended);
   const marker=node.querySelector('.row-marker'),button=node.querySelector('.row-title');
   marker.hidden=!recommended;
   if(recommended)button.setAttribute('aria-describedby',marker.id);else button.removeAttribute('aria-describedby');
  }
  if(container.children[i]!==node)container.insertBefore(node,container.children[i]||null);
  if(ui.view==='my-list'){
   node.querySelector('[data-action="move-up"]').setAttribute('aria-disabled',String(i===0));
   node.querySelector('[data-action="move-down"]').setAttribute('aria-disabled',String(i===rows.length-1));
  }
 });
 for(const node of existing.values())node.remove();
 const empty=app.querySelector('#results .empty');
 if(empty){empty.hidden=!!rows.length;if(!rows.length){
  if(ui.view==='watchlist')empty.innerHTML=e(noResults())+' '+emptyActions(route);
  else empty.firstChild.textContent=noResults()+' ';
 }}
 if(ui.view==='watchlist') {
  app.querySelector('#overview').innerHTML=routeSummary(state,route);
  app.querySelector('#recommendation').innerHTML=nextSection(state,route,selection);
  updateJumpNotice();
  app.querySelector('.list-caption').innerHTML=listCaption(rows.length);
 }else refreshMyListSummary();
 if(oldIndex>=0 && !focused.isConnected) {
  (container.children[Math.min(oldIndex,rows.length-1)]?.querySelector('.row-title')||app.querySelector('[data-action="hide-watched"],[data-action="watch-hide"]'))?.focus({preventScroll:true});
 }else if(focused.isConnected && oldRow && document.activeElement!==focused)focused.focus({preventScroll:true});
 const feedback=app.querySelector('[data-watch-feedback]');if(feedback)feedback.textContent=lastWatchFeedback;
 const slot=app.querySelector('#guide-slot');if(slot && !!slot.firstElementChild!==(!state.settings.onboardingDismissed && !Object.keys(state.progress).length))slot.innerHTML=guide();
}

function undoButton() {return undoMarkup(!!undoTransaction);}
function syncUndo() {
 for (const control of app.querySelectorAll('[data-action="undo"]')) control.setAttribute('aria-disabled',String(!undoTransaction));
}
async function update(fn,message) {
 try {
  await persist(fn(state));
  if (ui.selected) refreshDialog(); else render();
  if (message) toast(message);
 } catch(err) {
  if (ui.selected) refreshDialog(); else render();
  checkLater=true;toast(err.message);
 }
}
function presentWatch(ids,message) {
 const id=ids[0],title=BY_ID.get(id.split(':')[0]);
 lastWatchFeedback=message || (id.includes(':s')?displayName(title)+' · S'+id.split(':s')[1].replace(':e',' E'):displayName(title)) +', '+formatStatus(statusOf(state,id))+'.';
 if (ui.selected && ids.length===1 && BY_ID.get(ui.selected).kind==='series' && ids[0].startsWith(ui.selected+':')) {
  refreshEpisode(ids[0],lastWatchFeedback);
 } else {
  if(ui.selected)refreshDialog();else if(ui.view==='watchlist'||ui.view==='my-list')refreshListProgress(ids);else render();
  announce(lastWatchFeedback);
 }
 syncUndo();
}
async function changeWatch(ids,status,message) {
 try {
  const change=editWatch(state,ids,status);
  if (!change.undo) return;
  await persist(change.next);
  undoTransaction={...change.undo,revision:revision()};
  presentWatch(ids,message);
 } catch(err) {
  if (err instanceof StaleWriteError){undoTransaction=null;checkLater=true;}
  if (ui.selected) refreshDialog(); else render();
  syncUndo();toast(err.message);
 }
}
async function undoLast() {
 if (!undoTransaction) return;
 try {
  if(undoTransaction.revision!==revision())throw new StaleWriteError('Undo is stale.');
  const ids=undoTransaction.records.map(r=>r.id);
  const next=undoWatch(state,undoTransaction);
  await persist(next);
  undoTransaction=null;
  presentWatch(ids,'Last watch edit undone.');
 } catch(err) {
  if (err instanceof StaleWriteError){undoTransaction=null;checkLater=true;}
  syncUndo();toast(err.message);
 }
}
let checkLater=false;
async function checkExternal(){
 if(pendingWrites){checkLater=true;return;}
 const prior=storage;
 const latest=await inspect();
 if(pendingWrites){checkLater=true;return;}
 if(storage!==prior||unchanged(prior,latest))return;
 const top=app.querySelector('.dialog')?.scrollTop;
 install(latest);uiGeneration++;render();
 if(ui.selected)app.querySelector('.dialog').scrollTop=top||0;
 announce(storageProblem||'History refreshed. Review again before saving.');
}
window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY||event.key===null)checkExternal();});
for(const name of ['focus','pageshow'])window.addEventListener(name,checkExternal);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkExternal();});
if(channel)channel.onmessage=checkExternal;
async function setTheme(theme) {
 try {
  await persist({...state,settings:{...state.settings,theme}});
  syncUndo();applyTheme(theme);
  const checkbox = app.querySelector('[data-setting="light"]');
  if (checkbox) checkbox.checked = theme==='light';
 } catch(err) { checkLater=true;render(); toast(err.message); }
}
function nav(view,push=true) {
 uiGeneration++;
 if(push && view!==ui.view) history.pushState(null,'','#'+view);
 ui.view=view; ui.selected=null; ui.details=false;
 window.scrollTo({top:0,behavior:'instant'});
 render();
 app.querySelector('main').classList.add('view-enter');
 const heading=app.querySelector('h1');
 heading.tabIndex=-1;
 heading.focus({preventScroll:true});
}
function openTitle(id,launcher,unit) {
 if (!BY_ID.has(id)) return;
 uiGeneration++;
 closingOverlay?.remove();
 focusReturn=controlPosition(launcher);
 ui.selected=id; ui.details=!!unit && BY_ID.get(id).kind==='series';
 render();
 app.querySelector('.overlay').classList.add('panel-enter');
 const episode=unit && app.querySelector('.dialog select[data-id="'+CSS.escape(unit)+'"]');
 if (episode) episode.focus(); else app.querySelector('.dialog .icon-button').focus({preventScroll:true});
}
function closeDialog() {
 const overlay=app.querySelector('.overlay');
 if (!overlay) return;
 uiGeneration++;
 ui.selected=null; ui.details=false;
 if (motionAllowed.matches) {
  closingOverlay=overlay;
  overlay.inert=true;
  overlay.setAttribute('aria-hidden','true');
  overlay.className='overlay panel-exit';
  document.body.append(overlay);
  const remove=()=>overlay.remove();
  overlay.addEventListener('animationend',remove,{once:true});
  setTimeout(remove,220);
 }
 render();
 restoreControl(focusReturn);
 if (!app.contains(document.activeElement) && ui.view==='watchlist' && focusReturn?.selector.includes('open-unit')) {
  (app.querySelector('#recommendation .next-actions [data-action="open-unit"]') || app.querySelector('#next-heading'))?.focus({preventScroll:true});
 }
 if (!app.contains(document.activeElement)) {
  [...app.querySelectorAll('[aria-current="page"]')].find(el => el.getClientRects().length)?.focus({preventScroll:true});
 }
 focusReturn=null;
}
function toggleEditors() {
 uiGeneration++;
 const panel=app.querySelector('.dialog');
 const button=panel.querySelector('[data-action="detail-toggle"]');
 const before=button.getBoundingClientRect().top;
 ui.details=!ui.details;
 if (!panel.querySelector('.episode-editor')) refreshDialog();
 const current=app.querySelector('.dialog');
 for (const editor of current.querySelectorAll('.episode-editor')) {
  editor.inert=!ui.details;
  editor.classList.toggle('collapsed',!ui.details);
  editor.classList.toggle('editor-enter',ui.details);
 }
 const toggle=current.querySelector('[data-action="detail-toggle"]');
 toggle.setAttribute('aria-expanded',String(ui.details));
 toggle.textContent=ui.details?'Hide detailed episode statuses':'Edit individual episode statuses';
 if (ui.details) {
  const first=current.querySelector('.episode-editor select');
  first?.focus();
 } else {
  toggle.focus({preventScroll:true});
  current.scrollTop+=toggle.getBoundingClientRect().top-before;
 }
}
function downloadBackup(data,filename,target='current') {
 const url=URL.createObjectURL(new Blob([portable(data,target)],{type:'application/json'}));
 const link=document.createElement('a');
 link.href=url;link.download=filename;document.body.append(link);
 try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
async function exportSnapshot(which){
 try{
  const before=storage;
  await refresh(before);
  if(before!==storage)throw new StaleWriteError('Review the latest copy.');
  const data=which?before.backups[which]:before.state;
  if(!data||(!which&&(before.problem||(recovery&&!before.db&&!before.backups.legacy))))throw Error('No verified history available.');
  downloadBackup(data,'watchroom-'+(which||'complete')+'-'+new Date().toISOString().slice(0,10)+'.json');
  toast('Download requested. Check Downloads and verify the file before relying on it.');
 }catch(err){toast(err.message);checkExternal();}
}
function confirmHistory(next,kind,live,proof){
 const before=storage,operation=crypto.randomUUID();
 return queueWrite(async()=>{
  if(before!==storage||!live())return;
  if(proof&&!await proof())throw Error('Starting files changed. Review again.');
  await persist(next,kind,live,operation);
  uiGeneration++;render();
  app.querySelector('h1')?.focus();
  toast(kind==='promote'?'Catalog updated.':kind==='copy'?'History copied. The earlier version keeps its own history.':'Review saved. The earlier copy is unchanged.');
 }).catch(e=>{toast(e.message);checkExternal();});
}
async function commitRestore(next,mode,live){
 const hadUndo=!!undoTransaction;
 await persist(next,mode,live);
 uiGeneration++;render();
 app.querySelector('[data-review="import"]')?.focus();
 toast((mode==='merge'?'Backup merged.':'Backup restored.')+(hadUndo?' Previous Undo cleared.':''));
}
let pendingWrites=0;
function queueWrite(operation) {
 pendingWrites++;app.setAttribute('aria-busy','true');
 let acquired=false;
 return withWriteLock(lockManager,()=>{acquired=true;return operation();}).catch(error=>{
  if(!acquired){pauseForLock();checkLater=true;}
  throw error;
 }).finally(()=>{
  if (!--pendingWrites){
   app.removeAttribute('aria-busy');
   if(checkLater){checkLater=false;checkExternal();}
  }
 });
}
function guardedControl(control,operation) {
 const position=controlPosition(control),generation=uiGeneration;
 return queueWrite(()=>{
  if(generation!==uiGeneration)return;
  const live=app.contains(control)?control:position && app.querySelectorAll(position.selector)[position.index];
  if(live && !live.disabled && !live.closest('[inert]') && live.getAttribute('aria-disabled')!=='true')return operation(live);
 }).catch(err=>toast(err.message));
}
function watchIntent(action,id,control) {
 if(action==='watch-next')return {id,status:'watched',hero:true};
 if(action==='season-next')return {id:nextInRow(state,BY_ID.get(id),Number(control.dataset.season))?.id,status:'watched'};
 if(action==='episode-toggle'||action==='row-watch'){
  if(action==='row-watch'&&BY_ID.get(id).kind==='series')return {id:control.dataset.unit,status:'watched'};
  return {id,status:statusOf(state,id)==='watched'?'unknown':'watched'};
 }
 return null;
}

const savingClicks=new Set(['row-watch','dismiss-guide','undo','watch-next','season-next','episode-toggle','season-watched','season-unknown','favorite','remove-favorite','move-up','move-down','theme']);
document.addEventListener('click',evt=>{
 const target=evt.target.closest('[data-action]');if(!target)return;
 if (target.getAttribute('aria-disabled')==='true') return;
 if (target.matches('a[href]')) {if(evt.ctrlKey||evt.metaKey||evt.shiftKey||evt.altKey)return;evt.preventDefault();}
 const action=target.dataset.action,id=target.dataset.id,value=target.dataset.value;
 if(action==='close-backdrop'&&evt.target!==target)return;
 if(action==='season-unknown' && !window.confirm('Reset season '+target.dataset.season+' to Unknown? This changes every recorded episode in this season.'))return;
 if (savingClicks.has(action)) {
  const intent=watchIntent(action,id,target), undoAtClick=undoTransaction, wasFavorite=state.favorites.includes(id);
  return guardedControl(target,async live=>{
   if(intent){
    if(intent.id)await changeWatch([intent.id],intent.status);
    if(intent.hero)(app.querySelector('[data-action="watch-next"]')||app.querySelector('#next-heading'))?.focus({preventScroll:true});
    return;
   }
   if(action==='undo'&&undoAtClick!==undoTransaction)return;
   if(action==='favorite'&&state.favorites.includes(id)!==wasFavorite)return;
   return handleClick(action,id,value,live);
  });
 }
 handleClick(action,id,value,target);
});
async function handleClick(action,id,value,target) {
 if(action==='skip'){app.querySelector('main')?.focus();return;}
 if(action==='nav')return nav(value);
 if(action==='show-watched'||action==='all-collections'){
  if(action==='show-watched')ui.filters.hide=false;else ui.filters.collection='all';
  uiGeneration++;render();app.querySelector(action==='show-watched'?'[data-action="watch-hide"]':'[data-filter="collection"]')?.focus();
  announceResults();return;
 }
 if(action==='search-all'||action==='browse-all'){
  ui.catalog=true;
  if(action==='search-all')ui.filters={...emptyFilters(),search:ui.filters.search};
  else ui.filters={...emptyFilters(),collection:ui.filters.collection};
  nav('watchlist');app.querySelector('#library-search')?.focus();return;}
 if(action==='scope-route'||action==='catalog'){uiGeneration++;ui.catalog=action==='catalog';render();return;}
 if(action==='filters'){ui.filtersOpen=!ui.filtersOpen;render();return;}
 if(action==='clear-filters'){
  const fromEmpty=!!target.closest('.empty');uiGeneration++;ui.filters=emptyFilters();render();
  if(fromEmpty)app.querySelector('#library-search')?.focus({preventScroll:true});
  return;
 }
 if(action==='jump'||action==='reveal-entry')return jumpTo(action==='reveal-entry');
 if(action==='expand-row'||action==='expand-season')return toggleRow(target);
 if(action==='inline-advanced')return toggleInlineEditor(target);
 if(action==='theme')return setTheme(state.settings.theme==='dark'?'light':'dark');
 if(action==='open-unit')return openTitle(id,target,target.dataset.unit);
 if(action==='open')return openTitle(id,target);
 if(action==='close'||action==='close-backdrop')return closeDialog();
 if(action==='move-up'||action==='move-down'){
  const next=moveFavorite(state,id,action==='move-up'?-1:1,ui.hideWatched);
  if(next!==state)await update(()=>next,displayName(BY_ID.get(id))+' moved '+(action==='move-up'?'up.':'down.'));
  return;
 }
 if(action==='remove-favorite'){
  const visible=visibleFavorites(state,ui.hideWatched),index=visible.indexOf(id);
  await update(s=>({...s,favorites:s.favorites.filter(key=>key!==id)}),'Removed from My List.');
  const controls=app.querySelectorAll('[data-action="remove-favorite"]');
  (controls[Math.min(index,controls.length-1)]||app.querySelector('[data-action="hide-watched"]'))?.focus({preventScroll:true});
  return;
 }
 if(action==='favorite'){
  const row=target.closest('.watch-row');
  const index=row?[...row.parentNode.children].indexOf(row):-1;
  await update(s=>({...s,favorites:s.favorites.includes(id)?s.favorites.filter(x=>x!==id):[...s.favorites,id]}),state.favorites.includes(id)?'Removed from My List.':'Added to My List.');
  if(index>=0 && !app.contains(document.activeElement)){
   const rows=app.querySelectorAll('.watch-row');(rows[Math.min(index,rows.length-1)]?.querySelector('.row-save')||app.querySelector('#library-search'))?.focus({preventScroll:true});
  }
  return;
 }
 if(action==='dismiss-guide'){
  await update(s=>({...s,settings:{...s.settings,onboardingDismissed:true}}),'Getting-started guide dismissed.');
  app.querySelector('#library-search')?.focus({preventScroll:true});return;
 }
 if(action==='undo')return undoLast();
 if(action==='season-watched'||action==='season-unknown'){
  const season=Number(target.dataset.season),reset=action==='season-unknown';
  return changeWatch(episodeUnits(BY_ID.get(id),season),reset?'unknown':'watched',BY_ID.get(id).title+' · Season '+season+(reset?' reset to Unknown.':' marked watched.'));
 }
 if(action==='detail-toggle')return toggleEditors();
 if(action==='export')return exportSnapshot();
}
document.addEventListener('change',evt=>{
 const control=evt.target;
 if(control.dataset.action==='preferred-route' && storageProblem && ui.view==='watchlist'){ui.sessionRoute=control.value;ui.catalog=false;render();return;}
 if(control.dataset.setting || ['unit-status','preferred-route'].includes(control.dataset.action)) {
  const value=control.value,checked=control.checked;
  return guardedControl(control,live=>handleChange(live,value,checked));
 }
 handleChange(control);
});
function handleChange(control,value=control.value,checked=control.checked){
 if(control.dataset.action==='hide-watched'){uiGeneration++;ui.hideWatched=control.checked;render();return;}
 if(control.dataset.action==='preferred-route'){const chosen=value;uiGeneration++;ui.catalog=false;ui.sessionRoute=null;return update(s=>({...s,settings:{...s.settings,preferredRoute:chosen}}),'Preferred route updated.');}
 if(control.dataset.action==='watch-hide'){uiGeneration++;ui.filters.hide=control.checked;render();announceResults();return;}
 if(control.dataset.filter && control.dataset.filter!=='search'){uiGeneration++;ui.filters[control.dataset.filter]=control.value;render();app.querySelector('#results')?.classList.add('results-enter');announceResults();return;}
 if(control.dataset.setting==='spoilers'){return update(s=>({...s,settings:{...s.settings,spoilers:!checked}}));}
 if(control.dataset.setting==='light'){return setTheme(checked?'light':'dark');}
 if(control.dataset.action==='unit-status')return changeWatch([control.dataset.id],value);
}
function announceResults() {
 const count=app.querySelector('[data-result-count]');
 if(count)announce((activeFilters().collection==='one-shots'?'Marvel One-Shots, ':'')+count.textContent);
}
document.addEventListener('input',evt=>{
 if(evt.target.dataset.filter!=='search')return;
 uiGeneration++;ui.filters.search=evt.target.value;
 const resultsNode=app.querySelector('#results'),previous=resultsNode.querySelector('[data-result-count]').textContent;
 resultsNode.innerHTML=results();applyAccess(resultsNode);updateJumpNotice();
 const count=resultsNode.querySelector('[data-result-count]').textContent;
 if(count!==previous)announceResults();
});
document.addEventListener('keydown',evt=>{
 if(evt.repeat && (evt.key==='Enter'||evt.key===' ') && evt.target.closest('[data-action="watch-next"],[data-action="row-watch"],[data-action="season-next"],[data-action="episode-toggle"]')){evt.preventDefault();return;}
 if(evt.key==='Escape'&&ui.selected){closeDialog();return;}
 if(evt.key==='Tab'&&ui.selected){const modal=document.querySelector('.dialog');const focusables=[...modal.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),summary,a[href]')].filter(x=>x.getClientRects().length && !x.closest('[inert]') && (!x.closest('details:not([open])') || x.matches('summary')));if(focusables.length){const first=focusables[0],last=focusables.at(-1);if(evt.shiftKey&&document.activeElement===first){evt.preventDefault();last.focus();}else if(!evt.shiftKey&&document.activeElement===last){evt.preventDefault();first.focus();}}return;}

});
motionAllowed.addEventListener?.('change',()=>{const n=app.querySelector('[data-motion]');if(n)n.textContent='Motion follows your device · '+(motionAllowed.matches?'Standard':'Reduced');});
window.addEventListener('popstate',()=>nav(pageFromHash(location.hash),false));
render();
