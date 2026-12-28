# Kısa G-kod ve simülasyon

- Ayarlar → "G-Kod Yazımı": Kısa (varsayılan) / Tam. Kısa yazımda G00/G01 satırlarında değişmeyen X/Z/F ve tekrar eden G yazılmaz.
  Çevrim, G32, G92, telafi, makro ve takım satırları aynen kalır. Siemens'te uygulanmaz. Hızlı Araçlar çıktısı değişmez.
- ⏮ Geri / İleri ⏭: bir takım hareketi. SB: Oynat her basışta bir hareket ilerletir. M01: M01 satırında durur.
- Çevrim (G71/G70/G76) hareketleri çevrim satırında; makro döngüsündeki hareketler yakın sabit satırda gösterilir.
- Yakınlaştırma: tekerlek, iki parmak veya ＋/－. Sürükleyerek kaydırılır. "Sığdır" sıfırlar.
- 3D: WebGL. Kesit (çeyrek çıkarılır), Saydam. Delikler koyu disk olarak işaretlenir (gerçek boşaltma değil).
  WebGL yoksa eski çizim kullanılır.
