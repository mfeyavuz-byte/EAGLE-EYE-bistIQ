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

## Sonuç (bulut, run 50610405801 · bot/deney-ci/deney-{KP0,ORBG,TTMG}-20261220-0958) · üçü de ✗, kapalı kalır
| Kod | Getiri normal / ters (B +49,05 / +47,20) | Test %40 (B 9,93 / 10,18) | En büyük düşüş (B 2,5) | Net ₺/poz (B +953 / +788) | p |
|---|---|---|---|---|---|
| KP0 | +28,50 / +27,84 | 5,16 / 6,40 | 3,7 / 3,6 | −320 / −361 | 0,99 |
| ORBG | +30,54 / +30,70 | 8,26 / 8,23 | 3,2 / 3,2 | −226 / −232 | 0,98 |
| TTMG | +31,17 / +30,64 | 7,87 / 8,57 | 3,7 / 3,6 | −191 / −236 | 0,96 |

Süzgeçler gün içi girişi (KP0) 2–3 puan iyileştirir, kapanışa yakın girişi (B) ~18 puan geriden izler. Ön kayda göre ORB/TTM yeniden sorulmaz.
