# Kısa harita (≤ 5 KB, her oturumda İLK bu) · 2026-12-13
Ayrıntı: `AYRINTI.md` (grep ile) · eski günlük: `arsiv/proje-gunluk-2026.md` · güncel özet: `PROJECT.md` ilk blok. Büyük dosyayı baştan okuma: `grep -n` + satır aralığı.

## Canlı akış
`.github/workflows/trade.yml` (cron her saat :17) → `bot/gate.mjs` (seans/tatil bekler) → `EAGLE_MODE=loop node bot/run.mjs` (~15 dk tarama) · arada `poll` (30 sn, Telegram komutu) ve `live` (5 dk canlı fiyat) · 18:40 `summary` · Pzt 08:00 `portfolio` · push sonrası `data`. Yazılan her şey gist'e (yalnız bot yazar); uygulama/site gist'ten OKUR.

## bot/ katmanları (run.mjs 2026-12-13 bölündü; alt katman üstü içe aktarmaz, her modül ≤ 80 KB, `bot/bolme.test.mjs`)
- `ileti` sendTG · gistGet/gistPut · siteSave · push → `analiz` paCore · shortCore · ideaFor · marketContext · mum formasyonları · tema
- `tara` scanOne · scanAll · buildScanMsg · VIX → `trader` runPaper (Eagle Trader; simülatör de çağırır) · perf/karne · pozisyon uyarıları
- `kayit` histSave · liveSave · m15Save · ohlcSave · mcpCacheBuild → `ozet` daySummary · runSummaryMode · runPreopenMode · weekReport
- `komut` handleCommands + HELP → `run` (58 KB) yalnız giriş + EAGLE_MODE dalları; tüm adları yeniden dışa verir (testler/sim `./run.mjs`'ten alır)
- Modüller arası `let` yalnız ayarlayıcıyla (setTgKomut, setM15, setEg…). Metin testleri `bot/kaynak.mjs` botKaynak() ile tüm modülleri okur. Davranış sınaması: `tools/kuru.mjs` (kuru koşu)
(yer: `grep -n "function ad" bot/*.mjs`)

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
- 🧪 Ölçüm paketi #309 (yalnız simülatör/araç, canlı içe aktarmaz): `bot/olcum-suz.mjs` süzgeç, huni, giriş anı · `bot/viop-dokum.mjs` VİOP dökümü · `tools/viop-baz.mjs` teorik ↔ gerçek kontrat · eşikler `tools/DENEY-ON-KAYIT-2026-12-15.md`
