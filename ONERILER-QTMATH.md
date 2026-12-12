# qtmath (51bodila/quant-trading-math) → BIST botu: dürüst değerlendirme ve öneriler (2026-12-12)

Kaynak doğrulandı: github.com/51bodila/quant-trading-math (MIT, Python, numpy + scipy, son güncelleme 2026-12-10). Fonksiyon adları kaynak koddan okundu, uydurma yok.

## 1. Prompt'taki hatalar (sıfır tahmin kuralına göre)
- ~~`qm.kelly_fraction(p, b)` yok~~ **düzeltme:** var. Paketin üst düzeyinde `kelly_fraction = kelly_bet_fraction` takma adı olarak tanımlı (`qtmath/__init__.py`). İlk kontrolde yalnız modül dosyasına bakmıştım, hata benim.
- **Tarihsel CVaR yok.** Yalnız `parametric_var` ve `parametric_es` var; ikisi de normal dağılım varsayıyor. BIST'in kalın kuyruğunda kuyruk riskini küçük gösterir.
- **BPR, Sosnoff, BehavioralGuardrails, TradeJournal** ABD botunun kavramları; BIST botunda bu adlar yok. Bizdeki karşılıklar:
  - BPR tavanı → `MAXCOST` (tek pozisyon ≤ %30).
  - Risk → `RISK_PCT` (%1 × savunma × volatilite ölçeği).
  - Kill-switch → soğuma (`coolOff`).
  - SKIPPED günlüğü → `st.atla`.
  - 1:3 R:R → canlıdaki RR3 (zaten var).
- **"DSR eşik altındaysa stratejiyi otomatik durdur"** bizim kuralımızla çelişir: canlı değişiklik yalnız senin onayınla olur. Bu ancak uyarı ve öneri olabilir.
- **Bot Node.js, kütüphane Python.** `pip install` ile GitHub Actions'taki canlı bota Python eklemek her taramaya kurulum ve dil köprüsü getirir (yavaşlatma yok kuralı). Doğru yol: gereken 10–12 formülü JS'e taşımak ve kütüphanenin kendisiyle üretilmiş "altın" test değerleriyle birebir doğrulamak.

## 2. Zaten bizde olanlar (yeniden yazılmaz)

| qtmath | Bizde |
|---|---|
| Çoklu hipotez (Bonferroni, false win) | `bot/kapi.mjs` Benjamini-Hochberg (q 0,10), deney kapısı |
| Walk-forward | Seçim/sınama (genis-olc), eğitim/test %60/%40 (deney), yeni `--yillik` (her yıl sıfırdan) |
| Plasebo / şans testi | Plasebo (1.000 tekrar) + eşli bootstrap |
| Korelasyon koruması | `run.mjs` 1159: korelasyon > 0,8 ve zayıf aday → atla |
| Bayes küçültme | `run.mjs` 469: Beta(4,4) ile isabet oranı küçültme |
| Rejim | XU100 MA200 + genişlik + yeni panik ölçüsü (DPN) |

## 3. Öneriler (değer / risk sırasıyla)

| # | Öneri | qtmath fonksiyonu | Nereye | Neden | Nasıl ölçülür / risk |
|---|---|---|---|---|---|
| **1** | **Deflated Sharpe (DSR) + PSR deney kapısına** | `deflated_sharpe_ratio`, `probabilistic_sharpe_ratio`, `expected_max_sharpe` | `bot/kapi.mjs`, `tools/deney.mjs` | Bugüne kadar ~60 senaryo denedik; "en iyisi" şansla da öne çıkabilir. DSR deneme sayısını hesaba katar. KAD8 ve DPN kararını daha sağlam yapar | Kapı yalnız sıkılaştırır, canlıya dokunmaz. Risk yok |
| **2** | **Gereken örnek sayısı** (canlı bayrak geri alma eşiği) | `required_sample_size`, `sharpe_t_stat_autocorr` | `canliya-al`, `tools/karne.mjs` | Şu an "20 işlem sonra karar" sabit. Gerçekte kaç işlemde bir farkın görüneceği hesaplanabilir; erken ya da geç karar vermeyiz | Bilgi; risk yok |
| **3** | **Site Backtest/Karne risk kartı** | `max_drawdown`, `sharpe_ratio` + `annualize_sharpe`, PSR, DSR; ES için tarihsel (kendi kodumuz) | site + bot özet JSON | Eagle Trader için "şans eseri olma olasılığı %x", yıllık Sharpe, en kötü %5 gün ortalaması (tarihsel ES) | Bilgi; normal dağılımlı ES yerine tarihsel ES |
| **4** | **Kesirli Kelly deneyi (KEL)** | `kelly_bet_fraction` | `run.mjs` boyut (cfg bayrağı), deney | Kurulum başına ölçülen isabet ve R ile pozisyon büyüklüğü: kanıtlı kuruluma daha çok, zayıfa az. Üst sınır mevcut `RISK_PCT` ve `MAXCOST` (min) | Önce deney. Uyarı: ort. R 0,10 civarında Kelly çok küçük çıkar, pozisyonları küçültebilir; tahmin gürültüsü büyük. Çeyrek Kelly + tavan şart |
| **5** | **HMM rejim olayı ölçümü** | `fit_gaussian_hmm`, `hmm_filter` | `tools/genis-olc.mjs` (önce yalnız ölçüm) | XU100 log getirisinden 2 durumlu (sakin/çalkantılı) rejim olasılığı. 9 yılda motor AL'lerini durumlara göre ayırıp bakarız | Önce ölçüm. EMA kapısı ✗ çıktı; HMM de gecikmeli olabilir. Tutmazsa eklenmez |
| 6 | Ledoit-Wolf kovaryans + PCA yoğunlaşma | `ledoit_wolf_covariance`, `pca_explained_variance` | `run.mjs` korelasyon süzgeci | Şu an ikili korelasyona bakıyoruz. Portföy hep aynı gizli faktöre (ör. banka) yüklenirse uyarır | Eagle Trader aynı anda az pozisyon taşıyor (2–5); 3–5 hisselik PCA zayıf. Değeri düşük, sektör sayımı daha sade |
| 7 | Tarihsel VaR/ES portföy bütçesi | (kendi kodumuz) | `run.mjs` giriş | Yeni işlem portföyün kötü gün kaybını bütçenin üstüne çıkarıyorsa küçült | Deney ister; mevcut DD %1,3–3 zaten düşük, kazanç beklentim az |
| 8 | Black-Scholes adil değer | level07 | VİOP/varant ekranı | Varant/opsiyon priminin pahalı olup olmadığını gösterir | Bot opsiyon/varant işlemi yapmıyor; yalnız bilgi. Düşük öncelik |
| ✗ | Mikro yapı / akıllı limit emir (level09) | `book_imbalance`, `weighted_mid`… | - | **Uygulanamaz:** emir defteri verimiz yok, fiyat 15 dk gecikmeli, bot kâğıt hesap. BIST fiyat adımına yuvarlama ayrıca ONERILER-SPEK'te var | - |
| ✗ | Ortalama-varyans optimizasyonu, Fama-French | level04, level08 | - | Az pozisyonlu, kısa tutuşlu sistemde tahmin hatası kazancı yer; BIST için Fama-French faktör verisi yok | - |

## 4. Uygulama planı (onaylarsan)
1. `bot/qt.mjs`: DSR, PSR, beklenen maks. Sharpe, Lo t-stat, gereken örnek, Kelly, maks. düşüş, HMM filtresi JS'e taşınır (MIT, kaynak belirtilir).
2. **Altın test:** kütüphane bir kez yerelde (scratchpad, ayrı sanal ortam) kurulur, aynı girdilerle değer üretilir; `bot/qt.test.mjs` JS sonuçlarının bunlarla ±1e-9 aynı olduğunu doğrular. Bozuk veri (NaN, sıfır varyans, kısa seri) → çökmeden `null`.
3. Sırayla:
   - #1 kapıya.
   - #2 karneye.
   - #3 siteye.
   - #4 ve #5 deney ve ölçüm. Sonuçlar sana gelir; canlıya hiçbiri onaysız girmez.
