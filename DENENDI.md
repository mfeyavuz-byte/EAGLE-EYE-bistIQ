# Denendi listesi (otomatik: `node tools/denendi.mjs`, 2026-12-11)

Kaynak: bot/kural-defteri.json (128 kayıt) + bot/bayraklar.json. Elle düzenlenmez.

## Vade özeti
| Vade | Kenar var | Karışık | Kenar yok | Kenarı olanlar |
|---|---|---|---|---|
| Kısa (1–5 gün) | 0 | 0 | 3 | - |
| Orta (Eagle Trader) | 4 | 10 | 37 | ORB · TTM · OT · SAV0 (eski BMN, hatalı süzgeç: savunmada yeni giriş yok) |
| Uzun (aylık) | 3 | 0 | 5 | Momentum 12-1 son 10 (kaçın) · 52 hafta zirveye yakın ilk 10 · 52 hafta zirveye yakın son 10 (kaçın) |

## Canlı (4)
- **RR3** (`minRR=3`, 2026-12-07): 2026-12-06 tools/deney.mjs RR3: ≈ iki yolda getiri ve DD iyi, ters yol test %40 −0,2 puan; olasılık %54/%49. Kullanıcı 2026-12-07: 'canlıya al'
- **SKER** (`scoreEr=true`, 2026-12-07): 2026-12-07 tools/deney.mjs SKER (RR3 tabanı): ≈ iki yolda getiri ve net ↑, test %40 eşit, olasılık %69/%72. Kullanıcı 2026-12-07: '1 evet'
- **KP** (`entryClose=true`, 2026-12-08): 2026-12-07 tools/deney.mjs KP (gün içi simülatör, kapalı dönem): iki yolda dört ölçüt ✓, olasılık %98/%100; ORB/TTM/OT de aynı sonuca (gün içi girişi azaltmak). Kullanıcı 2026-12-08: '1-2-3 yap'
- **S1** (`pivotDiv=true`, 2026-12-08): 2026-12-08 tools/deney.mjs --kok (S1 pivot diverjans motoru, RR3+SKER+KP tabanı): ≈ toplam getiri ve net ↑, test %40 −0,1/−0,2 puan, plasebo 63/46, olasılık %97/%95. Kullanıcı 2026-12-08: 'devamı canlıya al'

## Ölçüldü, sonuç karışık ya da olumlu ama canlı değil (17)
- **sim: B@kok** · 2026-12-08 · tools/deney.mjs: ≈ normal · getiri +41.80% (B +38.16) ✓ · test %40 +10.42% (B +10.54) ✗ | ters · getiri +38.82% (B +35.25) ✓ · test %40 +10.58% (B +10.80) ✗
- **sim: RR3** · 2026-12-06 · tools/deney.mjs: ≈ normal · getiri +51.61% (B +45.44) ✓ · test %40 +15.66% (B +13.38) ✓ | ters · getiri +48.18% (B +41.65) ✓ · test %40 +15.75% (B +15.95) ✗
- **sim: SKER** · 2026-12-06 · tools/deney.mjs: ≈ normal · getiri +52.21% (B +51.61) ✓ · test %40 +15.66% (B +15.66) ✗ | ters · getiri +48.77% (B +48.18) ✓ · test %40 +15.75% (B +15.75) ✓
- **sim: KP** · 2026-12-06 · tools/deney.mjs: ≈ normal · getiri +37.67% (B +29.75) ✓ · test %40 +10.15% (B +10.81) ✗ | ters · getiri +34.77% (B +26.50) ✓ · test %40 +10.40% (B +10.28) ✓
- **sim: XSK** · 2026-12-08 · tools/deney.mjs: ≈ normal · getiri +42.57% (B +42.20) ✓ · test %40 +10.92% (B +10.63) ✓ | ters · getiri +39.33% (B +39.21) ✓ · test %40 +10.89% (B +10.80) ✓
- **sim: ORB** · 2026-12-07 · tools/deney.mjs: ✓ normal · getiri +36.97% (B +29.75) ✓ · test %40 +11.20% (B +10.81) ✓ | ters · getiri +33.54% (B +26.50) ✓ · test %40 +11.17% (B +10.28) ✓
- **sim: TTM** · 2026-12-07 · tools/deney.mjs: ✓ normal · getiri +37.10% (B +29.75) ✓ · test %40 +11.14% (B +10.81) ✓ | ters · getiri +34.66% (B +26.50) ✓ · test %40 +11.37% (B +10.28) ✓
- **sim: OT** · 2026-12-07 · tools/deney.mjs: ✓ normal · getiri +36.88% (B +29.75) ✓ · test %40 +11.06% (B +10.81) ✓ | ters · getiri +33.77% (B +26.50) ✓ · test %40 +11.30% (B +10.28) ✓
- **sim: BDY5** · 2026-12-11 · tools/deney.mjs: ≈ normal · getiri +40.41% (B +37.78) ✓ · test %40 +10.20% (B +10.42) ✗ | ters · getiri +40.91% (B +39.00) ✓ · test %40 +10.21% (B +10.44) ✗
- **sim: SOG0** · 2026-12-11 · tools/deney.mjs: ≈ normal · getiri +37.92% (B +37.78) ✓ · test %40 +10.54% (B +10.42) ✓ | ters · getiri +39.15% (B +39.00) ✓ · test %40 +10.55% (B +10.44) ✓
- **sim: SAV0 (eski BMN, hatalı süzgeç: savunmada yeni giriş yok)** · 2026-12-11 · tools/deney.mjs: ✓ normal · getiri +38.38% (B +37.78) ✓ · test %40 +10.85% (B +10.42) ✓ | ters · getiri +39.57% (B +39.00) ✓ · test %40 +10.86% (B +10.44) ✓
- **sim: GG70** · 2026-12-11 · tools/deney.mjs: ≈ normal · getiri +38.36% (B +37.78) ✓ · test %40 +12.29% (B +10.42) ✓ | ters · getiri +39.59% (B +39.00) ✓ · test %40 +12.28% (B +10.44) ✓
- **Faktör: Momentum 12-1 son 10 (kaçın)** · 2026-12-11 · tools/faktor.mjs: ✓ kenar · Momentum 12-1 · son 10 (kaçın): yıllık %-21.4 (XU100 %+20.7) · XU100'ü geçen ay %30 · 3 dönem ✗✗✗ · plasebo %0 → KENAR
- **Faktör: 52 hafta zirveye yakın ilk 10** · 2026-12-11 · tools/faktor.mjs: ✓ kenar · 52 hafta zirveye yakın · ilk 10: yıllık %+36.2 (XU100 %+20.7) · XU100'ü geçen ay %64 · 3 dönem ✓✓✓ · plasebo %99.9 → KENAR
- **Faktör: 52 hafta zirveye yakın son 10 (kaçın)** · 2026-12-11 · tools/faktor.mjs: ✓ kenar · 52 hafta zirveye yakın · son 10 (kaçın): yıllık %-34.0 (XU100 %+20.7) · XU100'ü geçen ay %28 · 3 dönem ✗✗✗ · plasebo %0 → KENAR
- **sim: FK** · 2026-12-11 · tools/deney.mjs: ≈ normal · getiri +38.43% (B +37.78) ✓ · test %40 +11.39% (B +10.42) ✓ | ters · getiri +39.96% (B +39.00) ✓ · test %40 +11.39% (B +10.44) ✓
- **sim: SKER0** · 2026-12-11 · tools/deney.mjs: ≈ normal · getiri +38.14% (B +37.78) ✓ · test %40 +10.71% (B +10.42) ✓ | ters · getiri +39.37% (B +39.00) ✓ · test %40 +10.73% (B +10.44) ✓

## Denendi, kenar yok (45)
- **sim: WH** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +48.17% (B +51.61) ✗ · test %40 +15.99% (B +15.66) ✓ | ters · getiri +48.60% (B +48.18) ✓ · test %40 +15.75% (B +15.75) ✗
- **sim: SC** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +45.44% (B +45.44) ✗ · test %40 +13.38% (B +13.38) ✗ | ters · getiri +41.65% (B +41.65) ✗ · test %40 +15.95% (B +15.95) ✗
- **sim: RC** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +58.70% (B +45.44) ✓ · test %40 +15.28% (B +13.38) ✓ | ters · getiri +41.07% (B +41.65) ✗ · test %40 +15.88% (B +15.95) ✗
- **sim: CA** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +45.44% (B +45.44) ✗ · test %40 +13.38% (B +13.38) ✗ | ters · getiri +41.65% (B +41.65) ✗ · test %40 +15.95% (B +15.95) ✗
- **sim: BE1** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +61.75% (B +45.44) ✓ · test %40 +10.99% (B +13.38) ✗ | ters · getiri +69.63% (B +41.65) ✓ · test %40 +9.76% (B +15.95) ✗
- **sim: BE0** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +57.36% (B +45.44) ✓ · test %40 +12.18% (B +13.38) ✗ | ters · getiri +67.88% (B +41.65) ✓ · test %40 +10.00% (B +15.95) ✗
- **sim: BC** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +47.27% (B +45.44) ✓ · test %40 +13.78% (B +13.38) ✓ | ters · getiri +40.73% (B +41.65) ✗ · test %40 +12.90% (B +15.95) ✗
- **sim: CD5** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +45.44% (B +45.44) ✗ · test %40 +13.38% (B +13.38) ✗ | ters · getiri +41.65% (B +41.65) ✗ · test %40 +15.95% (B +15.95) ✗
- **sim: LH** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +45.52% (B +45.44) ✓ · test %40 +15.49% (B +13.38) ✓ | ters · getiri +37.67% (B +41.65) ✗ · test %40 +15.87% (B +15.95) ✗
- **sim: BP10** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +43.96% (B +45.44) ✗ · test %40 +13.39% (B +13.38) ✓ | ters · getiri +43.03% (B +41.65) ✓ · test %40 +15.97% (B +15.95) ✓
- **sim: ST** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +51.61% (B +51.61) ✗ · test %40 +15.66% (B +15.66) ✗ | ters · getiri +48.18% (B +48.18) ✗ · test %40 +15.75% (B +15.75) ✗
- **sim: XRR** · 2026-12-08 · tools/deney.mjs: ✗ normal · getiri +34.12% (B +42.20) ✗ · test %40 +9.22% (B +10.63) ✗ | ters · getiri +28.65% (B +39.21) ✗ · test %40 +9.82% (B +10.80) ✗
- **sim: UZ5** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +37.78% (B +38.89) ✗ · test %40 +11.11% (B +10.73) ✓ | ters · getiri +38.26% (B +35.67) ✓ · test %40 +11.12% (B +10.72) ✓
- **sim: UZ8** · 2026-12-06 · tools/deney.mjs: ✗ normal · getiri +35.98% (B +40.59) ✗ · test %40 +13.60% (B +13.84) ✗ | ters · getiri +35.94% (B +37.08) ✗ · test %40 +13.59% (B +13.52) ✓
- **sim: S1** · 2026-12-08 · tools/deney.mjs: ✗ normal · getiri +39.38% (B +38.16) ✓ · test %40 +11.54% (B +10.54) ✓ | ters · getiri +35.10% (B +35.25) ✗ · test %40 +11.42% (B +10.80) ✓
- **sim: XKP@kp** · 2026-12-08 · tools/deney.mjs: ✗ normal · getiri +34.47% (B +42.20) ✗ · test %40 +10.69% (B +10.63) ✓ | ters · getiri +32.10% (B +39.21) ✗ · test %40 +10.66% (B +10.80) ✗
- **sim: B@s1** · 2026-12-08 · tools/deney.mjs: ✗ normal · getiri +38.54% (B +42.20) ✗ · test %40 +10.75% (B +10.63) ✓ | ters · getiri +35.62% (B +39.21) ✗ · test %40 +11.00% (B +10.80) ✓
- **sim: B@s1b** · 2026-12-08 · tools/deney.mjs: ✗ normal · getiri +40.51% (B +42.20) ✗ · test %40 +10.58% (B +10.63) ✗ | ters · getiri +37.72% (B +39.21) ✗ · test %40 +10.85% (B +10.80) ✓
- **sim: B@sgdef** · 2026-12-09 · tools/deney.mjs: ✗ normal · getiri +43.72% (B +43.81) ✗ · test %40 +10.68% (B +10.76) ✗ | ters · getiri +38.96% (B +39.05) ✗ · test %40 +10.64% (B +10.72) ✗
- **sim: B@sg15** · 2026-12-09 · tools/deney.mjs: ✗ normal · getiri +43.81% (B +43.81) ✗ · test %40 +10.76% (B +10.76) ✗ | ters · getiri +39.05% (B +39.05) ✗ · test %40 +10.72% (B +10.72) ✗
- **sim: B@buz** · 2026-12-09 · tools/deney.mjs: ✗ normal · getiri +43.81% (B +43.81) ✗ · test %40 +10.76% (B +10.76) ✗ | ters · getiri +39.05% (B +39.05) ✗ · test %40 +10.72% (B +10.72) ✗
- **sim: B@buzlid** · 2026-12-09 · tools/deney.mjs: ✗ normal · getiri +43.81% (B +43.81) ✗ · test %40 +10.76% (B +10.76) ✗ | ters · getiri +39.05% (B +39.05) ✗ · test %40 +10.72% (B +10.72) ✗
- **sim: LG** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +34.11% (B +37.78) ✗ · test %40 +12.38% (B +10.42) ✓ | ters · getiri +34.09% (B +39.00) ✗ · test %40 +10.96% (B +10.44) ✓
- **sim: LGA** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +36.50% (B +37.78) ✗ · test %40 +11.34% (B +10.42) ✓ | ters · getiri +38.12% (B +39.00) ✗ · test %40 +11.36% (B +10.44) ✓
- **sim: LG1** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +34.54% (B +37.78) ✗ · test %40 +12.17% (B +10.42) ✓ | ters · getiri +34.16% (B +39.00) ✗ · test %40 +10.36% (B +10.44) ✗
- **sim: LG7** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +33.96% (B +37.78) ✗ · test %40 +12.26% (B +10.42) ✓ | ters · getiri +33.66% (B +39.00) ✗ · test %40 +11.25% (B +10.44) ✓
- **sim: BD** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +49.27% (B +37.78) ✓ · test %40 +20.18% (B +10.42) ✓ | ters · getiri +29.22% (B +39.00) ✗ · test %40 +8.58% (B +10.44) ✗
- **sim: BD3** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +31.27% (B +37.78) ✗ · test %40 +9.50% (B +10.42) ✗ | ters · getiri +29.09% (B +39.00) ✗ · test %40 +8.80% (B +10.44) ✗
- **sim: BD5** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +35.96% (B +37.78) ✗ · test %40 +10.28% (B +10.42) ✗ | ters · getiri +33.52% (B +39.00) ✗ · test %40 +9.29% (B +10.44) ✗
- **sim: BDY** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +43.21% (B +37.78) ✓ · test %40 +12.83% (B +10.42) ✓ | ters · getiri +44.50% (B +39.00) ✓ · test %40 +12.85% (B +10.44) ✓
- **sim: GG0** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +41.86% (B +37.78) ✓ · test %40 +14.04% (B +10.42) ✓ | ters · getiri +41.23% (B +39.00) ✓ · test %40 +14.07% (B +10.44) ✓
- **sim: RR2** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +32.01% (B +37.78) ✗ · test %40 +8.86% (B +10.42) ✗ | ters · getiri +36.86% (B +39.00) ✗ · test %40 +10.46% (B +10.44) ✓
- **sim: RR0** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +37.26% (B +37.78) ✗ · test %40 +10.28% (B +10.42) ✗ | ters · getiri +38.59% (B +39.00) ✗ · test %40 +11.18% (B +10.44) ✓
- **sim: AC** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +22.62% (B +37.78) ✗ · test %40 +6.27% (B +10.42) ✗ | ters · getiri +15.52% (B +39.00) ✗ · test %40 +2.39% (B +10.44) ✗
- **VİOP XU030 motor yönü (AL/SAT dönüşü, her gün)** · 2026-12-11 · tools/xu30-olc.mjs: ✗ kenar yok · 4 yıl, ayrık pencereler: AL/SAT dönüşü ve yönde kalınan günler 1/5/10g fazla ±%0,5, plasebo %19–75 · üst üste binen pencerelerde görülen 'SAT ters işliyor' (plasebo %0) yanılsamaydı
- **Vur-kaç 9 fikir (hisse düzeyi, gün içi)** · 2026-12-11 · tools/vurkac.mjs: yalnız BOŞLUK (−%2…−%9,5) kenar: +%0,94/işlem, ✓✓✓, plasebo %100 · öteki 8 fikir kenar yok (arsiv/oneriler/ONERILER-VURKAC.md)
- **Boşluk dolumu Eagle Trader (portföy BD/BDY/BDY5)** · 2026-12-11 · tools/deney.mjs: ✗ tabanı geçmedi (BD yola duyarlı, BDY DD %4,1, BDY5 test %40 altı) · bayrak kapalı
- **XU100 dağıtım günü (IBD)** · 2026-12-11 · tools/dagitim.mjs: ✗ kenar yok · 10 yıl, en iyi 6+ gün −1,36 puan, plasebo %92 (bot/dagitim-olc.md)
- **Faktör: Momentum 12-1 ilk 10** · 2026-12-11 · tools/faktor.mjs: ✗ kenar yok · Momentum 12-1 · ilk 10: yıllık %-21.0 (XU100 %+20.7) · XU100'ü geçen ay %36 · 3 dönem ✓✗✗ · plasebo %0
- **Faktör: Momentum 6-1 ilk 10** · 2026-12-11 · tools/faktor.mjs: ✗ kenar yok · Momentum 6-1 · ilk 10: yıllık %+11.7 (XU100 %+20.7) · XU100'ü geçen ay %47 · 3 dönem ✗✓✗ · plasebo %85.4
- **Faktör: Momentum 6-1 son 10 (kaçın)** · 2026-12-11 · tools/faktor.mjs: ✗ kenar yok · Momentum 6-1 · son 10 (kaçın): yıllık %-9.8 (XU100 %+20.7) · XU100'ü geçen ay %34 · 3 dönem ✗✓✗ · plasebo %4.2
- **Faktör: Düşük oynaklık ilk 10** · 2026-12-11 · tools/faktor.mjs: ✗ kenar yok · Düşük oynaklık · ilk 10: yıllık %+22.9 (XU100 %+20.7) · XU100'ü geçen ay %53 · 3 dönem ✓✓✗ · plasebo %98.3
- **Faktör: Düşük oynaklık son 10 (kaçın)** · 2026-12-11 · tools/faktor.mjs: ✗ kenar yok · Düşük oynaklık · son 10 (kaçın): yıllık %-31.4 (XU100 %+20.7) · XU100'ü geçen ay %30 · 3 dönem ✓✗✗ · plasebo %0
- **sim: FKAC** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +23.92% (B +37.78) ✗ · test %40 +11.22% (B +10.42) ✓ | ters · getiri +25.76% (B +39.00) ✗ · test %40 +11.24% (B +10.44) ✓
- **sim: BMN** · 2026-12-11 · tools/deney.mjs: ✗ normal · getiri +35.68% (B +37.78) ✗ · test %40 +10.27% (B +10.42) ✗ | ters · getiri +35.06% (B +39.00) ✗ · test %40 +9.38% (B +10.44) ✗

## Eski kayıt, sonuç yazılmamış (54)
- **200 HMA kırılımı / geri çekilme (haftalık)** · 2026-06…12 · PROJECT.md / kod notları
- **200 HMA güven bandı −%1** · 2026-06…12 · PROJECT.md / kod notları
- **Elliott ABC** · 2026-06…12 · PROJECT.md / kod notları
- **Elliott 3. dalga** · 2026-06…12 · PROJECT.md / kod notları
- **Elliott 5. dalga** · 2026-06…12 · PROJECT.md / kod notları
- **52 hafta zirvesi** · 2026-06…12 · PROJECT.md / kod notları
- **Dipten dönüş formasyonu** · 2026-06…12 · PROJECT.md / kod notları
- **Düşen trend kırılımı** · 2026-06…12 · PROJECT.md / kod notları
- **Dantes bobin / at nalı** · 2026-06…12 · PROJECT.md / kod notları
- **RSI2 dönüşü** · 2026-06…12 · PROJECT.md / kod notları
- **RSI pozitif uyumsuzluk + boyun** · 2026-06…12 · PROJECT.md / kod notları
- **RSI negatif uyumsuzluk + boyun** · 2026-06…12 · PROJECT.md / kod notları
- **MACD uyumsuzluğu** · 2026-06…12 · PROJECT.md / kod notları
- **Temalar: ilk 3 tema** · 2026-06…12 · PROJECT.md / kod notları
- **Temalar: son 3 tema** · 2026-06…12 · PROJECT.md / kod notları
- **Tek lider tema** · 2026-06…12 · PROJECT.md / kod notları
- **Kısa vade: endeks dönüş günü** · 2026-06…12 · PROJECT.md / kod notları
- **Kısa vade: güçlü kapanış** · 2026-06…12 · PROJECT.md / kod notları
- **Kısa vade: gün ≤−%4 düşen** · 2026-06…12 · PROJECT.md / kod notları
- **XU030 ani dönüş (5 dk, ≥1,5 ATR)** · 2026-06…12 · PROJECT.md / kod notları
- **Kısa vadeli dönüş kutusu (TRALT tipi)** · 2026-06…12 · PROJECT.md / kod notları
- **Haber etkisi puanı** · 2026-06…12 · PROJECT.md / kod notları
- **TOBO** · 2026-06…12 · PROJECT.md / kod notları
- **Genişlik patlaması** · 2026-06…12 · PROJECT.md / kod notları
- **Yükselen trend (MA20>MA50)** · 2026-06…12 · PROJECT.md / kod notları
- **GÜÇLÜ AL teyitleri (puan≥85, mum, trend)** · 2026-06…12 · PROJECT.md / kod notları
- **GÜÇLÜ SAT teyitleri** · 2026-06…12 · PROJECT.md / kod notları
- **Model portföy tutuş listesi** · 2026-06…12 · PROJECT.md / kod notları
- **Tarama 15 dk vs günlük** · 2026-06…12 · PROJECT.md / kod notları
- **Aşırı alımda geç giriş filtresi (RSI≥63)** · 2026-06…12 · PROJECT.md / kod notları
- **Simülatör B: BUGÜNKÜ KOD (taban: dip + zayıflama çıkışı)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör F: düşüş rejiminde HİÇ alım yok** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör G: düşüş rejiminde yalnız LİDER (RS≥5, MA50 üstü)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör H: + başarısız kırılım çıkışı (3 gün içinde girişin %1 altı)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör I: zayıflama çıkışı KAPALI (2026-11-22 öncesi kod)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör J: + TOBO kurulumu** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör K: + genişlik patlaması → savunmadan erken çıkış** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör S1: + KISA VADE: dönüş günü + güçlü kapanış (≤3 poz, 3 gün)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör S2: + KISA VADE: yalnız endeks dönüş günü** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör S3: + gün ≤−%4 düşeni alma** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör S4: + S1 + S3** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör SV: + KISA VADE (vade ölçümü): 5. dalga + 52h zirve + 3. dalga (≤3 poz, 3 gün)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör R15: işlem başı risk %1,5 (taban %1)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör R2: işlem başı risk %2** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör RD: düşüşte risk yarıya inmesin (×1)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör RP: risk %1,5 + 2 pozisyon fazla** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör RS1: risk %1,5 + KISA VADE (S1)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör BC: + başabaş = giriş + maliyet** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör MS: + yarım satış birleşik istatistik (duraklatma + çarpan)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör RR: + risk çarpanı ortalama R (birleşik istatistik)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör NS: skordan rr + upside çıkarıldı** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör KS: kart stopu/hedefi (motor profili, ~1×ATR)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör WH: + motorun 'bekle' uyarısına limit emir (dip hariç)** · 2026-11/12 · bot/portfolio-sim.mjs
- **Simülatör E: + BC + MS + RR + WH birlikte** · 2026-11/12 · bot/portfolio-sim.mjs
