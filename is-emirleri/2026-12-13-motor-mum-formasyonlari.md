# İş emri · Motor bölümü · Mum formasyonları (2026-12-13)

**Alıcı:** sinyal motoru bölümü (bugün `bot/engine.mjs` + uygulamadaki aynı motor; kod bölününce motorun sahibi).
**Karar:** EKLEME. Beş mum formasyonu motora, puana, süzgece ya da bildirime girmez.
**Kaynak:** `arsiv/src/App.js` (ilk motor) · ölçüm `node tools/mum-olc.mjs` · kayıt `bot/kural-defteri.json` ("mum: …", 10 satır) · liste DENENDI.md "kenar yok".

## Ölçüm
5 yıl günlük (2021-12-13 → 2026-12-11), geçmişe göre evren (haftalık 20 g TL hacmi ilk 200, 586 hisse), 3 dönem, XU100'e göre fazla getiri, %0,2 kayma, plasebo 500 tekrar. Şart: 3 dönemde de + VE plasebo yüzdeliği ≥ 95.

| Formasyon | Yön | 5 gün ort. | 10 gün ort. | Dönemler (10 g) | Plasebo 5/10 | Sonuç |
|---|---|---|---|---|---|---|
| Çekiç (ham) | AL | −0,43 | −0,54 | −0,89 / −0,29 / −0,51 | 49 / 58 | ✗ |
| Çekiç (düşüş sonrası) | AL | −0,46 | −0,41 | −1,05 / −0,15 / −0,15 | 45 / 70 | ✗ |
| Kayan yıldız (ham) | çıkış | +0,18 | +0,53 | −0,20 / +0,45 / +1,15 | 73 / 78 | ✗ |
| Kayan yıldız (yükseliş sonrası) | çıkış | −0,16 | +0,10 | −0,36 / −0,13 / +0,75 | 28 / 42 | ✗ |
| Sabah yıldızı (ham) | AL | −0,11 | −0,17 | +0,42 / −0,14 / −0,84 | 88 / 85 | ✗ |
| Sabah yıldızı (düşüş sonrası) | AL | −0,26 | −0,33 | +0,19 / −0,26 / −0,86 | 72 / 77 | ✗ |
| Akşam yıldızı (ham) | çıkış | +0,21 | +0,37 | +0,15 / +0,29 / +0,64 | 72 / 64 | ✗ (3 dönem + ama plasebo 72: rastgele çıkışla aynı) |
| Akşam yıldızı (yükseliş sonrası) | çıkış | +0,16 | +0,23 | −0,13 / +0,36 / +0,43 | 70 / 47 | ✗ |
| Üç beyaz asker (ham) | AL | +0,08 | +0,07 | +0,69 / +0,34 / −0,87 | 98 / 96 | ✗ (son dönem −) |
| Üç beyaz asker (düşüş sonrası) | AL | +0,03 | +0,08 | +0,46 / +0,08 / −0,28 | 97 / 96 | ✗ (son dönem −) |

Okuma: AL yönlü dönüş formasyonları (çekiç, sabah yıldızı) XU100'ün **altında** kalıyor; "dip" diye almak zarar. Çıkış yönlüler rastgele çıkıştan ayrışmıyor. Üç beyaz asker tek adaydı ama son dönemde (2025-04 →) bozuldu. Defterde 216 kural var; ~27'si şansla tutarlı görünebilir.

## Bölüme yapılacaklar
1. Motora formasyon EKLENMEZ; mevcut doji / yutan mum / OBV kullanımına dokunulmaz (bu iş emri onları kapsamaz).
2. "Üç beyaz asker" yeniden açılacaksa yalnız şu koşulla: 2027 ortasında `node tools/mum-olc.mjs` yeniden koşulur, son dönem + ve plasebo ≥ 95 olursa `deney` becerisiyle portföy simülatöründe (iki yol, B'yi geçmeli) sınanır; kullanıcı onayı olmadan canlıya girmez.
3. `arsiv/src/App.js` bu konuda başka değer taşımıyor; arşiv silinirse bu ölçüm kaybolmaz (kod `tools/mum-olc.mjs`'te).
