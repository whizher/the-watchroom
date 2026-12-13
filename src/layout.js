import {BY_ID} from './library-catalog.js';
import {formatStatus} from './model.js';
import {recommend,routeUnits,scopeStats} from './viewing.js';
import {continuityLabels,displayName} from './watchlist.js';

export function escapeHTML(value) {
 return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
const e=escapeHTML;
export const opts=(values,selected)=>values.map(([id,label])=>`<option value="${e(id)}"${id===selected?' selected':''}>${e(label)}</option>`).join('');
export const icon = name => `<i aria-hidden="true" class="glyph g-${name}"></i>`;
const navNames={watchlist:'Watchlist','my-list':'My List',stats:'Stats'};
export const pageNames={...navNames,settings:'Settings'};
export function pageFromHash(hash) {
 const key=hash.slice(1);
 return Object.hasOwn(pageNames,key)?key:'watchlist';
}
export function frame(page,content,options) {
 const nav=Object.entries(navNames).map(([id,name])=>`<a href="#${id}" data-action="nav" data-value="${id}" ${page===id?'aria-current="page"':''}>${icon(id)}<span>${name}</span></a>`).join('');
 return `<div class="site-frame" ${options.modal?'inert':''}>
 <a class="skip" href="#main" data-action="skip">Skip to content</a><header class="mast"><div class="mast-inner"><a class="wordmark" href="#watchlist" data-action="nav" data-value="watchlist" aria-label="The Watchroom, Watchlist"><span class="logo-emblem" aria-hidden="true">W</span><span>The Watchroom</span></a>
 <nav class="desktop-nav" aria-label="Main navigation">${nav}</nav>
 <div class="mast-tools"><span class="shield">${icon('shield')}Spoilers ${options.spoilers?'visible':'hidden'}</span><a class="settings-link" aria-label="Settings" href="#settings" data-action="nav" data-value="settings" ${page==='settings'?'aria-current="page"':''}>${icon('settings')}<span>Settings</span></a></div></div></header>
 <main class="page" id="main" tabindex="-1">${options.problem?`<div class="notice error" role="alert">${e(options.problem)}</div>`:''}${content}</main>
 <nav class="mobile-nav" aria-label="Mobile navigation">${nav}</nav></div>${options.modal||''}`;
}
export function poster(title) {
 const colors=[['#401920','#902337','#1a101d'],['#101d36','#32578a','#131426'],['#322327','#7a4837','#16141e'],['#13322f','#2f7868','#111921'],['#251d42','#544388','#161328'],['#4a2720','#a46331','#201716']];
 let hash=0;
 for(const c of title.id) hash=(hash*31+c.charCodeAt(0))>>>0;
 const [start,middle,end]=colors[hash%colors.length];
 const initials=title.title.replace(/[^\p{L}\p{N}]/gu,'').slice(0,2).toUpperCase();
 return `<span class="art" aria-hidden="true" style="--art-a:${start};--art-b:${middle};--art-c:${end}"><span>${e(initials)}</span></span>`;
}
export function routePicker(routes,selected,readOnly=false) {
 return `<label class="route-picker"><span>${readOnly?'Route this session':'Viewing route'}</span>
 <select class="field" data-action="preferred-route" aria-label="${readOnly?'Viewing route for this session':'Preferred route'}">${opts(routes.map(r=>[r.id,r.name]),selected)}</select></label>`;
}
export function routeSummary(state,route) {
 const stats=scopeStats(state,routeUnits(route).map(u=>u.id));
 return `<div class="overview"><div><h1 tabindex="-1">Watchlist</h1><span class="current-route">${e(route.name)}</span></div>
 <section class="route-progress" aria-label="Selected route progress">${stats.total?`<div class="count-line"><strong>${stats.completion}%</strong><span>${stats.watched} of ${stats.total} watched</span></div>
 <progress aria-label="Released route completion" value="${stats.watched}" max="${stats.total}"></progress>
 <p>${stats.unknown} Unknown <span>·</span> ${stats.recorded-stats.watched} confirmed incomplete</p>`:'<p>No released entries in this route.</p>'}</section></div>`;
}
const reasons={
 fresh:'Start here or record what you’ve already seen.', resume:'You marked this entry In progress.',
 continuation:'Next in a season with recorded viewing.', next:'Next eligible entry in your viewing order.',
 unconfirmed:'First eligible entry in your viewing order.',empty:'Save titles from the full catalog to build My List.',
 upcoming:'This route contains only upcoming titles.',complete:'You’ve watched every released entry in this route.',
 paused:'The remaining viewing is paused. Open a title to resume it.'
};
const emptyLabels={empty:'My List is empty',upcoming:'Awaiting release',complete:'Route complete',paused:'Viewing is paused'};
export function unitName(unit) {
 return displayName(BY_ID.get(unit.titleId))+(unit.season?' · S'+unit.season+' E'+unit.id.split(':e').at(-1):'');
}
export function nextSection(state,route,selection=recommend(state,route)) {
 const {kind,unit,earlier}=selection;
 const title=unit && BY_ID.get(unit.titleId);
 const name=unit?unitName(unit):emptyLabels[kind];
 const explanation=reasons[kind]+(unit && kind!=='resume'?' '+(unit.status==='unknown'?'History unconfirmed.':formatStatus(unit.status)+'.'):'');
 return `<section class="next-strip" aria-labelledby="next-heading">
 ${title?`<span class="next-cover">${poster(title)}</span>`:''}
 <div class="next-text"><p class="section-label"><span class="play" aria-hidden="true"></span>${kind==='resume'?'Continue watching':'Next up'}</p>
 <h2 id="next-heading" tabindex="-1">${e(name)}</h2><p class="reason">${e(explanation)}</p>
 ${earlier?`<p class="gap">Earlier gap · <button class="plain-link" aria-label="Open earlier entry ${e(unitName(earlier))}" data-action="open-unit" data-id="${earlier.titleId}" data-unit="${earlier.id}">${e(earlier.season&&earlier.titleId===unit?.titleId ? 'S'+earlier.season+' E'+earlier.id.split(':e').at(-1) : unitName(earlier))}</button> (${e(formatStatus(earlier.status))})</p>`:''}</div>
 <div class="next-actions">${unit?`<button class="button primary" data-action="watch-next" data-id="${unit.id}" aria-label="Mark ${e(name)} watched">${icon('check')}Mark watched</button>
 <button class="button secondary" data-action="open-unit" data-id="${unit.titleId}" data-unit="${unit.id}" aria-label="Open ${e(name)} details">Details</button>
 <button class="jump" data-action="jump" data-id="${unit.titleId}" data-unit="${unit.id}" data-row="${unit.stepId}">Jump to entry</button>`:kind==='empty'?'<button class="button secondary" data-action="catalog">Browse full catalog</button>':''}</div>
 ${unit?'<div class="jump-notice" data-jump-notice hidden><span data-blockers>This entry is hidden by your search or filters.</span> <button class="plain-link" data-action="reveal-entry">Clear filters hiding this entry</button></div>':''}</section>`;
}
export function listTools(routes,route,ui,readOnly) {
 const f=ui.filters;
 const select=(name,label,choices)=>`<label>${label}<select class="field" data-filter="${name}">${opts(choices,f[name])}</select></label>`;
 const secondary=['kind','continuity','watch','scope'].filter(k=>f[k]!=='all').length+Number(f.sort!=='order');
 return `<section class="browse-tools" aria-label="Watchlist controls">
 <div class="route-tools">${routePicker(routes,route.id,readOnly)}
 <div class="switcher" role="group" aria-label="List scope"><button data-action="scope-route" aria-pressed="${!ui.catalog}">Route</button><button data-action="catalog" aria-pressed="${ui.catalog}">Full catalog</button></div></div>
 <div class="filter-line"><label class="search-field">${icon('search')}<input type="search" id="library-search" data-filter="search" aria-label="Search titles" placeholder="Search titles…" value="${e(f.search)}"></label>
 <label class="switch"><input type="checkbox" data-action="watch-hide" ${f.hide?'checked':''}> Hide watched</label>
 <button class="filter-button" data-action="filters" aria-expanded="${ui.filtersOpen}" aria-controls="more-filters">${icon('filters')}Filters${secondary?' ('+secondary+')':''}</button></div>
 <div class="secondary-filters" id="more-filters" ${ui.filtersOpen?'':'hidden'}>
 ${select('scope','Importance',[['all','All titles'],['core','Essential'],['optional','Optional']])}
 ${select('kind','Content type',[['all','All formats'],['movie','Movies'],['series','Series'],['special','Specials'],['short','Shorts']])}
 ${select('continuity','Continuity',[['all','All continuities'],...Object.entries(continuityLabels)])}
 ${select('watch','Viewing status',[['all','All statuses'],['unknown','Unknown'],['not-started','Not started'],['watching','In progress'],['paused','Paused'],['watched','Watched'],['upcoming','Upcoming']])}
 ${select('sort','Sort by',[['order',ui.catalog?'Catalog order':'Route order'],['release','Oldest release'],['latest','Newest release'],['title','Title A–Z'],['progress','Most progress']])}
 <button class="plain-link" data-action="clear-filters">Clear filters</button></div>
 ${ui.catalog?'<div class="collection">'+select('collection','Collection',[['all','All collections'],['one-shots','Marvel One-Shots']])+'</div>':''}
 </section>`;
}
