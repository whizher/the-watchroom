import { ALL_UNIT_IDS, BY_ID, viewingUnits, episodeUnits } from './library-catalog.js';
export const STORAGE_KEY = 'mcu-watch-tracker:v1';
export const STATES = ['unknown','not-started','watching','paused','watched'];
export const EMPTY = () => ({schemaVersion:1,progress:{},favorites:[],settings:{theme:'dark',spoilers:false},initialized:true});
export function statusOf(state,id){return state.progress[id]?.status ?? 'unknown';}
export function setStatus(state,id,status){
 if(!ALL_UNIT_IDS.has(id)) throw Error('Unknown content ID');
 if(!STATES.includes(status)) throw Error('Invalid watch status');
 const result={...state,progress:{...state.progress}};
 if(status==='unknown')delete result.progress[id]; else result.progress[id]={status,updatedAt:new Date().toISOString()};
 return result;
}
export function setSeasonStatus(state,titleId,seasonNumber,status){
 const t=BY_ID.get(titleId);if(!t||t.kind!=='series') throw Error('Not a series');
 let out=state;
 for(const id of episodeUnits(t,seasonNumber))out=setStatus(out,id,status);
 return out;
}
export function statsFor(state,ids){
 const statuses=ids.map(id=>statusOf(state,id));
 return {total:ids.length,watched:statuses.filter(s=>s==='watched').length,unknown:statuses.filter(s=>s==='unknown').length,watching:statuses.filter(s=>s==='watching').length,paused:statuses.filter(s=>s==='paused').length,notStarted:statuses.filter(s=>s==='not-started').length};
}
export function titleStats(state,title){return statsFor(state,viewingUnits(title));}
export function titleStatus(state,title){
 const s=titleStats(state,title);
 if(s.watched===s.total) return 'watched';
 if(s.watching>0 || s.watched>0) return 'watching';
 if(s.paused>0) return 'paused';
 if(s.notStarted===s.total)return 'not-started';
 return 'unknown';
}
export function formatStatus(s){return ({unknown:'Unknown', 'not-started':'Not started', watching:'In progress',paused:'Paused',watched:'Watched'})[s]||'Unknown';}
export function validateBackup(data, { forImport = false } = {}) {
 const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
 if (!object(data) || data.schemaVersion !== 1 || !object(data.progress)) {
  throw Error('Unsupported or invalid backup format (schema v1 required).');
 }
 const clean = EMPTY();
 const pairs = Object.entries(data.progress);
 let skipped = 0;
 if (pairs.length > 10000) throw Error('Backup contains too many entries.');
 for (const [id, record] of pairs) {
  if (!ALL_UNIT_IDS.has(id)) {
   if (forImport) throw Error('Unrecognized progress ID: ' + id);
   skipped++;
   continue;
  }
  if (!object(record) || !STATES.includes(record.status)) throw Error('Invalid status record: ' + id);
  if ('updatedAt' in record && forImport &&
      (typeof record.updatedAt !== 'string' || !Number.isFinite(Date.parse(record.updatedAt)))) {
   throw Error('Invalid update time: ' + id);
  }
  if (forImport && 'source' in record && typeof record.source !== 'string') throw Error('Invalid record source: ' + id);
  if (record.status !== 'unknown') {
   clean.progress[id] = { status: record.status };
   if ('updatedAt' in record) clean.progress[id].updatedAt = record.updatedAt;
   if (typeof record.source === 'string') clean.progress[id].source = record.source;
  }
 }
 if (forImport && 'favorites' in data &&
     (!Array.isArray(data.favorites) || data.favorites.some(id => !BY_ID.has(id)))) {
  throw Error('Invalid favorites or unrecognized title ID.');
 }
 if (Array.isArray(data.favorites)) clean.favorites = [...new Set(data.favorites.filter(id => BY_ID.has(id)))];
 if (forImport && 'settings' in data &&
     (!object(data.settings) || ('theme' in data.settings && !['light','dark'].includes(data.settings.theme)) ||
      ('spoilers' in data.settings && typeof data.settings.spoilers !== 'boolean'))) {
  throw Error('Invalid backup preferences.');
 }
 if (object(data.settings)) {
  if ('preferredRoute' in data.settings && typeof data.settings.preferredRoute !== 'string' && forImport) {
   throw Error('Invalid preferred viewing route.');
  }
  clean.settings = { theme: data.settings.theme === 'light' ? 'light' : 'dark', spoilers: data.settings.spoilers === true };
  if ('onboardingDismissed' in data.settings && typeof data.settings.onboardingDismissed!=='boolean' && forImport) {
   throw Error('Invalid onboarding preference.');
  }
  if (typeof data.settings.onboardingDismissed==='boolean') clean.settings.onboardingDismissed=data.settings.onboardingDismissed;
  if (typeof data.settings.preferredRoute === 'string') clean.settings.preferredRoute = data.settings.preferredRoute;
 }
 return { state: clean, skipped, accepted: Object.keys(clean.progress).length };
}
export function mergeBackup(existing,imported){return {...existing,progress:{...existing.progress,...imported.progress},favorites:[...new Set([...existing.favorites,...imported.favorites])],settings:{...existing.settings}};}
export function backupJSON(state){return JSON.stringify({...state,schemaVersion:1,exportedAt:new Date().toISOString(),application:'MCU Watch Tracker'},null,2);}
