"""Browser UI harness: Chromium navigation is administrator-blocked in this runtime.
An equivalent inline-module bundle is used with a mock localStorage to exercise UI controls.
This is not evidence of real-origin browser persistence on a deployed Site.
"""
from pathlib import Path
import re, json, tempfile
from playwright.sync_api import sync_playwright
root=Path(__file__).parent.parent
html=(root/'index.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '',html)
html=html.replace('<link rel="stylesheet" href="./styles.css" />',f'<style>{(root/"styles.css").read_text()}</style>')
code=''
for path in ['src/catalog.js','src/model.js','src/app.js']:
    source=(root/path).read_text()
    source=re.sub(r'^import .*?;\s*$', '',source,flags=re.M)
    source=re.sub(r'\bexport\s+(?=(?:const|function)\b)','',source)
    code+=source+'\n'
mock='''const __mcu_storage=window.__mcu_storage||(window.__mcu_storage={});Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:(k)=>__mcu_storage[k]||null,setItem:(k,v)=>{__mcu_storage[k]=String(v)},removeItem:(k)=>{delete __mcu_storage[k]}}});'''
html=html.replace('<script type="module" src="./src/app.js"></script>',f'<script>(function(){{{mock+code}}})();</script>')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(accept_downloads=True,viewport={'width':1365,'height':900})
 page=ctx.new_page();errors=[];page.on('pageerror',lambda x:errors.append(str(x)))
 page.set_content(html)
 assert page.locator('.stat strong').first.inner_text()=='0'
 page.locator('.nav-item[data-value="library"]').click()
 page.locator('#library-search').fill('Iron Man')
 assert page.locator('.card').count()>=3
 page.locator('[data-filter="kind"]').select_option('movie')
 assert all('Movie' in c for c in page.locator('.card .card-meta').all_text_contents())
 page.locator('#library-search').fill('Daredevil')
 assert page.locator('.card').count()==0
 page.locator('[data-filter="kind"]').select_option('series')
 assert page.locator('.card').count()==2
 page.locator('.card').first.click()
 assert 'Daredevil' in page.locator('#detail-title').inner_text()
 assert page.locator('.season-row').nth(2).locator('.ep-button').first.inner_text().endswith('?')
 page.locator('.season-row').nth(2).locator('.ep-button').first.click()
 assert 'watched' in page.locator('.season-row').nth(2).locator('.ep-button').first.get_attribute('class')
 # episode level status via detailed editor
 page.get_by_role('button',name='Edit individual episode statuses').click()
 page.locator('select[data-id="daredevil:s3:e2"]').select_option('paused')
 assert page.locator('select[data-id="daredevil:s3:e2"]').input_value()=='paused'
 page.get_by_role('button',name='Close detail panel').click()
 page.locator('.nav-item[data-value="routes"]').click()
 page.get_by_role('button',name='MCU Release Order').click()
 assert '1/13 watched' in page.get_by_text('Daredevil · Season 3').locator('xpath=..').inner_text()
 page.get_by_role('button',name='My List').click()
 assert 'Your list is empty' in page.locator('.empty').inner_text()
 page.locator('.nav-item[data-value="library"]').click()
 page.locator('#library-search').fill('Daredevil')
 page.locator('.card').first.click()
 page.get_by_role('button',name='Add to My List').click()
 page.get_by_role('button',name='Close detail panel').click()
 page.locator('.nav-item[data-value="routes"]').click()
 page.get_by_role('button',name='My List').click()
 assert 'Daredevil · Season 3' in page.locator('.route-layout').inner_text()
 page.locator('.nav-item[data-value="data"]').click()
 assert 'Spoiler protection' in page.locator('.setting-row').first.inner_text()
 page.locator('[data-setting="light"]').check()
 assert page.evaluate('document.documentElement.dataset.theme')=='light'
 with page.expect_download() as download_event:
  page.get_by_role('button',name='Export JSON backup').click()
 with tempfile.TemporaryDirectory() as dirpath:
  path=Path(dirpath)/'backup.json';download_event.value.save_as(str(path))
  backup=json.loads(path.read_text());assert backup['progress']['daredevil:s3:e2']['status']=='paused'
  assert 'daredevil' in backup['favorites']
  # import backup through real input with mocked disk-origin localStorage
  page.locator('.nav-item[data-value="library"]').click()
  page.locator('#library-search').fill('Daredevil')
  page.locator('.card').first.click()
  page.locator('.season-row').nth(2).locator('.ep-button').first.click() # make unknown
  page.get_by_role('button',name='Close detail panel').click()
  page.locator('.nav-item[data-value="data"]').click()
  page.locator('#import-file').set_input_files(str(path))
  page.once('dialog',lambda d:d.accept())
  page.get_by_role('button',name='Validate & import').click()
  page.locator('.nav-item[data-value="dashboard"]').click()
  assert page.locator('.stat strong').first.inner_text()=='1'
 print('desktop interactions verified; 1 confirmed after import; no JS errors:',errors)
 assert not errors
 for width in [320,360,390,768]:
  mobile=ctx.new_page();mobile.set_viewport_size({'width':width,'height':800})
  mobile.set_content(html)
  assert mobile.evaluate('document.documentElement.scrollWidth')<=width, f'overflow at {width}'
  if width<700:
   assert mobile.locator('.mobile-nav').is_visible()
   mobile.locator('.mobile-nav button[data-value="library"]').click()
   assert mobile.locator('h1').inner_text()=='Content library'
  print(f'layout {width}px passed')
  mobile.close()
 browser.close()
