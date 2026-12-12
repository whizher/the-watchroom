import {BY_ID,episodeUnits} from './library-catalog.js';
import {statusOf,formatStatus,statsFor} from './model.js';
import {rowStats,kinds,countLabel,displayName} from './watchlist.js';
import {nextInRow,seasonBlock,seasonSummary} from './episodes.js';
import {escapeHTML as e,poster,icon,unitName} from './layout.js';

export function describeRow(state,row) {
 const title=BY_ID.get(row.titleId),s=rowStats(state,row),series=title.kind==='series';
 const format=row.season?'Season '+row.season:series?(title.title==='Agent Carter'?'Series':countLabel(title.seasons.length,'season')):kinds[title.kind];
 const activity=s.watching?' · In progress':s.paused?' · Paused':s.unknown===s.total?' · Unknown':s.notStarted===s.total?' · Not started':'';
 const info=title.upcoming?'Upcoming':series?`${title.title==='Agent Carter'&&!row.season?countLabel(title.seasons.length,'season')+' · ':''}${s.watched}/${s.total} watched${activity}`:formatStatus(statusOf(state,title.id));
 const next=series?nextInRow(state,title,row.season):null;
 const complete=!title.upcoming && s.watched===s.total;
 const label=series?(next?'Watch next episode, '+unitName(next)+' — mark watched':complete?(row.season?'Season complete':'Series complete'):'No eligible next episode'):
  complete?'Return '+displayName(title)+' to Unknown':'Mark '+displayName(title)+' watched';
 return {meta:`${format} · ${row.release.slice(0,4)} · ${info}`,label,complete,available:!title.upcoming&&(!series||!!next),
  symbol:complete?icon('check'):series&&next?'<span class="watch-next-label">Watch next</span>':series?'–':'',next:next?.id};
}
export function rowBody(state,row,ui,undo) {
 const t=BY_ID.get(row.titleId);
 if(!ui.expanded.has(row.id) || t.kind!=='series') return '';
 const contents=season=>{
  const key=t.id+':s'+season.number;
  return seasonBlock(state,t,season,{advanced:ui.advanced.has(key),inline:true,undo});
 };
 const detail=`<button class="plain-link" data-action="open" data-id="${t.id}" data-row-key="${row.id}">Title details</button>`;
 if(row.season) return detail+contents(t.seasons.find(s=>s.number===row.season));
 return detail+t.seasons.map(season=>{
  const key=t.id+':s'+season.number, open=ui.expanded.has(key),s=statsFor(state,episodeUnits(t,season.number));
  return `<div class="sub-season"><button class="season-disclosure" data-action="expand-season" data-id="${t.id}" data-season="${season.number}" aria-controls="body-${key}" aria-expanded="${open}">
  <strong>Season ${season.number}</strong><span data-sub-summary>${e(seasonSummary(s))}</span>${icon('chevron')}</button>
  <div id="body-${key}" data-sub-body="${season.number}">${open?contents(season):''}</div></div>`;
 }).join('');
}
export function listRow(state,row,ui,undo,order=null,recommendedId=null) {
 const t=BY_ID.get(row.titleId),series=t.kind==='series',info=describeRow(state,row);
 const favorite=state.favorites.includes(t.id),opened=ui.expanded.has(row.id);
 const tags=`data-id="${t.id}" data-row-key="${row.id}"`;
 const action=series?'expand-row':'open';
 const episodeHint=row.season?' season '+row.season:'';
 const titleAction=series?`aria-expanded="${opened}" aria-controls="row-body-${row.id}" aria-label="${e(displayName(t)+episodeHint+', episodes')}"`:`aria-label="Open ${e(displayName(t))} details"`;
 const recommended=row.id===recommendedId, markerId='up-next-'+row.id;
 const saveLabel=(favorite?'Remove ':'Add ')+displayName(t)+(favorite?' from My List':' to My List');
 const checkControl=t.upcoming?'':`<button class="row-check ${info.complete?'done':''}" data-action="row-watch" ${tags} aria-disabled="${!info.available}" aria-label="${e(info.label)}" title="${e(info.label)}"${info.next?` data-unit="${info.next}"`:''}><span class="check-box" aria-hidden="true">${info.symbol}</span></button>`;
 const orderButtons=order?`<div class="order-tools"><button class="order-button" data-action="move-up" data-id="${t.id}" aria-disabled="${order.first}" aria-label="Move ${e(displayName(t))} up">Move up</button>
 <button class="order-button" data-action="move-down" data-id="${t.id}" aria-disabled="${order.last}" aria-label="Move ${e(displayName(t))} down">Move down</button></div>`:'';
 return `<article class="watch-row${info.complete?' completed':''}${recommended?' recommended':''}" data-row="${row.id}"><div class="row-main">
 ${poster(t)}
 <button type="button" class="row-title" data-action="${action}" ${tags} ${titleAction}${recommended?' aria-describedby="'+markerId+'"':''}><strong>${e(t.title)}${series?icon('chevron'):''}<span class="row-marker" id="${markerId}" ${recommended?'':'hidden'}>Up next</span></strong><span class="meta" data-row-meta>${e(info.meta)}</span></button>
 ${checkControl}<button type="button" class="row-save" data-action="${order?'remove-favorite':'favorite'}" ${tags} aria-label="${e(saveLabel)}" aria-pressed="${favorite}" title="${e(saveLabel)}">${icon('bookmark')}</button></div>${orderButtons}
 ${series?`<div id="row-body-${row.id}" class="row-body">${rowBody(state,row,ui,undo)}</div>`:''}</article>`;
}
