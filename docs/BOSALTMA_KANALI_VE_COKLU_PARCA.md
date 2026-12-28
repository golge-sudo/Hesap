# Boşaltma kanalı ve çubuktan çoklu parça

## Boşaltma kanalı (İşlemler → Boşaltma Kanalı)
- DIN 76-1:2025-10 form A/B (dış), C/D (iç): ölçüler hatveden. DIN 509 form E/F: ölçüler çaptan.
- "Omuz Alnı Z": omuz yüzeyinin Z'si; diş veya silindir +Z tarafındadır.
- Takım rampaya ve alna girebilmeli; uç radyüsü kanal radyüsünden büyük olmamalı. G41/G42 için ofsette R ve T girili olmalı.
- Tablolar yayımlanmış özetlerden alındı (zencnc.com, dswerk.de, ekinsun.com); standart metni görülmedi.
- DIN 509'da f, omuz alnından 15° rampanın silindire çıktığı noktaya kadar alındı.

## Çubuktan çoklu parça (Takım & Paylar → Çubuktan Parça Adedi)
- Ana program M98 ile alt programı çağırır; alt program dayama + bütün operasyonlar + M99.
- Ayna açma kodu varsayılan M00 (elle). Tezgahın ayna M kodunu üreticinin kitabından alın; iş mili durmadan ayna açılmamalı.
- Parça kesme son operasyon olmalı. Siemens'te üretilmez.
- Dayama takımı ve ofseti tezgahta tanımlı olmalı.
