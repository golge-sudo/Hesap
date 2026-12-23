# PocketCAM — yayınlama ve iPhone'a kurma

## 1. GitHub Pages'e yayınlama

Ücretsiz GitHub Pages için depo **herkese açık (Public)** olmalıdır; kod herkes tarafından görülebilir.
Depoya kişisel veri, proje dosyası ya da şifre koyma.

### 1a. Otomatik yayın (önerilen): GitHub Actions

Depoya **kaynak kodu** yüklersin; testleri çalıştırıp derlemeyi ve yayını GitHub yapar. Yanlış klasör yükleme,
eksik `icons/` gibi hatalar olmaz. Testlerden biri başarısız olursa **yayınlanmaz**, site önceki çalışan sürümde kalır.

**Sırayı değiştirme** (aksi halde site kısa süre kaynak sürümle açılır):

1. **Settings → Pages → Build and deployment → Source: "GitHub Actions"** seç.
   (İlk başarılı yayına kadar adres kısa süre açılmayabilir. Ana ekrana eklenmiş uygulama önbellekten çalışmaya devam eder.)
2. Depodaki eski yayın dosyalarını sil: `index.html`, `sw.js`, `manifest.webmanifest`, `icons/`, `PocketCAM.html`.
3. `PocketCAM_kaynak_github.zip` içeriğini **klasörleriyle** depoya yükle (`src/`, `tests/`, `icons/`, `tools/`, `build.py`, `index.html`, `sw.js`, ...)
   ve **Commit** et. Klasör yüklemek için bilgisayar tarayıcısını veya `git push` kullan.
4. Gizli `.github` klasörü yüklenmemiş olabilir. Depoda `.github/workflows/pages.yml` yoksa: **Add file → Create new file**,
   dosya adına `.github/workflows/pages.yml` yaz (eğik çizgiler klasör oluşturur), `pages.yml` içeriğini yapıştır, **Commit**.
5. **Actions** sekmesinde "PocketCAM yayın (GitHub Pages)" çalışır. Yeşil işaretten sonra site güncellenmiştir.
   Kırmızıysa işleme tıkla, hangi adımın (test / derleme / paket denetimi) başarısız olduğu günlükte yazar.

Bundan sonra: değişen dosyayı depoya yükle (veya `git add . && git commit -m "..." && git push`); gerisini GitHub yapar.
Telefonda "Yeni sürüm hazır — Yenile" bildirimi çıkar. Workflow'u elle başlatmak için: Actions → workflow'u seç → **Run workflow**.

Sık görülen hata: "Get Pages site failed" ya da "Pages not enabled" → 1. adımdaki Source ayarı yapılmamış.

### 1b. Elle yayın (yedek yöntem)

1. **Settings → Pages**: Source olarak *Deploy from a branch*, Branch `main`, klasör `/ (root)`.
2. `python build.py --zip` çalıştır; çıkan `PocketCAM_yayin.zip` içindeki dosyaları (index.html, sw.js, manifest.webmanifest,
   icons klasörü, PocketCAM.html) olduğu gibi depo köküne yükle. **Proje kökünü (src/ klasörlü) yükleme**, çevrimdışı çalışmaz.
3. Adres: `https://KULLANICI_ADIN.github.io/DEPO_ADI/` (GitHub menü adları zamanla değişebilir).

Uygulama tüm yolları göreli kullanır, bu yüzden alt dizinde (`/DEPO_ADI/`) sorunsuz çalışır.

## 2. iPhone'a kurma

1. **Önce yedek al.** Safari'deki kayıtlı proje ile ana ekrandan kurulan uygulamanın depoları ayrıdır:
   Safari'de bir proje yaptıysan **Menü → Kaydet** ile JSON'a indir, uygulamayı kurduktan sonra **Yükle** ile geri aç.
2. Adresi **Safari'de** aç (Chrome değil).
3. **Paylaş → Ana Ekrana Ekle**.
4. Uygulamayı ana ekrandan aç. İlk açılışta "Çevrimdışı kullanıma hazır" bildirimi gelir; bundan sonra internet olmadan çalışır.

## 3. Çevrimdışı çalışmıyorsa (sorun giderme)

Menüdeki durum satırına bak (☰ Menü, en altta):

| Durum satırı | Anlamı ve çözüm |
|---|---|
| **Çevrimdışı hazır ✓ · sürüm …** | Tamam. Uçak modunda da açılır. |
| **Çevrimdışı hazırlanıyor…** | Henüz önbelleğe alınmadı. İnternet açıkken uygulamayı **ana ekran simgesinden** aç ve birkaç saniye bekle. |
| **⚠ Kaynak sürüm: çevrimdışı çalışmaz** | Depoya yanlış dosyalar yüklenmiş (proje kökü: `src/` klasörü var). Yalnızca `PocketCAM_yayin.zip` içindekileri yükle. |
| **⚠ Çevrimdışı kurulamadı** | `index.html` veya `sw.js` depoda eksik. Zip içeriğini eksiksiz yeniden yükle. |

Hızlı kontrol: tarayıcıda `https://KULLANICI.github.io/pocketcam/sw.js` adresini aç. İçinde `const BUILD = '…'` satırında
**10 haneli bir kod** görmelisin. `__BUILD_ID__` yazıyorsa kaynak sürüm yüklenmiştir.

Depo kökünde şunlar olmalı: `index.html`, `sw.js`, `manifest.webmanifest`, `icons/` (ve isteğe bağlı `PocketCAM.html`).
**`src/` klasörü olmamalı.**

iPhone notları:
- Ana ekrana eklenen uygulamanın deposu Safari'den **ayrıdır**. Çevrimdışı önbelleği, uygulamayı **ana ekran simgesinden ilk kez internetliyken açtığında** oluşur; yalnızca Safari'de açıp eklemek yetmez.
- Yanlış sürümle eklediysen: önce **Kaydet (JSON)** ile projeyi indir, ana ekran simgesini sil, doğru dosyaları yükle, Safari'de yeniden aç, tekrar **Ana Ekrana Ekle**, simgeden bir kez internetliyken aç, durum satırı "hazır ✓" olunca **Yükle** ile projeni geri al.

## 4. iPhone kabul testi (nihai doğrulama senin telefonunda)

Otomatik testler Chromium ile yapıldı; Safari (WebKit) motoru ve gerçek iPhone ile **test edilmedi**. Çevrimdışı çalışma
ancak bu listeyle kabul edilir:

1. Safari'de yayın adresini aç, sayfanın tamamen yüklenmesini bekle.
2. ☰ Menü en altta durum satırı **"Çevrimdışı hazır ✓ · sürüm …"** olsun (önce "hazırlanıyor…" görünüp birkaç saniyede değişir).
3. **Ana Ekrana Ekle**, Safari'yi kapat.
4. Uygulamayı **ana ekran simgesinden** internetliyken aç, durum satırı yine "hazır ✓" olsun (ana ekran uygulamasının deposu ayrıdır, kurulum burada da bir kez yapılır).
5. Uygulamayı tamamen kapat (çok görevli ekrandan yukarı kaydır), **uçak modunu aç**.
6. Simgeden aç: stil, menüler, kontur çizimi, simülasyon ve G-kod görünmeli.
7. Hızlı Araçlar: çokgen, delik, diş çekme çıktıları gelmeli. Önceden kaydedilmiş proje listede/açılabilir durumda olmalı.
8. İnterneti aç, yeni sürüm yayınladıysan **"Yeni sürüm hazır — Yenile"** çıkmalı.

Bu listenin 2, 6 veya 7. adımı başarısızsa, hangi adımda ve ekranda ne gördüğünü yaz.

## 5. Güncelleme

**Otomatik yayında (1a):** kaynak dosyayı depoya yükle, gerisini GitHub yapar.

**Elle yayında (1b):**
1. `python build.py` çalıştır (testler: `node tests/run_node.js`).
2. `dist/` içindeki değişen dosyaları (en azından `index.html` ve `sw.js`) depoya yeniden yükle.
3. Uygulamayı internetliyken aç: "Yeni sürüm hazır — Yenile" bildirimi çıkar, **Yenile**'ye bas.

## 6. Veri ve yedek

- Projeler tarayıcının yerel deposunda (localStorage) tutulur. iOS uzun süre kullanılmayan web sitelerinin verisini silebilir;
  ana ekrana eklenmiş uygulamada bu risk daha düşüktür ama **düzenli olarak Kaydet (JSON) ile yedek al**.
- Depo anahtarı (`pocketcam_mapps_project_v1`) eski sürümden kalmadır; değiştirilirse kayıtlı projeler görünmez olur.

## 7. Geliştirme komutları

| Komut | Ne yapar |
|---|---|
| `python build.py [--zip]` | `dist/` klasörünü üretir (PWA, tek dosya uygulama, service worker damgası); `--zip` yayın paketini de hazırlar |
| `python tests/package_check.py` | Yayın paketi statik denetimi (gömülü CSS/JS, sürüm tutarlılığı, manifest, ikonlar, zip içeriği) |
| `node tests/run_node.js` | Birim testleri + G-kod altın kopya karşılaştırması |
| `node tests/run_node.js --update` | G-kod değişikliği **bilerek** onaylandıysa altın kopyayı yeniler |
| `python tests/fuzz_compare.py` | Hızlı Araçlar'ı referans `g112_hesap.html` ile rastgele girdilerle karşılaştırır |
| `python tests/pwa_test.py` | PWA: kurulabilirlik, çevrimdışı açılış, hesaplayıcılar/çizim/G-kod çevrimdışı, güncelleme. Alt dizin: `POCKETCAM_SUBPATH=Hesap python tests/pwa_test.py` |
| `python tests/pwa_deploy_test.py` | Yanlış yayın senaryoları: kaynak sürüm yüklenmesi, eksik klasör, izole ilk açılış |
| `python tools/make_icons.py` | İkonları yeniden üretir |

Tek dosya kullanımı: `dist/PocketCAM.html` doğrudan açılır (service worker `file://` altında çalışmaz, çevrimdışı zaten dosyadır).
