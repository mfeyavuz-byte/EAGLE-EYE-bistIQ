# 4 paket denetimi (2026-12-12, 2. sürüm 16:30: aksiyon planı sonrası güncel, bu denetimde kod değişikliği yok)

Yöntem: dosya ve satır kanıtı (`grep -n`), motora bağlılık (run.mjs `runPaper` / `scanOne` / `marketContext` çağrısı), deney kaydı (`bot/kural-defteri.json`), test koşusu. Dil Node.js: Python/pytest yok, `requirements.txt` yok (bilinçli: canlı bot GitHub Actions'ta Node ile çalışır).

## 1. Özet

| Paket | Bana iletildi mi | Durum | Harfiyen % | BIST'e uygulanabilir kısmın % | Not |
|---|---|---|---|---|---|
| 1. ABD + BIST gün içi + 5 çekirdek indikatör | Evet, 2026-12-12 (#236, `ONERILER-SPEK.md`) | KISMİ (bilinçli) | ~35 | ~95 | Kurallar BIST verisiyle ölçüldü (`tools/spek-olc.mjs`); giriş tetikleyicilerinde kenar yok. ABD tarafı `abd-bot` deposunda (bu depo salt okur) |
| 2. Swing + zirve/aşırı uzama koruması | Evet, 2026-12-12 (#234, `ONERILER-KIRILIM-SWING.md`) | KISMİ (ölçüldü, ✗ olanlar kaldırıldı) | ~35 | ~100 | 9 süzgeç Eagle'da ölçüldü, hepsi ✗; kullanıcı kararıyla (06:36) motordan çıkarıldı. Kalan: KAD8 kademeli çıkış (deney) |
| 3. Kırılım → retest → destek dönüşümü | Evet, 2026-12-12 (#233, trend çizgisi #248) | TAM (bilgi + ölçüm), motorda değil | ~90 | ~100 | Durum makinesi var, uygulama grafiğine bağlı. Eagle deneyi KIR/KIRK/HMA ✗ → motora bağlanmadı (kullanıcı kararı) |
| 4. qtmath kantitatif yükseltme | Evet, 2026-12-12 (#241, #242, #248) | KISMİ | ~65 | ~100 | JS'e birebir taşındı, kütüphanenin kendi değerleriyle 11/11 sınandı. MVO, CAPM, PCA, Black-Scholes bilinçli olarak alınmadı |

"Dead code" yok: ölçümde ✗ çıkan her parça motordan silindi; kalan deney kodları `cfg` bayrağıyla kapalı duruyor ve simülatör senaryosu olarak kullanılıyor.

## 2. Madde madde kanıt

### Paket 1
| Madde | Durum | Kanıt |
|---|---|---|
| ABD profili (pre/after market, 3-5x kaldıraç) | YOK (bu depoda) | ABD botu ayrı depo; bu depo yalnız BIST |
| BIST seans saatleri, tatil | TAM | `bot/gate.mjs` `isHoliday/closeMin`, `bot/tatil.json`; kapanış 18:10, gün sonu 18:40 |
| Açılış koruma penceresi (ilk 5-15 dk) | KISMİ | ORB deneyi (`portfolio-sim` ORB, run.mjs:1134). `entryClose` canlı (run.mjs:1146): gün içi yeni giriş zaten yok |
| ≥ +%7,5 tavan kilidi | BİLİNÇLİ RET | Ölçüm ters: ≥ +%7,5 gün sonrası 10g fark +1,14, plasebo %100 (`bot/spek-olc.json`) |
| BIST50/VİOP dışı LONG_ONLY | TAM | Eagle yalnız alım; VİOP defteri ayrı (`st.fpos`) |
| Fiyat adımı (tick) | TAM (deney) | `tickOf/costPct` (maliyet uyarısı); emir yuvarlaması `cfg.tick` run.mjs:1175. TICK ✗: etki kuruşluk (+35,24 / taban +35,27) → kapalı |
| Komisyon/kayma şartı | KISMİ | `costPct` (adım + %0,1 kayma); FK faiz kapısı deneyi ≈. Komisyon kullanıcı kuralıyla yok |
| Heikin-Ashi trend + gerçek OHLC emir | KISMİ | `calcHA` engine.mjs (yalnız gösterim). Tüm emir/stop/hedef gerçek OHLC. HA + MACD girişi ölçüldü ≈ (kenar yok) |
| EMA bulutu 8/21 | ÖLÇÜLDÜ, motorda yok | spek-olc: 10g fark 0,00. e8/e21 yalnız KAD8 çıkışında (`bot/swing.mjs` swingAlan) |
| UT Bot (1, 10, HA) | TAM, gölge etiket | `utAl` swing.mjs:28 (spek-olc ile aynı formül) → `ut` etiketi etiket.mjs:12 → canlı aday seçimi run.mjs:1122. Kural değil; 20 + 20 sonuçta senin onayınla |
| MACD 12/26/9, RSI 14 | TAM | engine.mjs `calcMACD` (calcEMA 12/26), `calcRSI`; TradingView eşitliği `tools/indcheck.mjs` |
| RSI/fiyat uyumsuzluğu | TAM | `bot/pivot-div.mjs` `pivotDiv`, engine.mjs içinde AL/SAT kuralı (canlı, S1) |
| EMA 9/50/100/200 katmanı | KISMİ | Motor SMA50/SMA200 kullanır (TV eşit). EMA200 kaçınma deneyi E200A/B (run.mjs `cfg.e200`, swing.mjs `u200`): E200B ≈ |
| BIST momentum tarayıcı (+%2…7,5, RVol ≥ 2) | ÖLÇÜLDÜ | spek-olc: kaçın (plasebo %0) → deney MOMK ≈ |
| KAP/bilanço/ihale katalizörü | YOK (veri yok) | MCP yalnız son 10 haberi verir; 9 yıllık KAP tarihçesi için toplu çekim gerekir (binlerce istek, sorulmadan yapılmaz) |
| 5 dk + 1 dk icra | BİLİNÇLİ RET | 1 dk veri yok, Eagle 15 dk/saatlik tarar |
| Son dip altı stop + R:R ≥ 3 | TAM / KISMİ | `minRR=3` canlı (run.mjs:1129, bayraklar.json). Stop 2×ATR (run.mjs:1173), kart stopu deneyi `stopCard` |
| Başabaş, trailing | TAM | Başabaş +%2 (run.mjs:1025-1027); BE1 (+1R) ✗. ATR chandelier 3×ATR (run.mjs:1028) |
| Yatay piyasa / aşırı işlem kilidi | YOK | Benzeri soğuma: senin kararınla kaldırıldı (`coolOff` canlı). 12 ay bayrak kanıtında soğuma geri +6,4 puan; 9 yıl ilk tur kaldırma 6/10 ✓ |

### Paket 2
| Madde | Durum | Kanıt |
|---|---|---|
| XU100 EMA 8/21/50 rejim kapısı | ÖLÇÜLDÜ ✗, kaldırıldı | EK/EK2 ✗ (2026-12-11). Mevcut rejim: XU100 MA200 + genişlik (`marketContext` run.mjs:1481) |
| ADR > %2, ATR katı ≥ 7 uzama, LOD %50, RS 80, EMA21/50 üstü, swing stopu | ÖLÇÜLDÜ ✗, kaldırıldı | ADR2, AX7, AX5, LOD, RS80, EMU, SWS hepsi ✗ (kural-defteri 2026-12-11) |
| Piyasa değeri, float, IBD RS, sektör ETF | YOK | Float/IBD verisi yok. Sektör gücü var: `secStrong` (run.mjs:1500) |
| %25 + %25 kademe + EMA8/21 kapanış takibi | DENEY | `swingCikis` (swing.mjs:28), run.mjs:1030-1031 `cfg.kad`. KAD8 ≈ (12 ay), 9 yıl +51,5 / taban −13,0, düşüş %9,7. KAD21 ✗ |
| Konsolidasyon kırılımı, 5/15 dk mum girişi | KISMİ | Kırılım durum makinesi Paket 3'te; gün içi giriş `entryClose` nedeniyle kapalı |

### Paket 3
| Madde | Durum | Kanıt |
|---|---|---|
| Yatay direnç bölgesi | TAM | `bolge` kirilim.mjs:10 (pivot K=3, 120 gün) |
| Alçalan kama / düşen trend çizgisi | ÖLÇÜLDÜ, eklenmez | `trendL/trK` genis-olc.mjs:135-140 (`--trend`), 9 yıl 566 hisse: 1 gün +0,14/+0,19 (maliyet altı), 5 gün ≈, 20 gün ✗ → `bot/trend-olc.json`, TREND-OLCUM-TABLO.md |
| 200 haftalık ortalama geri kazanım | TAM (SMA) | `hma200`, `hmaOlay` kirilim.mjs:49-53. Ağırlıklı (WMA) değil, 200 haftalık basit ortalama |
| Fibonacci 0,382-0,786 kesişim | TAM | kirilim.mjs `bolge` fib alanı; uygulama grafiği |
| KIRILIM → RETEST → ONAY / KONS → BAŞARISIZ | TAM | `kirilimTara` kirilim.mjs:21-46 (RVol 1,5, bant %1,5, 15 gün) |
| Retest dibi altı stop, ölçülen hareket, 1,272 / 1,618 | TAM | kirilim.mjs:46 |
| R:R 1:3 | TAM | Eagle `minRR=3` |
| Motora bağlılık | BİLİNÇLİ YOK | Uygulama grafiğinde bilgi satırı (`standalone/index.html` `_KIR`); Eagle KIR/KIRK/HMA ✗ |

### Paket 4
| Madde | Durum | Kanıt |
|---|---|---|
| qtmath kurulumu / imza uyumu | JS taşıması | `bot/qt.mjs`; altın değer `bot/qt-altin.json` (`tools/qt-altin.py`), `bot/qt.test.mjs` 11/11 |
| DSR, PSR, beklenen maks. Sharpe, Lo t | TAM, bağlı | qt.mjs:45-56; deney kapısı `tools/deney.mjs` farkDSR + `bot/kapi.mjs` DSR_ESIK |
| Yanlış keşif (çoklu deneme) | TAM | `bh` kapi.mjs:11 (Benjamini-Hochberg q=0,10) |
| Walk-forward | KISMİ (2026-12-13 düzeltme: yıllık kapı walk-forward DEĞİL; sabit kural her yıl ayrı sınanır) | Test %40 + iki yol + kapalı dönem (deney.mjs) + YILLIK KAPI `yillikKarar` kapi.mjs:44 (≥ 6/10 yıl, toplam, düşüş ≤ taban + 3), `tools/yillik-kapi.mjs`, canliya-al kuralı; 11 yıllık kayıt deftere yazıldı |
| HMM rejim | TAM, deney | `hmmFit/hmmFilter/hmmSon` qt.mjs:79-121; marketContext `xuHmm`; HMK ✗, HMD ≈ |
| Kesirli Kelly + tavan | TAM, deney ✗ | `kellyCarpan` atif.mjs; tavan + MAXCOST %30 (run.mjs:1092). KEL/KEL2 ✗ → canlıda kapalı |
| VaR / ES | TAM (deney) | Tarihsel ES `esHist` (site) + portföy ES bütçesi `portES/esPay` qt.mjs:127-131 → run.mjs:1183 `cfg.esButce`. ESB (%1,5) ✗; ESB2 (%2,5) koşuyor. Parametrik VaR bilinçli yok |
| MVO, CAPM, Fama-French | BİLİNÇLİ YOK | 2-5 pozisyonda tahmin hatası kazancı yer |
| Ledoit-Wolf, PCA, koşul sayısı | YOK | İkili korelasyon süzgeci var (run.mjs:472, 1162) |
| Log getiri, Bayes güncelleme | TAM / KISMİ | `logRet` qt.mjs:106; Beta(4,4) isabet büzme (run.mjs:469) |
| Black-Scholes, adil fiyat limit icrası | YOK / DENEY | Opsiyon işlemi yok; limit giriş deneyi `cfg.limitIlk` (run.mjs:1140) |
| NaN/Inf dayanıklılığı | TAM | qt.test "bozuk veri → null" |

## 3. Test raporu (2026-12-12 16:30)
- 30 test dosyası (`bot/*.test.mjs` + `tools/kilit-paralel.test.mjs`): **532 ✓, 0 başarısız** (sabahtan +3: UT Bot, yıllık kapı, portföy ES).
- `node tools/check.mjs` sözdizimi ✓ · kuru tarama 0 hata (geç giriş AL 2, 89 sinyal) · run.mjs 325 KB (kilit ≤ 330).
- Yeni modüllerin testleri tam: qt (ES dahil), kırılım/swing (UT Bot dahil), kapı (yıllık dahil), etiket (m15 12/12), gecAl, soğuma, fiyat adımı, paralel oturum kilidi. Eksik test yok.

## 4. Aksiyon planı durumu (#248)
| # | Madde | Durum |
|---|---|---|
| 1 | TICK | ✗ → kapalı |
| 2 | KAP katalizörü | Veri yok; toplu KAP çekimi senin onayını ister |
| 3 | Yıllık tutarlılık kapısı | ✓ yapıldı, bağlı, test |
| 4 | UT Bot gölge etiketi | ✓ yapıldı, canlı adaylarda etiket |
| 5 | Portföy ES bütçesi | ESB ✗, ESB2 koşuyor |
| 6 | Alçalan trend çizgisi | Ölçüldü, kenar maliyet altı → eklenmez |

Ek (bugün): **bayrak kanıtı** 12 ay (GENIS-OLCUM.md): R:R ≥ 3 yarıyor (+15,6), SKER ve kapanışta giriş etkisiz, soğuma kaldırma −6,4, geç giriş −6,5. 9 yıllık karşılaştırma 2026-12-12 akşam bitti (bkz. GENIS-OLCUM.md "9 yıl ikinci tur" ve "Karşılaştırılabilirlik notu"): iki ölçüm farklı mod ve pencerede, karşılaştırılamaz; canlı ayar değişmedi.

## 5. Sıradaki (onayını bekler)
1. ~~9 yıllık sonuçlar → geç giriş kararı~~ (2026-12-13): 9 yıl günlükte geç giriş lehine, 12 ay saatlikte aleyhine; ölçümler karşılaştırılamaz → aynı bitiş tarihi + aynı modla yeniden ölçüm önerisi.
2. Bekleyen #233–#248 commit + push (kod ölçülenle birebir aynı olsun).
3. KAP: toplu bildirim çekimi isteyip istemediğin.

Bilinçli olarak önerilmeyenler: tavan kilidi (veri ters), 1 dk icra (veri yok), EMA bulutu/HA girişleri (kenar yok), MVO/CAPM/PCA (az pozisyon), ABD profili (ayrı depo), Python/qtmath kurulumu (canlı bot Node; formüller JS'e taşındı ve kütüphanenin kendi çıktısıyla sınandı).
