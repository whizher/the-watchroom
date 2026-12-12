import {CATALOG,BY_ID,episodeUnits} from './library-catalog.js';
import {statsFor,titleStats,titleStatus} from './model.js';

export const continuityLabels = {
 mcu:'Main MCU', defenders:'Defenders', 'mcu-multiverse':'MCU multiverse',
 'mcu-shorts':'Optional MCU shorts', alternate:'Alternate universe',
 legacy:'Legacy film', 'legacy-tv':'Legacy TV · continuity debated'
};
export const kinds = {movie:'Movie',series:'Series',special:'Special',short:'Short'};
export function displayName(t) {
 return t.title==='Agent Carter' ? t.title+', '+kinds[t.kind].toLowerCase()+', '+t.year : t.title;
}
export const countLabel=(count,noun)=>count+' '+noun+(count===1?'':'s');
export function normalizeSearchText(text) {
 return text.trim().toLocaleLowerCase('en-US').replace(/['‘’]/gu,'')
  .replace(/[‐‑‒–—−]/gu,'-').replace(/\s+/gu,' ');
}
export const emptyFilters=()=>({search:'',collection:'all',kind:'all',continuity:'all',watch:'all',scope:'all',sort:'order',hide:false});
export const titleRow = t => ({id:t.id,titleId:t.id,season:null,release:t.release});
const catalogOrder=CATALOG.map(titleRow).sort((a,b)=>a.release.localeCompare(b.release)||a.id.localeCompare(b.id));
export const baseRows=(route,catalog)=>catalog?catalogOrder:route.steps;
export const recommendedRowId=(unit,catalog)=>unit ? (catalog?unit.titleId:unit.stepId) : null;
// Evaluate each active condition separately so revealing a result preserves compatible filters and sort.
export function blockingFilters(state,row,filters) {
 const defaults=emptyFilters();
 return ['search','kind','continuity','watch','scope','hide','collection'].filter(key=>
  filters[key]!==defaults[key] && !filterRows(state,[row],{...defaults,[key]:filters[key]}).length);
}
export function rowStats(state,row) {
 const title=BY_ID.get(row.titleId);
 return row.season?statsFor(state,episodeUnits(title,row.season)):titleStats(state,title);
}
export function rowStatus(state,row) {
 const title=BY_ID.get(row.titleId);
 if (title.upcoming) return 'upcoming';
 if (title.kind!=='series') return titleStatus(state,title);
 const stats=rowStats(state,row);
 if (stats.watched===stats.total) return 'watched';
 if (stats.watching) return 'watching';
 if (stats.paused) return 'paused';
 if (stats.watched) return 'watching';
 return stats.notStarted===stats.total?'not-started':'unknown';
}
export function filterRows(state,rows,filters) {
 const term=normalizeSearchText(filters.search);
 if (!term && filters.search.trim()) return [];
 const result=rows.filter(row=>{
  const t=BY_ID.get(row.titleId);
  if(filters.collection && filters.collection!=='all' && filters.collection!==t.collection) return false;
  if(filters.kind!=='all' && filters.kind!==t.kind) return false;
  if (filters.continuity!=='all' && filters.continuity!==t.continuity) return false;
  if (filters.scope==='core' && t.optional || filters.scope==='optional' && !t.optional) return false;
  if ((filters.hide || filters.watch!=='all')) {
   const status=rowStatus(state,row);
   if (filters.hide && status==='watched' || filters.watch!=='all' && filters.watch!==status) return false;
  }
  const metadata=t.title+' '+row.release.slice(0,4)+' '+continuityLabels[t.continuity]+(row.season?' season '+row.season:'');
  return !term || normalizeSearchText(metadata+' '+(t.kind==='short'?'Short film Marvel One-Shots':kinds[t.kind])).includes(term);
 });
 const byTitle=(a,b)=>BY_ID.get(a.titleId).title.localeCompare(BY_ID.get(b.titleId).title,'en');
 const progress=row=>{const s=rowStats(state,row);return BY_ID.get(row.titleId).upcoming?0:s.watched/s.total;};
 if (filters.sort==='title') result.sort(byTitle);
 if (filters.sort==='latest') result.sort((a,b)=>b.release.localeCompare(a.release)||byTitle(a,b));
 if (filters.sort==='release') result.sort((a,b)=>a.release.localeCompare(b.release)||byTitle(a,b));
 if (filters.sort==='progress') result.sort((a,b)=>progress(b)-progress(a)||byTitle(a,b));
 return result;
}
