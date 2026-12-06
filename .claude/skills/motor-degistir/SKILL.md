---
name: motor-degistir
description: EAGLE EYE bistIQ sinyal motoru değişikliği (getSignals/enrichData/indikatör/diverjans/puan hesabı) — motor uygulamada ve botta AYNI olmalı. "motoru değiştir", "diverjans", "sinyal hesabı", "puan formülü", "motor eşitliği kilidi kırmızı".
---
1. Değişikliği YALNIZ `standalone/index.html` motor bloğunda yap (`const calcEMA=(t,a)=>` … `stopPct:+Ce.toFixed(4)}}`; `uygulama-duzenle` kuralları, tam metin değiştir).
2. `node tools/motor-esitle.mjs` → `bot/engine.mjs` uygulamadan üretilir (elle düzenleme yok). `--kontrol` yalnız denetler.
3. `node tools/check.mjs` (motor eşitliği kilidi) · `node tools/indcheck.mjs` (TradingView eşitliği) .
4. Ölçüm: sinyal düzeyi `olcum` (src-backtest / olc-sablon, 3 dönem + plasebo) VE portföy düzeyi `deney`: değişiklik önce bir KOPYADA denenir (`cp -r` repo → kopyada 1–2. adım) ve `node tools/deney.mjs --kok=/kopya` (aday "B@kok").
5. İkisi de geçmezse canlıya girmez; geçerse BEKLEYEN.md + kullanıcı onayı, sonra asıl repoda 1–3 + `yayinla`.
