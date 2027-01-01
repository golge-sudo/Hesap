# PocketCAM torna postları

## Genel Okuma OSP

PocketCAM'in kendi takım yolları için Okuma çıktı katmanı kullanılır. SolidCAM GPPL dosyalarını çalıştıran bir yorumlayıcı değildir. P300LA'ya özel makine doğrulaması bu sürümün kapsamına alınmadı.

- Alın, iç/dış tornalama, kanal ve parça kesme açık hareketlerle üretilir.
- Diş pasolarında OSP'nin G34 biçimi kullanılır. Talaş kırma hareketleri makro yerine açık satırlara açılır.
- Merkez delme açık gagalama hareketleriyle, merkez kılavuz G77/G78 ile üretilir.
- Canlı takım delme ve kılavuz için OSP M-tool çevrimleri, çokgen ve düz yüzeyler için G137/G136 dönüşümü kullanılır. Y hareketleri mevcut PocketCAM geometrisiyle korunur.

## Makine ayarları

Okuma canlı takım işlemleri için özel post profilinde liveOn ve liveOff alanlarına makinenin doğrulanmış C ekseni ve canlı takım açma/kapatma dizilerini girin. Bu alanlar boşken uygulama NC dışa aktarmasını durdurur. tLiveSpeed, tTool, home, soğutma ve diğer M kodlarını da makineye göre doğrulayın. Taret yönü ve takım ucu/ofset biçimi makineye bağlıdır. Okuma çubuk tekrar programı için henüz makineye özel alt program tanımı yoktur ve bu durumda hata gösterilir.

## Diğer profiller

Haas, Fanuc 0T, Mori CL200/NL2000 ve Siemens 840D/CTX profilleri ilgili mevcut kontrolcü şablonuna dayanır. Model adları makinenin tüm kinematiğinin veya özel M kodlarının doğrulandığı anlamına gelmez. Mevcut PocketCAM işlemleri korunur. Siemens diş pasoları G33/K biçimini kullanır.

## Doğrulama

Kaynaklar OSP P200L ve E100L programlama kılavuzlarıyla karşılaştırıldı. Gerçek tezgâhta doğrulama yapılmadı. Özellikle canlı takım, polar dönüşüm, takım ofsetleri, güvenli geri çekilme ve makine M kodları için tezgâh kılavuzu ve kontrollü kuru çalışma gerekir.

Testler `node tests/run_node.js` ile çalışır. Yazılım testleri tezgâh kabul testi değildir.

Kaynaklar

- https://www.manualslib.com/manual/1251887/Okuma-Osp-P200l.html
- https://studylib.net/doc/27545385/okuma-osp-e100l-progmanual

