# Kırılım–Retest ve Swing/Zirve Koruma: uyarlama önerileri (2026-12-12, uygulanmadı, onayını bekliyor)

## Önce gerçekler
- **Bu repo yalnız BIST.** ABD tarafı abd-bot'ta (salt okunur), kripto hiç yok. ABD/kripto kısmı ayrı oturum işi.
- **Kanıt eşiği aynı kalır.** Yeni kural ancak deney ✓ (üç dönem, plasebo, BH düzeltmesi, iki ölçüm, kapalı dönem) sonrası ve senin onayınla canlıya girer. Parametreler promptta yazan değerlerle baştan sabitlenir; sonuca bakıp ayar yapılmaz (aşırı uyum koruması).
- **Piyasa şu an düşüşte.** XU100 10.776, 200 gün ortalaması 13.255'in %19 altında. Kırılım kurulumu şu an az çıkar; ölçümü geçmiş veriyle yapacağız.
- **Kod düzeni:** run.mjs büyümesi durduruldu. İki yeni modül olur: `bot/kirilim.mjs` ve `bot/swing.mjs` (saf fonksiyonlar). run.mjs'e yalnız çağrı satırı eklenir.

## Elimizde zaten olanlar ve ölçüm sonuçları

| Promptta istenen | Botta karşılığı | Ölçüm |
|---|---|---|
| Boyun çizgisi kırılımı | RSI uyumsuzluk + boyun (`divFlags`) | Pozitif + boyun: 3 günde ≈ 0 (karışık) |
| Kama/üçgen kırılımı | Elliott üçgen (TRI) | 5 yılda karışık |
| 200 WMA geri kazanım | 200 HMA durumu (AL / KIRILIM / SAT / İZLE) | Yalnız bilgi, Eagle Trader'da ölçülmedi |
| Retest benzeri geri çekilme | MA20 limit alımı | Geriye dönük: belirsiz |
| Zirve yakınlığı / lider | 52H Zirve 10 · S52 | ✓ kenar (yıllık +%36,2) · ✓ küçük (+0,09R) |
| Min 1:3 R:Ö | RR3 | Canlıda |
| Aşırı uzama engeli | UZ5 / UZ8 (MA20'den uzaklık) · geç giriş (RSI ≥ 63) | UZ ✗ · geç giriş süzgeci işe yarıyor (kaldırınca ✗) |
| Başabaş stop | BE1 / BE0 / BC | ✗ |
| İz süren çıkış | Supertrend çıkışı (ST) | ✗ |
| 5/15 dk kırılım tetiği | ORB / TTM (gün içi) | ✓ simülatörde (14 Aralık'ta sana soracaktım) · KP (kapanışta giriş) canlıda |
| Momentum / RS liderliği | Momentum 12-1 faktörü | **Ters:** ilk 10 yıllık −%21 (BIST'te dönüş etkisi) |

## A. Kırılım → Retest → Destek dönüşümü (`bot/kirilim.mjs`)

**Uyarlanır:**
1. **Yatay direnç bölgesi.**
   - Son 120 günde en az 2–3 onaylı tepe (pivot sağda 3 mum, geleceği görmez) aynı ±0,5 ATR bandındaysa bölge sayılır.
   - Bölge bandı ATR'ye göre çizilir, sabit % ile değil: BIST hisselerinin oynaklığı çok farklı.
2. **Düşen trend çizgisi ve kama.** Son 2–3 alçalan tepeden çizgi geçirilir, sıkışma ATR'nin düşüşüyle ölçülür. Parametresi çok olduğu için ayrı ölçülür ve en son eklenir.
3. **200 HMA geri kazanımı.**
   - Bu hazır: aynı hesap var, yalnız Eagle Trader kurulumu olarak hiç ölçülmedi.
   - En ucuz ve ilk yapılacak iş.
4. **Durum makinesi** (hisse başına, günlük kapanışla):
   - **KIRILIM:** bölgenin üstünde 2 ardışık kapanış ya da %1,5+ taşma, ve kırılım günü TL hacmi 20 gün ortalamasının 1,5 katı.
   - **RETEST:** 10 gün içinde fiyat bölgenin ±%1,5 bandına düşük hacimle geri gelir.
   - **ONAY (giriş):** retest bandından yeşil kapanış ve önceki mum tepesinin aşılması. Giriş kapanışta olur (KP canlıdaki gibi).
   - **BAŞARISIZ:** bölge altında 2 ardışık kapanış. Kurulum silinir; açık pozisyon stopla kapanır.
   - **Konsolidasyon modu** (retest yapmadan, kırılım üstünde dar bant): ayrı senaryo olarak ölçülür.
5. **Stop:** retest dibinin 0,5 ATR altı. Promptun %1,5–2,5 önerisi BIST'te gürültüye takılır (ölçümde ikisi de denenir).
6. **Hedef:**
   - Ölçülen hareket: formasyon yüksekliği kırılım noktasına eklenir.
   - Hedef RR3'ü sağlamıyorsa giriş yok.
   - Fib 1,272 / 1,618 kademeli satış: motor bugün kısmi satış yapmıyor. B bölümündeki kademeli çıkışla birlikte ölçülür.
7. **Fibonacci ve kesişim (confluence) skoru:**
   - Son büyük yükselişin 0,382 / 0,5 / 0,618 / 0,786 seviyeleri.
   - Skor, ±1 ATR içinde çakışan seviye sayısıdır: yatay bölge, fib seviyesi, 200 HMA ya da 50/200 EMA.
   - Yalnız sıralama puanı olarak ölçülür. Plasebo: aynı sayıda rastgele seviye.

**Uyarlanmaz / dikkat:**
- Kripto ve ABD bu repoda yok.
- BIST'te ±%10 tavan/taban ve açılış boşlukları var. Retest çoğu zaman gelmez (güçlü kırılım tavana gider), bu yüzden işlem sayısı az olur. Ölçüm bunu da sayar: kaç kırılımın retest yaptığı.

## B. Swing + Zirve/Aşırı Uzama Koruması (`bot/swing.mjs`)

**Uyarlanır:**
1. **Endeks kapısı (XU100 EMA 8/21/50):**
   - Bugünkü rejim: XU100 200 gün ortalaması + genişlik → savunma.
   - EMA 21/50 kapısı dönüşleri çok daha erken yakalar. Düşüş sonrası Eagle Trader'ın daha erken işleme dönmesini sağlayabilir; şu an 19 gündür işlem yok.
   - **Kararsız (CHOPPY):** son 20 günde fiyat EMA21'i 4+ kez kesmişse yarım boyut.
   - Bugünkü rejimle yan yana deney.
2. **ADR% süzgeci (20 gün ort. günlük aralık > %2):** kolay, veri var. BIST hisselerinin çoğu zaten %2'nin üstünde; etkisi küçük olabilir, ölçülür.
3. **Fiyat > EMA21 ve EMA50:** kolay. Dip kurulumunu kapatır (dip tanımı gereği altta), bu yüzden yalnız dip dışı kurulumlara uygulanır.
4. **RS puanı 1–99 (IBD formülü: son çeyrek %40, önceki üç çeyrek %20'şer), evrende yüzdelik:**
   - Kolay. Ama BIST'te 12 aylık momentum ters çalıştı (ilk 10 yıllık −%21). 52H zirve yakınlığı ise ✓.
   - **Öneri:** RS ≥ 80'i süzgeç değil önce deney olarak ölç. Beklentim zayıf; 52H yakınlığı daha güçlü aday.
5. **Sektör gücü:** sektör endeksleri var (sectors.json), sektör RS yüzdeliği hesaplanır, sıralama puanı olarak ölçülür.
6. **50 SMA'dan ATR katı ≥ 7 → yeni giriş yok + açık pozisyona "zirve uyarısı":**
   - UZ5/UZ8 (yüzde uzaklık) ✗ çıktı ama bu farklı: ATR'ye göre ve çok daha uç (7 ATR).
   - İki eşik denenir (5, 7). Açık pozisyon uyarısı önce yalnız bildirim olur (bilgi).
7. **Gün dibine uzaklık (LOD) > %50 → girme:**
   - **Dikkat:** girişler artık kapanışta (KP). Kapanışta gün dibinden uzak olmak "güçlü kapanış" demek ve geriye dönük ölçümde en iyi kaynak bu (+0,40R).
   - Kural BIST'te ters çalışabilir. Ayrı ölçülür, beklentim olumsuz.
8. **5/15 dk trend çizgisi üstü ilk kapanışta giriş:**
   - ORB/TTM ile aynı aile, gün içi simülatör hazır.
   - Yahoo 15 dk verisi 60 gün, bu yüzden örnek kısa.
   - A'daki kırılım kurulumuna ikinci giriş yolu olarak eklenir.
9. **Çıkış:**
   - **Stop:** `min(giriş günü dibi, önceki gün dibi)` ile ADR/ATR stopundan güvenli olanı. Bugünkü 2 ATR stopla karşılaştırılır.
   - **%25 + %25 kademeli satış ve başabaş:** motorun lot bölme desteği gerekir (yeni modül). Başabaş tek başına ✗ çıktı; kademeli satışla birlikte bir kez ölçülür.
   - **Kalan %50'de EMA8 (agresif) ya da EMA21 (trend) günlük kapanış altı çıkış:** iki ayrı senaryo. Supertrend çıkışı ✗ çıkmıştı, beklenti temkinli.

**Uyarlanmaz:**
- **Halka açıklık oranı ve piyasa değeri ≥ 300M$:** anahtarsız güvenilir kaynak yok (KAP/Fintables otomatiği engelliyor, Borsa MCP kapalı). Yerine likidite: TL hacmi ilk 200 (zaten var).
- **Seans dışı stop:** BIST'te seans dışı işlem yok. Açılış boşluğu riski stopun açılışta tetiklenmesiyle zaten modelli.

## Önerdiğim sıra (her adım ölçülür; ✓ olmayan canlıya girmez)
1. **200 HMA geri kazanım kurulumu:** hazır hesap, Eagle Trader deneyi. 1 gün.
2. **Kırılım olay ölçümü** (`tools/kirilim-olc.mjs`). Üç giriş yolu karşılaştırılır: kırılım günü, retest onayı, konsolidasyon kırılımı. Başarısız kırılım oranı, R dağılımı, 3 dönem, plasebo.
   - 2 yıllık önbellek veriyle hemen yapılabilir.
   - 5 yıl için bir kez veri çekmek gerekir: söz vermen lazım ("veri çek").
3. **Swing süzgeçleri, ayrı ayrı deney:** EMA kapısı · ATR katı (5/7) · ADR · RS≥80 · LOD.
   - Tek tek ölçülür, sinyal değiştiren senaryolar tek başına koşar.
   - BH düzeltmesi ~10 deneme üzerinden.
4. **Çıkış yöneticisi:** kademeli %25+%25 + EMA8/EMA21 iz süren. Lot bölme modülü gerekir, en büyük kod işi bu.
5. **Arayüz (yalnız bilgi, ölçüm beklemez):**
   - Hisse grafiğinde direnç bölgesi ve 200 HMA kesikli çizgi.
   - Hisse kartında "Kırılım durumu: KIRILIM / RETEST / ONAY / BAŞARISIZ" satırı, "ölçülmedi" etiketiyle.

**Testler (her modülle):**
- Sahte kırılım → BAŞARISIZ
- Kırılım → retest → onay
- 200 HMA geri kazanım
- Fib kesişim skoru
- EMA kapısı geçişleri
- RS < 80 eleme
- ATR katı ≥ 7 engeli
- LOD > %50 engeli
- 15 dk kapanış tetiği
- ADR stopu
- %25+%25 başabaş
- EMA8/EMA21 kapanış çıkışı
