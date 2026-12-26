# PocketCAM

Torna CAM, G-kod üretici ve G112 hızlı hesaplayıcılar. Çevrimdışı çalışan, iPhone ana ekranına eklenebilen PWA.

- Yayın adresine her `main` gönderiminde GitHub Actions testleri çalıştırır, `dist/` klasörünü derler ve GitHub Pages'e yayınlar (`.github/workflows/pages.yml`).
- Kurulum, güncelleme, sorun giderme ve geliştirme komutları: [DAGITIM.md](DAGITIM.md)
- Elle derleme: `python build.py` → `dist/`, testler: `node tests/run_node.js`
- G71/G70 ve takım burnu telafisi (G41/G42) kuralları ve seçenek: [docs/G71_TAKIM_TELAFISI.md](docs/G71_TAKIM_TELAFISI.md)
