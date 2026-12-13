import {backupTools} from './backup-review.js';
import {CATALOG_REVIEWED,CONTENT_SOURCES} from './library-catalog.js';
import {countLabel} from './watchlist.js';
import {scopeIds,scopeStats,routeUnits} from './viewing.js';
import {escapeHTML as e,routePicker} from './layout.js';

export function listDescription(state,route) {
 const count=state.favorites.length, s=scopeStats(state,routeUnits(route).map(unit=>unit.id));
 if(!count)return 'Save titles in Watchlist to choose your own viewing order.';
 const condition=!s.total?'Upcoming titles only':s.watched===s.total?'All released entries watched':s.watched?'Partially watched':'No confirmed watches yet';
 return `${countLabel(count,'saved title')} · ${condition}`;
}
export function statistics(state,route) {
 const scopes=[['Released core',scopeIds('core')],['Full released catalog',scopeIds('all')],[route.name,routeUnits(route).map(u=>u.id)]]
  .map(([name,ids])=>({name,...scopeStats(state,ids)}));
 const metric=(value,count,total)=>value===null?'No released entries':`<strong>${value}%</strong> <span>${count} / ${total}</span>`;
 const statuses=[['Watched','watched'],['In progress','watching'],['Paused','paused'],['Not started','notStarted'],['Unknown','unknown']];
 return `<h1 tabindex="-1">Stats</h1><p class="page-intro">Completion counts confirmed watches. History coverage counts every released entry with a recorded status.</p>
 <div class="stat-scopes">${scopes.map(s=>`<section class="stat-scope"><h2>${e(s.name)}</h2><dl><div><dt>Watched</dt><dd>${metric(s.completion,s.watched,s.total)}</dd></div>
 <div><dt>History coverage</dt><dd>${metric(s.coverage,s.recorded,s.total)}</dd></div></dl>${s.name==='Full released catalog'?'<details class="catalog-note"><summary>Why did my percentage change?</summary><p>Five optional shorts now count toward the full catalog. Adding them increases the total without removing any watched entries. They start Unknown and do not count toward released core.</p></details>':''}</section>`).join('')}</div>
 <section class="breakdown"><h2>Viewing history</h2><table><caption class="visually-hidden">Status counts for released core, full released catalog and ${e(route.name)}</caption>
 <thead><tr><th scope="col">Status</th><th scope="col">Core</th><th scope="col">Full catalog</th><th scope="col">Route</th></tr></thead>
 <tbody>${statuses.map(([label,key])=>`<tr><th scope="row">${label}</th>${scopes.map(s=>`<td>${s[key]}</td>`).join('')}</tr>`).join('')}</tbody></table>
 <p class="page-note">Route totals use ${e(route.name)}. Unknown means no recorded history. Upcoming entries and archived slots are excluded.</p></section>`;
}
export function settingsPage(state,routes,selected,reduceMotion) {
 const reviewed=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(CATALOG_REVIEWED+'T00:00:00Z'));
 return `<h1 tabindex="-1">Settings</h1>
 <section class="settings-group"><h2>Appearance</h2><div class="settings-body">
 <label class="switch"><input type="checkbox" data-setting="light" ${state.settings.theme==='light'?'checked':''}> Light theme</label>
 <p class="page-note" data-motion>Motion follows your device · ${reduceMotion?'Reduced':'Standard'}</p></div></section>
 <section class="settings-group"><h2>Viewing preferences</h2><div class="settings-body">
 ${routePicker(routes,selected)}<label class="switch"><input type="checkbox" data-setting="spoilers" ${state.settings.spoilers?'':'checked'}> Spoiler protection</label>
 <p class="page-note">Recommendations always use spoiler-free tracking information.</p></div></section>
 <section class="settings-group" aria-labelledby="backups-heading"><h2 id="backups-heading">Data and backups</h2><div class="settings-body"><p>History is stored in this browser at this web address. ChatGPT Sites and GitHub Pages each keep their own history. Use a complete JSON backup to transfer progress, favorites and preferences between them or to another device.</p>
 ${backupTools()}</div></section>
 <section class="settings-group"><h2>About</h2><div class="settings-body"><p><strong>The Watchroom · Tier A preview</strong> · Catalog reviewed <time datetime="${CATALOG_REVIEWED}">${reviewed}</time>.</p>
 <p class="page-note">Saving requires IndexedDB and Web Locks. Earlier versions use a separate copy. Review any changes here. Keep a verified complete backup outside this browser and retain both files for a downgrade.</p>
 <details data-disclosure="sources"><summary>Catalog sources</summary><p>Release dates follow US premieres or the first US home release for One-Shots. Story chronology is approximate and preparation routes are editorial selections.</p>
 <ul class="source-list">${CONTENT_SOURCES.map(s=>`<li><a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.label)}</a></li>`).join('')}</ul></details>
 <p class="page-note">Independent fan-built tracker. Marvel titles and trademarks belong to their owners.</p></div></section>`;
}
