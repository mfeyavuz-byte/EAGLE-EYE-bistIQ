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
