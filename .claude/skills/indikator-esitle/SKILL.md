---
name: indikator-esitle
description: EAGLE EYE bistIQ göstergelerinin TradingView ile birebir karşılaştırılması — "RSI/MACD/ADX/Bollinger TradingView'den farklı" şikâyetinde. Tek komut: node tools/indcheck.mjs.
---
`node tools/indcheck.mjs` → 10 hissede RSI · MACD · sinyal · ADX · Bollinger · SMA50/200 motor ↔ TradingView (2026-12-06: hepsi birebir).
Bilinçli farklar (ölçüm kararı, değiştirme): Stoch RSI %K=1 (TV K=3 → backtest +2,92→+2,40), ATR basit ortalama (TV Wilder → +2,73). Değiştirmek için önce `olcum`.
Kullanıcı tek örnek verirse (sembol + tarih + TV değeri): o barı motorla hesapla, fark >%0,5 ise formülü incele.
