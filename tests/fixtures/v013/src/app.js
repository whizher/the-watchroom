import { CATALOG, CORE, BY_ID, CONTENT_SOURCES, ALL_UNIT_IDS, getRouteDefinitions, unitsFor, episodeUnits, viewingUnits, ARCHIVED_EPISODE, CATALOG_REVIEWED } from './catalog.js';
import { STORAGE_KEY, EMPTY, STATES, statusOf, setStatus, setSeasonStatus, titleStats, titleStatus, statsFor, formatStatus, validateBackup, mergeBackup, backupJSON } from './model.js';

const app=document.getElementById('app');
const SPOILER_NOTES={
 'daredevil':'Season 2: The Hand takes Elektra’s body after her apparent death.',
 'avengers-endgame':'Tony Stark sacrifices himself to defeat Thanos.',
 'spider-man-no-way-home':'The world forgets Peter Parker after Doctor Strange’s final spell.'
};
let storageProblem='';
let lastStored;
let storageLocked = false;
function readStored() {
 try {
  lastStored = localStorage.getItem(STORAGE_KEY);
  if (lastStored === null) return EMPTY();
  const saved = JSON.parse(lastStored);
  validateBackup(saved);
  if (!Array.isArray(saved.favorites) || saved.favorites.some(id => typeof id !== 'string') ||
      !saved.settings || typeof saved.settings !== 'object' || Array.isArray(saved.settings) ||
      ('theme' in saved.settings && !['dark','light'].includes(saved.settings.theme)) ||
      ('spoilers' in saved.settings && typeof saved.settings.spoilers !== 'boolean')) {
   throw Error('Incomplete local state');
  }
  return saved;
 } catch {
  storageLocked = true;
  storageProblem = 'Saved data could not be read. Local saving is paused to protect your history.';
  return EMPTY();
 }
}
let state=readStored();
let focusReturn=null;
let ui={view:'dashboard',route:'defenders',search:'',kind:'all',continuity:'all',watch:'all',sort:'release',scope:'all',selected:null,details:false,showSpoiler:false,toast:''};
function persist(next) {
 if (storageLocked) throw Error(storageProblem);
 if (localStorage.getItem(STORAGE_KEY) !== lastStored) {
  throw Error('Saved history changed in another tab. Reload before making changes.');
 }
 const serialized = JSON.stringify(next);
 localStorage.setItem(STORAGE_KEY, serialized);
 lastStored = serialized;
 state = next;
}
function e(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function palette(id){const themes=[['#401920','#902337','#1a101d'],['#101d36','#32578a','#131426'],['#322327','#7a4837','#16141e'],['#13322f','#2f7868','#111921'],['#251d42','#544388','#161328'],['#4a2720','#a46331','#201716']];let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;const p=themes[h%themes.length];return `linear-gradient(135deg,${p[0]},${p[1]} 64%,${p[2]})`;}
function cover(title,small=false){return `<div class="${small?'mini-cover':'poster'}" style="--poster-bg:${palette(title.id)};background:${palette(title.id)}" aria-hidden="true">${small?e(title.title.charAt(0)):`<span class="poster-letters">${e(title.title.replace(/[^\p{L}\p{N}]/gu,'').slice(0,2).toUpperCase())}</span><span class="poster-title">${e(title.title)}</span>${title.upcoming?'<span class="flag">Upcoming</span>':''}`}</div>`;}
const continuityLabels={mcu:'Main MCU',defenders:'Defenders', 'mcu-multiverse':'MCU multiverse',legacy:'Legacy film', 'legacy-tv':'Legacy TV · continuity debated',alternate:'Alternate universe'};
const kindLabels={movie:'Movie',series:'Series',special:'Special'};
function rating(s){return s==='watched'?'green':s==='watching'?'gold':s==='paused'?'red':'';}
function badge(text,type=''){return `<span class="chip ${type}">${e(text)}</span>`;}
function percent(s){return s.total?Math.round(100*s.watched/s.total):0;}
function progressBar(s,cls=''){return `<div class="progress ${cls}" role="meter" aria-label="${s.watched} of ${s.total} units watched" aria-valuemin="0" aria-valuemax="${s.total}" aria-valuenow="${s.watched}"><div class="progress-fill" style="--fraction:${s.total?s.watched/s.total:0}"></div></div>`;}
function titleMeta(t){return [t.year,kindLabels[t.kind],t.kind==='series'?t.seasons.length+' season'+(t.seasons.length>1?'s':''):t.runtime?`${t.runtime} min`:null].filter(Boolean).join(' · ');}
const NAV=[['dashboard','⌂','Dashboard'],['library','▦','Content library'],['routes','⤳','Watch routes'],['data','⛁','Backup & settings']];
function navItems(mobile=false){return NAV.map(([id,icon,label])=>`<button type="button" class="${mobile?'':'nav-item'} ${ui.view===id?'active':''}" data-action="nav" data-value="${id}" ${ui.view===id?'aria-current="page"':''}><span aria-hidden="true" class="${mobile?'':'nav-icon'}">${icon}</span>${mobile?`<span>${id==='library'?'Library':id==='routes'?'Routes':id==='data'?'Data':'Home'}</span>`:`<span>${label}</span>`}</button>`).join('');}
function shell(content){return `<div class="app-shell" ${ui.selected?'inert':''}><aside class="sidebar"><div class="logo"><div class="logo-emblem">W</div><div class="logo-copy"><strong>WATCHROOM</strong><small>MARVEL TRACKER</small></div></div><div><div class="side-label">Your watch space</div><nav class="nav-list" aria-label="Main navigation">${navItems()}</nav></div><div class="side-bottom"><b><i class="online-dot"></i> Private-first MVP</b><p>On-device viewing history. No account, no tracking pixels, no external services.</p></div></aside><main class="main"><div class="main-inner"><header class="topbar"><div class="breadcrumbs">THE WATCHROOM <span aria-hidden="true">/</span> <strong>${e(({dashboard:'Dashboard',library:'Content library',routes:'Watch routes',data:'Backup & settings'})[ui.view])}</strong></div><div class="top-actions"><span class="tiny-pill">SPOILER SHIELD ${state.settings.spoilers?'OFF':'ON'}</span><button type="button" class="tiny-pill" data-action="theme" aria-label="Toggle color theme">${state.settings.theme==='dark'?'☀ Light':'☾ Dark'}</button><div class="avatar" aria-hidden="true">ME</div></div></header>${storageProblem?`<div class="notice error" role="alert">${e(storageProblem)}</div>`:''}<div class="view-content">${content}</div><footer class="footer">THE WATCHROOM — Independent, unofficial fan-built tracking tool. Marvel titles and trademarks belong to their respective owners. No official affiliation. Catalog reviewed <time datetime="${CATALOG_REVIEWED}">November 23, 2026</time>.<br>Viewing history is saved in this browser. Export a JSON backup to keep a copy.</footer></div></main></div><nav ${ui.selected?'inert':''} class="mobile-nav" aria-label="Mobile navigation">${navItems(true)}</nav>${ui.selected?detailsDialog():''}`;}
function releasedCoreUnits(){return CORE.filter(t=>!t.upcoming).flatMap(unitsFor);}
function nextInRoute(route){return route.steps.find(step=>{const t=BY_ID.get(step.titleId);return t&&!t.upcoming&&stepStats(step).watched<stepStats(step).total;});}
function stepStats(step){const t=BY_ID.get(step.titleId);return step.season?statsFor(state,episodeUnits(t,step.season)):titleStats(state,t);}
function stepName(step){const t=BY_ID.get(step.titleId);return `${t.title}${step.season?` · Season ${step.season}`:''}`;}
function getProgressTitleCards(){return CATALOG.filter(t=>!t.upcoming && titleStats(state,t).watched>0).sort((a,b)=>titleStats(state,b).watched-titleStats(state,a).watched).slice(0,3);}
function dashboard(){
 const total=statsFor(state,releasedCoreUnits());const confirmed=CATALOG.filter(t=>titleStats(state,t).watched>0).length;
 const active=CATALOG.filter(t=>titleStatus(state,t)==='watching').length;
 const recent=getProgressTitleCards();
 const route=getRouteDefinitions().find(r=>r.id==='defenders');const next=nextInRoute(route);
 return `<section class="header-block"><p class="eyebrow">Your cinematic journey</p><h1 class="page-title">Every universe. One watchlist.</h1><p class="subline">Pick up where you left off, explore a new path, and keep spoilers off the screen.</p></section>
 <section class="hero"><div class="hero-body"><div class="eyebrow">YOUR STREET-LEVEL STORY</div><h2>Explore the<br>Defenders Saga.</h2><p>Follow the street-level shows in viewing order, or open Daredevil to track individual episodes.</p><div class="buttons"><button class="button primary" data-action="nav-route" data-value="defenders">Explore Defenders route <span aria-hidden="true">→</span></button><button class="button ghost" data-action="open" data-id="daredevil">Review Daredevil</button></div></div><div class="hero-mark" aria-hidden="true">DD</div></section>
 <div class="stats-grid"><div class="stat"><div class="stat-head"><span>Confirmed watched</span><span class="stat-icon" aria-hidden="true">◉</span></div><strong>${total.watched}</strong><small>Of ${total.total} released core entries</small></div><div class="stat"><div class="stat-head"><span>Titles with a confirmed watch</span><span class="stat-icon" aria-hidden="true">◫</span></div><strong>${confirmed}</strong><small>Across your library</small></div><div class="stat"><div class="stat-head"><span>In progress</span><span class="stat-icon" aria-hidden="true">◷</span></div><strong>${active}</strong><small>Partially watched titles</small></div><div class="stat"><div class="stat-head"><span>Unknown history</span><span class="stat-icon" aria-hidden="true">?</span></div><strong>${total.unknown}</strong><small>Of ${total.total} released core entries</small></div></div>
 <p class="micro">Core totals include released MCU and Defenders entries. The full catalog has ${ALL_UNIT_IDS.size} tracking entries across all continuities.</p>
 <div class="two-column"><section><div class="section-head"><div><h2>Continue watching</h2><p>Titles with confirmed progress, with the next unknown episodes clearly identified.</p></div><button class="text-button" data-action="nav" data-value="library">View library →</button></div><div class="continue-list">${recent.length?recent.map(t=>{const s=titleStats(state,t);return `<div class="continue-item">${cover(t,true)}<div class="continue-info"><strong>${e(t.title)}</strong><small>${s.watched} / ${s.total} confirmed watched · ${s.unknown} unknown</small>${progressBar(s)}</div><button class="button secondary" data-action="open" data-id="${t.id}">Open</button></div>`;}).join(''):`<div class="empty"><b>No confirmed progress yet.</b>Start marking individual movies or episodes when you’re ready.</div>`}</div></section><section><div class="section-head"><div><h2>Up next in Defenders</h2><p>Suggested route, not a claim you haven't watched it.</p></div></div><div class="surface quick-path"><p class="eyebrow">NEXT UNCONFIRMED STOP</p><strong>${next?e(stepName(next)):'Route fully completed'}</strong><div class="route-meta">${badge('Defenders Saga','red')}${badge('Spoiler-safe','green')}</div><p>Choose this suggested next step, or update your history first if you've already seen it.</p><button class="button secondary" data-action="${next?'open':'nav-route'}" data-id="${next?next.titleId:''}" data-value="defenders">${next?'Open title':'View route'} →</button></div></section></div>
 <div class="section-head"><div><h2>Explore curated routes</h2><p>One progress history, multiple paths.</p></div><button class="text-button" data-action="nav" data-value="routes">All routes →</button></div><div class="card-grid">${getRouteDefinitions().filter(x=>['release','chronological','defenders','doomsday-prep'].includes(x.id)).map((r,i)=>`<button class="surface" data-action="nav-route" data-value="${r.id}" style="text-align:left"><div class="eyebrow">0${i+1} / ${e(r.eyebrow)}</div><strong style="font-size:15px;line-height:1.4">${e(r.name)}</strong><p class="micro">${r.steps.length} viewing stops</p></button>`).join('')}</div>`;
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
function library(){const arr=filteredCatalog();return `<section class="header-block"><p class="eyebrow">The archives</p><h1 class="page-title">Content library</h1><p class="subline">Movies, specials and TV series. Some legacy and animated titles are listed separately from the main MCU continuity.</p></section><section class="toolbar" aria-label="Library filters"><div class="search-wrap"><input id="library-search" class="field search" type="search" placeholder="Search titles, years, universes…" aria-label="Search content" value="${e(ui.search)}" data-filter="search" /></div><select class="field filter" aria-label="Content type" data-filter="kind">${opts([['all','All formats'],['movie','Movies'],['series','TV series'],['special','Specials']],ui.kind)}</select><select class="field filter" aria-label="Continuity" data-filter="continuity">${opts([['all','All continuities'],['mcu','Main MCU'],['defenders','Defenders'],['mcu-multiverse','MCU multiverse'],['alternate','Alternate universes'],['legacy','Legacy films'],['legacy-tv','Legacy TV']],ui.continuity)}</select><select class="field filter" aria-label="Viewing status" data-filter="watch">${opts([['all','All statuses'],['unknown','Unknown'],['not-started','Not started'],['watching','In progress'],['paused','Paused'],['watched','Watched']],ui.watch)}</select><select class="field filter" aria-label="Importance" data-filter="scope">${opts([['all','Core + optional'],['core','Essential / core'],['optional','Optional only']],ui.scope)}</select><select class="field filter" aria-label="Sort by" data-filter="sort">${opts([['release','Oldest release'],['latest','Newest release'],['title','Title A–Z'],['progress','Most progress']],ui.sort)}</select></section><div class="section-head"><div><h2>${arr.length} titles</h2><p>Original decorative card art is used in place of unlicensed poster files.</p></div></div>${arr.length?`<div class="card-grid">${arr.map(card).join('')}</div>`:`<div class="empty"><b>No matching titles.</b>Try clearing some filters. Your saved progress is unaffected.</div>`}`;}
function routeCustom(){return state.favorites.flatMap(id=>{const t=BY_ID.get(id);if(!t)return[];return t.kind==='series'?t.seasons.map(s=>({id:`${t.id}:s${s.number}`,titleId:t.id,season:s.number,release:s.release})):[{id:t.id,titleId:t.id,season:null,release:t.release}];});}
function routeView(){const routes=[...getRouteDefinitions(),{id:'my-list',name:'My List',eyebrow:'Custom picks',description:'Titles you have saved from the library. Add or remove them inside each title’s detail panel.',steps:routeCustom()}];const route=routes.find(r=>r.id===ui.route)||routes[0];const steps=route.steps;const allUnits=steps.filter(step=>!BY_ID.get(step.titleId).upcoming).flatMap(step=>step.season?episodeUnits(BY_ID.get(step.titleId),step.season):viewingUnits(BY_ID.get(step.titleId)));const st=statsFor(state,allUnits);const next=nextInRoute(route);
 return `<section class="header-block"><p class="eyebrow">Choose your path</p><h1 class="page-title">Watch routes</h1><p class="subline">A movie or episode marked watched here will show as watched everywhere. No route-specific duplicates.</p></section><div class="route-tabs" role="group" aria-label="Viewing routes">${routes.map(r=>`<button class="route-tab ${ui.route===r.id?'active':''}" data-action="route" data-value="${r.id}" ${ui.route===r.id?'aria-pressed="true"':'aria-pressed="false"'}>${e(r.name)}</button>`).join('')}</div><div class="route-layout"><section><div class="surface" style="margin-bottom:15px"><p class="eyebrow">${e(route.eyebrow)}</p><h2 style="margin:0 0 9px;letter-spacing:-.03em">${e(route.name)}</h2><p class="subline">${e(route.description)}</p></div>${steps.length?steps.map((step,i)=>{const t=BY_ID.get(step.titleId);const s=stepStats(step);const done=s.watched===s.total;return `<div class="route-step"><div class="step-index">${String(i+1).padStart(2,'0')}</div><div class="step-main"><strong>${e(stepName(step))}</strong><small>${e(step.release.slice(0,4))} · ${t.upcoming?`Scheduled U.S. release ${e(step.release)}`:`${s.watched}/${s.total} watched · ${s.unknown} unknown`}</small></div><div class="step-right">${badge(t.upcoming?'Upcoming':done?'Completed':s.watched?'Partial':'Unconfirmed',done?'green':s.watched?'gold':'')}<button class="button secondary" data-action="open" data-id="${t.id}">${step.season?'Episodes':'Details'}</button></div></div>`}).join(''):`<div class="empty"><b>Your list is empty.</b>Open any title in the library and choose “Add to My List.”</div>`}</section><aside class="surface sticky-note"><div class="note-heading">Route progress</div><div class="note-value">${st.watched}<span class="muted" style="font-size:16px;font-weight:500"> / ${st.total}</span></div>${st.total?progressBar(st,'big-progress'):''}<p class="note-body">${st.unknown} released entries have unknown history. Upcoming stops are excluded from this total.</p><hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><div class="note-heading">Next unconfirmed stop</div><p style="font-size:13px;font-weight:700">${next?e(stepName(next)):!steps.length?'Your list is empty.':!st.total?'Awaiting release.':'All released steps confirmed watched.'}</p>${next?`<button class="button primary" data-action="open" data-id="${next.titleId}">Open next title →</button>`:''}</aside></div>`;}
function dataView(){return `<section class="header-block"><p class="eyebrow">Keep your history yours</p><h1 class="page-title">Backup & settings</h1><p class="subline">Your watch data stays in this browser. Export regularly to move it between devices or protect against cleared site storage.</p></section><div class="notice"><strong>Local-only storage</strong> — Browser storage is tied to this site’s origin and browser profile. Clearing site data or changing devices can erase it. A JSON backup can restore your history in another browser.</div><div class="backup-grid"><section class="backup-card"><p class="eyebrow">01 / Create a backup</p><h2>Export your progress</h2><p>Download a structured JSON file containing statuses, favorites and preferences. No account or external connection required.</p><button class="button primary" data-action="export">↓ Export JSON backup</button></section><section class="backup-card"><p class="eyebrow">02 / Restore a backup</p><h2>Import your progress</h2><p>Choose a JSON backup. You'll be asked to confirm before any stored history is replaced or merged.</p><label for="import-file" class="micro">Backup file (.json)</label><input class="file-input" id="import-file" type="file" accept=".json,application/json" /><label class="switch" style="font-size:12px"><input id="merge-backup" type="checkbox"/> Merge with existing progress (otherwise replace)</label><button class="button secondary" data-action="import">↑ Validate & import</button></section></div><section class="surface"><div class="section-head" style="margin-top:0"><h2>Preferences</h2></div><div class="setting-row"><span><strong>Spoiler protection</strong><br><small class="muted">Keep revealed plot notes hidden by default. Recommendations are always spoiler-free.</small></span><label class="switch"><input type="checkbox" data-setting="spoilers" ${state.settings.spoilers?'':'checked'} aria-label="Enable spoiler protection"/></label></div><div class="setting-row"><span><strong>Light theme</strong><br><small class="muted">Switch between midnight and daylight interfaces.</small></span><label class="switch"><input type="checkbox" data-setting="light" ${state.settings.theme==='light'?'checked':''} aria-label="Enable light theme"/></label></div></section><section class="surface" style="margin-top:18px"><div class="section-head" style="margin-top:0"><h2>Catalog notes & sources</h2></div><p class="subline">Reviewed November 23, 2026. Dates use original U.S. theatrical openings and U.S. television or streaming premieres. Story order and viewing importance are editorial choices.</p><ul class="source-list">${CONTENT_SOURCES.map(s=>`<li><a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.label)}</a></li>`).join('')}</ul><p class="micro">The app is unofficial, and metadata may change as seasons or release dates are updated.</p></section>`;}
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
function detailsDialog(){const t=BY_ID.get(ui.selected);if(!t)return '';const s=titleStats(state,t);const isSaved=state.favorites.includes(t.id);return `<div class="overlay" data-action="close-backdrop"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="detail-title"><div class="dialog-head"><div><div class="eyebrow">${e(kindLabels[t.kind])} / ${e(continuityLabels[t.continuity])}</div><h2 id="detail-title">${e(t.title)}</h2><p class="micro">${e(titleMeta(t))} · ${t.upcoming?'Scheduled U.S. release':t.kind==='movie'?'U.S. theatrical release':'U.S. premiere'} <time datetime="${e(t.release)}">${e(t.release)}</time> ${t.optional?'· Optional':''} ${t.upcoming?'· Announced upcoming':''}</p></div><button class="icon-button" data-action="close" aria-label="Close detail panel">×</button></div><div class="dialog-content"><div class="visually-hidden" role="status" aria-atomic="true" data-episode-announcement></div><div class="route-meta">${badge(e(continuityLabels[t.continuity]),'red')}${badge(t.optional?'Optional viewing':'Core / connected')}${badge(t.upcoming?'Upcoming':formatStatus(titleStatus(state,t)),rating(titleStatus(state,t)))}</div><div class="buttons" style="margin:12px 0 17px"><button class="button secondary" data-action="favorite" data-id="${t.id}">${isSaved?'★ Remove from My List':'☆ Add to My List'}</button></div>${t.upcoming?`<div class="notice">This title is listed as announced and not yet released as of the catalog snapshot. Viewing status editing is disabled until the catalog is updated.</div>`:t.kind==='series'?`${progressBar(s)}<p class="micro"><span data-series-summary>${seriesSummary(s)}</span> Tap an episode to toggle its watched state; expand detailed statuses to set Watching, Paused or Not started.</p>${t.id==='x-men-97'?archivedSlot():''}${t.seasons.map(season=>{const ids=episodeUnits(t,season.number);const ss=statsFor(state,ids);return `<div class="season-row"><div class="season-head"><div><strong>Season ${season.number} <span class="muted">(${season.year})</span></strong><span class="micro" data-season-summary>${seasonSummary(ss)}</span></div><div class="small-actions"><button class="button secondary" data-action="season-watched" data-id="${t.id}" data-season="${season.number}" ${ss.watched===ss.total?'disabled':''}>Mark season watched</button><button class="button secondary" data-action="season-unknown" data-id="${t.id}" data-season="${season.number}" ${ss.unknown===ss.total?'disabled':''}>Reset to unknown</button></div></div><div class="episode-grid">${ids.map((id,i)=>{let current=statusOf(state,id);return `<button type="button" class="ep-button ${current}" data-action="episode-toggle" data-id="${id}" aria-label="${episodeLabel(season.number,i+1,current)}" title="${formatStatus(current)}">E${String(i+1).padStart(2,'0')} <span class="state-symbol" aria-hidden="true">${episodeSymbol(current)}</span></button>`}).join('')}</div>${ui.details?`<div class="episode-editor">${ids.map((id,i)=>`<div class="episode-select-wrap"><small>Episode ${i+1}</small>${statusSelect(id,statusOf(state,id),`Season ${season.number} Episode ${i+1} status`)}</div>`).join('')}</div>`:''}</div>`}).join('')}<button class="text-button" data-action="detail-toggle" aria-expanded="${ui.details}">${ui.details?'Hide detailed episode status controls':'Edit individual episode statuses ↓'}</button>`:`<div class="setting-row"><span><strong>My viewing status</strong><br><small class="muted">Unknown does not mean not watched.</small></span>${statusSelect(t.id,statusOf(state,t.id),'Movie or special watch status')}</div>`}${SPOILER_NOTES[t.id]?`<div style="margin-top:18px" class="notice"><strong>Plot notes ${state.settings.spoilers?'(visible)':'(locked)'}</strong><p class="micro" style="margin-bottom:0">${state.settings.spoilers?e(SPOILER_NOTES[t.id]):'Spoiler shield is active. Enable plot notes in Backup & settings to reveal them.'}</p></div>`:''}</div></section></div>`;}
const motionAllowed = window.matchMedia('(prefers-reduced-motion: no-preference)');
let closingOverlay;
function toast(message) {
 let notice = document.querySelector('.toast');
 if (!notice) {
  notice = document.createElement('div');
  notice.className = 'toast';
  notice.setAttribute('aria-hidden','true');
  document.body.append(notice);
 }
 const live = app.querySelector('[data-episode-announcement]') || document.getElementById('announcements');
 live.textContent = message;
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
function refreshEpisode(id) {
 const panel = app.querySelector('.dialog');
 const status = statusOf(state,id);
 const announcement = panel.querySelector('[data-episode-announcement]');
 if (id === ARCHIVED_EPISODE) {
  announcement.textContent = 'Archived slot, ' + formatStatus(status);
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
 row.querySelector('[data-season-summary]').textContent = seasonSummary(seasonStats);
 row.querySelector('[data-action="season-watched"]').disabled = seasonStats.watched === seasonStats.total;
 row.querySelector('[data-action="season-unknown"]').disabled = seasonStats.unknown === seasonStats.total;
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
 announcement.textContent = label;
}
app.addEventListener('animationend', event => {
 if (event.animationName === 'confirm-state') event.target.classList.remove('status-changed');
});
function update(fn,message,changedId) {
 try {
  persist(fn(state));
  if (ui.selected && changedId && BY_ID.get(ui.selected).kind === 'series') {
   refreshEpisode(changedId);
  } else if (ui.selected) {
   refreshDialog();
   if (changedId) app.querySelector('.dialog select[data-action="unit-status"]')?.classList.add('status-changed');
  } else render();
  if (message) toast(message);
 } catch(err) {
  if (ui.selected) refreshDialog(); else render();
  toast(err.message);
 }
}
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
function openTitle(id,launcher) {
 if (!BY_ID.has(id)) return;
 closingOverlay?.remove();
 focusReturn=controlPosition(launcher);
 ui.selected=id; ui.details=false;
 render();
 app.querySelector('.overlay').classList.add('panel-enter');
 app.querySelector('.icon-button').focus({preventScroll:true});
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
function exportData(){const blob=new Blob([backupJSON(state)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`mcu-watch-tracker-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('JSON backup generated. Keep this file somewhere safe.');}
async function importData() {
 const input = document.getElementById('import-file');
 const file = input.files[0];
 const merge = document.getElementById('merge-backup').checked;
 if (!file) return toast('Select a JSON backup file first.');
 if (file.size > 2*1024*1024) return toast('Backup exceeds the 2 MB safety limit.');
 try {
  const parsed = JSON.parse(await file.text());
  if (!input.isConnected || input.files[0] !== file || document.getElementById('merge-backup').checked !== merge) return;
  const {state:clean, accepted} = validateBackup(parsed, {forImport:true});
  const action = merge ? 'Merge' : 'Replace';
  const effect = merge ? 'Imported records win conflicts. Other records and your preferences are kept, and favorites are combined.'
                       : 'Your history, favorites and preferences will be replaced.';
  if (!window.confirm(`${action} your saved history with ${accepted} status records? ${effect}`)) return;
  persist(merge ? mergeBackup(state,clean) : clean);
  render();
  toast(`Backup ${merge?'merged':'restored'}: ${accepted} records.`);
 } catch(err) { toast('Import rejected: ' + err.message); }
}
document.addEventListener('click',evt=>{
 const target=evt.target.closest('[data-action]');if(!target)return;
 const action=target.dataset.action,id=target.dataset.id,value=target.dataset.value;
 if(action==='close-backdrop'&&evt.target!==target)return;
 if(action==='nav')return nav(value);
 if(action==='nav-route'){ui.route=value;return nav('routes');}
 if(action==='route'){ui.route=value;return render();}
 if(action==='theme')return setTheme(state.settings.theme==='dark'?'light':'dark');
 if(action==='open')return openTitle(id,target);
 if(action==='close'||action==='close-backdrop')return closeDialog();
 if(action==='favorite')return update(s=>({...s,favorites:s.favorites.includes(id)?s.favorites.filter(x=>x!==id):[...s.favorites,id]}),state.favorites.includes(id)?'Removed from My List.':'Added to My List.');
 if(action==='episode-toggle')return update(s=>setStatus(s,id,statusOf(s,id)==='watched'?'unknown':'watched'),null,id);
 if(action==='season-watched')return update(s=>setSeasonStatus(s,id,Number(target.dataset.season),'watched'),'Season marked watched.');
 if(action==='season-unknown'){if(window.confirm('Reset all episodes in this season to Unknown? This overrides their existing statuses.'))return update(s=>setSeasonStatus(s,id,Number(target.dataset.season),'unknown'),'Season reset to unknown.');return;}
 if(action==='detail-toggle')return toggleEditors();
 if(action==='export')return exportData();
 if(action==='import')return importData();
});
document.addEventListener('change',evt=>{
 const control=evt.target;if(control.dataset.filter && control.dataset.filter!=='search'){ui[control.dataset.filter]=control.value;render();app.querySelector('.card-grid,.empty')?.classList.add('results-enter');return;}
 if(control.dataset.setting==='spoilers'){return update(s=>({...s,settings:{...s.settings,spoilers:!control.checked}}));}
 if(control.dataset.setting==='light'){return setTheme(control.checked?'light':'dark');}
 if(control.dataset.action==='unit-status')return update(s=>setStatus(s,control.dataset.id,control.value),null,control.dataset.id);
});
document.addEventListener('input',evt=>{
 if(evt.target.dataset.filter!=='search')return;
 const el=evt.target,pos=el.selectionStart;ui.search=el.value;render();const fresh=document.getElementById('library-search');if(fresh){fresh.focus();try{fresh.setSelectionRange(pos,pos);}catch(e){}}
});
document.addEventListener('keydown',evt=>{
 if(evt.key==='Escape'&&ui.selected){closeDialog();return;}
 if(evt.key==='Tab'&&ui.selected){const modal=document.querySelector('.dialog');const focusables=[...modal.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),summary,a[href]')].filter(x=>x.getClientRects().length && !x.closest('[inert]') && (!x.closest('details:not([open])') || x.matches('summary')));if(focusables.length){const first=focusables[0],last=focusables.at(-1);if(evt.shiftKey&&document.activeElement===first){evt.preventDefault();last.focus();}else if(!evt.shiftKey&&document.activeElement===last){evt.preventDefault();first.focus();}}return;}
 if((evt.key==='Enter'||evt.key===' ')&&evt.target.classList?.contains('card')){evt.preventDefault();openTitle(evt.target.dataset.id,evt.target);}
});
render();
// Kept as an explicit non-global API for test harnesses using browser interaction only.
