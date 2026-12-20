# Deney ön kaydı · 2026-12-15 (#309) · tam evren sonucu GÖRÜLMEDEN yazıldı
Kullanıcı: "Hepsini kur" (17 maddelik liste). Yalnız ölçüm: canlı bayrak ve canlı davranış değişmez, ağır koşu yalnız CI.
Dürüstlük notu: kod, 60 büyük hisselik küçük örneklemde (sektör haritasından, yanlı) çalışıyor mu diye denendi ve o çıktılar görüldü. Tanımlar ve eşikler ondan sonra değiştirilmedi.

## Ortak kurallar
- Taban B artık STG2'li (#308). Eski deneylerin (#304 ve öncesi) sayılarıyla doğrudan kıyaslanmaz.
- Portföy: `tools/deney.mjs` kapısı (iki yol, değişen işlem ≥ 10, BH, DSR) + yıllık kapı (≥ 6/10 yıl, DD ≤ taban + 3).
- Olay: seçim 2017–2022 ve sınama 2023 → 2026-09-11 aynı yönde, yılların ≥ %70'i +, plasebo ve küme ≥ %95.
- Sonuç görülüp parametre değişirse yeni ad + yeni deneme. Canlıya alma yalnız kapı + kullanıcı onayıyla.

| # | Madde | Koşu | Önceden eşik / karar |
|---|---|---|---|
| 1 | Yeni taban | deney + yillik STG0 | Stage-2 katkısı: STG0 tabanın altında kalırsa bayrak katkı veriyor |
| 2 | Aday hunisi | olay GOLGE · islem B | Bilgi. En çok eleyen süzgeç 3'teki deneyle birlikte okunur |
| 3 | R:R 0 / 2 / 3 | deney + yillik + islem RR0, RR2 (2025-12-15 → 2026-09-11) | Aynı pencerede günlük ve saatlik aynı yöndeyse çelişki moddan değil dönemden |
| 4 | Giriş anı | olay GOLGE · olc GENIS | Ertesi açılış farkı, kapanış kenarının > %30'unu siliyorsa taban "kapanış iyimser" notuyla |
| 5 | Batma sınırı | olc GENIS | Bilgi. Farkı sıfırlayan çıkma oranı < %1 ise sonuç "kırılgan" |
| 6 | Momentum 12-1 | yerel, yapıldı | ✓ Hata yok: ilk 10 ve son 10 ayrı hisseler (ortak 0), maliyetsiz −%20,18 / −%20,42, aylık korelasyon 0,75. İlişki tepe biçimli: orta beşlik +%13,4, en güçlü +%2,9, en zayıf −%4,7 |
| 7 | KES52 | deney + yillik | kapı |
| 8 | Aylık 52H sepeti | deney + yillik P52 · olay FAKTOR (10 yıl) | kapı · faktör: XU100 üstü, 3 dönem +, plasebo ≥ %95 |
| 9 | VETO | deney + yillik | kapı (değişen işlem < 10 → ölçülemedi) |
| 10 | CAL12 | deney | kapı. Tüm önseller 0,45'in altında → etkisi büyük ölçüde boyut küçültme; getiri/DD birlikte okunur |
| 11 | Temettü öncesi | olay OLAYF | fark > 0, 3 dönem +, plasebo ≥ %95. İlan tarihi geçmişi yok → iyimser |
| 12 | VCP | olc GENIS | olay ölçütü + 52H kırılımından iyi |
| 13 | Sektör | olc GENIS · deney + yillik SEKR | kapı. Sektör haritası ~108 hisse, bugünkü üyelik → SEKR evreni de daraltır |
| 14 | VİOP dökümü | olay GOLGE · islem B 2017 | Plasebo ≥ %95 · en iyi 3 işlem toplamın ≥ %70'i ise "birkaç işleme bağlı" |
| 15 | VİOP baz | `node tools/viop-baz.mjs` (yerel, yapıldı) | ✓ 97 kontrat: teorik fiyat medyan sapması ≤ 35 gün +%0,03 · 36–70 gün +%0,53 · > 70 gün +%0,42. Tek an, ~15 dk gecikmeli veri |
| 16 | Sinyal ömrü | olc GENIS | Tepe, mevcut tutma süresinden 5 günden uzaksa zaman stopu deneyi önerilir |
| 17 | Sade giriş | deney + yillik SADE · olc GENIS (sade, tek momentum) | kapı · tek momentum 20/60 g farkı ≥ motor AL trend − 0,1 |

Kurulmayanlar: **dip stopu 2 ATR** (canlı stop zaten 2 ATR, `trader.mjs` slDist; %41 gürültü "yapısal dip" varyantına ait) · **RSI ≥ 63 silmesi kapalı** (Eagle'da `gecAl` ile zaten canlı; karşıtı GEC0 #304'te ✗).

## Sonuç (CI db5dcbf, 2026-12-17 · ön kayıttan SONRA görüldü)
⚠ **VİOP bayat fiyat hatası (#312):** bu tablodaki bütün portföy koşuları hatalı VİOP kâr/zararını taşır (taban ve aday aynı hatayı taşır). 9 yıl taban: kayıtlı VİOP +5.929.617₺, 611 işlemin 186'sı gün aralığı dışında kapanmış, yalnız çıkış fiyatı düzeltilince −687.084₺ (atlanan stoplar hesapta yok). 9 yıllık "VİOP ana gelir" dayanağı geçersiz.

| Deney | 12 ay saatlik (B +45,6 · DD %1,6 · +317₺) | 9 yıl yıllık (B +128,5 · DD %6,4) | Karar |
|---|---|---|---|
| STG0 | +38,3 · −253₺ ✗ | +160,5 · 6/10 ✓ | çelişkili: Stage-2 9 yılda katkı vermiyor |
| RR0 | +24,7 · −316₺ ✗ | +185,7 · 5/10 ≈ · DD 8,5 | çelişkili |
| RR2 | +21,6 · −348₺ ✗ | +186,4 · 6/10 ✓ · DD 8,5 | çelişkili |
| KES52 | +45,9 · +469₺ ≈ p 0,40 | +78,3 · 2/10 ✗ | geçmedi |
| P52 | +19,4 · −578₺ ✗ | +119,2 · 3/10 ✗ | geçmedi |
| VETO | +45,2 · +318₺ ✗ | +135,6 · 4/10 ✗ · DD 4,4 | geçmedi |
| SEKR | +48,6 · +1.048₺ ≈ p 0,16 | +76,0 · 2/10 ✗ | geçmedi |
| SADE | +43,1 · +768₺ ✗ | +72,6 · 4/10 ✗ | geçmedi (olay düzeyinde 4 vadede ✓) |
| CAL12 | +42,8 · +73₺ ✗ | — | geçmedi |

- **Huni:** AL'lerin %82–87'sini R:R < 3 eliyor; günlerin %77–82'sinde aday kalmıyor. **R:R aynı pencere günlük** (2025-12-15 → 2026-09-11): B +41,0 · RR0 +26,6 · RR2 +27,7 → çelişki moddan değil dönemden.
- **Giriş anı:** olayda ertesi açılış 20 g farkının yarısını siliyor (−0,39 puan), Eagle işlemlerinde −0,04 R. **Batma sınırı:** trend AL 20 g %0,75 → kırılgan.
- **Olay:** sade giriş ✓ (20 g +2,0/+2,7) · VCP ✗ · tek momentum ✗ · sektör 60 g ✗ (zayıf sektör de ✓) · veto ✗. **Ömür:** trend AL farkı 60. güne kadar büyüyor → uzun tutma deneyi önerilir.
- **Temettü öncesi:** n 1755, rastgele 15 güne fark +1,23, 3/3 dönem, plasebo %100 → ✓ eşik. Açık: ilan tarihi yok, mevsim ve tarih kümesi ayrıştırılmadı.
- **52H aylık sepet 10 yıl:** yıllık +45,7 (XU100 +30,4), 3. dönem −, plasebo 94,8 → geçmedi (sınırda).
- **VİOP seçimi:** plasebo 61,7 (9 yıl) · 83–89 (12 ay) → seçim kanıtsız.
- **Yeniden ölçüm (#312, parametre aynı, yalnız hata düzeltmesi):** deney + yıllık STG0, RR2 · islem B 12 ay penceresi ve 2017.

## Yeniden ölçüm (#312, VİOP bayat fiyat düzeltildikten sonra · CI e9df43f, 2026-12-18)
- **VİOP, 2017 → 2026-09-11:** 902 işlem, −1.308.043₺, isabet %44; çıkışların hepsi gün aralığında; vade farkı −3,79 M₺; seçim plasebosu 58. 12 ay penceresi: 82 işlem, +2.332₺ (hatalı hâli +41.185₺). Kullanıcı kararı (2026-12-18): VİOP açık kalır.
- **RR2:** 12 ay ✗ (+26,3 ↔ B +42,1) · 9 yıl ✓ (+85,8 ↔ +23,8, 6/10) → çelişki sürüyor. **STG0:** 12 ay ✗ (+37,8) · 9 yıl ≈ (+54,6, DD 9,4).

## VİOP iyileştirme (#318 · CI 43af3f9, 2026-12-18; taban #317 sonrası: savunma yok)
| Deney | 12 ay saatlik (B +43,8 · DD %3,5) | 9 yıl (B +18,4 · DD %6,3) | Karar |
|---|---|---|---|
| VTEM teminat %90 | +46,2 · test ✓ · DD ✓ · net/poz −8₺ · p 0,12 ≈ | +31,1 · 7/10 ✓ | en iyi aday; çoklu deneme ve DSR ✗ |
| VRSI (RSI ≥ 63 yok) | +46,5 · test ✗ · p 0,26 ≈ | +25,1 · 5/10 ≈ | geçmedi |
| VVADE (< 15 gün → sonraki ay) | +40,5 ✗ | +15,5 · 4/10 ✗ | geçmedi |
| VHEP (üçü) | +43,8 · test ✗ ≈ | +15,1 · 4/10 ✗ | geçmedi |
