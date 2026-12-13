"""Extra synthetic checks. Fault hooks are scoped to single throwaway pages."""
from isolation import *

def acknowledgment(b,s):
 c=context(b,s,sample(['thor']));p=source(c,s)
 p.evaluate("""async()=>{
   const op=crypto.randomUUID(),view=current;
   const copy=()=>navigator.locks.request('mcu-watch-tracker:v1:write',()=>h.commit(view,view.state,'copy',()=>true,op));
   await copy();await copy();window.current=await h.inspect();
 }""")
 assert record(p)['head']['revision']==1
 # The browser commits the actual change but the caller gets a spurious abort.
 p.evaluate("""()=>{
  const d=Object.getOwnPropertyDescriptor(IDBTransaction.prototype,'oncomplete');
  Object.defineProperty(IDBTransaction.prototype,'oncomplete',{...d,set(fn){
   d.set.call(this,this.mode==='readwrite'?()=>{window.lost=true;this.onabort()}:fn)
  }});
 }""")
 assert p.evaluate("save({...current.state,favorites:['iron-man']}).then(v=>lost && v.db.head.revision===2)")
 d=record(p);assert d['active']['favorites']==['iron-man']
 assert not p.evaluate("save({...current.state,favorites:['thor']}).then(()=>true,()=>false)")
 assert record(p)==d
 # Close an actual tab after the transaction completes but before notifying the app.
 p=source(c,s)
 p.evaluate("""()=>{
  const d=Object.getOwnPropertyDescriptor(IDBTransaction.prototype,'oncomplete');
  Object.defineProperty(IDBTransaction.prototype,'oncomplete',{...d,set(fn){
   d.set.call(this,this.mode==='readwrite'?()=>window.didCommit=true:fn)
  }});
  save({...current.state,favorites:['iron-man','thor']})
 }""")
 p.wait_for_function('()=>window.didCommit');p.close()
 p=go(c,s);z=record(p)
 assert z['head']['revision']==3 and z['active']['favorites']==['iron-man','thor'] and z['original']==d['original']
 result=evidence(p);check(c,p);return result

def disappearance(b,s):
 f=sample(['iron-man',ITEM],{'thor':{'status':'paused'}})
 c=context(b,s,f);p=go(c,s);migrate(p);d=record(p)
 q=source(c,s)
 q.evaluate("k=>localStorage.removeItem(k)",KEY)
 p.wait_for_selector('[data-resolve]')
 click(p,'[data-resolve]')
 z=record(p)
 assert z['active']==f and z['anchor']['raw']==None and z['anchor']['lastPresent']==json.dumps(f)
 assert z['original']==d['original'] and raw(p)==None
 legacy(q,f);p.wait_for_selector('[data-resolve]')
 assert 'reappeared' in p.locator('.history-panel').inner_text() and not p.locator('[data-choice]').count()
 click(p,'[data-resolve]')
 assert record(p)['head']['revision']==3
 # A damaged earlier value cannot block exporting the independently verified active row.
 q.evaluate("k=>localStorage.setItem(k,'{')",KEY)
 p.wait_for_selector('[data-snapshot="active"]')
 assert shape(json.loads(download(p,'[data-snapshot="active"]')))==f
 assert p.locator('[data-setting="light"]').is_disabled()
 legacy(q,f)
 p.wait_for_function("()=>!document.querySelector('[data-setting=light]').disabled")
 # Remove only the recovery row. The active digest and original still verify.
 q.evaluate("""n=>new Promise(resolve=>{const r=indexedDB.open(n);r.onsuccess=()=>{
 const db=r.result,t=db.transaction('history','readwrite');t.objectStore('history').delete('previous');
 t.oncomplete=()=>{db.close();resolve()}
 }})""",DB)
 p.reload();p.wait_for_selector('[data-snapshot="active"]')
 assert p.locator('[data-setting="light"]').is_disabled() and shape(json.loads(download(p,'[data-snapshot="active"]')))==f
 q.evaluate("n=>new Promise(resolve=>indexedDB.deleteDatabase(n).onsuccess=()=>resolve(true))",DB)
 p.evaluate("window.dispatchEvent(new Event('pageshow'))")
 p.locator('.notice').filter(has_text='disappeared').wait_for()
 assert not record(p) and p.locator('[data-setting="light"]').is_disabled()
 p.reload();p.wait_for_selector('[data-copy-history]')
 assert not record(p) and 'older' in p.locator('.history-panel').inner_text()
 check(c,p)
 return {'reviewedReappearance':True,'separateActiveExport':True,'missingRowBlocked':True,'simulatedEviction':True}

def rapid(b,s):
 f=sample(['daredevil'],{'daredevil:s1:e1':{'status':'watching','source':'test','updatedAt':'2018-01-01T00:00:00+07:00'},
  'daredevil:s1:e6':{'status':'paused','source':'earlier'}})
 f['settings']['preferredRoute']='my-list'
 c=context(b,s,f);p=go(c,s);migrate(p);nav(p,'watchlist')
 p.locator('[data-action="watch-next"]').evaluate('n=>{n.click();n.click();n.click()}')
 idle(p);d=record(p)
 assert d['head']['revision']==2 and d['active']['progress']['daredevil:s1:e1']['status']=='watched' and len(d['active']['progress'])==2
 click(p,'.feedback-line [data-action="undo"]');assert record(p)['active']==f
 click(p,'[data-action=catalog]');click(p,'[data-row=daredevil] .row-title');click(p,'[data-row=daredevil] .season-disclosure');click(p,'[data-action="inline-advanced"]')
 click(p,'[data-action="season-watched"]')
 assert len(record(p)['active']['progress'])==13
 click(p,'.feedback-line [data-action="undo"]');d=record(p)
 assert d['head']['revision']==5 and d['active']==f and d['previous'] is None
 # Two commits by another writer return to exactly the same contents.
 click(p,'[data-action="episode-toggle"]');q=source(c,s)
 q.evaluate("""async()=>{const a=await save({...current.state,favorites:[]});await save(current.state,'edit',a)}""")
 z=record(p)
 click(p,'.feedback-line [data-action="undo"]')
 assert record(p)==z and z['head']['revision']==8
 result=evidence(p);check(c,p);return result

def opened(b,s):
 for fault in ['blocked','timeout','discovery','denied','locked']:
  c=context(b,s,sample(['thor']))
  if fault=='locked':c.add_init_script("Object.defineProperty(navigator,'locks',{value:{request:async()=>{throw Error('Denied by browser')}}})")
  elif fault=='denied':c.add_init_script("IDBFactory.prototype.open=()=>{throw new DOMException('denied','SecurityError')}")
  elif fault=='blocked':c.add_init_script("IDBFactory.prototype.open=()=>{let r={};queueMicrotask(()=>r.onblocked());return r}")
  else:
   # Shorten only the timeout for deliberately unresponsive calls.
   c.add_init_script("const timer=window.setTimeout;window.setTimeout=(f,d,...rest)=>timer(f,d===8000?40:d,...rest);"+
     ("IDBFactory.prototype.open=()=>({})" if fault=='timeout' else "IDBFactory.prototype.databases=()=>new Promise(()=>{})"))
  p=go(c,s)
  if fault=='locked':
   click(p,'[data-copy-history]');p.locator('.notice').filter(has_text='denied').wait_for()
   assert shape(json.loads(download(p)))==sample(['thor'])
  else:
   assert p.locator('[data-review="import"]').is_disabled()
   assert shape(json.loads(download(p,'[data-snapshot="legacy"]')))==sample(['thor'])
  assert json.loads(raw(p))==sample(['thor'])
  if fault!='discovery':assert p.evaluate("indexedDB.databases().then(ds=>ds.length)") == 0
  check(c,p)
 return {'blockedOpen':True,'openTimeout':True,'discoveryTimeout':True,'deniedAccess':True,'lockRejected':True}

def fiveShorts(b,s):
 shorts=[id for id in full('C4')['favorites'] if id.startswith('one-shot-')]
 first=['iron-man','thor','iron-man-2','iron-man-3','daredevil']
 items=[item for pair in zip(first,shorts) for item in pair]
 f=sample(items);f['settings'].update(preferredRoute='my-list',onboardingDismissed=True)
 c=context(b,s,f);p=go(c,s);migrate(p);q=source(c,s)
 shifted=items[2:]+items[:2]
 q.evaluate("favorites=>save({...current.state,favorites})",shifted)
 q=go(c,s,prefix='old/')
 late=sample(first[1:][::-1]);late['settings'].update(theme='light',spoilers=True)
 oldReplace(q,late);p.wait_for_selector('[data-resolve]')
 assert p.locator('[data-resolve]').is_disabled()
 choices=p.locator('[data-choice]').count()
 for i in range(choices):choose(p,f'[data-choice="{i}"]','earlier')
 assert p.locator('[data-resolve]').is_disabled()
 click(p,'[data-list=expanded]')
 assert len(p.locator('.history-panel ol li').all())==9
 click(p,'[data-resolve]');z=record(p)
 assert z['active']['favorites']==[k for k in shifted if k!='iron-man']
 assert z['active']['settings']==late['settings'] and z['anchor']['agreed']==z['active']
 assert z['previous']['active']['favorites']==shifted
 proof=download(p);restore(p,sample(shorts),proof)
 assert record(p)['active']['favorites']==shorts and record(p)['original']['raw']==json.dumps(f)
 out=evidence(p);check(c,p);return out

def byteLimit(b,s):
 # A large valid local record can be readable but too big to export, even compacted.
 c=context(b,s);q=source(c,s)
 q.evaluate("([k,f])=>{f.progress.thor={status:'paused',source:'x'.repeat(2097152)};localStorage.setItem(k,JSON.stringify(f))}",[KEY,sample(['thor'])])
 p=go(c,s);assert not record(p)
 assert '2 MiB' in p.locator('.notice').inner_text() and not p.locator('[data-copy-history]').count()
 assert raw(p)==raw(q) and p.locator('[data-action=export]').is_disabled()
 check(c,p)
 return {'oversizedCopyRefused':True}

def reconciliationCost(b,s):
 from time import perf_counter
 c=context(b,s,full('C4'));p=go(c,s)
 p.set_default_timeout(16000)
 migrate(p);q=source(c,s)
 incoming=full('021')
 for r in incoming['progress'].values():r['status']='watched'
 t=perf_counter()
 legacy(q,incoming);p.wait_for_selector('[data-resolve]')
 elapsed=(perf_counter()-t)*1000
 assert p.locator('[data-choice]').count()==562
 click(p,'[data-resolve]')
 z=record(p)
 assert len(z['active']['progress'])==567 and z['active']['progress'][ITEM]['status']=='paused'
 assert all(z['active']['progress'][k]==r for k,r in incoming['progress'].items())
 out={'choices':562,'wallMS':elapsed,'after':evidence(p)};check(c,p);return out

def stress(b,s):
 out={}
 for f in [acknowledgment,disappearance,rapid,opened,fiveShorts,byteLimit,reconciliationCost]:
  print(s.mount,f.__name__,file=sys.stderr,flush=True)
  out[f.__name__]=f(b,s)
 return out
if __name__=='__main__':run(stress)
