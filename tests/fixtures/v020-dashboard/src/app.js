import {compatibleCopy} from './compatibility.js';
import {openStorage, editWatch, undoWatch, withWriteLock, StaleWriteError} from './transactions.js';
import {preferredRoute, routesFor, recommend, routeUnits, scopeIds, scopeStats, visibleFavorites, moveFavorite} from './viewing.js';
import { CATALOG, BY_ID, CONTENT_SOURCES, episodeUnits, ARCHIVED_EPISODE, CATALOG_REVIEWED } from './library-catalog.js';
import { STORAGE_KEY, statusOf, titleStats, titleStatus, statsFor, formatStatus, validateBackup, mergeBackup, backupJSON } from './model.js';

const app=document.getElementById('app');
const reviewedLabel=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(CATALOG_REVIEWED+'T00:00:00Z'));
const SPOILER_NOTES={
 'daredevil':'Season 2: The Hand takes Elektra’s body after her apparent death.',
 'avengers-endgame':'Tony Stark sacrifices himself to defeat Thanos.',
 'spider-man-no-way-home':'The world forgets Peter Parker after Doctor Strange’s final spell.'
};
const storage=openStorage(()=>window.localStorage);
const lockManager=navigator.locks;
const storageProblem=storage.problem || (!lockManager?'Editing needs a browser with cross-tab locking. You can still read and export your history.':'');
let state=storage.state;
let undoTransaction=null;
let lastWatchFeedback='';
function persist(next) {storage.write(next);state=next;}
let focusReturn=null;
let ui={view:'dashboard',route:preferredRoute(state),hideWatched:false,search:'',kind:'all',continuity:'all',watch:'all',sort:'release',scope:'all',selected:null,details:false,showSpoiler:false,toast:''};
function e(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function palette(id){const themes=[['#401920','#902337','#1a101d'],['#101d36','#32578a','#131426'],['#322327','#7a4837','#16141e'],['#13322f','#2f7868','#111921'],['#251d42','#544388','#161328'],['#4a2720','#a46331','#201716']];let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;const p=themes[h%themes.length];return `linear-gradient(135deg,${p[0]},${p[1]} 64%,${p[2]})`;}
function cover(title,small=false){return `<div class="${small?'mini-cover':'poster'}" style="--poster-bg:${palette(title.id)};background:${palette(title.id)}" aria-hidden="true">${small?e(title.title.charAt(0)):`<span class="poster-letters">${e(title.title.replace(/[^\p{L}\p{N}]/gu,'').slice(0,2).toUpperCase())}</span><span class="poster-title">${e(title.title)}</span>${title.upcoming?'<span class="flag">Upcoming</span>':''}`}</div>`;}
const continuityLabels={'mcu-shorts':'Optional MCU shorts',mcu:'Main MCU',defenders:'Defenders', 'mcu-multiverse':'MCU multiverse',legacy:'Legacy film', 'legacy-tv':'Legacy TV · continuity debated',alternate:'Alternate universe'};
const kindLabels={movie:'Movie',series:'Series',special:'Special'};
function rating(s){return s==='watched'?'green':s==='watching'?'gold':s==='paused'?'red':'';}
function badge(text,type=''){return `<span class="chip ${type}">${e(text)}</span>`;}
function percent(s){return s.total?Math.round(100*s.watched/s.total):0;}
function progressBar(s,cls=''){return `<div class="progress ${cls}" role="meter" aria-label="${s.watched} of ${s.total} units watched" aria-valuemin="0" aria-valuemax="${s.total}" aria-valuenow="${s.watched}"><div class="progress-fill" style="--fraction:${s.total?s.watched/s.total:0}"></div></div>`;}
function titleMeta(t){return [t.year,kindLabels[t.kind],t.kind==='series'?t.seasons.length+' season'+(t.seasons.length>1?'s':''):t.runtime?`${t.runtime} min`:null].filter(Boolean).join(' · ');}
const NAV=[['dashboard','⌂','Dashboard'],['library','▦','Content library'],['routes','⤳','Watch routes'],['data','⛁','Backup & settings']];
function navItems(mobile=false){return NAV.map(([id,icon,label])=>`<button type="button" class="${mobile?'':'nav-item'} ${ui.view===id?'active':''}" data-action="nav" data-value="${id}" ${ui.view===id?'aria-current="page"':''}><span aria-hidden="true" class="${mobile?'':'nav-icon'}">${icon}</span>${mobile?`<span>${id==='library'?'Library':id==='routes'?'Routes':id==='data'?'Data':'Home'}</span>`:`<span>${label}</span>`}</button>`).join('');}
function shell(content){return `<div class="app-shell" ${ui.selected?'inert':''}><aside class="sidebar"><div class="logo"><div class="logo-emblem">W</div><div class="logo-copy"><strong>WATCHROOM</strong><small>MARVEL TRACKER</small></div></div><div><div class="side-label">Your watch space</div><nav class="nav-list" aria-label="Main navigation">${navItems()}</nav></div><div class="side-bottom"><b><i class="online-dot"></i> Private-first MVP</b><p>On-device viewing history. No account, no tracking pixels, no external services.</p></div></aside><main class="main"><div class="main-inner"><header class="topbar"><div class="breadcrumbs">THE WATCHROOM <span aria-hidden="true">/</span> <strong>${e(({dashboard:'Dashboard',library:'Content library',routes:'Watch routes',data:'Backup & settings'})[ui.view])}</strong></div><div class="top-actions"><span class="tiny-pill">SPOILER SHIELD ${state.settings.spoilers?'OFF':'ON'}</span><button type="button" class="tiny-pill" data-action="theme" aria-label="Toggle color theme">${state.settings.theme==='dark'?'☀ Light':'☾ Dark'}</button><div class="avatar" aria-hidden="true">ME</div></div></header>${storageProblem?`<div class="notice error" role="alert">${e(storageProblem)}</div>`:''}<div class="view-content">${content}</div><footer class="footer">THE WATCHROOM — Independent, unofficial fan-built tracking tool. Marvel titles and trademarks belong to their respective owners. No official affiliation. Catalog reviewed <time datetime="${CATALOG_REVIEWED}">${reviewedLabel}</time>.<br>Viewing history is saved in this browser. Export a JSON backup to keep a copy.</footer></div></main></div><nav ${ui.selected?'inert':''} class="mobile-nav" aria-label="Mobile navigation">${navItems(true)}</nav>${ui.selected?detailsDialog():''}`;}
function stepStats(step){const t=BY_ID.get(step.titleId);return step.season?statsFor(state,episodeUnits(t,step.season)):titleStats(state,t);}
function stepName(step){const t=BY_ID.get(step.titleId);return `${t.title}${step.season?` · Season ${step.season}`:''}`;}
function unitLabel(unit) {
 const title = BY_ID.get(unit.titleId).title;
 return unit.season ? title+' · S'+unit.season+' E'+unit.id.split(':e').at(-1) : title;
}
const nextCopy = {
 fresh:'Choose a starting point or record what you have already seen.',
 resume:'You marked this entry In progress.',
 continuation:'Based on recorded watches in this season.',
 next:'The next eligible entry in your route order.',
 unconfirmed:'This is the first eligible entry in route order.',
 empty:'Add a title from the Library to start your list.',
 upcoming:'Your saved stops are scheduled for a future release.',
 complete:'Every released entry in this route is marked Watched.',
 paused:'Your remaining viewing is paused. Open its details to resume when you choose.'
};
const emptyHeading = {empty:'Your list is empty',upcoming:'Awaiting release',complete:'Route complete',paused:'Viewing is paused'};
function nextPanel(route) {
 const result = recommend(state,route), unit = result.unit;
 const status = unit?.status === 'unknown' ? 'Viewing history unconfirmed' : unit ? formatStatus(unit.status) : '';
 return `<section class="hero next-panel" aria-labelledby="next-heading"><div class="hero-body">
 <p class="eyebrow">${result.kind==='resume'?'Continue watching':'Next up'} · ${e(route.name)}</p>
 <h2 id="next-heading" tabindex="-1">${e(unit?unitLabel(unit):emptyHeading[result.kind])}</h2>
 <p>${e(nextCopy[result.kind])}${unit && result.kind!=='resume'?' <strong>'+e(status)+'.</strong>':''}</p>
 <div class="buttons">${unit?`<button class="button primary" data-action="open-unit" data-id="${e(unit.titleId)}" data-unit="${e(unit.id)}">${unit.season?'Episode details':'Title details'}</button>
 <button class="button ghost" data-action="watch-next" data-id="${e(unit.id)}" aria-label="Mark ${e(unitLabel(unit))} watched">Mark watched</button>`:
 `<button class="button ghost" data-action="${result.kind==='empty'?'nav':'nav-route'}" data-value="${result.kind==='empty'?'library':e(route.id)}">${result.kind==='empty'?'Browse library':'View route'}</button>`}</div>
 ${result.earlier?`<p class="earlier-gap">Earlier in this route · <button class="inline-link" data-action="open-unit" data-id="${e(result.earlier.titleId)}" data-unit="${e(result.earlier.id)}">${e(unitLabel(result.earlier))}</button> (${e(formatStatus(result.earlier.status))})</p>`:''}
 </div><div class="hero-mark" aria-hidden="true">W</div></section>`;
}
function dashboard(){
 const routes=routesFor(state), route=routes.find(r=>r.id===preferredRoute(state));
 return `<section class="header-block dashboard-intro"><div><h1 class="page-title">Watch dashboard</h1></div>
 <label class="preferred-label">Preferred route<select class="field" data-action="preferred-route">${opts(routes.map(r=>[r.id,r.name]),route.id)}</select></label></section>
 ${nextPanel(route)}<div class="dashboard-undo"><span class="micro" data-watch-feedback>${e(lastWatchFeedback)}</span>${undoButton()}</div>
 ${!state.settings.onboardingDismissed && !Object.keys(state.progress).length?onboarding():''}<div data-dashboard-stats>${dashboardStats(route)}</div>
 <div class="buttons"><button class="button secondary" data-action="nav-route" data-value="${route.id}">View ${e(route.name)}</button>
 <button class="text-button" data-action="nav" data-value="library">Browse library</button></div>`;
}
function onboarding() {
 return `<aside class="notice onboarding" aria-label="Getting started"><div><strong>Record what you already know</strong><p>Unknown means you haven’t recorded a watch status. You can mark anything you’ve seen. Your preferred route guides Next up.</p><p>Progress stays in this browser. Use a JSON backup to take your history to another device.</p></div><button class="button secondary" data-action="dismiss-guide">Dismiss</button></aside>`;
}
function dashboardStats(route) {
 const scopes=[
  ['Released core',scopeStats(state,scopeIds('core'))],
  ['Full released catalog',scopeStats(state,scopeIds('all'))],
  [route.name,scopeStats(state,routeUnits(route).map(u=>u.id))]
 ];
 const metric=(value,count,total)=>value===null?'No released entries':`<strong>${value}%</strong> <small>(${count}/${total})</small>`;
 return `<section class="surface stats-surface" aria-labelledby="statistics-heading"><h2 id="statistics-heading" tabindex="-1">Viewing statistics</h2>
 <p class="micro">Completion counts watched entries. History coverage counts every entry with a recorded status.</p>
 ${scopes.map(([label,s])=>`<div class="scope-stat"><h3>${e(label)}</h3><span>Watched ${metric(s.completion,s.watched,s.total)}</span><span>Recorded ${metric(s.coverage,s.recorded,s.total)}</span></div>`).join('')}
 <details class="status-breakdown"><summary>Watch statuses by scope</summary>${scopes.map(([label,s])=>`<h3>${e(label)}</h3><dl>${[['Watched',s.watched],['In progress',s.watching],['Paused',s.paused],['Not started',s.notStarted],['Unknown',s.unknown]].map(([k,n])=>`<div><dt>${k}</dt><dd>${n}</dd></div>`).join('')}</dl>`).join('')}</details></section>`;
}
function personalList(stats) {
 const visible=visibleFavorites(state,ui.hideWatched);
 const titleCount=state.favorites.length;
 const summary = !titleCount?'Your list is empty.':!stats.total?'Upcoming titles only.':stats.watched===stats.total?'All released entries watched.':stats.watched?'Partially watched.':'No confirmed watches yet.';
 return `<div class="list-heading"><p>${summary} ${titleCount?titleCount+' saved '+(titleCount===1?'title.':'titles.'):''}</p>
 <label class="switch"><input type="checkbox" data-action="hide-watched" ${ui.hideWatched?'checked':''}> Hide watched</label></div>
 ${visible.map((id,index)=>{
  const t=BY_ID.get(id), s=titleStats(state,t);
  return `<article class="saved-title"><div class="saved-info">${cover(t,true)}<div><h3>${e(t.title)}</h3><p class="micro">${t.upcoming?'Upcoming':s.watched+'/'+s.total+' watched · '+s.unknown+' Unknown'}</p></div></div>
  <div class="buttons"><button class="button secondary" data-action="open" data-id="${id}">Details</button>
  <button class="button secondary" data-action="move-up" data-id="${id}" aria-label="Move ${e(t.title)} up" aria-disabled="${index===0}">Move up</button>
  <button class="button secondary" data-action="move-down" data-id="${id}" aria-label="Move ${e(t.title)} down" aria-disabled="${index===visible.length-1}">Move down</button>
  <button class="text-button" data-action="remove-favorite" data-id="${id}" aria-label="Remove ${e(t.title)} from My List">Remove</button></div></article>`;
 }).join('')}
 ${!visible.length?`<div class="empty"><b>${titleCount?'All saved titles are hidden.':'Save titles from their details.'}</b>${titleCount?'Turn off Hide watched to see them again.':'<button class="button secondary" data-action="nav" data-value="library">Browse library</button>'}</div>`:''}`;
}

function card(t){const s=titleStats(state,t);const status=titleStatus(state,t);return `<article class="card" role="button" tabindex="0" data-action="open" data-id="${t.id}" aria-label="Open ${e(t.title)} details">${cover(t)}<div class="card-body"><div class="card-meta"><span>${e(t.year)}</span><span>·</span><span>${kindLabels[t.kind]}</span><span>·</span><span>${t.kind==='series'?`${t.seasons.length} season${t.seasons.length>1?'s':''}`:t.runtime?`${t.runtime} min`:'Runtime pending'}</span></div><h3 class="card-title">${e(t.title)}</h3><div class="card-footer">${badge(t.upcoming?'Upcoming':formatStatus(status),rating(status))}<span class="micro">${e(continuityLabels[t.continuity].replace(' · continuity debated',''))}</span></div>${t.kind==='series'?progressBar(s):''}</div></article>`;}
function filteredCatalog(){let arr=CATALOG.filter(t=>{
 if(ui.kind!=='all'&&t.kind!==ui.kind)return false;
 if(ui.continuity!=='all'&&t.continuity!==ui.continuity)return false;
 if(ui.scope==='core'&&t.optional)return false;
 if(ui.scope==='optional'&&!t.optional)return false;
 if(ui.watch!=='all'&&titleStatus(state,t)!==ui.watch)return false;
 if(ui.search&&!`${t.title} ${t.year} ${continuityLabels[t.continuity]}`.toLowerCase().includes(ui.search.toLowerCase()))return false;
 return true;});
 if(ui.sort==='title')arr.sort((a,b)=>a.title.localeCompare(b.title));
 if(ui.sort==='latest')arr.sort((a,b)=>b.release.localeCompare(a.release)||a.title.localeCompare(b.title));
 if(ui.sort==='progress')arr.sort((a,b)=>percent(titleStats(state,b))-percent(titleStats(state,a))||a.title.localeCompare(b.title));
 if(ui.sort==='release')arr.sort((a,b)=>a.release.localeCompare(b.release)||a.title.localeCompare(b.title));
 return arr;}
function opts(values,selected){return values.map(([value,label])=>`<option value="${e(value)}" ${value===selected?'selected':''}>${e(label)}</option>`).join('');}
function library(){const arr=filteredCatalog();return `<section class="header-block"><p class="eyebrow">The archives</p><h1 class="page-title">Content library</h1><p class="subline">Movies, specials and TV series. Some legacy and animated titles are listed separately from the main MCU continuity.</p></section><section class="toolbar" aria-label="Library filters"><div class="search-wrap"><input id="library-search" class="field search" type="search" placeholder="Search titles, years, universes…" aria-label="Search content" value="${e(ui.search)}" data-filter="search" /></div><select class="field filter" aria-label="Content type" data-filter="kind">${opts([['all','All formats'],['movie','Movies'],['series','TV series'],['special','Specials']],ui.kind)}</select><select class="field filter" aria-label="Continuity" data-filter="continuity">${opts([['all','All continuities'],['mcu','Main MCU'],['mcu-shorts','Optional MCU shorts'],['defenders','Defenders'],['mcu-multiverse','MCU multiverse'],['alternate','Alternate universes'],['legacy','Legacy films'],['legacy-tv','Legacy TV']],ui.continuity)}</select><select class="field filter" aria-label="Viewing status" data-filter="watch">${opts([['all','All statuses'],['unknown','Unknown'],['not-started','Not started'],['watching','In progress'],['paused','Paused'],['watched','Watched']],ui.watch)}</select><select class="field filter" aria-label="Importance" data-filter="scope">${opts([['all','Core + optional'],['core','Essential / core'],['optional','Optional only']],ui.scope)}</select><select class="field filter" aria-label="Sort by" data-filter="sort">${opts([['release','Oldest release'],['latest','Newest release'],['title','Title A–Z'],['progress','Most progress']],ui.sort)}</select></section><div class="section-head"><div><h2>${arr.length} titles</h2><p>Original decorative card art is used in place of unlicensed poster files.</p></div></div>${arr.length?`<div class="card-grid">${arr.map(card).join('')}</div>`:`<div class="empty"><b>No matching titles.</b>Try clearing some filters. Your saved progress is unaffected.</div>`}`;}
function stepStatus(stats) {
 if (stats.watched===stats.total) return 'Completed';
 if (stats.watching) return 'In progress';
 if (stats.paused) return stats.watched?'Partial · paused':'Paused';
 if (stats.watched) return 'Partial';
 if (stats.notStarted===stats.total) return 'Not started';
 return stats.notStarted?'Some history recorded':'Unconfirmed';
}
function routeView(){const routes=routesFor(state);const route=routes.find(r=>r.id===ui.route)||routes[0];const steps=route.steps;const st=scopeStats(state,routeUnits(route).map(u=>u.id));const suggestion=recommend(state,route);const next=suggestion.unit;
 return `<section class="header-block"><p class="eyebrow">Choose your path</p><h1 class="page-title">Watch routes</h1><p class="subline">A movie or episode marked watched here will show as watched everywhere. No route-specific duplicates.</p></section><div class="route-tabs" role="group" aria-label="Viewing routes">${routes.map(r=>`<button class="route-tab ${ui.route===r.id?'active':''}" data-action="route" data-value="${r.id}" ${ui.route===r.id?'aria-pressed="true"':'aria-pressed="false"'}>${e(r.name)}</button>`).join('')}</div><div class="route-layout"><section><div class="surface" style="margin-bottom:15px"><p class="eyebrow">${e(route.eyebrow)}</p><h2 style="margin:0 0 9px;letter-spacing:-.03em">${e(route.name)}</h2><p class="subline">${e(route.description)}</p></div>${route.id==='my-list'?personalList(st):steps.length?steps.map((step,i)=>{const t=BY_ID.get(step.titleId);const s=stepStats(step);const done=s.watched===s.total;return `<div class="route-step"><div class="step-index">${String(i+1).padStart(2,'0')}</div><div class="step-main"><strong>${e(stepName(step))}</strong><small>${e(step.release.slice(0,4))} · ${t.upcoming?`Scheduled U.S. release ${e(step.release)}`:`${s.watched}/${s.total} watched · ${s.unknown} unknown`}</small></div><div class="step-right">${badge(t.upcoming?'Upcoming':stepStatus(s),done?'green':s.watched?'gold':'')}<button class="button secondary" data-action="open" data-id="${t.id}">${step.season?'Episodes':'Details'}</button></div></div>`}).join(''):`<div class="empty"><b>Your list is empty.</b>Open any title in the library and choose “Add to My List.”</div>`}</section><aside class="surface sticky-note"><div class="note-heading">Route progress</div><div class="note-value">${st.watched}<span class="muted" style="font-size:16px;font-weight:500"> / ${st.total}</span></div>${st.total?progressBar(st,'big-progress'):''}<p class="note-body">${st.unknown} released entries have unknown history. Upcoming stops are excluded from this total.</p><hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><div class="note-heading">Next up</div><p style="font-size:13px;font-weight:700">${next?e(unitLabel(next))+' · '+e(formatStatus(next.status)):e(emptyHeading[suggestion.kind])}</p>${next?`<button class="button primary" data-action="open-unit" data-id="${next.titleId}" data-unit="${next.id}">Open details</button>`:''}</aside></div>`;}
function dataView(){return `<section class="header-block"><p class="eyebrow">Keep your history yours</p><h1 class="page-title">Backup & settings</h1><p class="subline">Your watch data stays in this browser. Export regularly to move it between devices or protect against cleared site storage.</p></section><div class="notice"><strong>Local-only storage</strong> — Browser storage is tied to this site’s origin and browser profile. Clearing site data or changing devices can erase it. A JSON backup can restore your history in another browser.</div><div class="backup-grid"><section class="backup-card"><p class="eyebrow">01 / Create a backup</p><h2>Export your progress</h2><p>Download a structured JSON file containing statuses, favorites and preferences. No account or external connection required.</p><button class="button primary" data-action="export">↓ Export JSON backup</button><details class="legacy-copy"><summary>Copy for v0.1.3</summary><p>Export and keep your complete backup first. Select that file below to create a separate v0.1.3 copy. The copy omits progress and favorites for the two new titles, the preferred route and the welcome preference. Your original file and browser history are preserved.</p><label class="micro" for="legacy-file">Complete backup file</label><input class="file-input" id="legacy-file" type="file" accept=".json,application/json"><button class="button secondary" data-action="legacy-copy">Create v0.1.3 copy</button></details></section><section class="backup-card"><p class="eyebrow">02 / Restore a backup</p><h2>Import your progress</h2><p><strong>Replace</strong> restores the file’s history, favorite order and preferences. A file without a preferred route uses MCU Release Order.<br><strong>Merge</strong> keeps local preferences and favorite order, then appends new favorites. Incoming recorded statuses win conflicts, even when older. Other records survive, including where the incoming status is Unknown.</p><label for="import-file" class="micro">Backup file (.json)</label><input class="file-input" id="import-file" type="file" accept=".json,application/json" /><label class="switch" style="font-size:12px"><input id="merge-backup" type="checkbox"/> Merge with existing progress (otherwise replace)</label><button class="button secondary" data-action="import">↑ Validate & import</button></section></div><section class="surface"><div class="section-head" style="margin-top:0"><h2>Preferences</h2></div><div class="setting-row"><span><strong>Spoiler protection</strong><br><small class="muted">Keep revealed plot notes hidden by default. Recommendations are always spoiler-free.</small></span><label class="switch"><input type="checkbox" data-setting="spoilers" ${state.settings.spoilers?'':'checked'} aria-label="Enable spoiler protection"/></label></div><div class="setting-row"><span><strong>Light theme</strong><br><small class="muted">Switch between midnight and daylight interfaces.</small></span><label class="switch"><input type="checkbox" data-setting="light" ${state.settings.theme==='light'?'checked':''} aria-label="Enable light theme"/></label></div></section><section class="surface" style="margin-top:18px"><div class="section-head" style="margin-top:0"><h2>Catalog notes & sources</h2></div><p class="subline">Reviewed ${reviewedLabel}. Dates use original U.S. theatrical openings and U.S. television or streaming premieres. Story order and viewing importance are editorial choices.</p><ul class="source-list">${CONTENT_SOURCES.map(s=>`<li><a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.label)}</a></li>`).join('')}</ul><p class="micro">The app is unofficial, and metadata may change as seasons or release dates are updated.</p></section>`;}
function statusSelect(id,current,label){return `<select class="field" data-action="unit-status" data-id="${e(id)}" aria-label="${e(label)}">${opts([['unknown','Unknown'],['not-started','Not started'],['watching','Currently watching'],['paused','Paused'],['watched','Watched']],current)}</select>`;}
function seriesSummary(stats) {
 return `${stats.watched}/${stats.total} episodes watched · ${stats.unknown} with unknown history.`;
}
function seasonSummary(stats) {
 return `${stats.watched}/${stats.total} watched · ${stats.unknown} unknown`;
}
function episodeSymbol(status) {
 return ({watched:'✓',watching:'◷',paused:'Ⅱ','not-started':'–',unknown:'?'})[status];
}
function episodeLabel(season, episode, status) {
 return `Season ${season} episode ${episode}, ${formatStatus(status)}`;
}
function archivedSlot() {
 return `<details class="notice"><summary>Season 2 episode count and older backups</summary><p>Disney+ lists nine episodes in season 2. Older backups also have a tenth tracking slot. Its status is kept separately from the released episodes.</p><label>Archived slot ${statusSelect(ARCHIVED_EPISODE,statusOf(state,ARCHIVED_EPISODE),'Archived season 2 slot 10 status')}</label></details>`;
}
function detailsDialog(){const t=BY_ID.get(ui.selected);if(!t)return '';const s=titleStats(state,t);const isSaved=state.favorites.includes(t.id);return `<div class="overlay" data-action="close-backdrop"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="detail-title"><div class="dialog-head"><div><div class="eyebrow">${e(kindLabels[t.kind])} / ${e(continuityLabels[t.continuity])}</div><h2 id="detail-title">${e(t.title)}</h2><p class="micro">${e(titleMeta(t))} · ${t.upcoming?'Scheduled U.S. release':t.kind==='movie'?'U.S. theatrical release':'U.S. premiere'} <time datetime="${e(t.release)}">${e(t.release)}</time> ${t.optional?'· Optional':''} ${t.upcoming?'· Announced upcoming':''}</p></div><div class="dialog-tools">${undoButton()}<button class="icon-button" data-action="close" aria-label="Close detail panel">×</button></div></div><div class="dialog-content"><div class="visually-hidden" role="status" aria-atomic="true" data-episode-announcement></div><div class="route-meta">${badge(e(continuityLabels[t.continuity]),'red')}${badge(t.optional?'Optional viewing':'Core / connected')}${badge(t.upcoming?'Upcoming':formatStatus(titleStatus(state,t)),rating(titleStatus(state,t)))}</div><div class="buttons" style="margin:12px 0 17px"><button class="button secondary" data-action="favorite" data-id="${t.id}">${isSaved?'★ Remove from My List':'☆ Add to My List'}</button></div>${t.upcoming?`<div class="notice">This title is listed as announced and not yet released as of the catalog snapshot. Viewing status editing is disabled until the catalog is updated.</div>`:t.kind==='series'?`${progressBar(s)}<p class="micro"><span data-series-summary>${seriesSummary(s)}</span> Tap an episode to toggle its watched state; expand detailed statuses to set Watching, Paused or Not started.</p>${t.id==='x-men-97'?archivedSlot():''}<button class="text-button" data-action="detail-toggle" aria-expanded="${ui.details}">${ui.details?'Hide detailed episode status controls':'Edit individual episode statuses ↓'}</button>${t.seasons.map(season=>{const ids=episodeUnits(t,season.number);const ss=statsFor(state,ids);return `<div class="season-row"><div class="season-head"><div><strong>Season ${season.number} <span class="muted">(${season.year})</span></strong><span class="micro" data-season-summary>${seasonSummary(ss)}</span></div><div class="small-actions"><button class="button secondary" data-action="season-next" data-id="${t.id}" data-season="${season.number}" aria-label="Mark next episode watched in season ${season.number}" aria-disabled="${!nextSeasonUnit(t,season.number)}">Mark next episode watched</button><button class="button secondary" data-action="season-watched" aria-label="Mark season ${season.number} watched" data-id="${t.id}" data-season="${season.number}" aria-disabled="${ss.watched===ss.total}">Mark season watched</button><button class="button secondary" data-action="season-unknown" aria-label="Reset season ${season.number} to Unknown" data-id="${t.id}" data-season="${season.number}" aria-disabled="${ss.unknown===ss.total}">Reset to unknown</button></div></div><div class="episode-grid">${ids.map((id,i)=>{let current=statusOf(state,id);return `<button type="button" class="ep-button ${current}" data-action="episode-toggle" data-id="${id}" aria-label="${episodeLabel(season.number,i+1,current)}" title="${formatStatus(current)}">E${String(i+1).padStart(2,'0')} <span class="state-symbol" aria-hidden="true">${episodeSymbol(current)}</span></button>`}).join('')}</div>${ui.details?`<div class="episode-editor">${ids.map((id,i)=>`<div class="episode-select-wrap"><small>Episode ${i+1}</small>${statusSelect(id,statusOf(state,id),`Season ${season.number} Episode ${i+1} status`)}</div>`).join('')}</div>`:''}</div>`}).join('')}`:`<div class="setting-row"><span><strong>My viewing status</strong><br><small class="muted">Unknown does not mean not watched.</small></span>${statusSelect(t.id,statusOf(state,t.id),'Movie or special watch status')}</div>`}${SPOILER_NOTES[t.id]?`<div style="margin-top:18px" class="notice"><strong>Plot notes ${state.settings.spoilers?'(visible)':'(locked)'}</strong><p class="micro" style="margin-bottom:0">${state.settings.spoilers?e(SPOILER_NOTES[t.id]):'Spoiler shield is active. Enable plot notes in Backup & settings to reveal them.'}</p></div>`:''}</div></section></div>`;}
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
function render() {
 const focus = controlPosition(document.activeElement);
 document.documentElement.dataset.theme = state.settings.theme;
 document.body.style.overflow = ui.selected ? 'hidden' : '';
 const content = ({dashboard,library,routes:routeView,data:dataView})[ui.view]();
 app.innerHTML = shell(content);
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
 next.scrollTop = offset;
 restoreControl(focus);
 if (!next.contains(document.activeElement)) next.querySelector('[data-action="close"]').focus({preventScroll:true});
 const fill = next.querySelector('.progress-fill');
 if (fill && oldFraction && oldFraction !== fill.style.getPropertyValue('--fraction')) {
  fill.style.setProperty('--previous',oldFraction);
  fill.classList.add('meter-changed');
 }
}
function refreshEpisode(id, message) {
 const panel = app.querySelector('.dialog');
 const status = statusOf(state,id);
 const announcement = panel.querySelector('[data-episode-announcement]');
 if (id === ARCHIVED_EPISODE) {
  const archived = panel.querySelector('select[data-id="'+CSS.escape(id)+'"]');
  if (archived) archived.value=status;
  announcement.textContent = message || 'Archived slot, ' + formatStatus(status);
  return;
 }
 const button = panel.querySelector('.ep-button[data-id="' + CSS.escape(id) + '"]');
 const row = button.closest('.season-row');
 const title = BY_ID.get(ui.selected);
 const season = Number(row.querySelector('[data-season]').dataset.season);
 const episode = Number(id.slice(id.lastIndexOf(':e')+2));
 const label = episodeLabel(season, episode, status);
 const symbol = button.querySelector('.state-symbol');
 button.className = 'ep-button ' + status;
 button.setAttribute('aria-label', label);
 button.title = formatStatus(status);
 symbol.textContent = episodeSymbol(status);
 symbol.classList.add('status-changed');
 const select = row.querySelector('select[data-id="' + CSS.escape(id) + '"]');
 if (select) select.value = status;
 const seasonStats = statsFor(state, episodeUnits(title, season));
 row.querySelector('[data-action="season-next"]').setAttribute('aria-disabled',String(!nextSeasonUnit(title,season)));
 row.querySelector('[data-season-summary]').textContent = seasonSummary(seasonStats);
 row.querySelector('[data-action="season-watched"]').setAttribute('aria-disabled',String(seasonStats.watched === seasonStats.total));
 row.querySelector('[data-action="season-unknown"]').setAttribute('aria-disabled',String(seasonStats.unknown === seasonStats.total));
 const stats = titleStats(state, title);
 const meter = panel.querySelector('[role="meter"]');
 meter.setAttribute('aria-valuenow', stats.watched);
 meter.setAttribute('aria-label', `${stats.watched} of ${stats.total} units watched`);
 meter.firstElementChild.style.setProperty('--fraction', stats.watched / stats.total);
 panel.querySelector('[data-series-summary]').textContent = seriesSummary(stats);
 const statusChip = panel.querySelector('.route-meta .chip:last-child');
 const overall = titleStatus(state,title);
 statusChip.textContent = formatStatus(overall);
 statusChip.className = 'chip ' + rating(overall);
 announcement.textContent = message || label;
}
app.addEventListener('animationend', event => {
 if (event.animationName === 'confirm-state') event.target.classList.remove('status-changed');
});
function undoButton() {
 return '<button type="button" class="button secondary undo-control" data-action="undo" aria-label="Undo last watch edit" aria-disabled="'+!undoTransaction+'">Undo</button>';
}
function syncUndo() {
 for (const control of app.querySelectorAll('[data-action="undo"]')) control.setAttribute('aria-disabled',String(!undoTransaction));
}
function nextSeasonUnit(title,season) {
 const step={id:title.id+':s'+season,titleId:title.id,season};
 return recommend(state,{steps:[step]}).unit?.id;
}
function update(fn,message) {
 try {
  persist(fn(state));
  if (ui.selected) refreshDialog(); else render();
  if (message) toast(message);
 } catch(err) {
  if (ui.selected) refreshDialog(); else render();
  toast(err.message);
 }
}
function presentWatch(ids,message) {
 lastWatchFeedback=message || 'Watch status saved.';
 if (ui.selected && ids.length===1 && BY_ID.get(ui.selected).kind==='series' && ids[0].startsWith(ui.selected+':')) {
  refreshEpisode(ids[0],message);
 } else {
  if (ui.selected) refreshDialog(); else render();
  announce(lastWatchFeedback);
 }
 syncUndo();
}
function changeWatch(ids,status,message) {
 try {
  const change=editWatch(state,ids,status);
  if (!change.undo) return;
  persist(change.next);
  undoTransaction=change.undo;
  presentWatch(ids,message);
 } catch(err) {
  if (err instanceof StaleWriteError) undoTransaction=null;
  if (ui.selected) refreshDialog(); else render();
  syncUndo();toast(err.message);
 }
}
function undoLast() {
 if (!undoTransaction) return;
 try {
  const ids=undoTransaction.records.map(r=>r.id);
  const next=undoWatch(state,undoTransaction);
  persist(next);
  undoTransaction=null;
  presentWatch(ids,'Last watch edit undone.');
 } catch(err) {
  if (err instanceof StaleWriteError) undoTransaction=null;
  syncUndo();toast(err.message);
 }
}
window.addEventListener('storage',event=>{
 if (event.key!==STORAGE_KEY && event.key!==null) return;
 const hadUndo=!!undoTransaction;
 undoTransaction=null;syncUndo();
 toast('Saved history changed in another tab. Reload before editing.'+(hadUndo?' Undo is no longer available.':''));
});
function setTheme(theme) {
 try {
  persist({...state,settings:{...state.settings,theme}});
  document.documentElement.dataset.theme = theme;
  app.querySelector('[data-action="theme"]').textContent = theme==='dark'?'☀ Light':'☾ Dark';
  const checkbox = app.querySelector('[data-setting="light"]');
  if (checkbox) checkbox.checked = theme==='light';
 } catch(err) { render(); toast(err.message); }
}
function nav(view) {
 ui.view=view; ui.selected=null; ui.details=false;
 window.scrollTo({top:0,behavior:'instant'});
 render();
 app.querySelector('.view-content').classList.add('view-enter');
 const heading=app.querySelector('h1');
 heading.tabIndex=-1;
 heading.focus({preventScroll:true});
}
function openTitle(id,launcher,unit) {
 if (!BY_ID.has(id)) return;
 closingOverlay?.remove();
 focusReturn=controlPosition(launcher);
 ui.selected=id; ui.details=false;
 render();
 app.querySelector('.overlay').classList.add('panel-enter');
 const episode=unit && app.querySelector('.ep-button[data-id="'+CSS.escape(unit)+'"]');
 if (episode) episode.focus(); else app.querySelector('.icon-button').focus({preventScroll:true});
}
function closeDialog() {
 const overlay=app.querySelector('.overlay');
 if (!overlay) return;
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
 if (!app.contains(document.activeElement) && ui.view==='dashboard' && focusReturn?.selector.includes('open-unit')) {
  (app.querySelector('[data-action="open-unit"]') || app.querySelector('#next-heading'))?.focus({preventScroll:true});
 }
 if (!app.contains(document.activeElement)) {
  [...app.querySelectorAll('[aria-current="page"]')].find(el => el.getClientRects().length)?.focus({preventScroll:true});
 }
 focusReturn=null;
}
function toggleEditors() {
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
 toggle.textContent=ui.details?'Hide detailed episode status controls':'Edit individual episode statuses ↓';
 if (ui.details) {
  const first=current.querySelector('.episode-editor select');
  first?.focus();
 } else {
  toggle.focus({preventScroll:true});
  current.scrollTop+=toggle.getBoundingClientRect().top-before;
 }
}
function downloadBackup(data,filename) {
 const url=URL.createObjectURL(new Blob([backupJSON(data)],{type:'application/json'}));
 const link=document.createElement('a');
 link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportData() {
 let latest;
 try {latest=storage.snapshot();} catch(err){return toast(err.message);}
 downloadBackup(latest,'mcu-watch-tracker-backup-'+new Date().toISOString().slice(0,10)+'.json');
 toast('Complete JSON backup generated. Keep this file somewhere safe.');
}
function parseFile(text) {
 try {return JSON.parse(text);} catch {throw Error('Malformed JSON. Choose an intact Watchroom backup file.');}
}
async function exportCompatibleCopy() {
 const input=document.getElementById('legacy-file'),file=input.files[0];
 if (!file) return toast('Select the complete backup file you want to keep.');
 if (file.size>2*1024*1024) return toast('Backup exceeds the 2 MB safety limit.');
 try {
  const {backup,removed}=compatibleCopy(parseFile(await file.text()));
  if (!input.isConnected || input.files[0]!==file) return;
  downloadBackup(backup,file.name.replace(/\.json$/i,'')+'-v013-copy.json');
  toast('v0.1.3 copy generated. Omitted '+removed.progress+' newer records and '+removed.favorites+' newer favorites.');
 } catch(err) {toast('Copy rejected: '+err.message);}
}
async function importData() {
 const input = document.getElementById('import-file');
 const file = input.files[0];
 const merge = document.getElementById('merge-backup').checked;
 if (!file) return toast('Select a JSON backup file first.');
 if (file.size > 2*1024*1024) return toast('Backup exceeds the 2 MB safety limit.');
 try {
  const parsed = parseFile(await file.text());
  if (!input.isConnected || input.files[0] !== file || document.getElementById('merge-backup').checked !== merge) return;
  const {state:clean, accepted} = validateBackup(parsed, {forImport:true});
  const action = merge ? 'Merge' : 'Replace';
  const effect = merge ? 'Incoming recorded statuses win even when older. Unknown does not erase an existing record. Other records and your preferences are kept. New favorites are appended.'
                       : 'The file replaces your history, favorite order and preferences. A missing route preference uses MCU Release Order.';
  if (!window.confirm(`${action} your saved history with ${accepted} status records? ${effect}`)) return;
  const hadUndo=!!undoTransaction;
  await queueWrite(()=>{
   if (!input.isConnected || input.files[0]!==file || document.getElementById('merge-backup').checked!==merge) return;
   persist(merge ? mergeBackup(state,clean) : clean);
   undoTransaction=null;lastWatchFeedback='';
   render();
   toast(`Backup ${merge?'merged':'restored'}: ${accepted} records.${hadUndo?' Previous Undo cleared.':''}`);
  });
 } catch(err) { toast('Import rejected: ' + err.message); }
}
let pendingWrites=0;
function queueWrite(operation) {
 pendingWrites++;app.setAttribute('aria-busy','true');
 return withWriteLock(lockManager,operation).finally(()=>{
  if (!--pendingWrites) app.removeAttribute('aria-busy');
 });
}
function guardedControl(control,operation) {
 return queueWrite(()=>{
  if (control.isConnected && !control.closest('[inert]') && control.getAttribute('aria-disabled')!=='true') operation();
 }).catch(err=>toast(err.message));
}
const savingClicks=new Set(['dismiss-guide','undo','watch-next','season-next','episode-toggle','season-watched','season-unknown','favorite','remove-favorite','move-up','move-down','theme']);
document.addEventListener('click',evt=>{
 const target=evt.target.closest('[data-action]');if(!target)return;
 if (target.getAttribute('aria-disabled')==='true') return;
 const action=target.dataset.action,id=target.dataset.id,value=target.dataset.value;
 if(action==='close-backdrop'&&evt.target!==target)return;
 if(action==='season-unknown' && !window.confirm('Reset season '+target.dataset.season+' to Unknown? This changes every recorded episode in this season.'))return;
 if (savingClicks.has(action)) return guardedControl(target,()=>handleClick(action,id,value,target));
 handleClick(action,id,value,target);
});
function handleClick(action,id,value,target) {
 if(action==='nav')return nav(value);
 if(action==='nav-route'){ui.route=value;return nav('routes');}
 if(action==='route'){ui.route=value;return render();}
 if(action==='theme')return setTheme(state.settings.theme==='dark'?'light':'dark');
 if(action==='open-unit')return openTitle(id,target,target.dataset.unit);
 if(action==='watch-next'){
  changeWatch([id],'watched',target.getAttribute('aria-label').replace(/^Mark /,'').replace(/ watched$/,' marked watched.'));
  (app.querySelector('[data-action="watch-next"]')||app.querySelector('#next-heading'))?.focus({preventScroll:true});
  return;
 }
 if(action==='open')return openTitle(id,target);
 if(action==='close'||action==='close-backdrop')return closeDialog();
 if(action==='move-up'||action==='move-down'){
  const next=moveFavorite(state,id,action==='move-up'?-1:1,ui.hideWatched);
  if(next!==state)update(()=>next,BY_ID.get(id).title+' moved '+(action==='move-up'?'up.':'down.'));
  return;
 }
 if(action==='remove-favorite'){
  const visible=visibleFavorites(state,ui.hideWatched),index=visible.indexOf(id);
  update(s=>({...s,favorites:s.favorites.filter(key=>key!==id)}),'Removed from My List.');
  const controls=app.querySelectorAll('[data-action="remove-favorite"]');
  (controls[Math.min(index,controls.length-1)]||app.querySelector('[data-action="hide-watched"]'))?.focus({preventScroll:true});
  return;
 }
 if(action==='favorite')return update(s=>({...s,favorites:s.favorites.includes(id)?s.favorites.filter(x=>x!==id):[...s.favorites,id]}),state.favorites.includes(id)?'Removed from My List.':'Added to My List.');
 if(action==='dismiss-guide'){
  update(s=>({...s,settings:{...s.settings,onboardingDismissed:true}}),'Getting-started guide dismissed.');
  app.querySelector('#statistics-heading')?.focus({preventScroll:true});return;
 }
 if(action==='legacy-copy')return exportCompatibleCopy();
 if(action==='undo')return undoLast();
 if(action==='episode-toggle')return changeWatch([id],statusOf(state,id)==='watched'?'unknown':'watched');
 if(action==='season-next'){
  const unit=nextSeasonUnit(BY_ID.get(id),Number(target.dataset.season));
  if (unit) changeWatch([unit],'watched');
  return;
 }
 if(action==='season-watched'||action==='season-unknown'){
  const season=Number(target.dataset.season),reset=action==='season-unknown';
  return changeWatch(episodeUnits(BY_ID.get(id),season),reset?'unknown':'watched','Season '+season+(reset?' reset to Unknown.':' marked watched.'));
 }
 if(action==='detail-toggle')return toggleEditors();
 if(action==='export')return exportData();
 if(action==='import')return importData();
}
document.addEventListener('change',evt=>{
 const control=evt.target;
 if(control.dataset.setting || ['unit-status','preferred-route'].includes(control.dataset.action)) {
  return guardedControl(control,()=>handleChange(control));
 }
 handleChange(control);
});
function handleChange(control){
 if(control.dataset.action==='hide-watched'){ui.hideWatched=control.checked;render();return;}
 if(control.dataset.action==='preferred-route')return update(s=>({...s,settings:{...s.settings,preferredRoute:control.value}}),'Preferred route updated.');
 if(control.dataset.filter && control.dataset.filter!=='search'){ui[control.dataset.filter]=control.value;render();app.querySelector('.card-grid,.empty')?.classList.add('results-enter');return;}
 if(control.dataset.setting==='spoilers'){return update(s=>({...s,settings:{...s.settings,spoilers:!control.checked}}));}
 if(control.dataset.setting==='light'){return setTheme(control.checked?'light':'dark');}
 if(control.dataset.action==='unit-status')return changeWatch([control.dataset.id],control.value);
}
document.addEventListener('input',evt=>{
 if(evt.target.dataset.filter!=='search')return;
 const el=evt.target,pos=el.selectionStart;ui.search=el.value;render();const fresh=document.getElementById('library-search');if(fresh){fresh.focus();try{fresh.setSelectionRange(pos,pos);}catch(e){}}
});
document.addEventListener('keydown',evt=>{
 if(evt.repeat && (evt.key==='Enter'||evt.key===' ') && evt.target.closest('[data-action="watch-next"],[data-action="season-next"],[data-action="episode-toggle"]')){evt.preventDefault();return;}
 if(evt.key==='Escape'&&ui.selected){closeDialog();return;}
 if(evt.key==='Tab'&&ui.selected){const modal=document.querySelector('.dialog');const focusables=[...modal.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),summary,a[href]')].filter(x=>x.getClientRects().length && !x.closest('[inert]') && (!x.closest('details:not([open])') || x.matches('summary')));if(focusables.length){const first=focusables[0],last=focusables.at(-1);if(evt.shiftKey&&document.activeElement===first){evt.preventDefault();last.focus();}else if(!evt.shiftKey&&document.activeElement===last){evt.preventDefault();first.focus();}}return;}
 if((evt.key==='Enter'||evt.key===' ')&&evt.target.classList?.contains('card')){evt.preventDefault();openTitle(evt.target.dataset.id,evt.target);}
});
render();
// Kept as an explicit non-global API for test harnesses using browser interaction only.
