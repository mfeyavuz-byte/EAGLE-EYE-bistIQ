---
name: bildirim-olc
description: EAGLE EYE bistIQ bildirim türlerinin (Yeni AL, kısa vade AL, MA20 limit, takip tetiği, Elliott, 52 hafta) isabetini piyasa rejimine göre ölçme — "bu bildirim işe yarıyor mu", "düşüşte AL bildirimi tutuyor mu", "hangi bildirim stop oluyor", "bildirimleri rejime göre ölç".
---
İki kaynak, ikisi de yalnız OKUR (gist'e/Telegram'a yazmaz, canlı ayar değişmez):
1. Canlı fikir karnesi (kısa, en çok 500 kapanmış fikir): `node tools/bildirim-olc.mjs [--endeks=XU030|XU100] [--gun=90]` → tür × rejim (endeks < 200 gün ortalaması = düşüş): n, isabet, stop %, ort. R.
2. Uzun geçmiş (simülatör, 2 yıl, geçmişe göre evren): `node bot/portfolio-sim.mjs 2024-12-02 --alolc --cache=~/.cache/eagle-sim-2y.json` → Yeni AL (ilk gün / tekrar × rejim) + kısa vade AL; 3 dönem + plasebo (aynı gün rastgele hisse).
Yorum: 20'den az örnek karar için yetmez · plasebo < 95. yüzdelik = rastgele hisseden ayırt edilemiyor · düşüş rejimi tek olaysa (yalnız son dönem) 3 dönem tutarlılığı sınanamaz, kullanıcıya bunu söyle.
Sonuç bildirim kuralını DEĞİŞTİRMEZ: öneri → kullanıcıya önce açıkla sonra sor (bildirim-politikasi). Ölçülen her yeni bildirim kuralı olcum + kural-defteri.
- 2026-12-08 ilk ölçüm: düşüş rejiminde Yeni AL isabet %16, ort. R −0,51 (plasebo 25.) → kullanıcı: mesaja "XU030 düşüş rejiminde" satırı, rejim bitince yok. Tekrar AL kalitesi düşük değil → yalnız önceki gün AL olmayan "yeni".
