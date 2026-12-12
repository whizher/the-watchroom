// A cached pre-expansion page must not open the expanded manifest for editing.
if(typeof document!=='undefined' && document.getElementById('app') && document.getElementById('app').dataset.catalog!=='tier-a'){
 throw Error('The page and catalog do not match. Reload before editing.');
}
import * as baseline from './catalog.js';
export {CORE, ARCHIVED_EPISODE, unitsFor, viewingUnits, episodeUnits, seasonKey, seasonUnits, getRouteDefinitions} from './catalog.js';
export const CATALOG_REVIEWED='2026-12-12';

// Standalone shorts use the title ID itself. Never extend the frozen core or fixed routes.
const oneShots=[
 ['one-shot-the-consultant','The Consultant','2011-09-13'],
 ['one-shot-a-funny-thing-happened-on-the-way-to-thors-hammer',"A Funny Thing Happened on the Way to Thor's Hammer",'2011-10-25'],
 ['one-shot-item-47','Item 47','2012-09-25'],
 ['one-shot-agent-carter','Agent Carter','2013-09-03'],
 ['one-shot-all-hail-the-king','All Hail the King','2014-02-04']
].map(([id,title,release])=>({id,title,release,year:Number(release.slice(0,4)),kind:'short',
 collection:'one-shots',continuity:'mcu-shorts',optional:true}));

const additions=[
 {id:'i-am-groot',title:'I Am Groot',kind:'series',continuity:'mcu-shorts',saga:'multiverse',optional:true,
  year:2022,release:'2022-08-10',seasons:[
   {number:1,year:2022,release:'2022-08-10',episodes:5},
   {number:2,year:2023,release:'2023-09-06',episodes:5}]},
 {id:'x-men-origins-wolverine',title:'X-Men Origins: Wolverine',kind:'movie',continuity:'legacy',saga:'legacy',
  optional:true,year:2009,release:'2009-05-01',runtime:107}
];
export const CATALOG=[...baseline.CATALOG,...additions,...oneShots];
export const BY_ID=new Map(CATALOG.map(t=>[t.id,t]));
export const ALL_UNIT_IDS=new Set(CATALOG.flatMap(baseline.unitsFor));
export const CONTENT_SOURCES=[...baseline.CONTENT_SOURCES,
 {label:'Disney D23 · Marvel One-Shots',url:'https://d23.com/a-to-z/marvel-one-shots/'},
 {label:'One-Shot home release dates (cross-check)',url:'https://en.wikipedia.org/wiki/Marvel_One-Shots'},
 {label:'Disney+ · I Am Groot original shorts',url:'https://press.disneyplus.com/news/disney-plus-unveils-key-art-and-launch-date-for-i-am-groot-shorts'},
 {label:'Disney+ · I Am Groot season 2',url:'https://press.disneyplus.com/news/disney-plus-marvel-studios-i-am-groot-season-2-streaming-september-6'},
 {label:'20th Century Studios · X-Men Origins: Wolverine',url:'https://www.20thcenturystudios.com/movies/x-men-origins-wolverine'},
 {label:'Disney · Avengers: Doomsday release date',url:'https://movies.disney.com/avengers-doomsday'}
];
