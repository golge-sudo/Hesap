# PocketCAM torna postları

## Model işlevleri

- Okuma LB25: silindirik tek ağızlı dişte kaynak G71 biçimi, M32/M34/M33 seçimi ve M75/M22. Açık paso seçeneği korunur.
- Mori CL200: kaynak G76 başlığı, derinlik ve paso biçimi.
- Mori NL2000: ana/karşı mil seçimi, freze/torna modları, sıkma, rijit kılavuz.
- CTX310 XZC: C indeksleme, Kartezyen hareket, diş ve açık delme/kılavuz hareketleri.
- VTM-120YB: mil modu, sıkma, B ekseni sıkma ve polar biçim.
- Haas ST30: kaynak başlangıç/bitiş ve diş pah kodları.
- Fanuc 0T: kaynak takım değişimi ve bitiş dizisi.

## Makine işlevleri

Operasyon listesine Makine İşlevleri eklenebilir. Olay dizisi sırayla NC satırlarına çevrilir. Hareketlerde eksenler program koordinatlarıdır. X çap olarak kullanılır. Makine koordinatları için space alanına machine yazılır. Yaylarda plane ve arc alanları kullanılabilir. Açısal eksenler NC çıktısında korunur. Görsel stok benzetimi X/Z ile sınırlıdır.

~~~json
{
  "events": [
    {"op": "action", "name": "sub.select"},
    {"op": "action", "name": "sub.mill"},
    {"op": "action", "name": "sub.clamp"},
    {"op": "speed", "spindle": "live", "rpm": 1200, "direction": "cw"},
    {"op": "move", "mode": "rapid", "axes": {"X": 40, "Z": 5, "C": 90}},
    {"op": "move", "mode": "feed", "axes": {"X": 38, "Z": -10}, "feedMode": "min", "feed": 100}
  ]
}
~~~

Bu örnek NL2000 olay biçimini gösterir. Tam bir parça transfer programı değildir. Kaynaktan tanımlı işlev adları src/cam/machine_events.js içindeki MODEL_CODES bölümündedir. codes nesnesi özel işlev adlarını NC dizilerine bağlar. action tanımlı bir işlevi, code doğrudan verilen satırları yazar. tool takım çağırır, dwell saniye cinsinden bekler. move için rapid, feed, cw, ccw kullanılabilir. distance absolute veya incremental, plane xy, xz veya yz olabilir. arc alanı I/J/K/R içerir. feedMode min veya rev olabilir.

## Kapsam

PocketCAM kendi takım yollarını üretir. SolidCAM GPPL çalışma ortamının bütün olayları birebir çevrilmedi. Otomatik çift taret senkronizasyonu, karşı mile parça transferi ve B eksenli takım yolu üretimi henüz tam karşılığa sahip değildir. Makine işlevleri bölümü bu hareketleri açık olaylarla programlamaya imkân verir. Yazılım testleri tezgâh kabul testi değildir.

Testler node tests/run_node.js ile çalıştırılır.
