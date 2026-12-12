# HMM rejim ölçümü tam tablo (otomatik, tools/genis-olc.mjs --hmm · 2026-12-12)

566 hisse · 2017-01-02 → 2026-09-11 (sonrası kapalı) · evren her hafta TL hacmiyle ilk 200 · fark = olay − aynı yıl rastgele gün (XU100'e göre, %0,2 maliyet, puan) · seçim ≤ 2022-12-31, sınama sonrası.
Karar: ✓ seçim ve sınama +, yılların ≥ %70'i +, plasebo ≥ %95 · ✓ kaçın tersi · ≈ iki dönem aynı yön, şart eksik · ✗ dönemler ters.

## 1g

| Kural | Seçim | Sınama | Yıl + | Plasebo | Karar |
|---|---|---|---|---|---|
| Motor AL RSI ≥ 63, HMM çalkantı | +0,61 (633) | +0,52 (557) | %67 | %100 | ≈ |
| Motor AL RSI ≥ 63, HMM sakin | +0,32 (7425) | +0,37 (4153) | %90 | %100 | ✓ |
| Motor AL, XU100 HMM çalkantı | +0,32 (2468) | +0,31 (2638) | %89 | %100 | ✓ |
| Motor AL trend, HMM çalkantı | +0,35 (1675) | +0,31 (1862) | %89 | %100 | ✓ |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | +0,14 (4319) | +0,26 (3250) | %78 | %100 | ✓ |
| Motor AL trend, HMM sakin | +0,13 (16865) | +0,24 (11340) | %80 | %100 | ✓ |
| Motor AL (karşılaştırma) | +0,11 (26005) | +0,19 (18794) | %90 | %100 | ✓ |
| Motor AL, XU100 HMM sakin | +0,09 (23537) | +0,17 (16156) | %80 | %100 | ✓ |
| Motor dip AL, HMM çalkantı | +0,25 (469) | +0,05 (355) | %56 | %62 | ≈ |
| Motor dip AL, HMM sakin | −0,19 (2802) | −0,11 (2115) | %33 | %5 | ≈ kaçın |

## 5g

| Kural | Seçim | Sınama | Yıl + | Plasebo | Karar |
|---|---|---|---|---|---|
| Motor dip AL, HMM çalkantı | +1,09 (436) | +1,47 (355) | %67 | %100 | ≈ |
| Motor AL RSI ≥ 63, HMM çalkantı | +1,29 (630) | +0,94 (555) | %88 | %100 | ✓ |
| Motor AL, XU100 HMM çalkantı | +0,80 (2423) | +0,78 (2628) | %89 | %100 | ✓ |
| Motor AL RSI ≥ 63, HMM sakin | +0,80 (7322) | +0,74 (4135) | %90 | %100 | ✓ |
| Motor AL trend, HMM çalkantı | +0,73 (1669) | +0,64 (1853) | %78 | %100 | ✓ |
| Motor AL trend, HMM sakin | +0,32 (16647) | +0,38 (11262) | %90 | %100 | ✓ |
| Motor AL (karşılaştırma) | +0,21 (25572) | +0,26 (18652) | %90 | %100 | ✓ |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | +0,26 (4272) | +0,22 (3246) | %67 | %95 | ≈ |
| Motor AL, XU100 HMM sakin | +0,15 (23149) | +0,17 (16024) | %90 | %100 | ✓ |
| Motor dip AL, HMM sakin | −0,53 (2709) | −0,80 (2088) | %11 | %0 | ✓ kaçın |

## 20g

| Kural | Seçim | Sınama | Yıl + | Plasebo | Karar |
|---|---|---|---|---|---|
| Motor dip AL, HMM çalkantı | +2,09 (459) | +3,38 (353) | %56 | %100 | ≈ |
| Motor AL RSI ≥ 63, HMM çalkantı | +1,78 (617) | +2,24 (556) | %75 | %100 | ✓ |
| Motor AL RSI ≥ 63, HMM sakin | +1,59 (7325) | +1,92 (4064) | %80 | %100 | ✓ |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | −0,10 (4243) | +1,53 (3230) | %67 | %100 | ✗ |
| Motor AL, XU100 HMM çalkantı | +1,27 (2399) | +1,30 (2632) | %56 | %100 | ≈ |
| Motor AL trend, HMM çalkantı | +1,17 (1631) | +1,10 (1859) | %63 | %100 | ≈ |
| Motor AL trend, HMM sakin | +0,79 (16623) | +0,58 (11020) | %80 | %100 | ✓ |
| Motor AL (karşılaştırma) | +0,52 (25551) | +0,32 (18262) | %90 | %100 | ✓ |
| Motor AL, XU100 HMM sakin | +0,45 (23152) | +0,16 (15630) | %70 | %90 | ≈ |
| Motor dip AL, HMM sakin | −1,25 (2724) | −1,66 (2001) | %22 | %0 | ✓ kaçın |

## 60g

| Kural | Seçim | Sınama | Yıl + | Plasebo | Karar |
|---|---|---|---|---|---|
| Motor AL RSI ≥ 63, HMM çalkantı | +5,88 (608) | +5,72 (553) | %86 | %100 | ✓ |
| Motor AL RSI ≥ 63, HMM sakin | +1,40 (7255) | +3,75 (3957) | %80 | %100 | ✓ |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | +0,59 (4242) | +2,27 (3151) | %89 | %100 | ✓ |
| Motor AL trend, HMM çalkantı | +4,67 (1623) | +2,09 (1850) | %67 | %99 | ≈ |
| Motor AL, XU100 HMM çalkantı | +3,87 (2391) | +1,44 (2617) | %56 | %98 | ≈ |
| Motor AL trend, HMM sakin | +0,98 (16513) | +1,17 (10466) | %70 | %100 | ✓ |
| Motor AL (karşılaştırma) | +0,71 (25391) | +0,86 (17344) | %90 | %100 | ✓ |
| Motor AL, XU100 HMM sakin | +0,38 (23000) | +0,76 (14727) | %80 | %100 | ✓ |
| Motor dip AL, HMM çalkantı | +1,38 (463) | +0,69 (348) | %44 | %64 | ≈ |
| Motor dip AL, HMM sakin | −4,21 (2701) | −1,18 (1776) | %11 | %6 | ≈ kaçın |

## 2018 ayı (tepe → dip) (2018-01-29 → 2018-08-16, XU100 %-27,9)

| Kural | 20g fark (n) | 60g fark |
|---|---|---|
| Motor AL RSI ≥ 63, HMM sakin | +1,89 (350) | −1,77 |
| Motor AL trend, HMM sakin | +0,17 (1116) | −1,97 |
| Motor AL, XU100 HMM sakin | −0,12 (2114) | −1,09 |
| Motor AL (karşılaştırma) | −0,16 (2210) | −1,27 |
| Motor AL trend, HMM çalkantı | −0,39 (27) | −3,75 |
| Motor dip AL, HMM sakin | −0,59 (696) | −0,51 |
| Motor AL, XU100 HMM çalkantı | −0,95 (96) | −4,38 |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | −1,74 (285) | −1,11 |
| Motor dip AL, HMM çalkantı | −1,74 (57) | −6,34 |

## 2018 dip sonrası dönüş (2018-08-02 → 2018-11-16, XU100 %-1)

| Kural | 20g fark (n) | 60g fark |
|---|---|---|
| Motor AL RSI ≥ 63, HMM sakin | +3,10 (164) | −5,01 |
| Motor AL, XU100 HMM sakin | +1,73 (778) | −3,37 |
| Motor AL (karşılaştırma) | +1,62 (835) | −3,51 |
| Motor dip AL, HMM çalkantı | +0,96 (44) | −5,85 |
| Motor AL, XU100 HMM çalkantı | +0,19 (57) | −5,46 |
| Motor AL trend, HMM sakin | −0,62 (265) | −12,39 |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | −0,72 (111) | −4,93 |
| Motor dip AL, HMM sakin | −0,90 (343) | −4,35 |

## 2020 dip sonrası dönüş (2020-03-09 → 2020-06-22, XU100 %11,3)

| Kural | 20g fark (n) | 60g fark |
|---|---|---|
| Motor AL trend, HMM çalkantı | +17,76 (49) | +34,02 |
| Motor AL, XU100 HMM çalkantı | +11,09 (191) | +16,88 |
| Motor dip AL, HMM çalkantı | +9,75 (123) | +13,30 |
| Motor dip AL, HMM sakin | +6,18 (77) | +2,08 |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | +5,67 (328) | +6,89 |
| Motor AL (karşılaştırma) | −0,12 (1634) | −1,30 |
| Motor AL, XU100 HMM sakin | −1,60 (1443) | −3,71 |
| Motor AL trend, HMM sakin | −1,62 (1145) | −3,79 |
| Motor AL RSI ≥ 63, HMM sakin | −1,66 (441) | −4,77 |

## 2022 boğası (2022-01-03 → 2022-12-30, XU100 %185,9)

| Kural | 20g fark (n) | 60g fark |
|---|---|---|
| Motor AL RSI ≥ 63, HMM sakin | +1,58 (1978) | +0,68 |
| Motor AL RSI ≥ 63, HMM çalkantı | +1,36 (315) | +3,74 |
| Motor AL trend, HMM çalkantı | +1,28 (777) | +4,77 |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | +0,89 (1673) | +0,16 |
| Motor AL trend, HMM sakin | +0,87 (4324) | +1,28 |
| Motor AL, XU100 HMM çalkantı | +0,84 (915) | +3,88 |
| Motor AL (karşılaştırma) | +0,68 (5996) | +1,32 |
| Motor AL, XU100 HMM sakin | +0,65 (5081) | +0,85 |
| Motor dip AL, HMM çalkantı | −1,46 (37) | −8,62 |
| Motor dip AL, HMM sakin | −2,89 (192) | −7,90 |

## 2018 dibinden 60 gün en hızlı dönenler (2018-08-16 → 2018-11-16; 199 hisse, en iyi 20 XU100'e göre ort. +%78,8)

Kaldıraç = kazananlarda görülme oranı / tümünde görülme oranı. Kazanan sayısı küçük: yalnız ipucu.

| Kural | Kaldıraç | Kazananlarda | Tümünde |
|---|---|---|---|
| Motor AL trend, HMM sakin | 1,71 | 6/20 | 35/199 |
| Motor AL RSI ≥ 63, HMM sakin | 1,42 | 4/20 | 28/199 |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | 1,08 | 10/20 | 92/199 |
| Motor AL (karşılaştırma) | 1,04 | 15/20 | 144/199 |
| Motor AL, XU100 HMM sakin | 0,99 | 13/20 | 130/199 |
| Motor dip AL, HMM sakin | 0,91 | 8/20 | 87/199 |
| Motor AL, XU100 HMM çalkantı | 0,85 | 4/20 | 47/199 |
| Motor dip AL, HMM çalkantı | 0,79 | 3/20 | 38/199 |

## 2020 dibinden 60 gün en hızlı dönenler (2020-03-23 → 2020-06-22; 168 hisse, en iyi 17 XU100'e göre ort. +%150,9)

Kaldıraç = kazananlarda görülme oranı / tümünde görülme oranı. Kazanan sayısı küçük: yalnız ipucu.

| Kural | Kaldıraç | Kazananlarda | Tümünde |
|---|---|---|---|
| Motor AL trend, HMM çalkantı | 1,19 | 6/17 | 50/168 |
| Motor AL, XU100 HMM çalkantı | 1,06 | 14/17 | 130/168 |
| Motor dip AL, HMM çalkantı | 0,95 | 8/17 | 83/168 |
| Motor AL (karşılaştırma) | 0,91 | 14/17 | 152/168 |
| Motor AL trend, HMM sakin | 0,71 | 2/17 | 28/168 |
| Motor AL, XU100 HMM sakin | 0,36 | 3/17 | 82/168 |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | 0,36 | 3/17 | 82/168 |
| Motor dip AL, HMM sakin | 0,18 | 1/17 | 56/168 |

## 2022'nin en iyi %10'u (2022-01-03 → 2022-12-30; 198 hisse, en iyi 20 XU100'e göre ort. +%379,5)

Kaldıraç = kazananlarda görülme oranı / tümünde görülme oranı. Kazanan sayısı küçük: yalnız ipucu.

| Kural | Kaldıraç | Kazananlarda | Tümünde |
|---|---|---|---|
| Motor AL RSI ≥ 63, HMM çalkantı | 1,1 | 8/20 | 72/198 |
| Motor AL RSI ≥ 63, HMM sakin | 0,96 | 10/20 | 103/198 |
| HMM çalkantıdan sakine geçti (5 gün içinde), motor AL | 0,9 | 10/20 | 110/198 |
| Motor AL (karşılaştırma) | 0,83 | 13/20 | 156/198 |
| Motor AL, XU100 HMM sakin | 0,81 | 12/20 | 146/198 |
| Motor AL, XU100 HMM çalkantı | 0,81 | 12/20 | 147/198 |
| Motor AL trend, HMM çalkantı | 0,69 | 5/20 | 72/198 |
| Motor dip AL, HMM çalkantı | 0,62 | 3/20 | 48/198 |
| Motor AL trend, HMM sakin | 0,59 | 5/20 | 84/198 |
| Motor dip AL, HMM sakin | 0 | 0/20 | 31/198 |
