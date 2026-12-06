---
name: karne
description: EAGLE EYE bistIQ Eagle Trader kâr/zarar atfı — "kâr nereden geliyor", "faiz hariç ne kazandık", "hangi kurulum kaybettiriyor", "başabaş neden zararda", "işlemler nakitten iyi mi" sorularında. Tek komut: node tools/karne.mjs.
---
`node tools/karne.mjs` (gist'i yalnız okur; `--dosya=feybot_paper.json` ile yerel kopya, `--json` makine çıktısı).
Verir: toplam = nakit faizi + kapanan işlemler + açık pozisyon · faiz hariç sonuç · pozisyon bazlı isabet/PF/ort. R (yarım satış + kalanı TEK pozisyon, `bot/atif.mjs` `mergeTrades`) · faiz engeli (pozisyon × gün × %39 ↔ işlem K/Z) · kurulum karnesi (ort. R ve küçük örnek düzeltmeli R) · çıkış karnesi + zararla kapanan başabaşlar · özellik (`feat`) katkısı 3 dilimde.
Simülatör tarafı aynı hesabı basar: `bot/portfolio-sim.mjs` sonundaki "Pozisyon bazlı" satırları (`--feat` ile özellik katkısı), site Backtest'te "Faiz hariç / Plasebo / Evren".
Okuma kuralı: faiz engeli negatifse işlemler nakitten kötü → kural değişikliği önerilir ama `olcum` + simülatörde iki yolda tabanı geçmeden canlıya girmez.
Canlı bayraklar (2026-12-06): `bot/bayraklar.json` `acik` kayıtları için "açılıştan beri n poz · ort. R · beklenti · geri alma eşiği → izleniyor / beklenti içinde / GERİ ALMA ÖLÇÜTÜ TETİKLENDİ" (`canliya-al`).
