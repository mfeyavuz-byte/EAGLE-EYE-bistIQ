---
name: paper-denetim
description: EAGLE EYE bistIQ Eagle Trader (kağıt hesap) denetimi — "işlem açmıyor", "neden kaybetti", "grafik yanlış", "faiz işlenmedi", "XU100'e göre fark" sorularında.
---
Veri: gist `feybot_paper.json` (cash, pos, trades, equityLog [{d,eq}], startDate, xuStart/xuLast). Uygulama yalnız okur.
Kontrol sırası: 1) son çalışma tarihi (dayKey) 2) açık pozisyon + stop/hedef 3) neden aday yok: Hisse Tara onayı (15 dk kararı AL değil, `ONAY`), RR < 3, puan, MAX_POS, ddOK (gün −%2), eqRisk (savunma, Stage-2 ve soğuma artık engel değil: #317, #319) 4) nakit faizi günlük mü (equityLog her iş günü) 5) 🆚 bench (benchObj; her taramada yazılır, tarih `u`).
Kod: `runPaper` (bot/run.mjs) · simülatör `bot/portfolio-sim.mjs` (senaryolar B, R15, R2, RD, RP, RS1, S1…).
