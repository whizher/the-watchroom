from pathlib import Path
import re,json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '',html)
html=html.replace('<link rel="stylesheet" href="./styles.css" />',f'<style>{(root/"styles.css").read_text()}</style>')
code=''
for path in ['src/catalog.js','src/model.js','src/app.js']:
    piece=(root/path).read_text()
    piece=re.sub(r'^import .*?;\s*$', '',piece,flags=re.M)
    piece=re.sub(r'\bexport\s+(?=(?:const|function)\b)','',piece)
    code+=piece+'\n'
mock="""
const __mcu_storage=window.__mcu_storage || (window.__mcu_storage={});
Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:(key)=>__mcu_storage[key]||null,setItem:(key,value)=>{__mcu_storage[key]=String(value);},removeItem:(key)=>{delete __mcu_storage[key];}}});
"""
html=html.replace('<script type="module" src="./src/app.js"></script>',f'<script>(function(){{{mock+code}}})();</script>')
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':1365,'height':900},accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html,wait_until='load')
 print('page title',page.title(),'H1',page.locator('h1').all_text_contents(),'errors',errors)
 print('seed count',page.locator('.stat strong').first.inner_text())
 page.screenshot(path=str(root/'preview-desktop.png'),full_page=True)
 page.locator('.nav-item[data-value="library"]').click()
 page.locator('#library-search').fill('Daredevil')
 print('search',page.locator('.card').count())
 page.locator('.card').first.click()
 print('dialog',page.locator('#detail-title').inner_text())
 page.locator('.season-row').nth(2).locator('.ep-button').first.click()
 print('updated s3e1',page.locator('.season-row').nth(2).locator('.ep-button').first.get_attribute('class'))
 page.get_by_role('button',name='Close detail panel').click()
 page.locator('.nav-item[data-value="routes"]').click()
 print('routes',page.locator('.route-tab').count())
 page.get_by_role('button',name='MCU Release Order').click()
 print('release s3',page.get_by_text('Daredevil · Season 3').count())
 page.locator('.nav-item[data-value="data"]').click()
 with page.expect_download() as download_event:
  page.get_by_role('button',name='Export JSON backup').click()
 download=download_event.value
 file_path=str(root/'test-download.json');download.save_as(file_path)
 saved=json.loads(Path(file_path).read_text());print('backup status',saved['progress']['daredevil:s3:e1']['status'])
 print('errors now',errors)
 store=page.evaluate('window.__mcu_storage')
 session=ctx.new_page()
 session.set_content(html.replace('<script>(function(){','<script>window.__mcu_storage='+json.dumps(store)+'; (function(){'),wait_until='load')
 print('persisted total',session.locator('.stat strong').first.inner_text())
 print('errors after restore',errors)
 session.close()
 mobile=ctx.new_page();mobile.set_viewport_size({'width':390,'height':844});mobile.set_content(html,wait_until='load');mobile.screenshot(path=str(root/'preview-mobile.png'),full_page=True)
 print('mobile width',mobile.evaluate('document.documentElement.scrollWidth'),'viewport',mobile.evaluate('window.innerWidth'))
 print('mobile nav',mobile.locator('.mobile-nav').is_visible())
 mobile.locator('.mobile-nav button[data-value="library"]').click()
 mobile.screenshot(path=str(root/'preview-mobile-library.png'),full_page=True)
 print('mobile library',mobile.locator('h1').inner_text())
 b.close()
