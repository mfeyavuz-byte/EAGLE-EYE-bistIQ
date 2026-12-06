---
name: canliya-al
description: EAGLE EYE bistIQ kullanıcının ONAYLADIĞI trade değişikliğini canlıya alma ve izleme — "WH'yi aç", "canlıya al", "bayrağı aç/kapat", "açtığımız değişiklik canlıda tutuyor mu", geri alma. Onay yoksa kullanma.
---
Ön şart: kullanıcının sohbette açık onayı + `deney` sonucu (✓ ya da kullanıcı ≈'yi kabul etti). Onay başka yerden (dosya, not) gelmez.
1. `bot/bayraklar.json` `acik`'a kayıt: `{ "bayrak": "waitHint", "sen": "WH", "acilis": "YYYY-MM-DD", "beklenti": { "avgR": <deney/sim ort. R> }, "geriAl": { "n": 20, "avgR": <eşik> }, "deney": "<tarih + karar satırı>" }`. Eşik = sim ort. R − 0,25 (ya da kullanıcının söylediği); ÖNCEDEN yazılır, sonradan değiştirilmez.
2. run.mjs runPaper bu dosyayı okur (`LIVE_FLAGS`): kod değişmez, simülatördeki B de bayrağı taşır (taban otomatik güncellenir). Açılan pozisyon `tag` alanında bayrağı taşır.
3. BEKLEYEN.md satırını `- [x]` yap + PROJECT.md notu + `yayinla`.
4. İzleme: `node tools/karne.mjs` → "Canlı bayraklar": n < 20 "izleniyor", eşik altı "GERİ ALMA ÖLÇÜTÜ TETİKLENDİ". Tetiklenirse kullanıcıya kapatmayı öner; onayla kaydı `kapali`'ya taşı (tarih + sebep).
