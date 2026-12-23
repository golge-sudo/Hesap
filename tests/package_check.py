"""Yayın paketi statik denetimi (tarayıcı gerektirmez). Kullanım: python build.py --zip && python tests/package_check.py
Denetler: CSS/JS HTML içine gömülü mü, derleme işareti ve service worker sürümü tutarlı mı, manifest ve ikonlar eksiksiz mi,
service worker'ın listelediği dosyalar pakette var mı, mutlak yol (alt dizinde bozulur) kullanılmış mı, paket kaynak (src/) içeriyor mu."""
import json, re, struct, sys, zipfile
from pathlib import Path

def png_size(path):
    """PNG başlığından (IHDR) genişlik/yükseklik okur; ek kütüphane gerekmez (CI'da pip kurulumu olmadan çalışır)."""
    b = Path(path).read_bytes()[:24]
    assert b[:8] == b'\x89PNG\r\n\x1a\n' and b[12:16] == b'IHDR', f'{path} geçerli PNG değil'
    return struct.unpack('>II', b[16:24])

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
fails = 0
def check(ok, msg):
    global fails
    print(("  OK    " if ok else "  HATA  ") + msg)
    if not ok: fails += 1

html = (DIST / "index.html").read_text(encoding="utf-8")
sw = (DIST / "sw.js").read_text(encoding="utf-8")
man = json.loads((DIST / "manifest.webmanifest").read_text(encoding="utf-8"))

print("Gömülü CSS/JS")
check("<style>" in html and not re.search(r'<link[^>]+rel="stylesheet"', html), "CSS HTML içine gömülü, harici stylesheet yok")
check(not re.search(r'<script[^>]+src=', html), "JavaScript HTML içine gömülü, harici betik yok")
for marker in ("PC.ThreadCycles =", "PC.Post", "PC.LegacyUI", 'id="legacy-view"', 'id="cam-view"', "serviceWorker"):
    check(marker in html, f"derlenmiş HTML içinde '{marker}' var")
check(not re.search(r'(href|src)="/(?!/)', html), "HTML'de mutlak yol (/...) yok: alt dizinde (/Hesap/) bozulmaz")
check((DIST / "PocketCAM.html").read_text(encoding="utf-8") == html, "PocketCAM.html ile index.html aynı içerik")

print("Derleme işareti ve service worker")
m = re.search(r'<meta name="pocketcam-build" content="([0-9a-f]{10})">', html)
b = re.search(r"const BUILD = '([^']*)'", sw)
check(bool(m), "HTML'de derleme işareti (meta pocketcam-build) var")
check(bool(b) and re.fullmatch(r"[0-9a-f]{10}", b.group(1)) is not None, "sw.js sürüm kodu damgalanmış (yer tutucu kalmamış)")
check(bool(m and b) and m.group(1) == b.group(1), "HTML işareti ve sw.js sürümü aynı")
listed = re.findall(r"'\./([^']*)'", sw)
files = [f for f in listed if f and not f.endswith("/")]
check(all((DIST / f).is_file() for f in files), f"sw.js'in listelediği {len(files)} dosyanın hepsi pakette var")
check("./index.html" in sw and "'./'" in sw, "sw.js kabuk listesinde './' ve './index.html' var")

print("Manifest ve ikonlar")
check(man.get("start_url") == "./" and man.get("scope") == "./", "start_url ve scope göreli (./)")
check(man.get("display") == "standalone" and bool(man.get("name")) and bool(man.get("short_name")), "display=standalone, ad ve kısa ad var")
ok = True
for ic in man.get("icons", []):
    f = DIST / ic["src"]
    if not f.is_file() or "/" == ic["src"][0]:
        ok = False; continue
    w, h = png_size(f)
    if f"{w}x{h}" != ic["sizes"]: ok = False
check(ok and len(man.get("icons", [])) >= 2, "manifest ikonları var ve boyutları belirtilenle eşleşiyor")
sizes = {tuple(png_size(DIST / "icons" / n)) for n in ("icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-32.png")}
check(sizes == {(192, 192), (512, 512), (180, 180), (32, 32)}, "192, 512, 180 (iPhone) ve 32 piksel ikonlar doğru boyutta")
check('rel="apple-touch-icon"' in html and 'rel="manifest"' in html, "HTML'de manifest ve apple-touch-icon bağlantıları var")

print("Paket içeriği")
check(not (DIST / "src").exists() and not (DIST / "tests").exists(), "dist içinde kaynak (src/) ve test klasörü yok")
check(not any("__BUILD_ID__" in p.read_text(encoding="utf-8", errors="ignore") for p in DIST.rglob("*.js")), "yer tutucu (__BUILD_ID__) kalmamış")
zp = ROOT / "PocketCAM_yayin.zip"
if zp.exists():
    names = set(zipfile.ZipFile(zp).namelist())
    expected = {f.relative_to(DIST).as_posix() for f in DIST.rglob("*") if f.is_file() and f.name != ".nojekyll"}
    check(names == expected, f"PocketCAM_yayin.zip içeriği dist ile aynı ({len(names)} dosya), kökte klasör yok")
    check(not any(n.startswith(("src/", "dist/", "tests/")) for n in names), "zip içinde src/, dist/ veya tests/ yok")
else:
    print("  (PocketCAM_yayin.zip yok: python build.py --zip ile üret)")
print("\nSONUÇ:", "TÜM KONTROLLER GEÇTİ" if not fails else f"{fails} HATA")
sys.exit(1 if fails else 0)
