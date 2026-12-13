# ABD botundan BIST'e alınabilecekler (2026-12-13)

Kaynak: `~/Desktop/abd-bot/bot/*.mjs`. ABD deposu yalnız okundu; kod kopyalanmaz, fikir BIST'e uyarlanır. Her madde önce ölçülür, canlıya yalnız senin onayınla girer.

## En iyi 5 (önce bunlar)

### 1. Kanıt karnesi (`kanit.mjs`)
- **ABD'de ne yapıyor:** Kapıdan geçip canlıya alınan her kuralın gerçek sonucunu, ölçümde beklenen sonuçla yan yana koyuyor. Canlıda en az 30 sonuç olduğunda, canlı ortalamanın %95 üst sınırı beklentinin altına düşerse "⚠ bozuluyor" uyarısı veriyor.
- **Neden:** Bizde canlı bayraklar var (minRR, SKER, kapanışta giriş, soğuma kaldırma, geç giriş). Geri alma ölçütü sabit: 20 işlem, ortalama R. Sonuç gürültülüyse bu ölçüt ya geç tetikler ya hiç tetiklemez. Güven aralığı yanlış alarmı azaltır, gerçek bozulmayı erken yakalar.
- **Nasıl:**
  - `tools/karne.mjs` "Canlı bayraklar" bölümüne her bayrak için canlı ortalama R ve %95 güven aralığı eklenir. Hesap: `bot/qt.mjs` içine Student t ya da bootstrap.
  - `bot/bayraklar.json` kayıtlarındaki `beklenti.avgR` ile kıyaslanır.
  - Sitedeki karne satırına tek etiket: "tutuyor / izleniyor / ⚠ bozuluyor".
  - Telegram'a bozulma başına bir kez mesaj; `bildirim-politikasi` kurallarına uygun, kuyruğa giden türden.
- **Ölçüm:** Geçmiş Eagle işlemleriyle geriye dönük oynatılır: uyarı hangi tarihte tetiklerdi, sabit 20 işlem ölçütüne göre kaç gün erken?
- **Risk:** Trade'i değiştirmez, yalnız bilgi.

### 2. Tek karar panosu (`karar.mjs`)
- **ABD'de ne yapıyor:** Bütün ölçüm kararlarını tek tabloda topluyor: canlıda olan, geçmeyen, bekleyen.
- **Neden:** Bizde kararlar dağınık: `bot/kural-defteri.json` (170+ kayıt), `bayraklar.json`, `BEKLEYEN.md`, GENIS-OLCUM.md. "Bu kural ölçüldü mü, sonucu ne" sorusu her seferinde aranıyor.
- **Nasıl:**
  - Yeni `bot/karar.mjs`; kaynakları kural-defteri, bayraklar ve yıllık kapı kayıtları.
  - Her kural tek satır: ad, son iki ölçüm (12 ay + 9 yıl), yön, karar, canlı mı.
  - Gün sonunda gist'e `karar.json` yazılır. Sitenin Backtest sekmesinde tek tablo; uygulamada değişiklik yok.
- **Ölçüm:** Gerekmez (rapor). Test: kural-defterindeki her ad tabloda bir kez görünür.
- **Risk:** Yok.

### 3. Meta-etiket + devre kesici gölgesi (`metalabel.mjs`)
- **ABD'de ne yapıyor:**
  - Meta-etiket: ana sinyal AL dediğinde ikinci bir model "bu işlemi al mı" diye karar veriyor; özellikler kural etiketlerinden geliyor.
  - Devre kesici: portföy düşüşü eşiği aşınca yeni girişi gölgede durduruyor.
- **Neden:** Eagle'ın sorunu az isabet (%17–23) ve uzun işlemsiz dönemler. Meta-etiket, AL'leri silmek yerine "hangisi tutar" olasılığına göre sıralar. Gölge etiketlerimiz (st, dag, k15, ut) tam bu modelin girdisi.
- **Nasıl:**
  - Yeni `bot/meta.mjs`. Özellikler: kurulum, rejim (HMM), RSI, u200, z52, momG, ut, k15, geç giriş işareti.
  - Model: basit lojistik regresyon, saf JS, ek kütüphane yok.
  - Eğitim yalnız geçmişte (seçim ≤ 2022), sınama sonrası; 9 yıllık simülatör verisiyle.
  - Önce gölge: aday sıralamasına `_score` ekine bir puan; deney adı META.
- **Ölçüm:** `tools/deney.mjs --sen=META` + 9 yıl yıllık kapı (≥ 6/10).
- **Risk:** Aşırı uyum. Bu yüzden yalnız 6–8 özellik ve kapalı dönem şart.

### 4. Sistem sağlığı (`health.mjs`) + canlı veri denetimi (`liveaudit.mjs`)
- **ABD'de ne yapıyor:** Her süreç son çalışma zamanını yazıyor; bir iş uzun süre susarsa Telegram'a bir kez haber veriyor. Fikirlerin gerçekten anlık veriyle üretildiğini her seans ölçüyor.
- **Neden:** Bizde `tools/live.mjs` bunu yapıyor, ama yalnız sen ya da ben çalıştırınca. "Mesaj gelmedi", "bot çalışıyor mu" soruları bekçi olmadığı için soruluyor. 5 dk dosyası artık grafiklerin kaynağı; bayarsa grafik eskiye düşer.
- **Nasıl:**
  - `bot/run.mjs` her taramada `saglik` alanına tarama, 5 dk, 15 dk, canlı fiyat ve MCP zamanlarını yazar (yalnız çağrı satırı; mantık ayrı `bot/saglik.mjs` modülünde).
  - Seansta bir dosya eşiği aşarsa (5 dk > 20 dk, tarama > 45 dk) Telegram'a acil mesaj, günde en fazla bir kez.
  - Sitede tek satır sağlık durumu.
- **Ölçüm:** Gerekmez. Test: eşik aşımı senaryoları.
- **Risk:** Yanlış alarm; seans dışı ve tatil `gate.mjs` ile susturulur.

### 5. Yayın şifresi (`seal.mjs`)
- **ABD'de ne yapıyor:** Açık gist'e giden panel ve tarama dosyalarını kullanıcının anahtarıyla (GitHub secret `PANEL_KEY`) AES-256-GCM ile şifreliyor; site WebCrypto ile çözüyor.
- **Neden:** Repo ve gist herkese açık. Eagle'ın portföyü, sinyaller ve karne isteyen herkes tarafından okunabiliyor. Bu iş zaten "PANEL_KEY bekliyor" olarak açık.
- **Nasıl:**
  - Anahtarı yalnız sen GitHub Secrets'a eklersin; ben görmem, koda yazılmaz.
  - Bot, yalnız `PANEL_KEY` varsa şifreli kopya yazar; şifresiz dosya geçiş süresince kalır.
  - Uygulama ve site anahtarı bir kez sorar, cihazda saklar.
  - `READ_FAILED` koruması değişmez: şifre çözülemezse durum "boş" sayılmaz.
- **Ölçüm:** Test: şifrele, çöz, birebir aynı; yanlış anahtarla okuma hatası verir, sıfırlama yapmaz.
- **Risk:** Anahtar kaybolursa site veri göremez. Bu yüzden düz dosya 30 gün paralel tutulur.

## Değerli ama ikinci sırada

### 6. Canlı kalibrasyon (`calib.mjs`)
- **Ne:** Araştırmadaki değeri önsel (prior) kabul edip canlı sonuçlar geldikçe güncelliyor.
- **Neden:** Bizde kurulum isabeti Beta(4,4) ile büzülüyor, ama önsel sabit (%50). Önsel 9 yıllık ölçümden gelirse az veride daha doğru lot hesaplanır.
- **Nasıl:** `bot/atif.mjs` `setupStats` önselini `bot/yillik-2017-*.json`'daki kurulum isabetinden alır. Deney adı CAL.
- **Ölçüm:** deney + yıllık kapı.

### 7. Kayıp otopsisi (`otopsi.mjs`)
- **Ne:** Kaybeden işlemi sınıflandırıyor: boşlukla stop, rejim dönüşü, geç giriş, zayıf hacim...
- **Neden:** 9 yılda en büyük çıkış kalemi SL ve BE. Hangi sınıfın çok kaybettirdiği bilinirse sıradaki deney oraya hedeflenir.
- **Nasıl:** `tools/karne.mjs` içine "neden kaybetti" bölümü. Sınıflar: açılış boşluğu (stop açılışta aşıldı), aynı gün stop, rejim savunmaya döndü, geç giriş (gec), soğuma sonrası.
- **Ölçüm:** Gerekmez (rapor).

### 8. Strateji ligi (`league.mjs`)
- **Ne:** Bütün motorları son 90 günün gerçek sonucuyla yan yana koyuyor.
- **Neden:** Eagle, kısa vade AL, model portföy, 52H Zirve 10, VİOP önerisi ayrı yerlerde ölçülüyor. Hangisinin son dönemde çalıştığı tek bakışta görünmüyor.
- **Nasıl:** Yeni `bot/lig.mjs`; kaynaklar Eagle trades, `bildirim-olc` çıktısı, model portföy getirisi. Sitede Backtest altında tablo; Telegram `/lig`.

### 9. Walk-forward kurulum seçimi (`setuplive.mjs`)
- **Ne:** Yalnız eğitim + örneklem dışı testi geçen kurulumları canlıda gönderiyor.
- **Neden:** Bizde kurulumlar (dip, trend, counter, viop) sabit. 9 yılda dip ve counter çoğu yıl kaybettiriyor.
- **Nasıl:** Simülatörde kurulum başına yıllık sonuç (`--yillik` çıktısına kurulum kırılımı). Son 3 yılın en az 2'sinde kaybettiren kurulum gölgeye alınır. Deney adı WFK.
- **Ölçüm:** deney + yıllık kapı.

### 10. Sektör rotasyonu, yumuşak sıralama (`edge.mjs`)
- **Ne:** 11 sektör ETF'inin 3 aylık getirisine göre adayı öne alıyor; sinyal silmiyor.
- **Neden:** Bizde `secStrong` var ama süzgeç gibi çalışıyor. Yumuşak sıralama, aday çokken iyi sektörden olanı seçer.
- **Nasıl:** `runPaper` `_score`'a sektör sırası puanı (`cfg.sekPri`). Deney adı SEK.

### 11. Olay boşluğu (`evx.mjs` pead)
- **Ne:** Olay günü ≥ %4 yukarı açılış ve hacim ≥ 3× sonrası sürüklenme.
- **Neden:** KAP katalizörü ölçümünün veri gerektirmeyen yarısı. Bilanço günü bilinmese de "hacimli boşluk" olayı fiyattan ölçülebilir.
- **Nasıl:** `tools/genis-olc.mjs --olay` modu: boşluk ≥ %4 ve hacim ≥ 3×; 1/5/20 gün; seçim ≤ 2022, sınama sonrası, plasebo.
- **Ölçüm:** olay ölçümü ✓ çıkarsa Eagle önceliği deneyi.

### 12. Orta vade trend (Stage-2) (`hold.mjs`)
- **Ne:** 1–2 ay tutuşlu, oturmuş yükseliş trendindeki hisseler.
- **Neden:** Eagle 5–6 gün tutuyor. 9 yılda R:R ≥ 3 kapalıyken kâr artıyor: uzun tutuşun potansiyeli var.
- **Nasıl:** Ayrı model portföy olarak (`portfoy-modelleri`), Eagle'a dokunmadan. Kural: fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor. 9 yıl ölçüm.

### 13. Makro rejim (`rejim2.mjs`)
- **Ne:** Anahtarsız makro veriyle rejim.
- **Neden:** BIST'te kur (USDTRY), TR 2 yıllık faiz ve CDS rejimi belirliyor; şu an yalnız XU100 ve HMM'ye bakıyoruz.
- **Nasıl:** Mevcut kaynaklar (Yahoo USDTRY=X, CNBC TR02Y) ile `marketContext`'e `makro` alanı; önce olay ölçümü (kur şoku sonrası 20 gün).

## Alınmaması önerilenler
- **Bilanço straddle (`earnings.mjs`), opsiyon akışı, GEX:** BIST'te likit opsiyon yok.
- **Fama-French (`ff.mjs`):** BIST için güvenilir faktör verisi yok. Alfa ölçümü yerine XU100'e göre fark kullanıyoruz.
- **1 dk çıkış izleme (`exits.mjs`):** 1 dk veri yok; Eagle kapanışa yakın işlem yapıyor.

## Sıra önerisi
1 → 2 → 4 (bilgi/güvenlik, trade'i değiştirmez, hızlı) → 5 (senin `PANEL_KEY` eklemen gerekir) → 7 → 3 ve 9 (deney) → 11 → 6, 10, 12, 13.
