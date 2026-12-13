import {compatibleCopy} from './compatibility.js';
import * as prior from './v013/catalog.js';
import {parseInput,equal} from './portable.js';
import {ALL_UNIT_IDS,BY_ID} from './v021/library-catalog.js';
const unique=ids=>[...new Set(ids)];
const shared=(a,b)=>a.filter(id=>b.includes(id));
const shifted=(a,b)=>!equal(shared(a,b),shared(b,a));

// Take a chosen ordering and insert runs unique to the other list between
// their nearest surviving neighbors. A missing or crossed anchor needs review.
function weave(a,b,members){
 const first=shared(a,members),second=shared(b,members);
 const order=first.slice();
 let ambiguous=false;
 for(let i=0;i<second.length;){
  if(first.includes(second[i])){i++;continue;}
  const start=i;
  while(i<second.length && !first.includes(second[i]))i++;
  const left=start?order.indexOf(second[start-1])+1:0;
  const right=i<second.length?order.indexOf(second[i]):order.length;
  if(left!==right)ambiguous=true;
  order.splice(left,0,...second.slice(start,i));
 }
 return {order,ambiguous};
}
export function arrange(expanded,earlier,members){
 const a=weave(expanded,earlier,members),b=weave(earlier,expanded,members);
 return {expanded:a.order,earlier:b.order,ambiguous:a.ambiguous||b.ambiguous};
}
const membership=s=>Object.fromEntries(s.favorites.map(id=>[id,true]));
const blank={progress:{},settings:{},favorites:[]};
// Override only the review inputs, never the stored baselines.
export function returnPair(view,full,reduced,target){
 const manual=!full && !reduced;
 if(!manual&&!equal(compatibleCopy(full,target).backup,reduced))throw Error('The starting files do not match. Use manual review or select the original pair.');
 const anchor={...view.db.anchor,raw:JSON.stringify(manual?view.state:reduced),agreed:manual?view.state:full};
 return {...view,manual,target,db:{...view.db,anchor}};
}
export function review(view,choices={}){
 const {db,raw,earlier,state}=view,{anchor}=db;
 const baseline=anchor.raw??anchor.lastPresent;
 const base=baseline==null?blank:parseInput(baseline,true);
 const now=raw===null?blank:earlier;
 const proposed=structuredClone(state),members=membership(state);
 const changes=[],protectedItems=[];
 for(const area of ['progress','settings','favorites']){
  const read=s=>area==='favorites'?membership(s):s[area];
  const [l0,l,e0,e]=[base,now,anchor.agreed,state].map(read);
  for(const id of unique([...Object.keys(l0),...Object.keys(l)])){
   if(equal(l0[id],l[id]) || equal(l[id],e[id]))continue;
   const key=area+'.'+id;
   const removed=l[id]===undefined;
   const oldOnly=view.target==='v013' || view.manual;
   if(removed && (raw===null || (oldOnly && ((area==='progress'&&!prior.ALL_UNIT_IDS.has(id))||
     (area==='favorites'&&!prior.BY_ID.has(id)) || (area==='settings'&&!['theme','spoilers'].includes(id)))) || (area==='progress'&&!ALL_UNIT_IDS.has(id)) ||
    (area==='favorites'&&!BY_ID.has(id)))){
    protectedItems.push({area,id});continue;
   }
   const required=view.manual || anchor.lastPresent!==undefined || removed || !equal(l0[id],e0[id]) || !equal(e0[id],e[id]) ||
    anchor.touched.includes(area==='favorites'?'favorites':key);
   changes.push({area,id,key,earlier:l[id],expanded:e[id],required});
   if(choices[key]==='earlier'||(!required && !choices[key])){
    const target=area==='favorites'?members:proposed[area];
    if(removed)delete target[id];else target[id]=l[id];
   }
  }
 }
 const orders=arrange(state.favorites,now.favorites,Object.keys(members));
 const moving=shifted(base.favorites,now.favorites);
 const displaced=state.favorites.some((id,i,all)=>members[id] && !now.favorites.includes(id) &&
  [all[i-1],all[i+1]].some(adjacent=>adjacent&&!members[adjacent]));
 const needsOrder=displaced || orders.ambiguous || ((moving||changes.some(c=>c.area==='favorites')) && !equal(orders.earlier,orders.expanded));
 proposed.favorites=orders.expanded;
 return {changes,protectedItems,orders,needsOrder,proposed};
}
