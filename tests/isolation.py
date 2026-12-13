from harness import *
import subprocess, copy
IDs={'013':('./tests/fixtures/v013/src/catalog.js',551,86),'021':('./src/v021/library-catalog.js',562,88),'C4':('./src/library-catalog.js',567,93)}
def full(ver):
 file,n,m=IDs[ver]
 u,t=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import * as c from '"+file+"';console.log(JSON.stringify([[...c.ALL_UNIT_IDS],[...c.BY_ID.keys()]]))"],cwd=ROOT))
 assert (len(u),len(t))==(n,m)
 f=sample(t[::-1],{i:dict(status='paused',source='synthetic',updatedAt='2012-01-01T00:00:00+07:00') for i in u})
 del f['progress']['thor']['updatedAt']
 if ver!='013':f['settings'].update(preferredRoute='my-list',onboardingDismissed=False)
 return f
def T01(b,s):
 c=context(b,s);p=go(c,s,'')
 assert not p.url.endswith('settings') and raw(p)==None and record(p)==None
 nav(p,'stats');nav(p,'my-list');nav(p,'watchlist')
 assert record(p)==None
 click(p,'.row-save');d=record(p)
 assert d['head']['revision']==1 and not d['original']['present'] and d['original']['raw']==None and len(d['active']['favorites'])==1
 a=evidence(p);check(c,p);return a
def migration(b,s,f):
 text=json.dumps(f,indent=3,ensure_ascii=True)
 c=context(b,s,text);p=go(c,s)
 assert record(p)==None and raw(p)==text
 click(p,'.history-panel [data-action="nav"]')
 assert record(p)==None
 nav(p,'settings');migrate(p)
 d=record(p);assert d['active']==f and d['original']['raw']==text and d['anchor']['raw']==text and raw(p)==text
 assert d['anchor']['agreed']==f and d['previous']==None
 p.reload();p.wait_for_selector('h1')
 assert record(p)==d and not p.locator('[data-copy-history]').count()
 result=evidence(p);check(c,p);return result
def T02(b,s):return migration(b,s,full('013'))
def T03(b,s):return migration(b,s,full('021'))
def T04(b,s):
 a=full('C4');results=[migration(b,s,a)]
 for id in sorted(x for x in a['favorites'] if x.startswith('one-shot-')):
  results.extend([migration(b,s,sample([id])),migration(b,s,sample([],{id:{'status':'watched'}}))])
 assert len(results)==11
 return results
def T05(b,s):
 rawText=json.dumps(sample())
 cases=['{','{}',rawText.replace('"dark"','"light","theme":"dark"'),sample(['alien']),sample(['thor','thor']),sample([],{ITEM:{'status':'unknown'}}),
  sample([],{ITEM:{'status':'paused','updatedAt':'bad'}}),{**sample(),'settings':{'theme':'dark','spoilers':False,'preferredRoute':'xx'}},{**sample(),'x':True}]
 for d in cases:
  c=context(b,s,d);p=go(c,s);assert not record(p) and p.locator('.notice').count() and p.locator('[data-action="export"]').first.is_disabled()
  assert raw(p)==(d if isinstance(d,str) else json.dumps(d));check(c,p)
 for version in [1,2]:
  c=context(b,s,sample());p=source(c,s)
  p.evaluate("""async ([name,v])=>new Promise(done=>{const req=indexedDB.open(name,v);req.onupgradeneeded=()=>req.result.createObjectStore('history').add({},'head');req.onsuccess=()=>{req.result.close();done()}})""",[DB,version])
  p=go(c,s);assert p.locator('.notice').count() and record(p)=={'head':{}}
  check(c,p)
 return {'badInputs':len(cases),'incomplete':1,'future':1}
def T06(b,s):
 c=context(b,s,sample(['iron-man',ITEM]));p=source(c,s);q=source(c,s)
 for x in [p,q]:x.evaluate("()=>{window.result=save(current.state,'copy').then(()=>true,()=>false)}")
 outcomes=[x.evaluate("result") for x in [p,q]]
 assert sum(outcomes)==1
 d=record(p);assert not p.evaluate("save(current.state,'copy').then(()=>true,()=>false)") and record(p)==d
 assert p.evaluate("h.inspect().then(x=>x.mode)")=='active'
 result=evidence(p);check(c,p);return result
def T07(b,s):
 f=sample(['iron-man',ITEM])
 for stop in range(1,6):
  c=context(b,s,f);p=source(c,s)
  p.evaluate("""n=>{const a=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(...args){
    const r=a.apply(this,args);if(--n===0)r.onsuccess=()=>this.transaction.abort();return r}}""",stop)
  assert not p.evaluate("save(current.state,'copy').then(()=>true,()=>false)") and record(p)==None
  assert raw(p)==json.dumps(f)
  check(c,p)
 c=context(b,s,f);p=source(c,s);p.evaluate("save(current.state,'copy')")
 d=record(p);p.close()
 p=source(c,s);assert record(p)==d and p.evaluate('current.mode')=='active'
 p.evaluate("""()=>{const a=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){const r=a.apply(this,args);r.onsuccess=()=>this.transaction.abort();return r}}""")
 assert not p.evaluate("save({...current.state,favorites:[]}).then(()=>true,()=>false)") and record(p)==d
 check(c,p)
 return {'abortedUpgrades':5,'reopenAfterCommit':1,'abortedPut':1}
def T08(b,s):
 evidence_=[]
 for fault in ['Object.defineProperty(navigator,"locks",{value:undefined})',
  'IDBFactory.prototype.databases=()=>Promise.reject(new Error("denied"))',
  'Object.defineProperty(window,"localStorage",{get(){throw Error("denied")}})',
  'IDBObjectStore.prototype.add=function(){throw new DOMException("full","QuotaExceededError")}']:
  c=context(b,s,sample(['thor']));c.add_init_script(fault);p=go(c,s)
  if 'ObjectStore' in fault:click(p,'[data-copy-history]')
  else:assert not p.locator('[data-copy-history]').count()
  q=c.new_page();q.goto(s.url+'styles.css')
  if 'databases=' not in fault:assert record(q)==None
  if 'localStorage' not in fault:
   assert raw(p)==json.dumps(sample(['thor']))
   sel='[data-action="export"]' if 'databases' not in fault else '[data-snapshot="legacy"]'
   assert json.loads(download(p,sel))['favorites']==['thor']
  evidence_.append(fault[:35]);check(c,p)
 return evidence_
def T09(b,s):
 return [checkA(b,s),warm(b,s,'v021'),warm(b,s,'v013')]
def T10(b,s):
 c=context(b,s,sample(['thor']));p=source(c,s);q=go(c,s,prefix='old/')
 legacy(q,sample(['iron-man']))
 assert not p.evaluate("save(current.state,'copy').then(()=>true,()=>false)") and record(p)==None
 p=source(c,s)
 p.evaluate("""k=>{const fn=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(...a){
   const r=fn.apply(this,a);if(a[1]==='previous')r.onsuccess=()=>localStorage.setItem(k,JSON.stringify({...current.state,favorites:['thor']}));return r}}""",KEY)
 assert p.evaluate("save(current.state,'copy').then(v=>v.mode)")=='review'
 d=record(p);assert d['active']['favorites']==['iron-man'] and json.loads(raw(p))['favorites']==['thor']
 c.close();return {'original':d['original']['raw'],'lateLegacy':['thor'],'mode':'review'}
def T11(b,s):
 c=context(b,s,sample(['thor']));p=go(c,s);migrate(p)
 a=source(c,s);q=source(c,s)
 for x,t in [(a,'iron-man'),(q,'thor')]:x.evaluate("id=>{window.result=save({...current.state,favorites:[id]}).then(()=>true,()=>false)}",t)
 assert sum(x.evaluate('result') for x in [a,q])==1 and record(a)['head']['revision']==2
 p.reload();p.wait_for_selector('h1');nav(p,'watchlist')
 click(p,'[data-action="watch-next"]')
 d=record(p);assert d['head']['revision']==3
 q=source(c,s);q.evaluate("save({...current.state,favorites:[]})")
 p.evaluate("window.dispatchEvent(new Event('focus'))")
 p.wait_for_function("()=>document.querySelector('[data-action=undo]').getAttribute('aria-disabled')==='true'")
 assert record(p)['head']['revision']==4
 result=evidence(p);check(c,p);return result
def T12(b,s):
 f=sample(['iron-man',ITEM],{'iron-man':{'status':'paused','source':'old'}})
 c=context(b,s,f);p=go(c,s);migrate(p)
 nav(p,'my-list');click(p,'.row-check')
 d=record(p);assert d['active']['progress']['iron-man']['status']=='watched'
 q=go(c,s,prefix='old/')
 late=sample(['iron-man'],{'thor':{'status':'paused'},'iron-man':{'status':'watching'}})
 oldReplace(q,late)
 nav(p,'settings');p.wait_for_selector('[data-compare]')
 assert record(p)==d and p.locator('[data-resolve]').is_disabled()
 click(p,'.history-panel [data-action="nav"]');assert record(p)==d
 nav(p,'settings')
 choose(p,'[data-choice="0"]','expanded');click(p,'[data-resolve]')
 z=record(p)
 assert z['active']['progress']=={**d['active']['progress'],'thor':{'status':'paused'}} and z['active']['favorites']==f['favorites']
 assert z['previous']['active']==d['active'] and z['original']==d['original']
 result=evidence(p);check(c,p);return result
def T13(b,s):
 c=context(b,s,sample(['iron-man',ITEM,'thor']));p=go(c,s);migrate(p)
 q=go(c,s,prefix='old/');oldReplace(q,sample(['thor','iron-man']))
 p.wait_for_selector('[data-compare]')
 assert p.locator('[data-resolve]').is_disabled()
 click(p,'[data-list="earlier"]')
 ordered=p.locator('.history-panel ol li').all_inner_texts()
 i=next(index for index,label in enumerate(ordered) if 'Item 47' in label)
 if i!=1:click(p,f'[data-place="{i}"][data-dir="{1-i}"]')
 click(p,'[data-resolve]')
 assert record(p)['active']['favorites']==['thor',ITEM,'iron-man']
 result=evidence(p);check(c,p);return result
def T14(b,s):
 f=sample(['iron-man','thor'],{'iron-man':{'status':'watched'}});f['settings']['onboardingDismissed']=False
 c=context(b,s,f);p=go(c,s);migrate(p)
 q=go(c,s,prefix='old/');oldReplace(q,sample(['iron-man']))
 p.wait_for_selector('[data-compare]')
 assert p.locator('[data-choice]').count()==3
 for i,v in enumerate(['earlier','expanded','earlier']):choose(p,f'[data-choice="{i}"]',v)
 click(p,'[data-resolve]');d=record(p)
 assert d['active']['settings']['onboardingDismissed']==False and d['active']['favorites']==['iron-man'] and not d['active']['progress']
 p.reload();p.wait_for_selector('h1');assert not p.locator('[data-compare],[data-resolve],[data-choice],.notice').count() and record(p)==d
 result=evidence(p);check(c,p);return result

def reviewFile(p,what,mode,data):
 panel='#'+what+'-tools'
 if not p.locator(panel).evaluate('x=>x.open'):click(p,panel+' summary')
 upload(p,'#'+what+'-file',data);choose(p,'#'+what+'-method',mode)
 click(p,'[data-review="'+what+'"]')
 p.locator(panel+' [data-confirm]').wait_for()
def restore(p,data,proof=None,mode='replace'):
 reviewFile(p,'import',mode,data)
 if proof:upload(p,'#proof-file',proof)
 click(p,'#import-tools [data-confirm]')
 p.wait_for_selector('#import-tools [data-confirm]',state='hidden',timeout=15000)
 idle(p)
def convert(p,target,data):
 reviewFile(p,'copy',target,data)
 return download(p,'#copy-tools [data-confirm]')
def archived(c,s,target):
 if target=='v021':return go(c,s,prefix='old/')
 p=go(c,s,'','early/');click(p,'[data-action="nav"][data-value="data"]:visible')
 return p
def confirmed(p,target,f):
 if target=='v021':
  if p.locator('details.restore').evaluate('n=>n.open'):click(p,'details.restore summary')
  oldReplace(p,f)
 else:
  upload(p,'#import-file',f);p.locator('#merge-backup').set_checked(False)
  p.once('dialog',lambda d:d.accept())
  with p.expect_event('dialog'):p.locator('[data-action="import"]').click()
 p.wait_for_function("v=>JSON.stringify(JSON.parse(localStorage.getItem('mcu-watch-tracker:v1')).favorites)===JSON.stringify(v)",arg=(json.loads(f) if isinstance(f,bytes) else f)['favorites'])
def shape(f):return {k:f[k] for k in ('schemaVersion','progress','favorites','settings','initialized')}
def T15(b,s):
 f=full('C4');c=context(b,s);p=go(c,s)
 restore(p,f)
 d=record(p);data=download(p);assert shape(json.loads(data))==f and set(json.loads(data))==set(f)|{'application','exportedAt'}
 results={}
 for target in ['v021','v013']:
  reduced=convert(p,target,data)
  sub=context(b,s);q=archived(sub,s,target)
  confirmed(q,target,reduced);z=json.loads(raw(q))
  assert z==shape(json.loads(reduced))==full(target[1:])
  assert not sub.errors;sub.close()
  results[target]=[len(z['progress']),len(z['favorites'])]
 assert record(p)==d
 restore(p,data,mode='merge')
 assert record(p)['active']==f and record(p)['original']==d['original']
 check(c,p);return results

def T16(b,s):
 f=full('C4')
 for x in f['progress'].values():x.update(status='not-started',updatedAt='2012-01-02T03:04:05+07:00',source='synthetic-history')
 f['favorites'].reverse();limit=2097152
 enc=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':')).encode()
 f['progress']['iron-man']['source']='x'*(limit-len(enc(f))-2048)
 small=enc(f);assert len(small)==2095087
 c=context(b,s);p=go(c,s);p.set_default_timeout(25000)
 restore(p,small);data=download(p)
 assert len(data)==2095161 and shape(json.loads(data))==f
 d=record(p);p.reload();p.wait_for_selector('h1');restore(p,data)
 assert record(p)['active']==f
 f['progress']['iron-man']['source']+='z'*(limit-len(data))
 restore(p,enc(f),data);exact=download(p);assert len(exact)==limit
 prior=record(p);f['progress']['iron-man']['source']+='z'
 assert len(enc(f))<limit
 for mode,blob in [('replace',enc(f)),('merge',sample([],{ 'thor':{'status':'watched','source':'ü'*8000}}))]:
  upload(p,'#import-file',blob);choose(p,'#import-method',mode)
  if not p.locator('#import-tools').evaluate('n=>n.open'):click(p,'#import-tools summary')
  click(p,'[data-review="import"]')
  p.locator('.toast').filter(has_text='exceed').wait_for()
  assert not p.locator('#import-tools [data-confirm]').count() and record(p)==prior
 check(c,p)
 return {'original':len(small),'exportBytes':len(data),'exact':len(exact),'rejected':2,'sha256':hashlib.sha256(exact).hexdigest()}

def T17(b,s):
 c=context(b,s,sample(['thor',ITEM],{'iron-man':{'status':'paused','source':'old'}}));p=go(c,s)
 migrate(p);d=record(p);proof=download(p)
 change=sample(['iron-man'])
 reviewFile(p,'import','replace',change)
 click(p,'#import-tools [data-cancel]');assert record(p)==d
 reviewFile(p,'import','replace',change);upload(p,'#proof-file',change)
 click(p,'#import-tools [data-confirm]')
 p.locator('.toast').filter(has_text='does not match').wait_for()
 assert record(p)==d
 choose(p,'#import-method','merge');assert not p.locator('#import-tools [data-confirm]').count()
 reviewFile(p,'import','replace',change)
 upload(p,'#import-file',proof);assert not p.locator('#import-tools [data-confirm]').count()
 reviewFile(p,'import','replace',change);upload(p,'#proof-file',proof)
 q=source(c,s)
 q.evaluate("()=>{navigator.locks.request('mcu-watch-tracker:v1:write',()=>new Promise(done=>window.unlock=done))}")
 q.wait_for_function('()=>!!window.unlock')
 p.locator('#import-tools [data-confirm]').click()
 p.wait_for_function('async()=>!!(await navigator.locks.query()).pending.length')
 upload(p,'#proof-file',change)
 q.evaluate('unlock()');idle(p);assert record(p)==d
 reviewFile(p,'import','replace',change);upload(p,'#proof-file',proof)
 q.evaluate("save({...current.state,favorites:['iron-man','thor']})")
 click(p,'#import-tools [data-confirm]');p.wait_for_timeout(160)
 assert record(p)['head']['revision']==2 and record(p)['active']['progress']==d['active']['progress']
 p.reload();p.wait_for_selector('h1');proof=download(p);restore(p,change,proof)
 z=record(p);assert z['original']==d['original'] and z['previous']['active']==shape(json.loads(proof))
 assert z['active']==change
 result=evidence(p);check(c,p);return result

def T18(b,s):
 out={}
 for target in ['v021','v013']:
  f=sample(['iron-man',ITEM,'thor','iron-man-2'],{ITEM:{'status':'paused','source':'keep'},'iron-man':{'status':'watched'}})
  c=context(b,s);p=go(c,s);restore(p,f);d=record(p)
  proof=download(p);reduced=convert(p,target,proof)
  p.close();q=archived(c,s,target)
  confirmed(q,target,reduced);assert shape(json.loads(raw(q)))==shape(json.loads(reduced))
  edited=sample(['iron-man-2','iron-man']);edited['settings']['theme']='light'
  confirmed(q,target,edited);q.close()
  p=go(c,s);assert record(p)==d
  click(p,'[data-downgrade] summary');click(p,'[data-manual]')
  assert p.locator('[data-resolve]').is_disabled() and record(p)==d
  choose(p,'#target-edition',target);upload(p,'#full-before',proof);upload(p,'#reduced-before',reduced)
  click(p,'[data-pair]');p.wait_for_selector('[data-choice]')
  for i in range(p.locator('[data-choice]').count()):choose(p,f'[data-choice="{i}"]','earlier')
  click(p,'[data-list="earlier"]')
  click(p,'[data-resolve]')
  z=record(p)
  assert z['active']['progress']=={ITEM:f['progress'][ITEM]} and z['active']['settings']['theme']=='light'
  assert [id for id in z['active']['favorites'] if id!=ITEM]==edited['favorites'] and ITEM in z['active']['favorites']
  assert z['previous']['active']==f and z['original']==d['original'] and json.loads(raw(p))==edited
  out[target]=evidence(p);check(c,p)
 return out
def T19(b,s):
 c=context(b,s,sample(['iron-man',ITEM]));p=go(c,s);migrate(p)
 proof=download(p);restore(p,sample(['thor']),proof);z=record(p)
 q=go(c,s,'','safe/')
 assert q.locator('[data-review="import"]').is_disabled()
 assert shape(json.loads(download(q)))==z['active']
 assert shape(json.loads(download(q,'[data-snapshot="previous"]')))==z['previous']['active']
 assert record(q)==z
 q.evaluate("""async n=>new Promise(done=>{const r=indexedDB.open(n);r.onsuccess=()=>{let db=r.result;const t=db.transaction('history','readwrite');t.objectStore('history').put({},'active');t.oncomplete=()=>{db.close();done()}}})""",DB)
 q.reload();q.wait_for_selector('h1')
 assert q.locator('[data-action="export"]').is_disabled()
 assert shape(json.loads(download(q,'[data-snapshot="original"]')))==z['previous']['active']
 assert record(q)['active']=={}
 check(c,q);return {'expanded':digest(z['active']),'checkpoint':digest(z['previous']['active']),'corruptActiveBlocked':True}

def T20(b,s):
 import re
 main=ROOT/'dist';safe=ROOT/'fallback'
 html=(main/'index.html').read_text()
 js=next(main.glob('*.js'));css=next(main.glob('*.css'))
 attacks={'entry':(js.name,(OLD/'src/app.js').read_text()),'css':(css.name,(OLD/'styles.css').read_text()),
  'missing':(js.name,None),'style-marker':('',html.replace('data-build="','data-build="bad')),
  'no-style-integrity':('',re.sub(' integrity="[^"]+"','',html,count=1)),
  'no-script-integrity':('',re.sub(' integrity="[^"]+"','',html)),
  'mode':('',html.replace('data-mode="expanded"','data-mode="recovery"')),
  'catalog':('',html.replace('data-catalog="tier-a"','data-catalog="other"')),
  'recovery-css':(css.name,next(safe.glob('*.css')).read_text()),
  'recovery-js':(js.name,next(safe.glob('*.js')).read_text()),
  'stale-html':('',(OLD/'index.html').read_text().replace('./src/app.js','./'+js.name))}
 for tag,(path,body) in attacks.items():
  c=context(b,s,sample(['thor']));p=c.new_page()
  p.route(s.url+path,lambda r:r.abort() if body is None else r.fulfill(status=200,content_type='text/css' if path.endswith('css') else 'text/javascript' if path else 'text/html',body=body))
  p.goto(s.url,wait_until='networkidle')
  assert not p.locator('button,select').count() and not record(p) and p.evaluate('legacyWrites')==0,tag
  p.unroute(s.url+path);p.reload();p.wait_for_selector('h1');assert not record(p)
  c.close()
 c=context(b,s);p=go(c,s,'');click(p,'[data-action="catalog"]')
 p.locator('#library-search').fill('Agent Carter')
 assert p.locator('.watch-row').count()==2 and '2013' in p.locator('[data-row="one-shot-agent-carter"] .row-check').get_attribute('aria-label')
 nav(p,'settings');assert p.locator('[data-review="import"]').count()
 check(c,p);return list(attacks)
def T21(b,s):
 c=context(b,s,sample(['iron-man']));p=go(c,s);migrate(p)
 old=source(c,s);d=record(p)
 q=c.new_page()
 # A test-only browser graph. No application files on disk are changed.
 code=(ROOT/'src/epochs.js').read_text().replace('export const epoch=','const rootEpoch=')
 code+="\nexport const epoch=await nextEpoch(rootEpoch,works,[...works,['fixture','Fixture','movie',2099,['fixture']]]);"
 q.route('**/src/epochs.js',lambda r:r.fulfill(content_type='text/javascript',body=code))
 q.goto(s.url+'styles.css')
 q.evaluate("""async url=>{const m=await import(url+'src/history.js');const view=await m.inspect();
 if(view.mode!=='promote')throw Error(view.mode+view.problem);
 await navigator.locks.request('mcu-watch-tracker:v1:write',()=>m.commit(view,view.state,'promote'))}""",s.url)
 z=record(q);assert z['head']['floor']==2 and z['head']['epoch']==2 and z['active']==d['active'] and z['original']==d['original']
 assert z['head']['lineage']==d['head']['lineage']
 assert not old.evaluate("save({...current.state,favorites:[]}).then(()=>true,()=>false)")
 click(p,'[data-setting="light"]')
 assert record(p)==z and p.evaluate('legacyWrites')==0
 p.reload();p.wait_for_selector('.notice')
 assert p.locator('[data-setting="light"]').is_disabled()
 check(c,p);return {'epoch':2,'floor':2,'old':digest(d['active']),'after':digest(z['active']),'newUnitsRecorded':0}

def T22(b,s):
 c=context(b,s,sample(['iron-man']));c.add_init_script('window.BroadcastChannel=undefined')
 p=go(c,s);migrate(p);q=go(c,s,prefix='built/')
 click(q,'[data-setting="light"]')
 assert record(p)['head']['revision']==2
 click(p,'[data-setting="spoilers"]')
 assert record(p)['head']['revision']==2
 p.evaluate("window.dispatchEvent(new Event('pageshow'))")
 p.wait_for_function("()=>document.documentElement.dataset.theme==='light'")
 z=record(p)
 other=context(b,s);r=go(other,s)
 assert record(r)==None;check(other,r)
 with site(s.mount) as fresh:
  r=go(c,fresh);assert record(r)==None
 assert record(p)==z
 check(c,p);return {'separateProfile':True,'separateOrigin':True,'sameOriginPaths':True,'missedChannel':True}

def warm(b,s,target):
 prefix='early/' if target=='v013' else 'old/'
 c=context(b,s,sample(['iron-man']))
 original=s.mapping[prefix];s.policy='private, max-age=3600'
 try:
  q=archived(c,s,target);q.close()
  s.policy='no-store'
  p=go(c,s);migrate(p)
  nav(p,'watchlist');click(p,'[data-action="catalog"]');click(p,'[data-row="one-shot-item-47"] .row-save')
  z=record(p);assert ITEM in z['active']['favorites']
  s.mapping[prefix]=ROOT/'dist';n=len(s.log);q=archived(c,s,target)
  cacheHits=q.evaluate("performance.getEntriesByType('resource').filter(x=>x.transferSize===0).length")
  assert len(s.log)==n,(s.log[n:],target)
  confirmed(q,target,sample(['thor']))
  assert record(p)==z
  nav(p,'settings');p.wait_for_selector('[data-resolve]');assert record(p)==z
  check(c,p);return {'target':target,'served':0,'resourceHits':cacheHits,'expanded':digest(z)}
 finally:
  s.mapping[prefix]=original;s.policy='no-store'

failures=[]
def matrix(b,s):
 import traceback
 report={}
 for key,fn in list(globals().items()):
  if len(key)!=3 or not key.startswith('T') or not key[1:].isdigit() or (sys.argv[1:] and key not in sys.argv[1:]):continue
  try:
   report[key]=fn(b,s);print(s.mount,key,'OK',file=sys.stderr,flush=True)
  except Exception:
   traceback.print_exc();report[key]='FAILED';failures.append((s.mount,key))
  finally:
   for c in b.contexts:c.close()
 return report
if __name__=='__main__':
 run(matrix)
 if failures:sys.exit(str(failures))
