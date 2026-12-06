---
name: kenar-haritasi
description: EAGLE EYE bistIQ kenar haritası — "kenar nerede", "puan işe yarıyor mu", "hangi özellik kazandırıyor", "AL/SAT sinyali ölçülünce ne çıkıyor", aylık sinyal sağlık kontrolü ve yeni deney fikri bulma. Tek komut: node tools/kenar.mjs.
---
`node tools/kenar.mjs` (gist `eagle_backtest.json`'ı okur; haftalık backtest yazar). Verir: puan dilimi → 10 günlük XU100'e göre getiri (AL ve SAT, ✓ = 3 dönem + plasebo ≥95) · puan yönü (arttıkça iyileşiyor/kötüleşiyor) · Eagle özellik katkısı (sim B pozisyonları, 3 dilim ort. R) · önceki kayda göre TERS DÖNEN işaretler · deney adayları.
Ayda bir `--kaydet` → `bot/kenar-gecmis.json` (commit'e girer). Ters dönen işaret varsa kullanıcıya bildir.
Adaylar yalnız öneridir: kural değiştirmez. Aday → `deney` (önce cfg bayrağı + SCEN satırı) → sonuç BEKLEYEN.md → kullanıcı onayı → `canliya-al`.
Bulgu (2026-12-06): AL'ın hiçbir puan diliminde kenarı yok, SAT 60+ tutarlı (plasebo 93–100); Eagle'da yüksek puan düşük R, er ve kırılım üst dilimi iyi.
