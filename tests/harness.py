"""Synthetic-only. Run against this checkout and an unchanged v0.2.1 dist."""
import json, os, sys, threading, contextlib
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OLD=Path(os.environ['OLD_DIST']).resolve()
DB="mcu-watch-tracker:history:v2"
KEY="mcu-watch-tracker:v1"
ITEM='one-shot-item-47'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def translate_path(self,path):
  import urllib.parse
  name=urllib.parse.urlsplit(path).path[len(self.server.mount):]
  root=ROOT if name.startswith('src/') or name=='styles.css' else ROOT/'dist'
  for prefix,folder in self.server.mapping.items():
   if name.startswith(prefix):
    name=name[len(prefix):];root=folder;break
  if not self.path.startswith(self.server.mount) or '..' in name or name.startswith('/') or '.git' in name:return '/dev/null/not-found'
  return str(root/(name or 'index.html'))
 def do_GET(self):
  self.server.log.append(self.path);super().do_GET()
 def end_headers(self):
  self.send_header('Cache-Control',getattr(self.server,'policy','no-store'));super().end_headers()
@contextlib.contextmanager
def site(mount):
 s=ThreadingHTTPServer(('127.0.0.1',0),Handler);s.mount=mount;s.log=[]
 s.mapping={'old/':OLD,'early/':ROOT/'tests/fixtures/v013','built/':ROOT/'dist','safe/':ROOT/'fallback'}
 s.url='http://127.0.0.1:'+str(s.server_port)+mount
 threading.Thread(target=s.serve_forever,daemon=True).start()
 try:yield s
 finally:s.shutdown();s.server_close()
def sample(fav=None,progress=None):
 return dict(schemaVersion=1,progress=progress or {},favorites=fav or [],settings=dict(theme='dark',spoilers=False),initialized=True)
def context(b,s,raw=None):
 state={'cookies':[],'origins':[]}
 if raw!=None:
  state['origins']=[dict(origin=s.url[:-len(s.mount)],localStorage=[{'name':KEY,'value':raw if isinstance(raw,str) else json.dumps(raw)}])]
 c=b.new_context(storage_state=state,viewport={'width':390,'height':844},reduced_motion='reduce')
 c.set_default_timeout(5500);c.errors=[]
 c.on('page',lambda p:p.on('pageerror',lambda e:c.errors.append(str(e))))
 c.add_init_script("""window.legacyWrites=0;for(const k of ['clear','setItem','removeItem']){
 const f=Storage.prototype[k];Storage.prototype[k]=function(...a){if(this===localStorage)legacyWrites++;return f.apply(this,a)}}""")
 return c
def record(p):
 return p.evaluate("""async name=>{if(!(await indexedDB.databases()).some(d=>d.name===name))return null;
 const request=indexedDB.open(name);const db=await new Promise(r=>request.onsuccess=()=>r(request.result));
 try{const t=db.transaction('history'),store=t.objectStore('history'),keys=store.getAllKeys(),values=store.getAll();
 await new Promise(r=>t.oncomplete=r);return Object.fromEntries(keys.result.map((k,i)=>[k,values.result[i]]))}finally{db.close()}}""",DB)
def source(c,s):
 p=c.new_page();p.goto(s.url+'styles.css')
 p.evaluate("""async url=>{window.h=await import(url+'src/history.js');window.current=await h.inspect();
 window.save=(next,kind='edit',view=current)=>navigator.locks.request('mcu-watch-tracker:v1:write',()=>h.commit(view,next,kind))}""",s.url)
 return p
def checkA(b,s):
 raw=json.dumps(sample(['iron-man',ITEM],{'thor':{'status':'paused','source':'outside'}}),indent=3)
 c=context(b,s,raw);p=source(c,s)
 assert p.evaluate('current.mode')=='copy' and record(p)==None
 p.evaluate("save(current.state,'copy')")
 d=record(p);assert set(d)=={'active','anchor','head','original','previous'}
 assert d['original']['raw']==raw and d['active']==json.loads(raw) and d['head']['revision']==1
 assert not p.evaluate("save(current.state,'copy').then(()=>true,()=>false)")
 assert record(p)==d and p.evaluate("legacyWrites")==0
 q=c.new_page();q.goto(s.url+'old/#settings')
 q.locator('[data-setting="light"]').click()
 q.wait_for_function("()=>legacyWrites===1")
 assert q.evaluate("k=>JSON.parse(localStorage.getItem(k)).settings.theme",KEY)=='light'
 assert record(p)==d and p.evaluate("h.inspect().then(x=>x.mode)")=='review'
 assert not c.errors,c.errors
 c.close()
 return {'revision':1,'original':d['head']['migration'],'unchangedAfterLegacyWrite':True}
def run(fn):
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage'])
  for mount in ['/','/the-watchroom/']:
   with site(mount) as s: print(json.dumps({'mount':mount,'browser':b.version,'result':fn(b,s)}),flush=True)
  b.close()
if __name__=='__main__':run(checkA)
import hashlib
def digest(d):
 return hashlib.sha256(json.dumps(d,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
def evidence(p):
 d=record(p)
 return {'original':digest(d['original']),'active':digest(d['active']),'raw':digest(raw(p)),
         'revision':d['head']['revision'],'lineage':d['head']['lineage'],'operation':d['head']['kind'],
         'legacyWrites':p.evaluate("legacyWrites"),'seal':d['head']['seal']}
def raw(p):return p.evaluate("key=>localStorage.getItem(key)",KEY)
def go(c,s,hash='#settings',prefix=None):
 p=c.new_page();p.goto(s.url+(os.getenv('MOUNT','') if prefix is None else prefix)+hash)
 try:p.wait_for_selector('h1',timeout=9000)
 except:print('Load error',c.errors,p.locator('body').inner_text()[:400]);raise
 return p
def idle(p):p.wait_for_function("()=>!document.querySelector('#app').hasAttribute('aria-busy')")
def click(p,sel):
 p.locator(sel).first.click();idle(p)
def nav(p,key):click(p,'a[data-value="'+key+'"]:visible')
def choose(p,sel,val):
 p.locator(sel).first.select_option(val);idle(p)
def upload(p,sel,d):
 p.locator(sel).set_input_files(dict(name='watchroom.json',mimeType='application/json',buffer=d if isinstance(d,bytes) else json.dumps(d).encode()))
def download(p,sel='[data-action="export"]'):
 with p.expect_download() as dl:click(p,sel)
 assert not dl.value.failure()
 return dl.value.path().read_bytes()
def legacy(p,f):p.evaluate("([key,f])=>localStorage.setItem(key,JSON.stringify(f))",[KEY,f])
def oldReplace(p,data):
 click(p,'details.restore summary');upload(p,'#import-file',data)
 p.locator('#merge-backup').set_checked(False);confirm=[]
 def ok(d):confirm.append(d.message);d.accept()
 p.once('dialog',ok)
 with p.expect_event('dialog'):p.locator('[data-action="import"]').click()
 p.wait_for_function("()=>legacyWrites>0");idle(p);assert len(confirm)==1
def migrate(p):click(p,'[data-copy-history]');assert record(p)['head']['revision']==1
def check(c,p):
 assert not c.errors,c.errors
 assert p.evaluate('legacyWrites')==0
 c.close()
