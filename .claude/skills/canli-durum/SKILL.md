---
name: canli-durum
description: EAGLE EYE bistIQ canlı durum — "mesaj gelmedi", "bot çalışıyor mu", "site/uygulama güncellenmedi", "push ettim oldu mu", "veri eski" sorularında ÖNCE bunu kullan. Tek komut: node tools/live.mjs (raw gist + Pages + Actions, anahtarsız).
---
`node tools/live.mjs` → tek ekranda: eagle_signals.json son yazım + tarama zamanı, canlı fiyat dosyası yaşı, eagle_fund.json (F/K) var mı, sitedeki sw.js sürümü ↔ yerel sürüm, push bekleyen commit sayısı, son GitHub Actions koşuları (trade/pages/backtest/check).
Yorum: tarama >35 dk (seansta) eski → trade.yml'e bak · site sürümü yerelden eski → push yapılmamış ya da Pages koşmamış · Actions "failure" → `gh run view <id> --log-failed | tail -40`.
Gist'e ASLA yazma; anahtar gerektiren uç kullanma.

`tools/live.mjs` ilk satırı BOT: son tarama, son Telegram komutu, son telefon bildirimi (başlık, cihaz, hata) — "mesaj gelmedi" sorusunun cevabı genelde burada.
