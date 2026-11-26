"""Run against a local v0.1.1 preview, using disposable Chromium contexts."""
import argparse
import json
import shutil
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('url')
fixture_path = Path(__file__).parent / 'fixtures' / 'v010-synthetic.json'
args = parser.parse_args()
assert urlparse(args.url).hostname in ('localhost', '127.0.0.1')
key = 'mcu-watch-tracker:v1'
fixture = json.loads(fixture_path.read_text())
expected = set(fixture['progress'])
assert len(expected) == 26 and 'iron-man' not in expected
assert all(r['status'] == 'watched' for r in fixture['progress'].values())

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for width in (320, 360, 390):
        context = browser.new_context(viewport={'width': width, 'height': 740},
                                      has_touch=True, is_mobile=True, accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.goto(args.url)
        nav = page.locator('.mobile-nav')
        def go(view):
            nav.locator(f'[data-value="{view}"]').tap()
        def raw():
            return page.evaluate('(key) => localStorage.getItem(key)', key)
        def upload(contents, merge=False, accept=True):
            page.locator('#import-file').set_input_files({
                'name': 'backup.json', 'mimeType': 'application/json', 'buffer': contents})
            page.locator('#merge-backup').set_checked(merge)
            if accept is not None:
                page.once('dialog', lambda d: d.accept() if accept else d.dismiss())
            page.locator('[data-action="import"]').tap()
        assert page.locator('.stat strong').first.inner_text() == '0' and raw() is None
        go('library')
        assert page.locator('.card').count() == 86
        assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
        client = context.new_cdp_session(page)
        def contact(kind, points):
            client.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})
        contact('touchStart', [{'x': 130, 'y': 560}])
        for y in range(530, 170, -30):
            contact('touchMove', [{'x': 130, 'y': y}])
        contact('touchEnd', [])
        page.wait_for_function('scrollY > 50')
        go('routes')
        assert page.locator('.route-tab').count() == 8
        go('data')
        page.get_by_label('Enable light theme').tap()
        page.reload()
        assert page.locator('html').get_attribute('data-theme') == 'light'
        if width == 320:
            go('data')
            upload(fixture_path.read_bytes(), merge=True)
            page.wait_for_function('document.body.innerText.includes("Backup merged: 26")')
            assert set(json.loads(raw())['progress']) == expected
            assert json.loads(raw())['settings']['theme'] == 'light'
            with page.expect_download() as pending:
                page.locator('[data-action="export"]').tap()
            exported = Path(pending.value.path()).read_bytes()
            assert json.loads(exported)['progress'] == json.loads(raw())['progress']
            before = raw()
            for invalid in [b'{', b'{"schemaVersion":2,"progress":{}}',
                            b'{"schemaVersion":1,"progress":{"iron-man":{"status":"oops"}}}']:
                upload(invalid, accept=None)
                page.get_by_role('status').filter(has_text='Import rejected').wait_for()
                assert raw() == before
            other = json.dumps({'schemaVersion': 1, 'progress': {'iron-man': {'status': 'paused'}},
                                'favorites': ['iron-man']}).encode()
            upload(other, accept=False)
            assert raw() == before
            upload(other)
            page.get_by_role('status').filter(has_text='restored: 1').wait_for()
            upload(exported, merge=True)
            page.get_by_role('status').filter(has_text='merged: 26').wait_for()
            assert set(json.loads(raw())['progress']) == expected | {'iron-man'}
            assert json.loads(raw())['favorites'] == ['iron-man']
            upload(exported)
            page.get_by_role('status').filter(has_text='restored: 26').wait_for()
            assert json.loads(raw())['progress'] == json.loads(exported)['progress']
            assert json.loads(raw())['favorites'] == []
            # Reopen v0.1-shaped storage with original record metadata.
            old = dict(fixture)
            old['progress']['iron-man'] = {'status': 'paused', 'updatedAt': '2026-11-20'}
            old['favorites'] = ['iron-man']
            old_raw = json.dumps(old)
            page.evaluate('([k,v]) => localStorage.setItem(k,v)', [key, old_raw])
            page.reload()
            assert raw() == old_raw and page.locator('.stat strong').first.inner_text() == '26'
            go('data')
            page.get_by_label('Enable light theme').tap()
            assert json.loads(raw())['progress'] == old['progress']
            assert json.loads(raw())['favorites'] == old['favorites']
            page.evaluate('k => localStorage.setItem(k,"broken")',key)
            page.reload()
            go('data')
            page.get_by_label('Enable light theme').tap()
            assert raw() == 'broken'
        assert not errors, errors
        context.close()
        print(f'{width}px touch navigation, swipe and theme reload passed', flush=True)
    browser.close()
print('Synthetic restore, export, cancel, merge, replacement, invalid imports and legacy preservation passed.')
