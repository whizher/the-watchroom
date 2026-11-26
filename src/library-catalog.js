// The version 4 catalog is also the ID manifest used when making a v0.1.3 copy.
import * as baseline from './catalog.js';
export {CORE, ARCHIVED_EPISODE, unitsFor, viewingUnits, episodeUnits, seasonKey, seasonUnits, getRouteDefinitions} from './catalog.js';
export const CATALOG_REVIEWED='2026-11-25';

const additions=[
 {id:'i-am-groot',title:'I Am Groot',kind:'series',continuity:'mcu-shorts',saga:'multiverse',optional:true,
  year:2022,release:'2022-08-10',seasons:[
   {number:1,year:2022,release:'2022-08-10',episodes:5},
   {number:2,year:2023,release:'2023-09-06',episodes:5}]},
 {id:'x-men-origins-wolverine',title:'X-Men Origins: Wolverine',kind:'movie',continuity:'legacy',saga:'legacy',
  optional:true,year:2009,release:'2009-05-01',runtime:107}
];
export const CATALOG=[...baseline.CATALOG,...additions];
export const BY_ID=new Map(CATALOG.map(t=>[t.id,t]));
export const ALL_UNIT_IDS=new Set(CATALOG.flatMap(baseline.unitsFor));
export const CONTENT_SOURCES=[...baseline.CONTENT_SOURCES,
 {label:'Disney+ · I Am Groot original shorts',url:'https://press.disneyplus.com/news/disney-plus-unveils-key-art-and-launch-date-for-i-am-groot-shorts'},
 {label:'Disney+ · I Am Groot season 2',url:'https://press.disneyplus.com/news/disney-plus-marvel-studios-i-am-groot-season-2-streaming-september-6'},
 {label:'20th Century Studios · X-Men Origins: Wolverine',url:'https://www.20thcenturystudios.com/movies/x-men-origins-wolverine'},
 {label:'Disney · Avengers: Doomsday release date',url:'https://movies.disney.com/avengers-doomsday'}
];
