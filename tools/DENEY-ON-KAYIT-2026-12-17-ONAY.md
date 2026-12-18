# Deney ön kaydı · 2026-12-17 · Eagle Trader'a gün içi onay · sonuç GÖRÜLMEDEN yazıldı
Kullanıcı: "Evet, ölç". Yalnız ölçüm: canlı bayrak ve canlı davranış değişmez.

**Soru:** Eagle Trader günlük mumla AL veriyor, Hisse Tara aynı motoru 15 dk mumla çalıştırıyor. Yalnız ikisi de AL ise girmek sonucu iyileştirir mi?

**Tanım:** onay = aynı motor (`getSignals`), gün içi mum (son 300), üst trend günlük → karar "AL". Eşik ayarı YOK, tek tanım.

| Ölçüm | Veri | Geçme şartı |
|---|---|---|
| A · hisse olayı, 15 dk | son ~60 işlem günü, günlük AL (puan ≥ 60) | 10 günde onaylı − onaysız farkı 3 dönemin üçünde > 0 ve blok plasebo ≥ %95 |
| B · hisse olayı, saatlik | son ~2 yıl, beş günde bir örnek | aynı şart |
| C · portföy, saatlik | deney ONAY60, 12 ay (dip AL dahil) | `tools/deney.mjs` kapısı: iki yol, değişen işlem ≥ 10, BH, DSR |

- Uzun 15 dk geçmişi yok (Yahoo 60 gün). Saatlik mum yedek ölçüdür; 15 dk ile ne kadar aynı kararı verdiği de yazılır. Uyum < %70 ise B ve C, 15 dk onayı hakkında kanıt sayılmaz.
- 9 yıllık yıllık kapı bu veriyle koşulamaz. Bu yüzden üçü birden tutsa bile sonuç "kapıyı geçti" değil, en fazla "umut verici, canlıda gölgede izlenir".
- Yalnız dip AL ve 5 gün ayrıca yazılır, karar vermez. 10 günde onaylı grup XU100'ün gerisindeyse "kazandırır" denmez, en fazla "daha az kaybettirir" denir.
- Üç yeni deneme sayılır. Tanım sonuçtan sonra değişirse yeni ad + yeni deneme. Canlıya alma yalnız kullanıcı onayıyla.
- Hisse olayında üst trend günlük (src-backtest tanımı), canlıda haftalık; portföy ölçümü canlı kodu aynen kullanır.

## SONUÇ (2026-12-18, CI: Haftalık Backtest d8afe11 + deney ONAY60) · ✗ kapalı kalır
| Ölçüm | Onaylı | Onaysız | Fark (10 g) | Dönemler | Plasebo | Hüküm |
|---|---|---|---|---|---|---|
| A · 15 dk, 60 gün | 237 → −%1,63 | 269 → −%0,99 | **−0,64** | −2,30 / −0,97 / +1,11 | %19 | ✗ |
| B · saatlik, 2 yıl | 1.262 → −%1,37 | 1.262 → −%0,81 | **−0,56** | −0,08 / −1,21 / −0,38 | %12 | ✗ |
| C · portföy, 12 ay | +%44,5 | taban +%42,1 | +2,4 puan | 2/3 dönem | p 0,19 · DSR %3 | ≈ kapıdan geçmedi |

- Saatlik ↔ 15 dk aynı karar %71 (640) → B ve C geçerli vekil (eşik %70).
- 5 günde de aynı yön: 15 dk −0,77, saatlik −0,16.
- Onay neredeyse hiç dip AL'e gelmiyor (15 dk 5/34, saatlik 2/36). C'deki küçük iyileşme bu yüzden büyük olasılıkla dip alımlarının elenmesinden geliyor (çıkarım; 25 işlem yalnız tabanda). Dip ayrımı karar vermez, örnek küçük.
- Hüküm: 15 dk onayı hisse seçimini iyileştirmiyor, tersine onaylılar daha kötü. Canlıya alınmaz. Canlı davranış değişmedi.
