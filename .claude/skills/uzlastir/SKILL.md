---
name: uzlastir
description: EAGLE EYE bistIQ canlı ↔ simülatör uzlaştırması — "simülatör canlıyla tutuyor mu", "neden canlıda işlem yok ama backtest var", "o dönem bot çalıştı mı", "backtest'e güvenebilir miyiz" sorularında.
---
1) `node bot/portfolio-sim.mjs 2026-06-16 --saatlik --sen=B --islemler=/tmp/sim.json --cache=/tmp/sim12.json` (canlı başlangıcından bugüne, bugünkü kod; canlıyla aynı evren için `--evren=sabit`, 2026-12-01 öncesi canlı sabit listeyle taradı).
2) `node tools/uzlastir.mjs --sim=/tmp/sim.json [--tol=2]` → eşleşen pozisyonlar (K/Z ve çıkış farkı), yalnız canlıda (o gün kod farklıydı / veri farkı), yalnız simülatörde (canlı kaçırdı: bot durdu, cron, kurulum duraklatıldı), aya göre açılış sayısı (canlı 0 / sim > 0 → ⚠).
Okuma: kurallar zamanla değişti; simülatör BUGÜNKÜ kodu oynatır → yalnız-canlı/yalnız-sim farkı kısmen kod sürümünden gelir. Yalnız OKUR (gist/Telegram yok).
