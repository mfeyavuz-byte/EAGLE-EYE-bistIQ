---
name: telegram
description: EAGLE EYE bistIQ Telegram tarafı — mesaj şablonu, komut ekleme (/hisse, /temalar, /performans, /vadeli, /varant, /favoriler…), mesaj uzunluğu. Spam/sıklık kuralları için bildirim-politikasi ile birlikte.
---
Komutlar: `handleCommands` (bot/run.mjs). Gönderim: `sendTG` / kuyruk `qMsg`+`flushQ` (acil olmayanlar toplanır).
Kurallar: tek mesaj ≤ 3500 karakter, satır başı simge tutarlı, ' — ' yerine ':', ölçülmemiş kural "bilgi" etiketiyle, 🤖 yasak (🦾).
Yeni komut: handleCommands'a dal + `bot/tg.test.mjs`'e örnek + `/yardim` listesine satır. Anahtarlar yalnız GitHub Secrets.
