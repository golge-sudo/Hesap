"""Takım burnu telafisi seçeneği arayüz testi (telefon genişliği, Chromium).
Takım & Paylar satırı ve operasyon düzenleyicisindeki kutu, G-kod yerleşimi (G42 G70 öncesi, G40 sonrası, P-Q telafisiz),
kapalı durum ve proje JSON kaydı/yüklemesi. Kullanım: python build.py && python tests/tnrc_ui_test.py"""
import asyncio, json, re, sys
from pathlib import Path
from playwright.async_api import async_playwright

URL = (Path(__file__).resolve().parent.parent / "dist" / "index.html").as_uri()
failed = 0
def check(ok, msg):
    global failed
    print(('  OK    ' if ok else '  HATA  ') + msg)
    if not ok: failed += 1

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"]); pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(600)
        async def nc():
            t = await pg.evaluate("document.getElementById('nc-output').textContent")
            return re.sub(r'\n\d+', '\n', t)          # satır numarası sütununu at
        ON = r'G42 G00 X[\d.]+ Z[\d.]+\nG70 P\d+ Q\d+\nG40 G00'
        t = await nc()
        check(bool(re.search(ON, t)), 'açık: G42 hemen G70 öncesinde, G40 sonrasında')
        check(not re.search(r'N\d+ G4[12]', t), 'açık: P-Q şekil programında G41/G42 yok')
        await pg.click('#step-nav button[data-v="stock"]'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("document.querySelectorAll('.allow-row [data-apc=useTNRC]').length") >= 1, 'Takım & Paylar satırında telafi kutusu var')
        check(await pg.evaluate("document.querySelector('.allow-row [data-apc=useTNRC]').checked"), 'kutu varsayılan olarak işaretli (açık)')
        await pg.evaluate("(()=>{const c=document.querySelector('.allow-row [data-apc=useTNRC]');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));})()"); await pg.wait_for_timeout(400)
        t = await nc()
        check('G70 P' in t, 'kapalı: G70 çevrimi yine üretiliyor')
        check(not re.search(r'G4[12] G00 X[\d.]+ Z[\d.]+\nG70|G70 P\d+ Q\d+\nG40', t), 'kapalı: tornalamada G41/G42/G40 yok')
        await pg.click('#step-nav button[data-v="tree"]'); await pg.wait_for_timeout(300)
        await pg.evaluate("[...document.querySelectorAll('.op-pick')].find(b=>/Dış/.test(b.textContent)).click()"); await pg.wait_for_timeout(300)
        check(await pg.evaluate("(()=>{const c=document.querySelector('[data-pf=useTNRC]');return c?c.checked===false:null})()") is True, 'düzenleyici kutusu kapalı durumu gösteriyor (iki yer senkron)')
        check(await pg.evaluate("/telafisi KAPALI/.test(document.querySelector('#op-list').innerText)"), 'operasyon kartında "telafisi KAPALI" mesajı')
        await pg.evaluate("(()=>{const c=document.querySelector('[data-pf=useTNRC]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}));c.dispatchEvent(new Event('input',{bubbles:true}));})()"); await pg.wait_for_timeout(400)
        check(bool(re.search(ON, await nc())), 'düzenleyiciden açınca G42/G40 geri geliyor')
        check(await pg.evaluate("/telafisi AÇIK/.test(document.querySelector('#op-list').innerText)"), 'operasyon kartında "telafisi AÇIK" mesajı')
        await pg.evaluate("(()=>{const c=document.querySelector('[data-pf=useTNRC]');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));c.dispatchEvent(new Event('input',{bubbles:true}));})()"); await pg.wait_for_timeout(300)
        await pg.click("#top-menu-btn")
        async with pg.expect_download() as d: await pg.click("#proj-export")
        path = await (await d.value).path(); data = json.load(open(path, encoding='utf-8'))
        ops = [o for o in data['operations'] if o['type'] in ('od_turn', 'id_turn')]
        check(bool(ops) and ops[0]['params'].get('useTNRC') is False, 'proje JSON\'unda useTNRC=false kayıtlı')
        await pg.set_input_files("#proj-import", path); await pg.wait_for_timeout(600)
        check(not re.search(r'G42 G00 X[\d.]+ Z[\d.]+\nG70', await nc()), 'içe aktarınca kapalı ayar korunuyor')
        check(not errs, 'sayfa hatası yok')
        await b.close()
    print('\nSONUÇ:', 'TÜM KONTROLLER GEÇTİ' if not failed else f'{failed} HATA')
    sys.exit(1 if failed else 0)
asyncio.run(main())
