# Harita (2026-12-06)
## standalone/index.html (uygulama, tek dosya, sıkıştırılmış)
- Ana sayfa: `HomeList` (BIST 100 | FAVORİLER sekmesi, `_favLd`, olay "favs"), endeks şeridi `HomeIdx` + `_HIX` (TradingView)
- Üst bant: `TickerRow` (TradingView hacim ilk 200) · başlık `className:"app-top"` · bildirim `InboxBtn` (🔔) · yenile ↻ (`dt()`)
- Hisse ekranı: `BISTBot` içinde `t==="market"`; başlık (SymLogo 52), `B=getSignals(...)` öneri kutusu, `BetaCell`, `_kvDon` (kısa vadeli dönüş), TEKNİK sekmesi (çipler + StatBox + SigCard), `FundRow` (F/K, PD/DD ← eagle_fund.json)
- Grafik: `MidasChart` (hd: başlık tekrarı yok, seans 09:55–18:10 `_s1`), `LWChartC` (mum)
- Hisse Tara: `scanner` sayfası, tarama 15 dk (`fetchYahooChart(R,"15m","5d")` + `getHigherTrend`), satır = sembol+ad+güven
- Endeks tara: `callMCP` → gist eagle_mcp.json, yoksa `_tvScan` (TradingView, haftalık/aylık)
- PİYASA: `EndeksTara`, `XU30Card` (`_xiTxt`) · VİOP: `ViopTab` (`_viopCodes`, `_temOf`) · Eagle Trader: `t==="sim"`, `TraderVs` (🆚)
- Sayfalar/menü: `NavBtn` (market, scanner, endeks, viop, bot, sim, bt) · geri `BackBar` + `_pv` · `_openH(sym)` · alt bilgi `AppFoot`
- Motor: `calcEMA … getSignals` bloğu (= bot/engine.mjs; kripto bu repoda yok, abd-bot panel/kripto/)
- Güncelleme: `window.__BUILD`, `reloadOnce`; kütüphaneler `vendor/` (sw STATIC önbellek)
## standalone/bot.html (site / uygulamada EAGLE SİNYALLERİ + BACKTEST iframe)
- `render(d)`, `sec()` (ölçüm cümleleri → `MEAS` → BACKTEST), `add(id,label,html,tab)`, `TABS`, `SOLO` (?tab=bt), `liveMark` (canlı fiyat + `[data-lq]`), `sekLoad` (sektör endeksleri), favoriler `favLd`, `SITEV`
## bot/
- `run.mjs`: tarama `scanAll`, rejim `marketContext`, kağıt `runPaper` (cfg risk/defMult/posAdd), `xiCore/xiInd` (XU030 5 dk, "Ani dönüş"), `themeCore`, `benchObj`, `siteSave`, `fundRefresh` (poll günde 1), `mcpCacheBuild`
- `src-backtest.mjs` (Hisse Tara · MCP · Eagle ölçümü) → `btsave.mjs` → eagle_backtest.json `src` · `portfolio-sim.mjs` (senaryolar) · `backtest.mjs`
## tools/
- 2026-12-06 (6. istek): `deney.mjs` (taban↔aday iki yol paralel + eşli bootstrap; sim `--deney=`) · `kenar.mjs` (+ `bot/kenar-gecmis.json`) · `motor-esitle.mjs` · `tatil-bekci.mjs` · `bot/bayraklar.json` (run.mjs `LIVE_FLAGS`, poz `tag`/`ver`, `st.aday` ilk 5) · `bot/atif.test.mjs` · gist `eagle_uni_hist.json` (run.mjs evren tazelemede) · `BEKLEYEN.md` (start.mjs basar)
- 2026-12-06 (7. istek): `bot/erken-uyari.mjs` + `tools/erken-olc.mjs` → `bot/erken-uyari.json` (run.mjs `EWC`, `ewLine()` rejim satırı, scanOne `ew`/`pv`/`ca`) · `bot/data.mjs` `aggBars` (Yahoo XTUMY günlük tek bar → 1s/730g topla) · uygulama: `SessBand`, `_cnbcChart` (TR02Y), `_ysym` (USDTRY=X), Hisse Tara `ele` süzgeç nedeni, `_f15` tazelik, MidasChart `m5`/`y5`, `--toph` yapışkan menü
- 2026-12-06 (8. istek): `bot/m15.mjs` (paket/hafta/sayı denetçisi) · run.mjs `m15Save` (tarama öncesi + gün sonu arşiv), `m5Save` (liveSave içinde), `rtGist` (ptr.rt aylık) · `bot/etiket.mjs` (gölge etiket, runPaper `_ek`, feat.ek, `/kural`) · `ixKarne` (histSave → h_<ENDEKS>.json ix) · `bot/tara-listesi.json` · uygulama `_rtLoad/_m15Rows/_m5Rows/_m15Miss`, MidasChart `ix` satırı · `bot/m15.test.mjs`
- `check.mjs` (sözdizimi + KULLANICI KİLİTLERİ) · `smoke.mjs` (jsdom 34) · `yayinla.sh` · `rmel.py` (`end_of`) · `indcheck.mjs` · `meta.mjs` (ad+logo; logos/ öncelikli) · `live.mjs` (canlı durum) · `cerrah.py` (güvenli düzenleme) · `olc-sablon.mjs` (yeni kural ölçümü)
- 2026-12-06: `bot/atif.mjs` (mergeTrades, riskMultR, setupKarne, hurdle, featKarne, posStats) · `bot/tatil.json` (gate.mjs `isHoliday/closeMin`, uygulamada `_TATIL`) · `bot/kural-defteri.json` (kural sayımı) · `tools/karne.mjs` · `tools/uzlastir.mjs` · runPaper cfg: beCost, mergeStats, rmR, noRrUp, stopCard, waitHint (`st.pend` limit emirleri) · sim `--evren=pit` (varsayılan), `--islemler=`, `--feat` · check.mjs: motor eşitliği + tatil kilidi
