---
name: telefon-onizleme
description: EAGLE EYE bistIQ uygulamasını/sitesini telefon boyutunda açıp ekran görüntüsüyle doğrulamak — "telefonda nasıl görünüyor", "appte üst/alt görünmüyor", "tasarımı kontrol et".
---
1. Yerel sunucu: `python3 -m http.server 8765 -d standalone` (arka planda) → yerleşik tarayıcı `http://localhost:8765/` (canlı için Pages adresi).
2. `resize_window` preset `mobile` (375×812) → `computer screenshot` (ölçek 0.5 yeter). Bitince preset `desktop`.
3. Kontrol: üst başlık + çentik alanı (app-top yapışkan), alt menü 7 düğme taşmıyor, içerik alt boşluğu (92px + safe-area), yazı 15px Mona Sans, ' — ' yok, 🤖 yok.
4. jsdom duman testi: `JSDOM_DIR=~/.cache/eagle-jsdom node tools/smoke.mjs` (34 kontrol).
