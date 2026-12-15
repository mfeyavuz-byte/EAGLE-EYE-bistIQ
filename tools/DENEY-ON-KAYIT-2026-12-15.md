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
