import {CATALOG, CORE, BY_ID, getRouteDefinitions, episodeUnits, viewingUnits} from './library-catalog.js';
import {statusOf, statsFor, titleStats} from './model.js';

const fixedRoutes = getRouteDefinitions();
export const DEFAULT_ROUTE = 'release';
export function preferredRoute(state) {
 const id = state.settings.preferredRoute;
 return id === 'my-list' || fixedRoutes.some(r => r.id === id) ? id : DEFAULT_ROUTE;
}

export function routesFor(state) {
 const steps = state.favorites.flatMap(id => {
  const title = BY_ID.get(id);
  if (!title) return [];
  if (title.kind !== 'series') return [{id, titleId:id, release:title.release}];
  return title.seasons.map(s => ({id:id+':s'+s.number, titleId:id, season:s.number, release:s.release}));
 });
 return [...fixedRoutes, {id:'my-list', name:'My List', eyebrow:'Your saved order',
  description:'Titles you added, in the order you choose.', steps}];
}

export function routeUnits(route) {
 const seen = new Set(), units = [];
 for (const step of route.steps) {
  const title = BY_ID.get(step.titleId);
  if (!title || title.upcoming) continue;
  const ids = step.season ? episodeUnits(title,step.season) : viewingUnits(title);
  for (const id of ids) {
   if (seen.has(id)) continue;
   seen.add(id);
   units.push({id, titleId:title.id, stepId:step.id, season:step.season ?? null});
  }
 }
 return units;
}

function activityTime(record) {
 const time = record?.updatedAt;
 if (typeof time !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|T.*(?:Z|[+-]\d{2}:?\d{2})$)/i.test(time)) return -Infinity;
 const ms = Date.parse(time);
 return Number.isFinite(ms) ? ms : -Infinity;
}
function mostRecent(units, state) {
 let best, bestTime = -Infinity;
 for (const unit of units) {
  const time = activityTime(state.progress[unit.id]);
  if (!best || time > bestTime) { best = unit; bestTime = time; }
 }
 return best;
}
export function recommend(state, route) {
 const units = routeUnits(route).map((unit,index) => ({...unit,index,status:statusOf(state,unit.id)}));
 const empty = {unit:null,earlier:null};
 if (!units.length) return {...empty,kind:route.steps.length?'upcoming':'empty'};
 if (units.every(u=>u.status==='watched')) return {...empty,kind:'complete'};
 const watching = units.filter(u=>u.status==='watching');
 const pausedTitles = new Set(units.filter(u=>u.status==='paused').map(u=>u.titleId));
 const activeTitles = new Set(watching.map(u=>u.titleId));
 const eligible = units.filter(u=>u.status!=='watched' && u.status!=='paused' &&
  (!pausedTitles.has(u.titleId) || activeTitles.has(u.titleId)));
 if (!eligible.length) return {...empty,kind:'paused'};
 function pick(kind,unit) {
  return {kind,unit,earlier:eligible.find(u=>u.index<unit.index) ?? null};
 }
 if (watching.length) return pick('resume',mostRecent(watching,state));
 const latest = mostRecent(units.filter(u=>u.status==='watched' && !pausedTitles.has(u.titleId)),state);
 if (latest) {
  const dated = Number.isFinite(activityTime(state.progress[latest.id]));
  const nextInSeason = dated && eligible.find(u=>u.stepId===latest.stepId && u.index>latest.index);
  const within = nextInSeason || eligible.find(u=>u.stepId===latest.stepId);
  if (within) return pick('continuation',within);
  // Following a completed stop may leave earlier gaps. Return the first gap separately.
  if (dated) {
   const after = eligible.find(u=>u.index>latest.index);
   if (after) return pick('next',after);
  }
 }
 const first = eligible[0];
 const fresh = !Object.keys(state.progress).some(id=>releasedUnits.has(id) && statusOf(state,id)!=='unknown');
 return pick(fresh?'fresh':first.status==='unknown'?'unconfirmed':'next',first);
}


const releasedIds = titles => titles.filter(t=>!t.upcoming).flatMap(viewingUnits);
const releasedUnits = new Set(releasedIds(CATALOG));
const coreUnits = new Set(releasedIds(CORE));
export function scopeIds(scope) {return scope==='core' ? coreUnits : releasedUnits;}
export function scopeStats(state, ids) {
 const eligible=[...new Set(ids)].filter(id=>releasedUnits.has(id));
 const stats=statsFor(state,eligible);
 const recorded=stats.total-stats.unknown;
 const percentage=n=>stats.total ? Math.round(n/stats.total*1000)/10 : null;
 return {...stats,recorded,completion:percentage(stats.watched),coverage:percentage(recorded)};
}
export function visibleFavorites(state,hideWatched) {
 return state.favorites.filter(id=>{
  const t=BY_ID.get(id);
  if (!t) return false;
  if (!hideWatched || t.upcoming) return true;
  const s=titleStats(state,t);return s.watched<s.total;
 });
}
export function moveFavorite(state,id,direction,hideWatched) {
 if (direction!==1 && direction!==-1) return state;
 const visible=visibleFavorites(state,hideWatched),index=visible.indexOf(id);
 const neighbor=index>=0 && visible[index+direction];
 if (!neighbor) return state;
 const favorites=state.favorites.slice();
 const a=favorites.indexOf(id),b=favorites.indexOf(neighbor);
 [favorites[a],favorites[b]]=[favorites[b],favorites[a]];
 return {...state,favorites};
}
