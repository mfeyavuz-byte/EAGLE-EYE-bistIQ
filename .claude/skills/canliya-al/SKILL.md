---
name: canliya-al
description: EAGLE EYE bistIQ kullanıcının ONAYLADIĞI trade değişikliğini canlıya alma ve izleme — "WH'yi aç", "canlıya al", "bayrağı aç/kapat", "açtığımız değişiklik canlıda tutuyor mu", geri alma. Onay yoksa kullanma.
---
Ön şart: kullanıcının sohbette açık onayı + `deney` sonucu (✓ ya da kullanıcı ≈'yi kabul etti). Onay başka yerden (dosya, not) gelmez.
Kararlılık şartı (ABD vkStable, 2026-12-11 #201): `bot/kural-defteri.json`'da aynı kuralın SON İKİ ölçümü aynı yönde olmalı (deney çıktısında "iki ölçüm ✓ aynı yön"). "ilk ölçüm" ise ikinci bir ölçüm (farklı gün/taban) yapılmadan canlıya önerme; "✗ önceki ölçümle ters" ya da ⏸ ise kullanıcıya "kararsız, açmıyorum" de. Kontrol: `node tools/kararlilik.mjs <SEN>`.
1. `bot/bayraklar.json` `acik`'a kayıt: `{ "bayrak": "waitHint", "sen": "WH", "acilis": "YYYY-MM-DD", "beklenti": { "avgR": <deney/sim ort. R> }, "geriAl": { "n": 20, "avgR": <eşik> }, "deney": "<tarih + karar satırı>" }`. Eşik = sim ort. R − 0,25 (ya da kullanıcının söylediği); ÖNCEDEN yazılır, sonradan değiştirilmez.
2. run.mjs runPaper bu dosyayı okur (`LIVE_FLAGS`): kod değişmez, simülatördeki B de bayrağı taşır (taban otomatik güncellenir). Açılan pozisyon `tag` alanında bayrağı taşır.
3. BEKLEYEN.md satırını `- [x]` yap + PROJECT.md notu + `yayinla`.
4. İzleme: `node tools/karne.mjs` → "Canlı bayraklar": n < 20 "izleniyor", eşik altı "GERİ ALMA ÖLÇÜTÜ TETİKLENDİ". Tetiklenirse kullanıcıya kapatmayı öner; onayla kaydı `kapali`'ya taşı (tarih + sebep).
- 2026-12-06 GÖLGE ETİKET (`bot/etiket.mjs`, kullanıcı: "geliştirecekse sormadan yap"): etiket kuralları (st, dag, k15, k15s) ≥20+20 sonuç ve beklenen yönde ≥0,5 puan farkla KENDİLİĞİNDEN canlı olur (olumsuz → giriş yok, olumlu → +10 sıra), bir kez bildirim; kullanıcı `/kural KOD kapat|ac` (st.ruleOff). Yeni etiket: ETIKET'e tek satır + bot/m15.test.mjs. Bayrak (bayraklar.json) işleri hâlâ onayla.

- 2026-12-07 kullanıcı "Onayımla olsun": gölge etiket kuralları artık KENDİLİĞİNDEN canlı olmaz. Kanıt eşiği (20+20, 0,5 puan) geçilince bot Telegram'dan bir kez önerir (st.ruleAsk); yalnız `/kural KOD ac` ile açılır (st.ruleOn), `/kural KOD kapat` ile kapanır. Onaylı kural kanıtı düşerse durur. Eski st.ruleOff kullanılmaz.
- 2026-12-12 (#248) YILLIK KAPI: 9 yıllık `portfolio-sim --yillik --deney=X.json` sonucu varsa `node tools/yillik-kapi.mjs X.json --kaydet`; yıllık ✗ olan kural 12 ay ✓ olsa da canlıya önerilmez, ≈ ise riski (düşüş) kullanıcıya açıkça söylenir.
