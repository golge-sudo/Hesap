"""PWA ikonlarını üretir (icons/). Çalıştır: python tools/make_icons.py
Tasarım: koyu petrol zemin, beyaz altıgen (G112 çokgen), turkuaz iç halka ve takım noktası.
Maskable güvenli alanı için motif kenarlardan %20 içeride tutulur; tüm ikonlar tam kare (iOS kendi maskesini uygular)."""
import math
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "icons"
S = 1024
TEAL_A, TEAL_B = (14, 59, 67), (18, 81, 92)       # --teal, --teal-2
CYAN, WHITE = (25, 195, 222), (234, 247, 249)

def render() -> Image.Image:
    img = Image.new("RGB", (S, S))
    px = img.load()
    for y in range(S):                                   # dikey degrade
        t = y / (S - 1)
        c = tuple(round(TEAL_A[i] + (TEAL_B[i] - TEAL_A[i]) * t) for i in range(3))
        for x in range(S):
            px[x, y] = c
    d = ImageDraw.Draw(img)
    cx = cy = S / 2
    R = S * 0.30                                          # altigen kose yaricapi (guvenli alan icinde)
    pts = [(cx + R * math.cos(math.radians(60 * k + 30)), cy + R * math.sin(math.radians(60 * k + 30))) for k in range(6)]
    d.polygon(pts, outline=WHITE, width=int(S * 0.045))
    for p in pts:                                         # koseleri yuvarla
        d.ellipse([p[0] - S * 0.0225, p[1] - S * 0.0225, p[0] + S * 0.0225, p[1] + S * 0.0225], fill=WHITE)
    r2 = R * 0.62                                         # ic halka (ham cap)
    d.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], outline=CYAN, width=int(S * 0.03))
    r3 = S * 0.045                                        # takim noktasi
    tx, ty = cx + r2, cy
    d.ellipse([tx - r3, ty - r3, tx + r3, ty + r3], fill=CYAN)
    return img

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    big = render()
    for name, size in (("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180), ("favicon-32.png", 32)):
        big.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)
        print("yazildi:", name, size)
