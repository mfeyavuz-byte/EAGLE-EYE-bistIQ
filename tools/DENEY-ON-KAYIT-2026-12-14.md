# Deney ön kaydı · 2026-12-14 (#304) · SONUÇ GÖRÜLMEDEN yazıldı
Kullanıcı: "1 hariç diğerlerine katılıyorum" · "sadeleştirme önerilerine katılıyorum, deneye ekle" · "hepsini ekle … konularına göre gruplayıp vermelisin". Canlı bayrak/ayar değişmez, ağır koşu yalnız CI.

## Ortak kurallar (her deney)
- **Bölme:** eğitim 2017–2021 · doğrulama 2022–2023 · son test 2024 → 2026-09-11. Son test yalnız raporlanır, karar eğitim + doğrulamayla verilir.
- **Ölçüt (sinyal deneyleri):** AL sinyalinin 20 g ve 60 g XU100 fazla getirisi, %0,2 maliyet sonrası. Kümeli (blok) plasebo ≥ %95. Üç dönemde aynı yön. Ayrıca sinyal sayısı ve işlem sayısı değişimi raporlanır.
- **Ölçüt (portföy deneyleri):** 12 ay saatlik deney kapısı (`tools/deney.mjs`: iki yol, değişen işlem ≥ 10, bootstrap p) + 9 yıl yıllık kapı (≥ 6/10 yıl, DD ≤ taban + 3).
- **Çoklu deneme:** her grup kendi BH ailesi (q 0,10). DSR deneme sayısı = tüm havuz. PBO aynı pencerede ≥ 2 serili deneme.
- **Yeniden koşu:** sonuç görüldükten sonra parametre değişirse bu YENİ deneme sayılır (yeni ad, deftere yazılır).
- **Karar dili:** "kapıyı geçti / geçmedi / ölçülemedi". Canlıya alma yalnız kullanıcı onayıyla.

## G0 · Önceki paket (denetim değerlendirmesi)
| Deney | Hipotez | Önceden eşik | Durum |
|---|---|---|---|
| avgR yeniden (yıllık B, KAD8) | Düzeltilmiş payda ile yıllık avgR'ler aykırısız (|avgR| < 2) | aykırı yok | CI (yıllık) |
| PYR1 piramit ≤ ilk lot | Kuyruk riskini azaltır, getiriyi bozmaz | 12 ay: getiri ≥ taban − 1 puan ve DD ≤ taban · 9 yıl ≥ 6/10 | CI |
| DPN | Panik dışı dip girişini kapatmak getiriyi artırır | deney kapısı + yıllık kapı | CI |
| GEC0 | (S2 karşıtı) RSI ≥ 63 AL'leri Eagle'dan çıkarmak kötüleştirir | 12 ay deney kapısı | CI |
| KES15 | Kesitsel ilk %15 (52H yakınlık + 12-1) aday havuzu tabanı geçer | deney + yıllık kapı | CI |
| STG2 | Stage-2 bağlamı süzgeci tabanı geçer | deney + yıllık kapı | CI |
| ABL0 / ABL1 | Puan önceliği eklemeleri işlem değiştirmez → çıkarılabilir | değişen işlem < 5 VE getiri farkı < 0,5 puan → "çıkarılabilir" | CI |
| coklu-kapi aileleri | — (altyapı) | — | ✓ yapıldı |
| Temettü/bedelsiz düzeltmesi | Olay ölçümü mekanik hata içerir | ertesi gün eğim |β| > 0,3 → hata | ✓ yapıldı: β −0,09 → hata yok; bedelsizde 2/142 Yahoo hatası |

## G0-S · Sadeleştirme (kullanıcı "sadeleştirme önerilerine katılıyorum")
| Deney | Hipotez | Önceden eşik | Durum |
|---|---|---|---|
| S1 üç giriş türü (trend devamı/52H · kırılım-retest · dip yalnız panik), tür başına tetik–iptal–stop | Ayrık türler tek motor AL'inden iyi ya da eşit, daha az sinyalle | tür başına sinyal ölçütü + portföy kapısı; sinyal sayısı ≤ taban | **kod gerekir** (tara katmanı, bayrakla) |
| S2 RSI ≥ 63 silme kapalı (GG0) | Silinen AL'ler 9 yılın en iyileri | sinyal ölçütü ✓ + yıllık kapı | GG0 tek başına koşmalı (SOFF_M) → ayrı tetik |
| S3 ablation: SEK + SKER + Z52 + MPT + kenarsız 10 mum formasyonu kapalı | Sonuç değişmez | değişen işlem < 5, fark < 0,5 puan → çıkarılabilir | SEK + SKER kısmı = ABL0 (CI). Z52 #256'da budandı. Mum formasyonu kısmı **kod gerekir** |
| S4 momentum yığını → tek momentum ölçüsü (engine eşliğine dokunmadan, deney katmanında) | Sinyal kalitesi düşmez | 20/60 g fark ≥ taban − 0,1 | **kod gerekir** (engine dışı yeniden puanlama) |
| SADE = S1+S2+S3+S4 | Sade sistem tabana eşit ya da iyi | portföy + sinyal kapısı | S1–S4'ten sonra |

## G1 · Doğruluk (önce bunlar; diğer gruplar bunlara göre yorumlanır)
| # | Deney | Hipotez | Önceden eşik |
|---|---|---|---|
| 1 | Hayatta kalma yanlılığı | Evrende borsadan çıkan hisse yok → sonuçlar iyimser | Tarihsel BIST100/200 üyeliği bulunamazsa: çıkan hisse sayısı ve kötü senaryo sınırı (çıkanlar −%100) raporlanır. Taban getirisi sınırda < %50 düşerse diğer gruplar "iyimser" notuyla |
| 2 | Reel + USD karne | TL getirisinin bir kısmı kur | AL fazla getirisi USD bazında da > 0 (20/60 g) |
| 3 | Uygulama gerçekçiliği: kapanış ↔ ertesi açılış ↔ ilk 15 dk kırılımı | Kapanış girişi iyimser | Ertesi açılış farkı > %30 düşüşse taban "kapanış iyimser" düzeltmesiyle |

## G2 · Yeni kenar
| # | Deney | Hipotez | Önceden eşik |
|---|---|---|---|
| 4 | Temettü öncesi koşu (hak düşümden 15–20 g önce al, öncesinde çık) | Hak düşüm öncesi pozitif fazla getiri | sinyal ölçütü (fark > 0, 3 dönem, plasebo ≥ %95) |
| 5 | VCP (daralan aralık + kuruyan hacim → kırılım), 52H ile ve ayrı | Kırılım öncesi daralma kaliteyi artırır | sinyal ölçütü + 52H kırılımdan iyi |
| 6 | Sektör rotasyonu (3–6 ay en güçlü 3 sektör → en güçlü hisseler) | Göreli güç sektörde de sürer | sinyal ölçütü; 24 sektör endeksi geçmişi gerekir |
| 7 | Piyasa genişliği rejimi (% hisse > MA50, yeni zirve/dip) ↔ XU100 rejimi | Genişlik daha iyi rejim ayırır | rejim başına AL farkı ayrımı > XU100 rejiminin |

## G3 · Çıkış/yönetim
| # | Deney | Hipotez | Önceden eşik |
|---|---|---|---|
| 8 | Sinyal ömür eğrisi (gün gün fazla getiri) | Optimal tutma süresi mevcut çıkıştan farklı | eğri tepesi ± 5 g dışında ise zaman stopu deneyi önerilir |
| 9 | Pozisyon sayısı 5 / 8 / 12 (POS8, POS12) | Daha çok pozisyon daha düşük DD, benzer getiri | deney + yıllık kapı | **CI'da** |
| 10 | Parametre sağlamlığı (komşu ayar ısı haritası) | Canlı ayarlar düz bir bölgede | komşuların ≥ %70'i tabanın %80'i içinde, değilse "tek nokta parlaması" |

## G4 · Para nerede
| # | Deney | Hipotez | Önceden eşik |
|---|---|---|---|
| 11 | VİOP kurulum derinleştirme | VİOP kârı tek kurulumdan geliyor | kurulum başına katkı + plasebo; katkının ≥ %70'i tek kurulumsa yoğunlaşma notu |

## G0 · Sonuç (#306, CI f72c69f, 2026-12-14 · sonuç ön kayıttan SONRA görüldü)
Kullanıcı kararları (2026-12-14): 1 ana gelir **VİOP + hisse** (faiz değil) · 2 aday havuzu deneylerine geçilsin · 3 PBO hesaplansın · 4 temettü/bedelsiz doğrulansın · 5 önce gerçek avgR görülsün.
- **avgR (KAD8 yıllık, 2017-01-02 → 2026-09-11):** düzeltilmiş paydayla yıl avgR'leri B −0,10…+0,31, KAD8 −0,20…+0,45 → eşik |avgR| < 2 ✓. 46,84 aykırısı #256 `trader.mjs` `risk0` hatasıydı, gitti. KAD8 yıllık kapı ≈ (6/10, toplam 220 vs 160, ama DD %10,7 > 6,4 + 3).
- **PBO** (`tools/coklu-kapi.mjs`, 15 serili deneme × 184 gün, 2025-12-15 → 2026-09-11): **0,386** (< eşik ✓: seçim şanstan ayırt edilebilir sınırda). DSR havuzu 158 deneme.
- **Temettü/bedelsiz:** ✓ önceden yapıldı (β −0,09, hata yok; bedelsizde 2/142 Yahoo hatası).

| Deney | 12 ay (normal · ters) | net ₺/poz (B −79) | Kapı | 9 yıl yıllık |
|---|---|---|---|---|
| PYR1 | +43,53 / +41,32 (B 43,51 / 41,30) | −75 | ≈ p 0,48 | ✗ 4/10 |
| KES15 | +42,26 / +42,17 | +171 · DD %1,5 | ✗ p 0,63 | ✗ 3/10, toplam 102 vs 160 |
| STG2 | +44,77 / +44,41 | +316 · DD %1,6 | ≈ 4 ölçüt ✓, BH/DSR ✗ | ✗ 4/10, toplam 128 (faiz dahil 548 vs 524) |
| DPN | +42,21 / +38,97 | −146 | ✗ | ✗ 4/10 |
| GEC0 | +39,24 / +39,49 | +106 | ✗ (S2 hipotezi desteklendi: RSI ≥ 63 AL'leri çıkarmak kötüleştiriyor) | — |
| ABL0 | +39,59 / +37,87 | −227 | ✗ | ✗ 5/10 |
| ABL1 | +43,08 / +39,55 | −77 | ✗ | ✗ 3/10 |
| POS8 | +38,63 / +37,02 | −261 | ✗ | ✓ 6/10 (DD %8,3) |
| POS12 | POS8 ile birebir aynı (çıkarım: 12 ayda 8 üstü bağlayıcı olmuyor; `trader.mjs:399` posAdd doğru uygulanıyor) | −261 | ✗ | ≈ 5/10 (DD %10) |

**Okuma:** BH ile hiçbiri geçmedi. ABL0/ABL1 "çıkarılabilir" eşiğini geçmedi (değişen işlem 81–84 ≥ 5) → puan önceliği eklemeleri işlem değiştiriyor, ama yönü eksi. STG2 ve KES15 12 ayda poz başı neti B'nin üstüne taşıyor (+316 / +171 vs −79) ve DD'yi yarıya indiriyor, 9 yılda hisse getirisini düşürüyor → **seçicilik/risk kazancı var, getiri kazancı yok** (karar 1 "hisse ana gelir" ile çelişiyor; kullanıcıya sorulacak). Canlı bayrak değişmedi.
