---
name: sifir-toplam
description: EAGLE EYE bistIQ sıfır toplam bakışı — "karşı taraf kim", spread/kayma maliyeti, stop avı, kalabalık işlem, VİOP baz farkı, açılış/kapanış seansı oyunları, Kelly/pozisyon boyu. Yeni kural bu süzgeçten geçer, sonra olcum.
---
Soru listesi (her yeni sinyalde): 1) Kenarı kimden alıyoruz (kalabalık mı, kurum mu)? 2) Maliyet: komisyon+kayma ≈ %0,25 gidiş-dönüş düşülmeden ölçüm geçersiz. 3) Stop yeri bariz mi (yuvarlak sayı, önceki dip) → stop avına açık, ATR tamponu. 4) 09:55 açılış / 18:00–18:10 kapanış seansında sinyal üretme (fiyat keşfi). 5) VİOP: vadeli = spot × (1+faiz×gün/365); baz sapması bilgi. 6) Boyut: yarım Kelly üstü yok; seri kayıpta risk kısılır (eqRisk).
Ölçülmüş: aşırı satım (RSI<30) 5–10g ✓ tutarlı · momentum/aşırı alım kenarsız · Hisse Tara 15 dk kenarsız (bot/src-backtest.mjs).
