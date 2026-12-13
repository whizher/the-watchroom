from harness import *
from statistics import median
metric_js="""async ({rootSelector,epis,id,inline,inlineStore})=>{
 const app=document.querySelector('#app'),root=document.querySelector(rootSelector),toggle=root.querySelector('[data-action="episode-toggle"][data-id="'+id+':s1:e1"]');
 if(root.querySelectorAll('.episode-editor select').length!==epis||!toggle)throw Error('Episode editor count');
 if(inline)toggle.scrollIntoView({block:'center',behavior:'instant'});else root.scrollTop=root.scrollHeight;
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const pos=()=>inline?scrollY:root.scrollTop, times=[];let replace=0,lost=0,displacement=0,shift=0;const key='mcu-watch-tracker:v1';
 const get=async()=>{
  const progress=inlineStore?JSON.parse(localStorage.getItem(key)).progress:await new Promise((res,rej)=>{
   const r=indexedDB.open('mcu-watch-tracker:history:v2');r.onsuccess=()=>{
    const db=r.result,q=db.transaction('history').objectStore('history').get('active');
    q.onsuccess=()=>{res(q.result.progress);db.close()};q.onerror=rej;};r.onerror=rej;
  });
  return progress[id+':s1:e1']?.status??'unknown';
 };
 for(let i=0;i<16;i++){
  toggle.focus({preventScroll:true});const t=toggle.getBoundingClientRect().top,y=pos(),prior=await get(),s=performance.now();
  toggle.click();if(app.hasAttribute('aria-busy'))await new Promise(resolve=>{const observer=new MutationObserver(()=>{if(!app.hasAttribute('aria-busy')){observer.disconnect();resolve()}});observer.observe(app,{attributes:true,attributeFilter:['aria-busy']})});
  const after=document.querySelector(rootSelector);after.getBoundingClientRect();times.push(performance.now()-s);
  replace+=Number(root!==after||!toggle.isConnected);lost+=Number(document.activeElement!==toggle);
  displacement=Math.max(displacement,Math.abs(toggle.getBoundingClientRect().top-t));shift=Math.max(shift,Math.abs(pos()-y));
  if((await get())!==(prior==='watched'?'unknown':'watched'))throw Error('Incorrect saved episode after edit '+i);
 }
 return {edits:times.length,timesMS:times,replacements:replace,lostFocus:lost,maxScrollDisplacementCSSpx:shift,maxTargetDisplacementCSSpx:displacement};
}"""
def trial(b,h,base,id,num,inline):
 h.mapping['compare/']=Path(os.environ['C4_DIST']) if base else ROOT/'dist'
 f=sample();f['settings']['onboardingDismissed']=True
 c=context(b,h,f);p=go(c,h,'#settings','compare/');p.set_viewport_size({'width':360,'height':800})
 if not base:migrate(p)
 nav(p,'watchlist');click(p,'[data-action="catalog"]');p.locator('#library-search').fill('Daredevil' if id=='daredevil' else 'Agents of S.H.I.E.L.D.')
 sel=f'[data-row="{id}"]'
 click(p,sel+' .row-title')
 if inline:
  for d in p.locator(sel+' .season-disclosure').all():
   n=d.get_attribute('data-season');d.click();idle(p);click(p,sel+' [data-action="inline-advanced"][data-season="'+n+'"]')
  root=sel
 else:
  click(p,sel+' [data-action="open"]');click(p,'.dialog [data-action="detail-toggle"]');root='.dialog'
 p.evaluate("()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})))")
 x=p.evaluate(metric_js,dict(rootSelector=root,epis=num,id=id,inline=inline,inlineStore=base))
 x.update(build='C4' if base else 'C4.2',title=id,mode='inline' if inline else 'dialog',episodes=num,median=median(x['timesMS']),max=max(x['timesMS']))
 assert not c.errors,c.errors
 if not base:assert record(p)['head']['revision']==17 and p.evaluate('legacyWrites')==0
 c.close()
 print(x['build'],id,x['mode'],round(x['median'],2),round(x['max'],2),x['lostFocus'],x['replacements'],file=sys.stderr,flush=True)
 return x
def bench(b,s):
 return [trial(b,s,base,id,num,inline) for rep in range(3) for id,num in [('daredevil',39),('agents-of-shield',136)] for inline in (False,True) for base in ([False,True] if rep==1 else [True,False])]
if __name__=='__main__':run(bench)
