# PocketCAM — yayınlama ve iPhone'a kurma

## 1. GitHub Pages'e yayınlama (bir kez)

Ücretsiz GitHub Pages için depo **herkese açık (Public)** olmalıdır; kod herkes tarafından görülebilir.
Depoya kişisel veri, proje dosyası ya da şifre koyma.

1. github.com'da **New repository** oluştur, adı örneğin `pocketcam`, **Public**.
2. **Add file → Upload files**: `PocketCAM_yayin.zip` içindeki dosyaları (index.html, sw.js, manifest.webmanifest,
   icons klasörü, PocketCAM.html) olduğu gibi yükle ve **Commit** et. Klasör yüklemek için bilgisayar tarayıcısını kullan;
   iPhone Safari'de klasör yüklenemeyebilir.
3. **Settings → Pages**: Source olarak *Deploy from a branch*, Branch: `main` ve klasör `/ (root)` seç, **Save**.
4. Bir iki dakika sonra adres şu olur: `https://KULLANICI_ADIN.github.io/pocketcam/`
   (GitHub menü adları zamanla değişebilir; Pages ayarı Settings içinde bulunur.)

Uygulama tüm yolları göreli kullanır, bu yüzden alt dizinde (`/pocketcam/`) sorunsuz çalışır.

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

## 4. Güncelleme

1. `python build.py` çalıştır (testler: `node tests/run_node.js`).
2. `dist/` içindeki değişen dosyaları (en azından `index.html` ve `sw.js`) depoya yeniden yükle.
3. Uygulamayı internetliyken aç: "Yeni sürüm hazır — Yenile" bildirimi çıkar, **Yenile**'ye bas.

## 5. Veri ve yedek

- Projeler tarayıcının yerel deposunda (localStorage) tutulur. iOS uzun süre kullanılmayan web sitelerinin verisini silebilir;
  ana ekrana eklenmiş uygulamada bu risk daha düşüktür ama **düzenli olarak Kaydet (JSON) ile yedek al**.
- Depo anahtarı (`pocketcam_mapps_project_v1`) eski sürümden kalmadır; değiştirilirse kayıtlı projeler görünmez olur.

## 6. Geliştirme komutları

| Komut | Ne yapar |
|---|---|
| `python build.py` | `dist/` klasörünü üretir (PWA, tek dosya uygulama, service worker damgası) |
| `node tests/run_node.js` | Birim testleri + G-kod altın kopya karşılaştırması |
| `node tests/run_node.js --update` | G-kod değişikliği **bilerek** onaylandıysa altın kopyayı yeniler |
| `python tests/fuzz_compare.py` | Hızlı Araçlar'ı referans `g112_hesap.html` ile rastgele girdilerle karşılaştırır |
| `python tests/pwa_test.py` | PWA: kurulabilirlik, çevrimdışı açılış, güncelleme akışı |
| `python tests/pwa_deploy_test.py` | Yanlış yayın senaryoları: kaynak sürüm yüklenmesi, eksik klasör, izole ilk açılış |
| `python tools/make_icons.py` | İkonları yeniden üretir |

Tek dosya kullanımı: `dist/PocketCAM.html` doğrudan açılır (service worker `file://` altında çalışmaz, çevrimdışı zaten dosyadır).
