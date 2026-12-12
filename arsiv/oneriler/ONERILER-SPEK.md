# Çoklu piyasa (ABD + BIST) swing / gün içi spesifikasyonu → BIST uyarlaması (2026-12-12)

Bu dosya yalnız öneri. Hiçbir canlı kural değişmedi.
- Ölçüm: `node tools/spek-olc.mjs` → `bot/spek-olc.json`.
- Kapsam: 2 yıllık önbellek, 438 hisse, 3 dönem, plasebo (500 tekrar).
- Giriş olay günü kapanışında (canlıdaki KP ile aynı). %0,2 maliyet düşülmüş.
- **Fark:** olay sonrası 10 günlük getiri − aynı dönemde rastgele bir günün 10 günlük getirisi. İki getiri de XU100'e göre fazla getiri. Evrenin ortalaması zaten XU100 gerisinde (küçük hisseler + maliyet), bu yüzden asıl ölçü bu fark.
- ABD kısmı bu repoda yok; abd-bot salt okunur, orası ayrı iş.

## 1. Ölçüm tablosu

| Spesifikasyon kuralı | n | 10g fark | Dönem farkı (1 · 2 · 3) | Plasebo | Karar |
|---|---|---|---|---|---|
| BIST gün içi momentum: +%2…7,5 ve hacim ≥ 2× | 5245 | −0,36 | −0,45 · −1,17 · +0,29 | %0 | ≈ kaçın |
| Günlük ≥ +%7,5 (spesifikasyon: girme) | 6347 | +1,14 | +2,82 · +0,31 · +0,44 | %100 | ✓ ters |
| ↳ +%7,5…9,5 (kapanışta dolabilir) | 1681 | +0,41 | +0,46 · −0,51 · +0,81 | %88 | ≈ |
| ↳ ≥ +%9,5 tavan (kapanışta çoğu zaman dolmaz) | 4531 | +1,50 | +3,96 · +0,67 · +0,35 | %100 | ✓ ama alınamaz |
| Heikin-Ashi yeşile döndü + MACD yukarı kesti | 2112 | +0,09 | −0,70 · +0,52 · −0,13 | %65 | ≈ (kenar yok) |
| UT Bot AL (1, 10, HA) | 8347 | +0,25 | −0,08 · +0,13 · +0,26 | %88 | ≈ |
| EMA bulutu yeşile döndü (8 > 21) | 4013 | 0,00 | −0,04 · −0,54 · +0,26 | %44 | ≈ (fark sıfır, kenar yok) |
| Hisse 200 EMA'yı yukarı geri aldı | 2319 | +0,32 | − · −0,56 · +0,96 | %96 | ≈ (dönemler ters) |
| Hisse 200 EMA altında (5 günde bir örnek) | 13434 | −0,55 | − · −0,75 · −0,59 | %0 | ≈ kaçın (2 dönem) |

**Okuma:**
- Spesifikasyonun giriş tetikleyicilerinin hiçbiri (HA + MACD, UT Bot, EMA bulutu, 200 EMA geri kazanımı) BIST'te kanıtlı kenar vermedi (EMA bulutu farkı sıfır).
- İşe yarayan iki şey kaçınma tarafında:
  - Hisse **200 EMA altındayken** girmemek.
  - **Hacimli momentum gününün kapanışında** girmemek.
- **Tavan kilidi** kuralı veride ters çıktı. Güçlü günün ardından fiyat sürüyor. Fark yalnız gerçek tavanda büyük, orada da kapanışta mal bulunmuyor.

## 2. Trade motorumuzla çelişen kurallar

1. **Hisse 200 EMA altında yeni alım yok** (spesifikasyon 2.5).
   - **Çelişki:** Bizde düşüş/savunma rejiminde yalnız **dip** kurulumu açılıyor. Dip kurulumu çoğu zaman 200 günlüğün altında alıyor. Kural ile motor doğrudan çatışıyor.
   - **Veri:** 200 EMA altı her iki dönemde de rastgele günden kötü (−0,55, plasebo %0). Bu bulgu, BMN ✗ ile SAV0 ✓ ölçümleriyle de uyumlu: savunmada yeni giriş açmamak tabana göre iyiydi.
   - **Öneri:** deney **E200** iki varyantla:
     - (a) Dip dışı kurulumlarda kapanış 200 EMA altındaysa giriş yok.
     - (b) Dip dahil.
   - En yüksek beklentili madde bu.
2. **Tavan kilidi** (günlük ≥ +%7,5 ise alım yok).
   - Bizde yok. Benzer işi RSI ≥ 63 geç giriş süzgeci yapıyor (GG ölçümü: kalıyor).
   - Veri bu kilidi desteklemiyor (≈ / ✓ ters).
   - **Öneri:** ekleme. Bilinçli ret, çünkü kazancı kısardı.
3. **Başabaş** ("kâra geçince stop girişe").
   - Bizde +%2'de, kademeli çıkış deneyinde (KAD8/KAD21) +%5,5'te.
   - BIST gün içi gürültüsünde erken başabaş, kazananı erken keser.
   - **Öneri:** deney **BE1** (+%1). Tahminim ✗. Ölçmeden değiştirme.
4. **1 dk + 5 dk gün içi icra.**
   - Altyapı izin vermiyor:
     - Yahoo verisi 15 dk gecikmeli.
     - Bot 15–30 dk'da bir çalışıyor.
   - Canlıdaki KP kuralı yeni pozisyonu 17:30 sonrasına bağlıyor (ölçülmüş).
   - **Öneri:** uygulanmaz. Bilgi amaçlı da gösterilmez.
5. **Komisyon şartı** (beklenen hareket ≥ 3–4 × maliyet).
   - Senin kuralın "komisyon yok".
   - Spread ve kayma `costPct` ile zaten var.
   - 2 ATR stop × R:R 3 hedefi, maliyetin 15–30 katı hareket demek. Şart kendiliğinden sağlanıyor, değişiklik gerekmez.
6. **Açığa satış / LONG_ONLY.** Eagle Trader yalnız alım, VİOP defteri ayrı. Uyumlu.
7. **Açılış volatilite süzgeci** (ilk 5–15 dk).
   - KP girişleri 17:30 sonrasında, açılışa zaten girilmiyor.
   - ORB 2026-12-07'de ✓ ölçüldü, 14 Aralık haftası sorusu duruyor.
8. **Aşırı işlem / yatay piyasa kilidi.**
   - Bizde zaten var:
     - Günlük −%3 zarar freni.
     - Soğuma.
     - En çok 5 (savunmada 2) pozisyon.
     - KP ile günde tek giriş penceresi.
   - "Kâr sonrası kilit" anlamsız kalıyor.
   - Yatay rejim için EK2 (XU100 EMA21/50 kararsız → savunma) deneyi çalışıyor.
9. **Heikin-Ashi ile trend, gerçek OHLC ile emir.** Bizde her şey gerçek OHLC. Çelişki yok, HA eklemenin de kanıtı yok.

## 3. Öneriler (sırayla, her biri ölçülür; ✓ olmayan canlıya girmez)

| # | Ne | Neden | Nasıl ölçülür |
|---|---|---|---|
| 1 | **E200** deneyi: kapanış 200 EMA altındaysa giriş yok (a: dip hariç, b: dip dahil) | Spesifikasyonun tek tutarlı kaçınma kuralı. Motorla çelişiyor, kazancı artırma ihtimali en yüksek | `deney --sen=E200,E200D` + ikinci ölçüm (kararlılık) |
| 2 | **MOMK** deneyi: aday günü +%2…7,5 ve hacim ≥ 2× ise o kapanışta girme | Hacimli momentum günü kapanışı 2 dönemde rastgele günden kötü (plasebo %0) | `deney --sen=MOMK` |
| 3 | **UT Bot gölge etiketi** (1, 10, HA): işlemlere yalnız etiket yazılır | ≈ (+0,25, plasebo %88). Kural olmaz, 20 + 20 sonuçta karar verilir | `bot/etiket.mjs` ETIKET satırı |
| 4 | **BE1** deneyi: başabaş +%1 | Spesifikasyon erken başabaş istiyor, bizde +%2 | `deney --sen=BE1` |
| 5 | **Fiyat adımı** (BIST tick): stop, hedef ve limit seviyeleri adıma yuvarlanır (stop ve limit aşağı) | Kağıt hesap gerçekte verilemeyen fiyattan dolmasın. Küçük ama doğruluk işi | Test: 19,99 / 49,98 / 99,95 / 249,9 / 499,75 kademeleri |
| 6 | **KAP katalizörü** olay ölçümü (bilanço, ihale, yeni iş ilanı) | Spesifikasyon katalizör şartı koyuyor. Bizde yalnız haber başlığı ve MCP bilanço süzgeci var | Önce veri kaynağı: KAP erişimi denenir. Toplu çekim yalnız senin "veri çek" sözünle |

**Önermediklerim:**
- 1 dk / 5 dk icra (altyapı).
- HA + MACD ve EMA bulutu girişleri (kenar yok).
- Tavan kilidi (veri ters).
- Kaldıraç (Eagle spot hesap).

## 4. Önceki listelerden yapılmayanlar (2026-12-12)

**Ölçüm / karar bekleyen:**
- RR3 ikinci ölçüm (kararlılık için).
- RS0 göreli güç deneyi.
- FAİZ KAPISI ikinci ölçüm.
- **Bugün hatırlatma:** ORB + TTM düzeltilmiş tanımla yeniden ölçüm.
- 14 Aralık haftası: ORB / TTM "ekleyelim mi" sorusu.
- MACD histogram zayıflama çıkışı.
- Slow Stoch(12,3) dip teyidi.
- SMA200 eğimi yatay rejim etiketi.
- Walk-forward (kayan pencere) ölçüm.

**Süreyle okunacak:**
- "Geç kaldı" etiket karnesi (~20 iş günü).
- Dönme sayacı (~10 iş günü).
- Teslim karnesi (2026-12-25).
- Canlı ↔ simülatör uzlaştırma (2027-01-05).

**Senin işin / onayın:**
- Yayın şifresi için PANEL_KEY secret'ı.
- CI önbelleği onayı.
- MCP'yi Mac'ten besleme.

**Altyapı:**
- 2027 tatil takvimi doğrulaması (borsaistanbul.com otomatik erişimi engelliyor).
- `node --test` çatısı.
- `histDue` geçmiş dosya bekçisi.
- Uyum puanı canlıda.

**Kırılım / swing** (`arsiv/oneriler/ONERILER-KIRILIM-SWING.md`): kod ve olay ölçümü bitti. Eagle Trader deneyleri çalışıyor, sonuç o dosyaya yazılacak.
