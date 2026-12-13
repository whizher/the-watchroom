from isolation import *
from time import monotonic
facts={}
screens=Path(os.environ.get('SCREENS','../screens'));screens.mkdir(exist_ok=True)
def settle(p):p.evaluate("()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})))")
def audit(p,screen,scan=False):
 settle(p)
 x=p.evaluate("""()=>{let d=document.querySelector('.dialog'),w=document.querySelectorAll('.row-save,.row-check'),a=document.querySelector('.row-main .art');
 const box=n=>n.getBoundingClientRect();
 const colors=getComputedStyle(document.documentElement);
 const lum=k=>{
  const rgb=(k==='white'?'#ffffff':colors.getPropertyValue('--'+k).trim()).slice(1).match(/../g).map(x=>parseInt(x,16)/255);
  return rgb.reduce((a,x,i)=>a+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0);
 };
 const contrast=Object.fromEntries(['text bg','muted bg','text panel2','white red2','gold bg','control bg'].map(pair=>{
  const [one,two]=pair.split(' ').map(lum);
  return [pair,Number(((Math.max(one,two)+.05)/(Math.min(one,two)+.05)).toFixed(2))];
 }));
 return {contrast,vw:innerWidth,vh:innerHeight,theme:document.documentElement.dataset.theme,width:document.documentElement.scrollWidth,panel:d?[d.clientWidth,d.scrollWidth]:null,
 monogram:a?[box(a).width,box(a).height]:null,
 tooSmall:[...w].filter(n=>Math.min(box(n).width,box(n).height)<44).length,
 clipped:[...document.querySelectorAll('.history-panel button,.history-panel label,.history-panel li,.row-title,.row-title strong,.file-review .button,.list-caption,.collection label,.review-output,.dialog-head h2')].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1).map(n=>n.className)} }""")
 x['screen']=screen;facts['layouts'].append(x)
 if x['width']>x['vw'] or x['panel'] and x['panel'][1]>x['panel'][0]+1 or x['tooSmall'] or x['clipped']:facts['errors'].append(x)
 if x['monogram']:assert abs(x['monogram'][1]-x['monogram'][0]*1.5)<1
 assert all(value >= (3 if key.startswith(('gold','control')) else 4.5) for key,value in x['contrast'].items())
 if scan:
  result=p.evaluate("""async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return {version:axe.version,violations:r.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.slice(0,5).map(n=>[n.target,n.failureSummary])})),incomplete:r.incomplete.map(t=>t.id),passes:r.passes.length}}""")
  facts['scans'].append(dict(screen=screen,vw=x['vw'],theme=x['theme'],**result))

def view(b,s):
 global facts
 results={}
 s.mapping['c4/']=Path(os.environ['C4_DIST'])
 sizes=[(320,700),(360,800),(390,844),(768,1024),(1024,768),(1366,900),(844,390),(640,320)]
 for edition in ['C4','C4.2']:
  facts={'layouts':[],'scans':[],'keyboard':[],'errors':[],'reviewMS':[]};results[edition]=facts
  base=edition=='C4'
  for theme in ['dark','light']:
   f=sample(['iron-man','thor'],{'iron-man':{'status':'paused','source':'synthetic'}})
   f['settings']['theme']=theme
   c=context(b,s,f);c.add_init_script(path=os.environ['AXE'])
   p=go(c,s,'#settings','c4/' if base else '')
   def screen(key):
    for w,h in sizes:
     p.set_viewport_size({'width':w,'height':h})
     audit(p,key,w in (320,1366))
     if not base and s.mount=='/' and ((w==390 and theme=='dark') or (w==1366 and theme=='light')) and key in ('migration','reconciliation','recovery','shorts'):
      p.evaluate("()=>{const e=document.querySelector('.toast');if(!e)scrollTo(0,0)}")
      if p.locator('.toast').count():p.locator('.toast').wait_for(state='detached')
      p.evaluate("scrollTo(0,0)")
      if key=='shorts':p.locator('.collection').evaluate("n=>n.scrollIntoView({block:'start'})")
      p.screenshot(path=screens/f'{key}-{theme}-{w}.png')
    p.set_viewport_size({'width':390,'height':844})
    print(s.mount,edition,theme,key,len(facts['errors']),sum(len(x['violations']) for x in facts['scans']),file=sys.stderr,flush=True)
   if not base:
    screen('migration')
    p.locator('[data-copy-history]').focus();p.keyboard.press('Enter');idle(p)
    assert record(p)['active']==f
   nav(p,'watchlist');click(p,'[data-action="catalog"]')
   choose(p,'[data-filter="collection"]','one-shots')
   assert p.locator('.watch-row').count()==5
   screen('shorts')
   click(p,'[data-action="filters"]');screen('filters');click(p,'[data-action="filters"]')
   ac='[data-row="one-shot-agent-carter"]'
   p.locator(ac+' .row-title').focus();p.keyboard.press('Tab')
   assert p.locator(ac+' .row-check').evaluate('n=>n===document.activeElement')
   p.keyboard.press('Shift+Tab')
   assert p.locator(ac+' .row-title').evaluate("n=>n===document.activeElement && getComputedStyle(n).outlineWidth==='3px'")
   p.keyboard.press('Enter');p.locator('.dialog').wait_for()
   assert 'Agent Carter, short, 2013' in p.locator('.dialog').aria_snapshot()
   p.keyboard.press('Escape');p.locator('.dialog').wait_for(state='detached')
   assert p.locator(ac+' .row-title').evaluate("n=>n===document.activeElement")
   p.keyboard.press('Tab');p.keyboard.press('Space');idle(p)
   current=lambda:json.loads(raw(p)) if base else record(p)['active']
   assert current()['progress']['one-shot-agent-carter']['status']=='watched'
   msg=p.locator('#announcements').inner_text();assert 'Agent Carter' in msg
   p.locator('.feedback-line [data-action="undo"]').press('Enter');idle(p)
   assert current()['progress']==f['progress']
   assert p.evaluate("()=>matchMedia('(prefers-reduced-motion: reduce)').matches&&getComputedStyle(document.querySelector('main')).animationName==='none'")
   facts['keyboard'].append({'theme':theme,'name':p.locator(ac).aria_snapshot(),'return':True,'announcement':msg})
   click(p,'[data-row="one-shot-a-funny-thing-happened-on-the-way-to-thors-hammer"] .row-title');screen('long-title-dialog')
   p.keyboard.press('Escape');p.locator('.dialog').wait_for(state='detached')
   choose(p,'[data-filter="collection"]','all');p.locator('#library-search').fill('Agent Carter')
   screen('two-carters')
   click(p,'[data-row="agent-carter"] .row-title');click(p,'[data-row="agent-carter"] .season-disclosure');screen('series')
   nav(p,'my-list');screen('my-list');nav(p,'stats');click(p,'.catalog-note summary');screen('stats')
   nav(p,'settings')
   reviewFile(p,'copy','v021',f);screen('copy');click(p,'#copy-tools [data-cancel]')
   reviewFile(p,'import','replace',sample());screen('restore');click(p,'#import-tools [data-cancel]')
   if not base:
    q=go(c,s,prefix='old/')
    late=sample(['thor','iron-man'],{'thor':{'status':'watched'}});late['settings']['theme']=theme
    oldReplace(q,late);p.wait_for_selector('[data-choice]');screen('reconciliation')
    assert p.locator('[data-resolve]').is_disabled()
    p.locator('[data-choice="0"]').focus()
    p.keyboard.press('ArrowDown');p.keyboard.press('Enter')
    assert p.locator('[data-choice="0"]').evaluate('n=>n===document.activeElement')
    if not p.locator('[data-choice="0"]').input_value():choose(p,'[data-choice="0"]','expanded')
    click(p,'[data-list="expanded"]')
    p.locator('[data-resolve]').focus()
    elapsed=p.evaluate("""async()=>{const t=performance.now();document.activeElement.click();const main=document.querySelector('#app');
     while(main.hasAttribute('aria-busy'))await new Promise(r=>setTimeout(r,1));return performance.now()-t}""")
    facts['reviewMS'].append(elapsed)
    assert record(p)['head']['kind']=='review'
    p=go(c,s,'','safe/');screen('recovery')
    assert not p.evaluate('legacyWrites')
   assert not facts['errors'] and not any(a['violations'] for a in facts['scans']),facts['errors']
   assert not c.errors,c.errors
   c.close()
 return results
if __name__=='__main__':run(view)
