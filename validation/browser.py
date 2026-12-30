"""Microsoft Edge only. Run in a new, offline, temporary browser context."""
from pathlib import Path
import json
import sys
import hashlib
import time
from datetime import datetime, timezone
from importlib.metadata import version
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
edge=Path(r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe')
if not edge.is_file():
    raise FileNotFoundError('Microsoft Edge required')
target=Path(sys.argv[1])
target.mkdir(exist_ok=True,parents=True)
source=root/'docs/index.html'
def stamp():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')
def digest(path):
    raw=path.read_bytes()
    return hashlib.sha256(raw if path.suffix=='.png' else raw.replace(b'\r\n',b'\n')).hexdigest()
start=time.monotonic()
report={'utc':stamp(),'playwright':version('playwright'),'inputs':{'docs/index.html':digest(source),'validation/browser.py':digest(Path(__file__))},'sweeps':[],'shots':{},'downloads':{}}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=str(edge),headless=True)
    report['edge']=browser.version
    pg=browser.new_page(offline=True,viewport={'width':1440,'height':960},accept_downloads=True)
    pg.set_default_timeout(12000)
    failures=[]
    pg.on('pageerror',lambda e:failures.append(str(e)))
    pg.on('console',lambda m: failures.append(m.text[:200]) if m.type=='error' else None)
    pg.on('request',lambda r: failures.append(r.url[:100]) if r.url.startswith(('https:','http:')) else None)
    def action(key): return pg.locator(f'[data-action="{key}"]').first
    def click(key): action(key).click()
    def go(case):
        pg.goto(source.as_uri()+'#'+case,wait_until='load')
        pg.locator('h1').wait_for()
        pg.evaluate('document.fonts.ready')
    def check(key):
        assert not failures,(key,failures)
        assert not pg.locator('#error').is_visible(),(key,pg.locator('#error').inner_text())
        assert pg.locator('main').inner_text().strip(),key
        assert not pg.locator('main').evaluate('el=>/NaN|Infinity|undefined/.test(el.innerHTML)'),key
        assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),('overflow',key)
        assert pg.evaluate('Array.from(document.querySelectorAll("canvas")).every(c=>c.width>0 && c.height>0 && !!c.getContext("2d"))'),key
        assert not pg.locator('button:visible').evaluate_all('a=>a.some(b=>!b.innerText.trim()&&!b.ariaLabel)'),key
    def shot(key):
        pg.wait_for_timeout(100)
        check(key)
        path=target/(key+'.png')
        pg.screenshot(path=path)
        report['shots'][key]=digest(path)
    def nav():
        return pg.locator('nav [aria-current]').get_attribute('data-view')
    def sweep(width,height,lang):
        pg.set_viewport_size({'width':width,'height':height})
        if pg.locator('html').get_attribute('lang')!=lang:click('language')
        pg.wait_for_timeout(100)
        done=[]
        count=pg.locator('nav .section').count()
        for j in range(count):
            pg.locator('nav .section').nth(j).evaluate('el=>el.click()')
            ids=pg.locator('nav .sub button').evaluate_all('a=>a.map(el=>el.dataset.view)')
            for name in ids:
                pg.locator(f'nav .sub [data-view="{name}"]').evaluate('el=>el.click()')
                if action('demo').count(): action('demo').evaluate('el=>el.click()')
                check(name)
                assert nav()==name
                done.append(name)
        assert len(set(done))==len(done)==39
        report['sweeps'].append({'width':width,'height':height,'language':lang,'views':done})
        print(width,lang,len(done),flush=True)
    go('refraction')
    # Exercise the finder without loading a different dataset.
    browser_page = pg
    browser_page.locator('#lab-find').click()
    search = browser_page.locator('#lab-finder input')
    rows = browser_page.locator('#lab-finder .lf-row')
    assert rows.count() >= 2 and 'undefined' not in browser_page.locator('#lab-finder').inner_text()
    search.press('ArrowUp')
    assert rows.last.evaluate("e => e.classList.contains('lf-current')")
    assert rows.last.get_attribute('target') == '_blank'
    search.fill('zzzz-no-matches')
    search.press('Enter')
    assert rows.count() == 0 and search.is_visible()
    search.fill('focus')
    assert rows.count() > 0
    search.press('Escape')
    assert not search.is_visible()

    shot('overview')
    assert '30.5' in pg.locator('.metrics').inner_text()
    pg.locator('canvas[data-pick="xy"]').first.click(position={'x':100,'y':120})
    assert pg.locator('[data-cursor="x"]').input_value()!='-9'
    click('reset')
    pg.locator('[data-key="pitch"]').fill('0.7')
    pg.locator('[data-key="pitch"]').press('Enter')
    assert pg.locator('[data-key="pitch"]').input_value()=='0.7'
    click('undo')
    assert pg.locator('[data-key="pitch"]').input_value()=='0.8'
    click('add')
    assert pg.locator('[data-remove]').count()==4
    pg.locator('[data-remove]').last.click()
    assert pg.locator('[data-remove]').count()==3
    pg.locator('[data-key="fs"]').fill('10')
    pg.locator('[data-key="fs"]').press('Enter')
    assert pg.locator('#error').is_visible() and pg.locator('[data-key="fs"]').input_value()=='40'
    pg.locator('#error').click()
    click('reset')
    for kind in ['json','iq','csv','grid','report','png']:
        click('export')
        with pg.expect_download() as result:
            click('save-'+kind)
        out=target/result.value.suggested_filename
        result.value.save_as(out)
        report['downloads'][kind]=out.stat().st_size
        assert out.stat().st_size>100
    for name in ['capture.eloom','rf.csv','project.json']:
        pg.locator('#file').set_input_files(target/name)
        pg.locator('#project option[value=""]').wait_for(state='attached')
        check(name)
        if name!='rf.csv': assert '30.5' in pg.locator('.metrics').inner_text()
        click('reset')
    pg.locator('#file').set_input_files({'name':'broken.json','mimeType':'application/json','buffer':b'{}'})
    pg.locator('#error').wait_for(state='visible')
    pg.locator('#error').click()
    assert '30.5' in pg.locator('.metrics').inner_text()
    examples=pg.locator('#project option').evaluate_all('a=>a.map(q=>q.value)')
    for name in examples:
        pg.locator('#project').select_option(name)
        check(name)
        if name in ['steel','digital','twin','drift']:shot(name)
    report['projects']=examples
    pg.locator('#project').select_option('refraction')
    pg.locator('nav .section').nth(4).click()
    check('cscan')
    pg.locator('nav [data-view="slice"]').last.click()
    pg.locator('canvas[data-pick="side"]').click(position={'x':90,'y':100})
    check('slice')
    pg.locator('nav [data-view="cloud"]').last.click()
    click('vpeak')
    box=pg.locator('canvas[data-cloud]').bounding_box()
    pg.mouse.move(box['x']+60,box['y']+80)
    pg.mouse.down()
    pg.mouse.move(box['x']+160,box['y']+80,steps=5)
    pg.mouse.up()
    assert pg.locator('[data-opt="angle"]').input_value()!='34'
    with pg.expect_download() as result:
        click('cloud')
    result.value.save_as(target/'echo.ply')
    assert (target/'echo.ply').read_text().startswith('ply\nformat ascii 1.0')
    shot('volume')
    pg.locator('nav .section').last.click()
    with pg.expect_file_chooser() as chooser:
        click('steel-import')
    chooser.value.set_files(target/'rf.csv')
    pg.locator('#error').wait_for(state='visible')
    pg.locator('#error').click()
    assert nav()=='steel'
    assert '207.71' in pg.locator('main').inner_text()
    for metric in ['15.76','21.51','57.34','19.86','843.34','440.65']:
        assert metric in pg.locator('main').inner_text()
    for metric in ['23.75','19.75','19.25','12.82','21.68','3 / 1 / 5']:
        assert metric in pg.locator('main').inner_text(),metric
    # The imported figure and the peak list are intentionally separate.
    # Display quantization cannot change the score at the narrow cutoff.
    for db,kept in [('12.8',1),('12.82',2),('18',5)]:
        pg.locator('[data-opt="dropDb"]').select_option(db)
        assert pg.locator('[data-peak]').count()==kept
    pg.locator('[data-peak="1"]').evaluate('el=>el.click()')
    assert pg.locator('[data-peak="1"]').get_attribute('aria-pressed')=='true'
    assert '(59.50, 30.00)' in pg.locator('figure:has([data-pick="weld"])').inner_text()
    pg.locator('[data-opt="weldGrid"]').select_option('preview')
    assert '103 × 61' in pg.locator('main').inner_text()
    assert pg.locator('[data-peak]').count()==5
    pg.locator('[data-opt="weldGrid"]').select_option('grid')
    assert '205 × 121' in pg.locator('main').inner_text()
    assert '24,805' in pg.locator('main').inner_text()
    assert '(53.75, 4.50)' in pg.locator('main').inner_text()
    pg.locator('figure:has([data-pick="weld"]) [data-zoom]').evaluate('el=>el.click()')
    assert pg.locator('dialog.large canvas').is_visible()
    click('close')
    click('export')
    with pg.expect_download() as result:
        click('save-png')
    image=target/'steel-export.png'
    result.value.save_as(image)
    with image.open('rb') as f:
        header=f.read(24)
    assert header[:8]==b'\x89PNG\r\n\x1a\n'
    assert int.from_bytes(header[16:20],'big')==1600
    assert int.from_bytes(header[20:24],'big')>2000
    report['upperReplay']=True
    for metric in ['2 / 0 / 3','4 / 0 / 15']:
        assert metric in pg.locator('main').inner_text(),metric
    pg.locator('[data-opt="interiorIndex"]').select_option('0')
    assert '45.50, 5.00' in pg.locator('main').inner_text()
    last=pg.locator('[data-peak]').last
    last.click()
    assert last.get_attribute('aria-pressed')=='true'
    assert last.evaluate("b=>b.closest('.tablewrap').scrollTop>0")
    pg.locator('[data-opt="toleranceMm"]').select_option('0.5')
    assert '4 / 0 / 15' not in pg.locator('main').inner_text()
    pg.locator('[data-opt="toleranceMm"]').select_option('2')
    pg.locator('[data-opt="interiorIndex"]').select_option('3')
    pg.locator('[data-opt="steelGate"]').select_option('tracked')
    assert '89.82' in pg.locator('main').inner_text()
    pg.locator('[data-opt="steelSplit"]').select_option('center')
    assert '63.5' in pg.locator('main').inner_text()
    click('export')
    with pg.expect_download() as result:
        click('save-report')
    path=target/'steel-holdout.json'
    result.value.save_as(path)
    saved=json.loads(path.read_text(encoding='utf8'))
    assert saved['origin']=='published-steel'
    assert len(saved['immersionResults']['records'])==2
    assert [r['test'] for r in saved['wallResults']['records']]==[528,528,2080,2080]
    report['immersionReplay']=True
    assert len(saved['interior']['records'])==5
    score=saved['depthReview'][1]['fermat']
    assert (score['matched'],score['missing'],score['extra'])==(2,0,3)
    report['interiorReplay']=True
    study=saved['steelCheck']
    assert study['gate']=='tracked' and study['split']=='center'
    assert abs(study['rows'][-1]['held']['rmsNs']-63.497)<.001
    report['steelHoldout']=True
    pg.locator('nav [data-view="migration"]').last.click()
    shot('migration')
    pg.locator('nav [data-view="inverse"]').last.click()
    assert '0.1396' in pg.locator('main').inner_text()
    shot('inversion')
    pg.locator('nav [data-view="blind"]').last.click()
    assert '0.08314' in pg.locator('main').inner_text()
    shot('holdout')
    pg.locator('[data-opt="quantile"]').select_option('0.999')
    assert '47.96%' in pg.locator('main').inner_text()
    pg.locator('[data-opt="quantile"]').select_option('0.99')
    click('load-witness')
    assert nav()=='sampling' and pg.locator('[data-opt="density"]').input_value()=='0.5'
    assert pg.locator('[data-opt="method"]').input_value()=='cubic'
    check('witness')
    click('undo')
    assert nav()=='blind'
    pg.locator('nav [data-view="soak"]').last.click()
    if pg.locator('[data-opt="raySeed"]').count():
        pg.locator('[data-opt="raySeed"]').fill('30000000')
        pg.locator('[data-opt="raySeed"]').press('Enter')
        check('ray-replay')
        shot('endurance')
    pg.locator('#project').select_option('refraction')
    sweep(1440,960,'zh-CN')
    sweep(1280,850,'en')
    sweep(390,844,'zh-CN')
    click('menu')
    pg.locator('nav .section').first.click()
    click('settings')
    assert pg.locator('aside').is_visible()
    click('settings')
    pg.locator('#project').select_option('refraction')
    shot('mobile')
    sweep(360,780,'en')
    for width in [320,390,870,1140,1280]:
        pg.set_viewport_size({'width':width,'height':844})
        pg.locator('#project').select_option('steel')
        pg.locator('[data-opt="dropDb"]').select_option('18')
        check('weld-'+str(width))
        assert pg.locator('[data-peak]').count()==5
    assert not failures,failures
    browser.close()
report.update(endUtc=stamp(),elapsed=time.monotonic()-start)
(target/'browser.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
