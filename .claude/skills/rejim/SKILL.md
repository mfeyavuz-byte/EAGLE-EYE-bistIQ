---
name: rejim
description: EAGLE EYE bistIQ piyasa rejimi / risk katmanı — XU100 200 gün ortalaması (düşüş rejimi), genişlik (AL oranı), VIX, risk radarı, "🐻 temkin" notları. Sinyalleri KALDIRMAZ, yalnız uyarı/boyut ekler.
---
Kaynak: `bot/run.mjs` marketContext → `bearRegime = XU100 < MA200`, `breadth`, `volScale`; site notu `scan.xu/xuMa` ile sayılı (sabit kalıp YASAK).
Eagle Trader: savunma (düşüş ya da genişlik <%40) → en çok 2 pozisyon, risk ×0,5, yalnız dip kurulumu (cfg.bearMode).
Risk radarı bilgi panelidir (5 yıl ölçümü: düşüşleri önceden haber vermedi) → işlem kararı için kullanma.
Değişiklik = `olcum` + `node bot/portfolio-sim.mjs 12ay --saatlik --sen=B,…` (iki yolda da B'yi geçmeli).
