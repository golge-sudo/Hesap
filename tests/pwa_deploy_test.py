"""Yanlış yayınlama senaryoları testi (HTTP önbelleği kapalı, GitHub Pages / iPhone gerçeğine yakın).
  A  dist içeriği doğru yüklendi                  -> çevrimdışı çalışmalı, durum satırı "hazır"
  B  proje kökü (kaynak index.html + src/) yüklendi -> çevrimdışı çalışmaz; uygulama bunu uyarıyla söylemeli
  C  dist ama icons/ klasörü eksik                  -> çevrimdışı yine de çalışmalı (kabuk önbelleğe alınmalı)
  D  yeni "ana ekran" kapsayıcısı, ilk açılış çevrimdışı -> açılamaz (beklenen; ilk açılış internetli olmalı)
Kullanım: python build.py && python tests/pwa_deploy_test.py   (playwright + chromium gerekir)"""
import asyncio, shutil, sys, tempfile, threading, http.server, socketserver, functools
import os
from pathlib import Path
SUB = os.environ.get('POCKETCAM_SUBPATH', 'pocketcam')   # yayın alt dizini, ör. Hesap (büyük/küçük harf duyarlı)
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
class S(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
def serve(d):
    srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(d)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

JS_N = "(document.getElementById('nc-output')||{textContent:''}).textContent.split('\\n').length"
failed = 0
def check(ok, msg):
    global failed
    print(('  OK    ' if ok else '  HATA  ') + msg)
    if not ok: failed += 1

async def ready(pg):
    # service worker etkin olana kadar bekle (en fazla 10 sn)
    await pg.evaluate("Promise.race([navigator.serviceWorker.ready, new Promise(r=>setTimeout(r,15000))])")
    await pg.wait_for_timeout(500)

async def open_site(p, site, host='localhost'):
    srv = serve(site); url = f'http://{host}:{srv.server_address[1]}/{SUB}/'
    args = ["--no-sandbox"] + ([f"--host-resolver-rules=MAP {host} 127.0.0.1"] if host != 'localhost' else [])
    b = await p.chromium.launch(args=args); ctx = await b.new_context(viewport={"width": 390, "height": 844}); pg = await ctx.new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    return srv, b, ctx, pg, url, errs

async def main():
    async with async_playwright() as p:
        print('A) dist içeriği (doğru yayın)')
        a = Path(tempfile.mkdtemp()); shutil.copytree(ROOT / 'dist', a / SUB)
        srv, b, ctx, pg, url, errs = await open_site(p, a)
        await pg.goto(url); await ready(pg)
        st = await pg.text_content('#pwa-status'); check('hazır ✓' in st, f'durum satırı: "{st}"')
        await ctx.set_offline(True); await pg.reload(); await pg.wait_for_timeout(1200)
        check(await pg.evaluate(JS_N) > 5, 'çevrimdışı yeniden yükleme: uygulama çalışıyor')
        await ctx.set_offline(False)
        # D) ayni siteyi yeni (izole) kapsayici ile cevrimdisi ac
        ctx2 = await b.new_context(); pg2 = await ctx2.new_page(); await ctx2.set_offline(True)
        try:
            await pg2.goto(url); opened = True
        except Exception: opened = False
        check(not opened, 'D) izole yeni kapsayıcıda ilk açılış çevrimdışı: açılmıyor (beklenen, ilk açılış internetli olmalı)')
        check(not errs, 'sayfa hatası yok'); await b.close(); srv.shutdown()

        print('B) proje kökü yüklenmiş (kaynak sürüm)')
        bb = Path(tempfile.mkdtemp()); (bb / SUB).mkdir()
        for f in ('index.html', 'sw.js', 'manifest.webmanifest'): shutil.copy2(ROOT / f, bb / SUB / f)
        shutil.copytree(ROOT / 'icons', bb / SUB / 'icons'); shutil.copytree(ROOT / 'src', bb / SUB / 'src')
        srv, b, ctx, pg, url, errs = await open_site(p, bb, host='pocketcam.test')
        await pg.goto(url); await pg.wait_for_timeout(1200)
        st = await pg.text_content('#pwa-status'); tt = await pg.evaluate("(document.getElementById('pwa-toast')||{}).textContent||''")
        check('Kaynak sürüm' in st, f'durum satırı uyarıyor: "{st}"')
        check('dist' in tt, 'kalıcı uyarı bildirimi yönlendiriyor')
        check(not await pg.evaluate("'serviceWorker' in navigator ? navigator.serviceWorker.getRegistration().then(r=>!!r) : false"), 'yanıltıcı service worker kaydedilmedi')
        await b.close(); srv.shutdown()

        print('C) dist ama icons/ klasörü eksik')
        c = Path(tempfile.mkdtemp()); shutil.copytree(ROOT / 'dist', c / SUB); shutil.rmtree(c / SUB / 'icons')
        srv, b, ctx, pg, url, errs = await open_site(p, c)
        await pg.goto(url); await ready(pg)
        check(await pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>!!(r&&r.active))"), 'service worker yine de kuruldu')
        await ctx.set_offline(True); await pg.reload(); await pg.wait_for_timeout(1200)
        check(await pg.evaluate(JS_N) > 5, 'çevrimdışı yeniden yükleme: uygulama çalışıyor')
        await b.close(); srv.shutdown()

        print('E) index.html eksik (yalnızca PocketCAM.html yüklenmiş): kurulum başarısız, "hazır" denmemeli')
        e = Path(tempfile.mkdtemp()); shutil.copytree(ROOT / 'dist', e / SUB); (e / SUB / 'index.html').unlink()
        srv, b, ctx, pg, url, errs = await open_site(p, e)
        await pg.goto(url + 'PocketCAM.html'); await pg.wait_for_timeout(3000)
        st = await pg.text_content('#pwa-status'); check('hazır ✓' not in st, f'yanlış "hazır" denmiyor: "{st}"')
        await b.close(); srv.shutdown()
    print('\nSONUÇ:', 'TÜM KONTROLLER GEÇTİ' if not failed else f'{failed} HATA')
    sys.exit(1 if failed else 0)
asyncio.run(main())
