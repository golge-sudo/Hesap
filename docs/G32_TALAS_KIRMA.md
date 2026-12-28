# G32 Talaş Kırma (dış diş)

Operasyon ağacı → Diş Çekme → "Diş Yöntemi": G76, G92, Düz G32, G32 Talaş Kırma.
Talaş kırmada dalga sıklığı (Sık / Normal / Seyrek) ve çıktı (Düz kod / Fanuc Macro B) seçilir.
Düz G32 pasoları radyal dalar (G92 açılmış pasolarla aynı derinlikler).

Makro: Custom Macro B gerekir; #1–#36 ve #101 sonrası değişkenler kullanılır. Yalnız Fanuc, Mori, Doosan.

- Takım X'te üçgen dalga çizer. Tek pasolarda yarım dalga = 1/2/3 devir, çift pasolarda yarısı.
- Talaş, bir önceki yüzeye 0,01 mm (yarıçapta) kala incelip kopar.
- Son iki paso düzdür (nihai derinlikten 0,005 mm yukarıda ve nihai derinlikte).
- ap tablosu: toplam radyal derinlikler, boşlukla ayrılır, son değer nihai derinlik. Örnek: `0.325 0.637 0.934 ... 2.79`
- Boşsa otomatik tablo: paso artışı giderek azalır, paso sayısı "İlk Paso" değerine göre artırılır.

Sınırlar: silindirik diş; Siemens (G33) yok; tezgahta denenmedi.
İlk deneme: X ofseti ile parçadan uzakta boşta, sonra yumuşak malzemede. Diş sonunda boşaltma kanalı olmalı.

## Elmas (uç) tipi
- Standart derinlik: eski davranış.
- Tam profil: hatveye özel uç, derinlik 0,6134×P (55°: 0,6403×P). Tepe sıyırma için çapta fazla malzeme verilir.
- Kısmi profil (V): derinlik burun radyüsünden hesaplanır (yanaklar bölüm dairesinde kalır). Tepe kesilmez.

Hızlı Araçlar → Diş: Çevrim listesinde "G32 Talaş Kırma" ve "Elmas (uç) tipi". Aynı hesap modülünü kullanır.

## İç diş
- Ön delik = nominal çap − 2×derinlik − fazla malzeme. Program başında yorum olarak yazılır.
- Tam profil derinliği 0,5774×P (M24×3 örneğinden), standart 0,5413×P.
- Geri çekilme: delik çapından 1 mm küçük (değiştirilebilir).
- Bara çapı ve eksenden uca girilirse çarpma, sarkma girilirse 3×çap kontrolü yapılır.
- 55° iç diş örnek programla doğrulanmadı.
