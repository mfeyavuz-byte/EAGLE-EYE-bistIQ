---
name: deney
description: EAGLE EYE bistIQ trade değişikliğini simülatörde tabanla kıyaslama — "bu değişiklik işe yarar mı", "WH/NS/… senaryosunu ölç", "tabanı geçiyor mu", "gürültü mü gerçek mi", Eagle Trader kuralı denemesi. Tek komut: node tools/deney.mjs --sen=AD.
---
`node tools/deney.mjs --sen=WH[,NS]` → taban (B) + aday, normal ve ters gün içi yol: 4 süreç paralel, önbellek `~/.cache/eagle-sim.json` (yoksa önce veri çekilir ~15 dk; 7 günden eskiyse `--yenile`). Arka planda çalıştır (~6–8 dk), çıktıyı dosyaya yaz.
Karar tablosu (iki yolda): getiri > B · test %40 > B · max DD ≤ B + 1 puan · faiz engeli sonrası ₺/poz > B · eşli blok bootstrap "B'yi geçme olasılığı" (tüm dönem ve test). KARAR ✓ = dört ölçüt iki yolda; ≈ = toplamda geçiyor ama test/net eksik; ✗.
Olasılık %90 altıysa fark gürültüden ayrılmaz → canlıya önerme. Plasebo yüzdeliği bilgi amaçlı.
Yeni fikir: önce `bot/run.mjs` runPaper `cfg`'sine VARSAYILAN KAPALI bayrak + `bot/portfolio-sim.mjs` SCEN'e satır, sonra deney. Motor değişikliği: kod kopyasında (`--kok=/kopya`, aday adı "B@kok"), bkz. `motor-degistir`.
Her deney `bot/kural-defteri.json`'a yazılır (`--kaydetme` ile yazılmaz). Canlı ayara ASLA dokunmaz; ✓ ya da ≈ ise sonucu BEKLEYEN.md'ye ekle ve kullanıcıya sor → onayda `canliya-al`.

## 2026-12-07 (Codex/Gemini denetimi sonrası)
- **Gün içi giriş varsayılan** (`--gunici`): simülatör günde 3 noktada (2., 4., 6. saatlik mumdan sonra) yarım günlük mumu saatlik veriden kurar, sinyali canlı kodla hesaplar ve o anın fiyatından girer (canlı bot gibi). Eski davranış: `--kapanis`. Saatlik günün kapanışı günlük mumdan ort. %0,26 farklı (18:00 kapanış seansı), hacim %22 düşük (canlı yarım mumda da aynı).
- **Kapalı dönem**: son 3 ay ana ölçümde görülmez (`--bitis`). Kural seçilince `--kapali-ac` ile BİR KEZ sınanır: aday tabandan 1 puandan fazla kötü değilse ✓. `--kapali=0` kapatır.
- **Deneme sayısı**: kural defterine `pencere` + `deneme` yazılır; aynı pencerede çok deneme = şans eseri iyi çıkma riski.
- Evren uyarısı: bugünkü 607 hisse havuzu; borsadan çıkanlar yok (hayatta kalma yanlılığı tam giderilmedi).
- Hata: `arg()` yoksa "" döner; `"" ?? 3` = "" → 0. Varsayılan için `||` kullan.

## 2026-12-13 · Ağır ölçüm yalnız CI (Mac enerjisi)
- `tools/deney.mjs`, `tools/genis-olc.mjs`, `bot/portfolio-sim.mjs --yillik` Mac'te bayraksız durur (⛔, çıkış 1); GitHub Actions'ta `CI=true` ile koşar. Mac'te zorla: `--tam` (yalnız kullanıcı açıkça isterse). `--yillik` küçük örneklem: `--cache=~/.cache/eagle-2017-hizli.json`.
- Başlatma: `bot/deney-baslat.json` düzenle + push → `.github/workflows/deney.yml` (türler: yillik · islem · deney · olc GENIS/HMM/TREND/OLAY · olay KIRILIM/SPEK/VURKAC/FAKTOR/XU30/ERKEN). `tg: true` → özet bir kez Telegram'a. Sonuç `bot/deney-ci/` → `git pull` → gerekirse `--kaydet`.
- ⚠ Canlı bayrak tuzağı: B `bot/bayraklar.json`'daki canlı bayrakları taşır. Canlıda açık bir bayrağı aynı değerle açan senaryo (ör. SEK, sekPri=20 canlı) B ile özdeştir → portfolio-sim artık ✗ ile durur. Canlı bayrak, kapalı hâliyle ölçülür (SEK0, HEP0): kapalı hâl tabanın altında kalıyorsa bayrak katkı veriyor.
- ⚠ Bulut sırası (2026-12-13): deney.yml aynı concurrency grubunda yalnız BİR bekleyen koşu tutar; yeni push bekleyen koşuyu iptal eder (çalışan sürer). Çalışan varken ikinci tetik gerekiyorsa tüm işleri tek `isler` listesinde topla.
