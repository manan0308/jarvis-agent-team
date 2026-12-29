"""Optional Playwright test for the built web app and package interoperability."""

import json
import sys
import tempfile
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

import team


def compare_package(path, root, tasks):
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        roster = json.loads(z.read('team.json'))
        assert len(roster) == 8 and roster[-1]['id']=='cartographer'
        assert len(z.namelist()) == 3 + len(roster)
        (root/'team.json').write_bytes(z.read('team.json'))
        data = team.read_team(root/'team.json')
        assert team.route(tasks, data)['agent'] == 'cartographer'
        config = team.generate(root/'extract', data)
        assert json.loads(z.read('openclaw.json')) == json.loads(config.read_text())
        for entry in data:
            name = f"workspaces/{entry['id']}/AGENTS.md"
            assert z.read(name) == (config.parent/name).read_bytes()
        assert all(tasks.encode() not in z.read(name) for name in z.namelist())


def check(browser, width, url, root):
    root.mkdir(parents=True)
    mobile = width <= 768
    page = browser.new_page(viewport={'width':width,'height':860},accept_downloads=True,
                            is_mobile=mobile, has_touch=mobile)
    page.set_default_timeout(7000)
    errors = []
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('dialog',lambda d:d.accept())
    page.goto(url,wait_until='domcontentloaded',timeout=40000)
    q = page.locator
    def layout():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.evaluate('Array.from(document.querySelectorAll("dialog[open]")).every(el => el.scrollWidth <= el.clientWidth + 1)')
    assert q('.member').count() == 7
    assert q('.task-body').count() == 0
    layout()
    if mobile:
        for control in ['settings','export','assignee','assign','open','done','add']:
            box=q('#'+control).bounding_box()
            assert min(box['width'],box['height']) >= 44, (control,box)
    page.context.set_offline(True)
    q('#task').fill('Summarise this podcast transcript')
    assert 'Archivist' in q('#reason').inner_text()
    q('#task').fill('retail podcast')
    assert 'Jarvis' in q('#reason').inner_text()
    q('#assignee').select_option('maharaj')
    q('#task').press('Control+Enter')
    assert 'Maharaj' in q('#queue').inner_text()
    q('.task-body').click()
    layout()
    q('#owner').select_option('market')
    if mobile:
        page.set_viewport_size({'width':width,'height':390})
        q('#notes').focus()
        layout()
        box=q('#saveTask').bounding_box()
        assert box['y'] >= 0 and box['y']+box['height'] <= 390
        page.set_viewport_size({'width':width,'height':860})
    q('#notes').fill('private notebook')
    q('#completed').check()
    q('#notes').press('Control+Enter')
    assert 'Mr. Market' in q('#queue').inner_text()
    assert q('#done').get_attribute('aria-pressed') == 'true'
    q('.toggle').click()
    q('#open').click()
    q('.task-body').click()
    assert q('#notes').input_value() == 'private notebook'
    q('#delete').click()
    assert q('.task-body').count() == 0
    q('#add').click()
    layout()
    q('#agentName').fill('Cartographer')
    q('#role').fill('Geography')
    q('#brief').fill('Plot the places. हो गया!')
    q('#terms').fill('map, river delta, islands')
    q('#agentId').fill('main')
    q('#saveAgent').click()
    assert q('#editAgent .error').is_visible()
    q('#agentId').fill('cartographer')
    q('#agentId').press('Control+Enter')
    assert q('.member').count() == 8
    q('[data-agent=cartographer]').click()
    q('#agentName').fill('Maps <b>Agent</b>')
    q('#saveAgent').click()
    assert q('#members b').count() == 0
    secret = 'My River-delta trip 🗺️ <img src=x onerror=alert(1)>'
    q('#task').fill(secret)
    q('#assign').click()
    assert 'Maps <b>Agent</b>' in q('#queue').inner_text()
    assert q('#queue img').count()==0
    q('.task-body').click()
    with page.expect_download() as txt:
        q('#saveText').click()
    assert secret in txt.value.path().read_text()
    q('#taskEditor .dismiss').click()
    q('#export').click()
    layout()
    q('#folder').fill('/tmp/../wrong')
    q('#exportForm .primary').click()
    assert q('#package .error').is_visible()
    q('#folder').fill(str(root/'extract'))
    with page.expect_download() as package:
        q('#exportForm .primary').click()
    compare_package(package.value.path(), root, secret)
    q('#settings').click()
    layout()
    with page.expect_download() as backup:
        q('#backup').click()
    backup.value.save_as(root/'backup.json')
    assert secret in (root/'backup.json').read_text()
    q('#erase').click()
    assert q('.member').count() == 7 and q('.task-body').count()==0
    q('#settings').click()
    q('#file').set_input_files({'name':'unsafe.json','mimeType':'application/json','buffer':b'[{"id":"../oops"}]'})
    q('#data .error').wait_for()
    q('#file').set_input_files(root/'backup.json')
    q('#data').wait_for(state='hidden')
    page.context.set_offline(False)
    page.reload(wait_until='domcontentloaded',timeout=40000)
    assert 'Maps <b>Agent</b>' in q('#queue').inner_text()
    q('[data-agent=cartographer]').click()
    q('#remove').click()
    assert 'Jarvis' in q('#queue').inner_text()
    layout()
    print(width,'passed, on-device API:',page.evaluate('typeof LanguageModel'),flush=True)
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
        temp = Path(folder).resolve()
        url = sys.argv[1] if len(sys.argv) > 1 else team.build(temp/'site').as_uri()
        browser = p.chromium.launch()
        for size in [1280, 390, 320, 768, 834]:
            check(browser, size, url, temp/str(size))
        browser.close()
