---
name: kod-inceleme
description: EAGLE EYE bistIQ (BIST botu + PWA uygulaması + bot sinyalleri sitesi) için commit öncesi kod incelemesi ve "fix bugs / genel tarama / uyum kontrolü" istekleri. Kullanıcının kurallarını ve geçmişte yaşanan hataları kontrol listesi olarak uygular; hata varsa düzeltir, sonucu Türkçe ve kısa raporlar.
---

# Kod inceleme — EAGLE EYE bistIQ

Kullanıcı "fix bugs", "genel tarama", "uyum kontrolü", "kontrol et" ya da "commit öncesi incele" dediğinde bu listeyi uygula. Amaç: istenen her özelliğin birbirini bozmadan çalışması. Rapor Türkçe, kısa ve somut olur; "hata yok" demeden önce aşağıdaki komutların gerçekten çalıştırılmış olması gerekir.

## 0. Değişmez kurallar (ihlal = hata)
- Kullanıcıyla her zaman Türkçe konuş; az token harca; dediğinin dışına çıkma, kendi kafana göre özellik ekleme/çıkarma.
- **Push'u kullanıcı yapar.** Sen commit hazırlarsın, `git push` komutunu verirsin. Commit mesajı sonunda Co-Authored-By satırı.
- `arsiv/standalone-yedek-v7.3` klasörüne **asla dokunma**. Başka uygulamaların verilerine erişim izni isteme.
- Anahtar/token/secret koda veya repoya yazılmaz (repo herkese açık). Secret'lar yalnız GitHub Secrets'ta (`GH_GIST_TOKEN`, `GIST_ID`, `TG_TOKEN`, `TG_CHAT`, `VAPID_PRIVATE` …).
- Uygulama (`standalone/index.html`) ve site (`standalone/bot.html`) gist'e **yazmaz**; yalnız bot yazar.
- `READ_FAILED` korumasını değiştirme: gist okunamazsa durum asla "boş/ilk kez" sayılmaz (sanal trader sıfırlanmasın).
- Kullanıcının e-postası hiçbir dış servise gitmez.
- Son değişiklikleri geri alma; çekirdek özelliği kullanıcıya sormadan kaldırma.
- Her uygulama/site değişikliğinde: `standalone/sw.js` içindeki `CACHE = 'feysbot-vN'` **ve** `index.html` içindeki `window.__BUILD='feysbot-vN'` birlikte bir artar (farklıysa telefon eski görünümü açar — 2026-12-03 hatası). `PROJECT.md`'ye kısa not düşülür.
- Uygulama sürüm etiketi (başlık + site) kullanıcı ne dediyse odur (şu an **v9.03**); önbellek sürümüyle karıştırma.

## 1. Komutlar (hepsi çalıştırılmadan "temiz" deme)
Kısa yol: `tools/yayinla.sh "mesaj" "not"` hepsini çalıştırır + commit eder. Düzenleme: `uygulama-duzenle`, kural: `olcum`, `bildirim-politikasi`, kaynak: `veri-kaynaklari`.
```bash
node tools/check.mjs                                   # sözdizimi: bot/*.mjs, uygulama/site betikleri, sw.js, JSON, sürüm eşitliği
for t in bot/*.test.mjs; do node "$t" >/tmp/t.log 2>&1 || { echo "FAIL $t"; grep "✗" /tmp/t.log; }; done
node tools/sw.test.mjs                                 # bildirim kutusu (kayıt, tıklama, güncellemede silinmeme)
JSDOM_DIR=<jsdom kurulu klasör> node tools/smoke.mjs   # uygulama + site, gerçek veriyle (jsdom@24)
```
- Motor (`bot/engine.mjs` / uygulamadaki motor) değiştiyse: `node tools/indcheck.mjs` → RSI/MACD/ADX/Bollinger/SMA TradingView ile aynı kalmalı; ardından `node bot/backtest.mjs` eski/yeni kıyası (ölçüm kuralı: düşüren değişiklik canlıya girmez — 2026-12-06: TV tipi ATR ve Stoch RSI K=3 düşürdü, alınmadı).
- Bot kodu değiştiyse ayrıca kuru tam tarama: `env -u GH_GIST_TOKEN -u GIST_ID -u TG_TOKEN -u TG_CHAT EAGLE_MODE=manual node bot/run.mjs` → "TypeError/ReferenceError/is not a function" sıfır olmalı.
- İş akışı değiştiyse: YAML geçerli mi (`ruby -ryaml -e 'YAML.load_file(...)'`) ve run betiği `bash -n` ile temiz mi.
- GitHub'daki "Kontrol" kırmızıysa hata notunu oku: `api.github.com/repos/mfeyavuz-byte/EAGLE-EYE-bistIQ/check-runs/<job>/annotations` (kayıtlar girişsiz görünmez, notlar görünür). Durum rozetleri: `github.com/.../actions/workflows/<dosya>/badge.svg`.

## 2. Uygulama (standalone/index.html — sıkıştırılmış tek dosya)
- Düzenleme: Python ile **tam metin** değiştir, `s.count(a)==1` doğrula (iki menü — masaüstü + mobil — gibi bilinçli çoklu yerler hariç). `//` yorumu aynı satırdaki kodu yutar → `/* */` kullan.
- Hook sırası: yeni hook'u koşullu `return`'den ÖNCE yaz. Yeni bileşeni `function SigCard` / `function MidasChart` önüne kardeş olarak ekle (derin createElement ağacına cerrahi ekleme riskli).
- Aynı iş iki yerde olabilir: hisse ekranında **iki gösterge satırı** var (`o.signals` ve `B.signals`). Kart ekliyorsan ikisine de ekle (2026-12-01: XU030 ekranında Elliott görünmüyordu).
- Veri: `gistRaw` zaman aşımı büyük dosyada uzun (eagle_ohlc 30 sn) — 5 sn zaman aşımı 2 MB'ı kesip çok yavaş API'ye düşürüyordu. Büyük dosya için API yolu kapalı.
- Kapanış fiyatı: günlük toplu dosya gün sonunda kapanışla yazılır; `_ohlcLoad` aynı günün son mumunu canlı dosyadaki daha yeni fiyatla düzeltir. Grafikte 18:10 kapanışı görünmeli.
- Duman testinde sayfa metnini `#root` üzerinden oku (`body.textContent` gömülü betik kodunu da içerir → sahte sonuç). Yeni `chk.push` satırları `const chk = [];`'den SONRA olmalı. Fiyat gibi geç gelen veriyi beklemeden kontrol etme.
- BIST sekmesi önce **ana sayfa** (BIST 100 alfabetik + günlük %) açar; hisse ekranında "← Geri" + telefonun geri hareketi (`history.pushState`/`popstate`). Hisse ekranı açan yeni bir yol eklersen `go()` üzerinden geç (geri yığını bozulmasın).

## 3. Bot (bot/run.mjs …)
- Sinyal/öneri yalnız **ölçülmüş** kurallardan: 5 yıl (ya da veri neyse) üç dönemde aynı yönde (✓) ve maliyet sonrası pozitif. Ölçümde tutmayan kuralı canlıya alma; bilgi olarak gösteriliyorsa "ölçülmedi / kenar yok" yaz.
- Gün sonu 18:40 (kapanış seansı 18:10 + Yahoo ~15 dk gecikme). `eodDone` yalnız ≥18:00'de işaretlenir; elle gün içi test gerçek gün sonunu atlatmamalı.
- Kesintisiz zincir: `trade.yml` seans dışında kapanmaz, 30 sn'de bir Telegram yoklar (`EAGLE_MODE=poll`), süre dolunca kendini dispatch eder; `pend()` kendi çalışmasını ve eski kayıtları saymaz (GitHub listesi gecikmeli).
- VİOP vade kuralı: kontrat ayın son iş günü 18:15'te biter; 3 aktif vade (pay ardışık ay, XU030 çift ay). Kodu **asla dosyadan** gösterme, her yerde tarihten hesapla (`viopCodes` / `_viopCodes` / site `VC`).
- Teminat = Takasbank PSR × **yakın vade** fiyatı × sözleşme büyüklüğü (`bot/teminat.json`, kullanıcı listesiyle 52/52 doğrulandı). Kurlar yok; yalnız hisse + XU030 + metal.
- Nakit faizi %39/yıl (kullanıcı); AI TRADER VİOP defteri `st.fpos` ayrı; sermaye hesabına `futVal`/`_fv` dahil (bot + uygulama aynı formül).
- **Bildirim düzeni (kullanıcı 2026-12-03):** tarama raporu 90 dk'da bir; acil olmayan anlık mesajlar (yeni AL, takip tetiği, endeks dönüşü, VİOP endeks önerisi, MA20 limit, AI TRADER işlemleri) `qMsg` ile kuyruğa → raporla tek mesaj + tek telefon bildirimi (`flushQ`; gün sonunda da boşalır). ANINDA kalanlar: `/alarm`, portföy stop/sert düşüş, VİOP/varant pozisyon uyarıları. Yeni bir otomatik mesaj eklerken bu ayrıma uy; doğrudan `sendTG` yalnız acil olanlarda.
- XU030 önerisi `xu30Gate`: NÖTR bildirim üretmez, yalnız son bildirilen yönden farklı yön 2 tarama üst üste sürerse ve ≥90 dk geçtiyse.
- **`//` yorumu satırın geri kalanını yutar** — gerçek olay (2026-12-03): XU030'a eklenen `// bayat veriyle öneri yok` yorumu aynı satırdaki "yön değişmediyse gönderme" kodunu etkisiz bıraktı → endeks SAT önerisi her 15 dk geldi. Kod satırının ORTASINA asla `//` koyma; yorum satır sonunda ya da ayrı satırda. Şüphede: `grep -nE "// .*(\bconst [a-zA-Z_]+ =|\bif \(|\bawait [a-zA-Z_]+\()" bot/*.mjs`.
- Tarama evreni: 20 g işlem hacmi ilk 200, `bot/excluded.json` fon krizi listesi hariç (GESAN, EUPWR istisna).
- Hızlı tarama: `fetchDaily` `EAGLE_CACHE_DIR` varsa 2 yıllık geçmişi günde bir çeker, sonra yalnız 5 gün birleştirir. Motor değişikliğinden sonra önbellekli ve önbelleksiz çıktının aynı olduğunu doğrula (2026-12-03: 0/25 fark).
- Veri: Yahoo ana kaynak; canlı fiyatta Yahoo <100 hisse dönerse TradingView yedeği (yalnız eksikleri doldurur). Investing/Fintables/Takasbank otomatik erişimi engelliyor.

## 4. Site (standalone/bot.html)
- Her dakika yükler; veri değişmediyse yeniden çizmez (açık liste/arama/📬 bozulmasın). Hesaplayıcı yeniden çizilen alanın dışında.
- Hisse dışı satırlar (radar, takvim, temalar, karne, hareketliler, backtest) `.sym`'e dokununca hisse açmaz (`NOSYM`). Sıra numaralı semboller `symTxt` ile ("1. DOCO" → DOCO).
- Sekme adları sade (emojisiz), yazı tipi Mona Sans (ABD paneli ile aynı).

## 5. Rapor biçimi
1. Ne kontrol edildi (komutlar + sayılar: "6 test paketi geçti, duman testi 2/2").
2. Bulunan hatalar: **neden** + ne düzeltildi + nasıl doğrulandı (gerçek veriyle örnek değer).
3. Doğrulanamayanlar (ör. "telefonda gerçek bildirimle denenmedi") açıkça yazılır.
4. Commit kimliği + `git push` komutu (bash kod bloğu). Push sonrası kullanıcıdan bir şey gerekiyorsa tek cümle.

- 2026-12-06: 15 dk mumla (5 gün ≈ 166 mum) MA200 oluşmaz; `x > null` JS'de `x > 0` olur → boş gösterge karşılaştırması sessizce geçer. Uzun vadeli filtreler günlük veriden hesaplanır (Hisse Tara AYLIK hatası).
- 2026-12-06: element silerken end_of yanlış konumdan çağrıldı / IIFE `()` artığı kaldı → `tools/cerrah.py sil` kullan.
- 2026-12-06: CI duman testi ağ beklemesiyle düştü → ağa bağlı kontrol en az 25 sn bekler; CI 1 kez tekrar dener. "Kontrol" kırmızıysa adım sonucu: `curl api.github.com/repos/mfeyavuz-byte/EAGLE-EYE-bistIQ/actions/runs/<id>/jobs`.
- 2026-12-06: Yavaşlama kökleri: saveCache her hissede tüm önbelleği (~4 MB) okuyup yazıyordu; fetchJSON 8 kopyadan kaybedenleri iptal etmiyordu. Kilitli (check.mjs). Hız için veri tazeleme kuralını sormadan değiştirme; listeye gerekçe yazısı ekleme.
- 2026-12-06: Hisse Tara yavaşlığının asıl kökü tarayıcı CORS vekilleri (7/7 hata/429/askı); gün içi veri artık bottan (m15/m5). Arayüzü önizlemede (pv.mjs) bölme AÇIKKEN ölç: gizli bölmede zamanlayıcılar yavaşlar, süre yanlış çıkar.
- 2026-12-07: Grafik ResizeObserver kart değişince silinmiş öğenin clientWidth'ini okuyordu → HATA ekranı kartı kapattı ("bazı kartlar açılmıyor"). `x.current&&` koruması + check kilidi. Hafta sonu bot yalnız `data` modunda çalışır: yeni dosya/kurulum (menü düğmesi, XTUMY, m15) data moduna da eklenmeli.
- 2026-12-07: Yahoo saatlik BIST mumları 09:30/10:30… etiketli (15 dk 10:00/10:15). Saat süzgeci yazarken dakikayla yaz (ORB: dakika < 630); `getUTCHours() < 11` ilk iki saatlik mumu aldı → ilk kontrol noktasında ORB hiç hesaplanmadı. Kilitli (check.mjs).
- 2026-12-08: Fikir karnesi aynı hisseyi her gün yeni fikir sayıyordu ("Yeni AL" günlük sıfırlanır) → tek düşüş 2–3 stop (MEGMT). ideasAdd açık fikir varken aynı tür+hisseyi yazmaz (test). Backtest iş akışında simülasyon da `|| true`/tail ile sessizdi: 6 Aralık'tan beri 5 koşu eagle_backtest.json'a yazamadı, iş yeşildi → SIMRC + bt.json boyut kontrolü.
- 2026-12-08: Yahoo bölünmeyi `events.splits`'te biliyor ama fiyatları düzeltmiyor; kayıt tarihi gerçek kırılımdan geç olabilir (CCOLA 2024: kayıt 13 Ağustos, kırılım Temmuz sonu 890,5 → 77,6). `applySplits` (bot/data.mjs) + `_splitFix` (uygulama Yahoo yedeği) kırılımı tarihin −60/+15 gününde arar; oran < 1,5 dokunulmaz. h_*.json `sv:1` yoksa bir kez tam çekilir. Kilitli + bot/split.test.mjs.
- 2026-12-08: bölünme düzeltmesine sürüm işareti (sv) eklenirken TÜM geçmiş dosyaları bir kez baştan çekilecekti (veri koşusu uzar). Yeniden çekim yalnız etkilenen hisseye (bolunme.json) daraltıldı; check.mjs kilidi + istek zincirinde veri tazeleme satırı "hassas bölge" (açık istek olmadan commit yok).
- 2026-12-08: ölçüm kapısı plasebo ölçülemeyince GEÇİYORDU (src-backtest `pl == null ||`) → RED; simülatörde Math.random yok (tohumlu). İkisi kilitli.
- 2026-12-11: 📬 akışı (feedTut) gövdeyi 1500 karakterde kesiyordu → Telegram sessizken takip listesinin son 3 hissesi (YEOTK) görünmedi. Telegram yerine geçen her kanal tam mesajı taşımalı (≥4000, satır sınırı); Yahoo kaydı olmayan bedelsiz (ONCSM 1→13) → bot/bolunme.json + uygulama _SPLITX, Eagle Trader bozuk seviye kilidi.
- 2026-12-13: runPaper bir sinyal süzgeci (gecAl kapalı → geç AL siliniyor) scanMap'ten ÖNCE uygulanınca simülatörün "eldeki hisseye NÖTR fiyat" satırı atlanıyordu → currentPrice ağa çıktı (GEC0 sızıntısı, çıkış 1, boş hata) ve o mumda stop/hedef yönetilmedi. runPaper'a yeni süzgeç eklerken portfolio-sim NÖTR koşulunu da güncelle; deney.mjs hata metni stdout kuyruğu + sızan URL'leri taşır. Kilitli.
- 2026-12-13: simülatör canlı Eagle'ın `st.trades.slice(0, 300)` / `equityLog.slice(-260)` kesimini miras alıyordu → 300 işlemi aşan uzun koşular (islem 2017, 2 yıllık) yalnız SON 300 işlemi ölçüyordu. portfolio-sim TA/EA ile tamamını biriktirir (kilit egitim.test). Aynı gün: `--egitim=` slice(8) (9 olmalı) → '=out/…'; Yahoo `range=max` günlükte AYLIK döner (USDTRY) → `10y`.
- Tarama yalnız AL/SAT satırı döndürür → eldeki her pozisyon türü (hisse, VİOP, yeni defter) fiyatını `currentPrice` ile almalı, `last` değerine düşüp işlem yapmamalı; simülatörün NÖTR satır listesinde de olmalı (2026-12-17 #312, `bot/viop-fiyat.test.mjs`)
