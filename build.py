"""PocketCAM derleyici.

Çıktı (dist/): yayına hazır PWA klasörü
  index.html            tek dosya uygulama (CSS ve JS gömülü)
  PocketCAM.html        aynı dosyanın kopyası (yerelde çift tıkla / Dosyalar uygulamasında açmak için)
  manifest.webmanifest, sw.js (derleme özetiyle damgalı), icons/, .nojekyll
Bu klasörün içeriğini GitHub Pages'e olduğu gibi yükle (bkz. DAGITIM.md).
"""
import hashlib
import re
import shutil
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INDEX_PATH = ROOT / "index.html"
DIST_DIR = ROOT / "dist"
OUT_PATH = DIST_DIR / "PocketCAM.html"
STATIC_FILES = ["manifest.webmanifest"]
STATIC_DIRS = ["icons"]


def build_html() -> str:
    html = INDEX_PATH.read_text(encoding="utf-8")

    # Inline stylesheet
    def replace_css(match: re.Match) -> str:
        css_text = (ROOT / match.group(1)).read_text(encoding="utf-8")
        return f"<style>\n{css_text}\n</style>"

    html = re.sub(r'<link\s+rel="stylesheet"\s+href="([^"]+)"\s*/?>', replace_css, html)

    # Inline scripts in exact order
    def replace_js(match: re.Match) -> str:
        js_text = (ROOT / match.group(1)).read_text(encoding="utf-8").replace("</script>", "<\\/script>")
        return f"<script>\n{js_text}\n</script>"

    return re.sub(r'<script\s+src="([^"]+)"></script>', replace_js, html)


def build() -> Path:
    html = build_html()
    if DIST_DIR.exists():
        shutil.rmtree(DIST_DIR)
    DIST_DIR.mkdir(parents=True)

    # Derleme özeti: uygulama veya varlıklar değişince service worker sürümü de değişir
    h = hashlib.sha1(html.encode("utf-8"))
    for name in STATIC_FILES:
        h.update((ROOT / name).read_bytes())
    for f in sorted((ROOT / "icons").glob("*")):
        h.update(f.read_bytes())
    h.update((ROOT / "sw.js").read_bytes())   # service worker mantığı değişince de sürüm değişsin
    build_id = h.hexdigest()[:10]

    # Derleme işareti: uygulama, kaynak sürüm (src/ ile) yanlışlıkla yayınlandıysa bunu fark edip uyarır
    marker = f'<meta name="pocketcam-build" content="{build_id}">'
    assert "<head>" in html
    html = html.replace("<head>", "<head>\n  " + marker, 1)

    (DIST_DIR / "index.html").write_text(html, encoding="utf-8")
    OUT_PATH.write_text(html, encoding="utf-8")

    for name in STATIC_FILES:
        shutil.copy2(ROOT / name, DIST_DIR / name)
    for name in STATIC_DIRS:
        shutil.copytree(ROOT / name, DIST_DIR / name)
    sw = (ROOT / "sw.js").read_text(encoding="utf-8").replace("__BUILD_ID__", build_id)
    (DIST_DIR / "sw.js").write_text(sw, encoding="utf-8")
    (DIST_DIR / ".nojekyll").write_text("", encoding="utf-8")
    return OUT_PATH


def make_zip() -> Path:
    """dist/ içeriğini (klasörün kendisini değil) yayın paketi olarak zipler. .nojekyll gizli dosya olduğu için dışarıda."""
    zip_path = ROOT / "PocketCAM_yayin.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(DIST_DIR.rglob("*")):
            if f.is_file() and f.name != ".nojekyll":
                z.write(f, f.relative_to(DIST_DIR).as_posix())
    return zip_path


if __name__ == "__main__":
    out = build()
    size = out.stat().st_size
    print(f"Derlendi: {DIST_DIR} (index.html {size} bayt, PocketCAM.html aynı içerik)")
    if "--zip" in sys.argv:
        print("Yayın paketi:", make_zip())
