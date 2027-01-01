"""Kırmızı hata varken NC verilmediğini doğrular.  python build.py && python tests/nc_block_test.py"""
import asyncio, pathlib
from playwright.async_api import async_playwright
URL = (pathlib.Path(__file__).resolve().parent.parent / "dist" / "index.html").as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"]); g = await b.new_page(); errs = []
        g.on("pageerror", lambda e: errs.append(str(e)))
        await g.goto(URL)
        # CAM: dış diş, kontur çapından büyük/küçük olunca kırmızı hata
        r = await g.evaluate("""() => {
          const q = (i) => document.getElementById(i);
          const key = Object.keys(localStorage).find((k) => { try { return JSON.parse(localStorage[k]).operations; } catch (e) { return false; } });
          return { key, off: ['nc-copy','nc-dl-nc','nc-dl-txt'].map((i) => q(i).disabled), txt: q('nc-output').textContent.slice(0, 40) };
        }""")
        print("başlangıç", r)
        await g.evaluate("""(key) => { const pr = JSON.parse(localStorage[key]);
          pr.operations.filter((o) => /thread/i.test(o.type)).forEach((o) => { const t = o.params || o; ['majorD'].forEach((k) => { if (k in t) t[k] = 16; }); });
          localStorage[key] = JSON.stringify(pr); }""", r["key"])
        await g.reload()
        s = await g.evaluate("""() => ({ off: ['nc-copy','nc-dl-nc','nc-dl-txt'].map((i) => document.getElementById(i).disabled),
          txt: document.getElementById('nc-output').textContent })""")
        print("hatalı", s["off"], s["txt"][:200])
        assert all(s["off"]) and s["txt"].startswith("NC üretilmedi") and "G76" not in s["txt"]
        # Hızlı Araçlar: kırmızı kontrol listesi
        t = await g.evaluate("""async () => { const pre = document.getElementById('out'), ul = document.getElementById('chk');
          ul.innerHTML = '<li class="no"><b>✗</b> deneme</li>'; pre.textContent = 'G0 X10\\nM30';
          await new Promise((r) => setTimeout(r, 20));
          const a = [pre.textContent, document.getElementById('cp').disabled];
          ul.innerHTML = ''; pre.textContent = 'G0 X10'; await new Promise((r) => setTimeout(r, 20));
          return a.concat([pre.textContent, document.getElementById('cp').disabled]); }""")
        assert "G0" not in t[0] and t[1] and t[2] == "G0 X10" and not t[3], t
        assert not errs, errs
        print("NC engelleme testleri geçti"); await b.close()
asyncio.run(main())
