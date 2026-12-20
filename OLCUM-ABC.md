# Elliott ABC ölçümü · ön kayıt · 2026-12-20 · sonuç GÖRÜLMEDEN yazıldı
Soru: yükselen trendde ABC düzeltmesi bitince almak, XU100'den iyi getiri veriyor mu? Yalnız ölçüm: canlı mesaj, sinyal ve işlem değişmez.

## İki tanım
- **BIST:** canlı botun kendi kodu (`bot/analiz.mjs` `paCore`): %10 zigzag, B dalgası A'nın %38,2–78,6'sı, fiyat ve MA50 yükselen trendde, B tepesi bugün kırıldı. Aynı gün dip/tuzak uyarısı varsa (çakışma) sayılmaz, çakışanlar ayrı bilgi satırıdır.
- **ABD:** abd-bot `bot/ta.mjs` ABC CALL: 2 ATR zigzag, A en az 3 ATR, C = A'nın 0,618–1,618 katı, B = %38,2–88,6, A öncesi EMA20 > EMA50. Giriş C dibinin teyit günü.

## Ölçüm
- Veri 2017-01 → önbelleğin son günü. Evren: her hafta, önceki günlerin 20 günlük TL hacmiyle ilk 200 hisse.
- Giriş olay günü kapanışı. 5, 10 ve 20 işlem günü sonra XU100'e göre fazla getiri, %0,2 maliyet düşülür. Aynı hissede 10 işlem günü içindeki ikinci olay sayılmaz.
- Stop/hedef: tanımın kendi seviyeleri, en çok 20 gün. Aynı gün ikisi de görülürse stop sayılır; boşlukla geçilirse açılış fiyatı.
- Olaydan 5 gün önce ile 20 gün sonrası arasında günlük %25'ten büyük hareket varsa kayıt veri hatası sayılır, çıkarılır (rastgele havuzda da aynı).
- Plasebo: olay günleri dönem içinde topluca kaydırılır, o günün evreninden rastgele hisse alınır (1.000 tekrar). Aynı güne yığılan olaylar yığılı kalır.

## Geçme şartı (karar 10 gün, hepsi birden)
1. En az 100 olay ve her dönemde en az 20. Yoksa "ölçülemedi" = geçmez.
2. Üç dönemin üçünde de ortalama fazla getiri > 0.
3. Plasebo ≥ %95 ve iki tanım birlikte denendiği için BH düzeltmesinden sonra da p ≤ 0,05.

5 ve 20 gün, stop/hedef, yıllar, "aynı gün yükselen trenddeki hisselere göre fark" ve "ertesi açılışta giriş" bilgidir, kararı değiştirmez.
Eşik sonuçtan sonra değişirse yeni deneme sayılır. Canlıda bir şey yalnız kullanıcı onayıyla değişir.

## Bilinen sınırlar
- BIST tanımı 2021-06 → 2026-11 verisiyle seçildi (o ölçüm: 10 gün +%1,26). Temiz sınav 2017 → 2021-05 arasıdır; ayrı satırda gösterilir.
- Evren bugün işlem gören hisseler: borsadan çıkanlar yok, sonuç biraz iyimser.
- ABD'deki opsiyon sonucuyla kıyaslanmaz: burada hisse getirisi ölçülür.

## SONUÇ · 2026-12-20 · koşu 50653842849 (`bot/deney-ci/olay-OLAYF-20261220-1701.txt`)
Veri 2017-01-02 → 2026-12-11. Fazla getiri XU100'e göre, maliyet düşülmüş, 10 gün.

| Tanım | Karar | Olay | 10 gün | Dönemler | Plasebo | p |
|---|---|---|---|---|---|---|
| BIST | geçmedi (kıl payı) | 616 | +%0,66 | +1,29 / +0,92 / +0,10 | %95,9 | 0,042 |
| ABD | geçmedi | 2.076 | −%0,06 | +1,98 / −0,37 / −1,53 | %60,2 | 0,399 |

- BIST tanımı olay sayısı, üç dönem ve plasebo şartlarını geçti; BH düzeltmesini geçmedi (iki denemede en küçük p için sınır 0,025).
- BIST tanımı 2021-06 öncesi +%1,83 (211 olay), sonrası +%0,05 (405 olay). Canlı mesajdaki "10g +%1.3" ve "son 2 yıl +%2.5" bu evrende doğrulanmadı (2025 −%0,02, 2026 +%1,03).
- Medyan −%1,36, isabet %45: ortalamayı az sayıda büyük kazanç taşıyor. 2020 tek başına +%6,79.
- Stop/hedef +%2,37, +0,29R (615 işlem): endekse göre değil, ham getiri. Rastgele girişle kıyaslanmadı, kanıt sayılmaz.
- "Ertesi açılış" satırında endeks olay günü kapanışından başlar, hisse ertesi açılıştan: fark biraz aleyhe ölçülür.
