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

async def center():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"]); g = await b.new_page(); await g.goto(URL)
        run = """([op, pcd]) => { const q = (i) => document.getElementById(i);
          q('op').value = op; q('op').dispatchEvent(new Event('change', {bubbles: true}));
          if (op !== 'md') { q('qd').value = 'face'; q('qp').value = pcd; }
          q('qnx').dispatchEvent(new Event('input', {bubbles: true})); return q('qout').textContent; }"""
        md = await g.evaluate(run, ["md", "40"]); print(md)
        assert "G83 X0" in md and " C" not in md and "M03" in md and "M13" not in md, md
        for op in ("dr", "tp"):
            t = await g.evaluate(run, [op, "0"]); assert "döner takım işi değil" in t, t
        live = await g.evaluate(run, ["dr", "40"]); assert "M13" in live and "C0" in live, live
        print("Merkez delme testleri geçti"); await b.close()
asyncio.run(center())

async def sphere():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"]); g = await b.new_page(); errs = []
        g.on("pageerror", lambda e: errs.append(str(e))); await g.goto(URL)
        r = await g.evaluate("""() => { const S = window.PocketCAM.Sphere.build;
          const a = {type:'half',D:30,bar:32,neck:12,T:10,z0:0,pre:14,ap:1,fin:0.3,f:0.15,vc:180,smax:2500,noseR:0.4,comp:'yes'};
          return [S(a), S({...a,type:'full'}), S({...a,type:'id',bar:10}), S({...a,type:'id',bar:20}), S({...a,type:'full',neck:5})]; }""")
        for x in r[:3]: print(x["code"] or x["errors"])
        assert "G03 X30. Z-15. R15." in r[0]["code"] and "G71" in r[0]["code"]
        assert "G03 X12. Z-28.748 R15." in r[1]["code"] and "G73" in r[1]["code"]
        assert "G03 X0. Z-10. R15." in r[2]["code"] and "G41" in r[2]["code"]
        assert r[3]["errors"] and not r[3]["code"] and r[4]["errors"]
        await g.evaluate("() => { const s = document.getElementById('op'); s.value = 'kr'; s.dispatchEvent(new Event('change', {bubbles: true})); }")
        assert not await g.evaluate("document.getElementById('pkr').hidden") and not errs, errs
        print("Küre testleri geçti"); await b.close()
asyncio.run(sphere())
