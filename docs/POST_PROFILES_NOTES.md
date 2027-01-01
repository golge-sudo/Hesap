# Deneysel torna post profilleri

Bu güncelleme PocketCAM'e Okuma OSP-P300L/LA ve Haas torna profillerini ekler. Mevcut Mori, Fanuc, Siemens, Mitsubishi ve Doosan profilleri korunur.

Ek başlangıç profilleri Okuma LB25, Mori Seiki CL200 ve NL2000, Fanuc 0T ve Siemens 840D / CTX içindir. Model profilleri ilgili kontrolcü şablonunu kullanır. Makineye özel M kodları veya canlı takım kinematiği doğrulanmamıştır.

## Kapsam

Alın, dış ve iç tornalama açık paso olarak üretilir. G71/G70 veya G76 çevrimleri kullanılmaz. Kanal, diş, delme, kılavuz, canlı takım ve çubuk tekrar işlemleri yeni deneysel profillerde engellenir. Desteklenmeyen işlem varsa NC çıktısı boş bırakılır ve hata gösterilir.

## Kurulum

ZIP dosyasını açın. İçindeki src ve tests klasörlerini mevcut GitHub deposunun köküne aynı yollarla yükleyin. docs içindeki bu not isteğe bağlıdır. Depodaki diğer dosyaları koruyun. GitHub ZIP dosyasını otomatik açmaz.

## Makinede doğrulama

Profiller deneysel ve tezgâhta doğrulanmamıştır. Okuma için takım alanına makinenizde doğrulanan T ve altı rakamı (uç telafisi numarası, takım numarası, ofset numarası) girin. Haas için T ve dört rakam kullanılır. Bunlar biçim kontrolleridir, takım verisinin doğruluğunu doğrulamaz.

Varsayılan başlangıç, devir sınırı, yön, soğutma ve takım çağrısı makinenizin ayarlarına göre doğrulanmalıdır. Otomatik referans dönüşü eklenmez. Güvenli takım değiştirme konumu ve makineye özel M kodları belirlenmeden çalıştırmayın. Takım burnu telafisi yönü mevcut PocketCAM varsayımını kullanır. Taret yönü farklıysa kontrol edin. Kontrolcü kılavuzu, simülasyon ve yetkin operatörün kontrollü kuru çalışması gerekir.

## Test

Mevcut testler için `node tests/run_node.js`, yeni profiller için `node tests/post_profiles_test.js` çalıştırın. Testler yazılım çıktısını denetler ve tezgâh uyumluluğunu onaylamaz.

