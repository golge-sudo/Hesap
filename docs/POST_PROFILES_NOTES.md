# PocketCAM torna postları

## Kaynak modele özgü çıktı

- CTX310 XZC profili C indeksleme için G152, Kartezyen hareketlerde G100/G101/G102/G103 ve XK/YK, dişte G351 kullanır. Delme ve kılavuz açık hareketlere açılır.
- Haas ST30 profili M31/M33 ve dişte M23/M24 seçimini içerir.
- Mori NL2000 profili ana mil torna/freze modu, sıkma ve rijit kılavuz kodlarını içerir.
- Fanuc 0T profili kaynak posttaki takım değiştirme ve program sonu dizisini kullanır.
- VTM-120YB profili kaynakta bulunan G12.1/G13.1, mil modu ve sıkma dizilerini kullanır. Bu profilin çıktı biçimi genel OSP profilinden farklıdır.

## Kapsam

PocketCAM kendi takım yollarını üretir. SolidCAM GPPL çalışma ortamının tamamı çevrilmedi. Çift taret, karşı mil, B ekseni, mil senkronizasyonu, parça transferi ve SolidCAM'e özgü olaylar için PocketCAM'de tam karşılık bulunmuyor. LB25 ve CL200 genel kontrolcü temelini kullanmaya devam eder. Genel Okuma OSP canlı takım kodları makine yapılandırmasına bağlıdır.

Yazılım testleri için node tests/run_node.js çalıştırılır. Tezgâh üzerinde doğrulama yapılmadı.
