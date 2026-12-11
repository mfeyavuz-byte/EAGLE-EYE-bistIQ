# Öneriler · 2026-12-11 (bugünkü ölçümlerden)

Her madde bu haftanın bir bulgusundan çıktı. Hiçbiri canlı kuralı kendi başına değiştirmez: önce ölçülür, karar sende. Önceki listeler: `ONERILER-2026-12-10.md`, git geçmişi.

## En iyi 5

1. **Geç giriş süzgecini (RSI ≥ 63) yeni tabanda ölç** · Motor
   - **Neden:**
     - THYAO 10:41'de AL oldu. 12:45'te süzgece takıldı. Gün +%5,8 kapandı.
     - Limit giriş deneyinde kaçıp giden hisseler kazananlar çıktı (LG −153₺/poz). Bu süzgeç de aynı hisseleri eliyor olabilir.
     - Süzgeç 2026 ortasında yalnız sinyal isabetiyle (%42 ↔ %34) ölçüldü. Portföy düzeyinde ve PIT tabanında hiç ölçülmedi.
   - **Nasıl:** simülatöre GG0 (süzgeç kapalı) ve GG70 (eşik 70) senaryoları, `deney --sen=GG0,GG70`. Canlı ayar değişmez.
2. **RR3 için ikinci ölçüm** · Motor
   - **Neden:** kararlılık şartı iki ölçüm istiyor. RR3 canlıda ama tek ölçümle duruyor.
   - **Nasıl:** `deney --sen=RR3` başka pencere ya da tohumla. Tutmazsa geri alma kuralı zaten var.
3. **"Geç kaldı, kovalama" etiketinin karnesi** · Bot
   - **Neden:** yapışkan AL bugün devreye girdi. Etiketin haklı olup olmadığı ölçülmeli.
   - **Nasıl:** `st.alIlk` kayıtlarından etikete göre kapanış ve ertesi gün getirisi, `bildirim-olc`'a yeni satır. 20 iş günü sonra okunur.
4. **Boşluk dolumu adayları bilgi kartı** · Site
   - **Neden:** hisse düzeyinde kenar ölçüldü: +%0,94/işlem, 3 dönem ✓, plasebo %100. Portföy motorunda tabanı geçmedi, ama elle işlem yapan biri için anlamlı.
   - **Nasıl:** zaten ölçülmüş. Yalnız bilgi katmanı olur, Eagle Trader işlem açmaz. Açılışta −%2…−9,5 boşluklu, trendde, hacimli hisseler listelenir.
5. **Açılışta AL↔SAT dönme sayacı** · Bot
   - **Neden:** ARMGD yarım gün mumu yüzünden 10:00–10:30 arasında 4 kez yön değiştirdi.
   - **Nasıl:** önce yalnız say. Hangi saatte ve kaç kez döndüğü `bildirim-olc` çıktısına eklenir. Gürültü büyükse ilk yarım saate 2 tarama teyidi ölçülür. Eagle Trader etkilenmez.

## Diğerleri

### Uygulama
- **1G grafiğinde önceki kapanış çizgisi**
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
- **Hassas kilidi istek açılırken söyle**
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
