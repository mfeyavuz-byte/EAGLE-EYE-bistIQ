# Deney ön kaydı · 2026-12-20 · ORB/TTM gün içi girişle · SONUÇ GÖRÜLMEDEN yazıldı
**Neden:** önceki ölçüm geçersizdi (#256): canlı motor yalnız kapanışa yakın girdiği için (KP) ORB/TTM süzgeci hiç devreye girmiyordu.
**Senaryolar** (12 ay, saatlik, gün içi giriş noktaları, iki yol; taban B = bugünkü canlı):
| Kod | Ne değişir |
|---|---|
| KP0 | gün içi giriş açık, süzgeç yok (karşılaştırma) |
| ORBG | gün içi giriş açık, yalnız açılış aralığı kırılımında |
| TTMG | gün içi giriş açık, yalnız TTM sıkışma/çıkışında |
**Karar:** deney kapısı (dört ölçüt iki yolda + plasebo + BH) tabana karşı geçmezse ORB/TTM kapanır, yeniden sorulmaz. KP0'ı geçip B'yi geçemezse yine kapalı kalır. Geçerse yalnız kullanıcıya sorulur; canlı bayrak açılmaz.
**Çoklu deneme:** 3 senaryo, kendi BH ailesi (q 0,10).
