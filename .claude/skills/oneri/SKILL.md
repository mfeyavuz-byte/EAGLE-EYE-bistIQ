---
name: oneri
description: EAGLE EYE bistIQ için geliştirme / beceri önerisi isteğinde ("öneri ver", "ne geliştirelim", "skill öner", "birleşik liste") — konuşma geçmişini taramadan İSTEK DEFTERİ (ISTEKLER.md) + IS-LISTESI + ölçüm sonuçlarından en iyi öneriyi çıkar; kullanıcının talimat çerçevesine uymayanı önerme.
---
1. Oku: `.claude/skills/oneri/ISTEKLER.md` (kalıcı istekler/yasaklar), `IS-LISTESI.md` (açık işler), BACKTEST sonuçları (`bot/src-backtest.mjs` çıktısı / site Backtest sekmesi).
2. Öneri süzgeci: (a) ölçülebilir mi (olcum) (b) kullanıcının yasaklarına uyuyor mu (API anahtarı yok, gist'e uygulama yazmaz, 🤖 yok, sade) (c) token/hız maliyeti.
3. Çıktı: tek birleşik liste, gruplu (Motor · Uygulama · Site · Bot/Telegram · Beceri/Süreç), her madde 1 satır + "neden" + "nasıl ölçülür". En iyi 5'i başa. Dosya olarak `ONERILER.md` yaz ve `SendUserFile` render ile yan panelde göster (kopyalanabilir).
4. ONERILER.md yazıldıktan sonra AYNI işin commit'ine girer (`yayinla`); çalışma ağacında "değişti" diye bekletilmez. Önceki listelerde olan öneriyi yeni kanıt yoksa tekrar etme (kullanıcı 2026-12-06).
5. Yeni kalıcı istek görürsen ISTEKLER.md'ye tek satır ekle (tarihli).
