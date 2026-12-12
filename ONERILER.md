# Öneriler · 2026-12-11 (bugünkü ölçümlerden)

> Üstü çizili = yapıldı (2026-12-12 denetimi). Yeni liste: `arsiv/oneriler/ONERILER-SPEK.md` (çoklu piyasa spesifikasyonu → BIST) · `arsiv/oneriler/ONERILER-KIRILIM-SWING.md`.

Her madde bu haftanın bir bulgusundan çıktı. Hiçbiri canlı kuralı kendi başına değiştirmez: önce ölçülür, karar sende. Önceki listeler: `arsiv/oneriler/ONERILER-2026-12-10.md`, git geçmişi.

## En iyi 5

1. ~~**Geç giriş süzgecini (RSI ≥ 63) yeni tabanda ölç** · Motor~~ ✅ ölçüldü 2026-12-11: GG0 ✗, GG70 ≈ → RSI 63 kalıyor
   - **Neden:**
     - THYAO 10:41'de AL oldu. 12:45'te süzgece takıldı. Gün +%5,8 kapandı.
     - Limit giriş deneyinde kaçıp giden hisseler kazananlar çıktı (LG −153₺/poz). Bu süzgeç de aynı hisseleri eliyor olabilir.
     - Süzgeç 2026 ortasında yalnız sinyal isabetiyle (%42 ↔ %34) ölçüldü. Portföy düzeyinde ve PIT tabanında hiç ölçülmedi.
   - **Nasıl:** simülatöre GG0 (süzgeç kapalı) ve GG70 (eşik 70) senaryoları, `deney --sen=GG0,GG70`. Canlı ayar değişmez.
2. **RR3 için ikinci ölçüm** · Motor
   - **Neden:** kararlılık şartı iki ölçüm istiyor. RR3 canlıda ama tek ölçümle duruyor.
   - **Nasıl:** `deney --sen=RR3` başka pencere ya da tohumla. Tutmazsa geri alma kuralı zaten var.
3. **"Geç kaldı, kovalama" etiketinin karnesi** · Bot ⏳ kayıt başladı (2026-12-11), okuma ~20 iş günü sonra
   - **Neden:** yapışkan AL bugün devreye girdi. Etiketin haklı olup olmadığı ölçülmeli.
   - **Nasıl:** `st.alIlk` kayıtlarından etikete göre kapanış ve ertesi gün getirisi, `bildirim-olc`'a yeni satır. 20 iş günü sonra okunur.
4. ~~**Boşluk dolumu adayları bilgi kartı** · Site~~ ✅ sitede (Bugün, boşluk adayları)
   - **Neden:** hisse düzeyinde kenar ölçüldü: +%0,94/işlem, 3 dönem ✓, plasebo %100. Portföy motorunda tabanı geçmedi, ama elle işlem yapan biri için anlamlı.
   - **Nasıl:** zaten ölçülmüş. Yalnız bilgi katmanı olur, Eagle Trader işlem açmaz. Açılışta −%2…−9,5 boşluklu, trendde, hacimli hisseler listelenir.
5. **Açılışta AL↔SAT dönme sayacı** · Bot ⏳ sayaç çalışıyor (2026-12-11), okuma ~10 iş günü sonra
   - **Neden:** ARMGD yarım gün mumu yüzünden 10:00–10:30 arasında 4 kez yön değiştirdi.
   - **Nasıl:** önce yalnız say. Hangi saatte ve kaç kez döndüğü `bildirim-olc` çıktısına eklenir. Gürültü büyükse ilk yarım saate 2 tarama teyidi ölçülür. Eagle Trader etkilenmez.

## Diğerleri

### Uygulama
- ~~**1G grafiğinde önceki kapanış çizgisi**~~ ✅ uygulamada kesikli çizgi
  - **Neden:** çizgi artık dünkü kapanıştan başlıyor. İnce bir yatay referans çizgisi yukarıda mı aşağıda mı olduğunu tek bakışta gösterir.
  - **Nasıl:** görsel iş, ölçüm gerekmez. Önizlemede THYAO ve AYEN ile doğrulanır.

### Bot ve Telegram
- **Endeks gerisi uyarısında göreli güç süzgeci**
  - **Neden:** son 8 haftanın AL'leri XU100 gerisinde kalırsa uyarı çıkıyor. Bir sonraki adım: aday sırasında göreli güç eşiği.
  - **Nasıl:** `deney --sen=RS0`. SKOR_ER zaten göreli gücü kısmen içeriyor, çakışma kontrol edilir.
- **Teslim karnesi ilk okuma (2026-12-25)**
  - **Neden:** 14 günlük veri dolunca gönderilen ↔ telefona ulaşan farkı görülür.
  - **Nasıl:** kaçan bildirim %5'in üstündeyse nedeni (cihaz, saat) çıkarılır.

### Süreç
- ~~**Hassas kilidi istek açılırken söyle**~~ ✅ `istek ekle` artık önceden uyarıyor
  - **Neden:** bugün iki kez commit anında takıldı (#210, #211).
  - **Nasıl:** `istek ekle` kapsamdaki dosyalardan hangi bölgeye dokunacağını hesaplar. Söz eşleşmiyorsa o anda uyarır.
- **2027 tatil takvimi doğrulaması**
  - **Neden:** canlı durum "taslak" uyarısı veriyor.
  - **Nasıl:** borsaistanbul.com resmi tatil sayfasıyla `bot/tatil.json` ve uygulamadaki `_TATIL` karşılaştırılır.

## Zaten bekleyen (BEKLEYEN.md)
- **12 Aralık (yarın):** ORB ve TTM'yi düzeltilmiş tanımla yeniden ölçmek. run.mjs bölme sorusu.
- **14 Aralık haftası:** ORB ve TTM'yi ekleyelim mi sorusu.
- **CI önbelleği:** onayın bekliyor.
- **2027-01-05:** canlı ↔ simülatör uzlaştırması.

---

# Beceri geliştirme önerileri (2026-12-06, 5. istekten sonra)

Bu listenin her maddesi bu oturumda yaşanan bir sorundan çıktı, kanıtı yanında yazıyor. Önceki listeler git'te: `a0f9783`, `86c56a5` öncesi.
Hepsi kurallarına uyuyor: trade mantığını kendi başına değiştirmiyor, ölçüp soruyor, API anahtarı istemiyor, uygulama gist'e yazmıyor.

## En iyi 5

### ~~1. `deney`: simülatör kararını tek komuta bağla~~ ✅
- **Neden:**
  - 8 senaryoyu iki yolda koşup tabanla elle kıyaslamak bu oturumun en uzun işiydi.
  - WH ve pivot diverjans, ters yolun test diliminde tabanın çok az altında kaldı (%15,82 ve %15,66, taban %15,95). Bu fark gürültü mü, gerçek mi, bunu bilen bir ölçü yok; karar gözle verildi.
  - `portfolio-sim.mjs` denediği senaryoyu kural defterine yazmıyor, yani kural sayımı eksik kalıyor.
- **Ne yapar:** `tools/deney.mjs --sen=WH` komutuyla:
  - Taban ve aday iki yolda, önbellekten paralel koşar (bugün tek tek ~6 dk).
  - Sabit ölçütlerle ✓/✗ tablosu basar: toplam getiri, test %40, max DD, faiz engeli sonrası net ₺/poz, plasebo yüzdeliği.
  - **Günlük getirilerden eşli bootstrap** yapar: "aday tabanı %X olasılıkla geçiyor".
  - Sonucu `kural-defteri.json`'a yazar.
  - Canlı bayrağa asla dokunmaz; çıktının son satırı sana sorulacak tek cümledir.
- **Bitti sayılır:** WH ve S1 için "geçme olasılığı" çıkar. Marjinal karar gözle değil sayıyla verilir.

### ~~2. `canliya-al`: onaylanan değişikliği canlıya al, geri alma ölçütünü baştan yaz~~ ✅
- **Neden:**
  - Şu an 6 bayrak kapalı, 2'si onayını bekliyor.
  - Onay versen bile, canlıda işe yarayıp yaramadığını anlayacak bir düzen yok.
  - Uzlaştırma gösterdi ki canlı ve simülatör işlem işlem eşleşmiyor (36'ya 0). Bu yüzden kıyas ancak dağılım düzeyinde yapılabilir.
- **Ne yapar:** Onay gelince şunları yapar:
  - Bayrağı açar ve o tarihten sonraki işlemlere etiket koyar (`cfg: "WH"`).
  - PROJECT.md'ye not ve kural defterine satır ekler.
  - **Geri alma ölçütünü önceden kaydeder.** Örnek: "ilk 20 pozisyonun ortalama R'si simülatör dağılımının alt %10'unun altındaysa kapatmayı öner".
  - `karne` bayraklı işlemleri ayrıca gösterir.
- **Bitti sayılır:** her canlı değişikliğin "ne zaman açıldı, ne bekleniyordu, şu an nerede" satırı karnede görünür.

### ~~3. `kenar-haritasi`: kenarın nerede olduğunu her ay yeniden ölç~~ ✅
- **Neden:** Bu oturumun en önemli bulguları:
  - Günlük AL'ın hiçbir puan diliminde kenarı yok.
  - SAT tarafı tutarlı: 60+ puan 10 günde XU100'e göre ortalama +%2,02, plasebonun 99. yüzdeliği.
  - Eagle'da en yüksek puan dilimi en kötü sonucu veriyor: R −0,07, en düşük dilim +0,20.
  - Bu bilgi bugün yalnız benim çıktı dosyamda duruyor.
- **Ne yapar:**
  - Aylık backtest koşusunda puan → isabet tablosunu ve özellik katkısını yeniler. `karne`, src-backtest ve feat zaten var; yalnız birleştirir.
  - Sıralama tersine dönerse işaret koyar.
  - Ölçüme değer adayları `deney`e senaryo olarak önerir. Örnek: "SAT puanı 60+ olan hisseyi Eagle almasın", "puan yerine er + kırılım ile sırala".
  - Kendisi hiçbir kuralı değiştirmez.
- **Bitti sayılır:** "kenar nerede" sorusunun cevabı tek ekranda, aylık ve tarihli.

### ~~4. Bekleyen kararlar: oturum açılışında göster~~ ✅
- **Neden:**
  - WH ve S1 onayı şu an yalnız bu sohbette ve benim hafıza notumda duruyor.
  - FEY-BOT-3-DEVIR.md'nin "Açık işler" bölümü eski listeyi gösteriyor.
  - Bu oturumda sohbet iki kez özetlendi. Kararlar kaybolmaya en açık yerde.
- **Ne yapar:**
  - `BEKLEYEN.md` dosyası tutar. Her karar tek satır: ne, kanıt rakamı, hangi tarihten beri bekliyor.
  - Açılış kancası (`start.mjs`) bunu canlı durum satırının altına basar.
  - `yayinla` commit'te "onay bekliyor" diye işaretlenen maddeyi oraya ekler.
- **Bitti sayılır:** yeni oturumun ilk satırı "2 karar bekliyor: WH, pivot diverjans" olur.

### ~~5. `uzlastir` 2. sürüm: sonucu değil kararı uzlaştır~~ ✅
- **Neden:**
  - Canlıda 36, simülatörde 37 pozisyon var; eşleşen sıfır.
  - Bot, site dosyasına kod sürümünü (`GITHUB_SHA`) zaten yazıyor, ama işlem kayıtları sürüm taşımıyor.
  - Bu yüzden fark kod değişikliğinden mi, veriden mi, tarama saatinden mi geliyor, bugün ayırt edilemiyor.
- **Ne yapar:**
  - Her işleme `ver` (commit) alanı ekler.
  - Her tarama gününün ilk 5 adayını puanlarıyla küçük bir gist dosyasına yazar (bot yazar, uygulama yazmaz).
  - `uzlastir` iki şeyi kıyaslar: "canlının 1. adayı simülatörde kaçıncıydı" ve "aynı commit'te aynı gün aynı seçim yapılır mıydı".
  - İşlem mantığına dokunmaz, yalnız kayıt ekler.
- **Bitti sayılır:** 1 ay sonra eşleşmeyen her işlem kod, veri ya da zamanlama diye sınıflanır.

## Diğerleri

- **`evren-arsivi`:**
  - **Neden:** Geçmiş evren düzeltmesi yalnız bugün listede olan 607 hisse içinde çalışıyor. Borsadan çıkmış hisseler 5 yıllık testlerde hâlâ yok; düzeltilen ~7 puan farkın bir kısmı. Bot her hafta o haftanın ilk 200'ünü ve çıkan hisseleri gist'e kaydederse, bundan sonraki ölçümler gerçekten o günün evreniyle yapılır.
  - **Maliyet:** dosya başına birkaç KB.
- **`motor-degistir`:**
  - **Neden:** Motor değişikliği iki dosyada aynı anda yapılmak zorunda. Kilit bu oturumda bir etiket farkını yakaladı, ama bot motorunu ben elle yeniden ürettim.
  - **Ne yapar:** `tools/motor-esitle.mjs` uygulamadaki motordan `bot/engine.mjs`'i otomatik üretir. Sıra: sinyal düzeyi `olcum`, ardından `deney`.
- **Tatil bekçisi:**
  - **Neden:** `tatil.json`'da 2027 taslak.
  - **Ne yapar:** Kasımdan itibaren gelecek yıl eksik ya da doğrulanmamışsa `live.mjs` ve açılış kancası uyarı verir. BIST takvimi yayımlayınca tek satır işaretlenir.
- **`atif.mjs` testi:**
  - **Neden:** Yarım satış birleştirme, R ve faiz engeli hesabı artık karne ve simülatörün temeli, ama ağsız testi yok.
  - **Ne yapar:** `bot/atif.test.mjs` yazılır, `yayinla` bunu da koşar.

## Bilerek önermediklerim
Haftalık Telegram karnesi, Kelly boyutlama, açılış/kapanış giriş yasağı ve kalabalık işlem cezası önceki listede vardı. `deney` kurulmadan bunları yeniden önermek, aynı elle kıyaslamayı tekrar etmek olur. `deney` kurulunca her biri tek komutla ölçülür.

## Kapanış önerileri (6. istekten sonra, 2026-12-06)
Durum: yukarıdaki 9 öneri kuruldu (deney, canliya-al, kenar-haritasi, BEKLEYEN.md, uzlastir 2, evren arşivi, motor-esitle, tatil bekçisi, atif testi).
1. **deney'e kayan pencere:** WH ve S1'in ikisi de yalnız "ters yol test %40" ölçütünde düştü. Tek bir 100 günlük dilim kararı belirliyor. 3 aylık kayan pencerelerde "B'yi kaç pencerede geçti" satırı tek dilime bağımlılığı kaldırır.
2. ~~**Taban kimliği:** bir bayrak canlıya alınınca simülatördeki B değişir. Kural defterine her deneyin hangi B'ye (bayraklar.json + commit) karşı ölçüldüğü yazılmalı, yoksa eski kayıtlar yanlış okunur.~~ ✅ kural defterinde taban alanı
3. **uzlastir 2 hatırlatması:** aday kaydı bugün başladı; ~20 işlem günü sonra (Ocak 2027 başı) ilk karar uzlaştırması koşulmalı. BEKLEYEN.md'ye tarihli satır.

## Kapanış önerileri (7. istekten sonra, 2026-12-06)
Kaynak: Eylül 2026 çöküşü ölçümü (`tools/erken-olc.mjs`, `bot/erken-uyari.json`).
1. ~~**deney adayı "ST": Eagle Supertrend aşağı dönen hisseye girmesin / elindekinden çıksın.** Çöküşte en çok düşenleri ayıran tek hisse işareti (%45 ↔ %21), 2 yılda 3 dönem 10 gün kenarı. Bugün yalnız bilgi. Ölçmek için cfg bayrağı + SCEN satırı, sonra `node tools/deney.mjs --sen=ST`.~~ ✅ ölçüldü ✗
2. **Dağıtım alarmında boyut kısma, ölçüm sınırıyla:** alarm 2 yılda yalnız 5 kez çaldı (%75, 20 günde −%13,5). Örnek az, tek başına kural olamaz. Önce simülatörde "alarm varken yeni pozisyon %50" senaryosu, plasebo yüzdeliği ≥95 değilse bilgi olarak kalır.
3. **erken-olc'a olay parametresi:** tepe/dip tarihleri kodda sabit. `--tepe=... --dip=...` ile bir sonraki çöküş ya da rallide aynı ölçüm tek komutla tekrarlanır ve bulgunun ikinci olayda tutup tutmadığı görülür (tek olaya dayalı bulgu zayıf).

## Geliştirme önerileri (fb + ABD karşılaştırması, 2026-12-06 akşam)
Durum: 6'sı da kuruldu (8. istek, kullanıcı onayı). Kanıt bugünkü ölçümden.

### Uygulama / veri
1. ~~**15 dk mumları bot yazsın (`m15.json`), Hisse Tara ve kart tek dosyadan okusun.**~~ ✅
   - **Kanıt:** Bugün tarayıcıdan 7 vekilin hepsi veri vermedi: corsproxy.io 429 ve 403, allorigins, cors.lol, cors.eu.org ve yacdn hata, codetabs 8 sn askıda. Hisse Tara 3 dakikada 11 hisse tarayabildi. Yavaşlığın ve az sonucun asıl kökü bu.
   - **ABD'de:** Aynı iş bot dosyasıyla yapılıyor (`ii_*.json`), sorunsuz.
   - **Maliyet:** Bot seansta 15 dk'da bir ~200 hisse × 15 dk 5 gün yazar (canlı gist'e ~1 MB).
   - **Kazanç:** Tarama birkaç saniye; kart ve tarama aynı veriyi görür. Fiyat yine 5 dk'lık canlı dosyadan gelir. Vekiller yedek kalır.
2. ~~**1G (5 dk) grafik verisini de bot yazsın.**~~ ✅
   - Bugün her açık grafik dakikada bir vekile gidiyor.
   - ABD'de endeks/metal 1G dosyası ~2 dk'da bir bottan geliyor (`ixq.it`).

### Motor
3. ~~**Gölge etiket ile canlı ölçüm (ABD `vkLive`):** Eagle işlemlerine şu etiketler yazılır, alım/satım mantığı değişmez:~~ ✅ bot/etiket.mjs
   - Supertrend aşağı dönüşü
   - dağıtım alarmı
   - RS kırılımı

   Canlı karnede etiketli ↔ etiketsiz karşılaştırılır. En az 20 + 20 sonuçta 0,5 puandan büyük fark çıkarsa sana bir kez sorulur. Bugün `deney` yalnız simülatörde ölçüyor; bu canlıyı ölçer.
4. ~~**Endeks ekranında bot sinyali + geriye dönük karne (ABD `ixSigHtml`):** XU100, XU030 ve XTUMY grafiğinin altında botun endeks yönü ve geçmiş isabeti, tek satır.~~ ✅

### Site / denetim
5. ~~**Sayı denetçisi (ABD `numAudit`):** Bot yazdığı dosyada şunları bulursa yayından önce sitedeki "sistem sağlığı" satırında gösterir:~~ ✅
   - NaN, sonsuz ya da 0 fiyat
   - ±%80 üstü değişim
   - yönüne ters stop/hedef (bugün takip kaydında SAT için ham AL seviyesi bulundu; mesajlar doğru, dosya ters)
6. ~~**Metin denetimi kilidi (ABD `check.mjs`):** Şu durumlarda commit durur:~~ ✅
   - tekrar eden başlık
   - tamamı büyük harf başlık
   - ana ekranda açıklama/gerekçe metni

   Bugünkü "süzgeç" yazısı gibi şeyler bir daha çıkmaz.

## 4 kaynak değerlendirmesi (Sosnoff · Stockton · Big Short · Tendler) · 2026-12-07
Ölçüm: 12 ay saatlik simülatör, normal + ters yol, taban B +%45,44 / +%41,65 (DD %3,8 / %4,1). Kural: iki yolda da tabanı geçen canlıya girer.

| Kod | Kural (kaynak) | Normal | Ters | DD | Karar |
|---|---|---|---|---|---|
| RR3 | Yalnız R:R ≥ 3 (Stockton) | +%51,6 | +%48,2 | %1,6 / %1,4 | En iyi aday: iki yolda getiri ↑, DD yarıya iner; yalnız ters yol test %40'ta −0,2 puan. Olasılık %54/%49 → gürültüden ayrılmıyor. **Onayınla canlı ya da gölge etiket** |
| BE1 | Başabaş +1R'de (ABD #6) | +%61,8 | +%69,6 | %4,0 / %7,2 | Toplam çok iyi ama test %40 kötü ve ters yolda DD ikiye katlanıyor → kapalı |
| BE0 | Başabaş yok | +%57,4 | +%67,9 | %5,6 / %7,4 | DD bozuluyor → kapalı |
| BC | Başabaş = giriş + maliyet | +%47,3 | +%40,7 | %3,8 / %5,1 | Karışık → kapalı |
| LH | 3 ardışık zarar → yarım risk (Tendler sarı bölge) | +%45,5 | +%37,7 | %2,4 / %2,5 | DD iyi, getiri ters yolda düşük → kapalı |
| BP10 | Tek pozisyon ≤ %10 (Sosnoff BPR) | +%44,0 | +%43,0 | %2,5 / %2,8 | DD iyi, getiri ≈ taban → kapalı (taban %30 tavan + %1 risk zaten Sosnoff ile uyumlu) |
| CD5 | Stoptan sonra 5 gün aynı hisse yok (Tendler intikam kilidi) | = taban | = taban | = | Etkisiz: bot zaten stop sonrası aynı hisseye dönmüyor |
| RC | RS ±30 tavanı (ABD #2) | +%58,7 | +%41,1 | = | Ters yolda tutmadı → kapalı |

**BIST'e uymayan (elendi, dürüst):** opsiyon/prim satışı, POP ≥ %70 (opsiyon kavramı), açığa satış kapıları (short interest, borrow fee, meme), sympathy short, ETF short hedge, pressing/covering, implied move, call skew. Bot yalnız uzun, BIST'te bu veriler yok. Bid-ask/derinlik verisi de yok; likidite kapısı zaten var (20 gün hacim ilk 200).

**Zaten var:** alım gücü tavanı (tek pozisyon %30, işlem başı %1 risk, nakit dışı alım yok) · makro rejim (XU100 MA200, genişlik, VIX, erken uyarı) · sektör gücü (secStrong) · edge kapısı benzeri (kurulum karnesi riskMult) · altın/metal grafikleri · gölge etiket + otomatik canlı kapı.

**Açık öneriler (ölçülmeli ya da karar bekliyor):**
1. ~~RR3: onay → canlı (ya da önce gölge etiket, 20+20 sonuç)~~ ✅ canlı
2. ~~Güven kalibrasyonu (Sosnoff POP ↔ gerçekleşen; ABD S3): her girişte puan kaydı zaten var → /performans'a "puan dilimi → gerçek isabet" satırı (bilgi)~~ ✅
3. ~~Performans metrikleri (ABD S2): faiz üstü getiri, Sharpe/Sortino, birim sermaye getirisi → /performans + site (bilgi)~~ ✅
4. ~~Atlanan sinyal karnesi (Tendler journal; ABD S4): elenen adayların 10 gün sonrası → hangi süzgeç fırsat kaçırıyor~~ ✅ st.atla + karne
5. Slow Stoch(12,3) 20 dönüşü destek yakınında (Stockton; ABD S6) → gölge etiket
6. SMA200 eğimi yatay = yatay piyasa rejimi (Stockton; ABD S7) → etiket + ölçüm
7. ~~2 kapanış onayı kırılımda (Stockton; ABD S5) → deney~~ ✅ bot/kirilim.mjs, ölçüldü ≈ (2026-12-12)
8. MACD histogram zayıflaması gölge çıkışı (ABD S9) → deney
9. ~~Edge kapısı: son 100 işlemde EV ≤ 0 → yalnız bildirim (canlı karne zaten −0,31R; işlemi durdurmak faiz getirisini bozmaz ama kullanıcı kararı)~~ ✅ FK ölçüldü ≈
10. ~~Bekleyen eski kararlar: WH (bekle uyarısında limit emir) · S1 (pivot diverjans motoru)~~ ✅ WH ≈/✗, S1 ✗

**Beceri önerisi:** `deney` becerisine "kaynak kuralı" kalıbı: dış kaynaktan gelen her kural → SCEN satırı + cfg bayrağı + bu tablo (aynı gün).

## Yeni taban (RR3 canlı) üzerinde ölçümler · 2026-12-07
Taban B: +%51,61 / +%48,18 · DD %1,6 / %1,4 · net +275 / +32₺/poz.
| Kod | Kural | Normal | Ters | Karar |
|---|---|---|---|---|
| SKER | Aday sırası: verimlilik oranı + kırılım + RS (güven/upside çıkar) | +%52,21 | +%48,77 | ≈ iki yolda hafif iyi, test eşit, olasılık %69/%72 → karar sende |
| WH | "Bekle" uyarısında limit emir | +%48,17 | +%48,60 | ✗ RR3 sonrası geçmiyor |
| ST | Supertrend aşağı dönüşünde AL yok + çıkış | = taban | = taban | Ölçülemedi / etkisiz |

## Puan denetimi · 2026-12-07 ("yüksek puan neden işe yaramıyor")
- Formül: puan = 48 + 1,3 × (indikatör oylarının net toplamı). İndikatörler aynı fiyat hareketini ölçtüğü için oylar bağımsız değil; çok oy = hareket zaten olmuş.
- 5 yıl, motorun tüm AL sinyalleri (src-backtest, 3176 sinyal, 10 gün, XU100'e göre, maliyet sonrası): 50-59 −%2,41 · 60-69 −%1,88 · 70-79 −%1,13 · 80-89 −%2,01 · 90+ −%0,42. HİÇBİR dilimde kenar yok; yüksek puan daha kötü değil, AL puanının kendisi kenarsız. SAT puanı ise tutarlı kenarlı (+%1,5…+%3,2, 3 dilim ✓).
- Son 1 yıl 120 hisse 3706 AL: puan 73-97 girişleri ortalama MA20'nin %8 üstünde, RSI 63, 20 günde +%15 gitmiş (geç giriş). MA20'den %8+ uzak girişler 10 günde −%0,97. MA20'ye yakın (≤%4) girişlerde yüksek puan yarısı +%0,42, düşük yarısı −%1,38 → puan yalnız uzamamış girişte işe yarıyor.
- Eagle'da "düşük puan iyi" görünmesi karışıklık: düşük puanlı pozisyonlar dip kurulumu (ort. puan 66). RR3 tabanında 46 pozisyon: trend 90+ +0,67R, counter 90+ +0,83R (örnek küçük).
- Haftalık backtest'te puan bölümü boş geliyor (kenar "veri yok"): src-backtest CI'da 10 dk sınırında kesiliyor → o.src yazılmıyor.
- Öneriler (karar bekliyor): (a) UZAMA deneyi: AL girişinde MA20 uzaklığı ≤ %4/%5 şartı · (b) CI src-backtest süre sınırı 10 → 25 dk (araç hatası)

## Gün içi simülatör ölçümü · 2026-12-07 (ana pencere 2025-12-08 → 2026-09-04, son 3 ay kapalı)
| Kod | Ne | Normal | Ters | DD | Net/poz | Sonuç |
|---|---|---|---|---|---|---|
| B (gün içi) | Canlının bugünkü hali | +%29,75 | +%26,50 | %3,7/%3,4 | −300/−494₺ | taban |
| KP | Yeni giriş yalnız kapanışta | **+%37,67** | **+%34,77** | **%1,5/%1,2** | **+484/+194₺** | ≈ (olasılık %98/%100; normal yolda test %40 −0,7 puan). 12 aylık tam dönemde ✓ dört ölçüt. Kapalı 3 ay (kazara görüldü): KP +%9,4 ↔ B +%8,4 |
| UZ5 | MA20'den %5+ uzak AL yok | +%28,96 | +%28,74 | %3,3/%3,1 | −417/−395₺ | ✗ |
| Kapanış tabanında XRR | RR3 kapalı olsa | +%27,58 | +%22,43 | %4,3/%8,0 | −188/−338₺ | RR3 ~11–13 puan katıyor, DD'yi 3–5 kat düşürüyor |
| Kapanış tabanında XSK | SKER kapalı olsa | +%38,35 | +%35,14 | %1,6/%1,4 | +400/+111₺ | SKER ~0,5 puan katıyor (olasılık %72, gürültü sınırı) |
| Kapanış tabanında UZ5 | | +%37,78 | +%38,26 | %1,7/%1,7 | +472/+537₺ | karışık → ✗ |
Sonuç: canlının gün içi girişi yılda ~8 puan ve işlem başı ~700–800₺ kaybettiriyor; canlı karnedeki −0,31R ile tutarlı. Karar kullanıcıda (KP).

## ABD'den alınabilecekler (2026-12-08 denetimi)
Önce en değerli 5:
1. ~~**Ortak ölçüm kapısı** (`abd-bot/bot/gate.mjs`): tohumlu plasebo + tarih bloğu (dairesel) plasebo + p-değeri + Benjamini-Hochberg çoklu deneme düzeltmesi + 3 dönem + son test yalnız veto. BIST'te her araç kendi plasebosunu hesaplıyor; çoklu deneme düzeltmesi yok. Neden: canlıya giren kuralın şans olmadığını tek yerde ispat. Nasıl ölçülür: canlı RR3/SKER/KP yeni kapıdan yeniden geçirilir, geçmeyen kullanıcıya sorulur.~~ ✅ bot/kapi.mjs
2. ~~**İki ölçüm tutarlılığı** (`vkStable`): art arda iki ölçümde yön değiştiren kural canlıya girmez / sorulmaz. Neden: tek koşuluk şans. Nasıl: deney sonucunu önceki koşuyla kıyas, ters yönse ⏸.~~ ✅
3. ~~**Site = Telegram eşlik testi** (`abd-bot/test/parity.test.mjs`): Telegram'a giden her tür sitede de görünür, test kırmızı yakar. BIST'te elle kilit var (bugün KV rejim satırı eksik çıktı). Nasıl: run.mjs mesaj türleri ↔ bot.html bölümleri listesi testte.~~ ✅ bot/parity.test.mjs
4. ~~**AGENTS.md** (her model için tek kural dosyası): Codex/Gemini de aynı değişmezleri okur. BIST'te kurallar yalnız CLAUDE.md + devir dosyalarında.~~ ✅
5. **Uyum puanı canlıda** (`/durum` + site sağlık kartı): istek zinciri puanı Telegram ve sitede görünür.
Diğerleri:
6. Son kapanış kuralıyla geçmiş dosya bekçisi (`histDue` + STALE bayrakları): zamanlı iş çalışmazsa kendini onarır (BIST'te live.mjs yalnız gösteriyor).
7. Yayın şifresi (`seal.mjs`, PANEL_KEY): açık gist'teki kağıt hesap/sinyal dosyaları şifreli; site anahtarı bir kez sorar + noindex. Gizlilik isteğine bağlı (kullanıcı kararı).
8. `node --test` ile test çatısı (`npm test`, 36 dosya): BIST'te 12 elle yazılmış test dosyası.
9. ~~Metin denetimi (check.mjs 📝 sayı/metin tutarlılığı): mesajdaki rakam ile ölçüm dosyası aynı mı.~~ ✅
10. ~~Kararlılık etiketi: gölge/aday kuralın son N koşudaki yön tutarlılığı listede ✓✗✓ olarak.~~ ✅
