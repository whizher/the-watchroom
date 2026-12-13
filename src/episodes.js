import {episodeUnits,ARCHIVED_EPISODE} from './library-catalog.js';
import {formatStatus,statusOf,statsFor,titleStatus,titleStats} from './model.js';
import {recommend} from './viewing.js';
import {escapeHTML as e,opts,icon,unitName} from './layout.js';
import {kinds,continuityLabels,countLabel,displayName} from './watchlist.js';

const statuses=['unknown','not-started','watching','paused','watched'];
export const episodeSymbol=status=>({unknown:'?','not-started':'–',watching:'◷',paused:'Ⅱ',watched:'✓'})[status];
export const episodeLabel=(season,number,status)=>`Season ${season} episode ${number}, ${formatStatus(status)}`;
export const seriesSummary=s=>`${s.watched}/${countLabel(s.total,'episode')} watched · ${s.unknown} with unknown history.`;
export const seasonSummary=s=>`${s.watched}/${s.total} watched · ${s.unknown} Unknown`;
export const undoButton=available=>`<button type="button" class="button secondary undo-control" data-action="undo" aria-label="Undo last watch edit" aria-disabled="${!available}">Undo</button>`;
export const rating=s=>s==='watched'?'green':s==='watching'?'gold':s==='paused'?'red':'';
export function statusSelect(id,status,label) {
 return `<select class="field" data-action="unit-status" data-id="${e(id)}" aria-label="${e(label)}">${opts(statuses.map(s=>[s,formatStatus(s)]),status)}</select>`;
}
export function nextInRow(state,title,season) {
 const seasons=season?[season]:title.seasons.map(s=>s.number);
 const steps=seasons.map(n=>({id:title.id+':s'+n,titleId:title.id,season:n}));
 return recommend(state,{steps}).unit;
}
export function nextEpisodeLabel(next,season) {
 return 'Mark next episode watched'+(next?', '+unitName(next):' in season '+season);
}
export function seasonBlock(state,title,season,{advanced=false,inline=false,undo=false}={}) {
 const n=season.number, ids=episodeUnits(title,n),s=statsFor(state,ids),key=title.id+':s'+n;
 const next=nextInRow(state,title,n);
 const tags=`data-id="${title.id}" data-season="${n}"`;
 const grid=ids.map((id,i)=>{
  const status=statusOf(state,id);
  return `<button type="button" class="ep-button ${status}" data-action="episode-toggle" data-id="${id}" aria-label="${episodeLabel(n,i+1,status)}" title="${formatStatus(status)}">E${String(i+1).padStart(2,'0')} <span class="state-symbol" aria-hidden="true">${episodeSymbol(status)}</span></button>`;
 }).join('');
 const editors=advanced?`<div class="episode-editor" id="edit-${inline?'inline':'dialog'}-${key}">${ids.map((id,i)=>`<label class="episode-select-wrap"><span>Episode ${i+1}</span>${statusSelect(id,statusOf(state,id),`Season ${n} episode ${i+1} status`)}</label>`).join('')}</div>`:'';
 return `<section class="season-row" data-season-number="${n}"><div class="season-head"><div><strong>Season ${n}</strong> <small class="muted">${season.year}</small>
 <span class="micro" data-season-summary>${seasonSummary(s)}</span></div><div class="small-actions">
 <button class="button secondary" data-action="season-next" ${tags} aria-label="${e(nextEpisodeLabel(next,n))}" aria-disabled="${!next}">Mark next episode watched</button>${inline?undoButton(undo):''}</div></div>
 <div class="episode-grid">${grid}</div>
 ${inline?`<button class="text-button editor-switch" data-action="inline-advanced" ${tags} aria-expanded="${advanced}">${advanced?'Hide':'Edit'} episode statuses</button>`:''}
 <div class="bulk-actions" ${inline&&!advanced?'hidden':''}><span>Entire season ${n}</span>
 <button class="button secondary" data-action="season-watched" ${tags} aria-label="Mark season ${n} watched" aria-disabled="${s.watched===s.total}">Mark season watched</button>
 <button class="button secondary" data-action="season-unknown" ${tags} aria-label="Reset season ${n} to Unknown" aria-disabled="${s.unknown===s.total}">Reset to Unknown</button></div>
 ${editors}</section>`;
}
export function dialog(state,title,{advanced,undo,plot}) {
 const stats=titleStats(state,title),saved=state.favorites.includes(title.id),status=titleStatus(state,title);
 const release=`<time datetime="${title.release}">${title.release}</time>`;
 const archived=title.id==='x-men-97'?`<details class="notice"><summary>Older backups and season 2</summary><p>Season 2 has nine released episodes. The historical tenth slot is kept separately.</p>${statusSelect(ARCHIVED_EPISODE,statusOf(state,ARCHIVED_EPISODE),'Archived season 2 slot 10 status')}</details>`:'';
 const series=title.kind==='series';
 let editor;
 if(title.upcoming) editor=`<p class="notice">Scheduled for ${release}. Viewing controls become available after release and a catalog update.</p>`;
 else if(series) editor=`<div class="progress" role="meter" aria-label="${stats.watched} of ${countLabel(stats.total,'unit')} watched" aria-valuemin="0" aria-valuemax="${stats.total}" aria-valuenow="${stats.watched}"><div class="progress-fill" style="--fraction:${stats.watched/stats.total}"></div></div>
 <p class="micro" data-series-summary>${seriesSummary(stats)}</p>${archived}
 <button class="text-button" data-action="detail-toggle" aria-expanded="${advanced}">${advanced?'Hide detailed episode statuses':'Edit individual episode statuses'}</button>
 ${title.seasons.map(season=>seasonBlock(state,title,season,{advanced})).join('')}`;
 else editor=`<label class="setting-row"><strong>Viewing status</strong>${statusSelect(title.id,statusOf(state,title.id),displayName(title)+' viewing status')}</label>`;
 return `<div class="overlay" data-action="close-backdrop"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="detail-title">
 <div class="dialog-head"><div><p class="eyebrow">${e(kinds[title.kind])} · ${e(continuityLabels[title.continuity])}</p><h2 id="detail-title">${e(displayName(title))}</h2>
 <p class="micro">${series?countLabel(title.seasons.length,'season'):title.kind==='short'?'Marvel One-Shot':title.runtime?title.runtime+' min':'Release planned'} · US ${title.upcoming?'scheduled release':'release'} ${release}</p></div>
 <div class="dialog-tools">${undoButton(undo)}<button class="icon-button" data-action="close" aria-label="Close detail panel">×</button></div></div>
 <div class="dialog-content"><div class="visually-hidden" data-episode-announcement role="status" aria-atomic="true"></div>
 <div class="route-meta"><span class="chip">${title.optional?'Optional viewing':'Core / connected'}</span><span class="chip ${rating(status)}">${title.upcoming?'Upcoming':formatStatus(status)}</span></div>
 <button class="text-button" aria-label="${saved?'Remove':'Add'} ${e(displayName(title))} ${saved?'from':'to'} My List" data-action="favorite" data-id="${title.id}">${icon('bookmark')}${saved?'Remove from My List':'Add to My List'}</button>
 ${editor}${plot?`<div class="notice"><strong>Plot notes ${state.settings.spoilers?'':'locked'}</strong><p>${state.settings.spoilers?e(plot):'Spoilers are hidden. You can change spoiler protection in Settings.'}</p></div>`:''}</div></section></div>`;
}
