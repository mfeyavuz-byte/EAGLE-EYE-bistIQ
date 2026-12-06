---
name: veri-kaynaklari
description: EAGLE EYE bistIQ veri kaynakları ve sabit kurallar başvurusu (fiyat, endeks listesi, VİOP vade/teminat, gist dosyaları). Yeniden araştırma yapmadan önce buna bak.
---
- **Fiyat:** Yahoo (ana; günlük 2y günde 1, sonra 5g birleştir). Canlıda Yahoo <100 hisse → TradingView tarama servisi yedeği (`scanner.tradingview.com/turkey/scan`, yalnız eksikleri doldurur).
- **BIST 100 listesi:** TradingView `{"symbols":{"symbolset":["SYML:BIST;XU100"]}}` → 100 hisse (açık, anahtarsız). Yedek Borsa MCP `get_index_data`. Haftalık, `st.xu100` (src "tv").
- **Erişim engelli (deneme):** Investing, Fintables, Takasbank, fonoloji (üyelik).
- **VİOP:** vade ayın son iş günü 18:15; 3 aktif vade (pay ardışık ay, XU030 çift ay); kod her zaman tarihten (`viopCodes`). Teminat = Takasbank PSR (`bot/teminat.json`, 52 kontrat) × yakın vade fiyatı `S×(1+0.39×gün/365)` × büyüklük. Kur yok.
- **Gist:** ana `1ed22561…` (feybot_paper, eagle_signals, eagle_ptr, eagle_ideas, eagle_backtest, eagle_uni); ptr → ohlc, hist (h_SYM), live. Yalnız bot yazar. Okuma `gistRaw` (`?t=dakika`), ohlc zaman aşımı 30 sn.
- **Saatler:** kapanış seansı 18:10, gün sonu 18:40 (`eodDone` ≥18:00).
- 🗓 Tatil takvimi (2026-12-06): `bot/tatil.json` (kapalı günler + arife yarım gün 13:00). Bot: `gate.mjs` (`isHoliday`, `closeMin`) seans kapısı, gün sonu (kapanış + 40 dk), VİOP vade günü (son iş günü tatil ise geri kayar; arifede 13:00). Uygulama: `_TATIL` (check.mjs eşitlik kilidi). 2026 = borsaistanbul.com/resmi-tatil-gunleri · 2027 BIST yayımlamadı: resmi tatil kanunu + Diyanet bayram takvimi → **BIST 2027 duyurusu çıkınca doğrula** (yıl başında listeyi güncelle).
- Evren arşivi (2026-12-06): bot haftalık evreni tazelerken gist `eagle_uni_hist.json`'a `{ w: { "YYYY-MM-DD": [ilk 200] }, cikan: { SEMBOL: "ilk görülmediği gün" } }` ekler (READ_FAILED ise yazmaz). Geçmiş ölçümlerde borsadan çıkan hisseler için kaynak budur; `allsymbols.json` yalnız bugünkü listedir.
- Tatil bekçisi: `node tools/tatil-bekci.mjs` (live.mjs ve açılış kancası da basar). Yıl doğrulanınca `bot/tatil.json` "dogrula"dan çıkar.
- 2026-12-06: Gün içi mumlar BOTTAN: ptr.rt (aylık yenilenen gist) `m15.json` (15 dk 5 gün, seansta her tarama, evren + Hisse Tara listesi + takip) · `m5.json` (5 dk kapanış, Yahoo spark toplu, 5 dk'da bir) · arşiv ptr.hist `m15_<Pazartesi>.json` (26 hafta, ptr.m15w). Uygulama önce bunları okur (`_m15Rows`, `_m5Rows`), yoksa vekil. Tarayıcı CORS vekilleri güvenilmez (2026-12-06: 7/7 hata/429/askı). cd: GÜNİÇİ satırı.
