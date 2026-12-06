---
name: portfoy-modelleri
description: EAGLE EYE bistIQ model portföyleri ve listeler — Model portföy (aylık/3 aylık, Pazartesi), Eagle Trader, TEMALAR (18 tema, AL=en güçlü 3, SAT=en zayıf 3), sektör endeksleri, hareketliler. Bunlarla ilgili her işte.
---
Model portföy: `bot/model-portfolio.mjs` → site `d.model`. Temalar: `bot/themes.json` + `themeCore` (5 yıl ölçümü: ilk 3 tema 10g +%0,46 ✓, son 3 10g −%0,58 ✓). Hareketliler: `moversLine`/`d.movers`.
Site: TEMALAR satırı dokununca üyeler (canlı), sektör endeksleri TradingView (`SEK`, `sekLoad`), hepsi dokununca hisse ekranı (`openSym`).
Yeni liste/model → önce `olcum` (3 dönem, maliyet sonrası) → değilse "bilgi".
