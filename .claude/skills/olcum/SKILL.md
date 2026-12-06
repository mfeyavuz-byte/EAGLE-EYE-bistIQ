---
name: olcum
description: Yeni sinyal, strateji, filtre ya da bildirim kuralı canlıya alınmadan önce ölçüm. Kural ancak üç dönemde aynı yönde ve maliyet sonrası pozitifse canlıya girer; değilse "bilgi / kenar yok" olarak gösterilir.
---
- Veri: Yahoo 5y (ya da ne varsa) günlük; `bot/data.mjs` `fetchDaily` (EAGLE_CACHE_DIR ile hızlı). Evren: 20 g hacim ilk 200, `bot/excluded.json` hariç.
- Yöntem: dönemi 3'e böl; her dönemde isabet %, ortalama getiri (komisyon+kayma ≈ %0.2 gidiş-dönüş düş), XU100'e göre fazla getiri. Üçü aynı yönde ✓ ve toplam > 0 → canlıya al. Aksi → alma, kullanıcıya sayılarla söyle.
- Karşılaştırma tabanı: hafıza `measurement-baseline` (2026-11-22 tabanı; eskiyle kıyaslama). Nakit faizi %39/yıl hesaba katılır.
- Sonuç kaydı: `bot/btsave.mjs` → gist `eagle_backtest.json` (site Backtest sekmesi). Ölçülmeyen kuralı asla "AL" diye bildirme.
- Örnek ret: endekse karşı korumalı strateji 3 dönemde negatif; XU030 5 dk dönüş kuralları isabet %43–54 → yalnız bilgi.

## Hızlı şablon (2026-12-06)
`tools/olc-sablon.mjs` içindeki `KURAL(d,i)` fonksiyonunu yaz → `node tools/olc-sablon.mjs --n=100 --y=5y --h=5,10 --maliyet=0.2`. Çıktı: 3 dönem, XU100'e göre fazla getiri, maliyet sonrası, "✓ TUTARLI" ya da "kenar yok". 15 dk / kaynak bazlı ölçüm için `bot/src-backtest.mjs`, portföy etkisi için `bot/portfolio-sim.mjs` (iki yol: normal + `--ters-yol`, test dönemi %40).
