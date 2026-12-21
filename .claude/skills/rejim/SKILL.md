---
name: rejim
description: EAGLE EYE bistIQ piyasa rejimi / risk katmanı — XU100 200 gün ortalaması (düşüş rejimi), genişlik (AL oranı), VIX, risk radarı, "🐻 temkin" notları. Sinyalleri KALDIRMAZ, yalnız uyarı/boyut ekler.
---
Kaynak: `bot/run.mjs` marketContext → `bearRegime = XU100 < MA200`, `breadth`, `volScale`; site notu `scan.xu/xuMa` ile sayılı (sabit kalıp YASAK).
Eagle Trader: savunma KALDIRILDI (`SAVYOK`, #317, kullanıcı 2026-12-18): düşüş rejimi ve genişlik <%40 girişi, pozisyon sayısını, riski kısmaz; dip dışı AL ve VİOP uzun da açılır. Stage-2 süzgeci de kalktı (#319). Kalanlar: günlük zarar freni %1 (`FREN1`, #332), oynaklığa göre lot, stoplar. Güncel liste: `bot/bayraklar.json` acik.
Risk radarı bilgi panelidir (5 yıl ölçümü: düşüşleri önceden haber vermedi) → işlem kararı için kullanma.
Değişiklik = `olcum` + `node bot/portfolio-sim.mjs 12ay --saatlik --sen=B,…` (iki yolda da B'yi geçmeli).
- BE05 (#334, 2026-12-21 kullanıcı "BE05 canlıya al"): Eagle Trader başabaşı +%2 yerine +0,5R'de (≈1 ATR) yapar · deney ≈ (getiri +49,43 / B +46,27, son test eşit, olasılık %81) · ℹ kanıt zayıf · kapıda BE2P ile ölçülür
