// Marvel Watch Tracker — curated offline catalog, reviewed November 23, 2026.
// No artwork is fetched or copied. Dates are original U.S. openings or season premieres. Scheduled releases are marked separately.
export const CATALOG_REVIEWED = '2026-11-23';
// Episode names are intentionally omitted to minimize spoilers; identifiers are stable.
const filmRows = [
// id | title | year | minutes | release YYYY-MM-DD | era | continuity | chronology hint
['iron-man','Iron Man',2008,126,'2008-05-02','infinity','mcu',30],
['incredible-hulk','The Incredible Hulk',2008,112,'2008-06-13','infinity','mcu',32],
['iron-man-2','Iron Man 2',2010,124,'2010-05-07','infinity','mcu',31],
['thor','Thor',2011,115,'2011-05-06','infinity','mcu',33],
['captain-america-first-avenger','Captain America: The First Avenger',2011,124,'2011-07-22','infinity','mcu',10],
['the-avengers','The Avengers',2012,143,'2012-05-04','infinity','mcu',40],
['iron-man-3','Iron Man 3',2013,130,'2013-05-03','infinity','mcu',41],
['thor-dark-world','Thor: The Dark World',2013,112,'2013-11-08','infinity','mcu',40.5],
['captain-america-winter-soldier','Captain America: The Winter Soldier',2014,136,'2014-04-04','infinity','mcu',43],
['guardians-galaxy','Guardians of the Galaxy',2014,121,'2014-08-01','infinity','mcu',44],
['avengers-age-ultron','Avengers: Age of Ultron',2015,141,'2015-05-01','infinity','mcu',48],
['ant-man','Ant-Man',2015,117,'2015-07-17','infinity','mcu',49],
['captain-america-civil-war','Captain America: Civil War',2016,147,'2016-05-06','infinity','mcu',54],
['doctor-strange','Doctor Strange',2016,115,'2016-11-04','infinity','mcu',59],
['guardians-galaxy-2','Guardians of the Galaxy Vol. 2',2017,136,'2017-05-05','infinity','mcu',45],
['spider-man-homecoming','Spider-Man: Homecoming',2017,133,'2017-07-07','infinity','mcu',58],
['thor-ragnarok','Thor: Ragnarok',2017,130,'2017-11-03','infinity','mcu',64],
['black-panther','Black Panther',2018,134,'2018-02-16','infinity','mcu',56],
['avengers-infinity-war','Avengers: Infinity War',2018,149,'2018-04-27','infinity','mcu',66],
['ant-man-wasp','Ant-Man and the Wasp',2018,118,'2018-07-06','infinity','mcu',65.5],
['captain-marvel','Captain Marvel',2019,124,'2019-03-08','infinity','mcu',20],
['avengers-endgame','Avengers: Endgame',2019,181,'2019-04-26','infinity','mcu',71],
['spider-man-far-from-home','Spider-Man: Far From Home',2019,129,'2019-07-02','infinity','mcu',79],
['black-widow','Black Widow',2021,134,'2021-07-09','multiverse','mcu',55],
['shang-chi','Shang-Chi and the Legend of the Ten Rings',2021,132,'2021-09-03','multiverse','mcu',76.5],
['eternals','Eternals',2021,156,'2021-11-05','multiverse','mcu',80],
['spider-man-no-way-home','Spider-Man: No Way Home',2021,148,'2021-12-17','multiverse','mcu',83],
['doctor-strange-multiverse-madness','Doctor Strange in the Multiverse of Madness',2022,126,'2022-05-06','multiverse','mcu',84],
['thor-love-thunder','Thor: Love and Thunder',2022,119,'2022-07-08','multiverse','mcu',91],
['black-panther-wakanda-forever','Black Panther: Wakanda Forever',2022,161,'2022-11-11','multiverse','mcu',88],
['ant-man-quantumania','Ant-Man and the Wasp: Quantumania',2023,125,'2023-02-17','multiverse','mcu',96],
['guardians-galaxy-3','Guardians of the Galaxy Vol. 3',2023,150,'2023-05-05','multiverse','mcu',97],
['the-marvels','The Marvels',2023,105,'2023-11-10','multiverse','mcu',98],
['deadpool-wolverine','Deadpool & Wolverine',2024,128,'2024-07-26','multiverse','mcu-multiverse',101],
['captain-america-brave-new-world','Captain America: Brave New World',2025,118,'2025-02-14','multiverse','mcu',104.5],
['thunderbolts','Thunderbolts*',2025,126,'2025-05-02','multiverse','mcu',105],
['fantastic-four-first-steps','The Fantastic Four: First Steps',2025,115,'2025-07-25','multiverse','mcu-multiverse',106],
['spider-man-brand-new-day','Spider-Man: Brand New Day',2026,145,'2026-07-31','multiverse','mcu',109],
['avengers-doomsday','Avengers: Doomsday',2026,null,'2026-12-18','multiverse','mcu-multiverse',120],
];

const seriesRows = [
// id, title, continuity, saga, required, [[season, year, episodes, releaseDate, chronologyHint]]
['daredevil','Daredevil','defenders','defenders',true,[[1,2015,13,'2015-04-10',46],[2,2016,13,'2016-03-18',52],[3,2018,13,'2018-10-19',63.5]]],
['jessica-jones','Jessica Jones','defenders','defenders',true,[[1,2015,13,'2015-11-20',47],[2,2018,13,'2018-03-08',61],[3,2019,13,'2019-06-14',65]]],
['luke-cage','Luke Cage','defenders','defenders',true,[[1,2016,13,'2016-09-30',52.5],[2,2018,13,'2018-06-22',63]]],
['iron-fist','Iron Fist','defenders','defenders',true,[[1,2017,13,'2017-03-17',53],[2,2018,10,'2018-09-07',63.25]]],
['the-defenders','The Defenders','defenders','defenders',true,[[1,2017,8,'2017-08-18',53.5]]],
['the-punisher','The Punisher','defenders','defenders',true,[[1,2017,13,'2017-11-17',58.5],[2,2019,13,'2019-01-18',64.5]]],
['daredevil-born-again','Daredevil: Born Again','mcu','multiverse',true,[[1,2025,9,'2025-03-04',104],[2,2026,8,'2026-03-24',108]]],
['wandavision','WandaVision','mcu','multiverse',true,[[1,2021,9,'2021-01-15',76]]],
['falcon-winter-soldier','The Falcon and the Winter Soldier','mcu','multiverse',true,[[1,2021,6,'2021-03-19',77]]],
['loki','Loki','mcu','multiverse',true,[[1,2021,6,'2021-06-09',72],[2,2023,6,'2023-10-05',99]]],
['what-if','What If...?','mcu-multiverse','multiverse',false,[[1,2021,9,'2021-08-11',73],[2,2023,9,'2023-12-22',100],[3,2024,8,'2024-12-22',102]]],
['hawkeye','Hawkeye','mcu','multiverse',true,[[1,2021,6,'2021-11-24',85]]],
['moon-knight','Moon Knight','mcu','multiverse',true,[[1,2022,6,'2022-03-30',87]]],
['ms-marvel','Ms. Marvel','mcu','multiverse',true,[[1,2022,6,'2022-06-08',90]]],
['she-hulk','She-Hulk: Attorney at Law','mcu','multiverse',true,[[1,2022,9,'2022-08-18',89]]],
['secret-invasion','Secret Invasion','mcu','multiverse',true,[[1,2023,6,'2023-06-21',97.5]]],
['echo','Echo','mcu','multiverse',true,[[1,2024,5,'2024-01-09',88.5]]],
['agatha-all-along','Agatha All Along','mcu','multiverse',true,[[1,2024,9,'2024-09-18',102]]],
['ironheart','Ironheart','mcu','multiverse',true,[[1,2025,6,'2025-06-24',92]]],
['eyes-of-wakanda','Eyes of Wakanda','mcu','multiverse',false,[[1,2025,4,'2025-08-01',5]]],
['your-friendly-neighborhood-spider-man','Your Friendly Neighborhood Spider-Man','alternate','multiverse',false,[[1,2025,10,'2025-01-29',102]]],
['marvel-zombies','Marvel Zombies','alternate','multiverse',false,[[1,2025,4,'2025-09-24',109]]],
['wonder-man','Wonder Man','mcu','multiverse',true,[[1,2026,8,'2026-01-27',107]]],
['visionquest','VisionQuest','mcu','multiverse',true,[[1,2026,8,'2026-10-13',111]]],
['agent-carter','Agent Carter','legacy-tv','infinity',false,[[1,2015,8,'2015-01-06',12],[2,2016,10,'2016-01-19',13]]],
['agents-of-shield','Agents of S.H.I.E.L.D.','legacy-tv','infinity',false,[[1,2013,22,'2013-09-24',42],[2,2014,22,'2014-09-23',46],[3,2015,22,'2015-09-29',51],[4,2016,22,'2016-09-20',58],[5,2017,22,'2017-12-01',64],[6,2019,13,'2019-05-10',73],[7,2020,13,'2020-05-27',75]]],
['x-men-97','X-Men \'97','alternate','multiverse',false,[[1,2024,10,'2024-03-20',101],[2,2026,10,'2026-07-01',109]]]
];

const specialsRows = [
['werewolf-by-night','Werewolf by Night',2022,54,'2022-10-07','multiverse','mcu',94],
['guardians-holiday-special','The Guardians of the Galaxy Holiday Special',2022,44,'2022-11-25','multiverse','mcu',96],
['punisher-one-last-kill','The Punisher: One Last Kill',2026,50,'2026-05-12','defenders','mcu',108.5]
];

const legacyFilmRows = [
['x-men-2000','X-Men',2000,104,'2000-07-14'],
['spider-man-2002','Spider-Man',2002,121,'2002-05-03'],
['x2','X2',2003,133,'2003-05-02'],
['spider-man-2-2004','Spider-Man 2',2004,127,'2004-06-30'],
['x-men-last-stand','X-Men: The Last Stand',2006,103,'2006-05-26'],
['spider-man-3-2007','Spider-Man 3',2007,139,'2007-05-04'],
['x-men-first-class','X-Men: First Class',2011,131,'2011-06-03'],
['amazing-spider-man','The Amazing Spider-Man',2012,136,'2012-07-03'],
['the-wolverine','The Wolverine',2013,126,'2013-07-26'],
['x-men-days-future-past','X-Men: Days of Future Past',2014,131,'2014-05-23'],
['amazing-spider-man-2','The Amazing Spider-Man 2',2014,142,'2014-05-02'],
['deadpool-2016','Deadpool',2016,108,'2016-02-12'],
['x-men-apocalypse','X-Men: Apocalypse',2016,143,'2016-05-27'],
['logan','Logan',2017,137,'2017-03-03'],
['deadpool-2','Deadpool 2',2018,119,'2018-05-18'],
['dark-phoenix','Dark Phoenix',2019,113,'2019-06-07'],
['new-mutants','The New Mutants',2020,94,'2020-08-28']
];

export const CATALOG = [
 ...filmRows.map(([id,title,year,runtime,release,saga,continuity,chronology])=>({id,title,year,runtime,release,saga,continuity,chronology,kind:'movie',upcoming:id==='avengers-doomsday',optional:false})),
 ...seriesRows.map(([id,title,continuity,saga,required,seasons])=>({id,title,continuity,saga,kind:'series',optional:!required,year:seasons[0][1],release:seasons[0][3],seasons:seasons.map(([number,year,episodes,release,chronology])=>({number,year,episodes,release,chronology}))})),
 ...specialsRows.map(([id,title,year,runtime,release,saga,continuity,chronology])=>({id,title,year,runtime,release,saga,continuity,chronology,kind:'special',optional:id==='werewolf-by-night'})),
 ...legacyFilmRows.map(([id,title,year,runtime,release])=>({id,title,year,runtime,release,saga:'legacy',continuity:'legacy',chronology:null,kind:'movie',optional:true})),
];

export const BY_ID = new Map(CATALOG.map(x=>[x.id,x]));
export const CORE = CATALOG.filter(x=>!['legacy','legacy-tv','alternate'].includes(x.continuity));
export const CONTENT_SOURCES = [
 {label:'Marvel theatrical catalog',url:'https://www.marvel.com/movies'},
 {label:'Disney+ MCU timeline guide (Japan)',url:'https://www.disneyplus.com/ja-jp/explore/articles/mcu-series'},
 {label:'Disney+ X-Men ’97 season 2 episode guide',url:'https://www.disneyplus.com/explore/articles/x-men-97-season-2'},
 {label:'Disney+ MCU movie release guide (Nov 2026)', url:'https://www.disneyplus.com/explore/articles/marvel-movies-in-order'},
 {label:'Disney+ Born Again season 2 (2026)', url:'https://www.disneyplus.com/explore/articles/daredevil-born-again-season-2'},
 {label:'Disney+ VisionQuest release information', url:'https://www.disneyplus.com/explore/articles/marvel-visionquest'},
 {label:'Disney: The Punisher — One Last Kill', url:'https://thewaltdisneycompany.com/news/the-punisher-one-last-kill/'},
 {label:'Sony Pictures: Spider-Man — Brand New Day', url:'https://www.sonypictures.com/movies/spidermanbrandnewday'},
 {label:'Marvel Television series episode reference (cross-check)', url:'https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_television_series_(Marvel_Television)'},
];

export function unitsFor(title){
 if(title.kind==='series') return title.seasons.flatMap(s=>Array.from({length:s.episodes},(_,i)=>`${title.id}:s${s.number}:e${i+1}`));
 return [title.id];
}
export function seasonKey(titleId, number){return `${titleId}:s${number}`;}
export function seasonUnits(title, number){const s=title.seasons.find(x=>x.number===number);return s ? Array.from({length:s.episodes},(_,i)=>`${title.id}:s${number}:e${i+1}`) : [];}
// Older v1 backups may use this slot. It remains editable separately from the nine released episodes.
export const ARCHIVED_EPISODE = 'x-men-97:s2:e10';
export function episodeUnits(title, number) {
 const ids = seasonUnits(title, number);
 return title.id === 'x-men-97' && number === 2 ? ids.filter(id => id !== ARCHIVED_EPISODE) : ids;
}
export function viewingUnits(title) {
 return title.kind === 'series' ? title.seasons.flatMap(s => episodeUnits(title, s.number)) : [title.id];
}
export const ALL_UNIT_IDS = new Set(CATALOG.flatMap(unitsFor));

export function getRouteDefinitions(){
 const toSteps = titles => titles.flatMap(x=>x.kind==='series' ? x.seasons.map(s=>({id:seasonKey(x.id,s.number),titleId:x.id,season:s.number,release:s.release,chronology:s.chronology})) : [{id:x.id,titleId:x.id,season:null,release:x.release,chronology:x.chronology}]);
 const byRelease = (a,b)=>a.release.localeCompare(b.release)||a.id.localeCompare(b.id);
 const release = toSteps(CORE).sort(byRelease);
 const infinity = toSteps(CATALOG.filter(t=>t.saga==='infinity' && t.continuity==='mcu')).sort(byRelease);
 const multiverse = toSteps(CATALOG.filter(t=>t.saga==='multiverse' && !['legacy','legacy-tv','alternate'].includes(t.continuity))).sort(byRelease);
 const chronology = toSteps(CORE.filter(t=>!t.upcoming)).sort((a,b)=>(a.chronology??999)-(b.chronology??999)||byRelease(a,b));
 const defendersIDs = ['daredevil:s1','jessica-jones:s1','daredevil:s2','luke-cage:s1','iron-fist:s1','the-defenders:s1','the-punisher:s1','jessica-jones:s2','luke-cage:s2','iron-fist:s2','daredevil:s3','the-punisher:s2','jessica-jones:s3','daredevil-born-again:s1','daredevil-born-again:s2','punisher-one-last-kill'];
 const m = new Map(toSteps(CORE).map(x=>[x.id,x]));
 const defenders = defendersIDs.map(id=>m.get(id)).filter(Boolean);
 const infinityPrepIDs = ['iron-man','captain-america-first-avenger','the-avengers','captain-america-winter-soldier','guardians-galaxy','avengers-age-ultron','captain-america-civil-war','doctor-strange','thor-ragnarok','black-panther','avengers-infinity-war','avengers-endgame'];
 const doomsdayPrepIDs = ['the-avengers','avengers-age-ultron','captain-america-civil-war','avengers-infinity-war','avengers-endgame','loki:s1','loki:s2','spider-man-no-way-home','doctor-strange-multiverse-madness','deadpool-wolverine','fantastic-four-first-steps','thunderbolts'];
 const defs = [
 {id:'release',name:'MCU Release Order',eyebrow:'Release pathway',description:'U.S. theatrical openings and season premieres. Each season stays together. Upcoming entries follow released entries.',steps:release},
 {id:'chronological',name:'MCU Chronological',eyebrow:'Approximate story order',description:'A curated, approximate story order informed by Disney+ timeline guides. Seasons stay together. Anthologies, overlapping stories and branching timelines can span several stops.',steps:chronology},
 {id:'infinity',name:'Infinity Saga',eyebrow:'Phases 1–3',description:'The theatrical Infinity Saga, from Iron Man to Far From Home.',steps:infinity},
 {id:'multiverse',name:'Multiverse Saga',eyebrow:'2021 onward',description:'A selection of MCU films and series in U.S. release order, including connected multiverse stories. Announced releases are labeled.',steps:multiverse},
 {id:'defenders',name:'Defenders Saga',eyebrow:'Street-level route',description:'The original 13 Netflix seasons in premiere order, followed by two seasons of Born Again and the Punisher special as curated follow-ups.',steps:defenders},
 {id:'infinity-prep',name:'Infinity War & Endgame Prep',eyebrow:'Curated essentials',description:'A selective route, not an exhaustive continuity requirement.',steps:infinityPrepIDs.map(id=>m.get(id)).filter(Boolean)},
 {id:'doomsday-prep',name:'Doomsday Prep',eyebrow:'Curated crossover prep',description:'Pre-release preparation based on prior films and series. Connections are editorial suggestions, not confirmed plot requirements.',steps:doomsdayPrepIDs.map(id=>m.get(id)).filter(Boolean)}
 ];
 return defs;
}
