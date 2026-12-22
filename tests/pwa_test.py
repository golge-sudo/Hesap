"""PWA testi: dist/ klasörünü alt dizinde (/pocketcam/) yerel HTTP sunucusundan sunar; manifest, kurulabilirlik,
service worker, çevrimdışı açılış ve güncelleme akışını Chromium ile doğrular.
Kullanım: python build.py && python tests/pwa_test.py   (playwright + chromium gerekir)"""
import asyncio, json, shutil, tempfile, threading, http.server, socketserver, functools, os
from pathlib import Path
from playwright.async_api import async_playwright
SITE=Path(tempfile.mkdtemp(prefix='pocketcam_site_')); 
shutil.copytree(Path(__file__).resolve().parent.parent/'dist', SITE/'pocketcam')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def end_headers(self): self.send_header('Cache-Control','max-age=600'); super().end_headers()
class _Srv(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
srv=_Srv(('127.0.0.1',0),functools.partial(H,directory=str(SITE)))   # 0 = boş port seç
threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://localhost:{srv.server_address[1]}/pocketcam/'
async def main():
    r={}
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--no-sandbox"])
        ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        cdp=await ctx.new_cdp_session(pg)
        man=await cdp.send('Page.getAppManifest'); r['manifest_url']=man.get('url'); r['manifest_hatalar']=man.get('errors')
        mj=json.loads(man['data']); r['manifest_ad']=mj['short_name']; r['manifest_ikon']=[i['sizes'] for i in mj['icons']]
        inst=await cdp.send('Page.getInstallabilityErrors'); r['kurulabilirlik_hatalari']=inst.get('installabilityErrors')
        sw=await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r&&{scope:r.scope,active:!!r.active,state:r.active&&r.active.state})"); r['sw']=sw
        r['kontrol_altinda']=await pg.evaluate("!!navigator.serviceWorker.controller")
        r['onbellek']=await pg.evaluate("caches.keys().then(async ks=>{const o={};for(const k of ks){o[k]=(await (await caches.open(k)).keys()).map(x=>new URL(x.url).pathname)}return o})")
        r['kalici_depolama']=await pg.evaluate("navigator.storage&&navigator.storage.persisted?navigator.storage.persisted():null")
        r['toast_ilk']=await pg.evaluate("document.getElementById('pwa-toast')&&document.getElementById('pwa-toast').textContent")
        # proje degistir: sablon yukle
        await pg.click("#top-menu-btn"); await pg.select_option("#preset-sel","burc"); await pg.wait_for_timeout(500)
        r['burc_nc_satir']=await pg.evaluate("document.getElementById('nc-output').textContent.split('\\n').length")
        r['localstorage_anahtar']=await pg.evaluate("Object.keys(localStorage)")
        # CEVRIMDISI
        await ctx.set_offline(True)
        await pg.reload(); await pg.wait_for_timeout(1200)
        r['cevrimdisi_baslik']=await pg.title()
        r['cevrimdisi_nc_satir']=await pg.evaluate("document.getElementById('nc-output').textContent.split('\\n').length")
        r['cevrimdisi_proje_korundu']=await pg.evaluate("document.getElementById('nc-output').textContent.split('\\n').length")==r['burc_nc_satir']
        # hizli araclar cevrimdisi
        await pg.click("#top-menu-btn"); await pg.click("#mode-legacy"); await pg.select_option("#op","ds"); await pg.click('#dseg button[data-y="od"]'); await pg.click('#dtiles button[data-t="dd"]'); await pg.wait_for_timeout(200)
        r['cevrimdisi_ds_satir']=len((await pg.text_content("#dsout")).split("\n"))
        # alt dizinde ikon istekleri
        await ctx.set_offline(False)
        for path in ('icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','manifest.webmanifest','sw.js'):
            resp=await ctx.request.get(URL+path); r['http_'+path]=resp.status
        r['sayfa_hatalari']=errs or 'yok'
        # GUNCELLEME: sunulan dosyalari degistir
        sw_path=SITE/'pocketcam'/'sw.js'; s=sw_path.read_text(); import re
        sw_path.write_text(re.sub(r"BUILD = '[^']*'","BUILD = 'v2test0001'",s))
        idx=SITE/'pocketcam'/'index.html'; idx.write_text(idx.read_text().replace('</body>','<!--v2--></body>'))
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())"); await pg.wait_for_timeout(1500)
        r['guncelleme_toast']=await pg.evaluate("document.getElementById('pwa-toast')&&document.getElementById('pwa-toast').textContent")
        r['eski_surum_hala_calisiyor']=await pg.evaluate("document.documentElement.innerHTML.includes('<!--v2-->')")==False
        await pg.click('#pwa-toast button:not(.pwa-x)'); await pg.wait_for_timeout(1800)
        r['yenile_sonrasi_v2']=await pg.evaluate("document.documentElement.innerHTML.includes('<!--v2-->')")
        r['yeni_onbellek']=await pg.evaluate("caches.keys()")
        r['guncelleme_sonrasi_proje']=await pg.evaluate("document.getElementById('nc-output').textContent.split('\\n').length")
        await b.close()
    print(json.dumps(r,ensure_ascii=False,indent=1))
asyncio.run(main()); srv.shutdown()
