---
name: deney
description: EAGLE EYE bistIQ trade değişikliğini simülatörde tabanla kıyaslama — "bu değişiklik işe yarar mı", "WH/NS/… senaryosunu ölç", "tabanı geçiyor mu", "gürültü mü gerçek mi", Eagle Trader kuralı denemesi. Tek komut: node tools/deney.mjs --sen=AD.
---
`node tools/deney.mjs --sen=WH[,NS]` → taban (B) + aday, normal ve ters gün içi yol: 4 süreç paralel, önbellek `~/.cache/eagle-sim.json` (yoksa önce veri çekilir ~15 dk; 7 günden eskiyse `--yenile`). Arka planda çalıştır (~6–8 dk), çıktıyı dosyaya yaz.
Karar tablosu (iki yolda): getiri > B · test %40 > B · max DD ≤ B + 1 puan · faiz engeli sonrası ₺/poz > B · eşli blok bootstrap "B'yi geçme olasılığı" (tüm dönem ve test). KARAR ✓ = dört ölçüt iki yolda; ≈ = toplamda geçiyor ama test/net eksik; ✗.
Olasılık %90 altıysa fark gürültüden ayrılmaz → canlıya önerme. Plasebo yüzdeliği bilgi amaçlı.
Yeni fikir: önce `bot/run.mjs` runPaper `cfg`'sine VARSAYILAN KAPALI bayrak + `bot/portfolio-sim.mjs` SCEN'e satır, sonra deney. Motor değişikliği: kod kopyasında (`--kok=/kopya`, aday adı "B@kok"), bkz. `motor-degistir`.
Her deney `bot/kural-defteri.json`'a yazılır (`--kaydetme` ile yazılmaz). Canlı ayara ASLA dokunmaz; ✓ ya da ≈ ise sonucu BEKLEYEN.md'ye ekle ve kullanıcıya sor → onayda `canliya-al`.
