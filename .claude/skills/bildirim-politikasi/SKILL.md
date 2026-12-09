---
name: bildirim-politikasi
description: Bota yeni Telegram mesajı ya da telefon bildirimi eklerken/değiştirirken uygulanacak kurallar (spam önleme, acil/kuyruk ayrımı). "bildirim çok geliyor", "mesaj gelmedi", yeni uyarı ekleme işlerinde kullan.
---
- **🔕 Telegram sessiz yedek (2026-12-10, kullanıcı):** Telegram'a yalnız komut yanıtları, `TG_ACIL` başlıkları (⚡ ANLIK UYARI, ⚠ PORTFÖY UYARISI, 🛑 MODEL PORTFÖY STOP, 🩺 SİSTEM UYARISI, ⚠ EAGLE EYE bot HATASI, ⚠ Bot N dk) ve `sendTG(…, { aksam: true })` gün sonu özeti gider. Gerisi `sendTG` içinde susturulur (site + 📬 + push'ta kalır). Yeni acil mesaj = başlığı `TG_ACIL`'e ekle; yeni rapor = site bölümü + push.
- **Kuyruk (varsayılan):** `qMsg(st, başlık, metin)` → 90 dk'lık tarama raporuyla tek Telegram + tek telefon bildirimi (`flushQ`, gün sonunda da boşalır). Yeni AL, takip tetiği, endeks dönüşü, VİOP endeks önerisi, MA20 limit, AI TRADER işlemleri buradan.
- **Anında (`sendTG` + `pushAll`) yalnız para doğrudan risktedeyse:** `/alarm`, portföy stop/sert düşüş, VİOP/varant pozisyon uyarıları, sistem susma uyarısı (2 sa'te 1).
- **Yön değişimi uyarıları** debounce: NÖTR bildirim üretmez; aynı yön 2 tarama üst üste + son bildirimden ≥90 dk (`xu30Gate` örneği). Durum `st`'de saklanır, "değişmediyse gönderme" kontrolü zorunlu.
- **`//` yorumu satır ortasına asla** (2026-12-03: endeks SAT 15 dk'da bir geldi).
- Bildirim teşhisi: `st.pushLast` (/durum, site sağlık kartı, uygulama 📬). Bildirime dokununca kutu açılır (sw `open.json`).
- Test: `bot/*.test.mjs` içine kuyruk/debounce senaryosu ekle; "mesaj gelmedi" şikâyetinde önce trade.yml zincirinin çalıştığını ve `health` zamanlarını kontrol et.
