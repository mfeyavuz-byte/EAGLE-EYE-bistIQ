# Geniş ölçüm tam tablo (otomatik, tools/genis-olc.mjs · 2026-12-12)

566 hisse · 2017-01-02 → 2026-09-11 (sonrası kapalı) · evren her hafta TL hacmiyle ilk 200 · fark = olay − aynı yıl rastgele gün (XU100'e göre, %0,2 maliyet, puan) · seçim ≤ 2022-12-31, sınama sonrası.
Karar: ✓ seçim ve sınama +, yılların ≥ %70'i +, plasebo ≥ %95 · ✓ kaçın tersi · ≈ iki dönem aynı yön, şart eksik · ✗ dönemler ters.

## 1g

| Kural | Seçim | Sınama | Yıl + | Plasebo (bağımsız) | Küme bootstrap (blok) | Karar | Kümeli karar |
|---|---|---|---|---|---|---|---|
| ↳ gün yükselişle kapandı | +0,29 (273) | +0,53 (125) | %71 | %97 | %84 (107) | ✓ | ≈ (küme) |
| Stage-2 trende yeni giriş | −0,03 (3521) | +0,18 (2903) | %50 | %100 | %99 (805) | ✗ | ✗ |
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | +0,03 (16000) | +0,10 (9912) | %80 | %100 | %98 (894) | ✓ | ✓ |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | −0,68 (706) | −0,58 (367) | %11 | %0 | %3 (278) | ✓ kaçın | ✓ kaçın |
| ↳ SMA200 üstünde | −0,70 (544) | −0,98 (270) | %0 | %0 | %1 (214) | ✓ kaçın | ✓ kaçın |
| ↳ gün düşüşle kapandı (boşluk satıldı) | −1,65 (359) | −1,35 (229) | %13 | %0 | %0 (197) | ✓ kaçın | ✓ kaçın |

## 5g

| Kural | Seçim | Sınama | Yıl + | Plasebo (bağımsız) | Küme bootstrap (blok) | Karar | Kümeli karar |
|---|---|---|---|---|---|---|---|
| ↳ gün yükselişle kapandı | −0,38 (268) | +1,38 (124) | %43 | %98 | %81 (79) | ✗ | ✗ |
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | +0,32 (15814) | +0,30 (9879) | %100 | %100 | %97 (184) | ✓ | ✓ |
| Stage-2 trende yeni giriş | −0,16 (3466) | +0,12 (2891) | %60 | %81 | %72 (184) | ✗ | ✗ |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | −1,13 (691) | −1,35 (361) | %11 | %0 | %5 (141) | ✓ kaçın | ✓ kaçın |
| ↳ SMA200 üstünde | −0,62 (533) | −2,05 (265) | %11 | %0 | %1 (120) | ✓ kaçın | ✓ kaçın |
| ↳ gün düşüşle kapandı (boşluk satıldı) | −1,98 (350) | −2,98 (224) | %0 | %0 | %0 (118) | ✓ kaçın | ✓ kaçın |

## 20g

| Kural | Seçim | Sınama | Yıl + | Plasebo (bağımsız) | Küme bootstrap (blok) | Karar | Kümeli karar |
|---|---|---|---|---|---|---|---|
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | +0,91 (15817) | +1,06 (9728) | %80 | %100 | %98 (46) | ✓ | ✓ |
| Stage-2 trende yeni giriş | +0,24 (3455) | −0,69 (2845) | %30 | %1 | %13 (45) | ✗ | ✗ |
| ↳ gün yükselişle kapandı | +2,63 (262) | −0,88 (119) | %43 | %27 | %31 (39) | ✗ | ✗ |
| ↳ SMA200 üstünde | +1,34 (531) | −3,07 (256) | %33 | %0 | %0 (46) | ✗ | ✗ |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | +0,37 (684) | −3,50 (351) | %11 | %0 | %1 (46) | ✗ | ✗ |
| ↳ gün düşüşle kapandı (boşluk satıldı) | −1,89 (351) | −4,84 (219) | %14 | %0 | %0 (44) | ✓ kaçın | ✓ kaçın |

## 60g

| Kural | Seçim | Sınama | Yıl + | Plasebo (bağımsız) | Küme bootstrap (blok) | Karar | Kümeli karar |
|---|---|---|---|---|---|---|---|
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | +1,59 (15590) | +1,96 (9323) | %70 | %100 | %88 (15) | ✓ | ≈ (küme) |
| Stage-2 trende yeni giriş | +1,59 (3459) | −0,68 (2700) | %50 | %14 | %33 (15) | ✗ | ✗ |
| ↳ gün yükselişle kapandı | +4,31 (260) | −0,71 (113) | %43 | %41 | %39 (14) | ✗ | ✗ |
| ↳ SMA200 üstünde | +3,73 (520) | −3,96 (248) | %38 | %3 | %19 (15) | ✗ | ✗ |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | +1,50 (677) | −5,28 (340) | %22 | %0 | %8 (15) | ✗ | ✗ |
| ↳ gün düşüşle kapandı (boşluk satıldı) | −2,43 (344) | −7,26 (215) | %14 | %0 | %2 (15) | ✓ kaçın | ✓ kaçın |

## 2018 ayı (tepe → dip) (2018-01-29 → 2018-08-16, XU100 %-27,9)

| Kural | 20g fark (n) | 60g fark |
|---|---|---|
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | +0,04 (828) | −1,16 |
| Stage-2 trende yeni giriş | −0,68 (280) | +0,52 |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | −6,21 (73) | −8,17 |
| ↳ gün düşüşle kapandı (boşluk satıldı) | −6,64 (32) | −6,61 |
| ↳ gün yükselişle kapandı | −8,11 (29) | −12,69 |
| ↳ SMA200 üstünde | −9,52 (32) | −7,83 |

## 2018 dip sonrası dönüş (2018-08-02 → 2018-11-16, XU100 %-1)

| Kural | 20g fark (n) | 60g fark |
|---|---|---|
| Olay boşluğu ≥ %4 + hacim ≥ 3× | +8,70 (47) | +3,88 |
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | −0,70 (197) | −14,05 |
| Stage-2 trende yeni giriş | −0,75 (72) | −15,08 |

## 2020 dip sonrası dönüş (2020-03-09 → 2020-06-22, XU100 %11,3)

| Kural | 20g fark (n) | 60g fark |
|---|---|---|
| Stage-2 trende yeni giriş | +2,80 (184) | +4,70 |
| ↳ gün yükselişle kapandı | −0,10 (34) | +34,19 |
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | −0,32 (584) | −0,55 |
| ↳ SMA200 üstünde | −3,00 (73) | +34,06 |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | −3,47 (88) | +27,28 |
| ↳ gün düşüşle kapandı (boşluk satıldı) | −6,10 (41) | +13,87 |

## 2022 boğası (2022-01-03 → 2022-12-30, XU100 %185,9)

| Kural | 20g fark (n) | 60g fark |
|---|---|---|
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | +1,13 (5067) | +2,22 |
| Stage-2 trende yeni giriş | +0,94 (779) | +2,49 |
| ↳ gün yükselişle kapandı | −1,41 (31) | −0,52 |
| ↳ SMA200 üstünde | −2,13 (60) | −1,41 |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | −2,98 (63) | −2,30 |
| ↳ gün düşüşle kapandı (boşluk satıldı) | −3,04 (29) | −1,65 |

## 2018 dibinden 60 gün en hızlı dönenler (2018-08-16 → 2018-11-16; 199 hisse, en iyi 20 XU100'e göre ort. +%78,8)

Kaldıraç = kazananlarda görülme oranı / tümünde görülme oranı. Kazanan sayısı küçük: yalnız ipucu.

| Kural | Kaldıraç | Kazananlarda | Tümünde |
|---|---|---|---|
| ↳ SMA200 üstünde | 2,49 | 2/20 | 8/199 |
| ↳ gün düşüşle kapandı (boşluk satıldı) | 1,99 | 2/20 | 10/199 |
| Stage-2 trende yeni giriş | 1,87 | 3/20 | 16/199 |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | 1,49 | 3/20 | 20/199 |
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | 1,3 | 3/20 | 23/199 |
| ↳ gün yükselişle kapandı | 1,11 | 1/20 | 9/199 |

## 2020 dibinden 60 gün en hızlı dönenler (2020-03-23 → 2020-06-22; 168 hisse, en iyi 17 XU100'e göre ort. +%150,9)

Kaldıraç = kazananlarda görülme oranı / tümünde görülme oranı. Kazanan sayısı küçük: yalnız ipucu.

| Kural | Kaldıraç | Kazananlarda | Tümünde |
|---|---|---|---|
| ↳ gün yükselişle kapandı | 2,47 | 3/17 | 12/168 |
| ↳ gün düşüşle kapandı (boşluk satıldı) | 1,74 | 3/17 | 17/168 |
| ↳ SMA200 üstünde | 1,56 | 3/17 | 19/168 |
| Stage-2 trende yeni giriş | 1,29 | 6/17 | 46/168 |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | 1,19 | 3/17 | 25/168 |
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | 1,15 | 8/17 | 69/168 |

## 2022'nin en iyi %10'u (2022-01-03 → 2022-12-30; 198 hisse, en iyi 20 XU100'e göre ort. +%379,5)

Kaldıraç = kazananlarda görülme oranı / tümünde görülme oranı. Kazanan sayısı küçük: yalnız ipucu.

| Kural | Kaldıraç | Kazananlarda | Tümünde |
|---|---|---|---|
| Olay boşluğu ≥ %4 + hacim ≥ 3× | 2,2 | 2/20 | 9/198 |
| Stage-2 trende yeni giriş | 1,12 | 8/20 | 71/198 |
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor) | 1,11 | 9/20 | 80/198 |
