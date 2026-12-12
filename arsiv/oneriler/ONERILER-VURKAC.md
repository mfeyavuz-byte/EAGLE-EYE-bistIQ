# Vur-kaç fikirleri · ölçüm 2026-12-11 (`node tools/vurkac.mjs`)

Veri: simülatör önbelleği, 2024-12-04 → 2026-12-04, 385 hisse. Evren: 20 günlük ortalama işlem ≥ 20 M₺ ve yükseliş eğilimi (dünkü kapanış > MA50, MA20 > MA50).
Net = işlem başı getiri − %0,10 kayma (gidiş-dönüş) − gece tutulduysa faiz (%39/yıl). Taban = aynı işlem tipi rastgele günde. Plasebo = fikrin neti, aynı sayıda rastgele işlemin yüzde kaçından iyi.
Kenar şartı: net > 0 · 3 dönem aynı yönde (✓✓✓) · plasebo ≥ %95.

| Fikir | İşlem | Net/işlem | İsabet | Taban | 3 dönem | Plasebo | Sonuç |
|---|---|---|---|---|---|---|---|
| Gece primi: kapanışta al, ertesi açılışta sat (yükselen likit hisse) | 45373 (90.2/gün) | %-0,02 (medyan %+0,03) | %64 | %-0,02 | ✓✗✗ | %69 | ✗ kenar yok |
| Güçlü kapanış: +%2…+%9,5 (tavan hariç), günün tepesine yakın, hacim 1,5× → kapanışta al, açılışta sat | 1113 (2.2/gün) | %+0,07 (medyan %+0,09) | %64 | %-0,02 | ✓✗✓ | %88 | ✗ kenar yok |
| Zayıf kapanış tepkisi: −%2 ve altı, günün dibine yakın → kapanışta al, açılışta sat | 7856 (15.6/gün) | %-0,51 (medyan %-0,02) | %58 | %-0,02 | ✗✗✗ | %0 | ✗ kenar yok |
| Boşluk dolumu: −%2…−%9,5 aşağı açılış (saatlikle teyitli) → açılışta al, kapanışta sat | 1712 (3.4/gün) | %+0,94 (medyan %+0,40) | %53 | %-0,17 | ✓✓✓ | %100 | **✓ kenar** |
| Boşluk dolumu, sert: −%3…−%9,5 aşağı açılış | 1086 (2.2/gün) | %+1,14 (medyan %+0,57) | %54 | %-0,17 | ✓✓✓ | %100 | **✓ kenar** |
| Boşluk dolumu, sığ (kontrol): −%1,5…−%2 aşağı açılış | 680 (1.4/gün) | %+0,46 (medyan %-0,10) | %48 | %-0,17 | ✓✓✓ | %100 | **✓ kenar** |
| Gün içi dip limiti: açılış − 0,5 ATR'ye limit, dolarsa kapanışta sat | 17939 (35.7/gün) | %-0,17 (medyan %-0,26) | %43 | %-0,17 | ✓✗✗ | %100 | ✗ kenar yok |
| İlk saat dönüşü: ilk saatte açılışın %1,5 altı → al, kapanışta sat | 7648 (15.2/gün) | %-0,10 (medyan %-0,39) | %42 | %-0,16 | ✓✗✗ | %100 | ✗ kenar yok |
| İlk saat kırılımı (ORB): ilk saatin tepesi aşılınca al, kapanışta sat | 23054 (45.8/gün) | %-0,18 (medyan %-0,24) | %42 | %-0,16 | ✗✗✗ | %59 | ✗ kenar yok |

## Okuma (2026-12-11)
- **Boşluk dolumu tek kenar adayı.** −%2…−%9,5 aşağı açılan, yükseliş eğilimindeki likit hisseyi açılışta al, kapanışta sat: işlem başı net +%0,94 (medyan +%0,40), 3 dönemde aynı yön, plasebonun %100 üstünde. Açılış sertleştikçe dönüş büyüyor (−%1,5…−%2: +%0,46 · −%3 ve üstü: +%1,14). Günde ~3 fırsat.
- **Güçlü kapanışın gece primi sahteydi:** tavanda kapanan hisseler sayılınca +%0,75 görünüyordu; tavanda alınamayacağı için onlar elenince +%0,07, kenar yok.
- **Kenar yok:** genel gece primi, zayıf kapanış tepkisi, gün içi dip limiti, ilk saat dönüşü, ilk saat kırılımı (ORB).
- **Veri uyarıları:** Yahoo günlük açılışı günlerin %25'inde dünkü kapanışın aynısı (gerçek açılış değil) → o günler açılışla ölçülmedi; boşluk fikri saatlik ilk mumla teyitli açılışla ölçüldü. Evren bugünkü hisseler (borsadan çıkanlar yok), 2 yıl.
- **Sonraki adım (onayla):** boşluk dolumunu simülatöre Eagle Trader senaryosu olarak ekleyip portföy düzeyinde (sermaye, eşzamanlı pozisyon, faiz) tabanla `deney` ölçümü. Kenar orada da çıkarsa canlıya alma ayrıca sorulur.

## Portföy ölçümü (2026-12-11, `deney`, 2025-12-11 → 2026-09-11, taban B +%37,78 / +486₺/poz)
| Senaryo | Normal | Ters yol | Net ₺/poz | Karar |
|---|---|---|---|---|
| BD (genel çıkışlar, en çok 3) | +%49,27 | +%29,22 | +592 / −285 | ✗ yola duyarlı |
| BD3 / BD5 | — | — | — | ✗ |
| BDY (yalnız gün sonu çıkışı, en çok 3) | +%43,21 | +%44,50 | +340 / +379 | ✗ DD %4,1 (B %2,3), net düşük |
| BDY5 (gün sonu, en çok 5, yarım risk) | +%40,41 | +%40,91 | +206 / +221 | ≈ test %40'ta B altında, net düşük |

**Sonuç:** hisse düzeyindeki kenar (+%0,94/işlem) portföyde tabanı aşmıyor: işlem başı net düşük, düşüş derinleşiyor, olasılık %75–82 (gürültüden ayrılmıyor). Canlıya alma önerilmez; kod bayrakla kapalı (`cfg.bosluk`), bayraklar.json değişmedi.

## Maliyet tabanı (2026-12-11, Codex denetimi)
| Ölçüm | Kayma | Komisyon | Faiz |
|---|---|---|---|
| Hisse düzeyi (`tools/vurkac.mjs`) | %0,10 gidiş-dönüş düşülür | yok | gece tutulursa %39/yıl düşülür |
| Portföy (`bot/portfolio-sim.mjs`, `deney`) | düşülmez, yalnız bilgi sütunu (%0,2 gidiş-dönüş) | yok (kullanıcı kararı 2026-12-06) | nakit %39/yıl kazanır, ölçüt faiz engeli sonrası net ₺/poz |

İki ölçüm aynı tabanda değil: hisse düzeyi daha sıkı (kayma düşülmüş). Boşluk dolumu hisse düzeyinde kaymaya rağmen +%0,94 verdi, portföyde kayma düşülmeden bile tabanı geçmedi; karar yönü değişmez.
