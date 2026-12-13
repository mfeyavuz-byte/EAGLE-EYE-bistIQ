# Kısa harita (≤ 5 KB, her oturumda İLK bu) · 2026-12-13
Ayrıntı: `AYRINTI.md` (grep ile) · eski günlük: `arsiv/proje-gunluk-2026.md` · güncel özet: `PROJECT.md` ilk blok. Büyük dosyayı baştan okuma: `grep -n` + satır aralığı.

## Canlı akış
`.github/workflows/trade.yml` (cron her saat :17) → `bot/gate.mjs` (seans/tatil bekler) → `EAGLE_MODE=loop node bot/run.mjs` (~15 dk tarama) · arada `poll` (30 sn, Telegram komutu) ve `live` (5 dk canlı fiyat) · 18:40 `summary` · Pzt 08:00 `portfolio` · push sonrası `data`. Yazılan her şey gist'e (yalnız bot yazar); uygulama/site gist'ten OKUR.

## bot/run.mjs (317 KB, BÖLÜNMEZ — karar 2026-12-11; yeni iş ayrı `bot/*.mjs`, run.mjs'e yalnız çağrı; check ≤ 330 KB)
- `main` 2372 (mod dalları) · `scanOne` 356 (tek hisse sinyali) · `buildScanMsg` 290 · `sendTG` 106
- Eagle Trader: `runPaper` 942 (cfg, risk, giriş/çıkış; simülatör de bunu çağırır) · `LIVE_FLAGS` ← `bot/bayraklar.json`
- Rejim `marketContext` 1482 · `ideaFor` 1521 · `paCore` 1656 · `shortCore` 1752 · `xiInd` 688 (XU030 5 dk)
- Telegram komutları `handleCommands` 1314 · gün sonu `daySummary` 2024 / `runSummaryMode` 2092 · açılış öncesi `runPreopenMode` 2338
- Veri yazımı: `histSave` 819 · `liveSave` 626 · `m15Save` 659 · `ohlcSave` 608 · `mcpCacheBuild` 572 · `gistGet` 316
(satır no kayar: `grep -n "function ad" bot/run.mjs`)

## bot/ modülleri
motor `engine.mjs` (= uygulama motoru, `tools/motor-esitle.mjs`) · veri `data.mjs` (Yahoo) · kapı/tatil `gate.mjs` + `tatil.json` · ölçüm kapısı `kapi.mjs` · kâr atfı `atif.mjs` · gölge etiket `etiket.mjs` · erken uyarı `erken-uyari.mjs` · swing/KAD8 `swing.mjs` · kantitatif `qt.mjs` · ölçüm kaydı `olcum-meta.mjs` · meta-etiket `meta.mjs` · sağlık `saglik.mjs` · şifre `seal.mjs` · push `webpush.mjs` · LLM `llm.mjs` · MCP `mcp.mjs` · haber `news.mjs`/`news-impact.mjs` · model portföy `model-portfolio.mjs` · 15/5 dk mum `m15.mjs`

## Simülatör / ölçüm
`bot/portfolio-sim.mjs` (Eagle Trader geçmişte, `--deney=` `--yillik` `--saatlik`) · `tools/deney.mjs --sen=AD` (taban ↔ aday, bootstrap, işlem eşleşmesi `bot/eslesme.mjs`: değişen işlem 0 → ⊘ geçersiz) · `tools/yillik-kapi.mjs` · `tools/karne.mjs` · `tools/uzlastir.mjs` · `tools/kenar.mjs` · `tools/karar.mjs` · `bot/src-backtest.mjs` (Hisse Tara, plasebo)
Ağır koşular BULUTTA: `.github/workflows/deney.yml` (tur yillik/deney/islem; tetik `bot/deney-baslat.json` push) · `backtest.yml` (Pazar). `tools/veri-2017.mjs`, `motor-2017.mjs`, `genis-olc.mjs` yerelde yalnız `--hizli` (25 hisse).

## Uygulama / site
`standalone/index.html` (tek dosya ~1 MB, sıkıştırılmış; `tools/rep.py` / `uygulama-duzenle`) · `standalone/bot.html` (site; `render`, `TABS`) · `standalone/sw.js` (CACHE = `__BUILD`, birlikte artar). Bileşen adları: `AYRINTI.md`.

## Komutlar
- Kontrol: `node tools/check.mjs` · testler `node --test bot/*.test.mjs` · duman `node tools/smoke.mjs`
- Commit: `ISTEK=<no> tools/yayinla.sh "mesaj" ["PROJECT notu"]` (bakım `ISTEK=-`; push'u kullanıcı yapar)
- İstek: `node tools/istek.mjs ekle|kontrol|teslim|rapor|denetim zincir`
- Canlı: `node tools/live.mjs` · önizleme `node .claude/hooks/pv.mjs <scratch>` → preview `bist-preview`

## Kilitler
`.claude/hooks/kilit.mjs` (yazı tipi, simge/logo, robot emojisi yasak, paralel oturum) · `dis-kod.mjs` (dış kod/kurulum sor) · hassas bölge `.claude/istek/ayar.json` (`--hassas` yalnız açık istekle).
