# EAGLE EYE bistIQ — güncel durum (2026-12-08)

Bu blok GÜNCEL gerçektir; altındaki "TARİHÇE" eski sürümlerin (v6.3 tek dosya, Claude API analizi) kaydıdır, uygulanmaz.

- **Ne:** BIST botu (Telegram + Eagle Trader kağıt hesap) · uygulama (PWA) · bot sinyalleri sitesi. Uygulama sürümü **v9.03**.
- **Bot:** `bot/run.mjs` (GitHub Actions `trade.yml`, seans içi ~15 dk tarama, gün sonu 18:40) · veri `bot/data.mjs` (Yahoo ana kaynak) · motor `bot/engine.mjs` (uygulamadaki motorla aynı, `tools/motor-esitle.mjs`).
- **Depolama:** durum ve dosyalar gist'te; yalnız bot yazar. Uygulama ve site gist'e YAZMAZ. `READ_FAILED` koruması değişmez.
- **Uygulama:** `standalone/index.html` (sıkıştırılmış tek dosya; `tools/rep.py` / `uygulama-duzenle` ile) · site `standalone/bot.html` · önbellek `standalone/sw.js` (CACHE = `__BUILD`).
- **Ölçüm:** `bot/portfolio-sim.mjs` (Eagle Trader simülatörü) · `tools/deney.mjs` (senaryo ↔ taban) · `bot/src-backtest.mjs` (Hisse Tara; plasebo ölçülemezse RED). Canlıya alma yalnız ölçüm + kullanıcı onayı (`bot/bayraklar.json`).
- **Anahtarlar:** depo herkese açık; secret'lar yalnız GitHub Secrets. Anahtarlı yeni yapay zekâ özelliği eklenmez ("API key yakmayacağım"). Mevcut Grok/Gemini yorumu yalnız kullanıcının kendi secret'ı varsa çalışır, yoksa sessiz geçer.
- **İstek zinciri:** her iş `node tools/istek.mjs ekle` ile deftere (söz + kabul ölçütü), commit `ISTEK=<no> tools/yayinla.sh`, "yapıldı" yalnız `node tools/istek.mjs rapor` ✅ ise.
- **Önce oku:** `FEY-BOT-3-DEVIR.md` · `IS-LISTESI.md` · `BEKLEYEN.md` · `.claude/skills/proje-hafizasi/HARITA.md`.

---

# 📜 TARİHÇE (eski — güncel değil) · FEY'S BOT — BIST + Kripto Sinyal Botu (v6.3)

## 📌 PROJE ÖZETİ
Türk borsası (BIST 616 hisse) + kripto (Binance Top 50 USDT) için **canlı fiyat + 18 teknik indikatör + 14+ price action pattern + FEY-AI yerel motor (API key'siz) + AI Claude analizi + AI Tarayıcı + pozisyon defteri + trade günlüğü (net K/Z komisyon+BSMV dahil) + çoklu watchlist + sektörel rotasyon + risk skorlama + haber akışı + etki algoritması + eşik alarmları (RSI/Fiyat/MA200/MACD)** sunan, PWA olarak telefonda app gibi çalışan tek-dosyalık trade asistanı. Hiçbir backend yok — tüm hesap tarayıcıda. Netlify Drop ile statik HTML olarak yayınlanır.

**Versiyon evrimi**: v1 (Fintables/CORS) → v5.3 (16 changelog) → v6.0 (esbuild) → v6.1 (AI Tarayıcı + watchlist + risk + journal + rotasyon + SWING/DAY) → v6.2 (FEY'S BOT rename, FEY-AI yerel motor, haber etki algoritması) → **v6.3** (BIST 200+ tarama, K/Z net hesabı komisyon+BSMV, eşik alarmları).

---

## 🎯 AMAÇ
- **Hedef kullanıcı**: BIST swing trader (+ kripto), iş arasında telefondan göz atabilen, profesyonel platform almak istemeyen ama analitik karar verici
- **Çözüm**: Trader'ın **5 saniyede karar verebileceği** kompakt UI + indikatör konsensüsü + AI ikinci görüş
- **Sosyal**: Çevreye paylaşılabilir kalitede arayüz, "kazandırıyor" hissi
- **Maliyet**: $0 (Anthropic API kullanırsan kullanıcı kendi key'iyle ödeyebilir, ortalama trade başına $0.005-0.02)

---

## 🏗️ MİMARİ

```
bist-bot/
├── src/
│   ├── App.js              ana React component (geliştirme kaynağı — gerçek kaynak /tmp/feybot_src.jsx)
│   ├── bistList.js         616 BIST sembolü TradingView listesinden
│   └── index.js            entrypoint (npm-build için, kullanılmıyor)
├── standalone/             ← KARARLI sürüm, Netlify'a YÜK (7 dosya, 244 KB total)
│   ├── index.html          216 KB pre-compiled (esbuild, Babel YOK)
│   ├── bist-logo.png       9 KB (BIST turkuaz daire logosu)
│   ├── apple-touch-icon.png + icon-192.png + icon-512.png
│   ├── manifest.json       PWA (FEY'S BOT)
│   └── sw.js               Service Worker v70 (network-first HTML, cache key feysbot-v70)
└── PROJECT.md              bu dosya

# Kaldırıldı (v6.2.1 temizlik):
# - standalone-fast/        eski v6 öncesi yedek, artık değersiz
# - standalone/img/         atıl PNG, kullanılmıyordu
# - .DS_Store               macOS metadata
```

### Build pipeline (npm yok)
1. JSX kaynağı `/tmp/feybot_src.jsx`'te (HTML'in babel bloğundan çıkarılır)
2. **esbuild** Mac binary (`/tmp/esbuild_pkg/package/bin/esbuild`) ile minify:
   ```
   esbuild /tmp/feybot_src.jsx --loader:.jsx=jsx --minify --target=es2020 \
     --jsx=transform --jsx-factory=React.createElement --jsx-fragment=React.Fragment \
     --outfile=/tmp/feybot_compiled.js
   ```
3. Python script ile HTML'in en uzun `<script>` bloğunu compile edilmiş JS ile değiştir
4. SW cache versiyonu bump (eski cache silinsin)

### Veri kaynakları (paralel proxy fallback)
| Kaynak | Kapsam | Erişim |
|---|---|---|
| **Yahoo Finance** (`query1.finance.yahoo.com/v8/finance/chart`) | BIST 15m/1d, kripto | 7 CORS proxy (Promise.any) — 15dk gecikme |
| **İş Yatırım** (HisseTekil endpoint) | BIST günlük fallback | Yahoo iki kez başarısız olursa |
| **Binance** (api.binance.com) | Kripto ticker + klines | Türkiye'de ISP engeli olabilir |
| **CORS proxy** (allorigins/corsproxy.io/codetabs/cors.lol/yacdn) | Binance/Yahoo için TR fallback | Promise.any paralel |
| **CoinGecko** (api.coingecko.com) | Binance erişilemezse son çare | Free tier, rate-limited |
| **EmailJS** | Sinyal değişimi mailı | Kullanıcı email gir |
| **Anthropic Claude** (api.anthropic.com) | AI analiz + AI Tarayıcı | Kullanıcı kendi API key'i, sonet-4-5 model |

---

## 🧠 SİNYAL ENGİNE

### 18 indikatör
1. **RSI 14 + RSI 7** — klasik momentum
2. **MACD (12,26,9)** — trend dönüşü
3. **EMA 9 / 21** — kısa momentum cross
4. **MA 20 / 50 / 200** — trend yapısı + Golden/Death Cross (MA50×MA200)
5. **Bollinger (20, 2σ)** — volatilite uçları
6. **Keltner (EMA20, ATR×1.5)** — TTM Squeeze için BB ile karşılaştırılır
7. **ATR 14** — volatilite, stop hesabı
8. **OBV** — hacim-fiyat trend
9. **Stochastic RSI** — kısa vadeli aşırılık
10. **ADX (+DI/-DI)** — trend gücü
11. **Supertrend ÇİFT (10/3 + 7/1.5)** — consensus mantığı
12. **VWAP** — intraday adil fiyat
13. **Volume Avg** — hacim spike
14. **Fibonacci** — son 60 bar swing retracement seviyeleri
15. **MFI** — hacim-ağırlıklı RSI
16. **TSI (True Strength Index, 25/13)** — çift EMA yumuşatma
17. **Awesome Oscillator (5/34 SMA medyan)** — sıfır geçişi
18. **Vortex Indicator (VI+/VI-, 14)** — trend dönüş erken tespit

### 14+ Price Action pattern
- **Klasik mum**: Yutan Boğa/Ayı, Çekiç (Hammer), Yıldız (Shooting Star)
- **Doji (4 alt tip × 3 zaman dilimi)**: Dragonfly 🐉, Gravestone ⚰️, Long-legged, Standard
- **3-mum**: Morning Star, Evening Star, Three Soldiers, Three Crows
- **Yapı**: Higher High / Lower Low (son 5 bar)
- **Momentum**: BURST 3-mum, DİP FLIP (RSI<35 dönüş + EMA9 cross + hacim), TOP REVERSE
- **Trend dönüşü**: Golden Cross ✦ / Death Cross 💀 (MA50×MA200)
- **Volatilite**: TTM Squeeze On/Off (BB ⊂ Keltner)
- **Destek/Direnç**: Fibonacci %38.2 / %50 / %61.8
- **Profesyonel 3'lü** (İbrahim Babadağı / Mark Minervini / Anna Coulling):
  - **Stopping Volume Candle**: Hammer + hacim ≥ 1.5× + downtrend → AL %94
  - **VCP (Volatility Contraction Pattern)**: ATR(10)/ATR(20) < 0.7 + range yukarı kırıldı + hacim 1.3× → AL %92
  - **Build Up at Resistance**: MA200'e %4 yakın + 5 bar dar range → Konsol/Kırılım sinyali
- **Kısa vade**: **ORB (Açılış Aralığı Kırılımı)** — günün ilk 30 dk H/L, hacim onaylı kırılım → AL/SAT %91, 1-3 GÜN vade

### Multi-timeframe onay
- **getHigherTrend(higherRows)**: günlük data MA50+MA20 düzeniyle YUKARI/ASAGI/YAN
- 15m sinyal günlük trendle çelişirse %35 confidence cezası
- Aynı yönse %10 bonus + "✓ Günlük trend AYNI YÖN" badge
- TARA'da HTF onaylı sinyaller +15 öncelik

### Ağırlıklı puanlama (11 kategori)
| Kategori | YUKARI trend | ASAGI trend | NÖTR |
|---|---|---|---|
| MA | %14 | %14 | %12 |
| MACD | %12 | %10 | %12 |
| RSI | %12 | %14 | %14 |
| BB | %6 | %7 | %7 |
| Stoch RSI | %6 | %6 | %6 |
| Hacim+OBV | %7 | %5 | %7 |
| ADX | %9 | %9 | %9 |
| Supertrend (çift) | %11 | %11 | %10 |
| Price Action | %11 | %12 | %11 |
| **MOMENTUM** (MFI+TSI+AO+Vortex konsensüsü) | **%12** | **%12** | **%12** |

### Akıllı vade profili (sinyal türüne göre otomatik tutma süresi)
| Tetikleyici | Vade | R:R | Stop |
|---|---|---|---|
| ORB kırılımı | **1-3 GÜN** | 1:2.5 | %2-5 |
| DİP FLIP / BURST / TOP REV | 1-3 GÜN | 1:2.8 | %2.5-6 |
| Mum patterni (Hammer/Engulf/Star) | 2-5 GÜN | 1:3.2 | %2.5-7 |
| BB uç + Stoch | 3-7 GÜN | 1:2.5 | %3-7 |
| Stopping Volume | 2-3 HAFTA | 1:5 | %4-10 |
| VCP kırılım | 1-3 HAFTA | 1:6 | %4-10 |
| Build Up kırılım | 2-4 HAFTA | 1:6 | %5-11 |
| Trend takip (ADX>25) | 1-2 HAFTA | 1:4 | %4-10 |
| Standart swing | 1 HAFTA | 1:3.5 | %3-8 |
| Dip avcı 4-6/7 | 1-2 HAFTA | 1:3.5 | %3.5-9 |
| MA200 kırılımı / Mükemmel dip 7/7 | 2-4 HAFTA | 1:5.5 | %5-12 |
| Doji (günlük) | 2-3 HAFTA | 1:5.5 | %4-11 |
| Doji (haftalık aggregate) | 3-6 HAFTA | 1:7 | %5-13 |
| **Golden/Death Cross** | **1-3 AY** | 1:9 | %6-15 |

### Trailing Stop (kâr koruyucu, 3 kademe)
- +%3 tetik → stop break-even üstüne
- +%6 tetik → kârın %50'si kilitli
- +%10 tetik → kârın %70'i kilitli
- Manuel uygulama, ekrana "şu fiyatta stop'unu şuraya çek" uyarısı

### Pozisyon büyüklüğü hesaplayıcı
- Input: Portföy ₺ + Risk %
- Otomatik: `lot = portföy × risk% / stop_mesafesi`
- localStorage kalıcı

### Smart Entry Hint
- "ŞİMDİ" / "GERİ ÇEKİLME BEKLE" (RSI>65 veya 3 ardışık yeşil mum) / "TEPKİ BEKLE" (RSI<35) / "TOPARLANMA BEKLE"
- NÖTR'de "BEKLE — sinyal güçlenmesini bekle"

### RS vs BIST 100
- Hisse rate − 20 likit BIST hisse ortalaması
- Pozitifse "daha güçlü", negatifse "daha zayıf"
- Alfa adayı tespiti

### Backtest (1y günlük)
- AL sinyallerini takip eder, stop/target/SAT-erken-çıkış yönetir
- Çıkış: trades, winrate, avgPnl, kompozit skor

---

## 📱 UI BÖLMELERİ (Bottom nav, 8 sekme)

1. **🟢 BIST**: 616 hisse, akan ticker (top 50), arama, tıkla detay
2. **₿ KRİPTO**: Binance Top 50 USDT, 3-katmanlı fallback (Binance→proxy→CoinGecko)
3. **🏢 SEKTÖR**: 12 BIST sektörü, BUGÜN/7G/30G chip + rotasyon momentumu (PARA GİRİYOR/ÇIKIYOR/STABIL)
4. **📰 HABER** *(yeni v6.2)*: 7 RSS kaynağı (BigPara/AA/Sabah/NTV/BBC TR/AA Dünya/AA Siyaset) + kategori chip'leri (TÜMÜ/BORSA/EKONOMİ/SİYASET/DÜNYA) + her başlıkta etki rozeti (↑/↓) + sektör/hisse chip'leri (tıklanır → detay sayfası) + sektör etki özeti
5. **★ FAVORİ**: yıldız + sparkline + çoklu watchlist grupları (7 varsayılan + özel)
6. **🔍 TARA**: BIST 100 paralel + TÜMÜ/SWING/DAY chip + 🤖 AI ÖNERİSİ butonu (Claude top 5) + risk rozetleri
7. **💼 PORTFÖY**: Pozisyon defteri + "Neden?" textarea + 📓 TRADE GÜNLÜĞÜ (kapanan trade'ler, isabet %, ort PNL)
8. **📶 SİNYAL**: Bot performans takibi — İSABET % + AL/SAT ort + bugün

### Hisse detay sayfası
**Sıra (yukarıdan aşağıya)**:
1. Sektör pano (üst kart, opsiyonel)
2. Ana Pano (Top 5 AL + Top 5 SAT, TARA çalıştıysa)
3. Header: sembol + canlı fiyat + günlük değişim + arama
4. **Grafik kartı** (yukarı taşındı):
   - Üstte fiyat etiketi: `THYAO  99.50₺ ▲ 2.30%  Y: 100.20 · D: 98.50`
   - 4 tab: **FİYAT / RSI / MACD / 📰 HABER**
     - FİYAT: LightweightCharts mum + MA20/50/200 + Bollinger + Supertrend, **Mum/Heikin Ashi** toggle
     - HABER: 4 alt-tab (KAP/Mynet/İş Yatırım/Borsa İstanbul) iframe gömülü + "Yeni sekme" yedek link
5. Trade öneri kartı:
   - Mod badge (Trend takip / Dip Avcı / Sat / Bekle)
   - Vade rozeti `⏱ 1-3 GÜN`
   - RS vs BIST badge
   - HTF onay badge (✓/⚠)
   - 5 metrik kart: → GİRİŞ / ⛔ ZARAR DUR / 🎯 1. HEDEF / 🎯 2. HEDEF / 📊 OYNAKLIK
   - Smart Entry hint kartı
6. Buton sırası: 🤖 AI ANALİZ / 🔬 BACKTEST / 💼 + POZİSYON AÇ
7. AI sonuç kartı + Backtest sonuç kartı
8. Trailing Stop kartı (AL sinyalinde) + Pozisyon Büyüklüğü hesaplayıcı kartı
9. Dip Avcı kartı (varsa)
10. 11 sinyal kartı: MA / MACD / RSI / BB / Stoch / Hacim / ADX / Supertrend / Price Act. / Momentum
11. Stat box'lar: CANLI / DEĞ. / RSI / ADX / MA200 / ATR / VWAP / ST / MFI / TSI
12. Footer: FeyBot v6 · "Yatırım tavsiyesi değildir"

### Modal'lar
- **🤖 AI Ayar paneli**: Anthropic API key girişi (localStorage)
- **🔔 Email paneli**: EmailJS adres + test + **🔔 PUSH BİLDİRİM AÇ** butonu (Notification API)
- **💼 Pozisyon Aç modal**: Lot, Giriş, Stop, Hedef, Not

---

## 🔧 ÖZEL DOKUNUŞLAR
- **Bip ses**: sinyal değişiminde Web Audio API (AL: 660→990Hz, SAT: 880→440Hz)
- **Web Push Notification**: sinyal değişiminde browser titreşim + bildirim (PWA olarak ana ekranda)
- **Visibility/focus refresh**: tab'a dönünce otomatik fetch + üstte manuel `↻ saat` butonu
- **Cache (localStorage)**: 24 saat live + 12 saat hist, 80 sembol cap
- **Multi-retry**: hisse açılırsa 3× deneme 2.5sn arayla
- **PWA**: manifest + sw.js (v66 network-first HTML, cache-first asset) + iOS apple-touch-icon
- **ErrorBoundary**: çökse "↻ YENİDEN YÜKLE" butonu + stack trace
- **Touch-UX**: `touch-action: manipulation` + tap delay yok
- **Sparkline**: favoriler kartında son 30 gün SVG mini grafik (responsive viewBox)
- **Tabular nums**: tüm sayılarda `font-variant-numeric: tabular-nums` (titreme yok)
- **Apple font stack**: SF Pro öncelikli, Inter fallback

---

## 📜 KULLANICI İSTEK + İŞ GEÇMİŞİ (kronolojik özet)

### Faz 1 — temel kurulum (v1-v3)
1. Eski Fintables/CORS proxy karmaşası → Yahoo Finance + 7 paralel proxy + İş Yatırım fallback
2. 14 indikatör (klasik + ADX + Supertrend + VWAP)
3. Akıllı vade profili (1-3 GÜN → 1-3 AY)
4. Doji avcı (4 tip × 3 zaman dilimi)
5. AI: Anthropic Claude direct browser (kullanıcı kendi key'iyle)
6. LightweightCharts (TradingView'in açık-kaynak motoru)

### Faz 2 — gelişmiş sinyal (v4)
7. Golden/Death Cross + Fibonacci + TTM Squeeze
8. Çift Supertrend (consensus mantığı)
9. 3-mum patternleri (Morning Star, Three Soldiers, vb.)
10. Smart Entry Timing hint
11. RS vs BIST 100
12. Backtest UI
13. Sparkline favorilerde
14. Ana Pano (Top 5 AL/SAT)
15. previousClose+regularMarketPrice meta-priority (AKSEN bug fix)
16. Service Worker v53+ (network-first HTML, mobil cache bug fix)

### Faz 3 — risk yönetimi + AI (v5.0)
17. Trailing Stop (3 kademeli)
18. Pozisyon Büyüklüğü Hesaplayıcı (portföy + risk%)
19. AI cooldown 5sn + prevSigs leak fix
20. backtest fonksiyonu eklenmesi (önceden ReferenceError veriyordu)
21. Mobile responsive tüm yeni kartlar (Spark viewBox, Hero minmax, StatBox `.mob-stat` class)

### Faz 4 — profesyonel PA + kısa vade (v5.3)
22. Stopping Volume Candle (Anna Coulling)
23. VCP - Volatility Contraction Pattern (Mark Minervini)
24. Build Up at Resistance (İbrahim Babadağı)
25. Heikin Ashi opsiyonu (chart toggle)
26. ORB (Açılış Aralığı Kırılımı) — gün-içi momentum
27. TARA likidite filtresi (turnover < 100K elenir)

### Faz 5 — UI iyileştirme + paketler (v5.4)
28. **A paketi** — Pozisyon Defteri + Sektörel Pano + Push Notification
29. **B paketi** — Sinyal Performans Takibi (İSABET %) + Haber linkleri (KAP/Mynet/İş Yatırım/Borsa İstanbul)
30. **C paketi** — esbuild pre-compile (`/standalone-fast/` yedek olarak)

### Faz 6 — son düzeltmeler (v6.0)
31. Bottom nav'da **🏢 SEKTÖR** ayrı sekmesi (12 sektör detaylı pano)
32. Hisse detayında **📰 HABER** tab (fiyat/rsi/macd yanında, KAP/Mynet/İş Yatırım/Borsa İstanbul iframe gömülü)
33. **Grafik yukarı taşındı** (JSX'te fiziksel, CSS order değil)
34. **Babel-standalone TAMAMEN KALDIRILDI** — mobile Safari'de 5-10 dk donma sorunu çözüldü, **2-4 sn boot**
35. **Kripto API 3 katmanlı fallback**: Binance direkt → proxy → CoinGecko (Türkiye ISP engeli için)
36. **Grafik kartı üstüne fiyat barı**: TradingView tarzı `SEMBOL FIYAT₺ ▲%X  Y/D`
37. SW v66 (cache zorla yenilensin)

### Faz 7 — pro işlevler paketi (v6.1)
38. **TARA mod ayrımı**: TÜMÜ / 📈 SWING / ⚡ DAY TRADE chip filtreleri (`classifyTradeMode()` — profil vadesi + ADX + PA tetik tabanlı)
39. **🤖 AI TARAYICI**: TARA sonrası butona basınca top 15 AL adayını Claude'a yollayıp "bugünün en güçlü 5'i"ni seçtirir (haber+sektör bağlamıyla). Sonuç localStorage'da cache, 24 saat dayanıklı.
40. **Risk skorlama rozeti** (DÜŞÜK ✅ / ORTA ⚠️ / YÜKSEK 🔥): `getRiskScore()` — ATR%, likidite (turnover TL), confidence, ADX, HTF çelişkisi tabanlı 0-100 skor. Trade kartında ve TARA kartlarında görünür.
41. **Trade Journaling**: Pozisyon Aç modal'da "📝 Neden alıyorum?" textarea (AI promptuna ve journal kaydına geçer). Pozisyon kapatınca otomatik journal kaydı (giriş/çıkış/PnL/gün/notlar). PORTFÖY altında istatistikli görünüm (isabet %, ort. kazanç/zarar, ort. tutma).
42. **Çoklu watchlist (FAVORİ grupları)**: 7 varsayılan grup (Banka/Sanayi/Holding/Enerji/Madencilik/Perakende/Teknoloji) + "+ YENİ LİSTE" buton. Her hisse birden fazla grupta. Chip filtre + kart altında çoklu seçim chip'leri. localStorage `feybot_favgroups`.
43. **Sektörel rotasyon takvimi**: SEKTÖR sayfasında BUGÜN / 7G ort / 30G ort chip'leri. Her kartta momentum: **↗ PARA GİRİYOR** / **↘ PARA ÇIKIYOR** / **→ STABIL** (7g vs 30g farkı tabanlı). 60 günlük history localStorage'da otomatik tutulur.
44. **AI'a sinyal arşivi enjeksiyonu**: `runAI` ve `aiScanTopPicks` artık kullanıcının kapalı pozisyon journal'ı + açık pozisyonlar + sigHistory'i prompt'a enjekte eder. Claude "geçen sefer X dedin sonuç Y oldu" gibi öğretici ton kullanır.
45. SW v67 (cache yenile)

### Faz 7 hotfix (v6.1.1)
46. **Render-time setState bug fix**: SEKTÖR sayfasında `setSectorHist()` render içinde çağrılıyordu → React "Cannot update during render" warning + olası sonsuz re-render. Çözüm: `useEffect(() => {...}, [allStocks, sectorHist])` içine taşındı.
47. **Duplicate SECTORS objesi**: 12 sektör mapping'i iki ayrı IIFE içinde tanımlıydı (~1KB tekrar). Top-level `BIST_SECTORS` sabitine çıkarıldı, hem SEKTÖR sayfası hem detay sayfası Sektörel Pano kartı + history snapshot useEffect aynı kaynağı kullanıyor.
48. SW v68 (cache yenile)

### Faz 8 — Rename + Yerel AI + Haber (v6.2)
49. **FeyBot → FEY'S BOT rename**: Topbar (FEY'S BOT gradient), title, manifest (`short_name`, `name`), apple-mobile-web-app-title, boot mesajı, Notification, SW cache key (`feysbot-v69`).
50. **HABER iframe tab kaldırıldı**: Detay sayfasındaki KAP/Mynet/İş Yatırım iframe'leri (X-Frame-Options nedeniyle çalışmıyordu) silindi. TABS 4→3 (FİYAT/RSI/MACD). `newsTab` state ve SOURCES objesi temizlendi. Haber içeriği yeni HABER sekmesinde RSS olarak akıyor.
51. **FEY-AI yerel motor** (`feyAILocalAnalysis`): API key gerektirmez, getSignals çıktısını zengin Türkçe rapora çevirir. Özet (karar+mod+vade+risk) + Artılar (MA/Cross/MACD/RSI/ADX/PA/HTF/Dip/Hacim) + Eksiler (RSI uç/MA200 alt/ADX zayıf/HTF çelişki/risk/BB) + Plan (giriş/stop/H1/H2/vade/risk) + Bu hissedeki geçmiş trade'lerin + Açık pozisyon + Sektör bağlamı + Son haberlerin etkisi. `runAI` artık key yoksa anında yerel motor, key varsa Claude (hatada otomatik yerel fallback).
52. **Haber akışı + etki algoritması** (yeni 📰 HABER sekmesi):
    - 7 RSS kaynağı: BigPara, AA Ekonomi, Sabah, NTV, BBC Türkçe, AA Dünya, AA Siyaset
    - CORS proxy zinciri (allorigins/corsproxy/cors.lol) + AbortController timeout (Safari uyumlu)
    - 24+ keyword kuralı (faiz/dolar/petrol/altın/Fed/jeopolitik/asgari ücret/kar payı/zarar/...) → sektör + spesifik hisse etki skoru (+/−)
    - Sembol direkt başlıkta geçiyorsa otomatik tespit (`detectStockMentions`)
    - Kategori chips: TÜMÜ / BORSA / EKONOMİ / SİYASET / DÜNYA
    - Sektör etki özeti kartı (son 30 başlığın toplam yönü)
    - Her başlıkta ↑/↓/— badge + ilgili sektör/hisse chip'leri
    - 30 dk cache + manuel YENİLE
53. **Hisse detayında ilgili haberler kartı**: Trade öneri kartının üstüne — bu hisseye veya sektörüne dokunan son 5 başlık (etki yönüyle), "tümü →" linki HABER sekmesine götürür.
54. **AI scanner ve runAI'a haber enjekte**: Sektör ortalaması + son haberler artık FEY-AI promptuna ekleniyor.
55. SW v69 (cache yenile, key `feysbot-v69`)

### Faz 8.1 hotfix
56. **AbortSignal.timeout Safari uyumsuzluğu**: `AbortSignal.timeout(8000)` Safari 16 öncesi crash. AbortController + setTimeout fallback'iyle değiştirildi.

### Faz 8.2 — AI Tarayıcı tam yerel (v6.2.1)
57. **`feyAIScanTopPicks` yerel motor**: TARA sekmesindeki **🤖 AI ÖNERİSİ** butonu artık API key olmadan da çalışır. Sıralama mantığı: `priority - riskCezası + sektörMomentumuBonusu`. Top 5 AL'ı seçer + sektör baskınlığını tespit eder + "uzak dur" listesi + satış baskısı özeti. `runAiScan`: key yoksa anında yerel, key varsa Claude (hatada yerel fallback).
58. SW v70 cache key (`feysbot-v70`).

### Faz 8.3 — Bug fix + cosmetic (v6.2.2)
59. **AI cevap kartı sabit "🤖 CLAUDE" yazıyordu**: Yerel motor çalıştığında yanıltıcı oluyordu. Engine'e göre dinamik etiket: `🧠 FEY-AI YEREL` (yeşil) / `🧠 FEY-AI (Claude fallback)` / `🤖 CLAUDE` (mor). BIST detayı + Kripto detayı + AI Tarayıcı kartı — 3 yerde düzeltildi.
60. **Topbar versiyon etiketi v6.1→v6.2**: Stale label güncellendi.
61. **Dosya temizliği**: `standalone-fast/` (eski v6 öncesi yedek, 200KB), `standalone/img/bist jpg.png` (atıl, 0 referans), 2 adet `.DS_Store` macOS metadata silindi. Deploy paketi 7 dosya / 244 KB.
62. **Dead code/state taraması**: 10 fonksiyon ve 20 state tek tek doğrulandı, kullanılmayan referans yok.
63. SW v71 cache key (`feysbot-v71`).

### Faz 8.4 — FEY-AI motor doğrulama testleri + 2 format bug fix (v6.2.3)
64. **Test paketi (35 kontrol)**: 4 farklı senaryo izole edildi (THYAO/AL+trend takip, AKBNK/BEKLE+zayıf trend, TUPRS/SAT+trend aşağı, GARAN/AL+açık pozisyon+journal geçmişi). Hepsi farklı, doğru, zengin çıktı üretti. Test scripti: `/tmp/feyai_test.js`.
65. **Bug: Çift markdown bold (`****AL** %78**`)**: `karar` değişkeni zaten `**AL** %78` formundaydı, etrafına yine `**...**` sarıldığı için 4 yıldız oluyordu (markdown render bozuluyor). Çözüm: `karar` artık plain `AL %78`, dış template'te `**${karar}**` ile tek bold.
66. **Bug: SAT pozisyonlarında stop/target yüzdesi ters (`Stop: 102₺ (--7.4%)`, `H1: 88₺ (+-7.4%)`)**: Formül AL için yazılmıştı, SAT'ta `price - stopLoss` negatif çıkıp `-` operatörüyle çift `--` üretiyordu. Çözüm: `Math.abs()` ile mutlak fark + sabit `+/-` prefix (stop için `-`, hedef için `+`). Hem AL hem SAT için doğru görüntü.
67. SW v72 cache key (`feysbot-v72`).

### Faz 8.5 — runAI null-deref guard (v6.2.4)
68. **Bug: `runAI` `sigRes.last` null deref**: AI ANALİZ butonuna basılınca `const last = sigRes.last;` çağrılıyordu. Eğer sinyal verisi henüz hazır değilse (BIST'te chartData boş, kriptoda cRes hesaplanmamış vs.) `sigRes` undefined → **TypeError, uygulama çöker**. Çözüm: runAI başına `if (!sigRes || !sigRes.last) { setAiErr("Sinyal verisi henüz hazırlanmadı — birkaç saniye bekleyip tekrar dene."); return; }` guard eklendi.
69. SW v73 cache key (`feysbot-v73`).

### Faz 9 — Trader değer-katan özellikler (v6.3)
70. **TARA scope BIST 100 → BIST 200+**: BIST100 listesi ~100'den ~200 likit hisseye genişledi (mid/small cap dahil: AKCNS, AYGAZ, BERA, EKSUN, JANTS, KFEIN, MAALT, NUHCM, PARSN, SAFKR, SEYKM, vb.). BATCH 10→12 paralel (proxy rate-limit aşmadan ~30-40 sn). Etiket güncellendi: "BIST 200+ · Güven ≥ %50".
71. **K/Z net hesabı (komisyon + BSMV)**: Yeni `calcFees(entry, exit, lots)` ve `calcNetPnl(entry, exit, lots)` helper'ları. Komisyon binde 0.5 (alış+satış) + BSMV %5 komisyon üzerinden. Etkilenen alanlar:
    - Portföy başlık: "Net K/Z" badge'i, hover'da brüt + komisyon görünür
    - Tek pozisyon kartı: anlık PNL artık NET (komisyon dahil)
    - Trade günlüğü kayıtları: `pnl`/`pnlPct` net, `pnlGross`/`pnlGrossPct` brüt, `fees` toplam
    - Journal kart altında "Brüt: X₺ · Komisyon+BSMV: Y₺" satırı
72. **Eşik alarmları**: `alarms` state ({id, sym, type, op, value, fired, firedAt}). Hisse detayında **🔔 ALARM KUR** butonu (Pozisyon Aç yanı) → modal: Gösterge (Fiyat/RSI/MA200/MACD) + operatör (>/=/<) + değer. `useEffect([allStocks])` ile her tick'te aktif alarmlar test edilir, vuran alarm `Notification` API ile push bildirim atar + `fired:true` işaretlenir. **SİNYAL sayfasında "🔔 EŞİK ALARMLARI" kartı** — aktif/tetiklenmiş alarm listesi + tek tıkla sil + "VURANLARI SİL" toplu temizlik. localStorage `feybot_alarms` (max 50).
73. SW v74 cache key (`feysbot-v74`).

### Faz 9.1 — Komisyon kaldırıldı (v6.3.1)
74. **`calcFees` + `calcNetPnl` + FEE_COMMISSION_RATE + BSMV** tamamen kaldırıldı. Kullanıcı komisyon ödemiyor. Yerine sade `calcPnl(entry, exit, lots)` → `{pnl, pnlPct}` döner. UI temizlendi: Portföy başlığında "Net K/Z" → "K/Z", journal kartında "Brüt/Komisyon+BSMV" satırı kaldırıldı, " net" suffix yok. Tüm hesaplar brüt fiyat farkı.
75. SW v75 cache key (`feysbot-v75`).

### Faz 9.2 — Haber feed bug fix + tarama hızı (v6.3.2)
76. **BUG: Haber feed çalışmıyordu** — canlı test: BigPara RSS 404, NTV Ekonomi 403, allorigins proxy çökmüş, corsproxy.io çökmüş. Yalnız cors.lol çalışıyordu, tek proxy bütün feed'leri yetiştiremiyor.
77. **Düzeltme — yeni RSS kaynakları** (Mayıs 2026 canlı test, hepsi 200 OK + içerikli):
    - Hürriyet Ekonomi (92 item)
    - Milliyet Ekonomi (17)
    - Dünya Gazetesi (25)
    - BloombergHT (20)
    - CNN Türk Ekonomi (35)
    - TRT Haber Ekonomi (60)
    - + mevcut çalışanlar: AA Eko/Politika/Dünya, Sabah Ekonomi, BBC Türkçe
78. **Düzeltme — proxy zinciri yeniden sıralandı**: cors.lol (✓) → api.codetabs.com (✓) → corsproxy.io (yedek) → allorigins/raw (yedek). User-Agent ihtiyacı için `redirect: "follow"` eklendi.
79. **Tarama hızı**: BATCH 12 → 18 paralel (200 hisse ~30 sn → ~15-20 sn).
80. **Day-trade hassasiyeti**: Cache TTL 5dk → 3dk (tarama daha taze veri çeker).
81. SW v76 cache key (`feysbot-v76`).

### Faz 9.3 — KRİTİK bug fix: tarama hiç çalışmıyordu (v6.3.3)
**Canlı endpoint testi (Mayıs 26, 2026)**:
```
PROXY DURUMU (hepsi Yahoo'yu çekemiyor):
  api.allorigins.win/raw         → FAIL (sunucu çökmüş)
  api.cors.lol/?url=             → 429 Rate limit exceeded
  cors.eu.org/                   → 403 Forbidden
  yacdn.org/serve/               → FAIL
  api.codetabs.com/v1/proxy      → 400 "Edge: Too Many Requests"
  corsproxy.io/?                 → FAIL
YAHOO DIRECT:
  query1.finance.yahoo.com       → ✓ 200 OK (Mozilla UA ile)
İŞ YATIRIM:
  www.isyatirim.com.tr           → ✓ 200 OK (CORS açık)
```

82. **Düzeltme**: `PROXIES = []` yapıldı (7 proxy → 0). `fetchJSON` zaten `Promise.any` ile Yahoo'yu direkt çağırıyor (proxy listesinin yanına `push` ediyor). Browser'dan Yahoo direkt 429 vermiyor (CORS başlığı `Access-Control-Allow-Origin: *`). Eğer rate-limit yerse `fetchYahooChart` sonu `fetchIsyatirimDaily(t)` ile günlük fallback'e geçer.
83. **Sonuç**: Tarama artık çalışacak — 7 ölü proxy zinciri sırayla deniyordu, hepsi 5sn timeout × 7 = 35sn boşa harcanıyordu, hiçbiri başarılı dönmüyordu. Direct Yahoo + İş Yatırım fallback < 5sn.
84. SW v77 cache key (`feysbot-v77`).

### Faz 9.4 — PROXIES eski 7'li listesi geri (v6.3.4)
85. **HATA**: v6.3.3'te `PROXIES=[]` yapıldı (terminal'de curl Yahoo direct 200 dönüyor diye). Browser farklı: **Yahoo Finance CORS başlığı vermiyor**, browser-side `fetch()` direkt çağrı CORS engeline takılıyor. Sonuç: hiç veri çekmiyor, TARA bile çalışmıyor.
86. **Düzeltme**: Eski 7'li proxy listesi geri yüklendi (allorigins/raw → corsproxy.io ×2 → codetabs → api.cors.lol → cors.eu → yacdn). `fetchJSON` Promise.any ile tümünü paralel deniyor — biri çalışırsa veri gelir. Proxy'lerin bazıları intermittent çalıştığı için bu zincir gerekli.
87. **Ders**: Browser CORS testi terminalde değil, **gerçek tarayıcıda** yapılır. curl başarısı browser başarısını GARANTİ ETMEZ.
88. SW v78 cache key (`feysbot-v78`) — eski v77 cache'i yeni proxy'siz versiyonu tutuyor olabilir, zorla yenilenir.

### Faz 10 — Tasarım refactor (v6.4) — Midas+Robinhood karışımı
89. **Renk paleti yenilendi** (T objesi):
    ```
    bg:    #060810 → #0a0e17  (daha derin premium siyah)
    bg1:   #0c0f1a → #141b2d  (kart yüzeyi, Midas tarzı)
    bg2:   #111827 → #1d2438  (vurgu)
    border:#1e2d47 → #252d44  (subtle, daha az kontrast)
    text:  #e2e8f8 → #f0f3fa  (daha temiz)
    muted: #4a5a7a → #8a93a8  (daha okunaklı, %20 daha açık)
    green: #00e5a0 → #00d68f  (Robinhood tonu)
    red:   #ff4560 → #ff5a5a  (canlı)
    blue:  #38bdf8 → #4a8eff  (Midas mavisi)
    purple:#a78bfa → #9b6dff  (daha doygun)
    ```
90. **Tipografi sistemi**: "Trebuchet MS" kaldırıldı. `-apple-system, SF Pro Display, Inter, Segoe UI, system-ui` — iOS native SF Pro otomatik gelir, Android Inter fallback, masaüstünde sistem fontu.
91. **`<style>` bloğunda kapsamlı CSS override**:
    - Tüm kart border-radius 8/10/12 → 12/14/16 (yumuşak köşe)
    - Pill (chip) 16-20 → 999 (tam yuvarlak Robinhood tarzı)
    - Buton active scale 0.97 + smooth transition 120ms cubic-bezier
    - Buton hover brightness 1.12 (subtle lift)
    - Input focus 3px blue glow (rgba(74,142,255,0.15))
    - Select custom arrow SVG
    - Bottom nav blur 20px backdrop (iOS native his)
    - Scrollbar ince 6px subtle gri
    - Mobile padding 14 → 18-24px (bol nefes)
    - Selection rgba(0,214,143,0.3) (Robinhood yeşil)
    - Animasyonlar: fadeIn, pulse, shimmer, flashGreen/Red
    - Antialiasing + font-feature-settings ile premium tipografi
92. **JS DOKUNULMADI** — JSX kaynağı kayıp olduğu için inline style kullanan React inline styles kalıyor. CSS override + T tema objesi güncellemesi ile %80 tasarım iyileşmesi.
93. SW v79 cache key (`feysbot-v79`).

### Faz 10.1 — Kaynak yeniden hayatta (v6.4)
94. **`/tmp/feybot_src.jsx` yeniden oluşturuldu**: HTML'deki minified JS Python script ile beautify edildi (4780 satır, 249 KB). Format: `React.createElement(tag, props, children)` — gerçek JSX değil ama düzenlenebilir.
95. **İş akışı**: Edit kaynak → esbuild minify → python inject HTML → SW bump → deploy. Tek seferlik bir kaynak çıkarma + sonsuz Edit/build döngüsü.
96. **Gerçek JSX'e dönüştürme** opsiyonel ek 1-2 saat iş, gerek görülmedi (React.createElement işlevsel olarak aynı, sadece syntax fark eder).

### Faz 10.2 — Gerçek JSX dönüşümü (v6.4.1)
97. **`/tmp/ce_to_jsx.py`** Python parser yazıldı — token-aware (string/template literal/comment koruyarak), parenthesis matching, recursive (inner-most first). 11 pass'ta **729 React.createElement çağrısı JSX'e dönüştürüldü** (sıfır artık kaldı).
98. **Regex literal bug fix**: Beautifier `replace(/&[a-z]+;/g, " ")` regex'ini ';' statement sayıp kırmıştı. Manuel düzeltildi.
99. **Build doğrulama**: esbuild --minify --jsx=transform ile compile → 216 KB minified, syntax temiz, tüm 12 kritik fonksiyon mevcut.
100. **Kaynak iş akışı**:
    ```
    /tmp/feybot_src.jsx (gerçek JSX, 232 KB, ~5000 satır)
            ↓ Edit (geliştirme)
    /tmp/esbuild_pkg/.../esbuild --minify --jsx=transform
            ↓
    /tmp/feybot_compiled.js (216 KB minified)
            ↓ python3 /tmp/inject.py
    standalone/index.html (229 KB)
            ↓ sw.js v++ bump
    🌐 Netlify Drop / GitHub Pages / Cloudflare Pages
    ```
101. SW v80 cache key (`feysbot-v80`).

### Faz 11 — Light Mode (v6.5)
102. **Dark → Light dönüşüm**: kullanıcı isteğiyle palet komple light mode'a alındı. Hibrit hâl bırakılmadı (T objesinin tüm renkleri light, hard-coded `#060810` LWChart bg `#ffffff`, errbox `#0c0f1a` → `#ffffff`, `#ff4560` → `#e63946`).
103. **Yeni Light Palet** (Apple Stocks + Midas Light tonu):
    - bg `#f7f8fb` (soft gri-beyaz arka plan)
    - bg1 `#ffffff` (kart yüzeyi tam beyaz)
    - bg2 `#eef1f6` (vurgu/active state)
    - border `#d7dce5` · border2 `#bcc4d2`
    - text `#0a0e17` (eski dark bg, ironik)
    - muted `#5e6776` · dim `#9ba4b4`
    - green `#00b87a` (Robinhood'tan biraz koyu, beyaz üstünde okunaklı)
    - red `#e63946` · yellow `#d97706` · blue `#2563eb` · orange `#ea580c` · purple `#7c3aed`
104. **HTML/CSS güncellemeleri**:
    - `<meta name="theme-color">` `#060810` → `#f7f8fb`
    - body bg, `#boot`, `.bspin` light tonlara
    - Scrollbar thumb `#c1c8d4` (light gri)
    - `.mob-bottom` blur backdrop `rgba(255,255,255,0.88)`
    - Input/select bg `#ffffff`, focus shadow mavi
    - flashGreen/flashRed animasyon renkleri yeni paletten
    - Selection rengi `rgba(0,184,122,0.25)` text dark
105. **Direkt HTML patch**: `/tmp/feybot_src.jsx` reboot'la silindiği için minified JS'teki `T={...}` string'i direkt Edit'le güncellendi (esbuild recompile gereksiz, görsel değişiklik tek satır).
106. SW v81 cache key (`feysbot-v81`).

### Faz 12 — v6.6 paketi
107. **Sektör nav sekmesi kaldırıldı**: bottom nav (desktop + mobil) 8→7 sekme. `id:"sectors"` NavBtn React.createElement'leri Python paren-matching script ile temizlendi. Sayfa kodu kaldı ama erişilemez (kullanıcı isteği üzerine).
108. **8 yabancı RSS eklendi** (haber gücü 11→19 kaynak):
    - BBC World, BBC Business
    - NYT Home, NYT Business
    - Reuters
    - Guardian Business
    - CNBC
    - Financial Times
    Tümü `category:"dunya"` veya `"ekonomi"`. `analyzeNewsImpact` keyword'leri Türkçe ama Fed/petrol/dolar/altın/savaş gibi yaygın terimleri İngilizce'de de yakalar.
109. **Dark/Light tema toggle** (kullanıcı ayarlanabilir):
    - T objesi IIFE'ye dönüştürüldü: `localStorage.getItem("feybot_theme")` ile palet seçimi (`dark` veya `light` — varsayılan light)
    - DARK palet eski v6.4 paleti (#0a0e17/#141b2d/...)
    - LIGHT palet v6.5 paleti (#f7f8fb/#ffffff/...)
    - IIFE içinde `document.documentElement.style.setProperty('--bg', ...)` ile CSS var set edilir + body bg/color anında uygulanır
    - **Tema toggle butonu** (`#theme-toggle`): sağ üst sabit pozisyon (top: safe-area-inset-top, right: 12px), `🌓` emoji, click → localStorage flip + `location.reload()`
    - Yarı şeffaf beyaz background + backdrop-blur(8px), tüm sayfalarda görünür
110. **Performans**: `.mob-bottom` ve topbar backdrop-filter blur 20px → 10px, 12px → 6px. Eski iOS / düşük güç modda akıcılık artar.
111. SW v82 cache key (`feysbot-v82`).

### Faz 13 — Borsa MCP entegrasyonu (v6.7)
112. **Borsa MCP** (https://borsamcp.fastmcp.app/mcp) entegre edildi — **Fintables/Cloudflare 403 sorunu nedeniyle Fintables yerine bu kullanıldı**.
    - JSON-RPC 2.0 over SSE, CORS açık (browser direkt fetch çalışır)
    - 28 tool: BIST hisseler, kripto (BtcTurk + Coinbase), TEFAS, döviz, TCMB
    - Veri kaynakları: KAP (758 BIST), Yahoo Finance, borsapy, BtcTurk, TCMB
113. **Vanilla JS overlay** olarak eklendi — React UI'a hiç dokunulmadı, risk minimum:
    - `<button id="bmcp-fab">` sağ alt köşede sabit FAB (mavi, "📊 BORSA MCP")
    - Modal: sembol input + market/index/preset/timeframe dropdown + 9 tool butonu + JSON sonuç konsolu
    - Sonuç koyu fonlu monospace pretty-print, scroll'lu
    - Loading/error renkleri (sarı pulse / kırmızı)
    - Escape veya overlay tıklama ile kapanır, bottom-sheet animasyon
114. **Bağlı 9 tool**:
    - `get_quick_info` — P/E, P/B, piyasa değeri, 52H/L, hacim
    - `scan_stocks` — XU100/XU030/XBANK/XUSIN preset taraması (aşırı satım, yükseliş momentum, supertrend AL, T3 AL, yüksek hacim)
    - `get_pivot_points` — S1-S3, R1-R3 destek-direnç
    - `get_technical_analysis` — RSI, MACD, EMA, sinyal
    - `get_dividends` — temettü geçmişi
    - `get_news` — KAP resmi duyuru
    - `get_corporate_actions` — bedelli/bedelsiz/halka arz
    - `get_macro_data` — TCMB TÜFE
    - `search_symbol` — KAP üzerinden sembol arama
115. **Global API**: `window.borsaMCP(tool, args, timeout)` — async, herhangi bir yerden çağrılabilir (gelecekte React entegrasyonu için).
116. **Canlı doğrulama** (8 Haz 2026): THYAO get_quick_info → fiyat=297.25, P/E=2.9, P/B=0.4, piyasa=410.2B TRY. scan_stocks XU100 oversold → MAGEN listesi. İki çağrı da ≤3 sn'de döndü.
117. **Önemli kısıtlama**: Yahoo Finance ~15dk gecikme. BIST kapalıyken (18:00 İstanbul sonrası) kapanış fiyatı sabit. BtcTurk 7/24 anlık.
118. SW v83 cache key (`feysbot-v83`).

### Faz 13.1 — Bug fix + İndikatör uyum doğrulama (v6.7.1)
119. **Bug: `get_technical_analysis` boş döndü** — modal'da çağrı `args={symbol, market}` idi, MCP `timeframe` zorunlu olmasa da bu olmadan `{}` döner. **Düzeltme**: `args={symbol, market, timeframe:tfEl.value}` — modal'daki dropdown değeri tool'a geçer.
120. **Doğrulama (canlı, 8 Haz 2026 saat 20:30)**:
    - GARAN 1d → Fiyat 129.30₺ · SMA20 129.46 · EMA20 127.53 · EMA50 130.43 · RSI(14) 47.59 · MACD -2.90 / sig -3.46 / hist +0.56
    - AKBNK fiyat tutarlılığı: MCP 66.90₺ = Yahoo direct regularMarketPrice 66.90₺ = bot 15m son bar close 66.90₺
121. **İndikatör uyum analizi** (önemli — beklenti yönetimi):
    - Bot Yahoo'dan **15m** TF + 100-200 bar çekip kendi `enrichData()` ile 18 indikatörü hesaplar (kısa vade/scalping/intraday)
    - MCP yfinance ile **1d** TF + 365 bar üzerinden RSI/MACD/EMA hesaplar (swing/uzun vade)
    - Aynı sembol için **iki TF'de farklı sayısal sonuçlar BEKLENİR ve DOĞRUDUR** — bunlar tamamlayıcı katmanlar, çakışma değil.
    - Veri kaynağı (Yahoo) ve formüller aynı olduğu için aynı TF'de denenirse rakamlar **eşleşir** (tutarlılık testi geçti).
122. **Genel bug sweep (yapısal)** — 7/7 PASS:
    - JS syntax temiz · Borsa IIFE syntax temiz
    - 12 kritik fonksiyon korundu (fetchYahooChart, feyAI*, fetchNewsRSS, PROXIES, ...)
    - 6 Borsa MCP elemanı bağlı (FAB, modal, callMCP, window.borsaMCP, ...)
    - z-index sırası temiz (99 < 1000 < 9999 < 10001 < 10002 < 10003)
    - 7 localStorage anahtarı korundu (favs, positions, journal, alarms, news, aikey, theme)
123. SW v84 cache key (`feysbot-v84`).

### Faz 13.2 — MCP retry mantığı + mükemmel uyum doğrulama (v6.7.2)
124. **callMCP yeniden tasarlandı — 3 katmanlı retry + exp backoff**:
    - `_mcpOnce(tool, args, timeout)`: tek deneme, "yumuşak" hata durumlarını `{_retry:true, _reason:...}` ile işaretler (HTTP non-OK, boş yanıt, SSE data: yok, JSON parse hatası, AbortError/timeout)
    - `_mcpSleep(ms)`: setTimeout-based async bekleyici
    - `callMCP(tool, args, timeout)`: 3 deneme — gecikme `[0, 1500ms, 3000ms]`, her denemede timeout +2sn (12s, 14s, 16s)
    - "Sert" hata (`error` field'ı) ilk denemede direkt döner — gereksiz retry yok
    - 3 deneme de başarısız olursa son hata sebebi açık şekilde: `"MCP 3 denemede de yanıt vermedi · son sebep: ... · sunucu yoğun, biraz sonra tekrar dene"`
125. **Loading mesajı güncellendi**: "çağrılıyor (gerekirse 3 deneme + 4.5sn beklenir)..." — kullanıcı sabırlı kalır
126. **Tam regression bug taraması (10/10 PASS)**:
    - JS syntax temiz · Borsa IIFE retry'lı parse OK (4781 chars)
    - 15 mevcut fonksiyon korundu (fetchYahooChart, fetchIsyatirimDaily, feyAI*, fetchNewsRSS, analyzeNewsImpact, getRiskScore, classifyTradeMode, buildUserHistoryContext, getSignals, enrichData, notifySignal + PROXIES, BIST_STOCKS, NEWS_SOURCES)
    - 8 Borsa MCP elemanı + retry artefakları (`_mcpOnce`, `_mcpSleep`) bağlı
    - 10 localStorage anahtarı korundu
    - z-index sırası temiz (99 < 1000 < 9999 < 10001 < 10002 < 10003)
    - 7 dosya bütünlüğü
    - HTTP 200 lokal serving
127. **Uyum doğrulama (canlı, 8 Haz 23:35, BIST 5 sa önce kapanmış)**:
    - 5/5 sembol için MCP ↔ Yahoo **bire bir tutarlı**:
      | Sembol | MCP | Yahoo direct |
      |---|---|---|
      | AKBNK | 66.90₺ | 66.90₺ |
      | THYAO | 297.25₺ | 297.25₺ |
      | SISE | 45.02₺ | 45.02₺ |
      | EREGL | 39.02₺ | 39.02₺ |
      | GARAN | 129.30₺ | 129.30₺ |
    - **İki kaynak da aynı yfinance'i kullandığı için fiyat sapması teorik olarak imkânsız**, ölçtüğümüz tutarlılık bunu doğruluyor.
128. **Piyasa AÇIK GÜN davranışı tahmini** (Pazartesi kapanışından kanıt):
    - Bot bugün 35 × 15m bar çekti (10:00-18:00 + post-market) ✓
    - regularMarketTime 18:09 — kapanış sonrası son tick zamanı ✓
    - Cache 3dk TTL → her 3dk fresh fetch
    - Yahoo free tier ~15dk gecikme → kullanıcı son 15-20dk arası fiyat görür
    - TARA 200 hisse BATCH 18 paralel ≈ 60-80sn açıkken
129. SW v85 cache key (`feysbot-v85`).

### Faz 13.3 — Profesyonel marka kimliği (v6.7.2 final)
130. **Yeni logo / app ikonu** (3 boyutta üretildi — Pillow ile programatik):
    - **Tasarım**: yumuşak köşeli kare (border-radius %20 — iOS HIG), diagonal gradient (sol üst koyu mavi `#1a2657` → orta turkuaz `#00b87a` → sağ alt parlak yeşil `#00e5a0`)
    - **Ana motif**: 3 yükselen mum (candlestick) — küçük→orta→büyük, beyaz body + ince wick. Sağ en yüksek mumun üstünde küçük ▲ ok (yükseliş işareti).
    - **Alt sol köşede minimal `₺` sembolü** — kimliği TR finansa bağlar
    - **Anti-aliasing**: 4× upscale (720/768/2048) → Lanczos downsample
    - **Boyutlar**:
        - `apple-touch-icon.png` 180×180 (7.7 KB) — iOS PWA
        - `icon-192.png` 192×192 (8 KB) — Android PWA
        - `icon-512.png` 512×512 (20.9 KB) — Android maskable
    - Eski "FB" tipi ikonun yerine geçti
131. **Topbar sürüm rozeti**:
    - "FEY'S BOT" gradient yanında küçük `v6.7.2` chip (desk-only class, mevcut `v6.2` rozeti güncellendi)
    - HTML `<title>`: `FEY'S BOT v6.7.2 — BIST Sinyal`
132. **Pillow kuruldu** (`pip3 install --user Pillow`, 11.3.0) — sonraki sürüm grafikleri için hazır.
133. **Tam regression sweep (deploy-ready)**:
    - JS parse 217.3 KB OK · Borsa IIFE 4781 chars OK
    - 15/15 mevcut fonksiyon korundu
    - 5/5 Borsa MCP elemanı + retry artefakları aktif
    - 10/10 localStorage anahtarı (kullanıcı verisi)
    - SW v86 + manifest valid + HTTP 200
    - 4 PNG ikon RGBA + manifest pointer'lar doğru
134. SW v86 cache key (`feysbot-v86`).

### Faz 13.4 — KRİTİK BUG FIX: 54 escape karakter raw render ediliyordu (v6.7.3)
135. **Bug**: Bottom nav (sol taraf desktop) ve diğer Türkçe metinli yerlerde emoji/karakter escape'leri (`₿`, `\u{1F4F0}`, `\xD6`, `İ` vs.) **çift backslash** olarak HTML'e geçmiş — JS string literal yerine raw text olarak render edilmiş. Kullanıcı ekranda **`₿`** / **`KRİPTO`** / **`PORTF\xD6Y`** gibi raw escape sequence'lar görüyordu.
136. **Sebep**: Daha önceki Python `s.replace()` inject script'lerinde escape sequence'ları yanlış quote etmem — Python heredoc içindeki backslash'lar dosyaya çift escape'li yazılmış.
137. **Düzeltme** (Python regex pass):
    - `\\u\{XXXXX\}` (8 adet) → gerçek karakter (📰 🔍 💼 📶 vs.)
    - `\\uXXXX` (29 adet) → gerçek karakter (₿ ★ İ ş vs.)
    - `\\xXX` (17 adet) → gerçek karakter (Ö ü ç vs.)
    - **Toplam 54 düzeltme**, 314 byte kazanım
138. **Sonuç** — bottom nav artık doğru render eder:
    | Sembol | Etiket |
    |---|---|
    | ₿ | KRİPTO |
    | 📰 | HABER |
    | ★ | FAVORİ |
    | 🔍 | TARA |
    | 💼 | PORTFÖY |
    | 📶 | SİNYAL |
139. **Tam regression sweep (8/8 PASS)**:
    - JS parse 217.0 KB · Borsa IIFE temiz
    - 0 bozuk escape kalmadı (sadece regex literal'larda `\b \s \S` — doğru kullanım)
    - 17 mevcut fonksiyon korundu (ErrorBoundary minified ile farklı isim aldı, mantığı çalışıyor)
    - 7 Borsa MCP elemanı + retry artefakları aktif
    - 10/10 localStorage anahtarı
    - Yeni 3 PNG ikon + theme toggle + v6.7.2 rozeti yerinde
    - SW v87, manifest valid, HTTP 200
140. SW v87 cache key (`feysbot-v87`).

### Faz 13.5 — Hisse Kartı UX + TARA hız fix (v6.7.4)
141. **FAB yeniden adlandırıldı**: "📊 BORSA MCP" → **"📋 HİSSE KARTI"** (teknik jargon yerine kullanıcı dili). Modal başlığı + hint metni de güncellendi.
142. **KRİTİK UX FIX — ham JSON çıktısı kaldırıldı**: Hisse Kartı sonuçları artık **Türkçe okunabilir format**:
    - `humanize(act, res)` fonksiyonu: araç başına başlık (⚡ HİSSE ÖZETİ, 🔍 TARAMA SONUCU, 📐 DESTEK/DİRENÇ...)
    - `TRL` etiket haritası (~50 alan): `pe_ratio` → "F/K Oranı", `market_cap` → "Piyasa Değeri", `week_52_high` → "52 Hafta En Yüksek"...
    - Sayı biçimleme `tr-TR` locale: 410205000000 → "410,21 Milyar ₺", 39271281 → "39,27 Milyon"
    - Fiyat alanlarına ₺, yüzde alanlarına % otomatik eklenir; null → "—"
    - Nested objeler ve listeler girinti + ■ başlıklarla; ilk 25 öğe + "... ve N adet daha"
    - Altbilgi: "Kaynak: yfinance · tarih saat" + "⚠ Veri ~15 dk gecikmeli olabilir"
143. **TARA yavaşlık fix**: Canlı testte 7 proxy'nin 7'si de ölü/rate-limited (allorigins EMPTY, corsproxy EMPTY, codetabs "Too Many Requests", cors.lol "Rate limit", cors.eu Cloudflare HTML, yacdn EMPTY). Yahoo direct curl çalışıyor ama browser CORS proxy ister. **BATCH 18 → 8** — paralel istek yükü %55 düşürüldü, rate-limit tetiklenme olasılığı azaldı. Borsa MCP `scan_stocks` (XU100 preset taraması, tek çağrı) modal'da hızlı alternatif olarak duruyor.
144. **Doğrulama**: humanize çıktısı node'da gerçek THYAO verisiyle test edildi — etiketler ve sayı biçimleri birebir doğru. Yeni blokta 0 çift-escape (önceki görsel bug vektörü), 108 geçerli JS \u escape. Ana JS 217 KB + IIFE 9986 chars parse OK.
145. SW v88 cache key (`feysbot-v88`).

### Faz 13.6 — Tarama preset genişletme (v6.7.5)
146. **Hisse Kartı → Endeks Tara'ya 2 yeni preset** (canlı test edilip doğrulandı): `overbought` (aşırı alım/tepe — SAT adayları) ve `bearish_momentum` (düşüş momentum — XU030'da 20 hisse döndürdü). Dropdown artık 7 preset: aşırı satım, aşırı alım, yükseliş momentum, düşüş momentum, supertrend AL, T3 AL, yüksek hacim. `macd_bullish`/`golden_cross` server'da yok — eklenmedi.
147. SW v89 cache key (`feysbot-v89`). Sağlık: JS parse OK, preset ref'leri yerinde.

### Faz 14 — Hisse Kartı bottom nav sekmesi (v6.8)
148. **Hisse Kartı iç opsiyon olmaktan çıktı** — sağ alttaki FAB butonu kaldırıldı, bottom nav'a **📋 KART** sekmesi eklendi (KRİPTO ile HABER arası, desktop sol nav + mobil alt nav = 2 yer).
149. **Teknik yaklaşım (React rebuild'siz, minimum risk)**:
    - Minified nav'a `NavBtn{id:"hissekart",icon:"📋",label:"KART"}` enjekte edildi
    - IIFE'ye **capture-phase** document click listener: `.nav-item` içinde "📋"+"KART" görülürse `stopPropagation` + overlay açılır — React'in `setPage`'i hiç tetiklenmez, sayfa state bozulmaz
    - FAB CSS ile gizlendi (`#bmcp-fab{display:none !important}`) — `fab.onclick` referansı korunduğu için IIFE kırılmadı
150. Doğrulama: Ana JS + IIFE parse OK · KART nav 2 yerde · FAB gizli · listener aktif. SW v90 (`feysbot-v90`).

### Faz 15 — A+B+D+E paketi (v6.9)
151. **A — Oto Hisse Kartı**: KART modalı açılınca `open()` 120ms sonra otomatik `run("quick")` çalıştırır → seçili sembolün P/E, PD/DD, temettü, 52H/L verisi anında görünür (manuel butona basmaya gerek yok).
152. **B — Bugünün Fırsatları**: KART grid'ine 🔥 buton. `scan_stocks` ile seçili endeks (XU100/30...) için `oversold` (dip adayları) + `bullish_momentum` (momentum) paralel taranır, iki satırlık özet liste. Proxy'siz, MCP üzerinden hızlı.
153. **D — Portföy K/Z eğrisi**: KART grid'ine 💼 buton. `feybot_journal` localStorage'dan kapanmış pozisyonları okur, kümülatif K/Z hesaplar, `▁▂▃▄▅▆▇█` unicode sparkline + son 12 işlem + isabet %. localStorage tabanlı, DOM/MCP'siz.
154. **E — KAP bildirim**: IIFE'de `kapCheck()` — 15sn sonra ilk, sonra 30dk'da bir. `feybot_favs`'taki ilk 8 hisse için `get_news` çeker, en yeni duyuru `id`'si `feybot_kapseen`'dekinden farklıysa Notification atar (ilk taramada sessiz, sadece kaydeder — spam önler). 800ms throttle.
155. Hepsi KART overlay + bağımsız IIFE — React'e dokunulmadı, kırılganlık=0. Doğrulama: Ana JS + IIFE parse OK, firsat/portfoy/kapCheck ref'leri yerinde. SW v91 (`feysbot-v91`).

### Faz 16 — 3 kritik düzeltme + kaynak kalıcılaştırma (v7.0)
156. **Madde 3 — JSX kaynağı kalıcılaştırıldı**: `/tmp` reboot'ta siliniyordu. Minified ana React bloğu HTML'den çıkarıldı, beautify edildi (4813 satır, React.createElement formatı), hem `/tmp/feybot_src.jsx` hem **kalıcı `src/feybot_src.jsx`** (254 KB) olarak kaydedildi. Round-trip doğrulandı (esbuild → 220 KB). Beautify'ın kırdığı `/&[a-z]+;/g` regex'i düzeltildi. **Geliştirme akışı artık: src/feybot_src.jsx düzenle → esbuild → /tmp/inject.py → HTML.**
157. **Madde 1 — Borsa MCP veri fallback (yavaşlık kök çözümü)**: 7 CORS proxy'nin tamamı aralıklı ölü/rate-limited olduğundan, `fetchYahooChart` fallback zinciri genişletildi: **Yahoo proxy → İş Yatırım → Borsa MCP**. Yeni `fetchBorsaMCPDaily(t)` fonksiyonu `get_historical_data` (period:2y, 36 bar) çağırıp bot row formatına (`{ts,date,open,high,low,close,volume}`) çevirir. CORS açık, proxy'siz. **Bug yakalandı**: ilk `period:3mo` sadece 7 bar dönüyordu (MCP haftalık aggregate), bot `>10` row ister → null dönerdi; `2y`'ye çıkarıldı (36 bar). Artık 3 kaynak da ölse bot boş ekran yerine günlük veriyle çalışır.
158. **Madde 2 — Sinyal geçmişi inline detay**: SİNYAL sayfasında satıra tıklayınca artık hisseye gitmiyor — satırın altında **inline expand** açılıyor: tam değişim (from→to), sinyal/güncel fiyat, delta+isabet, tarih/saat, **o sembolün toplam sinyal+isabet özeti**, ve isteğe bağlı "→ Hisseyi Aç" butonu. Top-level `useState(-1)` (sgE/sgZ) + React.Fragment ile yapıldı (conditional IIFE'ye hook eklenemeyeceği için state ana component'e kondu).
159. **Bug review**: çift-escape 0 · console.log 0 · debugger 0 · TODO 0 · 9 localStorage anahtarı korundu · tüm önceki özellikler (window.borsaMCP, kapCheck, humanize, hissekart nav, theme-toggle, firsat) intakt. Ana JS 220.4 KB parse OK.
160. SW v92 (`feysbot-v92`).

### Faz 16.1 — Veri kaynağı sırası değişti (v7.1, kullanıcı emri)
161. **Yeni öncelik: 1️⃣ Borsa MCP → 2️⃣ Yahoo → 3️⃣ İş Yatırım**. `fetchYahooChart` başına `const mcp=await fetchBorsaMCPDaily(t);if(mcp)return mcp;` eklendi — MCP dolu dönerse (≥10 row, period 2y) anında onu kullanır, proxy zincirine hiç girmez. MCP boşsa Yahoo (proxy+1d), o da boşsa İş Yatırım. **Not**: MCP günlük OHLCV verir (intraday 15m değil) — grafik artık günlük bazlı, ama proxy yavaşlığı/ölülüğü tamamen bypass edilir. SW v93.

---

## 🎯 v6.7.2 — Genel sistem özeti (final)

### 📊 Veri katmanları (hiyerarşik)
```
ANA AKIŞ (kritik)
  Yahoo Finance (15dk gecikme)
    └─ 7'li CORS proxy zinciri (Promise.any)
       └─ İş Yatırım fallback (günlük data, CORS açık)

BONUS KATMAN (Borsa MCP, retry'lı)
  https://borsamcp.fastmcp.app/mcp
    ├─ 9 tool: quick_info, scan_stocks, pivot, tech, dividends, news, corp_actions, macro, search
    ├─ JSON-RPC 2.0 over SSE
    ├─ CORS açık, browser direkt fetch
    └─ 3 deneme + exp backoff (1.5s, 3s)

KRİPTO
  Binance direkt (BTCUSDT vb. anlık)
    └─ CoinGecko fallback (Türkiye ISP engeli için)

HABER (19 RSS kaynağı)
  Hürriyet/Milliyet/Dünya/BloombergHT/CNN/TRT/AA/Sabah/BBC + yabancı BBC×2/NYT×2/Reuters/Guardian/CNBC/FT
    └─ cors.lol → codetabs → corsproxy → allorigins (sıralı)
```

### 🧠 İndikatör / sinyal motoru
- 18 teknik indikatör (RSI×2, MACD, EMA, MA, BB, Keltner, ATR, OBV, Stoch, ADX, Supertrend×2, VWAP, Vol, Fib, MFI, TSI, AO, Vortex)
- 14+ price action pattern (klasik mumlar + 4-tip Doji + 3-mum + Stopping Volume + VCP + Build Up + ORB)
- Multi-timeframe (15m + günlük HTF) onay sistemi
- 11 ağırlıklı kategoride puanlama
- **FEY-AI yerel motor** (API key'siz, getSignals çıktısını Türkçe rapora çevirir)
- **AI Tarayıcı yerel** (top 5 fırsat seçimi, Claude opsiyonel fallback)
- Risk skorlama (ATR + likidite + güven + ADX + HTF)
- Pozisyon büyüklüğü hesaplayıcı + trailing stop + akıllı vade profili

### 📱 UI — 7 sekme (bottom nav)
1. 🟢 BIST · 2. ₿ KRİPTO · 3. 📰 HABER · 4. ★ FAVORİ · 5. 🔍 TARA · 6. 💼 PORTFÖY · 7. 📶 SİNYAL

### 🎨 Görsel sistem
- Light mode (varsayılan) + Dark mode (sağ üst 🌓 toggle)
- Apple Stocks + Midas Light paleti
- SF Pro Display + Inter font stack
- 14-16px border-radius, bol whitespace, mikro animasyon
- Yeni profesyonel logo (mum motifi + gradient + ₺)

### 🛠️ Geliştirme akışı
```
/tmp/feybot_src.jsx (gerçek JSX kaynak)
     ↓ Edit
/tmp/esbuild_pkg/.../esbuild --minify --jsx=transform
     ↓
/tmp/feybot_compiled.js (~217 KB minified)
     ↓ python3 /tmp/inject.py
standalone/index.html (~243 KB)
     ↓ sw.js v++ bump
🌐 Netlify Drop / GitHub Pages / Cloudflare Pages
```

### 📦 Final deploy paketi
```
standalone/  7 dosya · 300 KB total
├── index.html         243 KB  (v6.7.2)
├── sw.js              v86     (cache feysbot-v86)
├── manifest.json      FEY'S BOT
├── apple-touch-icon   180×180 (yeni)
├── icon-192           192×192 (yeni)
├── icon-512           512×512 (yeni)
└── bist-logo          600×600 (mevcut)
```

### ⚠ Bu turda atlanan (token kıtlığı)
- **Sinyal geçmişinde inline detay**: tıklayınca hisse sayfası yerine satır altında expand — büyük bir minified JSX refactor, sonraki tura.
- **Bottom nav simge sorunu**: kullanıcı detay vermedi, ekran görüntüsü/console hatası ile birlikte sonra bakılacak.

**NOT — kayıp `/tmp/feybot_src.jsx`**: macOS `/tmp` reboot'ta temizlendiği için JSX kaynağı kayboldu. Mevcut sürüm sadece `standalone/index.html` (compiled minified JS) olarak yaşıyor. Yeni özellik için ya HTML üzerinde hedefli string-replace yapılır, ya da JSX yeniden oluşturulup esbuild'lenir (~250KB iş).

### 🔍 Genel bug tarama özeti (v6.3 sonrası)
| Kontrol | Sonuç |
|---|---|
| JS syntax (208 KB) | ✓ Temiz, parse OK |
| Eski state/setter referansı (setNewsTab vs) | ✓ 0 dead ref |
| `standalone-fast/`, `feybot-v6X` kalıntısı | ✓ Yok |
| React conditional hook riski | ✓ Yok |
| Anonim map key prop riski | ✓ 0 yer |
| TODO/FIXME/debugger | ✓ Yok |
| `.last.X` null deref | ✓ runAI'a guard eklendi |
| `localStorage.setItem` ile state senkron | ✓ 8 yer, hepsi useEffect içinde |
| `page === "X"` rota eşleşmesi | ✓ Tüm sayfalar (market/crypto/cryptoDetail/sectors/news/favorites/scanner/portfolio/signals) doğru |

### 🧪 FEY-AI motor doğrulama özeti
| Senaryo | Karar | Doğru tespit edilen | Çıktı uzunluğu |
|---|---|---|---|
| THYAO (AL %78) | Trend takip | MA200/Golden/MACD/RSI sağlıklı/ADX güçlü/Engulfing/HTF/Hacim spike | ~1000 char, plan dahil |
| AKBNK (BEKLE %35) | Bekle | ADX zayıf + waitReasons + Yüksek risk (ATR/likidite) | ~600 char, plan yok |
| TUPRS (SAT %68) | Çıkış | RSI aşırı alım + MA200 altı + Shooting Star + Trend aşağı | ~900 char, plan + doğru yüzdeler |
| GARAN (AL %65 + açık poz + journal) | Dip dönüş | Hammer + Dip 5/7 + bu hissedeki geçmiş (%50 isabet) + açık pozisyon PNL +6.09% | ~1300 char |

**Sonuç**: Motor her hisse için kendi sinyal verisinden bağımsız, doğru ve zengin Türkçe rapor üretiyor. **Token yakmıyor** (API çağrısı yok), anında cevap veriyor.

---

## 🐛 BİLİNEN KISITLAR (eklenmemiş, gerek görülmedi)

### Mevcut limitler (özellik değil, ortam)
- **Yahoo Finance 15-20 dk gecikme**: free tier doğal, swing trader için sorun değil
- **Binance Türkiye'de ISP engeli**: 3 katmanlı fallback yumuşatıyor ama CoinGecko 24h delay var
- **KAP/Mynet iframe X-Frame-Options**: bazı sitelerde iframe blok, "Yeni sekme" yedek link var
- **PWA Web Push iOS 16.4+**: eski iPhone'larda mail uyarı kullanılır
- **Babel kaldırıldığı için her değişiklik esbuild gerekir**: `/tmp/esbuild_pkg/package/bin/esbuild` Mac binary'si

### Eklenmeyen özellikler (gerek görülmedi)
- **Light mode**: ~3000 satır inline `T.x` CSS variable refactor gerekir, marjinal getiri
- **Multi-TF Scanner (1h + 4h tarama)**: mevcut günlük multi-TF zaten yeterli
- **Smart Money Concepts (BOS/CHOCH/FVG)**: marjinal, mevcut motor güçlü
- **WebSocket real-time**: Yahoo destek yok, Binance auth gerekir
- **TradingView gerçek widget**: sembol mapping bug (THYAO→AAPL), kaldırıldı, LWChart kendi datasıyla

---

## 🌐 DEPLOY (Netlify Drop)
1. Local test: `cd /Users/fey/Desktop/bist-bot/standalone && python3 -m http.server 8765` → `http://<MAC_IP>:8765`
2. **Netlify Drop**: [app.netlify.com/drop](https://app.netlify.com/drop) → `/standalone/` klasörünü drop'a sürükle → URL al
3. Telefonda **temiz başlangıç**:
   - iPhone Ayarlar → Safari → Geçmişi ve Web Sitesi Verilerini Temizle
   - Ana ekrandaki eski FeyBot ikonunu sil
   - Safari'yi tamamen kapat (alttan yukarı kart)
   - Netlify URL → Safari → Paylaş → Ana Ekrana Ekle

---

## 🤖 AI ANALİZ AKIŞI (Anthropic Claude)
1. Kullanıcı `console.anthropic.com` → API Keys → key oluştur
2. FeyBot üst barda **🤖** butonuna basıp key girer (localStorage, sunucuya gitmez)
3. Hisse detay sayfasında **🤖 AI ANALİZ** butonu
4. `claude-sonnet-4-5` modeline POST: sembol + ad + sinyal kararı + tüm indikatör snapshot
5. Claude haber/sektör/makro bağlamla harmanlanmış Türkçe görüş üretir (Format: özet + artılar/eksiler + karar + vade)
6. 5sn cooldown (gereksiz API maliyeti koruması)

---

## 💡 SONRAKİ TURDA EKLENEBİLECEKLER
*(v6.1'de 1-6 hepsi tamamlandı. Aşağıdakiler bir sonraki tur)*
1. **Multi-TF Scanner (1h + 4h tarama)**: SWING modunu zenginleştirmek için 1h ve 4h candle confluence
2. **Auto-trade alarmı**: Risk:Reward >= 1:3 ve düşük risk olan sinyalleri push notification ile her saat tarayıp bildir
3. **Smart Money Concepts (BOS/CHOCH/FVG)**: ICT/SMC pattern dedektörü (struktural break, fair value gap, order block)
4. **Backtest motorunun journal'a bağlanması**: "Senin son ay başardığın AL pattern'leri şunlar" şeklinde otomatik içgörü
5. **Pair trading / spread alerts**: İlişkili 2 hissenin ratio'su istatistiksel mean'den sapınca uyarı
6. **News API entegrasyonu** (Reuters/Bloomberg TR feed): Haber-tabanlı volatilite tahmini
7. **Otomatik Pozisyon Sizing 2.0**: Kelly Criterion + risk skorunu birleştir, lot otomatik ayarlansın

---

## 📊 NUMERİK İSTATİSTİK (v6.1)
- ~3800 satır JSX kaynak
- 11 sinyal kategorisi (ağırlıklı puanlama)
- 18 indikatör + 14+ PA pattern
- 7 bottom nav sekmesi
- 36+ BISTBot top-level const, 0 duplicate
- 4 CDN bağlantısı (React/ReactDOM/Recharts/LightweightCharts), Babel YOK
- 196 KB final HTML (188 KB minify JS gömülü)
- 2-4 sn mobile Safari boot süresi
- SW v67
- 0 runtime error (ErrorBoundary aktif sigorta)
- 10 localStorage anahtarı: feybot_v12, _sigs, _favs, _sighist, _alerts, _email, _favgroups, _journal, _posreasons, _sectorhist, _aiscan, _positions, _aikey, _pf, _risk

### Faz 17 — EAGLE EYE: bistIQ kimlik + A kümesi (v7.2)
**KÜME A tamam (emir 1-6):**
162. **Akıllı veri sıralama**: `fetchYahooChart` başında `gunluk=!i.endsWith("m")&&!i.endsWith("h")` — günlük istek→Borsa MCP önce (hızlı/güvenilir), 15m intraday→Yahoo önce (kaliteli). Otomatik, interval parametresine göre.
163. **Rename FEY'S BOT → EAGLE EYE: bistIQ**: topbar (gradient bar→logo img `icon-192.png` 26px + "EAGLE EYE" text / ": bistIQ" yeşil, büyük harf 800 weight), title, manifest (name/short_name=bistIQ/desc), apple-web-app-title, Notification, SW. v6.7.2→v7.2.
164. **Logo header**: app ikonu (gradient+mum+₺) artık topbar'da sol başta.
165. **"Veri çekiliyor"**: "Yahoo'dan çekiliyor (7 proxy paralel)" + "Bağlanıyor..." + boot "FEY'S BOT yükleniyor" → hepsi "Veri çekiliyor…". Proxy/Yahoo teknik detayı kullanıcıdan gizlendi.
166. **Sinyal geçmişi: arama + TARA filtresi**: SİNYAL sayfası başlığına hisse arama input (sgQ — sembol yazınca o hissenin tüm sinyal geçmişi filtrelenir) + "🔍 Sadece TARA" pill toggle (sgTara — yalnızca TARA'da sinyal veren hisseler). İstatistik tüm veriden, liste filtreli.
167. manifest theme/bg light (#f7f8fb). SW v95. Ana JS 221.5KB parse OK, FEY'S BOT kalıntı 0.

**KALAN (sıradaki turlar):**
- KÜME B: Kripto ayrı standalone dosyası (emir 7)
- KÜME C: indikatör iyileştirme + gürültü azaltma + AI eagle-eye karar + AI güçlendirme + price action (borsaninizinden.com modeli) (emir 9-13)
- KÜME D: TARA PDF export (emir 8)

### Faz 18 — Logo + AI sade + PDF + Kripto ayrı bot (v7.3)
- **Logo**: kullanıcının altın kartal görseli (eagle-logo.png 1408×768) kartal başı kare kırpıldı → icon-192/512/apple-touch. Topbar logo 26→48px, "EAGLE EYE" font 20→32px (2 kat).
- **C**: feyAILocalAnalysis eagle-eye karar formatı (Artılar/Eksiler madde→tek satır, "➤ KARAR" başta). feyAIScanTopPicks sade (🦅 EN GÜÇLÜ 5, tek satır/hisse). AI font 12→14px.
- **D**: TARA "📄 PDF" butonu — window.print, AL/SAT ayrı tablo, EAGLE EYE başlıklı, bağımlılıksız.
- **FEY-AI → EAGLE EYE AI** tüm string'ler (kalıntı 0). "Yahoo bağlanıyor" → "Veri çekiliyor". Boot/notification/manifest/title rename.
- **Kripto AYRI BOT**: `standalone-crypto/` — kopya + default sayfa "crypto" + "EAGLE EYE: kriptoIQ" branding + manifest/sw (kriptoiq-v1) ayrı. Aynı motor, ayrı PWA/URL. Kripto logosu kullanıcıdan bekleniyor (şimdilik kartal ikonu).
- SW: BIST feysbot-v98, Kripto kriptoiq-v1.

### Faz 18.1 — Kripto GERÇEK ayrı bot (v7.3.1)
- Kripto botundan BIST-özel sekmeler SİLİNDİ: market, hissekart(MCP), news, scanner (8 NavBtn paren-balanced). Kalan: KRİPTO + FAVORİ + PORTFÖY + SİNYAL.
- Kullanıcının kripto logosu (eagle-logo.png 1380×752) → kriptoIQ icon-192/512/apple-touch.
- SW kriptoiq-v2. Default sayfa crypto. Branding kriptoIQ.

### Faz 19 — Haber RSS GERÇEK fix + AI yorum (v7.4)
- **Sorun**: cors.lol HTML hata sayfası döndürüyordu (RSS değil), codetabs/corsproxy/allorigins ölü → haber gelmiyordu.
- **fetchNewsRSS 4-katmanlı zincir**: rss2json.com (RSS→JSON, ana) → allorigins/get (contents XML) → cors.lol (XML) → codetabs (XML). Ortak parseXML + clean(). İlk dolu sonuç döner. Farklı ağ ortamlarında en az biri tutar.
- **loadNews sıralı + 260ms gecikme** (paralel Promise.all rate-limit tetikliyordu → sıralı for döngüsü).
- **Haber AI yorumu**: analyzeNewsImpact'e `comment` — etkilenen sektör (📈 olumlu / 📉 baskı) + öne çıkan hisseler (↑/↓). HABER kartında 🦅 mavi kutu olarak gösterilir. API key'siz, kuralcı yerel AI.
- SW feysbot-v102. Not: Anthropic sandbox IP'sinden rss2json rate-limit + allorigins boş dönüyor (ardışık test yükü); gerçek telefon/IP'de zincir tutar.

### Faz 20 — Sanal Trader / Paper Trading (v7.5)
- **💰 SİM** bottom-nav sekmesi (signals'tan önce, 2 yer). Yeni state `feybot_paper` {cash, start, pos, trades, seen, dayKey, dayStart}, başlangıç 100.000₺.
- **Otomatik motor** (`useEffect([_e,allStocks])`): sigHistory'deki AL/SAT sinyallerini izler. AL → o hisse pozisyonda değilse nakit %10'u ile sanal alım (lot=floor(cash·0.1/fiyat)). SAT → pozisyon varsa kapat, K/Z trades'e kaydet. `seen{}` map ile tekrar işleme engeli. Mevcut sinyal motoruna DOKUNULMADI (izole useEffect).
- **SİMÜLATÖR sayfası**: Anlık değer (nakit+pozisyon), Toplam K/Z (₺+%), Bugün, Nakit, açık poz sayısı, kapanan işlem, isabet %. Açık pozisyonlar listesi (anlık K/Z, tıkla→detay). İşlem geçmişi (son 40, entry→exit, K/Z). ↺ Sıfırla butonu.
- **Mail**: Günlük rollover'da (dayKey değişimi) otomatik özet maili (EmailJS, email kayıtlıysa) + sayfada "📧 Günlük Özet Maille" butonu.
- Equity = cash + Σ(lot×güncel fiyat). Günlük K/Z = equity − dayStart. Toplam = equity − start.
- Bug tarama: JS parse OK (231.6KB), çift-escape 0, FEY-AI 0, tüm bileşenler doğrulandı. SW feysbot-v103.

### Faz 21 — TDZ bug fix + footer rename + SİNYAL nav kaldır (v7.6)
- **KRİTİK TDZ fix**: paper trader useEffect'i state cluster'dan ÖNCE eklenmişti → "Cannot access 'Ge'(_e) before initialization" runtime crash (Netlify'da beyaz ekran). useEffect state tanımından SONRAYA taşındı (state@119624 < effect@119675 doğrulandı).
- **Footer "FeyBot" → "EAGLE EYE: bistIQ"**: topbar değişmiş ama footer'da ayrı marka span'i ("Fey"+"Bot") kalmıştı — kullanıcının gördüğü buydu, düzeltildi.
- **SİNYAL nav butonu kaldırıldı** (2 yer). Sayfa kodu `t==="signals"` KORUNDU — geri eklemek için: nav grubuna `React.createElement(NavBtn,{id:"signals",page:t,setPage:i,icon:"📶",label:"SİNYAL",badge:_e.length})` ekle.
- 7 sekme: BIST·KART·HABER·FAVORİ·TARA·PORTFÖY·SİM. SW feysbot-v105.

---

## EAGLE EYE Bot Motoru — v3 (2026-06-17)

**Mimari:** App (GitHub Pages PWA) + otonom bulut botu (GitHub Actions, `bot/`). İkisi aynı sinyal motorunu kullanır.

**Sinyal motoru (`bot/engine.mjs` = app `getSignals`):**
- **Timeframe: GÜNLÜK mum** (2y veri → MA50/MA200/ADX geçerli). Eskiden 15dk idi: MA200 hep null → düşen hisseye AL veriyordu (kök bug, düzeltildi).
- 10 indikatör ağırlıklı toplanır (MA/MACD/RSI/BB/SRSI/VOL/ADX/Supertrend/PriceAction/MOM).
- **Momentum confluence:** RSI+MACD+MOM hemfikirse net puan ×1.18, çelişirse ×0.72.
- **Dip dönüş:** MA200 altında 3/7 dip şartı (RSI dip+dönüş, MACD dönüş, BB dip, hacim, stoch, OBV, supertrend flip). Dipler karşı-trend cezasından ve kalite filtrelerinden muaf.
- Karar: MA200 üstü → güven 48+ge×1.3 (≤95); dip → 40+skor×9; MA200 altı momentum → ≤62 (gürültü, filtrelenir).

**Tarama kalite filtresi (`run.mjs`, env: MIN_CONF=65, MIN_ADX=20):** güven<65 / ADX<20 / üst-trend çelişkisi / karşı-trend AL elenir (dipler muaf). Haber-duyarlı: ±15 güven (`news-impact.mjs`).

**AI TRADER (paper, `feybot_paper.json` Gist):** başlangıç 500k (env START_CASH; başlangıç değişince oto-sıfırlama). Sizing %10-30 (güvene göre), max 5 pozisyon. Çıkış: breakeven(+%2), kısmi kâr(ilk hedef yarı), trailing, TP/SL/SAT. TÜM yönetim hafta içi 09:55-18:05.

**Bildirim:** saat başı Telegram (HİSSE TARA + AI TRADER durumu + XU100 relatif). Komutlar: /durum /pozisyonlar. Sağlık alarmı + FATAL bildirimi.

**Çalışma:** `trade.yml` saatlik tetik + `bot/gate.mjs` saat kapısı (10:00–18:00 her 20dk; cron gecikmesinden bağımsız) + kendini yeniden başlatma — ayrıntı OTURUM PAKETİ §3. Repo public → Actions sınırsız.

**Açık işler:** AI (Claude) sermaye dağıtıcısı (onay bekliyor); kalite eşiklerini backtest'le doğrulama.

### v3.1 — Hisse seçim katmanı + backtest (2026-06-17)
- **Göreli güç (RS vs XU100):** hissenin 60g getirisi − XU100 60g getirisi. Endeksten belirgin zayıf (RS<-3) AL elenir (dip hariç). RS≠RSI (RSI momentum, RS endekse kıyas).
- **R:R sıralaması:** adaylar (hedef−fiyat)/(fiyat−stop) oranına göre de sıralanır.
- **Sektör liderliği:** ortalama RS medyan üstü sektörler "güçlü" → seçimde +bonus.
- **Hacim teyidi:** AL'da son hacim 20g-ort'un %70'inin altındaysa (kuruma) elenir (dip hariç).
- **Momentum confluence:** RSI+MACD+MOM hemfikir ×1.18, çelişki ×0.72.
- **Backtest (`bot/backtest.mjs`, 759 AL/1y/10g ileri):** genel %50 isabet/+%0.49; **dip dönüşler %55/+%5.45 (en iyi kenar)** → seçimde dip'e bonus. Güven kusursuz kalibre değil → R:R+RS+exit mantığı kritik.
- Seçim skoru: güven + potansiyel + R:R×3 + RS×0.5 + sektör + dip×2.5.

### v3.2 — İndikatör yapısal eklemeler (2026-06-17, bot+app ortak motor)
- **Squeeze kırılım:** enrichData zaten `squeezeOff` (Bollinger, Keltner içinden çıkış = düşük-vol patlaması) üretiyordu ama kullanılmıyordu → net puan ×1.2. Backtest: squeeze sinyalleri %46 (genel %41 üstü).
- **Anti-chasing / desteğe yakın:** fiyat ma20'den >%8 uzaksa ×0.85 (chasing riskli); trend içi geri çekilme (ma50 üstü, ma20'ye yakın) ×1.1.
- **Rejim:** yatay piyasada (düşük ADX) Bollinger bant uçlarında mean-reversion (alt %15 +8, üst %15 −8).
- **RSI giriş gate:** AL'da RSI≥63 elenir (backtest: erken giriş %42 vs aşırı-alım %34).
- Gerçek-sonuç backtest (hedef-önce-stop): taban %37 → %41. Saf TA tavanı ~%40-55; asıl kâr R:R 1:2 + exit + dip + squeeze.

---

# 🤝 HANDOFF — Başka bir AI için devir notu (2026-06-18)

## Mimari
- **App:** `standalone/index.html` — TEK dosya, minified React (build yok, ~310KB). `<script>` blok **index 6** = ana uygulama. Düzenleme: python string-replace. Doğrulama: scripts[6]'ı çıkar → `node --check` + jsdom headless render (preview sunucusu sandbox'ta çalışmaz). Sekmeler: BIST / HABER / HİSSE TARA / ENDEKS TARA / AI TRADER / SENKRON.
- **Bot (otonom, bulut):** `bot/` — Node ESM, GitHub Actions. `engine.mjs` (sinyal motoru), `data.mjs` (Yahoo), `run.mjs` (tarama+paper trading+Telegram), `news.mjs`+`news-impact.mjs`, `symbols.json` (197), `sectors.json`, `backtest.mjs`. Workflow: `.github/workflows/trade.yml` (self-loop) + `pages.yml`.
- **Repo:** `mfeyavuz-byte/EAGLE-EYE-bistIQ` (public → Actions sınırsız). App: `mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/`.
- **Gist `1ed22561b2f2803380f3dfb99cda53e7`:** `feybot_paper.json` (portföy), `eagle_news.json`, `eagle_sent.json`. **BOT YAZAR (GIST_ID secret token'ı), APP SADECE OKUR (tokensız, DEFAULT_GIST gömülü).**
- **Secrets:** TG_TOKEN, TG_CHAT, GH_GIST_TOKEN, GIST_ID(=1ed2...).

## ⚠️ KRİTİK TUZAKLAR (bunları bil yoksa bozarsın)
1. **engine.mjs ve index.html'deki `getSignals` AYNI mantık, İKİ yerde.** Motor değişikliği HER İKİSİNE de uygulanmalı, yoksa app≠bot.
2. **APP ASLA GIST'E YAZMAMALI** — sadece bot yazar. App'in `[Se]` sync'i + in-app trade'i KAPALI tutuldu; açarsan botun pozlarını EZER (bir kez ezdi, BAKAB pozları gist geçmişinden kurtarıldı). 
3. **Motor GÜNLÜK mum kullanır** (15dk değil): 15dk'da MA200 hep null → düşen hisseye AL (falling-knife). `fetchDaily` 2y, üst trend `fetchWeekly`.
4. **`node --check` geçmesi JSX ağacının DOĞRU olduğunu göstermez** — yanlış parantez render'ı sadece nav'a çökertir. jsdom ile doğrula: `root.firstElementChild.className==='has-bottom-nav'` olmalı, innerHTML ~95k+.
5. **GitHub cron saatlerce gecikir** (2026-11: 8–10 sa) → tetik saatine güvenme; trade.yml saatlik tetik + gate.mjs saat kapısı (bkz. OTURUM PAKETİ §3). **Çalışan döngü, BAŞLADIĞI commit'in kodunu kullanır** — yeni kod için eski run'ı Cancel + Run workflow gerekir.
6. Bot `st.start !== START` ise portföyü sıfırlar (START_CASH env, varsayılan 500k).
7. Pozisyon yönetimi sadece hafta içi 09:55–18:05 (isTradingHours).

## Sinyal/strateji gerçeği (backtest'li)
Saf TA tek hissede ~%37-41 isabet (yön). Güven/ADX/trend isabeti ARTIRMIYOR (kanıt). İşe yarayanlar: **dip dönüşler (%50-55), squeeze kırılım (%46), RSI<63 giriş, R:R 1:2, breakeven+trailing+kısmi kâr**. İsabet düşük ama R:R ile beklenti pozitif. Eşikler env: MIN_CONF=65, MIN_ADX=20.

## AÇIK İŞLER
- **AI (Claude) sermaye dağıtıcısı**: önerildi, KURULMADI. `ANTHROPIC_API_KEY` secret + run.mjs'de Claude'a portföy+adaylar gönderip JSON dağıtım planı alma. En yüksek değerli sıradaki iş.
- Çalışan bot ESKİ commit'te olabilir (730a21e) — son motor (squeeze/RS/RSI gate) bir sonraki run'da devreye girer.
- BAKAB pozları gist'e elle restore ediliyordu (geçmişten kurtarıldı).

## Önceki AI'ın (benim) HATALARIM — tekrarlama
1. **Kök sebebi tam tespit etmeden parçalı fix** yaptım — kullanıcının baş şikayeti. Önce TÜM kaynakları kanıtla (canlı veri/backtest), sonra düzelt.
2. **App'in botun gist'ini ezmesine izin verdim** → gerçek pozisyonlar silindi. İki yazıcı bir gist = felaket; tek yazıcı (bot) kuralını koru.
3. Gist'i, botun gerçek gist'i olduğunu doğrulamadan gömdüm/varsaydım.
4. Açık emirleri tam uygulamak yerine bazen eksik bırakıp fazla açıklama/soru yaptım. Kullanıcı net emir verince TAM uygula.

## Son durum (2026-06-18, devir)
- `bot/scan.mjs` (eski/ölü MCP tarayıcı) SİLİNDİ — workflow yalnız `run.mjs` çağırıyor.
- `bot/README.md` düzeltildi: motor 15dk değil **GÜNLÜK** mum, güven **≥%65**, ADX≥20.
- Tüm `bot/*.mjs` + `*.json` sözdizimi temiz (`node --check` geçti).
- Açık tek kullanıcı-işi: gerçek pozları (BAKAB/HEKTS/KARSN/DEVA/AFYON) **`1ed2...`** gist'indeki `feybot_paper.json`'a geri yaz (app artık yazmadığı için ezilmez). Doğru gist `1ed22561...`, `3ce7...` değil.

## v3.3 — Risk & rejim & öğrenme (bot/run.mjs)
- **Piyasa rejimi:** XU100 < MA200 ise DÜŞÜŞ → max poz 5→2, sadece dip kurulumları, risk yarıya (run.mjs main + runPaper `bearRegime`).
- **ATR risk paritesi:** stop = giriş−2×ATR, hedef = +2R; lot = equity×%1 / stop-mesafesi (bear'de %0.5), tek poz tavanı %30, nakit sınırı. scanOne artık `atr` döndürüyor. Eski sabit %10-30 sizing kaldırıldı.
- **Kurulum öğrenme:** her poz `setup` (dip/trend/counter) etiketli; kapanışta trade'e yazılır. `disabledSetups`: ≥10 işlemde net-zararlı kurulumu otomatik durdurur. Telegram raporunda kurulum kazanan/toplam + rejim satırı.

## v3.4 — Analitik + çıkış + risk kontrolü (bot/run.mjs)
- **A Performans:** günlük `equityLog`; `perfStats/perfReport` (beklenti₺/işlem, isabet, PF, max drawdown, Sharpe, kurulum K/Z). `/performans` komutu + günde 1 otomatik Telegram özeti (`lastPerfDay`).
- **B Çıkış:** ATR chandelier trailing (`tepe−3×ATR`, ATR yoksa %1.5); ölü-para zaman stopu (14 günde |hareket|<%2 → "ZAMAN" ile kapat). Poz açılışta `atr` saklanıyor.
- **C Risk:** sektör limiti (aynı sektörde max 2 poz, `sectorOf`); likidite tavanı (lot ≤ günlük hacmin %5'i, scanOne `avgVol` döndürüyor).

## v3.5 — MCP olay/analist + kural-tabanlı yönetici + pyramiding + backtest + fallback
- **1 MCP katmanı (bot/mcp.mjs, sunucu-tarafı → CORS yok):** en güçlü 6 AL adayı için `get_earnings` (≤3 gün bilanço → blackout), `get_analyst_data` (konsensüs → güven ±, weakFund), `get_financial_ratios` (PE≤0 → ele). Hepsi fail-safe (null'da nötr). market="bist".
- **2 Kural-tabanlı portföy yöneticisi (anahtarsız):** `riskMult` — kurulumun gerçek beklentisine göre risk ×0.6–1.3 (≥5 işlem). Açılış mesajında "↳ gerekçe" satırı.
- **3 Pyramiding:** kazanan (+%4) + hâlâ AL pozisyona BİR kez yarım tranş ekleme, ağırlıklı ortalama giriş + stop yukarı (`ps.pyr`).
- **4 Haftalık backtest:** `.github/workflows/backtest.yml` (Pazar) → backtest.mjs çalışır, sonuç Telegram'a.
- **5 Güvenilirlik:** Yahoo `query1` başarısızsa `query2`'ye düşer (data.mjs). Gap dolumu zaten gerçekçi (kapanış canlı fiyattan, stop fiyatından değil).

## Test: runPaper entegrasyon testi
`node bot/runpaper.test.mjs` — ağsız, mock state + sentetik sinyallerle runPaper'ı baştan sona yürütür (SL kapama, zaman-stopu, pyramiding, açma+ATR risk paritesi, bear rejim, kurulum öğrenme). Test seam'leri: runPaper'ın 4. argümanı `_test={state,forceTrading}` (üretimde verilmez → davranış aynı). main() yalnız doğrudan çalıştırmada tetiklenir (import'ta değil).

## v3.6 — LLM katmanı (Grok + Gemini) + ENDEKS TARA CORS proxy
- **bot/llm.mjs:** `grokXSentiment` (xAI, X canlı arama → hisse duyarlılığı JSON), `geminiAdvise` (Gemini metin). Hepsi fail-safe (anahtar yok/hata → null). Anahtarlar: `XAI_API_KEY`, `GEMINI_API_KEY` (ops. `XAI_MODEL`/`GEMINI_MODEL`).
- **Telegram `/yorum SEMBOL`** → Grok X duyarlılığı (istek üzerine, maliyet kontrollü).
- **Günlük AI yorum** → Gemini sentezi (+top aday için Grok/X), günde 1, `st.lastLlmDay` ile tavanlanır; sadece `GEMINI_API_KEY` varsa.
- **cf-worker.js:** ENDEKS TARA için Cloudflare Worker (MCP'ye CORS proxy). Kullanıcı deploy eder → URL doğrulanır → app'te tek satır URL değişir (app henüz değişmedi).
- Doğrulama: node --check, LLM fail-safe (anahtarsız 5ms null), Grok/Gemini parse testi, runPaper regresyon — hepsi geçti.

## v3.7 — Pozisyon taraması (1-2 ay, sadece bilgi)
- **bot/position-scan.mjs:** günlük Stage-2 trend taraması (MA50>MA200, fiyat>MA50, MA200 yükselen, RSI 50-72, ADX≥20, 6 ay RS>0, OBV birikim). Skor + MA50-altı stop referansı.
- main()'de **günde 1** ayrı Telegram mesajı ("📅 POZİSYON TARAMA"). try/catch izole, `st.lastPosDay` ile tavanlı.
- **runPaper'a/sinyallere/AI TRADER'a SIFIR etki** (regresyon testi geçiyor). Sadece kullanıcı bilgisi; bot işleme almaz.

## v3.8 — App HİSSE TARA: "Aylık" sekmesi (1-2 ay pozisyon)
- `standalone/index.html` (scripts[6]) — 4 cerrahi ekleme: sonuç objesine `monthly` (Stage-2 bayrağı: `k.last.ma50>ma200 & close>ma50 & RSI 50-72 & ADX≥20 & higherTrend YUKARI` — geçmiş mum gerekmez, `k`'den), `Re==="month"` filtre dalı, `pm` sayımı, `C("month","🗓 AYLIK",pm)` sekmesi.
- day/swing **bulma mantığına dokunulmadı**; sadece ayrı sekme eklendi. Tümü/Day/Swing/Aylık.
- Not: App AYLIK = Stage-2 ÖZÜ (k'den). Bot position-scan.mjs ek olarak MA200-eğimi + 6ay RS + OBV kullanır → yüksek örtüşme, birebir değil.
- Doğrulama: python tam-eşleşme (count==1 ×4) + `node --check` app script geçti. jsdom sandbox'ta kurulamadı → render'ı kullanıcı hard-refresh ile teyit etmeli.

## v3.8.1 — App HİSSE TARA UI
- Sekme sırası: **Tümü · Day · Swing · ⏳ Aylık** (Day öne alındı). Aylık emoji kum saati (⏳). Versiyon etiketi v7.5.

## İyileştirme backlog (BUG DEĞİL — ölçümden sonra, kullanıcı onayıyla)
- **mcpEnrich her trading run'da** (top6 × 3 MCP çağrısı = ~18/run, her 20dk) → günde-1'e throttle veya gist-cache (yük + gecikme azalır). Fail-safe olduğu için bug değil.
- **position-scan** günde 1 kez 197 günlük mumu YENİDEN çeker (scanAll zaten çekmişti) → izolasyon için bilinçli; istenirse paylaşımlı veriyle optimize edilir.
- **App AYLIK vs bot position-scan paritesi:** app Stage-2 ÖZÜ (k'den), bot ek MA200-eğimi+6ay RS+OBV. Tam parite istenirse hizalanır.

## v3.9 — PDF: Day/Swing/Aylık ayrımı
- HİSSE TARA PDF'i (React, `#... 📄 PDF`) artık AL sinyallerini **⚡ Day · 📈 Swing · ⏳ Aylık · 📋 Diğer** alt-tablolarına ayırıyor (+ 📉 SAT korunur). `sec(t,a)` helper + `TH` ile tablo markup tekrarsız.
- Aylık = `y.monthly` (Stage-2 bayrağı, v3.8). Diğer = day/swing/monthly dışı AL (hiç hisse kaybolmaz). swing+monthly hisse her iki bölümde de görünür (app sekmeleriyle tutarlı).
- Sadece PDF document.write metni değişti — React render ağacına dokunulmadı. node --check geçti.


## v4.1 — Haber akışı fix (bot→gist→app, deploy gerekmez)
- App haber fallback'i artık `localStorage feybot_gistid` boşsa **gömülü DEFAULT_GIST**'e düşüyor. Bot her run `eagle_news.json` yazıyor; proxy'ler çökse de app gist'ten okur (api.github.com CORS-ok). SENKRON gerekmez.
- ENDEKS TARA: interaktif MCP tool-runner (kullanıcı tool+arg seçiyor) → bot pre-compute edemez. MCP'de browser CORS yok, proxy'ler POST+SSE taşımıyor → **tek çözüm Cloudflare Worker** (browser→worker→MCP) ya da ENDEKS TARA'yı bot-gist veri görüntüleyiciye dönüştürmek.

## v4.2 — ENDEKS TARA bot→gist (deploy yok) + sektör rotasyonu kaldırıldı
- (düzeltme) BIST sayfası "📊 SEKTÖREL PERFORMANS (BUGÜN)" kaldırıldı; "🔄 SEKTÖR ROTASYONU" GERİ getirildi (restore).
- **Bot:** `scanIndices()` 5 endeksi (XU100/XU030/XUSIN/XUMAL/XUHIZ) MCP `scan_stocks` ile sunucu-tarafı tarar (CORS yok) → `eagle_index.json` gist'e yazar (günde 1, `st.lastIdxDay`). Her hisse: sym/name/close/chg/vol.
- **App:** `callMCP` scan_stocks CORS'ta patlayınca `_mcpGistScan` ile gist'ten okur (DEFAULT_GIST gömülü), uyumlu `{stocks}` döner → tüm ENDEKS TARA dalları (fırsat/momentum/dip) otomatik çalışır. preset: bullish_momentum→change desc, oversold→change asc, volume→vol desc.
- **Kaldırıldı:** "🔄 SEKTÖR ROTASYONU" render'dan çıkarıldı (fonksiyon duruyor, gösterilmiyor — şimdilik).
- Doğrulama: bot canlı (XU030 30 hisse) + regresyon; app statik+ana script node --check geçti.
- NOT: app fallback'i `eagle_index.json` doluysa çalışır → bot bir kez (yeni kodla) çalışmalı ki gist'e yazsın.

## v4.3 — Haber kesin fix: gist HER ZAMAN yüklenir
- Tanı: fix canlıdaydı + gist'te 80 taze haber vardı, ama `if(C.length<5)` kapısı proxy'ler ≥5 bayat haber döndürünce gist'i HİÇ okumuyordu.
- Fix: `if(C.length<5)`→`if(1)` — gist `eagle_news.json` (bot her run yazar, 80 haber) HER ZAMAN yüklenir; dedup+sort halleder. Proxy'lere bağımlı değil.
- SW cache v106→v107 (eski cache temizlensin, tarayıcı taze app çeksin).

## v4.4 — HABER KÖK SEBEP (kanıtlı): bayat token → 401
- **Asıl bug:** app, gist haberini okurken localStorage'daki `feybot_ghtoken`'ı Authorization header'a koyuyordu. SENKRON denemelerinden kalan GEÇERSİZ token → GitHub **HTTP 401** → `_r.ok` false → haber YOK. (Portföy tokensız okuduğu için hep çalıştı; haber token gönderdiği için hiç çalışmadı — asimetri buydu.)
- **Kanıt:** bayat token ile gist GET=401, tokensız=200.
- **Fix:** haber gist okuması artık TOKENSIZ (`_hd={}`). Secret gist ID ile tokensız okunur. + v4.3 if(1) hep yükler + SW v107.

## v4.5 — Haber sağlamlaştırma
- dedup `C.title.toLowerCase()` → `(C.title||"")...`: title'sız proxy haberi artık tüm render'ı çökertmez (try/catch dışıydı).
- `analyzeNewsImpact(x.title||"",...)`: null title koruması.

## v4.6 — HABER KOMPLE ELDEN GEÇİRME (asıl tetik bug'ı dahil)
ASIL bug: `jt()` (haber fetch) sadece `t==="news" && 30dk geçtiyse` çalışıyordu → boş cache + yakın `feybot_news_ts` → 30dk dolmadan HİÇ çekmiyordu. Fix: `(se.length===0||30dk)` → cache boşsa HABER açılınca ANINDA çeker.
Tüm zincir garanti: 1) boş-cache anında çek, 2) gist hep yükle if(1), 3) tokensız read (401 yok), 4) dedup title koruması, 5) analyzeNewsImpact null koruması. Render filtresi default "all" (gizlemez).

## v4.7 — Gist ID ekranda gizlendi
- SENKRON metni `"Gist ID: <id>"` → `"Gist bağlı ✓"` (ID görünmez).
- SENKRON gist input → `type:"password"` (değer maskeli). `defaultValue`/localStorage korunur.
- `DEFAULT_GIST` kodda aynen duruyor → okuma/çalışma etkilenmez. Sadece ekranda görünmüyor.

## v5.0 — Algoritmik katman (bot AI TRADER seçimi + scanOne)
5 özellik, hepsi run.mjs (regresyon geçti):
1. **Breadth rejimi:** AL/(AL+SAT) <%40 → `defensive` (max poz 2, sadece dip, yarı risk).
2. **Kesitsel momentum:** _score'da rs ağırlığı 0.5→0.8 + ret60×0.3 (göreli güç tilt).
3. **Vol-targeting:** XU100 20g realize vol → `volScale` (hedef yıllık %20), RISK_PCT × volScale (0.5–1.3 clamp).
4. **Bayes kurulum-edge:** riskMult artık Beta-Binomial shrinkage `(w+4)/(n+8)` (küçük örnek %50'ye çekilir); eşik n≥3.
5. **Trendlilik (Kaufman ER):** scanOne `er` döndürür; _score'a +er×8 (trend hisseyi öne al, choppy'i geri).
- NOT: App HİSSE TARA (index.html ayrı motor) port'u token limiti nedeniyle yapılmadı — bot scanOne (= bot HİSSE TARA raporu) tüm bunları içeriyor. App port'u kalan iş.

## v5.1 — App HİSSE TARA: trendlilik + momentum sıralaması
- `index.html` scanner: `priority`'ye **Kaufman ER ×8** (trendlilik) + **ret60 ×0.3** (momentum) eklendi → trend/momentum hisse listede öne gelir. ER/momentum ham veri `y`'den hesaplanır.
- Breadth/vol-targeting/Bayes EKLENMEDİ (portföy/market-seviyesi; hisse-bazlı scanner'a anlamsız). Bu 3'ü botta (AI TRADER) kalır.
- node --check geçti; diğer scanner mantığı bozulmadı.

## v5.2 — Pre-Momentum (coil) skoru: momentumu oluşmadan yakala
Trailing momentum gecikmeli; coil (vol kasılması + birikim) momentumdan ÖNCE gelir.
- **Bot scanOne `preMom`:** squeezeOn(30) + OBV↑&fiyat yatay(25) + ATR düşük<son60 ort×0.85(25) + squeezeOff&hacim>1.5×ort(20=trigger). _score'a +preMom×0.4. Mevcut enrichData alanlarından, ekstra istek yok.
- **App HİSSE TARA:** priority += squeezeOn(40) + range compression(30: son10 range < son40 range×0.4). k.last + ham veri y'den.
- Asimetrik kullanım: coil'de küçük giriş + teyitte pyramiding (zaten var). Gürültülü → backtest'le eşik ayarı şart.
- node --check (bot+app) + regresyon geçti.

## v5.3 — Algoritmik özellikler Telegram'a yansıtıldı
- HİSSE TARA raporu (m1): AL'lar artık _as skoruyla sıralı (confidence + ER×8 + preMom×0.4 + ret60×0.3). Satırlarda etiket: 🔥coil (preMom≥50), ⚡trend (ER≥0.5), 📈mom (ret60≥15).
- AI TRADER raporu (m2): rejim satırına genişlik (breadth %) + risk ölçeği (vol-targeting) eklendi.

## v5.4 — Equity-curve de-risking + korelasyon-farkında seçim (AI TRADER)
- **Equity-curve de-risking:** st.equityLog son 20 ort altındaysa RISK_PCT ×0.6 (st.eqRisk). Kendi kayıp serisinde otomatik küçülür. m2 raporunda "🛡 kısık" gösterilir. Pozisyon sıfırlama mantığına DOKUNMAZ.
- **Korelasyon-farkında:** scanOne `rets20` (son 20g getiri) döndürür; açma loop'unda aday, eldeki pozlarla corr>0.8 VE _score < en iyi×0.85 ise atlanır — ama aday GÜÇLÜYSE (top'a yakın) korelasyona rağmen alınır (kullanıcı: ikisi de iyi yükselecekse ikisini de al). pozisyona rets20 saklanır.
- NOT: ikisi de portföy-seviyesi → HİSSE TARA'ya (portföysüz) uymaz. node --check + regresyon geçti.

## v4.8 — HABER kesin: gist-önce anında yükle + her açılışta tetik
- jt başında: HABER açılınca ÖNCE gist eagle_news.json'u tokensız çek + `_e` ile ANINDA göster (proxy'leri bekleme; proxy hang/yavaşlığına bağışık). Sonra mevcut akış (proxy+gist merge) arka planda tazeler.
- Tetik: `t==="news"&&jt()` — HABER her açıldığında çeker (eski 30dk/se.length kapısı kaldırıldı; `if(!Le)` çift-tetiği önler).
- SW cache → v108 (tarayıcı taze app çeksin). node --check geçti.

## v5.5 — Kırılım (breakout) tespiti: uzun baz + tepe kırılımı
- **Bot scanOne `breakout`:** önceki 120 gün dar bant ((hi-lo)/lo < %40) VE bugün kapanış band tepesini %0.5 üstüne kırmış VE hacim >1.3×ort → breakout=1. `boTarget` = ölçülen hedef (tepe + band yüksekliği). _score'a +breakout×15. m1 raporunda "🚀KIRILIM→hedef" etiketi.
- **App HİSSE TARA:** priority += breakout (40) — dar bazdan tepe kırılımı (y'den hi/lo, k.last.close>hi). Kırılan hisse listede en üste gelir.
- node --check (bot+app) + regresyon geçti.

## v5.6 — App HİSSE TARA: 💎 Dip Dönüş sekmesi
- Sekme sırası: Tümü · Day · Swing · 💎 Dip · ⏳ Aylık. Filtre `Re==="dip"?g.dipScore>0` (motorun dip sinyali olan hisseler), sayım `dq`.
- Dip = düşüş trendinde 7 kontrol (RSI<32 dönüş, MACD hist yükselen, alt BB, hacim>2×, StochRSI<20, OBV dönüş, SuperTrend flip); skor≥3 aday / ≥5 güçlü / ≥6 mükemmel. Backtest'te en iyi kategori (%63 isabet).
- Aylık sekmesiyle aynı kalıp; day/swing mantığı değişmedi. node --check geçti.

## v5.7 — Dayanıklılık + haber sekmesi kaldırma
- **State yedeği (AI TRADER):** runPaper günde 1, değiştirmeden önce bilinen-iyi state'i `feybot_paper_backup.json`'a yazar (`st.lastBackupDay`). Bozulursa geri yüklenir. Non-blocking.
- **Zengin işlem günlüğü:** açılan poza `feat` (er/preMom/breakout/dip/conf/rs/regime/breadth) eklenir; kapanışta trade'e yazılır → ileride hangi özellik kazandırıyor ölçülebilir + meta-labeling.
- **mcpEnrich throttle:** main'den çıkarıldı, runPaper'da günde 1 (st.lastMcpDay) çalışır. Yük/gecikme azaldı.
- **Haber nav sekmesi KALDIRILDI** (2 nav, NavBtn id:news) — haber kodu duruyor, `git revert` ile geri eklenir.
- AI anahtarları (Grok/Gemini) KODA YAZILMADI — kullanıcı GitHub Secret olarak ekleyecek (XAI_API_KEY, GEMINI_API_KEY). node --check + regresyon geçti.

---
# 📦 OTURUM PAKETİ (SESSION PACK) — başka bir AI için tam devir (2026-07-04)

Bu bölüm, tüm projeyi + son oturumun kararlarını yeni bir AI'ın (veya yeni sohbette benim) sıfırdan kavrayıp devam edebilmesi için özetler. Detaylı sürüm notları için yukarıdaki v3.3–v5.7 bölümlerine bak.

## 1. Proje nedir
**EAGLE EYE: bistIQ** — BIST (Borsa İstanbul) sinyal + kağıt-trade (paper trading) sistemi. İki parça:
- **App** (`standalone/index.html`): tek-dosya minified React PWA (build yok, ~325KB). GitHub Pages'te yayında. Kullanıcı arayüzü: BIST, HİSSE TARA, ENDEKS TARA, AI TRADER, SENKRON sekmeleri. (HABER sekmesi bu oturumda kaldırıldı — `git revert` ile geri gelir.)
- **Bot** (`bot/`): otonom Node 20 ESM (bağımlılıksız), GitHub Actions'ta çalışır (PC/telefon kapalı olabilir). 197 BIST hissesini tarar, AI TRADER sanal portföyünü yönetir, Telegram'a rapor atar.

## 2. Mimari (KRİTİK)
- **Tek yazıcı kuralı:** BOT gist'e YAZAR (`GIST_ID` secret token'ıyla), APP gist'i sadece OKUR (tokensız — secret gist ID ile herkes okuyabilir, api.github.com CORS-ok). App ASLA gist'e yazmamalı (eski bug: app botun pozlarını ezip sildi).
- **Gist `1ed22561b2f2803380f3dfb99cda53e7`** (app'te `DEFAULT_GIST` gömülü, ekranda gizli): `feybot_paper.json` (portföy), `feybot_paper_backup.json` (günlük yedek), `eagle_news.json` (bot RSS yazar), `eagle_index.json` (bot MCP endeks taraması), `eagle_sent.json`.
- **Sinyal motoru** `getSignals`: `bot/engine.mjs` = app'in scripts[6] motorunun BİREBİR kopyası. İkisi ayrı → motor değişikliği İKİSİNE de uygulanmalı.
- **Veri:** Yahoo Finance doğrudan Node'dan (`query1`→`query2` fallback). Günlük mum sinyal, haftalık üst trend. Tarayıcıda Yahoo/MCP CORS'lu → app CORS-proxy zinciri kullanır (flaky) VEYA bot→gist→app (güvenilir).

## 3. Workflow'lar (`.github/workflows/`)
- **trade.yml (2026-11-22 yeniden tasarım):** GitHub cron tetikleri 8–10 SAAT gecikiyordu (09:45 tetiği 18:45–23:00'te geliyordu → bot sabah hiç çalışmadı, kapanış sonrası mesaj attı; Ağu sonundan beri kötüleşti, Actions API'den ölçüldü). Artık: cron **her saat** (`17 * * * *`) → her koşu `bot/gate.mjs` ile İstanbul saatine bakar: seans dışı → mesajsız çık · 05:00–10:00 → 10:00'ı bekle · 10:00–18:00 → 20dk'da bir tara. İş ≤330dk; süre dolunca kendini `workflow_dispatch(mode=loop)` ile yeniden başlatır (GITHUB_TOKEN dispatch'i gecikmesiz + yeni run yaratır; `permissions: actions: write`). Her seansta `PUT .../enable` keepalive (60 gün hareketsizlikte zamanlayıcı kapanıyor — 2026-10-26'da oldu, kullanıcı 11-05'te elle açtı; keepalive'in sayacı sıfırladığı GitHub dokümanında YAZMIYOR, topluluk araçları böyle kullanıyor). Elle Run workflow = `mode=manual` tek tarama+rapor. concurrency tek koşu (bekleyen koşuların 'cancelled' görünmesi normal). Test: `bot/gate.mjs` birim + run bloğunu sahte saatle simülasyon.
- **backtest.yml:** Pazar haftalık backtest → Telegram.
- **pages.yml:** App'i GitHub Pages'e deploy.

## 4. Secrets (GitHub Actions)
`TG_TOKEN, TG_CHAT, GIST_ID`. **`GH_GIST_TOKEN` 2026-09-11'den beri ÇALIŞMIYOR** (gist'e son yazım 09-11 18:08; tüm yazımlar — state'ten bağımsız haber dahil — durdu → token süresi doldu, ~90 gün). Sonuç: AI TRADER 09-11 durumunda DONDU (READ_FAILED koruması sayesinde SIFIRLANMADI: nakit 398.619₺, 1 poz, 35 işlem), komutlar cevapsız. Kullanıcı yeni token (classic, yalnız `gist` scope) oluşturup secret'ı güncellemeli. Artık gist hatası HTTP koduyla HİSSE TARA mesajına ⛔ satırı olarak yazılır (sessiz bozulma yok). `XAI_API_KEY, GEMINI_API_KEY`: **workflow env'e HİÇ GEÇİRİLMEMİŞTİ (önceki oturum hatası) → 2026-11-22'de eklendi.** gemini-2.0-flash 2026-06-01'de kapandı → varsayılan `gemini-flash-latest`. **Grok: xAI eski Live Search'ü (`search_parameters`) kapattı (HTTP 410, ~2026-01) → 2026-11-22'de Responses API (`/v1/responses`) + `x_search` aracına TAŞINDI** (model `grok-4.7`, `max_turns` 2, `from_date` son 3 gün; xAI gönderi başına ücretlendirir: $5/1000 gönderi). Cevap şeması dokümanda tam yok → esnek ayrıştırıcı (`output_text` VEYA `output[].content[].text`). `/aitest` artık GERÇEK X araması yolunu dener, format farklıysa gelen alanları yazar. Canlı anahtarla test EDİLMEDİ (mock testli) → kanıt kullanıcının `/aitest`'i. **`/aitest` Telegram komutu** her anahtarın canlı HTTP durumunu döndürür (teşhis için).

## 5. Bot algoritmik katmanı (runPaper hisse seçimi + scanOne)
scanOne her hisse için döndürür: signal, confidence, price, dip, atr, avgVol, **er** (Kaufman efficiency=trendlilik), **preMom** (coil: squeeze+OBV+ATR-low+fire), **breakout**+boTarget (120g dar bant tepe kırılımı+hacim), **rets20** (korelasyon için), ret60, rr, stopLoss, target1.
runPaper AI TRADER seçimi (`_score` sıralı candidates → aç):
- `_score` = confidence + upside + R:R + RS×0.8 + sektör + dip + ret60×0.3 + **er×8** + **preMom×0.4** + **breakout×15**
- **Filtreler:** disabledSetups (net-zararlı kurulum durdur), blackout/weakFund (MCP earnings/PE), sektör max 2, likidite hacmin %5'i, **korelasyon** (corr>0.8 & zayıf aday → atla; güçlüyse muaf)
- **Sizing:** ATR risk paritesi (equity×%1 / 2×ATR stop mesafesi) × volScale (vol-targeting) × eqRisk (equity-curve de-risking: kendi MA20 altı→×0.6) × riskMult (Bayes Beta-Binomial kurulum-edge); MAXCOST %30
- **Rejim:** XU100<MA200 VEYA breadth(AL oranı)<%40 → `defensive` (max poz 2, sadece dip, yarı risk)
- **Çıkışlar:** breakeven(+%2), kısmi kâr(TP yarı), ATR chandelier trailing (tepe−3×ATR), ölü-para zaman stopu (14g yatay), SAT sinyali, **pyramiding** (kazanan+AL'a bir kez ekle)
- **Öğrenme:** her poz `setup`(dip/trend/counter) + `feat`(giriş özellikleri) etiketli; kapanışta trade'e yazılır → hangi özellik kazandırıyor ölçülebilir
- **State koruma (KRİTİK, dokunma):** gistGet okuma hatasında READ_FAILED → runPaper run'ı atlar, ASLA sıfırlamaz. Yalnız gist GERÇEKTEN boşsa ilk kez başlatır. Günlük `feybot_paper_backup.json` yedeği.

## 6. App HİSSE TARA
Sekmeler: **Tümü · Day · Swing · 💎 Dip · ⏳ Aylık**. `priority` sıralaması: confidence+j+Q+H + er×8 + ret60×0.3 + preMom + breakout. Aylık=Stage-2 (`monthly`), Dip=`dipScore>0` (motorun 7-kontrollü aşırı-satım dönüş sinyali). PDF: AL'lar Day/Swing/Aylık/Diğer kategorili.

## 7. Ölçüm disiplini (feature 2 — kod yok, en önemli)
Baseline `[[measurement-baseline]]` 2026-06-22 kaydedildi (sinyal backtest %50 isabet, +%0.51; dipler en iyi %63). **2026-11-22: backtest canlı filtrelere eşitlendi (§12) → YENİ TABAN: 152 AL · isabet %47 · ort +%1.00 (güven 85+: 78 · %49 · +%1.61; dip: 15 · %20 · −%2.67). Eski yöntem aynı veride: 629 · %48 · +%0.16. Eski tabanla KIYASLAMA.** Plan: ~3 hafta canlı çalıştır (≈2026-07-13), `/performans` + haftalık backtest ile v3.3-5.7 baseline'ı geçti mi kıyasla. **TA edge ince (~%40-50 isabet); R:R + risk yönetimi taşır. Bunlar risk-ayarlı iyileştirme, sihir değil.**

## 8. Doğrulama yöntemi (sandbox)
- Bot: `node --check bot/*.mjs` + `node bot/runpaper.test.mjs` + `node bot/ai.test.mjs` (Grok/Gemini yolları) + `node bot/tg.test.mjs` (Telegram mesajı eksiksiz mi, 429/5xx teslim) + `node bot/data.test.mjs` (haftalık çift mum, gelecek sızıntısı) — hepsi ağsız. Strateji değişikliği öncesi: `node bot/portfolio-sim.mjs [--ters-yol]` (§13) (mock state ile runPaper'ı yürütür — init/reset/açma/kapama/pyramiding test eder). runPaper'ın 5. argümanı `_test={state,forceTrading}` test seam'i (üretimde verilmez).
- App (minified): scripts[6]'ı çıkar → `node --check`. **jsdom sandbox'ta kurulamıyor → render'ı kullanıcı hard-refresh ile teyit eder.** Düzenleme: **python string-replace + count==1 assert** (Edit tool 325KB'de pahalı). Emoji yazma sorunu → `chr()` kullan.

## 9. AÇIK İŞLER (yeni AI/oturum için)
1. **AI anahtarları canlı doğrulanmadı** (xAI uç noktası sahte anahtarla yoklandı: `/v1/responses` canlı, 400 "Incorrect API key"; model/şema ancak gerçek anahtarla). Artık hata görünür: günlük AI yorumunda 🐦 satırı "alınamadı — HTTP …" yazar. Kullanıcı `/aitest` yazıp sonucu iletecek. HTTP 401(Gemini)/400(Grok) → anahtar geçersiz. HTTP 404 → model adı yanlış (XAI_MODEL/GEMINI_MODEL override var).
2. **Cron:** 2026-11-22'de çözüldü (saatlik tetik + saat kapısı + kendini yeniden başlatma, bkz. §3). Ek garanti istenirse dış-cron (cron-job.org → `workflow_dispatch` `{"ref":"main","inputs":{"mode":"loop"}}`) aynen çalışır.
6. **GH_GIST_TOKEN yenilenmeli** (bkz. §4) — yenilenene kadar AI TRADER donuk.
7. **MCP sunucusu taşındı → BOT 2026-11-22'de geçirildi** (kullanıcı onayıyla): `bot/mcp.mjs` → `https://borsa.surucu.dev/mcp` (eski `borsamcp.fastmcp.app` emekli, tek aracı `borsa_mcp_has_moved`). Yeni sunucu JSON yerine METİN döndürüyor (`anahtar: değer`, `## bölüm`, ```tsv tablo) → `parseMcpText` eski JSON şekline çevirir (JSON gelirse aynen). `upside_potential` yok → `summary.mean_target`'tan hesaplanır. Canlı doğrulandı: get_earnings/get_analyst_data/get_financial_ratios/scan_stocks çalışıyor; 5 endeks dolu (sunucu tarama başına 100 hisse tavanı). **APP DEĞİŞTİRİLMEDİ, bilerek:** yeni sunucu CORS vermiyor (OPTIONS 405) → tarayıcıdan zaten erişilemez; app ENDEKS TARA'yı botun yazdığı `eagle_index.json`'dan okur (artık dolu). App'in `fetchBorsaMCPDaily` yedeği 2y istekte AYLIK mum döndürür ("NOT daily candles") → bağlanırsa motor aylığı günlük sanar → bağlanmamalı. Yeni sunucuda `get_quick_info/get_pivot_points/get_dividends` yok. `cf-worker.js` TARGET güncellendi (deploy edilmemiş).
3. **Haber:** app'te "çalışmıyor" şikayeti sürdü; kod proxy'siz kanıtlandı (gist-önce anında yükle + tokensız + her açılışta tetik), muhtemel sebep tarayıcı SW cache. Kullanıcı HABER sekmesini sildirdi (reversible).
4. **ENDEKS TARA:** app MCP'yi tarayıcıdan çağıramıyor (CORS) → bot `eagle_index.json` yazar, app `_mcpGistScan` ile oradan okur. Tam parite için Cloudflare Worker (`cf-worker.js`) alternatifi var (kullanıcı deploy etmedi).
5. **mcpEnrich** günde 1'e throttle edildi.

## 10. EN ÖNEMLİ DERSLER (tekrarlama)
- **Kök sebebi kanıtlamadan fix yapma.** Bu oturumda haberi ~10 kez "düzelttim" ama asıl bug'lar (bayat token→401, 30dk tetik kapısı, proxy-önce yükleme) ancak canlı test/simülasyonla bulundu. İDDİA değil, ÇALIŞTIRIP KANITLA.
- **App'i asla gist'e yazdırma** (botun pozlarını ezer).
- **State sıfırlama mantığına dokunma** (READ_FAILED koruması).
- **Anahtar/secret'ı ASLA koda/repo'ya yazma** (public repo = ifşa). Kullanıcı chat'e anahtar yazarsa: koda koyma, GitHub Secret öner, rotate uyar.
- **Kullanıcı çok sinirli ve sabırsız; her turda eksiksiz+hatasız+token-tasarruflu bekliyor.** Doğrulanmış iş yap, boş söz verme.

## 11. 2026-11-22 tam bot taraması — düzeltilenler (kanıtlı)
- **Telegram 4096 sınırı:** aşan mesaj tamamen reddediliyordu → `sendTG` satır sınırından ≤3900'lük parçalara böler (+15 sn zaman aşımı).
- **Günlük zarar freni:** gün devri işlemlerden SONRA yapılıyordu → günün ilk taraması dünün referansına bakıp alımı engelleyebiliyordu. Devir artık başta. (runpaper.test SENARYO 4: eski kodda ✗, yenide ✓.)
- **MCP filtreleri (bilanço/PE<0/analist) yalnız günün ilk taramasında** uygulanıyordu (günde-1 throttle sonucu kaydetmiyordu) → `st.mcpC` günlük önbellek, tüm taramalarda geçerli.
- **Yedek PATCH beklenmiyordu** → ana kayıtla aynı anda gist'e gidebiliyordu; artık `await`.
- **Equity** taramada olmayan pozisyonu giriş fiyatıyla sayıyordu → `p.last`.
- **Zaman aşımı gövdeyi kapsamıyordu** (data/news/mcp/llm): cevap gövdesinde takılma = sonsuz bekleme → `finally` ile temizleme.
- **Haber HTML varlıkları** (`&#305;`=ı) boşluğa çevriliyordu → doğru çözülür ("Ereğli Demir Çelik..." başlığı 0 → 4 hisse eşleşmesi).
- **Boş endeks taraması** eski `eagle_index.json`'u ezmiyor. Keepalive `backtest.yml`'yi de kapsıyor. Gemini anahtarı URL yerine `x-goog-api-key` başlığında; çıktı tavanı 2048 (düşünen modeller 500'de boş dönebiliyor).
- Doğrulama: ağsız birim testleri (Grok/Gemini/aitest/Telegram/haber/motor stres 24 senaryo) + main() uçtan uca sahte gist ile + workflow sahte saat simülasyonu.

## 12. 2026-11-22 genel tarama (3. tur) — düzeltilenler (kanıtlı)
- **Grok çıktısı neredeyse hiç kullanılmıyordu:** (a) günlük blok `GEMINI_API_KEY`'e bağlıydı → yalnız XAI anahtarıyla Grok HİÇ çağrılmıyordu; (b) Grok yalnız Gemini'nin girdisiydi → Gemini başarısızsa parası ödenen sonuç çöpe; (c) hatalar görünmüyordu ("geçici sorun"). Artık `aiDaily()`: Grok en güçlü AL için çağrılır, sonucu mesajda AYRI 🐦 satırı (+okunan X gönderisi sayısı = arama gerçekten yapıldı), Gemini'ye de girer; hata sebebi (HTTP kodu/mesaj) mesajda ve `/yorum` cevabında. **Grok/Gemini AI TRADER kararlarına GİRMEZ** (geçmiş X verisi yok → backtest edilemez; bilinçli). Canlıda (push öncesi `d96d564`) Grok eski Live Search'te (410) → hiç çalışmıyordu. Test: `bot/ai.test.mjs` (24 kontrol).
- **Haber katmanı yanlış hisselere ±15 güven veriyordu** (bugünkü 80 gerçek başlıkla ölçüldü: 52 hisse ayarlanıyordu, çoğu sahte). Sebepler: şirket adı ALT-DİZE eşleşmesi ("altında"→AYCES, "Karadeniz"→DZGYO); adı geçmek = her zaman +0.5 ("hedef alındı"/maç haberi → HEDEF/HDFGS +15, "zarar açıkladı" bile +); "doğal gaz zehirlenmesi" → enerji +10; "savaş uçağı anma pulu" → ASELS +15, havayolu −8; Fed haberi TCMB faiz kuralını tetikliyordu; sektör kuralı keyfi ilk 6 hisseye gidiyordu (`affected` slice); Kiril "е" → "dolar zirve" hiç eşleşmiyordu; "Perakende" sektörü yok; "politika faizini artırdı"/"faizi %40'a indirdi" ve TAMAMEN BÜYÜK HARF başlıklar hiç eşleşmiyordu. Hepsi düzeltildi (`bot/news-impact.mjs` bot sürümü; app görüntüleme kopyası değişmedi). Sonuç: aynı 80 başlıkta 23 hisse, hepsi gerçek Fed haberinden.
- **Ölü hisse kodları:** KOZAL→TRALT, KOZAA→TRMET, IPEKE→TRENJ, QNBFB→QNBTR (Yahoo eski kod 404, yeni kod canlı); SODA (Şişecam'a birleşti) ve ALTIN (sertifika, veri yok) çıkarıldı → 195 sembol.
- **Backtest canlı stratejiyi ölçmüyordu:** üst trend için GÜNLÜK dilim "haftalık" diye veriliyordu + canlı filtrelerin yarısı yoktu. Artık haftalık mum (tamamlanmış haftalar + o haftanın o güne kadarki kısmı — Yahoo haftalık mumuyla birebir doğrulandı, gelecek sızıntısı yok) + likidite/⚠/hacim/RSI/RS filtreleri. Yeni taban §7.
- **HİSSE TARA'da SAT'lar SESSİZCE kesiliyordu (Telegram sınırı değil):** yalnız ilk 15 gösteriliyor, başlıkta gösterilen sayı yazıyordu ("SAT (15)") → liste tam sanılıyordu. Geçmiş tekrarı (gerçek scanOne kodu, 2026-06-16..11-20, 112 işlem günü): SAT 99 günde 15'i aştı (en kötü 2026-10-16: 118 SAT, 103'ü mesajda yoktu); AL hiç aşmadı (en çok 15). Telegram 4096 sınırı hiç aşılmadı (en uzun mesaj 1.611 krk). AI TRADER her zaman tüm sinyalleri kullandı — eksiklik yalnız mesajdaydı. Artık `buildScanMsg`: en güçlü 15 ayrıntılı + kalanı alfabetik kısa liste (➕ Diğer N), başlıkta TOPLAM. POZİSYON TARAMA da toplamı yazar.
- **sendTG teslim garantisi:** 429 (çok hızlı) alan parça eskiden tekrar denenmeden kayboluyordu → `retry_after` kadar bekleyip yeniden dener; 5xx/ağ hatasında da (3 deneme); mesajlar arası ≥1 sn (`TG_GAP_MS`); 3900'den uzun tek satır kesilmeden parçalanır. Test: `bot/tg.test.mjs` (27 kontrol).
- **SAT satırında stop/hedef** alış yönlüydü ("SAT … hedef 41.76") → SAT'ta gösterilmiyor.
- Gist/Telegram getUpdates çağrılarına zaman aşımı (20/15 sn; gist okumada zaman aşımı = READ_FAILED, güvenli). Hafta sonu elle çalıştırma equity loguna düz nokta eklemiyor.
- **Kurulum budaması kalıcı kilitti → SOĞUMA (kullanıcı kararı 2026-11-22):** trend (Temmuz'dan, 1/12) ve dip (Ağustos'tan, 1/11) kalıcı kapalıydı — kapalı kurulum işlem açmadığı için hiç geri açılamıyordu; düşüş rejiminde yalnız dip açılabildiği için AI TRADER HİÇ pozisyon açamıyordu. Artık `setupPauses`: ≥10 işlem + SON 10 işlem net zarar → son kapanıştan itibaren 30 gün durur, sonra küçük riskle (riskMult 0.6 × savunma 0.5) yeniden denenir. Durdurulanlar AI TRADER DURUM mesajında ⏸ satırı. runpaper.test SENARYO 5 (eski kodda 2 ✗).
- **Cron gözlemi:** yeni saatlik cron'dan Pazar 13 saatte yalnız 2 tetik geldi (03:14Z=06:14 TR, 11:39Z). Hafta içi 05:00–10:00 TR arasında 1 tetik yeter; gelmezse ilk rapor gecikir → kesin garanti dış cron (README).

## 13. Portföy simülatörü (2026-11-22) — strateji değişikliği ÖNCE burada ölçülür
- `node bot/portfolio-sim.mjs [YYYY-AA-GG] [--ters-yol]` (~1 dk, ağdan Yahoo verisi çeker; gist/Telegram'a ASLA yazmaz: anahtarlar silinir + simülasyon sırasında dış ağ kapalı, sızıntı sayacı 0 olmalı). AI TRADER'ı geçmişte gün gün CANLI KODLA oynatır: `scanAll(io)` (o günün verisi; haftalık = `weeklyAsOf`) → `marketContext` (main ile aynı fonksiyon) → `runPaper` (`_test.today/cfg`). Gün içi: açılış→tepe/dip→kapanış yolunda 13 nokta (20 dk'lık bot taklidi); `--ters-yol` sıra varsayımını çevirir. Dahil değil: haber puanı, MCP.
- **Doğrulama:** son gün tekrarı canlı taramayla BİREBİR (84/84 sinyal, rejim/genişlik/vol aynı). Bu doğrulama canlı bir veri hatası yakaladı: Yahoo haftalık serinin sonuna son günü ayrı "hafta" olarak ekliyor (195/195 hisse) → motorun haftalık doji/üst-trend hesabı 1 günlük sahte mumu hafta sanıyordu → `dedupWeeks` (data.mjs) düzeltti. App etkilenmez (Yahoo haftalık çekmiyor).
- **Sonuç (2026-06-16→11-20, 112 gün, 46'sı düşüş rejimi; XU100 −%23.2):** A günde 1 kontrol −%5.56 · **B bugünkü kod −%0.93 (ters yol −%2.65), max DD %2.9** · C dip'i SAT kapatmasın −%2.34 (−%2.73) · D başabaş 1R'de −%4.40 (−%4.25) · E C+D −%5.59 (−%5.41). ⇒ **Mevcut çıkış kuralları en iyisi; C/D/E reddedildi (canlıya alınmadı).** Asıl iyileşme zamanlama düzeltmesiydi (A→B, +3–5 puan; zaten canlıda). Canlıdaki −%11'lik SL çıkışları seyrek kontrolün izi. B hâlâ hafif eksi: düşen piyasada hedefe ulaşan işlem az; risk kontrolü sermayeyi korudu (endeks −%23'e karşı).
- `runPaper` `_test.cfg` (beR, sigExitDip) ve `_test.today` yalnız simülasyon içindir; canlıda varsayılan = eski davranış (e2e çıktısı birebir aynı doğrulandı).
- **Strateji deneyleri (12 ay, 2025-11-17→2026-11-20, XU100 +%4.0; normal / ters gün içi yol):** taban B +%9.21 / −%4.47 (yol varsayımına ÇOK duyarlı → yalnız İKİ yolda da geçen kabul). **G düşüşte yalnız LİDER (RS≥5, MA50 üstü) +%27.87 / −%4.33 → CANLIYA ALINDI** (`bearMode:"leader"`). Reddedildi: F düşüşte alım yok +27.15/−5.02 · H başarısız kırılım çıkışı +12.24/−5.58 · I zayıflama çıkışı +9.50/−5.71 · J TOBO kurulumu +4.43/+0.31 (tobo setup iki yolda zararda) · K genişlik patlaması (12 ayda hiç tetiklenmedi). Deney kodları `cfg`/`io.opts` ile kapalı duruyor.
- **DÜZELTME — SAATLİK simülasyon (`--saatlik`, Yahoo 60 dk gerçek gün içi yol; yol belirsizliği saat içine iner):** sentetik yolla seçilen "lider" saatlikte eski dip moduna karşı KARIŞIK çıktı (lider +13.44/+4.79 · dip +8.06/+7.79) → geri alındı. **Canlı = dip + zayıflama çıkışı (`weakExit`): +%8.25/+%14.15, max DD %4.7/%4.1** — eski koda karşı iki yolda da daha iyi, en kötü durum en yüksek. Zayıflama: o gün sinyali olmayan pozisyon MA20 altına hacimle (>1.2×) kapanır ve RS<−5 ise çık; canlıda 17:30 sonrası değerlendirilir, girdiler `heldInfo` (simülatörle aynı formül). Canlı varsayılan simülatörde birebir doğrulandı.
- **Haber puanı arşivi:** `eagle_news_scores.json` (gist) — günlük {gün: {hisse: puan}}, 180 gün; ~2-3 ay sonra "haber puanı kazandırıyor mu" ölçülecek. Gist okunamazsa yazılmaz.
- **Haftalık özet:** `backtest.yml` Pazar mesajına `portfolio-sim 12ay --saatlik --ozet` eklendi (bugünkü kural setinin son 12 ay getirisi/XU100 farkı/DD/PF → strateji bozuluyorsa erken uyarı).
- **Mesaj sıklığı (kullanıcı isteği):** tarama 15 dk'da bir (trade.yml sleep 900), rapor (HİSSE TARA + DURUM) 30 dk'da bir (`lastReportSlot` = saat×2 + yarım), **YENİ AL anında** (`🔔 YENİ AL SİNYALİ`, hisse başına günde 1, `st.alSeen`; rapor taramasında ayrı mesaj yok, HİSSE TARA'da 🆕). Sahte saatle uçtan uca doğrulandı (11:11 anlık bildirim, 11:12 tekrar yok, 11:31 rapor).
- Not: ALBRK (Eylül'den beri açık, stop=giriş 8.79, fiyat 8.24) Pazartesi ilk seans taramasında başabaş stopla ~−%6 kapanacak — bot aylarca çalışmadığı için fiyat stop'un altına inmişti (beklenen davranış).
- **Haftalık/aylık tutuş (2026-11-23, `node bot/hold-backtest.mjs`, 12 ay, aday ileri getirisi − tüm likit hisseler):** Stage-2 listesi (position-scan) 21 günde +%2.30 (yarılar +3.33/+1.25), 5 günde +%0.90 (+1.02/+0.77). Ayrı haftalık kurallar: MA20 geri çekilme +0.04, 20g kırılım +0.08 (şans düzeyi), Stage-2+geri çekilme +0.58. ⇒ Günlük "POZİSYON TARAMA" mesajı "TUTUŞ LİSTESİ — haftalık & aylık" oldu, ölçüm satırıyla. AI TRADER bunları işlemez (bilgi).
- **MODEL PORTFÖY (2026-11-26, `bot/model-portfolio.mjs`):** her Pazartesi 08:00 İstanbul (trade.yml: 05:00–10:00 bekleyen koşu `gate.mjs mp` ile 08:00'de `EAGLE_MODE=portfolio`; kaçarsa haftanın ilk seans raporunda, `st.lastMPWeek`). Kullanıcı isteği: HER HAFTA DOLU portföy, nakit yok. AYLIK 8 hisse = Stage-2 (ölçüm +%2.03/ay evrene göre) → yetmezse düşük oynaklık → 6a RS ile doldurulur. 3 AYLIK 10 hisse = düşük oynaklık + MA200 üstü + RS>0 (test edilenlerin en az kayıplısı −%0.35; hiçbiri 3 ayda piyasayı geçmedi, mesajda yazılı). Eşit ağırlık, sektör ≤2, stop'lu. Test: Actions → Run workflow → mode `portfolio`.
- **TAKİP LİSTESİ:** AKSEN, ALARK, ASELS, ASTOR, EUPWR, KCHOL, PGSUS, THYAO, TRMET, TUPRS, XBANK (endeks), YEOTK — alfabetik (env `WATCH` ile değişir) — her raporda AYRI mesaj: botun kalite filtreli canlı sinyali AL/SAT, değilse BEKLE + tetik/destek seviyeleri. EUPWR sembol listesine eklendi (196).
- **Tutuş listesi en az 5 hisse (kullanıcı isteği, 2026-11-26):** Stage-2 adayı 5'ten azsa aylık model portföyün sırasıyla (düşük oynaklık → 6a RS) tamamlanır, mesajda belirtilir. Model portföyler zaten 8/10 hisse (her zaman dolu).
- **Ek özellikler (2026-11-26):** (1) model portföy HAFTALIK PERFORMANS — Pazartesi mesajında geçen haftanın gerçek getirisi (stop yiyen stop fiyatından) + birikimli, XU100'e karşı (st.mp, st.mpHist 52 hafta); (2) MODEL STOP UYARISI — 17:30+ stop altındaki model hissesi → 🛑 anında (portföy başına bir kez); (3) TAKİP TETİK UYARISI — YEOTK/EUPWR/GESAN/ASTOR tetik seviyesini alttan üste geçince 🎯 anında (günde 1, tetik türü değişirse yok; st.watchPrev/watchHit); (4) BİLANÇO UYARISI — model portföy ve takip listesi satırlarında bilançoya ≤3 gün → ⚠ (MCP get_earnings, günlük önbellek st.earnC). Testler: tg.test (tetik), e2e sahte saatle (stop, performans).
- **Gün sonu özeti + Telegram komutları (2026-11-26):** seans döngüsü bitince 18:20'de (Yahoo ~15 dk gecikme) `EAGLE_MODE=summary` → 🌇 tek mesaj: AI TRADER gün K/Z + açılan/kapanan, XU100, model portföy (kayıttan beri + bugün), takip listesi kapanışları, son taramanın AL/SAT'ı, günün yeni AL'ları (günde 1, st.lastSummaryDay; manuel test mode=summary). Komutlar: /komutlar /model /takip /hisse SEMBOL (+ mevcut /durum /performans /yorum /aitest); /start = durum + komut listesi. Cevap en geç ~15 dk (bot seansta 15 dk'da bir çalışır).
- **Sadeleştirme testi (2026-11-27, saatlik 12 ay, iki yol; `portfolio-sim --off=<filtre> --cache=`):** taban +7.80/+19.95. KALMALI (kapatınca iki yolda da kötü): ADX≥20 (−3.2/−7.0), RSI≥63 (−1.4/−12.7), endekse göre zayıf AL RS>−3 (−2.9/−7.7). KARIŞIK (kanıt yok, kalsın): güven≥65 (+15.2/−8.2), hacim kuruması (+8.5/−7.5), likidite (+0.9/−5.3). ETKİSİZ (sinyal sayısı da birebir aynı → motor zaten eliyor, fazlalık): üst zaman ⚠, düşen haftalık trende AL yok, yükselen haftalık trende SAT yok. Kullanıcı onayı olmadan hiçbiri çıkarılmadı; `off` bayrakları yalnız simülatörde.
- **Etkisiz 3 filtre KALDIRILDI (kullanıcı onayı, 2026-11-27):** üst zaman ⚠, düşen haftalık trende AL yok, yükselen haftalık trende SAT yok (run.mjs scanOne + backtest.mjs). Kaldırma öncesi/sonrası 20 örnek günde sinyal sayısı birebir aynı (135 AL / 575 SAT).
- **KRİTİK VERİ HATASI (2026-11-28):** Yahoo son (bugünkü) mumun kapanışını null veriyor (27 Kasım tüm hisselerde) → yfetch mumu atıyordu → bot bugünü HİÇ görmüyordu (dünkü veriyle sinyal; kullanıcının 'endeks döndü ama SAT verdi' şikâyeti). Düzeltme: son mumun close'u null ve meta.regularMarketTime o mumdan sonraysa close = meta.regularMarketPrice (data.mjs; günlük/haftalık/saatlik). data.test 3 kontrol.
- **⚡ KISA VADE KATMANI (2026-11-28, 2 yıl saatlik ölçüm):** ENDEKS DÖNÜŞ GÜNÜ (XU100 gün içi ≤−%1, kapanış dünkü üstü) → dipten en çok toparlanan 10: 3g +%1.48 (yarılar +1.49/+1.47; 18 gün küçük örnek) — gün içi 🔄 anında uyarı (günde 1, st.revDay) + gün sonu kesin liste. GÜÇLÜ KAPANIŞ (≥+%4, tepeye yakın, hacim 1.5×): 3g +%0.39. SERT DÜŞÜŞ (≤−%4): 3g −%1.25 → uzak dur. Reddedilen (şans düzeyi): saatlik RSI dönüşü, gün içi −%2→dünkü kapanış üstü, 3g −%5→EMA20. HİSSE TARA'da 'Diğer' kısa listesi kaldırıldı (kullanıcı isteği; hepsi ayrıntılı).
- **Sade AL/SAT mesajı (kullanıcı isteği 2026-11-28):** her satır YALNIZ 'SYM · giriş · hedef · stop' (AI TRADER kuralı: stop 2×ATR, hedef 2R; SAT'ta ters yön); taraf başına en güçlü 5 + toplam; tam liste /tara.
- **Kısa vade → AI TRADER denemesi (2026-11-28, saatlik 12 ay, iki yol; taban +7.80/+19.95):** S1 dönüş+güçlü kapanış ≤3 poz 3 gün +20.41/+11.15 · S2 yalnız dönüş günü +11.46/+17.59 · S3 −%4 düşeni alma +6.60/+19.49 · S4 S1+S3 +20.63/+10.87 → hiçbiri iki yolda tabanı geçmedi; 'kisa' kurulumu iki yolda da zararda. CANLIDA KAPALI (cfg short/avoidWeak=false); kısa vade listeleri Telegram'da bilgi olarak sürüyor. shortCore canlı ve simülatörde ortak.
- **Takip listesi sade + kısa vade (2026-11-28):** her hisse 'giriş · hedef · stop' (AL/SAT: AI TRADER kuralı; BEKLE: giriş = alım tetiği, stop/hedef tetikten 2×ATR/2R) + kısa vade durumu (🔄 dönüş günü toparlananlar / 🚀 güçlü kapanış / 🧊 ≤−%4 uzak dur). shortTermC: bir çalışmada tek hesap.
- **ABD botundan B serisi (2026-11-28):** (1) CANLI VERİ DENETİMİ — seansta (10:20+) XU100 son mumu bugün değil ya da son fiyat >45 dk eski → AI TRADER işlem yapmaz, yeni AL/tetik/stop/model yedeği yok, raporda ⛔ VERİ BAYAT (rows.t = Yahoo regularMarketTime). (2) BOT DURDU — seansta aynı gün önceki çalışmadan >45 dk → ⚠ bildirim (st.lastRunAt). (3) FİKİR KARNESİ — gist eagle_ideas.json: 🔔 yeni AL (10g), 🎯 takip tetiği (10g), 🔄 dönüş günü / 🚀 güçlü kapanış (3g); gün sonunda HEDEF/STOP/SÜRE + R (aynı mumda ikisi=STOP); gün sonu özetinde 30g karne, /karne komutu. (4) EĞİTİM/TEST — portfolio-sim tablosunda ilk %60 / son %40 getiri. (5) MAKRO — bot/macro.json TCMB PPK 2026 tarihleri (2027 açıklanınca eklenmeli) + TÜİK enflasyon (her ayın 3'ü, hafta sonu→ilk iş günü); HİSSE TARA ve 🔔'da uyarı. (6) EŞİK AYARI — son 90 gün ≥20 sonuçlanmış AL fikri; mevcut eşikte ort. R ≤ 0 ise ort. R>0 olan en düşük daha yüksek eşik (75/85/90), yalnız sıkılaşır, yalnız 🔔 bildirimlerine uygulanır (st.alertMinConf). (7) SEKTÖR — zayıf sektördeki (sektör RS medyan altı) AL'ler HİSSE TARA'da sona iner (Yahoo'da sektör endeksi yalnız XBANK/XUSIN var → sektör gücü hisselerden). Test: bot/karne.test.mjs (16), sahte saatle bayat/taze/bot-durdu uçtan uca.
- **İlk tarama 10:15 (2026-11-28):** seans 10:00 ama Yahoo BIST ~15 dk gecikmeli → 10:00 taraması dünkü veriyle çalışıyordu. gate OPEN=615, MAX_WAIT=315 (05:00'ten itibaren bekler). Model portföy Pzt 08:00 aynen.
- **GÜÇ KADEMESİ (2026-11-28, ölçümlü):** GÜÇLÜ AL = AL + 4 teyitten ≥2 (güven≥85 · bobin/at nalı yukarı · güçlü kapanış · MA50>MA200 ve fiyat MA50 üstü): 10g piyasaya +%1.60 (yarılar +1.70/+1.49) vs AL +%0.30. GÜÇLÜ SAT = SAT + gün ≤−%4 (−%0.88; diğer SAT teyitleri işe yaramadı, mum yapısı aşağı ters çalıştı). Mesajda yapı adı yok; satır '🟢🟢 SYM GÜÇLÜ AL · giriş · hedef · stop'. Takip listesi de kademeli.
- **RSI2 dönüş listesi:** gün sonu özetinde, yalnız XU100 MA200 üstünde (rsi2Core); karneye k=RSI2 (10g). **Haftalık karne:** Cuma gün sonundan sonra ayrı mesaj (7g karne, AI TRADER/XU100 haftası, model portföy).
- **APP hizalaması (2026-11-28):** fetchYahooChart son mum close=null → meta.regularMarketPrice (botla aynı); ölü kodlar (KOZAL→TRALT, KOZAA→TRMET, IPEKE→TRENJ, QNBFB→QNBTR, SODA çıkarıldı); haber kuralı Kiril 'е' + 'Perakende' düzeltildi. 4 script bloğu node --check ✓. Push'ta Pages yeniden yayınlanır.
- **Seans dışı komut modu (2026-11-28):** /tara 'çalışmıyor' şikâyeti: kod doğruydu, bot komutları yalnız seansta okuyordu (hafta sonu/gece cevapsız). Artık saatlik tetik seans dışıysa EAGLE_MODE=cmd: bekleyen komut yoksa hemen çıkar; varsa (gerekiyorsa tarayıp) cevaplar. **MCP sağlık:** borsa.surucu.dev 2026-11-28'de 503 'no available server' — bir çalışmadaki tüm MCP çağrıları başarısızsa HİSSE TARA'da ⚠ satırı (mcpHealth).
- **Gün içi / 2–3 gün motor önerileri ÖLÇÜLDÜ (2026-11-28, saatlik 2 yıl, giriş 1 saat sonra; eğitim %60/test %40; bot/intraday-research.mjs):** ORB +0.01/+0.08 · RVOL≥2× gün sonu −0.13 · dünkü tepe kırılımı ~0 · gap+tutunma gün sonu −0.50 · genişlik dönüşü XU100 3g +0.23 (koşulsuz +0.10, zayıf) → HİÇBİRİ eklenmedi. Gecikmesiz girişte de sonuç aynı/kötü → sorun veri gecikmesi değil; BIST'te gün içi kırılımlar ortalamaya dönüyor. TEK tutarlı bulgu ters yönde: endeks ≤−%1 iken hisse ≥+%1 → 3g −%1.04 (eğitim −0.75/test −1.47) → takip listesi/hisse kısa vade satırında ↘ uyarı.
- **⚡ KISA VADE AL listesi (2026-11-28):** yükselen trendde geri çekilme ailesi ölçüldü (günlük 2 yıl, eğitim/test): trendde 3 gün üst üste düşüş 3g +%0.26 (+0.24/+0.29) ✓, MA20 geri çekilme 5g +0.25 ✓, RSI2<10 trendde 3g +0.14, gün −1.5..−4% ~0. Birleşik liste (kvList; kota dönüş 5/güçlü 3/trend3 3/RSI2 3, ≤10): dönüş günü + güçlü kapanış + trendde 3g düşüş + RSI2 (XU100>MA200); dışla ≤−%4 ve tek başına yükseliş. Seviye: giriş kapanış, stop 1×ATR (≤%5), hedef 1.5×ATR (≤%7.5), ≤3 gün. Gün sonu özetinde + 🔄 dönüş uyarısında; karneye k=KV.
- **📌 MA20 LİMİT (2026-11-28):** trendde MA20'ye gün içi dokunuşta limit alım: aynı gün piyasaya +%0.58 (eğitim +0.57/test +0.60), 3g +0.45, 5g +0.41; kapanıştan alımda avantaj YOK (+0.03). Gün sonu özetinde 'Yarın MA20 limit' listesi (≤8, MA20'nin ≤%4 üstü), ertesi seansta dokunursa ✅ uyarı + karne (k=MA20, 5 gün; st.ma20).
- **Kısa trend + 200 HMA + SİTE (2026-11-28):** "yükselen trend" artık KISA tanım: MA20>MA50 ve MA50 10 günde yükseliyor (eskiden MA200'lü uzun tanım). Ölçüm: MA20 limit kısa trendle aynı gün +%0.61 (0.60/0.63), 3g +%0.57 → korundu; trendde 3g düşüş +%0.22 (0.06/0.46). **200 HMA (haftalık 5 yıl, 8 hafta piyasaya göre):** aşağı kırılım −%1.63 (2 hafta teyitli −%2.23) → SAT · ilk yukarı kırılım −%2.24 → ALMA (hacimli −%4.38, ≥%5 üstü −%7.00 → KOVALAMA) · teyitli yukarı (2 hafta üstünde) +%0.89 (+0.85/+0.95) → AL · destek testi −%0.75. `wma200Status`/`wmaScan`: takip listesinde satır, gün sonu özetinde "🧭 200 HAFTALIK ORTALAMA" bölümü. **Site:** bot her raporda/gün sonunda gist `eagle_signals.json` yazar (tarama AL/SAT kademe+seviye, takip, AI TRADER, kısa vade, MA20 limit, uzak dur, 200 HMA, model portföy, karne); `standalone/bot.html` bunu yalnız OKUR (uygulamada sol altta "🤖 Bot sinyalleri" düğmesi; sw v109). jsdom ile gerçek veriyle render testi: 9 bölüm, NaN yok, veri-yok ve 403+önbellek yolları çalışıyor.
- **KART taşıma + ENDEKS TARA düğmeleri (2026-11-28, FEY-BOT-2-DEVIR §5):** (1) KART nav sekmesi zaten yoktu (nav: BIST · HİSSE TARA · ENDEKS TARA · AI TRADER · SENKRON) → işlem gerekmedi. (2) Hisse detayında ALARM KUR'un yanına "📋 KART": `window.bmcpOpen(sym)` kart penceresini açar, `#bmcp-sym`'i doldurur, Hızlı Bilgi'yi çalıştırır; Pivot/Teknik/Temettü/Haber düğmeleri pencerede. (3) ENDEKS TARA: ön ayar açılır listesi kaldırıldı → numaralı düğmeler (1 Aşırı Satım · 2 Yükseliş Momentumu · 3 Düşüş Momentumu · 4 Trend AL · 5 T3 AL · 6 Yüksek Hacim · 🔥 Bugünün Fırsatları); tık = `borsaMCP("scan_stocks",{index,preset,timeframe})`; sonuç listesi "📄 PDF" ile yazdırılır. Devir listesinde olmayan "Aşırı Alım (Tepe)" düğmesi çıkarıldı. sw v110. **Not:** `src/feybot_src.jsx` 2026-06-15'ten beri güncellenmemiş (index.html'deki bmcp-overlay, gist okuma, Kasım düzeltmeleri yok) → oradan derlemek uygulamayı GERİ ALIR; düzenleme doğrudan index.html'de yapıldı. Doğrulama: node --check (blok 6 ve 8) + jsdom render (#root 92k, has-bottom-nav, hata yok) + ENDEKS TARA düğme/MCP çağrısı/PDF/kart penceresi testi + detay düğme satırının izole çalıştırılması.
- **📐 Formasyonlar + 200 HMA v2 + site eşitleme (2026-11-28):** Ölçüm (günlük 2y, 196 hisse, piyasaya göre, eğitim/test; canlı `paCore` geçmişe uygulanıp birebir doğrulandı): ✓ **Elliott ABC** (yükselen trendde düzeltme bitti, B tepesi kırıldı) zigzag %10: 10g +%2.93 (3.09/2.69) · 20g +%4.14 (4.48/3.63); %6: 10g +%1.26 → AL (10–20g, stop C dibi, ≤−%8) + KV listesine "Elliott ABC" kaynağı + karnede "EW". ✓ **Elliott 3. dalga** (≥%20 düşüş sonrası hariç) 10g +%0.84 · 20g +%1.41 (0.86/2.23) → AL. ✗ **Dipten dönüş** görünümleri (≥%25 düşüş+5g tepe −%1.19/10g, RSI uyumsuzluk −%1.16, ikili dip −%2.18) ve sert düşüş sonrası hacimli **düşen trend kırılımı** (−%2.00) → UYARI (10 gün tutmak için ALMA); düz düşen trend kırılımı +%0.48 (zayıf). **200 HMA v2** (haftalık 5y): güven bandı −%1 (bant içi kapanış 8h +%0.17 → SAT değil; −%1 altı −%2.40 → SAT) · YUKARI KIRILIM ayrı satır (kırılım haftası alım −%2.87 → takibe al) · ✓ kırılım sonrası %3 içine geri çekilme 8h +%3.00 (2.96/3.05) → AL · 2. hafta toleranslı teyit +%1.14 → AL · erken günlük teyit (2–3 gün) negatif → verilmedi. Öneriler: ✓ portföy/takip/AI TRADER hissesi 200 HMA'yı kırarsa gün sonunda "çık" uyarısı (aşağı kırılım ölçümü) · ✗ destek testi HMA yükselen (−%1.10), aşama-2 birleşimi (−%5.19), aşırı uzama "kâr al" (%40–80 üstü +%2.0 → reddedildi), XU100 200 HMA rejimi (dönem boyu hep üstünde → ölçülemedi). **Site** (`bot.html`): Elliott, uyarılar, 200 HMA türleri (KIRILIM/BANTTA), model portföy getirisi, AI TRADER son kapanan işlemler. ENDEKS TARA'ya önceki "Aşırı Alım (tepe)" geri eklendi (7). sw v111. Testler: karne.test'e 200 HMA v2 (6) + formasyon (4) testi.
- **🏦 Borsa MCP önerileri Telegram'da + Elliott eğitim kuralları (2026-11-28):** MCP sunucusu (borsa.surucu.dev) yeniden çalışıyor. Okuma hataları düzeltildi: tek sonuçlu tarama nesne→dizi (`mcpRows`), toplu analist özeti JSON metni (`anSummary`; mcpEnrich de bunu kullanıyor). **Gün sonu ayrı mesaj "🏦 BORSA MCP ÖNERİLERİ"**: XU100 Supertrend AL / T3 AL / yükseliş-düşüş momentumu / aşırı satım-alım + analist konsensüsü (takip listesi + botun AL'ları, ort. hedef ve potansiyel) + "ÜÇÜ BİRDEN" (bot AL ∩ MCP yükseliş ∩ analist AL) — bot ölçümü değil, "bilgi" etiketli. **/hisse** artık MCP kartı ekliyor (analist, teknik sinyal, F/K–PD/DD–FD/FAVÖK, bilanço tarihi, KAP haberi varsa). `get_news` sunucuda şu an boş dönüyor → ayrı /haber komutu eklenmedi. Site: "Borsa MCP" bölümü. **Elliott (eğitim serileri: Jamiryo "Elliott Dalgaları Eğitim Serisi", Uğur Perçin "Neowave"; konu başlıklarındaki kurallar):** zigzag ABC (B %38.2–78.6, C 0.618–1.618×A) · 5 dalga itki kuralları (2. dalga dibi korunur, 3. en kısa değil, 4. dalga 1'e girmez, 4. dalga %23.6–50) · üçgen · yassı (✗). Zigzag başlangıç hatası düzeltildi (yön ilk thr hareketiyle). Canlı kodla ölçüm: zigzag ABC %10 10g +%2.47 · 20g +%3.24 · %6 3g +%1.56 · 10g +%1.91 · üçgen yukarı 20g +%3.74 · 5. dalga 3g +%1.28 · 3. dalga 20g +%1.42 · **SAT**: 5 dalga itki bitti (4. dalga dibi kırıldı) 10g −%3.77 · 20g −%5.89 · üçgen aşağı 10g −%1.28 · 20g −%3.10. **Çakışma kuralı:** aynı gün dip/tuzak uyarısı olan Elliott AL'ı verilmez (8 olay 10g −%6.7…−%9.6). KV listesine yalnız 3g'de ölçülenler (5. dalga, ABC %6).
- **🏆 En iyiler + 🔇 otomatik susturma + Elliott 5 yıl testi + hata düzeltmeleri (2026-11-28):** (1) **Tek sıralı liste** gün sonu özetinin başında ve sitede: tüm kaynaklar ölçülmüş GÜNLÜK fazla getiriye göre (ölçüm ÷ ufuk), en iyi 5 AL / 3 SAT, kaynak başına en çok 2, aynı hissede AL+SAT kaynağı çakışırsa alınmaz, ek kaynaklar "+N teyit" (`TOP_SRC`, `topPicks`). (2) **Karneye göre susturma:** son 90 günde ≥20 sonuçlu kaynağın ort. R ≤ 0 → mesaj/liste/sıralamadan çıkar, fikirleri gölgede kaydedilir (`kvList(k, true)`), düzelirse kendiliğinden açılır (`muteCalc`, `st.muted`); tarama AL'ı ve takip tetiği hariç. (3) **Elliott 5 yıl (2021-06→2026-11, 3 dönem):** ✓ 5. dalga 10g +%2.43 [2.36/3.04/1.36] · ✓ zigzag ABC %10 10g +%1.26 · ✓ 3. dalga 20g +%1.03 · ✓ SAT itki bitti 20g −%3.42 · ✓ SAT üçgen aşağı 20g −%2.06 · ~ üçgen yukarı karışık (kullanıcı isteğiyle tutuldu, mesajda ölçümüyle) · ✗ ABC %6 çıkarıldı · düz düşen trend kırılımı satırı tutuldu (zayıf, mesajda yazıyor). Uyarı ölçümleri 5 yılla güncellendi. (4) **Hatalar:** karne değerlendirmesi her fikir için ayrı veri çekiyordu → sembol başına tek çekim; kapanış günü (`cd`) verinin son günü yazılıyordu → sonucun gerçekleştiği gün (30 günlük karne penceresi kayıyordu). Gereksiz kod silindi: `fetch15m`, `stLine`. Doğrulama: 5 test paketi + rapor/gün sonu uçtan uca + portföy simülatörü (çökme yok) + site render.
- **📏 VADE BAZLI KURULUM SIRALAMASI (2026-11-28, ölçüm; henüz bota bağlanmadı):** günlük 5 yıl (2021-06→2026-11, likit ≥5M₺/gün, ~177 hisse), giriş sinyal günü kapanışı, aynı gün piyasa ortalamasına göre fazla getiri, ✓ = 3 dönemde (≤2023-06 / 2023-07–2024 / 2025+) aynı yön. **3g:** ✓ Elliott 5. dalga +0.84 · ✓ 52 hafta zirvesi kırılımı +0.39 · ✓ Elliott 3. dalga +0.33 · ✓ MA20 limit +0.23 · ~ endeks dönüş günü +0.75 (yalnız 2025+ güçlü) · ✗ güçlü kapanış −0.08. **10g:** ✓ 5. dalga +2.68 · ✓ 52h zirve +0.78 · ✓ 3. dalga +0.55 · ✓ trend şablonu (Minervini) +0.51 · ✓ trendde 3g düşüş +0.48 · ✓ MA20 limit +0.40 · ✓ NEGATİF: hacimli düşen trend kırılımı −1.51, ikili dip −1.25, sert düşüş −1.10, güçlü kapanış −0.47, 20g zirve+hacim −0.44, RSI14<30 −0.49, MA50 yukarı kesişim −0.29. **20g:** ✓ 5. dalga +1.81 · 52h zirve +1.29 · 3. dalga +1.14 · altın kesişim +0.99 · trend şablonu +0.90 · ✓ SAT itki bitti −2.92. **60g:** ✓ 5. dalga +3.26 · 52h zirve +2.60 · 3. dalga +2.39 · trend şablonu +2.00 · RSI14 70 üstüne çıkış +1.52 · momentum ilk %10 +1.20 · ölüm kesişimi +1.48 (SAT DEĞİL) · ✓ NEGATİF: itki bitti −5.48 · hacimli düşen trend kırılımı −5.01 · momentum son %10 −3.35 · dip görünümü −3.06. **Haftalık (5y, 2 yarı):** ✓ 200 HMA geri çekilme 4h +1.93 · 12h +7.21 · ✗ 200 HMA teyit karışık · ✓ ilk yukarı kırılım haftası 4h −3.55 · 12h −4.57 · ✓ 200 HMA SAT 4h −2.23. **Gün içi (saatlik 2y, önceki ölçüm):** yalnız MA20 limit (aynı gün +0.58); ORB/RVOL/dünkü tepe/gap tutunma tutmadı. **Sonuç:** BIST'te trend/momentum kazanıyor, dipten alım ve hacimli kırılım kaybettiriyor; botta olmayan 52 hafta zirvesi kırılımı ve trend şablonu güçlü aday; "güçlü kapanış" KV kaynağı 5 yılda tutmuyor. Betikler: scratchpad hz.mjs / wk.mjs.
- **🏆 Vadeye göre en iyiler + 52 hafta zirvesi + trend şablonu (2026-11-28):** tek sıralı liste yerine VADE listeleri (`VADE`, `VSRC`, `vadePicks`, `vadeMsg`): her vadede (3g/5g/10g/20g/60g) yalnız o vadede 5 yılın 3 döneminde ✓ çıkan kurulumlar o vadedeki ölçüme göre sıralı; kaynak başına ≤2 (başka kaynak yoksa esner), hissenin en güçlü kaynağı kotadaysa sıradaki kaynağı denenir, aynı vadede AL+SAT çakışan alınmaz. Seviyeler: yapısal olanlar (Elliott, MA20, 200 HMA, GÜÇLÜ AL) kendi seviyesi; diğerleri vadeye göre ATR (3g 1×/1.5R … 60g 3×/2.5R, stop tavanı %5…%15). **Gün sonu mesajı başında** 2–3 gün / 2 hafta / aylık / 3 aylık için 3 AL + 2 SAT. **Yeni kurulumlar** (`trendFlags`, canlı kod geçmişe uygulanıp ölçümle aynı çıktı: 52h 10g +%0.81 · 60g +%2.69, şablon +%0.52/+%2.09): 52 hafta zirvesi kırılımı, trend şablonu (Minervini), şablonda MA50'ye çekilme, altın kesişim, RSI14 70 üstüne çıkış, 60g momentum ilk/son %10 → takip listesinde hisse satırı (📈/✅), karnede "S52" (20g). Güçlü kapanış KV listesinde KALDI (5 yılda ✓ değil → vade listelerine girmiyor). **Site:** vade sekmeleri (Gün içi / 2–3 gün / Haftalık / 2 hafta / Aylık / 3 aylık / Genel / Tümü; seçim hatırlanır), her sekmede o vadenin sıralı listesi + ilgili bölümler.
- **Tam kod denetimi (2026-11-28 akşam):** (1) Uygulama Haziran'a DÖNMEDİ: GitHub'daki index.html 326.6 KB → yerel 330.0 KB, fark yalnız bugünkü 3 küçük ekleme (+8/−5 satır); `src/` ve `standalone-yedek-v7.3/` son 30 günde hiç değişmedi; güncel işaretler (bmcp-overlay, gist okuma, KART, bot linki, Yahoo null düzeltmesi, ölü kod düzeltmeleri, ENDEKS TARA düğmeleri) yerinde; sw v111. (2) ESLint (tanımsız değişken/ölü kod/hata kalıpları) tüm `bot/*.mjs` + `bot.html`: 0 hata. Silinen ölü kod: `SENT_FILE`, takip listesinde gösterilmeyen `plan` metinleri ve `lo20`, `backtest.mjs` kullanılmayan import, `intraday-research.mjs` kullanılmayan değişken. (3) **Komut hataları düzeltildi:** ekli komutlar (`/karne 7`, `/takip x`) tanınmıyordu → artık yalnız ilk kelime (+ `@bot` eki atılır) karşılaştırılıyor; bilinmeyen komuta sessiz kalıyordu → yardım metniyle cevap. (4) Uzun mesaj bölümü artık boş satırdan (bölüm sınırı) bölünüyor (gün sonu 2. parçası bölüm ortasından başlıyordu). Uçtan uca: rapor, gün sonu, model portföy (Pzt 08:00), komut (/tara, /hisse, /takip, /karne 7, /model@Bot, /xyz, /durum) hatasız; uygulama jsdom render hatasız; 5 test paketi geçti.
- **Seviye hatası düzeltildi (2026-11-28 gece):** AL/SAT ve takip listesi seviyelerinde stop mesafesi 2×ATR'ye TAVAN yoktu → taban/tavan serisinden sonra ATR şişince saçma seviyeler (MAGEN GÜÇLÜ SAT: giriş 3.35 · hedef 0.77 (−%77) · stop 4.64 (+%38)). Artık stop en çok %8, hedef 2R (en çok %16). Test eklendi (tg.test). Tüm modların (rapor, gün sonu, model portföy, komutlar) gerçek veriyle ürettiği 27 seviye satırı otomatik tarandı: şüpheli 0, bozuk değer (undefined/NaN) 0.
- **RSI uyumsuzluk + kısa vade + AI TRADER vade testi (2026-11-29):** Ölçüm (günlük 5y, likit, 3 dönem, `divFlags` canlı kodla birebir): **negatif uyumsuzluk + boyun kırıldı** 1g −%0.39 · 3g −%0.64 · 5g −%0.79 ✓ → gün sonu "🔻 KISA VADE SAT" satırı + vade listeleri (3g/5g SAT). **Pozitif uyumsuzluk:** düz klasik 3g −%0.43 ✓ (tuzak) → verilmez; boyun teyitli 1g +%0.23 · 3g ≈0 (karışık) → kullanıcı isteğiyle KV listesinde "RSI pozitif uyumsuzluk" (karne susturabilir). **KV listesi** 3 günlük ölçüme göre yeniden sıralandı: 5. dalga 3 · dönüş günü 4 · 52h zirve 2 · 3. dalga 2 · güçlü kapanış 2 · trendde 3g düşüş 2 · RSI poz. uyumsuzluk 2 · RSI2 2. **AI TRADER:** `cfg.shortSrc: "vade"` (5. dalga + 52h + 3. dalga, ≤3 poz, 3 gün) simülatörde B'yi İKİ YOLDA DA geçemedi (normal −%4.48 vs B −%3.35; ters −%4.68 vs −%3.73; kısa vade işlemleri normal yolda +12.4 bin ₺, ters yolda −2.9 bin ₺) → canlıya ALINMADI (cfg.short=false kaldı). **Simülatör hatası düzeltildi:** kısa vade çekirdeğine 41 gün veriliyordu → 52h/Elliott/kısa trend simülasyonda hiç oluşmuyordu; artık 300 gün.
- **🦅 BOT sekmesi (2026-11-29):** bot sinyalleri sayfası artık uygulamanın içinde sekme: alt çubuk ve masaüstü kenar çubuğunda "🦅 BOT" (ENDEKS TARA'nın yanında) → `bot.html?gom=1` uygulama içinde gösterilir (gömülüyken "← Uygulama" gizlenir). Sol alttaki yüzen "Bot sinyalleri" düğmesi kaldırıldı (gereksiz). sw v112. Doğrulama: node --check + jsdom render (#root 93k, 6 sekme, BOT → iframe, ENDEKS TARA/PDF/KART bozulmadı, hata yok).
- **📒 Canlı karne paneli + 💸 işlem maliyeti + 💼 kişisel portföy (2026-11-29):** (1) **Site "Genel" sekmesinde CANLI KARNE:** son 90 gün sonuçlanan fikirler, kaynak başına sayı/isabet/ort. R/hedef-stop-süre, birikimli R eğrisi (SVG), son 15 sonuç (`karneStats` → gist `eagle_signals.karneP`). (2) **Maliyet:** BIST fiyat adımı (alış-satış farkı ~1 adım) + %0.1 kayma (`costPct`); vade ölçümü maliyet sonrası yeniden yapıldı (hzc.mjs, ort. maliyet ~%0.22): NET ve 3 dönemde ✓ → 5. dalga 3g +0.62 · 10g +2.47 · 3. dalga 3g +0.11 · 10g +0.34 · 52h 10g +0.58 · trend şablonu 10g +0.31 · MA20 limit 3g +0.02; güçlü kapanış 3g −0.32 net. Vade listeleri artık NET değerle sıralı/gösteriliyor (net ≤ 0 ufuk çıkarıldı: trend şablonu 3g). Maliyeti ≥%0.5 olan hisselere satırda "⚠ alış-satış maliyeti ~%X" uyarısı (filtre YOK — kullanıcı istemedi). (3) **Kişisel portföy:** `/ekle SEMBOL FİYAT [LOT]`, `/cikar SEMBOL`, `/portfoyum`; `st.my`. Yalnız ölçülmüş çıkış uyarıları: bot SAT/GÜÇLÜ SAT · gün ≤−%4 · negatif uyumsuzluk + boyun · Elliott itki bitti / üçgen aşağı · 200 HMA aşağı kırılım · girişin %8 altı. Seansta yeni uyarı anında (hisse başına günde 1, uyarı seti değişirse tekrar), gün sonu özetinin EN ÜSTÜNDE "💼 PORTFÖYÜM". Not: gist herkese açık okunabilir (kimliği repoda) → portföy sembol/fiyat/lot bilgisi gizli değildir.
- **🌪 VIX (2026-11-29):** `fetchVix` (^VIX, .IS eki yok). ÖLÇÜM (5 yıl, BIST günü için önceki ABD kapanışı; vix.mjs/vix2.mjs): VIX>25 günlerinden sonra XU100 10g getirisi her dönemde normal günlerden YÜKSEK ya da eşit (≤2023-06 +%4.08 vs +%2.81 · 2025+ +%0.90 vs +%0.36), 10 günlük en büyük düşüş daha kötü değil (−%3.8 vs −%4.1), en kötü %5 dilim daha iyi; 52h zirve kırılımı 10g mutlak getirisi aynı (+%1.81 vs +%2.02). → BIST'i VIX değil yerel etkenler yönetiyor; otomatik risk küçültme ölçümde KAZANCI düşürürdü → AI TRADER boyutu DEĞİŞMEDİ. Eklenen: VIX>25 olunca tarama raporunda, YENİ AL uyarısında, gün sonunda ve sitede "🌪 VIX … (>25)" temkin notu (ölçüm sonucuyla); gün sonu XU100 satırında ve sitede VIX değeri.
- **🛰 Risk radarı (2026-11-29) — BİLGİ PANELİ:** 6 gösterge, eşikler önceden sabit: ABD HY spread (FRED BAMLH0A0HYM2; >%5 veya 20g +0.75), NFCI (FRED; >0), MOVE (Yahoo ^MOVE; >130 veya 20g +%25), USD/TRY (Yahoo TRY=X; 5g +%5), XBANK/XU100 20g (≤−%8), genişlik MA50 üstü hisse (<%30; `shortCore.br50`). ÖLÇÜM (5 yıl, radar.mjs/radar_usd.mjs; olay = XU100 sonraki 20 günde ≥%10 düşüş; taban TL %12.2, dolar %17.5): hiçbir gösterge anlamlı öncü DEĞİL (en iyisi MOVE 20g +%25: ×1.3 TL/×1.2 $), düşüşlerin %57–60'ı alarm yokken geldi, 2+ alarm sonrası 20g getiri ortalamadan iyi (+%6.0 vs +%3.4). → İşlem kararına bağlanmadı; gün sonunda tek satır + sitede "Genel" sekmesinde panel, ölçüm notuyla. TCMB rezervi/Türkiye CDS eklenmedi (CDS için ücretsiz güvenilir otomatik kaynak yok; EVDS rezerv serisi ileride MCP ile eklenebilir).
- **🏦 Borsa MCP kaynak denetimi (2026-11-29):** BOT: 6 araç (get_earnings, get_analyst_data tekli+toplu, get_financial_ratios, get_technical_analysis, get_news, scan_stocks ön ayar + "close > 0") canlı doğrulandı, sağlık 0 hata. **UYGULAMA'da 3 hata düzeltildi:** (1) tüm MCP çağrıları EMEKLİ adrese (borsamcp.fastmcp.app — yalnız "borsa_mcp_has_moved") gidiyordu, 3 deneme + 4.5 sn bekleme → ENDEKS TARA, Hisse Kartı, sektör ısı haritası, teknik karşılaştırma, KAP haber uyarısı gerçekte veri getiremiyordu; yeni sunucu tarayıcıya kapalı (CORS yok, OPTIONS 405; açık CORS aracıları POST taşımıyor). Çözüm: bot sunucu tarafında `mcpCacheBuild` (sabah ilk tarama + gün sonu): 6 endeks × 7 ön ayar günlük tarama + takip listesi/sinyal/portföy hisseleri (≤30) için get_quote, get_technical_analysis (pivot dahil), get_corporate_actions, get_news + TÜFE → gist `eagle_mcp.json` (~180 KB, ~2 dk, 111/111). Uygulama `callMCP` artık yalnız buradan okur; eski araç adları yeniye eşlenir (get_quick_info→get_quote, get_pivot_points→get_technical_analysis, get_dividends→get_corporate_actions); eksikte açıklayıcı mesaj (haftalık tarama yok, arama yok, kart verisi olan hisseler listelenir, tüm hisseler için Telegram /hisse). (2) Eski "gist yedeği" ön ayarı UYGULAMIYORDU (tüm hisseleri günlük değişime göre sıralayıp "Aşırı Satım/Supertrend" sonucu gibi gösteriyordu — sahte) → silindi. (3) Günlük fiyatın 1. kaynağı emekli MCP'ydi (her hissede boşa istek, 11 sn zaman aşımı) → atlanıyor (Yahoo/İş Yatırım). Ölü kod (`_mcpOnce`, `BORSA_MCP`) silindi. sw v113. Doğrulama: jsdom + gerçek önbellek: ENDEKS TARA "1 · Aşırı Satım" ekrandaki liste = sunucunun gerçek listesi (7 hisse), Hisse Kartı açılıyor, MCP'ye doğrudan istek 0, hata 0. Canlı (her hisse, her zaman) parite istenirse `cf-worker.js` (Cloudflare Worker) kurulabilir.
- **🎨 The New Money listesi BIST'e uyarlandı (2026-11-29):** (1) **Tema sepetleri** `bot/themes.json` (18 tema, 147 hisse: savunma, yenilenebilir enerji, elektrik/gaz, bankalar, sigorta/aracı kurum, havacılık, metal/madencilik, otomotiv, perakende, gıda, holding, kimya, GYO, çimento, telekom/teknoloji, spor, sağlık, beyaz eşya), eşit ağırlık 1G/1H/1A/3A (`themeCore`). ÖLÇÜM (5 yıl, theme.mjs): 1 aylık ilk 3 tema üyeleri 10g +%0.46 (net +0.22) ✓ → vade listelerinde "lider tema" (LTEMA 5g/10g); son 3 tema üyeleri her vadede ✓ negatif (10g −%0.58, 60g −%2.10) → "zayıf tema" (ZTEMA, SAT/kaçın). Günün ilk seans raporunda "🌅 GÜNÜN TEMALARI" (günde 1), gün sonunda tema satırı. (2) **En çok yükselen/düşen/olağandışı hacim (≥2×)** (`shortCore.movers`). (3) **Takvim** 30 gün (`calendarBuild`): TCMB/TÜİK + MCP get_economic_calendar (TR tümü, ABD yüksek önem) + bilanço tarihleri (takip/portföy/sinyal, get_earnings); gün sonunda "📅 7 GÜNLÜK TAKVİM". **Site:** yeni "📊 Piyasa" sekmesi (temalar, hareketliler, takvim). (4) Olağandışı opsiyon hacmi: BIST/VİOP için ücretsiz opsiyon zinciri verisi yok → yapılmadı. (5) SEC Form 4/13F ABD'ye özgü; BIST karşılığı KAP pay alım-satım bildirimleri için ücretsiz otomatik kaynak yok (MCP get_news boş) → yapılmadı.
- **New Money → Telegram mesajları + genel tarama (2026-11-29):** gün sonuna "🚀 GÜNÜN HAREKETLİLERİ" (yükselen/düşen 5 + olağandışı hacim); yeni komutlar `/temalar` (18 tema 1G/1H/1A/3A), `/piyasa` (hareketliler + temalar), `/takvim` (30 gün); 💼 PORTFÖYÜM satırında bilanço ≤14 gün kala "📅 bilanço N gün sonra" bilgisi (uyarı varken de görünür). **Varant:** Borsa MCP aramasında varant yok (0 sonuç), Yahoo'da BIST varantı yok → ücretsiz otomatik kaynak bulunamadı, yapılmadı. Genel tarama: ölü fonksiyon/sabit 0 (otomatik tarama), ESLint 0 hata, 5 test paketi geçti, rapor/gün sonu/model portföy/7 komut gerçek veriyle hatasız; 27 seviye satırı şüpheli 0, bozuk değer 0. Temel özelliklerden çıkarma YAPILMADI (kullanıcı onayı olmadan).
- **🎨 Site teması → The New Money (2026-11-29):** thenew.money incelendi (tarayıcıda hesaplanan stiller): beyaz zemin, antrasit yazı #231F20, açık fıstık yeşili #9BCD9D, artış rozeti rgba(155,205,157,.32) + #224729, düşüş #D54D4D, gri satır bantları rgba(226,226,226,.4), keskin köşeler, kalın büyük başlıklar, Mona Sans. `bot.html` buna göre yeniden stillendi (koyu tema kaldırıldı — kullanıcı beyaz zemin istedi): üstte kalın büyük harf başlık + alt çizgi, fıstık yeşili aktif sekme, kartsız düz bölümler, gri bant satırlar, yüzdeler ↗/↘ renkli rozet (işaret tekrarı yok). sw v114. Doğrulama: tarayıcıda gerçek veriyle görsel kontrol + jsdom (23 bölüm, NaN yok) + 5 test paketi.
- **🎨 Uygulamanın tamamı The New Money temasına (2026-11-29):** açık palet `T` (a): bg #ffffff · kart #F4F4F3 · ikincil #EBEBEA · çizgi #E2E2E2 · yazı #231F20 · soluk #6B6768 · yeşil #387744 · kırmızı #D54D4D · vurgu (eski mavi) #3E7F4A; yazı tipi Mona Sans; aktif sekme/hover fıstık yeşili rgba(155,205,157,.32/.16), alt çubuk düz (gölge yok), başlıklar 700; açılış ekranı/odak/seçim/grafik artış renkleri uyumlu (eski #00e5a0, #00b87a, #2563eb, rgba(0,184,122) kalmadı). Koyu tema düğmesi korunuyor (varsayılan açık). sw v115. Doğrulama: node --check + jsdom (body beyaz, yazı #231F20, eski renk 0, Mona Sans, MCP/KART/ENDEKS TARA çalışıyor, hata 0). Not: önizleme bölmesi uygulamayı statik kopya açtığı için React yüklenmiyor — uygulama hatası değil.
- **🎨 Tema ince ayar (2026-11-29, ABD tarafındaki şartnameyle eşitlendi):** kartlar BEYAZ + ince açık gri çerçeve (palet bg1 #ffffff, bot.html satırları #fff + 1px #E2E2E2); istatistik kutuları (StatBox) ve sektör çubukları fıstık tonu (yükseliş #9BCD9D, düşüş açık kırmızı #E9A6A6); köşeler 8px (92 inline değer 6/7/10/11/12/14/16 → 8; küçük rozet 4–5 ve hap 20 korundu); başlıklar 800; telefonda üst çubuk beyaz (apple status "default", manifest theme/background #ffffff); yeni simge (beyaz zemin, fıstık yeşili halka, koyu yeşil #224729 merkez; 192/512/180). bot.html dar ekranda satır tek sütun. sw v116. Doğrulama: telefon boyutunda (375px) site ilk sekme + Piyasa: taşan öğe 0, okunaklı; uygulama jsdom render + MCP testleri hatasız; 5 test paketi geçti. Uygulamanın kendisi önizleme bölmesinde görsel kontrol edilemedi (statik kopyada React yüklenmiyor).
- **⚡ Uygulama hızı (2026-11-29):** HİSSE TARA tarayıcıda 195 hisse × 2 istek (15dk + 2y günlük; her biri 6 CORS aracısına, 5 sn zaman aşımı) → dakikalar sürüyordu. Bot her taramada zaten çektiği günlük veriyi (ek istek yok, `scanAll` io sarmalayıcı) `eagle_ohlc.json`'a yazar (`ohlcSave`: 197 hisse + XU100, son 260 gün, sütun dizileri; 2.0 MB, sıkıştırılmış ~590 KB). Uygulama `_ohlcGet` ile tek istekte alır (4 dk bellek önbelleği, 3 günden eskiyse kullanmaz → eski yol): `fetchYahooChart` günlük istekleri önce buradan (BIST arama/detay günlük verisi anında), HİSSE TARA önbellek varken hisse başına ağ isteği yapmaz. Ölçüm (jsdom, gerçek veri): tarama 1.8 sn (önceden dakikalar). Hata düzeltmesi: AI TRADER "Benchmark Getir" devre dışı MCP fonksiyonunu çağırıyordu (hiçbir şey göstermiyordu) → günlük veriden XU100 günlük değişim. sw v118.
- **📈 Midas tarzı çizgi grafik (2026-11-29):** hisse detayında grafik artık varsayılan "Çizgi" (`MidasChart`, Lightweight Charts alan serisi): ızgara/eksen yok, yükselişte yeşil #387744 / düşüşte kırmızı #D54D4D dolgulu tek çizgi; üstte büyük fiyat + dönem başından değişim (₺ ve %). Parmak/fare gezdirince dikey çizgi + nokta, üstteki fiyat/değişim/tarih o güne göre güncellenir; bırakınca son fiyata döner. Yatay sürükleme imleci gezdirir, dikey kaydırma sayfayı kaydırır (touch-action: pan-y; grafiğin kendi kaydırma/yakınlaştırması kapalı). Mod düğmeleri: Çizgi · Mum · Heikin Ashi. `LWChart` artık sarmalayıcı (çizgi → MidasChart, diğerleri → LWChartC) — mod değişiminde React hook sırası bozulmasın diye. sw v119. Doğrulama: jsdom gerçek veriyle çizim + mod geçişleri hatasız; parmakla gezdirme gerçek cihazda test edilmedi.
- **📈 Grafik kartı US tarafıyla eşitlendi (2026-11-29):** `MidasChart` artık kart: şirket adı · büyük fiyat + "TRY" · dönem değişimi (₺ ve %, yeşil/kırmızı) + dönem etiketi (Bugün / Geçen ay / Geçen çeyrek / Geçen yıl / 5 yılda / Tüm zamanlar) · 1G 1A 3A 1Y 5Y Tümü (seçili gri hap, varsayılan 3A) · alan grafiği, sağda tr-TR fiyat ekseni, altta Türkçe ay adları (1G'de saat) · parmakla gezdirme korunuyor. 1G = gün içi 15 dk (liveCache, yoksa son 5 gün), 1A/3A/1Y = günlük (histCache/bot önbelleği), 5Y/Tümü düğmeye basınca bir kez yüklenir. sw v120. Doğrulama: jsdom gerçek veri (THYAO kartı, aralık etiketleri, Mum↔Çizgi) hatasız.
- **📲 Telefon bildirimi — Web Push (2026-11-29):** ana ekrana eklenmiş uygulamaya (iOS 16.4+, Android Chrome) doğrudan bildirim. `bot/webpush.mjs` bağımlılıksız (Node crypto): RFC 8291 aes128gcm şifreleme + RFC 8292 VAPID (ES256); `webpush.test.mjs` şifreyi tarayıcı gibi çözüp imzayı doğrular. Gizli anahtar YALNIZ GitHub Secret `VAPID_PRIVATE` (JWK JSON) — repoda yok; açık anahtar uygulamada `VAPID_PUBLIC`. Kurulum: uygulama SENKRON → "🔔 Telefon bildirimlerini aç" (izin + abonelik, metin panoya kopyalanır; uygulama gist'e YAZMAZ) → Telegram'da bota `/push {…}` → `st.push` (≤5 cihaz) + deneme bildirimi; `/push sil` kapatır. Gönderilenler: seans içi yeni AL, portföy çıkış uyarısı, gün sonu özeti (2–3 gün en iyileri). 404/410 dönen abonelik silinir. sw.js: push + notificationclick. sw v121.
- **/bildirim (2026-11-29):** ABD tarafıyla aynı komut adı: `/bildirim …` (eski `/push` de çalışır), uygulama kopyalanan metni `/bildirim` ile üretir; `/bildirim sil` kapatır. Genel tarama: sözdizimi (bot, uygulama, site, sw) temiz, ESLint 0 hata, 6 test paketi geçti, rapor + /bildirim uçtan uca hatasız. sw v122.
- **🚨 Gist kesilme hatası (2026-11-29):** GitHub gist API yanıtında toplam ~1 MB'tan sonraki dosyaların içeriği BOŞ (truncated:true) geliyor; 2 MB'lık eagle_ohlc.json eklenince alfabetik olarak sonraki eagle_signals.json, feybot_paper.json, feybot_paper_backup.json boş okundu → site verisi her raporda sıfırdan yazıldı (vade/tema kayboldu) ve durum dosyası boş okunsa AI TRADER sıfırlanabilirdi (kontrol: durum sağlam — nakit 491.554, 37 işlem). Düzeltme: (1) `gistGet` kesilmiş dosyayı raw_url'den tam okur, alınamazsa READ_FAILED (asla 'dosya yok' sayılmaz); (2) eagle_ohlc.json AYRI gist'e taşındı (bot ilk çalışmada oluşturur, ana gist'e eagle_ptr.json işaretçisi yazar, eski büyük dosyayı siler); uygulama işaretçiden okur. Testler: karne.test'e 4 senaryo. sw v123.
- **AI TRADER ekranı + grafik "Tümü" + okuma sınırı (2026-11-29):** (1) GitHub API token'sız saatte 60 okuma → uygulama sık kullanılınca boş veri (AI TRADER yerel 100.000₺ gösteriyordu). Uygulama/site gist dosyalarını önce sınırsız doğrudan adresten okur (`gistRaw`: gist.githubusercontent.com/mfeyavuz-byte/<id>/raw/<dosya>, ~5 dk önbellek, CORS *), olmazsa API; `_gistResp` eski kod yollarına uyum sağlar (AI TRADER, haber ×2, MCP, OHLC işaretçisi, bot.html). Doğrulama: AI TRADER ekranı bot durumunu gösteriyor (491.554₺, 37 işlem, %22 isabet). (2) Grafik 5Y/Tümü 1 yıllık önbelleğe takılıyordu → uzun dönem istekleri önbelleği atlar; bot gün sonunda `histSave`: 197 hisse + XU100 için 5 yıl haftalık + tüm zamanlar aylık kapanış → ayrı gist "eagle_hist.json" (1.6 MB, sıkıştırılmış 214 KB); grafik 5Y=haftalık, Tümü=aylık (yoksa ağ). (3) Hata: ms/sn eşiği 1e12 → 2001 öncesi aylık tarihler saniye sanılıyordu (Tümü +%0) → 1e11; 2 haneye yuvarlanıp 0 olan çok eski fiyatlar atılır. Doğrulama: THYAO 5Y +%1.594, Tümü +%32.608. sw v125.
- **Grafik aralıkları tüm hisseler için (2026-11-29):** uygulamada aranabilen 616 hisse `bot/allsymbols.json`; bot gün sonunda (`histSave`) her biri için ayrı gist'e (ptr.hist) `h_<SEMBOL>.json` yazar: son 260 gün günlük OHLCV + 5 yıl haftalık + tüm zamanlar aylık kapanış (ort. 18 KB; 609/616 hissede veri, 8 kod Yahoo'da yok; 80'er dosyalık parçalar, ~21 sn). Uygulama yalnız açılan hissenin dosyasını çeker (`_symGet`); bot'un 15 dk önbelleğinde (197 hisse) olmayan hisseler de günlük veriyi buradan alır (≤30 saat). Yeni "1H" (1 hafta) aralığı. 5 yıldan kısa geçmişte 5Y etiketi "Halka arzdan beri"; uzun dönem verisi alınamazsa "son 1 yıl — uzun dönem verisi alınamadı" (eskiden sessizce 1 yılı gösteriyordu). Hata: önbellekte olmayan hisse dosyadan okununca `_ts:o.ts` çöküyordu → düzeltildi. Doğrulama: 609 hissenin 1G/1H/1A/3A/1Y/5Y/Tümü 7 aralığı uygulama mantığıyla 609/609 doğru (148 hisse halka arzdan beri); ACSEL (önbellek dışı) dosyadan, Yahoo isteği 0; THYAO kartı 1A +%24,36 · 1Y +%15,23 · 5Y +%1.594 · Tümü +%32.608. sw v126.
- **Veri çekme dayanıklılığı (2026-11-29, son tarama):** canlı kontrol: işaretçi + ayrı gist'ler + doğrudan adresler 200 OK; rastgele 40 hissenin 38'inde grafik dosyası tam (eksik 2: ALTIN sertifika, OPT25 — Yahoo'da veri yok). Kalan zayıf halka uygulamanın gün içi fiyatları açık CORS aracılarından tek tek çekmesiydi (BIST listesi `dt`: ~50 hisse × 15dk isteği, 5'erli) → aracılar yavaş/çökükken liste boş/geç. Düzeltme: liste fiyatları ÖNCE bot verisinden anında (197 hisse 15 dk OHLC, diğerleri gün sonu h_ dosyası), sonra ağdan tazelenir. Doğrulama: tüm aracılar + Yahoo 503 iken liste dolu (115 fiyat, THYAO 314). Bot: Yahoo 429'da 1.5 sn bekleyip diğer sunucu. Son genel tarama: sözdizimi temiz, 6 test paketi, rapor e2e, uygulama MCP/site testleri hatasız. sw v127.

## 2026-11-29 — Grafik aralıkları hızlandırma (sw v128)
- Eksik 1: bot hisse dosyası (h_SYM) yalnız 30 saatten yeniyse kullanılıyordu → hafta sonu / Pazartesi sabahı gist dışı hisselerde 1A/3A/1Y tarayıcıdan Yahoo'ya (CORS) düşüyordu. Eşik 10 gün.
- Eksik 2: 5Y/Tümü dosyası ancak sekmeye basınca çekiliyordu → grafik açılınca önceden çekiliyor (anında).
- Eksik 3: 1G/1H canlı veri (proxy) gelmezse günlük mumla dolduruluyordu → bot artık h_SYM'ye `i` = son 5 seans 15 dk (fetchIntra) yazar; 1G yedeği "Son seans · tarih" etiketiyle.

## 2026-11-29 — Canlı fiyat dosyası + gün içi grafik + değişim şeridi (sw v129)
- Bot: `fetchSpark` (Yahoo spark, 20 hisse/istek) → 617 hisse ~1,5 sn. `liveSave()` grafik gist'ine (ptr.hist) `live.json` yazar: {ts,t0,d:{SYM:[fiyat,dünküKapanış,zaman,[15dk sıra],[kapanış]]}} (~210 KB).
  Seansta her taramada + taramalar arası 5 dk'da bir (`EAGLE_MODE=live`, iş akışında sleep 900 → 300+300+270) + gün sonu (kapanış).
- Uygulama: `_liveLoad/_liveGet` (dakikalık önbellek atlatma, 5 sn zaman aşımı). Liste fiyatları önce canlı dosyadan. MidasChart: 1G bugünkü 15 dk (taban = dünkü kapanış), 1H son 5 seans + bugün, günlük/uzun aralıklarda son nokta canlı fiyat; altta 1G/1H/1A/3A/1Y/5Y değişim şeridi (dokununca aralık açılır). gistRaw raw okumasına 5 sn zaman aşımı.

## 2026-11-29 — Kartal gözü simgesi (sw v130)
- Eski eagle-logo.png kartal başı yeni renklere çevrildi: koyu yeşil #224729 ana hatlar, fıstık #9BCD9D çizgiler, #231F20 göz bebeği, beyaz zemin; renk katmanları yumuşatılıp köşeler yuvarlandı (ana hatlar aynı). icon-192/512 + apple-touch-icon yeniden üretildi; bağlantılara ?v=3 (iOS eski simgeyi önbellekten vermesin), manifest purpose "any" (Android daire kırpmasın). Uygulama içi bildirim simgesi bist-logo.png → icon-192.png.

## 2026-11-29 — Sanal trader performans grafiği (sw v131)
- Recharts alanı yerine EqChart (MidasChart görünümü): beyaz kart, büyük değer + dönem değişimi, parmakla gezdirilen dikey çizgi, iş günü bazında kesintisiz çizgi (işlemsiz günler önceki değerle), dönem başı kesikli çizgi, sağ eksen 400K–600K sabit (değer dışına çıkarsa genişler).

## 2026-11-29 — Geliştirme paketi (sw v132)
- 🆚 Endeks kıyası: `benchObj/benchLine` (st.xuStart → st.xuLast). /performans, gün sonu özeti, site (eagle_signals.bench → not), uygulama AI TRADER (otomatik; XU100 canlı/ohlc). İlk ölçüm: sanal trader −%1,7 · XU100 −%24,4 → +22,7 puan.
- Boyutlandırma/çıkış: botun AI TRADER'ı ZATEN işlem başına sabit % risk (ATR stop) + başabaş + ATR iz süren stop + yarı kâr + zaman stopu kullanıyor (uygulamadaki %8/15/25 kodu kapalı eski trader). Değişiklik yok.
- ⚡ `quickAlerts`: seansta 5 dk'da bir (EAGLE_MODE=live) /alarm fiyat alarmları (tek seferlik, sembol başına ≤5) + PORTFÖYÜM fiyat uyarıları (girişin %8 altı · gün ≤−%4; günde 1). 15 dk taramasında yalnız alarmlar (portföy tam uyarısı myAlerts'te).
- `/alarm SEMBOL FİYAT` · `/alarm` (liste) · `/alarm sil SEMBOL`.
- live.json AYRI gist'e (ptr.live; ilk yazışta oluşturulur) → grafik gist'i sürüm geçmişiyle şişmez. Uygulama/site p.live||p.hist okur.
- Uygulama liste döngüsü: canlı dosya tazeyse (seansta ≤12 dk) aracılardan 15 dk verisi hisse başına en çok 5 dk'da bir (eskiden dakikada bir).
- Recharts kaldırılamaz: RSI/MACD grafiklerinde kullanılıyor.
- Site: fikir satırlarında "son X₺ ±%" (canlı dosya; SAT satırında düşüş yeşil) + endeks kıyası notu.
- 🧪 `tools/check.mjs` (sözdizimi + JSON + sw sürümü) · `tools/smoke.mjs` (jsdom: arayüz çizimi, bot verisi, AI TRADER kıyası, yakalanmamış hata) · `.github/workflows/check.yml` her push'ta ikisi + bot testleri.

## 2026-11-30 — Koyu tema tamamen kaldırıldı (sw v133)
- Başlıktaki 🌙/☀️ tema düğmesi ve koyu palet silindi; eski feybot_theme kaydı temizlenir. KART (bmcp) çıktı kutusu, MCP TARA paneli ve e-posta uyarı şablonu yeşil-beyaz temaya çevrildi. Koyu zemin rengi taraması: kalan yalnız yeşil düğmeler.

## 2026-11-30 — Telefon bildirimi kolay kurulum (sw v134)
- Ortak akış `_pushSub/_pushState/_pushTest`. NotifBanner: her sayfada alt kart (ana ekran uygulamasında izin/abonelik yoksa) → 🔔 Aç → izin + abonelik + "/bildirim {…}" kopyala → ✈️ Telegram'ı aç → Gönderdim ✓ (Sonra = 7 gün gizle). SENKRON kartı: açık/kapalı durumu, 📲 yerel deneme bildirimi, Telegram düğmesi, /bildirim sil notu. Bot tarafı değişmedi (/bildirim kaydeder + deneme push).

## 2026-11-30 — ABD tarafından alınanlar (sw v135)
1. Site (bot.html): 🔎 arama (satır süzgeci + "hisse ekranında aç"), sembole dokun → uygulamada hisse ekranı (iframe: postMessage {t:"openSym"}, aynı köken; değilse ./#/h/SEMBOL). Uygulama: #/h/SEMBOL ve openSym mesajını dinler → BIST sekmesi + hisse. `symTxt`: "1. DOCO" gibi sıra numaralı satırlar.
2. `/cikar SEMBOL [FİYAT]` → st.myLog (fiyat yoksa son fiyat) · `/karnem` = senin kararların vs bot fikirleri (90 gün; isabet, ort. getiri).
3–4. `srcVerdict` (kaynak başına 90 gün: n, ort. R, %90 GA → KAL kanıtlı/belirsiz · KAPAT kanıtlı/susturuldu · VERİ AZ · AL/TETİK = eşik ayarı) + `weekReport` (haftanın sonuçları, sanal trader haftalık, endeks kıyası). Cuma gün sonu otomatik (st.lastWeekRep) + `/haftaozet`.
5. MidasChart: "Ort. 50/200" (5Y'de 10/40 hafta) + "XU100" (aynı başlangıçtan yeniden ölçeklenmiş kesikli çizgi, başlıkta dönem değişimi). Gün içi aralıklarda gizli.
6. ⭐ izleme listesi uygulamada zaten var (Favoriler, ☆) → sitede favori satırları ⭐ + "⭐ Favorilerim" süzgeci (aynı köken localStorage feybot_favs).
7. Sürüm: bot site verisine `ver` (GITHUB_SHA kısa) yazar; site "Bot sürümü … · Site/uygulama vN" (sw.js'ten).
- Duman testi genişledi: grafik çizgileri, #/h/ linki, openSym, site arama/favori/sürüm.

## 2026-11-30 — Veri hafızası + push sonrası otomatik akış (sw v136)
- histSave artımlı: kayıtlı h_SYM okunur, yalnız 1 ay günlük / 3 ay haftalık / 6 ay aylık çekilip birleştirilir (kayıt yok/10 günden eski → tam çekim; çekim başarısız → eski korunur). Test: scratchpad hs.mjs mantığı.
- trade.yml push tetiği (bot/standalone/iş akışı değişince): seansta döngü; seans dışında EAGLE_MODE=data (canlı fiyat + grafik hafızası 20 sa'ten eskiyse) + komutlar.
- Uygulama _symGet: açılan hissenin dosyası telefonda 6 sa (localStorage feybot_h_*; ağ yoksa eskisi; kota dolarsa eskiler silinir).

## 2026-11-30 akşam — Kesintisiz zincir + gün sonu düzeltmesi (sw v137)
- HATA: 14:12 elle gün sonu testi lastSummaryDay'i işaretledi → 18:20 gerçek gün sonu (site, grafik hafızası) atlandı. Artık yalnız ≥18:00 işaretlenir; cmd modunda işlem günü 18:20 sonrası özet gönderilmemişse telafi edilir.
- HATA: cron 10 sa gecikti (04:57 → 14:43), sabah seansı kaçtı. trade.yml zincir: seans dışında kapanmaz, 15 dk'da bir komut, açılış ≤ iş süresi ise bekleyip taramaya geçer, süre dolunca kendini dispatch eder; gün sonundan sonra da dispatch. Cron yalnız yedek. gate.mjs nextOpen.

## 2026-11-30 — ELLIOTT göstergesi (sw v138)
- histSave her hisse dosyasına motorun paCore sonucunu yazar (pa: al/sat/warn, k·why·m). Uygulama hisse ekranında MA TREND…MOMENTUM kartlarının yanına ELLIOTT kartı (ElliottCard, sym=r): Elliott anahtarları W5/ABC/W3/TRI/IMP/TRI-; SAT öncelikli; yoksa NÖTR. Veri gün sonu yazılır, uygulama hesaplamaz.

## 2026-11-30 gece — zincir devri + gün sonu işareti
- st.eodDone (yalnız ≥18:00 gün sonu) atlama/telafi için; lastSummaryDay yalnız bilgi. Eski kod 30 Kasım 14:12 elle testte lastSummaryDay koymuştu → telafi engelleniyordu.
- trade.yml pend(): kuyrukta bekleyen çalışma (push/elle/cron) varsa zincir beklemesi ve seans döngüsü 15 dk içinde devreder (yeni kod hemen devrede). Elle tek seferlik çalışmalar bitince loop dispatch eder (zincir kopmaz).

## 2026-11-30 — 📬 Bildirim kutusu (sw v140)
- sw.js: push → önbellek "feybot-inbox"/inbox.json (en çok 100; id) + bildirim data.id; dokun → açık pencereye postMessage {t:"openInbox",id} yoksa ./#/bildirim/ID. activate bu önbelleği SİLMEZ.
- Uygulama: başlıkta 📬 InboxBtn (okunmamış sayısı, liste, dokun → tam metin + okundu, Tümü okundu, Temizle; #/bildirim/ID ve SW mesajıyla açılır). Site (bot.html): aynı kutu (uygulama içinde gom=1 iken gizli). Test: tools/sw.test.mjs + duman testi.

## 2026-11-30 gece — zincir kopması düzeltildi
- pend() GitHub durum listesi gecikmesi yüzünden KENDİ çalışmasını "queued" görüp çıkıyordu (525d67e çalışması 2 dk'da bitti, zincir koptu; yedek cron 16:54'te yeniden başlattı). Artık kendi id'si ve çalışma başlangıcından önce oluşmuş kayıtlar sayılmaz (GITHUB_RUN_ID, T0ISO).

## 2026-11-30 — VİOP + değerli metaller (sw v142)
- bot/viop.json: pay vadeli dayanakları ≈ BIST 30 (30 hisse, Borsa MCP XU030 bileşenleri). `viopCode`: F_<SYM><AAYY>, pay her ay / XU030 çift ay, ayın son iş günü (tatil hariç tutulmaz). AL satırı (sigLine) ve Yeni AL bildirimi VİOP kodunu yazar.
- XU030/XAU/XAG/XPD (EXTRA): data.mjs YMAP (XAU→GC=F, XAG→SI=F, XPD→PA=F) yfetch+spark; grafik hafızası + canlı dosyaya eklendi; h_ dosyasında `vf` (VİOP kodu). `assetSig` (likidite filtresiz motor + Elliott + trend; bayat veri bayrağı), `xu30Watch` seansta yön değişince Telegram+push (bayatsa yok), gün sonunda VİOP ENDEKS + DEĞERLİ METALLER (+Yahoo RSS başlıkları). Site verisi xu30/metals/viop.
- Uygulama: arama listesine XU030/XAU/XAG/XPD; grafik başlığında 📑 VİOP rozeti, birim USD/puan. Site: Piyasa sekmesinde VİOP endeks + metaller, pay vadeli hisseler 📑; radar/takvim/tema/hareketli/karne satırlarına dokununca hisse açılmaz (eski hata).
- Veri modu: h_XPD yoksa grafik hafızası hemen yazılır (push sonrası yeni varlıklar). Yahoo XU030 30 Kasım'da güncellenmedi → bayat koruması. Investing.com otomatik erişimi engelliyor (kullanılmadı).

## 2026-11-30 — VİOP/metal Telegram + site dakikalık (sw v143)
- /viop (XU030 önerisi + pay vadeli kodları) · /metaller (/altin) komutları, yardımda.
- Site: her dakika yükler (veri değişmediyse yeniden çizmez, yalnız canlı fiyat); VİOP/metal satırları canlı dosyadan (uygulamayla aynı) fiyat + günlük değişim; sürüm satırında canlı fiyat saati.

## 2026-11-30 — VİOP pay vadeli listesi resmi kaynaktan (sw v144)
- bot/viop.json = Borsa İstanbul "Veri Dağıtıcı Kuruluşlarda VİOP Sözleşmeleri" sayfası: 47 hisse (BIST 30 tahmini eksikti: AKSEN, ALARK, ARCLK, BRSAN, CIMSA, DOAS, DOHOL, ENJSA, HALKB, HEKTS, ODAS, OYAKC, SOKM, TKFEN, TSKB, ULKER, VESTL). viopRefresh: gün sonunda haftada bir aynı sayfadan (≥30 hisse değilse eski liste kalır) → st.viopL; setMuted her durum yüklemesinde VIOPSET'i günceller.

## 2026-12-01 — VİOP/varant paketi (ABD tarafından uyarlama, sw v145)
1. ⚡ Komutlara ~30 sn: EAGLE_MODE=poll (yalnız Telegram getUpdates, yerel /tmp/eagle_tgoff; yeni komut varsa cmd modu). trade.yml pw(): zincir beklemesi, seans arası ve açılış öncesi bekleme 30 sn'de bir yoklar (sleep 900/300/270 kalktı).
2. /vadeli ekle F_SYMAAYY uzun|kısa FİYAT [ADET] [ÇARPAN] · /varant ekle KOD DAYANAK alim|satim KULLANIM GG.AA.YYYY ORAN FİYAT [ADET] · /faiz ORAN. posEval/posAlerts: vadeli dayanak −%5/+%10, varant teorik +%50/+%100/−%50, vadeye ≤3 gün (bir kez; st.posAl). quickAlerts 5 dk'da bir; gün sonunda liste.
3. 🧮 Hesaplayıcı: uygulama (hisse grafiği altında VarCalc) + site (#vc, yeniden çizim dışında). BS temettüsüz, IV bisection, pahalı/ucuz ±%15, faiz localStorage feybot_rf / site rf.
4. Oynaklık sırası: scanOne hvr (20 g HV'nin 1 yıllık yüzdeliği); AL satırında ≥80 "varant pahalı", ≤20 "görece ucuz".
5. XU030 beklenen hareket (HV): assetSig em {g,h}; Telegram/site satırı; uygulamada ±1 hafta bantları + başlık.
6. Bilanço haftası: pay vadeli + pozisyon hisselerinde ≤7 gün bilanço → p95/max günlük hareket (site earnRisk). Geçmiş bilanço tarihleri kaynakta yok → hissenin 1 yıllık hareket dağılımı.
7. Vade sonu hatırlatıcı (gün sonu, ≤3 gün).
8. portfolio-sim NÖTR ölçümü (equityLog.ex; XU100 korumalı, faizsiz). Simülatör günlük veriyi 2 yıllık çeker → 5 yıl değil.
- TL faizi kaynağı yok (MCP tahvil boş, makro yalnız enflasyon) → /faiz ile kullanıcı girer.
- Test: smoke fetch sarmalayıcısı jsdom AbortSignal'ı süzer (Node fetch reddediyordu).

## 2026-12-01 — XU030 çok kısa vade + ENDEKS TARA'da BIST 30 (sw v146)
- Ölçüm (60 gün, 5 dk, XU030): RSI dönüşü / Bollinger bant dönüşü / EMA9/21 / RSI+BB → 15–60 dk ufukta isabet %43–54, üç dönemde tutarlı kazanç YOK → xiCore yalnız BİLGİ (Telegram/push al-sat bildirimi yok). xiStats haftalık (st.xiS) → site xu30.xs.
- live.json'a `xi` (XU030 5 dk durumu: RSI, Bollinger %, EMA9/21, son dönüş ≤1 saat) — 5 dk'da bir; uygulama/site dakikada bir okur. /viop ilk satırı.
- Uygulama: ENDEKS TARA başında XU30Card (MidasChart XU030 + çok kısa vade + motor/beklenen hareket + "Hisse gibi incele" → #/h/XU030). Site: VİOP bölümünde çok kısa vade satırı + bugünkü 15 dk SVG çizgi.
- Nötr strateji simülasyonu (2025-03→2026-11, 436 gün): sanal trader +%1,6 vs XU100 +%10,4; XU100 korumalı nötr −%7,8 (3 dönem de eksi, ort. pozisyon %10) → canlıya alınmadı.
- Düzeltme (bilgi): 30 Kasım XU030 "bayat" değildi — kapanış 13.763,81 ≈ Cuma 13.763,83 (rastlantı).

## 2026-12-01 — 🛟 Canlı fiyat yedeği: TradingView (sw v147)
- data.mjs fetchTV: scanner.tradingview.com/turkey/scan tek istekte 625 hisse (15 dk gecikmeli, Yahoo ile aynı fiyat — 30 Kasım: THYAO/ASELS/GARAN birebir). Resmi API değil; hata/bozuk → {}.
- liveSave: YALNIZ Yahoo <100 hisse dönerse; yalnız eksik hisseler doldurulur (kaynak karıştırılmaz), d[k][5]="tv", gövdede fb (yedekten gelen sayı). Yedek de çökerse eski dosya korunur. Gün içi seri yok → uygulama 1G kayıtlı son seansa düşer; XU030/metaller yedekte yok. Sinyal/trader/gün sonu/grafik hafızası etkilenmez (Yahoo günlük). Test: 4 durum (karne.test).

## 2026-12-01 — VİOP vade devri + site sekmeleri (sw v148)
- HATA: kod vade günü (30 Kasım) sonrası da 1126 gösteriyordu; uygulama rozeti dosyadaki eski kodu gösteriyordu. viopCodes: ayın son iş günü 18:15 sonrası bitmiş; 3 aktif vade (pay ardışık ay, XU030 çift ay). Uygulama _viopCodes, site VC her gün tarihten hesaplar. AL satırı: "F_THYAO1226 (sonraki 0127 · 0227)". Site verisi vade{pay,endeks}.
- Site sekmeleri ABD paneli gibi sade (emojisiz, hap biçimi, Mona Sans 13px).

## 2026-12-01 — Kapanış fiyatı hatası (sw v149)
- HATA: eagle_ohlc son seans taramasında (~17:45) kalıyordu → uygulama (günlük grafik son mumu, HİSSE TARA, hisse ekranı) 18:10 kapanışı yerine seans içi fiyat gösteriyordu (30 Kasım: 19 hissenin 15'inde fark, EREGL 30,62 vs 32,66). Düzeltme: gün sonu 18:20 → 18:40 (gate 1120, telafi 1120); gün sonunda syms günlük verisi tekrar çekilip ohlcSave; uygulama _ohlcLoad aynı günün son mumunu canlı dosyadaki daha yeni fiyatla düzeltir.
- BOT sekmesi simgesi 🦅 → 📱 (yalnız uygulamadaki BOT sekmesi; site başlığı 🦅 kaldı).

## 2026-12-01 gece — Veri yavaşlığı (sw v150)
- HATA: gistRaw'e 29 Kasım'da eklenen 5 sn zaman aşımı dosyanın İNİŞİNİ de kesiyordu → 2 MB eagle_ohlc yavaş bağlantıda yarıda kalıp GitHub API'ye (yavaş, saatte 60) düşüyordu; ayrıca kapanış düzeltmesi canlı dosyayı SIRAYLA bekliyordu. Ölçüm: 9,4 sn → 0,6–0,9 sn. Düzeltme: eagle_ohlc 30 sn / diğerleri 8 sn, eagle_ohlc için API yolu kapalı, _liveLoad paralel.

## 2026-12-01 — Hacim evreni 200 + VİOP sekmesi + grafik sadeleşme + uyumsuzluk (v9.03, sw v151)
- Tarama evreni: 20 g ort. işlem hacmi (TL) ilk 200, bot/excluded.json fon krizi listesi hariç (TLY/PHE ≥%1 pozisyonlar + krizde adı geçenler: DSTKF OZATD TEHOL TRHOL PEKGY ANELE SELEC BIGEN TERA HEDEF ODINE PASEU GUNDG KTLEV IEYHO VSNMD EDATA GRTHO KOCMT LIDER; GESAN, EUPWR istisna). symbols.json = başlangıç listesi; histSave haftada bir eagle_uni.json yazar, main() başında uniLoad syms'i yerinde günceller (poll/live hariç). TLY'nin %0,01–0,19'luk büyük hisse payları (THYAO, AKBNK…) dışlanmadı.
- XU030 çok kısa vade: paCore 5 dk mumlarda → xi.ew (Elliott); /viop, uygulama, site.
- Uygulama: mum/Heikin Ashi modları ve RSI/MACD grafik sekmeleri kaldırıldı (RSI 14 / MACD kartları kalır). Elliott + UYUMSUZLUK kartları İKİ gösterge satırına (o.signals ve B.signals; XU030 ekranı B satırını kullanıyordu → Elliott görünmüyordu).
- Bot divFlags: MACD(12/26) pozitif/negatif uyumsuzluk (RSI ile aynı dip/tepe + boyun kuralı; ölçülmedi → bilgi). h_SYM.dv {r,m}.
- 📑 VİOP sekmesi (tahterevalli SVG simgesi): aktif vadeler, BIST 30 kartı, pozisyonlar (feybot_paper fut/war, canlı), 47 pay vadeli (canlı, AL/SAT renk, dokun → hisse), bilanço haftası, hesaplayıcı. Site: ayrı "VİOP" sekmesi (VİOP endeks + bilanço haftası).
- Sürüm etiketi v9.03 (uygulama başlığı + site).

## 2026-12-01 — Faiz, VİOP AI TRADER, teminat, backtest, favoriler, SENKRON (sw v152)
- 🏦 Nakit faizi: CASH_RATE 0.39 (kullanıcı: bot kurulduğundan beri ort. %39). runPaper boştaki nakde günlük faiz (st.intEarned, st.lastIntDay); ilk çalışmada intRetro: işlem geçmişinden günlük yatırılmış tutar → geriye dönük faiz + equityLog düzeltmesi (gerçek veri: 18.06'dan beri +67.383₺). /performans, gün sonu, uygulama AI TRADER kutusu.
- 📑 Teminat: bot/teminat.json (Gedik Yatırım VİOP sayfası __NEXT_DATA__, Takasbank 30.11.2026 PSR; 60 kontrat; teminat = p × fiyat × s; XU030D s=10). temRefresh haftalık (st.tem). Uygulama VİOP sekmesi kontrat başı teminat (site verisi tem; yoksa gömülü kopya). Takasbank sitesi otomatik erişimi reddediyor.
- 📑 AI TRADER VİOP defteri (st.fpos): güven ≥80 AL + pay vadeli → uzun; risk %0,5, teminat tek ≤%15 / toplam ≤%30 / nakdin ≤%50, en çok 3; vadeli fiyat = spot×(1+%39×kalan gün/365); kapanış stop/hedef/SAT/vade ≤1 gün/teminatın %50 kaybı. Sermayeye futVal (bot + uygulama _fv). Hisse defteri değişmedi.
- 📐 Backtest: portfolio-sim --json → bot/btsave.mjs → eagle_backtest.json; backtest.yml (Pazar + kod değişince) gist anahtarlarıyla; site "Backtest" sekmesi.
- ⭐ /favoriler: uygulama 📬 → "Favorileri bota aktar" (kopyala → Telegram); takip uyarıları WATCH + st.favs.
- SENKRON sekmesi kaldırıldı: 📬 kutusu altında 🔔 Bildirim ayarları (NotifSetup) + Gelişmiş (gist kimliği); "Gist'ten yükle" kalktı (AI TRADER zaten otomatik).
- Kontrol: site testleri veri ucu ağ sınırındaysa atlanır (GitHub'da gist CDN sınırı; kod hatası değil).

## 2026-12-01 — Teminat kullanıcı listesiyle doğrulandı (sw v153)
- Kullanıcının Fintables VİOP listesi (spot, yakın vade, PSR, teminat, kaldıraç): teminat = PSR × YAKIN VADE fiyatı × büyüklük (33/33 birebir). Gedik oranları kurum ekli ve tutarsız (×1,0–2,7) → esas Takasbank PSR (src takasbank); liste HALKB'den başladığı için A–G 19 hisse geçici Gedik oranı (src kurum, *). Kurlar/diğer endeksler çıkarıldı; XU030D + XAUUSD/XAGUSD/XPDUSD/XPTUSD. temRefresh Gedik değişimini Takasbank oranına aynı oranda yansıtır. marginOf yakın vade (spot×(1+%39×kalan gün)) ile; metaller USD/spot. Fintables otomatik erişimi 403.

- 2026-12-01: A–G 19 hisse de kullanıcı listesinden Takasbank oranı (52/52 takasbank, formül birebir).

## 2026-12-03 — Eski görünüm düzeltmesi + kod inceleme becerisi (sw v155)
- HATA: telefonda ara ara VİOP'suz eski görünüm — iOS bellekteki eski sayfayı geri getiriyor, ağdan-önce stratejisi tarayıcı HTTP önbelleğini (GitHub Pages 10 dk) atlamıyordu. Düzeltme: sw HTML isteği cache:no-store; uygulama window.__BUILD ile yayındaki sw.js sürümünü öne gelince/5 dk'da bir karşılaştırır, farklıysa bir kez yenilenir; controllerchange'da bir kez yenileme; register updateViaCache none. tools/check.mjs: __BUILD = sw CACHE zorunlu.
- .claude/skills/kod-inceleme/SKILL.md: kullanıcı kuralları + geçmiş hatalardan kontrol listesi.

## 2026-12-03 — Bildirim düzeni + endeks SAT hatası
- HATA: xu30Watch satırına (30 Kasım bayat koruma) eklenen `//` yorumu aynı satırdaki "yön değişmediyse gönderme" kodunu yuttu → XU030 SAT önerisi her 15 dk geldi. xu30Gate: NÖTR bildirim üretmez; yalnız son bildirilen yönden farklı yön, 2 tarama teyit, ≥90 dk ara.
- Tarama raporu 30 → 90 dk (slot = dakika/90). qMsg/flushQ: yeni AL, tetik, endeks dönüşü, VİOP endeks, MA20 limit, AI TRADER işlemleri kuyrukta → 90 dk raporunda tek mesaj + tek push (gün sonunda da boşalır). Anında: /alarm, portföy stop/sert düşüş, VİOP/varant uyarıları.

## 2026-12-03 — Bildirime basınca kutu açılmıyordu (sw v156)
- Telefondaki bildirime dokununca anlık postMessage iOS'ta / sürüm yenilemesinde kayboluyordu, iOS #/bildirim adresini de düşürebiliyor. sw notificationclick artık feybot-inbox önbelleğine open.json {id,t} yazar; uygulama (InboxBtn) açılışta ve öne gelince okur (≤10 dk), kutuyu o bildirimle açar, siler. Test: sw.test + duman testi.

## 2026-12-03 — ABD'den kullanım kolaylıkları (sw v157)
- 🏠 BIST sekmesi ana sayfa: BIST 100 alfabetik (bot gün sonunda Borsa MCP'den xu100; yoksa hacimce ilk 100), sağda günlük değişim (canlı dosya), arama + Enter. Hisse ekranında "← Geri" (geldiği sekmeye / ana sayfaya) + telefonun geri hareketi (history.pushState/popstate).
- ⚡ Hızlı tarama: data.mjs fetchDaily EAGLE_CACHE_DIR (trade.yml /tmp/eagle_cache) varsa 2y günde 1 kez, sonra 5 gün birleştirme. 25 hissede motor çıktısı birebir aynı (0/25 fark), ~%30 hızlı.
- 🩺 Sistem sağlığı (st.health scan/cmd/eod) + seansta 35 dk tarama yoksa uyarı (2 sa'te 1, canlı modda). Bildirim teşhisi: st.pushLast (/durum, site, uygulama 📬 ayarları: "bu cihaz kayıtlı mı", izin kapalı uyarısı).
- ✈️ Tek dokunuş Telegram: bot getMe → site verisi bot; uygulama favorileri t.me/<bot>?start=fav_… (≤64 karakter ≈10 hisse); bot /start fav_ işler.
- 🏆 Strateji ligi (/lig, site Backtest: srcVerdict). 🗺 Tema ısı haritası (site Piyasa).
- Model portföy (aylık 8 + 3 aylık 10, Pazartesi) zaten Model 10 karşılığı; ABD'deki gerçek aracı kurum emri bizde yok.

- 2026-12-03: BIST 100 listesi açık kaynaktan: TradingView tarama servisi (symbolset SYML:BIST;XU100, 100 hisse). Bot ana kaynak bu (haftalık), Borsa MCP yedek; uygulamanın gömülü yedek listesi de gerçek BIST 100 (sw v158).

- 2026-12-03: Yazı tipi: uygulama+site tamamen Mona Sans (ABD paneli), tnum rakam; Inter/SF kaldırıldı. Beceriler + tools/rep.py (güvenli tam metin değiştirme) + tools/yayinla.sh (sürüm+test+commit tek komut).

- 2026-12-03: Yükleme/önbellek yazıları kaldırıldı (hisse ekranı sarı kutu, grafik yer tutucu, fiyat başlığı, uzun dönem, haberler, dayanak, AI TRADER kaydı, site meta/xu30).

- 2026-12-03: Yazı tipi gömülü: standalone/fonts/mona-latin(-ext).woff2 (OFL), head'de @font-face + preload; eski @import (JS ile geç yükleniyordu → telefonda önce sistem yazı tipi görünüyordu) kaldırıldı.

- 2026-12-03: Yazı tipi farkının asıl sebebi: genel stilde Inter'e özel font-feature-settings 'cv11','ss01','cv02' + letter-spacing -0.011em (Mona Sans'ta alternatif rakam/harf). Kaldırıldı; tnum yalnız .tnum sınıfında.

- 2026-12-03: Mona Sans: ABD ile aynı Google bağlantısı + gömülü dosya birlikte.

- 2026-12-03: En güçlü 5 AL / En zayıf 5 SAT kutuları ve 'TARA sekmesine git' ipucu kaldırıldı (Hisse Tara'da var).

- 2026-12-06: Sekme adları/sırası; trader kutusu taşındı; iOS iç içe kaydırma düzeltmesi (iframe postMessage yüksekliği, alt boşluk 110px); excluded.json 'kalici' listesi (Tera + sertifika/fon).

- 2026-12-06: Bildirim: bistSeans() kapısı (hafta sonu uyarısı bitti), anlık öneri metni (giriş/stop/hedef), yalnız hacimce ilk 150 + hacim sırası (uygulama+bot); bildirim kutusunda hisse düğmeleri; Telegram düğmeleri kaldırıldı.

- 2026-12-06: Hisse Tara/kart uyumu: _ohlcLoad canlıdan bugünün mumunu ekler (açılış=ilk fiyat, uçlar=gün içi, hacim=20g ort.×seans payı). Teknik kartlar 'TEKNİK SİNYALLER' iç sekmesinde (La).

- 2026-12-06: Adlar/logolar: tools/meta.mjs → standalone/meta.json (KAP bist-sirketler + TradingView logoid); standalone/logos/TRALT.png (turkaltinisletmeleri.com). Ana sayfa araması tüm hisselerde.

- 2026-12-06: Temel veri: fundRefresh (canlı modda günde 1, TradingView) + goldLink (XAUTRY=GC=F×TRY=X, 120 gün, korelasyon/beta) → gist eagle_fund.json; uygulama FundRow (FİYAT sekmesi, grafik altı).

- 2026-12-06: Ana sayfa endeks şeridi (HomeIdx); tahvil geçmişi tbHist (CNBC); XUTUM/USDTRY EXTRA'ya eklendi; PİYASA'dan XU30Card çıkarıldı

- 2026-12-06: Grafik saatleri yerel saat (O→O0+offset, gün içi etiket, kripto mum etiketleri)

- 2026-12-06: Kayan bant ABD paneli ölçüleri

- 2026-12-06: SektorRotasyon kaldırıldı (ısı haritası ile çakışıyordu)

- 2026-12-06: Eski Koza/İpek kodları kaldırıldı (src, standalone-crypto)

- 2026-12-06: Gösterge denetimi: tools/indcheck.mjs; TV-tipi ATR/StochRSI K=3 ölçüldü, düşürdü, alınmadı

- 2026-12-06: Stop kancası (.claude/settings.json) — check.mjs

- 2026-12-06: AI?/Anthropic, backtest, pozisyon aç, TG gönder kaldırıldı; TV logosu kapalı; başlık ABD ölçüsü; tools/rmel.py

- 2026-12-06: Kritikler K1–K4 + kilitler

- 2026-12-06: 2026-12-06 (4): Hisse Tara karar 15 dk, vade sınıfı günlük; GÜN İÇİ adı; kısa vadeli dönüş kutusu; risk senaryoları ölçüldü (değişiklik yok); kripto motoru; kancalar + live.mjs

- 2026-12-06: 2026-12-06 (5): kripto çıkarıldı (standalone-crypto/ + uygulamadaki ölü kripto sayfaları, -18 KB); kriptoIQ yalnız abd-bot panel/kripto/

- 2026-12-06: 5. istek: geçmiş evrenle yeni taban B +%45,44 / +%41,65 (sabit listeyle +%52,74 idi). Ölçülen bayraklar canlıda kapalı: BC/MS/RR/NS/KS/E reddedildi; WH (bekle → limit emir) ve pivot diverjans motoru iki yolda toplamda tabanı geçti, ters yol test diliminde hafif altında → kullanıcı onayı bekleniyor. Uzlaştırma: canlı 36 / sim 37 poz, birebir eşleşme yok. Eylül-Kasım boşluğu simde de var (rejim, cron değil).

- 2026-12-06: 6. istek: deney aracı WH ≈ (geçme olasılığı %82/%86, test %71/%50) ve pivot diverjans ≈ (%98/%94, ters test %7) → ikisi de BEKLEYEN.md'de onay bekliyor; canlı trade mantığı değişmedi.

- 2026-12-06: 2026-12-06 7. istek: uygulama görünür hataları (XTUMY, tahvil, USD/TRY, altın, grafik çift fiyat, 1G 5 dk, sabit menü, seans bandı), Hisse Tara kart kararı + süzgeç nedeni, Eylül 2026 öncü formasyon ölçümü (tepeden önce güvenilir işaret yok; hisse: Supertrend aşağı dönüşü; piyasa: dağıtım alarmı %75) bota yalnız bilgi olarak.

- 2026-12-06: 2026-12-06 Hisse Tara: süzgeç yazısı kaldırıldı; yavaşlama kökü saveCache tam yeniden yazım + iptal edilmeyen vekil istekleri; _f15 ve paket 12 geri alındı (kullanıcıya sorulmamıştı).

- 2026-12-06: 2026-12-06 seans bandından '10:00'da açılır / 18:10'da kapanır' yazısı kaldırıldı (yanlış bilgi); kilitli.

- 2026-12-06: 2026-12-06 fb: tarayıcıdan 7 CORS vekilinin hepsi veri vermiyor (429/403/askı) → Hisse Tara 3 dk'da 11 hisse; kalıcı çözüm (bot 15 dk dosyası) ONERILER.md'de onay bekliyor.

- 2026-12-06: 8. istek: gün içi mumlar bottan (ptr.rt aylık gist m15/m5, arşiv ptr.hist m15_<hafta>, 26 hafta), Hisse Tara 0,9 sn · gölge etiket kapısı (≥20+20, ≥0,5 puan → canlı, /kural) · endeks karnesi (h_<ENDEKS> ix). Simülatör B değişmedi (+%45,44).

- 2026-12-06: 9. istek: menü düğmesi, XTUMY bot dosyası, ABD düzeltmeleri 1/2/5/7 (sigClose+caSkip canlı, simülatörde taban aynı; rsCap kapalı)

- 2026-12-07: 10. istek: kart hatası (ResizeObserver), Panel/XTUMY/m15 veri modunda, 4 kaynak + ABD #6 deneyleri (canlı değişmedi)

- 2026-12-07: RR3 canlıya alındı (bayraklar.json minRR=3). Simülatör tabanı B artık RR3'ü taşır.

- 2026-12-07: Gemini denetimi: deneyler kapalı (stAvoid, scoreEr varsayılan false), canlı değişmedi

- 2026-12-07: Etiket kapısı: st.ruleOn (onay) + st.ruleAsk (bir kez öneri); ruleOff kaldırıldı

- 2026-12-07: Kullanıcı kararları 1 evet 2 kapat 3 açık 4 yalnız arşiv; puan denetimi: AL puanı 5 yılda kenarsız, yüksek puan = uzamış giriş

- 2026-12-07: Simülatör artık canlının gün içi girişini ölçüyor: gün içi taban +29,75/+26,50 (9 ay), kapanış girişi +37,67/+34,77. Yeni bayraklar entryClose, maxExt varsayılan kapalı.

- 2026-12-07: 2026-12-07: sekme başlıkları ABD gibi 900 kalın; yazı tipi kilidi sekme istisnasıyla

- 2026-12-07: 2026-12-07: ABD 1-2-3-6: backtest.yml SRC kodu; pos.t0/kay → atif kaymaKarne; kuralSatir haftalık karne; /endeks

- 2026-12-07: 2026-12-07: ORB/TTM etiketi scanOne (orb, ttm) → pos.feat gi/orb/ttm + ideas; cfg.orbReq/ttmReq deney; ölçüm: üçü de ≈ KP, plasebo 16–54

- 2026-12-07: 2026-12-07 fb: ORB dakika<630; ideas et:1; check kilidi

- 2026-12-08: 2026-12-08 fb: ideasAdd açık fikir tekrarı yok; backtest.yml SIMRC + bt.json kontrolü; BEKLEYEN: Yeni AL günlük tekrar, düşüş rejiminde Yeni AL

- 2026-12-08: 2026-12-08: applySplits (data.mjs) + _splitFix (uygulama); h_ sv:1; veri turunda h_CCOLA sv yoksa histSave; bot/split.test.mjs

- 2026-12-08: 2026-12-08: --alolc ölçümü BEKLEYEN

- 2026-12-08: 2026-12-08 15. istek: entryClose canlı; alPrev; x30Ayi; applySplits(rows,ev,daily); perfStats sharpeX/sortino/faizUstu/kal; st.atla; bildirim-olc; live ÇIKTI

- 2026-12-08: İstek zinciri kuruldu (tools/istek.mjs, ortak kod); 16-17. istek

- 2026-12-08: S1 pivot diverjans canlı (kullanıcı 2026-12-08)

- 2026-12-08: Açılış öncesi rapor: bot/run.mjs runPreopenMode + trade.yml 09:45 çağrısı; ölçüm bot/acilis-olc.mjs (acilis-olc.json)

- 2026-12-08: Eşlik testi bot/parity.test.mjs · site pre bölümü · istekOzet (/durum + sağlık) · AGENTS.md

- 2026-12-08: MCP ısınma · bot/kapi.mjs + deney kapı satırı · site d.msg (5 mesaj)

- 2026-12-08: Telegram onayının bilgisayar tarafı (tools/istek.mjs onay-tg) veri tazeleme hassas sözü bekliyor

- 2026-12-10: Eagle Trader 23 Kasım'dan beri kilitli: savunma yalnız dip + dip soğumada (23 Aralık'a kadar); ölçüm kuralı değiştirmeyi desteklemedi

- 2026-12-10: Ölçüm aracı _olcBind/_olcBox (MidasChart + LWChartC)

- 2026-12-10: DOCO adı düzeltildi

- 2026-12-10: buzYok canlı (kullanıcı hassas onayı 2026-12-10); ölçüm 12 ay = taban, kapalı dönem +8,37 / B +8,72

- 2026-12-10: kullanıcı 2026-12-10 'evet yalnız acil + akşam özeti yap'

- 2026-12-10: kullanıcı hassas onayı 2026-12-10; bugünün saatleri canlı 5 dk mumlarından eklenir

- 2026-12-10: ABD S3; bilgi, kararı değiştirmez

- 2026-12-10: ABD check.mjs 📝; 38 metin, 25 ölçüm kaydı

- 2026-12-10: ABD panel nSync(feed) ile aynı yöntem

- 2026-12-10: AES-256-GCM + gzip, PBKDF2 310.000 tur; çözülemeyen şifre READ_FAILED (kağıt hesap asla sıfırlanmaz); yerel araçlar PANEL_KEY ortam değişkeniyle

- 2026-12-10: kullanıcı 2026-12-10

- 2026-12-11: ONCSM %1200 bedelsiz Yahoo'da kayıtsız: bolunme.json + uygulama, yalnız ONCSM geçmişi bir kez yeniden çekilir · kilit: ATR > %30 fiyat, stop ≤ 0, hedef > 2× giriş → aday atlanır · akış gövdesi 1500 → 4000, satır sınırında

- 2026-12-11: borsa.surucu.dev 2026-12-11 HTTP 503 (no available server); dosya 39/111 ile baştan yazılıyordu

- 2026-12-11: taze < %80 → eksikler günün kaydında; günde en çok 1 ek deneme, yalnız eksikler

- 2026-12-11: kapanış noktalarına oturur; başlık tek satır, telefonda grafik kaymaz; mum grafiği ve Eagle Trader grafiği aynı

- 2026-12-11: 5 dk dosyası 35 dk gecikse de 15 dk'ya düşmez; site zaten dakikada bir yeniler

- 2026-12-11: Yalnız gösterim; Eagle Trader, Yeni AL bildirimi ve karne değişmez

- 2026-12-11: Karar etkisiz/yalnız ölçüm; canlı işlem kuralı değişmedi

- 2026-12-11: 1G önceki kapanış, sağlık bilgisi, boşluk ölçümü, dağıtım aracı

- 2026-12-11: öneri listesi

- 2026-12-11: 2026-12-11: #213–#230 (ölçümler, 52H Zirve 10 ayrı modül, site sadeleştirme, KAL/KAPAT 365 gün + geriye dönük, sol menü, ago; BMN süzgeç hatası bulundu, canlıya alınmadı)

- 2026-12-12: 2026-12-12: #231 işaretçi 3 px düz nokta, #232 ONERILER-KIRILIM-SWING.md

- 2026-12-12: Soğuma canlıda kapalı (bayraklar.json coolOff, SOG0). Site "soğumada" kilidi de gösterilmez (run.mjs LIVE_FLAGS.coolOff).
- 2026-12-12: gecAl canlı (bayraklar.json): scanOne geç giriş AL'ini gec işaretiyle döner (io.gecTut), canlı tarama listelerden ayırır, yalnız runPaper cfg.gecAl ile görür.

- 2026-12-12: 2026-12-12: coolOff + gecAl canlı (kullanıcı onayı), yıllık kapı, UT gölge etiket, ES/TICK deneyleri ✗, bayrak kanıtı 12 ay

- 2026-12-12: 2026-12-12: iki kart kaldırıldı; 9 yıl: gecAl ve soğuma kaldırma kazandırıyor

- 2026-12-12: 2026-12-12: günlük mum 5 dk dosyasından güncellenir

- 2026-12-12: 2026-12-12: çizgi grafiklerin son noktası 5 dk sonucundan

- 2026-12-13: 2026-12-13: site XU030 gün içi çizgisi m5.json; ONERILER-ABD.md

- 2026-12-13: İstek defteri temizliği (#259): istek.mjs eski + kabulsüz istek açılmaz

- 2026-12-13: Kök düzeni (#261): eski öneri/tablo/devir notları arsiv/ altında

- 2026-12-13: Ölçüm raporu kimliği (#260): node tools/olc-kos.mjs --ad AD -- <ölçüm komutu>

- 2026-12-13: Canlı kural kapısı (#262): Pazar 09:00 UTC kapi-research.yml → eagle_kapi.json

- 2026-12-13: Canlıya alma (#263): canlı = ONAYLI ∪ /kural ac − kapat − kapıda kanıtı düşen
- 2026-12-13 (#255, Codex denetimi): ölçüm kaydı `bot/olcum-meta.mjs` (her deney/yıllık çıktıda meta), gerçek pencere adı (deney 9,0 ay + 3 ay kapalı dönem), yıllık kapıda bileşik ve faiz dahil ayrı, kümeli bootstrap (`kapi.mjs kumeBoot`, genis-olc "küme" sütunu), hayatta kalma yanlılığı not edildi; bayrak notlarına ikinci tur (deney2) eklendi, canlı değer değişmedi.
- 2026-12-13 (#256 Gemini denetimi): avgR kökü piramit eklemesinin riski R paydasında yoktu → düzeltildi + test · FK 9 yıl ve ORB/TTM ikinci ölçüm "geçersiz ölçüm" işaretli · SKER0 geçişi hazır (onay bekliyor) · run.mjs ✗ deney dalları budandı (TICK, ESB, E200, MOMK, Z52) → 324.9 KB. (#257) SEK sekPri=20 canlı (kullanıcı onayı, ilk ölçüm ≈, 9 yıl bekleniyor). (#258) uzun deneyler GitHub Actions `deney.yml`'de (Mac'te koşu yok).

- 2026-12-13: 2026-12-13: denetim düzeltmeleri + SEK canlı + bulut deney

- 2026-12-13: SEK (#264): onaylı, ℹ kanıt zayıf, kapatma ölçütü önceden yazılı
