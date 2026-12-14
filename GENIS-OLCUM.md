# 2017 → bugün geniş ölçüm: ne işe yaradı, ne yaramadı (2026-12-12)

Tam sayılar: [arsiv/olcum/GENIS-OLCUM-TABLO.md](arsiv/olcum/GENIS-OLCUM-TABLO.md) (61 kural × 4 vade, otomatik). Üretici: `node tools/genis-olc.mjs --yaz`.

## Nasıl ölçüldü
- **Veri:** 566 hisse, 2017-01-02 → 2026-09-11. Son 3 ay kapalı tutuldu (ileride bakmak için). Her hafta TL hacmine göre ilk 200 hisse evrende; o gün evrende olmayan hisse sayılmaz, yani batan/düşen hisseler de içeride.
- **Motor:** canlı motorun (getSignals) her hisse için her günkü kararı yeniden hesaplandı; 985.029 hisse-gün.
- **Fark puanı:** kuralın tetiklendiği günden sonraki N günde hisse XU100'ü kaç puan geçti, eksi aynı yıl rastgele bir günün aynı değeri, eksi %0,2 maliyet. Sıfırın üstü = kural rastgele seçimden iyi.
- **Seçim / sınama:** kural 2017–2022'de bulundu, 2023–2026'da sınandı. İkisinde de aynı yön yoksa güvenilmez.
- **Karar:**
  - ✓: iki dönem de +, yılların ≥ %70'i +, plasebo ≥ %95.
  - ✓ kaçın: tersi.
  - ≈: aynı yön ama şart eksik.
  - ✗: dönemler ters.
- Tablolarda "seçim / sınama" yazan sütunlar fark puanıdır.

## 1. Çok iyi sonuç verenler (her vadede ya da çoğunda ✓)

| Kural | Ne demek | 1 gün | 5 gün | 20 gün | 60 gün |
|---|---|---|---|---|---|
| **52 hafta zirve kırılımı** | Bugünkü tepe son 1 yılın tepesini ilk kez aştı | +0,6 / +0,7 ✓ | +1,3 / +0,9 ✓ | **+2,4 / +2,8 ✓** | **+1,9 / +5,0 ✓** |
| **Motor AL, RSI ≥ 63** | Motorun AL'i, RSI 63'ün üstündeyken | +0,3 / +0,4 ✓ | +0,8 / +0,8 ✓ | **+1,6 / +2,0 ✓** | **+1,7 / +4,0 ✓** |
| 52 hafta zirvesine %5 yakın | Fiyat yıllık zirvenin %5 altında ya da üstünde | +0,4 / +0,4 ✓ | +1,0 / +0,8 ✓ | +1,9 / +2,4 ✓ | +1,9 / +4,5 ≈ |
| SMA50'den ≥ 5 ATR uzak | "Aşırı uzamış" hisse | +0,3 / +0,6 ✓ | +1,0 / +1,3 ✓ | **+2,4 / +3,4 ✓** | ✗ |
| RSI14 > 70 | "Aşırı alım" | +0,3 / +0,3 ✓ | +0,8 / +0,8 ✓ | +1,8 / +2,4 ✓ | ≈ |
| Motor AL güven ≥ 75 | Motorun yüksek güvenli AL'i | +0,2 / +0,2 ✓ | +0,4 / +0,4 ✓ | +0,9 / +0,7 ✓ | +1,4 / +1,6 ✓ |
| Motor AL trend kurulumu | Haftalık trend yukarıyken AL | +0,2 / +0,2 ✓ | +0,4 / +0,4 ✓ | +0,8 / +0,7 ✓ | +1,3 / +1,3 ✓ |
| Motor AL, EMA200 üstünde | | +0,1 / +0,2 ✓ | +0,3 / +0,4 ✓ | +0,7 / +0,6 ✓ | +1,2 / +1,2 ✓ |
| Dizilim fiyat > EMA21 > EMA50 > EMA200 | Tam yükselen trend | +0,1 / +0,1 ✓ | +0,4 / +0,4 ✓ | +1,1 / +1,2 ✓ | +1,6 / +2,0 ≈ |
| ADX > 25 ve +DI > −DI | Güçlü yukarı trend | ✓ | ✓ | +0,8 / +0,9 ✓ | ≈ |
| 20 gün kırılımı (Donchian) | | +0,3 / +0,4 ✓ | ✓ | +1,1 / +1,2 ✓ | ≈ |
| Bollinger üst bant üstü kapanış | | ✓ | ✓ | +0,8 / +0,8 ✓ | ≈ |
| Güçlü kapanış (+%3, günün üst %10'u) | | **+0,6 / +0,7 ✓** | +0,8 / +0,5 ✓ | ≈ | ✗ |
| Altın kesişim (SMA50 > SMA200) | | ✗ | ≈ | ≈ | +1,8 / +3,3 ✓ |
| Kırılım → retest onayı | | ≈ | ✗ | ≈ | +5,9 / +3,2 ✓ (n 286) |
| **Motor dip AL, XU100 panikteyken** | Endeks 60 günlük zirvesinden ≥ %20 aşağı | ✗ | ≈ | **+11,8 / +3,3 ✓** | **+17,9 / +12,1 ✓** (n 51) |

**Vadeye göre en iyiler:**
- **Günlük (1 gün):** güçlü kapanış ve 52 hafta zirve kırılımı.
- **Kısa (5 gün):** aşırı uzama, 52 hafta zirve kırılımı ve zirveye yakınlık.
- **Orta (20 gün):** aşırı uzama, 52 hafta zirve kırılımı, RSI > 70, motor AL RSI ≥ 63.
- **Uzun (60 gün):** 52 hafta zirve kırılımı, motor AL RSI ≥ 63, altın kesişim, panik dibi.

**Anlamı:** BIST'te kazandıran şey güç. Güçlü hisse güçlü kalıyor, "tepeden alma" korkusu bu piyasada para kaybettiriyor.

## 2. Kaçınılacaklar (iki dönemde de kötü)

| Kural | 5 gün | 20 gün | 60 gün |
|---|---|---|---|
| Motor SAT | −0,4 / −0,4 | −0,8 / −0,9 | −1,4 / −1,5 (her vadede ✓ kaçın: SAT doğru çalışıyor) |
| **Motor dip AL, panik dışında** | −0,7 / −0,5 | −1,8 / −1,0 | −5,0 / −1,2 |
| Bollinger alt bant altı kapanış | −0,6 / −1,2 | −1,0 / −1,1 | ≈ |
| Supertrend aşağı döndü | −0,3 / −0,7 | −1,7 / −0,8 | −1,9 / −2,1 |
| 3 ay momentum son %10 | −0,4 / −0,3 | ≈ | −4,0 / −3,8 |
| EMA200 aşağı kırılım | −0,4 / −0,7 | −0,4 / −0,6 | ✗ |
| Başarısız kırılım | ≈ | −1,3 / −2,5 | ≈ |
| Stokastik 20 altı yukarı kesişim | ≈ | −0,6 / −0,6 | −1,3 / −1,4 |
| RSI2 < 10 (Connors geri çekilme) | −0,3 / −0,3 | ≈ | ✗ |

## 3. Senin itirazın: EMA200 altında almak

| | 20 gün | 60 gün |
|---|---|---|
| Motor AL, EMA200 üstünde | +0,7 / +0,6 ✓ | +1,2 / +1,2 ✓ |
| Motor AL, EMA200 altında | −0,5 / −0,9 ≈ kaçın | −2,1 / −1,0 ✓ kaçın |
| Motor dip AL, EMA200 altında | −0,8 / −0,9 ✓ kaçın | −3,4 / −0,8 |
| **Motor dip AL, XU100 panikte** | **+11,8 / +3,3 ✓** | **+17,9 / +12,1 ✓** |
| Motor dip AL, panik dışında | −1,8 / −1,0 ✓ kaçın | −5,0 / −1,2 ✓ kaçın |
| EMA200'ün %20+ altında (derin iskonto) | ✗ | −0,7 / −4,2 ≈ kaçın |

**Sonuç:** sen 2018 ve 2020 gibi çöküş diplerinde haklısın; o günlerde EMA200 altından dip almak 9 yılın en kârlı işi. Olağan zamanda, tek tek hisse düşerken EMA200 altından almak kaybettiriyor. Ayıran şey endeksin panikte olup olmaması. Bu, deney DPN olarak kuruldu (aşağıda).

Panik günleri (XU100 60 günlük zirvenin ≥ %20 altı): 2018 Haziran–Temmuz'da birkaç gün, 2019 Mayıs, 2020-03-12 → 04-21, 2021 Aralık, 2023 Şubat, 2024 Ekim, 2026-10-19 → 12-09.

## 4. Rejimlere göre neler işe yaradı (20 gün fark, pencere içi tabana göre)

**2018 ayısı** (2018-01-29 → 08-16, XU100 −%27,9)
- İyi: ölüm kesişimi +3,7, RSI < 30 +2,8, hacimli kırılım +2,7, HA + MACD +2,3, 52 hafta zirvesine yakın +2,0.
- Kötü: aşırı uzama −1,1 (60 günde −14,7!), trendde 3 gün düşüş −3,0, motor dip AL −0,7.
- Yorum: ayıda aşırı uzamış hisse sert düşüyor, "aşırı uzama" ayıda tek başına tehlikeli.

**2018 dibi sonrası dönüş** (2018-08 → 11)
- İyi: altın kesişim +17,4, 52 hafta zirve kırılımı +12,2, motor AL karşı-trend +10,5, aşırı uzama +6,1, motor AL EMA200 üstünde +3,9.
- Kötü: motor AL EMA200 altında −0,9, panik dibi formasyonu −1,1.
- Yorum: dönüşte en hızlı gidenler, dipten önce güçlenmiş olanlar.

**2020 dibi sonrası dönüş** (2020-03 → 06)
- İyi: 60 günlük zirveden −%25 + RSI < 30 + yeşil dönüş +10,9, motor dip AL EMA200 altında +8,8, RSI 30'u yukarı kesti +8,5, motor dip +8,4, EMA200'ün %20+ altı +8,1.
- Kötü: motor AL karşı-trend −3,7, trendde 3 gün düşüş −5,2.
- Yorum: gerçek panik dibinde dip alımı açık ara en iyi.

**2022 boğası** (2022 tüm yıl, XU100 +%186)
- İyi: 200 HMA geri kazanım +8,5 (n 88), 52 hafta zirvesine yakın +2,1, zirve kırılımı +1,8, aşırı uzama +1,7, RSI > 70 +1,7, kırılım-retest +1,7, motor AL RSI ≥ 63 +1,6.
- Kötü: EMA200'ün %20+ altı −5,4, 52 hafta dibine yakın −3,7, 3 ay momentum son %10 −3,3, RSI < 30 −2,9.
- Yorum: boğada zayıf hisse zayıf kalıyor; dip alımı boğada en kötü iş.

**En hızlı dönenlerde neler önceden vardı** (kaldıraç = kazananlarda görülme oranı / tüm evrende görülme oranı; kazanan sayısı küçük, yalnız ipucu):
- **2018 dibinden 60 günde en iyi 20 hisse (ort. +%79):** başarısız kırılım 3,3×, Connors RSI2 1,8×, 3 ay momentum son %10 1,8×, hacimli kırılım 1,8×, panik dibi formasyonu 1,7×, motor AL trend 1,6×.
- **2020 dibinden en iyi 17 hisse (ort. +%151):** HA + MACD 2,5×, ADX güçlü trend 1,5×, EMA 8/21 bulutu 1,5×, Supertrend yukarı 1,3×, 200 HMA geri kazanım 1,3×.
- **2022'nin en iyi 20 hissesi (ort. +%380):** 200 HMA geri kazanım 2,0×, hacimli kırılım 1,5×, Supertrend yukarı 1,1×, 3 ay momentum ilk %10 1,1×. RSI < 30 ve panik dibi formasyonu kazananların hiçbirinde yok (0×).

## 5. Eagle Trader deneyleri (12 ay, saatlik, taban B)

| Deney | Ne | Getiri (B +%37,8 / +%38,4) | Net ₺/poz (B +486 / +490) | Karar |
|---|---|---|---|---|
| **DPN** | Dip kurulumu yalnız XU100 panikteyken | **+%40,9 / +%41,4** | **+1.320 / +1.413** | ≈ (4 ölçütü geçti, çoklu deneme düzeltmesi geçmedi; olasılık %84) |
| **KAD8** | %25 + %25 kâr al, stop girişe, kalan EMA8 kapanışında çık | **+%44,5 / +%44,7** | **+1.188 / +1.213** | ≈ (olasılık %89 / %86) |
| FK | Faiz kapısı | aynı | +818 / +1.162 | ⚠ GEÇERSİZ (9 yıl): 2017–22'ye sabit %39 faiz uygulandı; tarihsel faiz serisi olmadan ölçülmez (Gemini 2026-12-13) |
| KIR, KIRK, HMA, EK, EK2, EMU, RS80, LOD, SWS, KAD21 | Swing prompt'u ve kırılım | | hepsi tabanın altında | ✗ → kodu silindi |
| AX7, AX5, ADR2 | | B ile aynı | | etkisiz → kodu silindi |

## 6. Bekleyen: 9 yıllık Eagle Trader koşusu (çalışıyor)
- Her yıl 500.000 ₺ ile sıfırdan; ölçüt faiz hariç işlem kârı.
- Senaryolar: B, DPN, KAD8, DPN+KAD8, BMN, SOG0, RR0, RR2, FK. Ayrıca geç giriş süzgeci kapalı (GG0) ile B, DPN, KAD8, DPN+KAD8.
- Sonuç: yıl yıl tablo, tabanı kaç yılda geçtiği, en kötü düşüş.

## 7. Bu sonuçlara göre öneri (karar senin, canlıya hiçbiri onaysız girmez)
1. **Sivrilt:** 52 hafta zirve kırılımı ve zirveye yakınlığı motorda ayrı, öncelikli AL kurulumu yap (her vadede ✓, 60 günde +5,0).
2. **Sustur:** panik dışındaki dip AL'leri (DPN). 12 ay ≈, 9 yıl ölçümü her vadede ✓ kaçın.
3. **Geç giriş süzgecini (RSI ≥ 63 → girme) kaldırmayı düşün:** elediği sinyaller 9 yılın en iyi AL'leri. GG0 9 yıllık koşusu karar verecek.
4. **KAD8:** 9 yıl da aynı yönde çıkarsa canlıya.
5. **Ayıda aşırı uzama tehlikeli:** 2018 ayısında 60 günde −14,7. Aşırı uzama ancak XU100 düşüş rejiminde değilken bir artı olmalı; ayrıca ölçülecek.

## 2026-12-12 · 9 yıllık yıllık Eagle Trader koşusu (her yıl 500.000₺'den, faiz hariç işlem kârı %)
Kaynak: `node bot/portfolio-sim.mjs 2017-01-02 --cache=~/.cache/eagle-2017.json --bitis=2026-09-11 --yillik` → `bot/yillik-2017-A.json` (bugünkü motor) · `--off=rsi` → `bot/yillik-2017-G.json` (geç giriş süzgeci kapalı). Koşu soğuma canlıya alınmadan başladı (B'de soğuma açık).

| Senaryo | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 | Toplam | B'yi geçtiği yıl | En kötü DD |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B (bugünkü motor) | −10,95 | +0,60 | −7,46 | +12,84 | −4,68 | −0,20 | −2,04 | +0,71 | −3,36 | +1,49 | **−13,0** | − | %5,7 |
| **GG0 (geç giriş süzgeci kapalı)** | −2,92 | +5,31 | −3,48 | +17,12 | +22,67 | +26,45 | +4,84 | +16,09 | −3,42 | +8,16 | **+90,8** | **9/10** | %5,9 |
| SOG0 (soğuma kapalı, canlıya alındı) | −12,50 | +2,44 | +0,16 | +19,22 | −5,81 | −0,20 | +1,58 | +1,32 | +2,35 | +1,19 | +9,7 | 6/10 | %5,7 |
| KAD8 | −13,47 | −1,71 | +2,07 | +51,71 | −4,65 | +3,07 | +9,09 | −1,73 | +0,80 | +6,37 | +51,5 | 7/10 | %9,7 |
| KAD8 + GG0 | −4,70 | +4,78 | +15,29 | +96,85 | +9,21 | +90,70 | +6,68 | +6,10 | −19,28 | +14,04 | +219,7 | 5/10 (GG0'a göre) | %8,6 |
| DK (DPN + KAD8) | −12,01 | −2,22 | +0,34 | +51,79 | −0,97 | +1,34 | +8,27 | +1,01 | −4,42 | +6,46 | +49,6 | 7/10 | %9,7 |
| DK + GG0 | −3,09 | +4,37 | +15,87 | +98,50 | +17,69 | +92,93 | +6,43 | +4,82 | −13,16 | +11,44 | +235,8 | 5/10 (GG0'a göre) | %8,7 |
| DPN | −11,08 | +0,53 | −6,96 | +14,36 | −0,52 | −0,76 | −0,92 | −0,84 | −1,77 | +1,75 | −6,2 | 6/10 | %5,7 |
| DPN + GG0 | −2,99 | +0,83 | −2,84 | +18,30 | +12,67 | +25,72 | +6,47 | +10,12 | −11,55 | +8,74 | +65,5 | 4/10 (GG0'a göre) | %5,5 |
| RR0 | +2,11 | −14,27 | +19,50 | +0,32 | +8,85 | +50,28 | −6,82 | +1,20 | −9,47 | +13,07 | +64,8 | 6/10 | %9,4 |
| RR2 | +7,07 | −15,54 | +11,94 | −2,88 | +3,37 | +41,29 | −1,56 | −3,02 | −11,00 | +13,50 | +43,2 | 6/10 | %10,8 |
| BMN | −10,99 | −1,03 | −2,77 | +13,98 | −3,75 | +1,74 | −0,16 | −0,57 | −4,23 | +2,60 | −5,2 | 6/10 | %5,7 |
| FK (2023 öncesi geçersiz: sabit %39 faiz) | −8,77 | +0,45 | −7,52 | −1,53 | −9,51 | −0,18 | −1,27 | +1,49 | −3,36 | +1,11 | −29,1 | 4/10 | %5,7 |

## 2026-12-12 · 12 aylık deneyler (#242 / #244, her biri ayrı koşu)
| Deney | Sonuç | Not |
|---|---|---|
| KEL, KEL2 (Kelly boyutu) | ✗ | Deflated Sharpe %0,5 / %0,2 |
| HMK (HMM çalkantıda savunma) | ✗ | Tabanla aynı |
| HMD (dip yalnız HMM çalkantıda) | ≈ | Getiri +41,02 / +41,56 (B +38,58 / +39,05), net/poz +1.203₺ (B +458₺), DSR %4, BH ✗ |
| E200B (200 EMA altı giriş yok, dip dahil) | ≈ | +40,44 / +41,01, net/poz +1.039₺, DSR %3 |
| MOMK (hacimli momentum kapanışı giriş yok) | ≈ | +39,12 / +39,62, DD %1,3 (B %1,5), DSR %2 |
| E200A, Z52, RSI63 | Tabanla birebir aynı | Geç giriş süzgeci (RSI ≥ 63) bu adayları sinyal aşamasında siliyor: 52H zirve kırılımı ve RSI ≥ 63 adayı Eagle'a hiç gelmiyor |
| ORB, TTM (ikinci ölçüm) | Tabanla birebir aynı | entryClose canlıda: gün içi yeni giriş yok, süzgecin etkisi olamaz. 7 Aralık ✓ ölçümü entryClose öncesiydi |

## Bayrak kanıtı (2026-12-12, #248, 12 ay saatlik, 500.000₺, faiz hariç toplam · tek ölçüm)
| Senaryo | Toplam | DD | Poz | Net/poz | Bayrağın etkisi |
|---|---|---|---|---|---|
| B (tüm canlı bayraklar) | +44,28 | 4,2 | 179 | +123₺ | |
| RR0 (R:R≥3 kapalı) | +28,69 | 4,3 | 291 | −187₺ | R:R≥3 **yarıyor** (+15,6 puan) |
| SKER0 | +44,43 | 4,2 | 179 | +131₺ | etkisiz |
| KP0 (kapanışta giriş kapalı) | +44,28 | 4,2 | 179 | +123₺ | etkisiz (birebir aynı) |
| SOG1 (soğuma geri) | +50,65 | 4,2 | 130 | +316₺ | soğuma kaldırma **zarar** (−6,4 puan) |
| GEC0 (geç giriş Eagle'da yok) | +50,77 | 2,5 | 117 | +323₺ | gecAl **zarar** (−6,5 puan, DD +1,7) |
| HEP0 (hepsi kapalı) | +59,05 | 2,7 | 180 | +470₺ | bayrak paketi bir bütün olarak −14,8 puan |
ESB (portföy kötü gün bütçesi %1,5): deney ✗ → eklenmez. 9 yıllık aynı karşılaştırma koşuyor (bayrak-9).

## 9 yıl ikinci tur + bayrak kanıtı (2026-12-12, taban = coolOff + gecAl canlı, toplam faiz hariç %, yıllık kapı)
Taban B +146,8 (ilk turdaki taban −13,0). GEC0 −2,6 (1/10 ✗) → geç giriş 9 yılda büyük kazandırıyor, kalır. SOG1 +90,8 (3/10 ✗) → soğuma kaldırma doğru. SKER0 +143 (5/10 ✗) etkisiz. RR0 +367,8 (7/10, DD 10,8 ↔ 5,9) ≈. KAD8 +297,3 (5/10, DD 9,4) ≈. HMD 144,9 · E200B 138,9 · Z52 151,7 (3/10) · MOMK 140,5 → hepsi ✗. HEP0 (hepsi kapalı) +65,6 ✗.

## Karşılaştırılabilirlik notu (2026-12-13, #255, Codex denetimi)
- "Bayrak kanıtı 12 ay" (yukarıda) = `portfolio-sim 12ay --saatlik`, **2025-12-12 → 2026-12-11, 250 işlem günü, saatlik yol, tek 500.000₺**. Codex'in "9 ay" dediği pencere `tools/deney.mjs`'in (son 3 ay kapalı dönem) penceresidir; bu tablo değil.
- "9 yıl ikinci tur" = `portfolio-sim --yillik`, **günlük yol, 2017-01-02 → 2026-09-11, 2026 yalnız 173 işlem günü** (on tam yıl değil), her yıl ayrı 500.000₺. "Toplam" = yıllık yüzdelerin toplamı, **bileşik değil**; bileşik ve faiz dahil toplam artık `tools/yillik-kapi.mjs` çıktısında ayrı sütun.
- İki ölçüm mod (saatlik ↔ günlük), pencere (Aralık sonu ↔ Eylül) ve sermaye kurgusu bakımından farklı: **aynı bayrak için ters yön çıkması çelişki kanıtı değil, karşılaştırılamazlık**. Canlı ayar bu nedenle değiştirilmedi. Doğru karşılaştırma: aynı bitiş tarihi ve aynı modla yeniden ölçüm (öneri, onay bekliyor).
- Yıllık kapı walk-forward değildir (sabit kural her yıl ayrı sınanır).
- Evren: yerel 2017 verisinde 586 hissenin hiçbiri 30 günden uzun süredir verisiz değil → borsadan çıkan hisse yok, **hayatta kalma yanlılığı var** (sonuçlar iyimser olabilir). Eksik veri uydurulmadı.
- Bundan sonra her ölçüm dosyasında `meta` (pencere, işlem günü, eksik yıl, mod, evren, canlı bayraklar, senaryo ayarı, maliyet, tohum, commit SHA, önbellek adı/boyutu) yazılır (`bot/olcum-meta.mjs`). Eski dosyalarda meta yok: koşulları doğrulanamaz olarak işaretlenir.
- Olay ölçümü (genis-olc): eski "plasebo" bağımsızlık varsayar; yeni "küme" sütunu ufuk uzunluğunda tarih bloğu kümeli bootstrap (tohum 20261213). Eski ve yeni kararlar ayrı sütunda; birleştirilmedi. Eski olay sonuçları yeni yöntemle yeniden koşulmadıkça "küme" sütunu boştur.

## Olay boşluğu + Stage-2 (2026-12-13, #255, ABD evx/hold) · `node tools/genis-olc.mjs --olay --yaz --kaydet`
Pencere 2017-01-02 → 2026-09-11 (seçim ≤ 2022, sınama sonrası) · evren haftalık TL hacmi ilk 200 · hayatta kalma yanlılığı var · küme = ufuk uzunluğunda tarih bloğu kümeli bootstrap (tohum 20261213).
| Kural | 1g sınama | 5g | 20g | 60g | Kümeli karar |
|---|---|---|---|---|---|
| Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200↑) | +0,10 | +0,30 | +1,06 | +1,96 | ✓ dört ufukta (küme %97–98) |
| Olay boşluğu ≥ %4 + hacim ≥ 3× | −0,58 | −1,35 | −3,50 | −5,28 | ✓ kaçın 1g/5g (küme %3–5); 20g/60g ✗ (seçim dönemi +) |
| ↳ boşluk gün içinde satıldı | −1,35 | −2,98 | −4,84 | −7,26 | ✓ kaçın dört ufukta (küme %0) |
| ↳ boşluk yükselişle kapandı | +0,53 | +1,38 | | | 1g ✓ → ≈ (küme %84: bağımsız plasebo abartıyordu) |
| Stage-2'ye yeni giriş | +0,18 | +0,12 | −0,69 | | ✗ |
Yorum: hacimli boşluk yukarı açılışı ALMAK zararlı; özellikle gün içinde satılan boşluk en güçlü "kaçın" bulgusu. Stage-2 trend sürekli ama küçük pozitif (maliyet sonrası 20–60 g'de anlamlı). Canlıya hiçbir şey alınmadı; Eagle'da "bosluk" kurulumu ve Stage-2 sıralaması için deney önerisi BEKLEYEN'de.

## Geçersiz ölçüm işaretleri (2026-12-13, #256, Gemini denetimi)
- **FK (faiz kapısı) 9 yıl:** 2017–2022'ye bugünkü %39 faiz uygulandı → geçersiz; tarihsel TL mevduat/politika faizi serisi olmadan ölçülmez. 12 ay (2025–26) ölçümü geçerli kalır.
- **ORB/TTM ikinci ölçüm:** entryClose açık → gün içi giriş yok → tabanla birebir aynı = ölçüm değil. Gün içi girişe izin veren tabanla ölçülmeden karar verilmez.
- **avgR (yıllık JSON'lar):** bkz. aşağıdaki "avgR düzeltmesi" (aykırı küçük risk).

## avgR düzeltmesi (2026-12-13, #256, Gemini denetimi)
- **Kök neden:** piramit eklemesi (`run.mjs` PYRAMIDING, +%4 ve hâlâ AL) lotu büyütüyor ama `risk0` (R paydası) yalnız ilk girişin riskini tutuyordu. KAD8 2022 dökümünde TUKAS@2022-08-18: ilk giriş 46 lot, risk 3₺ (nakit azdı); ekleme +49.722 lot (~2.500₺ risk) → son parça 4.448 R → yıl ortalaması 46,84 R (medyan 0,1 R). 2026 satırlarındaki 3,9–4,72 aynı kökten.
- **Düzeltme:** eklemenin riski `risk0`'a eklenir (`ps.risk0 += addQ × pyrSl`); test `bot/runpaper.test.mjs` "avgR küçük risk". Yalnız R istatistiği değişir: canlı karar yolu (lot, stop, giriş/çıkış) aynı (riskMultR/kelly kapalı).
- **Eski yıllık JSON'lardaki avgR geçersiz** (yil2-A/B). Getiri, DD ve pozisyon sayısı etkilenmez. Gerçek avgR: GitHub Actions `deney.yml` tur=islem (KAD8 2022, B 2026) ile yeniden hesaplanacak; sonuç bot/deney-ci/'ye yazılır.

## Denetim deney paketi (2026-12-14, #304, kullanıcı: "1 hariç diğerlerine katılıyorum … hisse tarafında en iyi al sonuçlarını verirken sadeleştirmek")
- **CI'da (canlı bayrak değişmez):** deney 12 ay saatlik + 9 yıl yıllık: PYR1 (piramit ≤ ilk lot) · KES15 (dip olmayan AL yalnız kesitsel ilk %15: 52H yakınlık + 12-1 momentum, önceki gün) · STG2 (dip olmayan AL yalnız Stage-2 bağlamı) · DPN · GEC0 (yalnız 12 ay) · ABL0 (SEK + SKER kapalı) ↔ ABL1 (SEK + SKER + MPT + RSI63 önceliği açık) · KAD8 (yıllık, düzeltilmiş avgR). Sektör RS kesitsel sıraya henüz girmedi (geçmiş tema üyeliği yok).
- **coklu-kapi:** p'si olmayan satırlar ayrı aile (BH'ye girmez, DSR deneme sayısına girer). 2026-12-14: p'li 66 · p'siz 84 · BH'den geçen 1/66 (GARCH) · DSR ✗ hepsi (GARCH %39) · PBO 0,143 (6 deneme × 184 gün) ✓.
- **Temettü/bedelsiz doğrulaması** (`node tools/temettu-dogrula.mjs`, 147 hisse, 2017→): fiyatlar temettüye göre düzeltilmemiş, ama düşüş olay günü kapanışından ÖNCE (olay günü XU100-fazla −%2,85, verime eğim −0,76; ertesi gün eğim −0,09). OLAYF kapanış girişli ölçümünde mekanik hata yok → temettü "kaçın" gerçek davranış. Bedelsiz/bölünme: 142 olayın 2'sinde (IZFAS 2025-12-09, SNPAM 2025-07-29) olay günü +%38–47 sıçrama = Yahoo düzeltme hatası → veto ölçümünde |olay günü| > %25 olaylar dışlanmalı.
