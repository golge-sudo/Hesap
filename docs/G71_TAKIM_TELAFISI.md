# G71/G70 ve takım burnu telafisi (G41/G42)

## PocketCAM'in ürettiği yerleşim (Fanuc tipi: Mori, Fanuc, Mitsubishi, Doosan)

```
(kaba takım, telafisiz)
G00 X52. Z2.
G71 U1.8 R0.5
G71 P100 Q110 U0.4 W0.15 F0.24
N100 G00 X0.          <- P..Q şekil programı: G40/G41/G42 YOK
...
N110 G01 ...
(finiş takımı)
G42 G00 X52. Z2.      <- G41/G42 çevrimden ÖNCE (iç çapta G41)
G70 P100 Q110
G40 G00 X52. Z2.      <- G40 çevrimden SONRA, P..Q dışında
```

Siemens (G71 yok, açılmış paso): `G42` kontura yaklaşırken, `G40` çıkış hareketiyle birlikte verilir.

## Neden böyle

Fanuc kılavuzları (30i/31i/32i, 0i-F Plus, CNC Lathe B-64484EN-1) çoklu tekrarlı çevrimlerde telafiyi şöyle tarif eder:
G41/G42 çevrim komutundan (G70–G73) **önce** verilir, G40 hedef şekil programının (P..Q) **dışında** verilir.
Telafi şekil programının **içinde** verilirse 30i tipi kontrolcüler PS0325 "UNAVAILABLE COMMAND IS IN SHAPE PROGRAM"
alarmı verebilir. Eski PocketCAM sürümü `N100 G42 G00 X0.` yazıyordu; bu kural nedeniyle düzeltildi.

Bu bilgi Fanuc kılavuz metinlerinden alındı. **Tezgahının kontrolcü sürümü ve parametreleri** (ör. şekil programındaki
telafiyi G70'te geçerli kılan parametre) farklı olabilir. Doğrulamak için kendi kılavuzuna bak ve ilk çalıştırmayı kuru yap.

## Seçenek: "Takım burnu telafisi (G41/G42)"

- Dış/İç tornalama operasyonlarında **Takım & Paylar** satırında ve operasyon düzenleyicisinde vardır. Varsayılan: açık.
- **Açık:** yukarıdaki yerleşim. Telafi yalnızca finiş (G70) için kullanılır; kaba paso telafisizdir (finiş payı U/W bunu karşılar).
- **Kapalı:** tornalamada hiç G40/G41/G42 yazılmaz. Yol, takım ucunun (hayali uç) yoludur. Eğimli ve yaylı yüzeylerde uç
  yarıçapı ölçü hatası bırakır; operasyon kontrolleri en büyük hatayı tahmin eder, normal yönde `r·(sinθ + cosθ − 1)`
  (45° pahta R0.4 için ≈ 0.166 mm). Silindir ve alın yüzeylerinde hata yoktur.
- Ayar proje JSON'una (`useTNRC`) kaydedilir. Eski projelerde alan yoksa açık kabul edilir.

## Varsayımlar ve dikkat

- Kontrolcüde uç yarıçapı (R) ve **hayali uç numarası (T)** takım ofset sayfasına girilmiş olmalı; telafi bunlarla çalışır.
- Yön seçimi: dış çap G42, iç çap G41. Takım eksen üstünde ve X+ yukarı olan (arka taret / eğik yatak) tezgahlar için geçerlidir.
  Takım eksen altındaysa (ön taret) yönler tersine döner; PocketCAM bunu şu an ayarlamıyor.
- G42 yaklaşma bloğunda verilir. Takım zaten o noktadaysa blokta hareket olmaz; Fanuc telafiyi bir sonraki harekette başlatır.
  İlk sürüşte yaklaşma mesafesinin uç yarıçapından büyük olduğundan emin ol (varsayılan paso girişi 2 mm ve üstü).
