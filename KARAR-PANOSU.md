# Karar panosu (otomatik, tools/karar.mjs · 2026-12-12)

Durum: CANLI = bot/bayraklar.json açık · son iki ölçüm aynı/ters yön · yıllık = 9 yıl yıllık kapı (walk-forward değil).

| Kural | Durum | Kayıt | Son deney | Yıllık | Son iki | Son sonuç |
|---|---|---|---|---|---|---|
| GG0 | CANLI (gecAl) | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +41.86% (B +37.78) ✓ · test %40 +14.04% (B +10.42) ✓  / ters · getiri +4 |
| KP | CANLI (entryClose) | 2 | ≈ 2026-12-06 | - | ters | ≈ normal · getiri +37.67% (B +29.75) ✓ · test %40 +10.15% (B +10.81) ✗  / ters · getiri +3 |
| RR3 | CANLI (minRR) | 1 | ≈ 2026-12-06 | - | tek | ≈ normal · getiri +51.61% (B +45.44) ✓ · test %40 +15.66% (B +13.38) ✓  / ters · getiri +4 |
| S1 | CANLI (pivotDiv) | 1 | ✗ 2026-12-08 | - | tek | ✗ normal · getiri +39.38% (B +38.16) ✓ · test %40 +11.54% (B +10.54) ✓  / ters · getiri +3 |
| SKER | CANLI (scoreEr) | 1 | ≈ 2026-12-06 | - | tek | ≈ normal · getiri +52.21% (B +51.61) ✓ · test %40 +15.66% (B +15.66) ✗  / ters · getiri +4 |
| SOG0 | CANLI (coolOff) | 3 | ≈ 2026-12-11 | ✓ 6/10 | ters | ✓ yıllık · tabanı geçtiği yıl 6/10 · toplam 9.7 (taban -13) · DD %5.7 (taban %5.7) |
| ↳ hacim ≥ 1,5 × 20g ort. | bilgi | 1 | - | - | tek | 1g ≈ (0.00/0.02) · 5g ✗ (0.42/-0.27) · 20g ✗ (1.09/-0.89) · 60g ✗ (1.03/-2.24) |
| ↳ kapanış SMA200 altında | bilgi | 1 | - | - | tek | 1g ✓ (0.19/0.20) · 5g ≈ (0.21/0.38) · 20g ✗ (-0.60/0.08) · 60g ✗ (-1.56/0.12) |
| ↳ kapanış SMA200 üstünde | bilgi | 1 | - | - | tek | 1g ✓ (0.11/0.18) · 5g ≈ (0.21/0.02) · 20g ✗ (1.20/-0.84) · 60g ✗ (1.02/-1.78) |
| ↳ motor AL aynı gün | bilgi | 1 | - | - | tek | 1g ✓ (0.16/0.18) · 5g ✗ (0.50/-0.06) · 20g ✗ (1.42/-1.10) · 60g ✗ (0.93/-2.12) |
| ↳ RSI ≥ 55 (güçlü kırılım) | bilgi | 1 | - | - | tek | 1g ✓ (0.17/0.26) · 5g ✗ (0.66/-0.15) · 20g ✗ (1.81/-0.55) · 60g ✗ (3.10/-1.37) |
| 200 HMA güven bandı −%1 | bilgi | 1 | - | - | tek |  |
| 200 HMA kırılımı / geri çekilme (haftalık) | bilgi | 1 | - | - | tek |  |
| 52 hafta zirvesi | bilgi | 1 | - | - | tek |  |
| AC | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +22.62% (B +37.78) ✗ · test %40 +6.27% (B +10.42) ✗  / ters · getiri +15 |
| ADR2 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +37.78% (B +37.78) ✗ · test %40 +10.42% (B +10.42) ✗  / ters · getiri +3 |
| Alçalan trend çizgisi kırılımı | bilgi | 1 | - | - | tek | 1g ✓ (0.14/0.19) · 5g ≈ (0.21/0.16) · 20g ✗ (0.39/-0.46) · 60g ≈ kaçın (-0.15/-1.01) |
| Aşırı alımda geç giriş filtresi (RSI≥63) | bilgi | 1 | - | - | tek |  |
| AX5 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +37.78% (B +37.78) ✗ · test %40 +10.42% (B +10.42) ✗  / ters · getiri +3 |
| AX7 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +37.78% (B +37.78) ✗ · test %40 +10.42% (B +10.42) ✗  / ters · getiri +3 |
| B@buz | geçmedi | 2 | ✗ 2026-12-09 | - | aynı | ✗ normal · getiri +43.81% (B +43.81) ✗ · test %40 +10.76% (B +10.76) ✗  / ters · getiri +3 |
| B@buzlid | geçmedi | 1 | ✗ 2026-12-09 | - | tek | ✗ normal · getiri +43.81% (B +43.81) ✗ · test %40 +10.76% (B +10.76) ✗  / ters · getiri +3 |
| B@kok | belirsiz | 2 | ≈ 2026-12-08 | - | aynı | ≈ normal · getiri +41.80% (B +38.16) ✓ · test %40 +10.42% (B +10.54) ✗  / ters · getiri +3 |
| B@s1 | geçmedi | 1 | ✗ 2026-12-08 | - | tek | ✗ normal · getiri +38.54% (B +42.20) ✗ · test %40 +10.75% (B +10.63) ✓  / ters · getiri +3 |
| B@s1b | geçmedi | 1 | ✗ 2026-12-08 | - | tek | ✗ normal · getiri +40.51% (B +42.20) ✗ · test %40 +10.58% (B +10.63) ✗  / ters · getiri +3 |
| B@sg15 | geçmedi | 1 | ✗ 2026-12-09 | - | tek | ✗ normal · getiri +43.81% (B +43.81) ✗ · test %40 +10.76% (B +10.76) ✗  / ters · getiri +3 |
| B@sgdef | geçmedi | 1 | ✗ 2026-12-09 | - | tek | ✗ normal · getiri +43.72% (B +43.81) ✗ · test %40 +10.68% (B +10.76) ✗  / ters · getiri +3 |
| BC | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +47.27% (B +45.44) ✓ · test %40 +13.78% (B +13.38) ✓  / ters · getiri +4 |
| BD | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +49.27% (B +37.78) ✓ · test %40 +20.18% (B +10.42) ✓  / ters · getiri +2 |
| BD3 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +31.27% (B +37.78) ✗ · test %40 +9.50% (B +10.42) ✗  / ters · getiri +29 |
| BD5 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +35.96% (B +37.78) ✗ · test %40 +10.28% (B +10.42) ✗  / ters · getiri +3 |
| BDY | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +43.21% (B +37.78) ✓ · test %40 +12.83% (B +10.42) ✓  / ters · getiri +4 |
| BDY5 | belirsiz | 1 | ≈ 2026-12-11 | - | tek | ≈ normal · getiri +40.41% (B +37.78) ✓ · test %40 +10.20% (B +10.42) ✗  / ters · getiri +4 |
| BE0 | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +57.36% (B +45.44) ✓ · test %40 +12.18% (B +13.38) ✗  / ters · getiri +6 |
| BE1 | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +61.75% (B +45.44) ✓ · test %40 +10.99% (B +13.38) ✗  / ters · getiri +6 |
| BMN | geçti, canlı değil | 2 | ✗ 2026-12-11 | ✓ 6/10 | ters | ✓ yıllık · tabanı geçtiği yıl 6/10 · toplam -5.2 (taban -13) · DD %5.7 (taban %5.7) |
| Boşluk dolumu Eagle Trader (portföy BD/BDY/BDY5) | geçmedi | 1 | - | - | tek | ✗ tabanı geçmedi (BD yola duyarlı, BDY DD %4,1, BDY5 test %40 altı) · bayrak kapalı |
| BP10 | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +43.96% (B +45.44) ✗ · test %40 +13.39% (B +13.38) ✓  / ters · getiri +4 |
| CA | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +45.44% (B +45.44) ✗ · test %40 +13.38% (B +13.38) ✗  / ters · getiri +4 |
| CD5 | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +45.44% (B +45.44) ✗ · test %40 +13.38% (B +13.38) ✗  / ters · getiri +4 |
| Dantes bobin / at nalı | bilgi | 1 | - | - | tek |  |
| Dipten dönüş formasyonu | bilgi | 1 | - | - | tek |  |
| DK | belirsiz | 2 | - | ≈ 5/10 | aynı | ≈ yıllık · tabanı geçtiği yıl 5/10 · toplam 235.8 (taban 90.8) · DD %8.7 (taban %5.9) |
| DPN | geçmedi | 3 | ≈ 2026-12-12 | ✗ 4/10 | ters | ✗ yıllık · tabanı geçtiği yıl 4/10 · toplam 65.5 (taban 90.8) · DD %5.5 (taban %5.9) |
| Düşen trend kırılımı | bilgi | 1 | - | - | tek |  |
| E200A | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +38.58% (B +38.58) ✗ · test %40 +10.54% (B +10.54) ✗  / ters · getiri +3 |
| E200B | geçmedi | 2 | ≈ 2026-12-12 | ✗ 4/10 | ters | ✗ yıllık · tabanı geçtiği yıl 4/10 · toplam 138.9 (taban 146.8) · DD %5.7 (taban %5.9) |
| EK | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +35.55% (B +37.78) ✗ · test %40 +11.00% (B +10.42) ✓  / ters · getiri +3 |
| EK2 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +35.30% (B +37.78) ✗ · test %40 +10.85% (B +10.42) ✓  / ters · getiri +3 |
| Elliott 3. dalga | bilgi | 1 | - | - | tek |  |
| Elliott 5. dalga | bilgi | 1 | - | - | tek |  |
| Elliott ABC | bilgi | 1 | - | - | tek |  |
| EMU | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +35.37% (B +37.78) ✗ · test %40 +10.85% (B +10.42) ✓  / ters · getiri +3 |
| ESB | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +34.32% (B +35.27) ✗ · test %40 +8.58% (B +8.70) ✗  / ters · getiri +29. |
| ESB2 | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +35.27% (B +35.27) ✗ · test %40 +8.70% (B +8.70) ✗  / ters · getiri +30. |
| Faktör: 52 hafta zirveye yakın ilk 10 | geçti, canlı değil | 1 | - | - | tek | ✓ kenar · 52 hafta zirveye yakın · ilk 10: yıllık %+36.2 (XU100 %+20.7) · XU100'ü geçen ay |
| Faktör: 52 hafta zirveye yakın son 10 (kaçın) | geçti, canlı değil | 1 | - | - | tek | ✓ kenar · 52 hafta zirveye yakın · son 10 (kaçın): yıllık %-34.0 (XU100 %+20.7) · XU100'ü  |
| Faktör: Düşük oynaklık ilk 10 | geçmedi | 1 | - | - | tek | ✗ kenar yok · Düşük oynaklık · ilk 10: yıllık %+22.9 (XU100 %+20.7) · XU100'ü geçen ay %53 |
| Faktör: Düşük oynaklık son 10 (kaçın) | geçmedi | 1 | - | - | tek | ✗ kenar yok · Düşük oynaklık · son 10 (kaçın): yıllık %-31.4 (XU100 %+20.7) · XU100'ü geçe |
| Faktör: Momentum 12-1 ilk 10 | geçmedi | 1 | - | - | tek | ✗ kenar yok · Momentum 12-1 · ilk 10: yıllık %-21.0 (XU100 %+20.7) · XU100'ü geçen ay %36  |
| Faktör: Momentum 12-1 son 10 (kaçın) | geçti, canlı değil | 1 | - | - | tek | ✓ kenar · Momentum 12-1 · son 10 (kaçın): yıllık %-21.4 (XU100 %+20.7) · XU100'ü geçen ay  |
| Faktör: Momentum 6-1 ilk 10 | geçmedi | 1 | - | - | tek | ✗ kenar yok · Momentum 6-1 · ilk 10: yıllık %+11.7 (XU100 %+20.7) · XU100'ü geçen ay %47 · |
| Faktör: Momentum 6-1 son 10 (kaçın) | geçmedi | 1 | - | - | tek | ✗ kenar yok · Momentum 6-1 · son 10 (kaçın): yıllık %-9.8 (XU100 %+20.7) · XU100'ü geçen a |
| FK | geçmedi | 2 | ≈ 2026-12-11 | ✗ 4/10 | ters | ✗ yıllık · tabanı geçtiği yıl 4/10 · toplam -29.1 (taban -13) · DD %5.7 (taban %5.7) |
| FKAC | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +23.92% (B +37.78) ✗ · test %40 +11.22% (B +10.42) ✓  / ters · getiri +2 |
| GEC0 | geçmedi | 1 | - | ✗ 1/10 | tek | ✗ yıllık · tabanı geçtiği yıl 1/10 · toplam -2.6 (taban 146.8) · DD %5.7 (taban %5.9) |
| Genişlik patlaması | bilgi | 1 | - | - | tek |  |
| GG70 | belirsiz | 1 | ≈ 2026-12-11 | - | tek | ≈ normal · getiri +38.36% (B +37.78) ✓ · test %40 +12.29% (B +10.42) ✓  / ters · getiri +3 |
| GÜÇLÜ AL teyitleri (puan≥85, mum, trend) | bilgi | 1 | - | - | tek |  |
| GÜÇLÜ SAT teyitleri | bilgi | 1 | - | - | tek |  |
| Haber etkisi puanı | bilgi | 1 | - | - | tek |  |
| HEP0 | geçmedi | 1 | - | ✗ 3/10 | tek | ✗ yıllık · tabanı geçtiği yıl 3/10 · toplam 65.6 (taban 146.8) · DD %9.4 (taban %5.9) |
| HMA | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +32.02% (B +38.43) ✗ · test %40 +8.83% (B +10.43) ✗  / ters · getiri +30 |
| HMD | geçmedi | 2 | ≈ 2026-12-12 | ✗ 5/10 | ters | ✗ yıllık · tabanı geçtiği yıl 5/10 · toplam 144.9 (taban 146.8) · DD %5.7 (taban %5.9) |
| HMK | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +38.58% (B +38.58) ✗ · test %40 +10.54% (B +10.54) ✗  / ters · getiri +3 |
| KAD21 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +41.92% (B +37.78) ✓ · test %40 +10.07% (B +10.42) ✗  / ters · getiri +4 |
| KAD8 | belirsiz | 4 | ≈ 2026-12-11 | ≈ 5/10 | aynı | ≈ yıllık · tabanı geçtiği yıl 5/10 · toplam 297.3 (taban 146.8) · DD %9.4 (taban %5.9) |
| KEL | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +37.74% (B +38.43) ✗ · test %40 +9.83% (B +10.43) ✗  / ters · getiri +38 |
| KEL2 | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +35.88% (B +38.43) ✗ · test %40 +8.33% (B +10.43) ✗  / ters · getiri +36 |
| KIR | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +42.71% (B +37.78) ✓ · test %40 +10.88% (B +10.42) ✓  / ters · getiri +3 |
| KIRK | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +36.73% (B +38.43) ✗ · test %40 +9.17% (B +10.43) ✗  / ters · getiri +36 |
| Kısa vade: endeks dönüş günü | bilgi | 1 | - | - | tek |  |
| Kısa vade: güçlü kapanış | bilgi | 1 | - | - | tek |  |
| Kısa vade: gün ≤−%4 düşen | bilgi | 1 | - | - | tek |  |
| Kısa vadeli dönüş kutusu (TRALT tipi) | bilgi | 1 | - | - | tek |  |
| LG | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +34.11% (B +37.78) ✗ · test %40 +12.38% (B +10.42) ✓  / ters · getiri +3 |
| LG1 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +34.54% (B +37.78) ✗ · test %40 +12.17% (B +10.42) ✓  / ters · getiri +3 |
| LG7 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +33.96% (B +37.78) ✗ · test %40 +12.26% (B +10.42) ✓  / ters · getiri +3 |
| LGA | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +36.50% (B +37.78) ✗ · test %40 +11.34% (B +10.42) ✓  / ters · getiri +3 |
| LH | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +45.52% (B +45.44) ✓ · test %40 +15.49% (B +13.38) ✓  / ters · getiri +3 |
| LOD | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +30.46% (B +37.78) ✗ · test %40 +10.65% (B +10.42) ✓  / ters · getiri +3 |
| MACD uyumsuzluğu | bilgi | 1 | - | - | tek |  |
| Model portföy tutuş listesi | bilgi | 1 | - | - | tek |  |
| MOMK | geçmedi | 2 | ≈ 2026-12-12 | ✗ 5/10 | ters | ✗ yıllık · tabanı geçtiği yıl 5/10 · toplam 140.5 (taban 146.8) · DD %6.4 (taban %5.9) |
| olay: ↳ +%7,5…9,5 (dolabilir) | belirsiz | 1 | - | - | tek | ≈ · 10g fark 0.41 · dönem 0.46/-0.51/0.81 · plasebo %87.6 |
| olay: ↳ ≥ +%9,5 (tavan, kapanışta dolmayabilir) | geçti, canlı değil | 1 | - | - | tek | ✓ · 10g fark 1.5 · dönem 3.96/0.67/0.35 · plasebo %100 |
| olay: 200 EMA altında (5 günde bir) | belirsiz | 1 | - | - | tek | ≈ kaçın · 10g fark -0.55 · dönem /-0.75/-0.59 · plasebo %0 |
| olay: 200 EMA yukarı geri kazanım | belirsiz | 1 | - | - | tek | ≈ · 10g fark 0.32 · dönem /-0.56/0.96 · plasebo %96.8 |
| olay: BASARISIZ | belirsiz | 1 | - | - | tek | ≈ kaçın · ort. R -0.058 · isabet %30 · 10g fazla %-1.46 · dönem 0.858/-0.037/-0.336 · plas |
| olay: EMA bulutu yeşile döndü (8 > 21) | belirsiz | 1 | - | - | tek | ≈ · 10g fark 0 · dönem -0.04/-0.54/0.26 · plasebo %44.6 |
| olay: Günlük ≥ +%7,5 (tavana yakın) | geçti, canlı değil | 1 | - | - | tek | ✓ · 10g fark 1.14 · dönem 2.82/0.31/0.44 · plasebo %100 |
| olay: HA yeşile döndü + MACD yukarı kesti | belirsiz | 1 | - | - | tek | ≈ · 10g fark 0.09 · dönem -0.7/0.52/-0.13 · plasebo %65.4 |
| olay: HMA DESTEK | geçmedi | 1 | - | - | tek | ✗ · ort. R -0.073 · isabet %31.8 · 10g fazla %-1.36 · dönem /0.417/-0.445 · plasebo %8.2 |
| olay: HMA GERI | geçmedi | 1 | - | - | tek | ✗ · ort. R -0.104 · isabet %30.5 · 10g fazla %-1.71 · dönem /0.471/-0.489 · plasebo %1.6 |
| olay: KIRILIM | belirsiz | 1 | - | - | tek | ≈ · ort. R 0.172 · isabet %47.5 · 10g fazla %-0.36 · dönem 0.522/0.11/0.004 · plasebo %77. |
| olay: KONS | belirsiz | 1 | - | - | tek | ≈ · ort. R 0.005 · isabet %68 · 10g fazla %0.24 · dönem 0.231/-0.056/-0.083 · plasebo %44. |
| olay: Momentum +%2…7,5, hacim ≥2× | belirsiz | 1 | - | - | tek | ≈ kaçın · 10g fark -0.36 · dönem -0.45/-1.17/0.29 · plasebo %0 |
| olay: ONAY | belirsiz | 1 | - | - | tek | ≈ · ort. R 0.204 · isabet %51.9 · 10g fazla %0.14 · dönem 0.87/0.152/-0.133 · plasebo %91. |
| olay: UT Bot AL (1, 10, HA) | belirsiz | 1 | - | - | tek | ≈ · 10g fark 0.25 · dönem -0.08/0.13/0.26 · plasebo %87.6 |
| ORB | geçmedi | 2 | ✗ 2026-12-12 | - | ters | ✗ normal · getiri +38.58% (B +38.58) ✗ · test %40 +10.54% (B +10.54) ✗  / ters · getiri +3 |
| OT | geçti, canlı değil | 1 | ✓ 2026-12-07 | - | tek | ✓ normal · getiri +36.88% (B +29.75) ✓ · test %40 +11.06% (B +10.81) ✓  / ters · getiri +3 |
| RC | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +58.70% (B +45.44) ✓ · test %40 +15.28% (B +13.38) ✓  / ters · getiri +4 |
| RR0 | belirsiz | 3 | ✗ 2026-12-11 | ≈ 7/10 | aynı | ≈ yıllık · tabanı geçtiği yıl 7/10 · toplam 367.8 (taban 146.8) · DD %10.8 (taban %5.9) |
| RR2 | belirsiz | 2 | ✗ 2026-12-11 | ≈ 6/10 | ters | ≈ yıllık · tabanı geçtiği yıl 6/10 · toplam 43.2 (taban -13) · DD %10.8 (taban %5.7) |
| RS80 | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +33.33% (B +37.78) ✗ · test %40 +11.02% (B +10.42) ✓  / ters · getiri +3 |
| RSI negatif uyumsuzluk + boyun | bilgi | 1 | - | - | tek |  |
| RSI pozitif uyumsuzluk + boyun | bilgi | 1 | - | - | tek |  |
| RSI2 dönüşü | bilgi | 1 | - | - | tek |  |
| RSI63 | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +38.58% (B +38.58) ✗ · test %40 +10.54% (B +10.54) ✗  / ters · getiri +3 |
| SAV0 (eski BMN, hatalı süzgeç: savunmada yeni giriş yok) | geçti, canlı değil | 2 | ✓ 2026-12-11 | - | ters | ✓ normal · getiri +38.38% (B +37.78) ✓ · test %40 +10.85% (B +10.42) ✓  / ters · getiri +3 |
| SC | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +45.44% (B +45.44) ✗ · test %40 +13.38% (B +13.38) ✗  / ters · getiri +4 |
| Simülatör B: BUGÜNKÜ KOD (taban: dip + zayıflama çıkışı) | bilgi | 1 | - | - | tek |  |
| Simülatör BC: + başabaş = giriş + maliyet | bilgi | 1 | - | - | tek |  |
| Simülatör E: + BC + MS + RR + WH birlikte | bilgi | 1 | - | - | tek |  |
| Simülatör F: düşüş rejiminde HİÇ alım yok | bilgi | 1 | - | - | tek |  |
| Simülatör G: düşüş rejiminde yalnız LİDER (RS≥5, MA50 üstü) | bilgi | 1 | - | - | tek |  |
| Simülatör H: + başarısız kırılım çıkışı (3 gün içinde girişin %1 altı) | bilgi | 1 | - | - | tek |  |
| Simülatör I: zayıflama çıkışı KAPALI (2026-11-22 öncesi kod) | bilgi | 1 | - | - | tek |  |
| Simülatör J: + TOBO kurulumu | bilgi | 1 | - | - | tek |  |
| Simülatör K: + genişlik patlaması → savunmadan erken çıkış | bilgi | 1 | - | - | tek |  |
| Simülatör KS: kart stopu/hedefi (motor profili, ~1×ATR) | bilgi | 1 | - | - | tek |  |
| Simülatör MS: + yarım satış birleşik istatistik (duraklatma + çarpan) | bilgi | 1 | - | - | tek |  |
| Simülatör NS: skordan rr + upside çıkarıldı | bilgi | 1 | - | - | tek |  |
| Simülatör R15: işlem başı risk %1,5 (taban %1) | bilgi | 1 | - | - | tek |  |
| Simülatör R2: işlem başı risk %2 | bilgi | 1 | - | - | tek |  |
| Simülatör RD: düşüşte risk yarıya inmesin (×1) | bilgi | 1 | - | - | tek |  |
| Simülatör RP: risk %1,5 + 2 pozisyon fazla | bilgi | 1 | - | - | tek |  |
| Simülatör RR: + risk çarpanı ortalama R (birleşik istatistik) | bilgi | 1 | - | - | tek |  |
| Simülatör RS1: risk %1,5 + KISA VADE (S1) | bilgi | 1 | - | - | tek |  |
| Simülatör S1: + KISA VADE: dönüş günü + güçlü kapanış (≤3 poz, 3 gün) | bilgi | 1 | - | - | tek |  |
| Simülatör S2: + KISA VADE: yalnız endeks dönüş günü | bilgi | 1 | - | - | tek |  |
| Simülatör S3: + gün ≤−%4 düşeni alma | bilgi | 1 | - | - | tek |  |
| Simülatör S4: + S1 + S3 | bilgi | 1 | - | - | tek |  |
| Simülatör SV: + KISA VADE (vade ölçümü): 5. dalga + 52h zirve + 3. dalga (≤3 poz, 3 gün) | bilgi | 1 | - | - | tek |  |
| Simülatör WH: + motorun 'bekle' uyarısına limit emir (dip hariç) | bilgi | 1 | - | - | tek |  |
| SKER0 | geçmedi | 2 | ≈ 2026-12-11 | ✗ 5/10 | ters | ✗ yıllık · tabanı geçtiği yıl 5/10 · toplam 143 (taban 146.8) · DD %5.9 (taban %5.9) |
| SOG1 | geçmedi | 1 | - | ✗ 3/10 | tek | ✗ yıllık · tabanı geçtiği yıl 3/10 · toplam 90.8 (taban 146.8) · DD %5.9 (taban %5.9) |
| ST | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +51.61% (B +51.61) ✗ · test %40 +15.66% (B +15.66) ✗  / ters · getiri +4 |
| SWS | geçmedi | 1 | ✗ 2026-12-11 | - | tek | ✗ normal · getiri +33.38% (B +37.78) ✗ · test %40 +8.97% (B +10.42) ✗  / ters · getiri +33 |
| Tarama 15 dk vs günlük | bilgi | 1 | - | - | tek |  |
| Tek lider tema | bilgi | 1 | - | - | tek |  |
| Temalar: ilk 3 tema | bilgi | 1 | - | - | tek |  |
| Temalar: son 3 tema | bilgi | 1 | - | - | tek |  |
| TICK | geçmedi | 1 | ✗ 2026-12-12 | - | tek | ✗ normal · getiri +35.24% (B +35.27) ✗ · test %40 +8.71% (B +8.70) ✓  / ters · getiri +30. |
| TOBO | bilgi | 1 | - | - | tek |  |
| TTM | geçmedi | 2 | ✗ 2026-12-12 | - | ters | ✗ normal · getiri +38.58% (B +38.58) ✗ · test %40 +10.54% (B +10.54) ✗  / ters · getiri +3 |
| UZ5 | geçmedi | 3 | ✗ 2026-12-06 | - | aynı | ✗ normal · getiri +37.78% (B +38.89) ✗ · test %40 +11.11% (B +10.73) ✓  / ters · getiri +3 |
| UZ8 | geçmedi | 1 | ✗ 2026-12-06 | - | tek | ✗ normal · getiri +35.98% (B +40.59) ✗ · test %40 +13.60% (B +13.84) ✗  / ters · getiri +3 |
| VİOP XU030 motor yönü (AL/SAT dönüşü, her gün) | geçmedi | 1 | - | - | tek | ✗ kenar yok · 4 yıl, ayrık pencereler: AL/SAT dönüşü ve yönde kalınan günler 1/5/10g fazla |
| Vur-kaç 9 fikir (hisse düzeyi, gün içi) | bilgi | 1 | - | - | tek | yalnız BOŞLUK (−%2…−%9,5) kenar: +%0,94/işlem, ✓✓✓, plasebo %100 · öteki 8 fikir kenar yok |
| WH | geçmedi | 2 | ✗ 2026-12-06 | - | ters | ✗ normal · getiri +48.17% (B +51.61) ✗ · test %40 +15.99% (B +15.66) ✓  / ters · getiri +4 |
| XKP@kp | geçmedi | 1 | ✗ 2026-12-08 | - | tek | ✗ normal · getiri +34.47% (B +42.20) ✗ · test %40 +10.69% (B +10.63) ✓  / ters · getiri +3 |
| XRR | geçmedi | 3 | ✗ 2026-12-08 | - | aynı | ✗ normal · getiri +34.12% (B +42.20) ✗ · test %40 +9.22% (B +10.63) ✗  / ters · getiri +28 |
| XSK | belirsiz | 3 | ≈ 2026-12-08 | - | ters | ≈ normal · getiri +42.57% (B +42.20) ✓ · test %40 +10.92% (B +10.63) ✓  / ters · getiri +3 |
| XU030 ani dönüş (5 dk, ≥1,5 ATR) | bilgi | 1 | - | - | tek |  |
| XU100 dağıtım günü (IBD) | geçmedi | 1 | - | - | tek | ✗ kenar yok · 10 yıl, en iyi 6+ gün −1,36 puan, plasebo %92 (bot/dagitim-olc.md) |
| Yükselen trend (MA20>MA50) | bilgi | 1 | - | - | tek |  |
| Z52 | geçmedi | 2 | ✗ 2026-12-12 | ✗ 3/10 | aynı | ✗ yıllık · tabanı geçtiği yıl 3/10 · toplam 151.7 (taban 146.8) · DD %5.9 (taban %5.9) |
