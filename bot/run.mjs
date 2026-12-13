#!/usr/bin/env node
// EAGLE EYE — Otonom motor botu (bulutta, cihaz gerekmez)
// 1) ~195 BIST hissesini (bot/symbols.json) UYGULAMANIN KENDİ MOTORUYLA tarar (getSignals) -> AL/SAT -> Telegram
// 2) AI TRADER sanal portföyünü yönetir (aç/kapat, TP/SL/trailing) -> Telegram
// State Gist'te (feybot_paper.json). Bağımlılıksız (Node 20+ ESM).

import { getSignals, enrichData, getHigherTrend } from "./engine.mjs";
import { piyasaAlarm } from "./erken-uyari.mjs";   // 🚨 erken uyarı (tools/erken-olc.mjs ile ölçüldü; yalnız BİLGİ)
import EWJ from "./erken-uyari.json" with { type: "json" };
import TARA from "./tara-listesi.json" with { type: "json" };
import { ETIKET, etiketKarne, karneSatir } from "./etiket.mjs";
import { pack as m15Pack, unpack as m15Unpack, mergeRows as m15Merge, byWeek as m15Weeks, lastDays as m15Last, numAudit, SLOT5 } from "./m15.mjs";
import BOLX from "./bolunme.json" with { type: "json" };   // bölünme tablosu: yalnız bu hisselerin geçmiş dosyası bir kez tam çekilir
import { fetchTV, yahooHeadlines, fetchRange, dedupWeeks, fetchSpark, fetchMonthlyMax, fetchIntra, fetchGlobal, fetchVix, fetchDaily, fetchWeekly, fetchIndexClose, weekKey, istDay } from "./data.mjs";
import { buildModels, modelMsg } from "./model-portfolio.mjs";
import { mcpCall, mcpHealth, mcpRows, anSummary } from "./mcp.mjs";
import { sendPush, parseSub, vapidKeys } from "./webpush.mjs";
import { grokXSentiment, geminiAdvise, grokEnabled, geminiEnabled, llmDiag, grokLastError } from "./llm.mjs";
import { positionScan } from "./position-scan.mjs";
import { fetchNews } from "./news.mjs";
import syms from "./symbols.json" with { type: "json" };
import ALLSYMS from "./allsymbols.json" with { type: "json" };
import EXCL from "./excluded.json" with { type: "json" };
import MACRO from "./macro.json" with { type: "json" };
import { analyzeNewsImpact } from "./news-impact.mjs";
import { pathToFileURL } from "node:url";
import { isHoliday, closeMin } from "./gate.mjs";   // 🗓 BIST tatil takvimi (bot/tatil.json)
import { mergeTrades, bayrakKarne, kaymaKarne } from "./atif.mjs";   // pozisyon bazlı istatistik (yarım satış birleşik) · ortalama R risk çarpanı
import BAYR from "./bayraklar.json" with { type: "json" };
import KVGERI from "./kv-geri.json" with { type: "json" };
import DENOZ from "./denendi-ozet.json" with { type: "json" };   /* 🧭 vade özeti (tools/denendi.mjs) */   /* ⏪ KAL/KAPAT geriye dönük ölçüm (tools/kv-geri.mjs) */
import ACO from "./acilis-olc.json" with { type: "json" };   // 🌅 açılış yönü ölçümü (acilis-olc.mjs)   // canliya-al: onaylı bayraklar
import { readFileSync as _rfs } from "node:fs";   // 📋 istek defteri (istekOzet)
import { bayrakKomut, kuralListe } from "./kural.mjs";
import { portfoyRiskCanli, portfoyRiskSatir } from "./risk-golge.mjs";
import { piyasaRozet, piyasaRozetSatir } from "./egitim.mjs";   /* 🚦 canlı = onaylı (ONAYLI ∪ /kural ac) − kapat − haftalık kapıda kanıtı düşen (2026-12-13) */
import { GIST_ID, GIST_TOKEN, READ_FAILED, TG_CHAT, TG_TOKEN, _site, gistErr, gistGet, gistPut, pushAll, sendTG, setTgKomut, siteSave, sleep } from "./ileti.mjs";
import { ANAME, CONC, EXTRA, TEM, VIOPSET, divFlags, earnDays, ideaFor, isMuted, istDayOf, lv, marketContext, paCore, setMuted, shortTermC, temRefresh, tierOf, trendFlags, wma200Status, xiInd } from "./analiz.mjs";
import { EWC, M15, _BOS, _PX, _Z52, _eg, _macroNote, _staleNote, _vix, _vixNote, buildScanMsg, fmtTime, hvAt, isTradingHours, scanAll, scanOne, setEg, setEgNote, setM15, setMacroNote, setStaleNote, sigLine, viopCodes, vixLoad } from "./tara.mjs";
import { CASH_RATE, LIVE_FLAGS, METALK, PANEL_URL, PAPER_FILE, _kapi, benchLine, benchObj, costPct, daysTo, karneStats, myEval, pct, perfReport, perfStats, posEval, qMsg, quickAlerts, runPaper, setMenuApp, setupPauses, setupStats, srcKey, viopExp } from "./trader.mjs";
const NEWS_ARCH  = "eagle_news_scores.json";   // günlük haber puanı arşivi (ölçüm için)
const viopCode = (sym, d = new Date()) => viopCodes(sym, d, 1)[0] || `F_${sym}`;
// Resmi liste: Borsa İstanbul "Veri Dağıtıcı Kuruluşlarda VİOP Sözleşmeleri" sayfası → haftada bir (gün sonu). Sayfa okunamaz / şüpheli kısa ise eski liste kalır.
async function viopRefresh(st) {
  if (!st || (st.viopL?.d && Date.now() - st.viopL.d < 7 * 864e5)) return false;
  try { const r = await fetch("https://borsaistanbul.com/piyasalar/viop/piyasa-isleyisi/veri-dagitici-kuruluslarda-viop-sozlesmeleri", { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) }); if (!r.ok) return false;
    const t = (await r.text()).replace(/<[^>]+>/g, " "), A = new Set(ALLSYMS), L = [...new Set(t.match(/\b[A-Z][A-Z0-9]{3,5}\b/g) || [])].filter(x => A.has(x)).sort();
    if (L.length < 30) { console.log(`VİOP listesi şüpheli (${L.length}) — eski liste korunuyor.`); return false; }
    st.viopL = { d: Date.now(), list: L }; VIOPSET.clear(); for (const x of L) VIOPSET.add(x); console.log(`VİOP pay vadeli listesi tazelendi: ${L.length} hisse`); return true; } catch (e) { console.error("VİOP listesi:", e.message); return false; }
}
// 🧮 VARANT/OPSİYON (Black-Scholes, temettüsüz) — uygulama/site hesaplayıcısıyla aynı formül
const hvNow = d => { const c = (d || []).map(b => b.close).filter(x => x > 0); return hvAt(c, c.length - 1); };
const EWK = ["W5", "ABC", "W3", "TRI", "IMP", "TRI-"];
async function assetSig(key) {
  const d = await fetchDaily(key).catch(() => []), w = await fetchWeekly(key).catch(() => []); if (d.length < 60) return null;
  const k = getSignals(enrichData(d), getHigherTrend(w), w), pa = paCore(d), tf = trendFlags(d), c = d.at(-1).close, ew = [...pa.sat, ...pa.al].find(x => EWK.includes(x.k));
  const dir = /SAT/.test(k?.final || "") ? "SAT" : /AL/.test(k?.final || "") ? "AL" : "NÖTR";
  const mt = d.t || d.at(-1).ts, stale = Date.now() - mt > 3 * 3600e3 && isTradingHours();   // Yahoo endeks/metal verisi bazen güncellenmiyor (30 Kasım: XU030 Cuma kapanışında kaldı)
  const hv = hvNow(d), em = hv ? { g: +(hv / Math.sqrt(252) * 100).toFixed(2), h: +(hv / Math.sqrt(252) * Math.sqrt(5) * 100).toFixed(2) } : null;
  return { key, stale, mt, em, hv: hv ? +(hv * 100).toFixed(1) : null, n: ANAME[key] || key, c, dr: +((c / d.at(-2).close - 1) * 100).toFixed(2), r21: d.length > 22 ? +((c / d.at(-22).close - 1) * 100).toFixed(2) : null, dir, f: k?.final || "NÖTR", conf: k?.confidence || 0, ew: ew ? ew.why : null, tt: !!tf?.tt };
}
const assetLine = a => `${a.dir === "AL" ? "🟢" : a.dir === "SAT" ? "🔴" : "⚪"} ${a.n}: ${a.key === "XU030" ? "" : "$"}${a.c.toLocaleString("tr-TR")} (bugün ${pct(a.dr)}${a.r21 != null ? ` · 1 ay ${pct(a.r21)}` : ""}) — motor: ${a.f}${a.conf ? ` · puan ${a.conf}` : ""}${a.ew ? " · " + a.ew.replace(/^Elliott /, "Elliott: ") : ""}${a.tt ? " · trend şablonunda" : ""}${a.em && a.key === "XU030" ? ` · beklenen hareket: gün ±%${a.em.g} · hafta ±%${a.em.h}` : ""}${a.stale ? " · ⚠ veri bayat (" + new Date(a.mt).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + ")" : ""}`;
// XU030 yön önerisi: motor AL/SAT'a döndüğünde (seansta) Telegram + telefon; aynı yön tekrar edilmez
function xu30Gate(st, dir, now = Date.now()) {   // true = şimdi bildir (durumu günceller)
  if (dir === "NÖTR" || dir === (st.xu30Sent || (st.xu30Dir !== "NÖTR" ? st.xu30Dir : null))) { st.xu30Pend = null; return false; }
  const pd = st.xu30Pend; if (!pd || pd.dir !== dir) { st.xu30Pend = { dir, n: 1 }; return false; }
  if (++pd.n < 2 || (st.xu30At && now - st.xu30At < 90 * 6e4)) return false;
  st.xu30Sent = st.xu30Dir = dir; st.xu30At = now; st.xu30Pend = null; return true;
}
async function xu30Watch(st) {
  const a = await assetSig("XU030"); if (!a || !st || a.stale) return false;   // bayat veriyle öneri yok
  // GÜRÜLTÜ FİLTRESİ (2026-12-03: SAT→NÖTR→SAT gidip gelmeleri gün içinde çok mesaj üretiyordu): NÖTR bildirim üretmez; yalnız SON BİLDİRİLEN yönden
  // farklı yön, 2 tarama üst üste (~30 dk) sürerse ve son bildirimden ≥90 dk geçtiyse bildirilir.
  if (!xu30Gate(st, a.dir)) return !!st.xu30Pend;
  const code = viopCode("XU030"), m = `📈 VİOP ENDEKS ÖNERİSİ · ${fmtTime()}\n${assetLine(a)}\n→ Endekste ${a.dir === "AL" ? "YÜKSELİŞ" : "DÜŞÜŞ"} beklentisi: ${code} ${a.dir === "AL" ? "ALIŞ (uzun)" : "SATIŞ (kısa)"}\nVadeli fiyat = endeks + TL faizi farkı (baz); kaldıraç + günlük teminat riski. Ölçüm (XU030 4 yıl, tools/xu30-olc.mjs): bu yön önerisinin kenarı yok; yalnız bilgi.`;
  await qMsg(st, `📈 VİOP endeks ${a.dir === "AL" ? "yükseliş" : "düşüş"}`, m); return true;
}
export function kilitOzet(st, today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), coolOff = !!LIVE_FLAGS.coolOff) {
  const dur = coolOff ? [] : Object.entries(setupPauses(st?.trades || [], today)).map(([k, v]) => ({ k, bitis: new Date(Date.parse(today) + v.daysLeft * 864e5).toISOString().slice(0, 10) }));
  return { def: !!st?.savunma, dur, tam: !!st?.savunma && dur.some(x => x.k === "dip") };
}
const MCP_PRESETS = [["supertrend_bullish", "🟢 Supertrend AL"], ["t3_bullish", "🟢 T3 AL"], ["bullish_momentum", "🟢 Yükseliş momentumu"], ["oversold", "🔵 Aşırı satım (dip)"], ["bearish_momentum", "🔴 Düşüş momentumu"], ["overbought", "🔴 Aşırı alım (tepe)"]];
const AN_TR = { "strong buy": "GÜÇLÜ AL", buy: "AL", hold: "TUT", sell: "SAT", "strong sell": "GÜÇLÜ SAT", underperform: "ZAYIF", outperform: "GÜÇLÜ" };
const anTr = c => AN_TR[String(c || "").toLowerCase()] || String(c || "?");
const anBuy = s => /buy|outperform/i.test(s?.consensus || "");
function anLine(sym, s, px) {
  const b = (s.strong_buy || 0) + (s.buy || 0), h = s.hold || 0, se = (s.sell || 0) + (s.strong_sell || 0), mt = +s.mean_target || 0, up = mt > 0 && px > 0 ? (mt / px - 1) * 100 : null;
  return `${sym} ${anTr(s.consensus)} (${b} al · ${h} tut · ${se} sat)${mt > 0 ? ` · ort. hedef ${+mt.toFixed(2)}₺${up != null ? ` (${pct(up)})` : ""}` : ""}`;
}
async function mcpAnalyst(list) {   // toplu (10'luk) → { SYM: özet }
  const out = {};
  for (let i = 0; i < list.length; i += 10) { const b = list.slice(i, i + 10), r = await mcpCall("get_analyst_data", { symbol: b.length === 1 ? b[0] : b, market: "bist" }, 25000);
    for (const x of (Array.isArray(r?.data) ? r.data : r ? [{ ...r, symbol: r.symbol || b[0] }] : [])) { const s = anSummary(x); if (x?.symbol && s) out[x.symbol] = s; } }
  return out;
}
async function mcpReco(st) {
  const sc = {}; for (const [p] of MCP_PRESETS) sc[p] = mcpRows(await mcpCall("scan_stocks", { index: "XU100", preset: p, timeframe: "1d" }, 25000)).map(x => ({ sym: x.symbol, c: x.close }));
  const botAL = st?.lastScan?.al || [];
  const list = [...new Set([...WATCH.filter(s => !/^X(BANK|U\d{3}|USIN|UMAL|UHIZ)$/.test(s)), ...botAL])].slice(0, 20), an = await mcpAnalyst(list);
  const px = {}; for (const s of list) { const d = await fetchDaily(s).catch(() => []); px[s] = d.at(-1)?.close ?? null; }
  const ok = Object.values(sc).some(a => a.length) || Object.keys(an).length;
  return { ok, sc, an, px, botAL, err: ok ? "" : (mcpHealth.last || "boş yanıt") };
}
function mcpRecoMsg(R) {
  if (!R.ok) return `🏦 BORSA MCP ÖNERİLERİ\n⚠ Sunucu yanıt vermedi (${R.err}) — bir sonraki çalışmada tekrar denenecek.`;
  let m = `🏦 BORSA MCP ÖNERİLERİ · ${fmtTime()}\n(Borsa MCP'nin kendi XU100 taramaları + analist konsensüsü · bot ölçümü DEĞİL, bilgi)`;
  for (const [p, lab] of MCP_PRESETS) { const a = R.sc[p] || []; m += `\n${lab} (${a.length}): ${a.length ? a.slice(0, 15).map(x => x.sym).join(", ") + (a.length > 15 ? " …" : "") : "—"}`; }
  if ((R.sc.oversold || []).length) m += "\n   ↳ not: botun dipten alım ölçümü 10g negatif → aşırı satımda teyit bekle";
  const rows = Object.entries(R.an); if (rows.length) m += "\n\n📊 ANALİST (takip listesi + botun AL'ları):\n" + rows.map(([s, a]) => anLine(s, a, R.px[s])).join("\n");
  const bull = new Set(["supertrend_bullish", "t3_bullish", "bullish_momentum"].flatMap(p => (R.sc[p] || []).map(x => x.sym)));
  const both = R.botAL.filter(s => bull.has(s) && anBuy(R.an[s]));
  m += `\n\n✅ ÜÇÜ BİRDEN (bot AL + MCP yükseliş taraması + analist AL): ${both.length ? both.join(", ") : "yok"}`;
  return m + "\n⚠ Yatırım tavsiyesi değildir.";
}
// /hisse için Borsa MCP kartı: analist + teknik sinyaller + F/K–PD/DD + bilanço tarihi + son KAP haberi (varsa)
async function mcpStock(sym, px) {
  const [an, ta, fr, ea, nw] = await Promise.all([mcpCall("get_analyst_data", { symbol: sym, market: "bist" }, 20000), mcpCall("get_technical_analysis", { symbol: sym, market: "bist" }, 20000),
    mcpCall("get_financial_ratios", { symbol: sym, market: "bist" }, 20000), mcpCall("get_earnings", { symbol: sym, market: "bist" }, 20000), mcpCall("get_news", { symbol: sym, limit: 3 }, 20000)]);
  const L = [], s = anSummary(an); if (s) L.push("analist " + anLine("", s, px).trim());
  const g = ta?.signals; if (g) L.push(`teknik: trend ${g.trend ?? "?"} · RSI ${g.rsi_signal ?? "?"}${ta?.indicators?.rsi_14 != null ? ` (${(+ta.indicators.rsi_14).toFixed(0)})` : ""} · ${g.macd_signal ?? ""}`.trim());
  const v = fr?.valuation; if (v && (v.pe_ratio != null || v.pb_ratio != null)) L.push(`F/K ${v.pe_ratio ?? "?"} · PD/DD ${v.pb_ratio ?? "?"}${v.ev_ebitda != null ? ` · FD/FAVÖK ${v.ev_ebitda}` : ""}`);
  if (ea?.next_earnings_date) { const n = Math.round((Date.parse(ea.next_earnings_date) - Date.now()) / 864e5); L.push(`bilanço ${ea.next_earnings_date}${n >= 0 ? ` (${n} gün)` : ""}`); }
  const nl = mcpRows(nw, "news").length ? mcpRows(nw, "news") : mcpRows(nw, "items"); if (nl.length) L.push("KAP: " + nl.slice(0, 2).map(x => x.title || x.baslik || x.text || "").filter(Boolean).join(" | "));
  return L.length ? "🏦 Borsa MCP (bilgi): " + L.join("\n   ") : `🏦 Borsa MCP: veri alınamadı (${mcpHealth.last || "boş yanıt"})`;
}
// ENDEKS TARA — bot, scan_stocks'u 5 endeks için sunucu-tarafı çalıştırır (CORS yok) → eagle_index.json'a yazılır, app okur.
const IDX_LIST = ["XU100", "XU030", "XUSIN", "XUMAL", "XUHIZ"];
async function scanIndices() {
  const indices = {};
  for (const ix of IDX_LIST) {
    const r = await mcpCall("scan_stocks", { index: ix, timeframe: "1d", condition: "close > 0" }, 20000).catch(() => null);
    const arr = mcpRows(r);
    indices[ix] = arr.map(s => ({ sym: s.symbol, name: s.name || s.symbol, close: +(+s.close || 0).toFixed(2), chg: +(+s.change || 0).toFixed(2), vol: s.volume || 0 }));
  }
  return { ts: Date.now(), indices };
}

// 🏦 UYGULAMA İÇİN MCP ÖNBELLEĞİ (2026-11-29): yeni sunucu tarayıcıya kapalı (CORS yok, OPTIONS 405), eski adres emekli (yalnız "has_moved")
// → uygulamanın ENDEKS TARA / Hisse Kartı / sektör ısı haritası çağrılarını bot sunucu tarafında yapar, gist eagle_mcp.json'a yazar; uygulama oradan okur.
// Anahtar biçimi uygulamadaki _mcpKey ile AYNI olmalı: scan_stocks|ENDEKS|ÖNAYAR|1d · ARAÇ|SEMBOL · get_macro_data|inflation
const MCP_IDX = ["XU100", "XU030", "XBANK", "XUSIN", "XUMAL", "XUHIZ"], MCP_PRE = ["oversold", "overbought", "bullish_momentum", "bearish_momentum", "supertrend_bullish", "t3_bullish", "high_volume"];
async function mcpCacheBuild(st, eksik = null) {   // eksik: yalnız bu kalemler (gün içi tek tekrar denemesi)
  const jobs = [], c = {}, syms_ = [...new Set([...WATCH.filter(s => !/^X(BANK|U\d{3}|USIN|UMAL|UHIZ)$/.test(s)), ...(st?.lastScan?.al || []), ...(st?.lastScan?.gz || []).map(g => g.sym), ...Object.keys(st?.my || {})])].slice(0, 30);
  for (const ix of MCP_IDX) for (const p of MCP_PRE) jobs.push([`scan_stocks|${ix}|${p}|1d`, "scan_stocks", { index: ix, preset: p, timeframe: "1d" }, r => ({ stocks: mcpRows(r), metadata: r.metadata })]);
  for (const sy of syms_) { jobs.push([`get_quote|${sy}`, "get_quote", { symbol: sy, market: "bist" }]); jobs.push([`get_technical_analysis|${sy}`, "get_technical_analysis", { symbol: sy, market: "bist", include_pivots: true }]);
    jobs.push([`get_corporate_actions|${sy}`, "get_corporate_actions", { symbol: sy }]); jobs.push([`get_news|${sy}`, "get_news", { symbol: sy, limit: 10 }, r => Object.keys(r).some(k => !["metadata", "market", "symbols", "timestamp", "source", "successful_count", "failed_count", "symbol"].includes(k)) ? r : { durum: "Güncel KAP haberi bulunamadı", metadata: r.metadata }]); }
  jobs.push(["get_macro_data|inflation", "get_macro_data", { data_type: "inflation", inflation_type: "tufe", limit: 6 }]);
  /* 🔥 ISINMA + TEK TEKRAR (2026-12-08, kullanıcı onayı #170): önbellek 4 Aralık'tan beri 0/163 düşüyordu, eski veri sessizce kalıyordu. Soğuk sunucu ilk istekte 15 sn+ →
     önce tek ısınma isteği (45 sn); dalga sonrası %30 altındaysa 60 sn bekleyip düşenler BİR kez (2'şerli) · gün sonu mesajı bundan ÖNCE gider, gecikmez · neden günlüğe yazılır */
  await mcpCall("get_quote", { symbol: "THYAO", market: "bist" }, 45000);
  let ok = 0; const fail = [], run = async (L, n) => { for (let i = 0; i < L.length; i += n) await Promise.all(L.slice(i, i + n).map(async J => { const [k, t, a, f] = J, r = await mcpCall(t, a, 25000); if (r && !r.error) { c[k] = f ? f(r) : r; ok++; } else fail.push(J); })); };
  if (eksik) { const E = new Set(eksik); jobs.splice(0, jobs.length, ...jobs.filter(j => E.has(j[0]))); if (!jobs.length) { if (st) st.mcpPart = null; return 0; } }
  /* 🔁 EKSİK KALEM TEKRARI (2026-12-11, kullanıcı "Evet, tekrar denesin"): taze < %80 ise eksik kalemler kaydedilir, seans içinde ≥60 dk sonra BİR kez yeniden denenir */
  const _part = () => { if (!st) return; const eks = jobs.map(j => j[0]).filter(k => !(k in c)); st.mcpPart = eks.length > jobs.length * 0.2 || (eksik && eks.length) ? { d: st.dayKey, t: Date.now(), eksik: eks, tekrar: !!eksik } : null; };
  await run(jobs, 4);
  if (ok < jobs.length * 0.3 && fail.length) { console.log(`MCP önbelleği: ${ok}/${jobs.length} (${mcpHealth.last || "?"}) — 60 sn sonra düşenler bir kez daha`); await sleep(60000); await run(fail.splice(0), 2); }
  if (ok < (eksik ? 1 : jobs.length * 0.3)) _part();
  if (ok < (eksik ? 1 : jobs.length * 0.3)) { console.log(`⚠ MCP önbelleği: ${ok}/${jobs.length} — sunucu sorunlu (${mcpHealth.last || "?"}), eski önbellek korunuyor.`); return 0; }
  /* 🧷 SON İYİ VERİ (2026-12-11, kullanıcı "borsa mcp güncelliği ve veri çekilmesini kontrol et"): sunucu yarı yolda 503 verince dosya 39/111 ile baştan yazılıp dünkü
     hisse kartı verisi (fiyat/teknik/haber/kurumsal) siliniyordu → düşen kalemde son iyi veri 7 güne kadar korunur; kalem başına zaman kt'de (uygulama c'yi aynen okur) */
  _part(); const _now = Date.now(), kt = Object.fromEntries(Object.keys(c).map(k => [k, _now])); let kept = 0;
  const old = await gistGet("eagle_mcp.json", null).catch(() => null);
  if (old && old !== READ_FAILED && old.c) for (const [k, v] of Object.entries(old.c)) { const t = old.kt?.[k] || old.ts || 0; if (!(k in c) && _now - t < 7 * 864e5) { c[k] = v; kt[k] = t; kept++; } }
  await gistPut({ "eagle_mcp.json": { content: JSON.stringify({ ts: _now, syms: syms_, c, kt }) } }); console.log(`MCP önbelleği yazıldı: ${ok}/${jobs.length} taze${kept ? ` · ${kept} kalem son iyi veriyle korundu` : ""}`); return ok;
}

// ⚡ UYGULAMA HIZI (2026-11-29): HİSSE TARA tarayıcıda 195 hisse × 2 istek (CORS aracıları, 5 sn zaman aşımı) → dakikalar sürüyordu.
// Bot her taramada çektiği günlük veriyi tek dosyaya yazar (son 260 gün, sütun dizileri); uygulama tek istekle alır, hesaplamayı yerelde yapar.
async function ohlcFix() {   /* günlük toplu dosyada XTUMY/XU030 yoksa yalnız onları ekle (tam tarama beklenmez) */
  const ptr = await gistGet("eagle_ptr.json", {}); if (!ptr?.ohlc || !GIST_TOKEN) return;
  const o = await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.ohlc}/raw/eagle_ohlc.json?t=${Date.now()}`, { signal: AbortSignal.timeout(30000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!o?.d || (o.d.XTUMY && o.d.XU030)) return; let n = 0;
  for (const k of ["XU030", "XTUMY"]) if (!o.d[k]) { const b = (await fetchDaily(k).catch(() => [])).slice(-260); if (b.length) { o.d[k] = { t: b.map(r => Math.round(r.ts / 1000)), o: b.map(r => r.open), h: b.map(r => r.high), l: b.map(r => r.low), c: b.map(r => r.close), v: b.map(r => r.volume || 0) }; n++; } }
  if (!n) return; o.n = Object.keys(o.d).length;
  const r = await fetch("https://api.github.com/gists/" + ptr.ohlc, { method: "PATCH", headers: { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ files: { "eagle_ohlc.json": { content: JSON.stringify(o) } } }) });
  console.log(`Günlük dosya: ${n} endeks eklendi (${r.status})`);
}
async function ohlcSave(dm) {
  if (dm.size < 50) return false;
  for (const k of ["XU100", "XU030", "XTUMY"]) if (!dm.has(k)) { const x = await fetchDaily(k).catch(() => []); if (x.length) dm.set(k, x); }   /* endeks grafikleri bot dosyasından (XTUMY vekilsiz) */
  const d = {}; for (const [sym, a] of dm) { const b = a.slice(-260); d[sym] = { t: b.map(r => Math.round(r.ts / 1000)), o: b.map(r => r.open), h: b.map(r => r.high), l: b.map(r => r.low), c: b.map(r => r.close), v: b.map(r => r.volume || 0) }; }
  // AYRI GİST (2026-11-29): 2 MB'lık dosya ana gist'te kalınca diğer dosyaların içeriği boş dönüyordu → kendi gist'inde tutulur.
  if (!GIST_TOKEN || !GIST_ID) return false;
  const H = { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, body = JSON.stringify({ ts: Date.now(), n: Object.keys(d).length, d });
  let ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return false;
  if (!ptr.ohlc) { const r = await fetch("https://api.github.com/gists", { method: "POST", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ public: false, description: "EAGLE EYE — günlük veri (uygulama hızlı tarama)", files: { "eagle_ohlc.json": { content: body } } }) });
    if (!r.ok) { console.error("OHLC gist oluşturulamadı: HTTP " + r.status); return false; } ptr = { ...ptr, ohlc: (await r.json()).id };
    await gistPut({ "eagle_ptr.json": { content: JSON.stringify(ptr) }, "eagle_ohlc.json": null }); return true; }   // işaretçi + eski büyük dosyayı ana gist'ten sil
  const r = await fetch("https://api.github.com/gists/" + ptr.ohlc, { method: "PATCH", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ files: { "eagle_ohlc.json": { content: body } } }) });
  if (!r.ok) console.error("OHLC gist yazılamadı: HTTP " + r.status); return r.ok;
}

// ⚡ CANLI FİYAT DOSYASI (2026-11-29): seansta 5 dk'da bir 617 hissenin son fiyatı + dünkü kapanış + bugünkü 15 dk mumları →
// grafik gist'inde (ptr.hist) "live.json". Uygulama tek istekle (~0,3 sn) tüm listeyi ve açılan hissenin gün içi grafiğini alır.
// Biçim: {ts, t0, d:{SYM:[fiyat, dünküKapanış, fiyatZamanı(sn), [15dk sıra no (t0'dan)], [kapanışlar]]}} (küçük tutmak için)
async function liveSave() {
  if (!GIST_TOKEN || !GIST_ID) return null; let ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return null;
  const LIST = [...new Set([...ALLSYMS, ...syms, "XU100", ...EXTRA])], S = await fetchSpark(LIST); let keys = Object.keys(S), fb = 0;
  // 🛟 Yahoo yetersizse (çöktü / 429) TradingView yedeği: yalnız EKSİK hisseler doldurulur (aynı hisse için kaynak karıştırılmaz); yedek de çökerse aşağıdaki kontrol eski dosyayı korur
  if (keys.length < 100) { const T = await fetchTV(); for (const k of LIST) if (!S[k] && T[k]) { S[k] = T[k]; fb++; } keys = Object.keys(S); console.log(`Yahoo canlı fiyat yetersiz → TradingView yedeği: ${fb} hisse eklendi (toplam ${keys.length})`); }
  if (keys.length < 100) { console.log(`⚠ Canlı fiyat: yalnız ${keys.length} hisse — yazılmadı.`); return null; }
  const t0 = Math.min(...keys.flatMap(k => S[k].t.slice(0, 1)), Math.floor(Date.now() / 1000)), d = {};
  for (const k of keys) { const x = S[k]; d[k] = [x.p, x.pc, x.mt, x.t.map(t => Math.round((t - t0) / 900)), x.c]; if (x.src) d[k].push(x.src); }
  // AYRI GİST (ptr.live): 5 dk'da bir yazıldığından sürüm geçmişi grafik gist'ini şişirmesin
  let xi = null; try { xi = xiCore(await fetchRange("XU030", "5m", "5d")); } catch {}
  const H = { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, body = JSON.stringify({ ts: Date.now(), t0, d, xi, fb });
  if (!ptr.live) { const c = await fetch("https://api.github.com/gists", { method: "POST", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ public: false, description: "EAGLE EYE — canlı fiyat (seansta 5 dk)", files: { "live.json": { content: body } } }) });
    if (!c.ok) { console.error("Canlı fiyat gist'i oluşturulamadı: HTTP " + c.status); return S; }
    ptr = { ...ptr, live: (await c.json()).id }; await gistPut({ "eagle_ptr.json": { content: JSON.stringify(ptr) } }); console.log("Canlı fiyat gist'i oluşturuldu"); return S; }
  const r = await fetch("https://api.github.com/gists/" + ptr.live, { method: "PATCH", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ files: { "live.json": { content: body } } }) });
  console.log(r.ok ? `Canlı fiyat yazıldı: ${keys.length} hisse` : "Canlı fiyat yazılamadı: HTTP " + r.status);
  try { await m5Save(ptr); } catch (e) { console.error("5 dk mum:", e.message); } return S;
}

// ⚡ GÜN İÇİ MUM DOSYALARI (2026-12-06, kullanıcı onayı; ABD'den): uygulama 15 dk/5 dk mumları CORS vekilinden çekiyordu, vekillerin hepsi
// 429/403/askı → Hisse Tara 3 dk'da 11 hisse. Artık bot yazar, uygulama tek dosya okur (vekil yedek). Sık yazılan dosyalar AYRI, AYLIK yenilenen
// gist'te (ptr.rt): sürüm geçmişi şişmesin; ay değişince yenisi açılır, eskisi silinir. 15 dk mumlar gün sonunda haftalık arşive (ptr.hist,
// m15_<Pazartesi>.json, 26 hafta) eklenir: bot "hafızası" + ileride ölçüm. Okuma başarısızsa (READ_FAILED / ağ) YAZILMAZ.
const GH = () => ({ Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" });
async function rtGist(ptr) {   // aylık gün içi gist'i: { id, ay }
  const ay = istDay(Date.now()).slice(0, 7); if (ptr.rt?.id && ptr.rt.ay === ay) return ptr.rt.id;
  const c = await fetch("https://api.github.com/gists", { method: "POST", headers: GH(), signal: AbortSignal.timeout(30000), body: JSON.stringify({ public: false, description: "EAGLE EYE — gün içi 15/5 dk mum (" + ay + ")", files: { "m15.json": { content: "{}" } } }) });
  if (!c.ok) { console.error("Gün içi gist'i açılamadı: HTTP " + c.status); return null; }
  const id = (await c.json()).id, eski = ptr.rt?.id; ptr.rt = { id, ay }; await gistPut({ "eagle_ptr.json": { content: JSON.stringify(ptr) } });
  if (eski && ![GIST_ID, ptr.live, ptr.hist, ptr.ohlc].includes(eski)) await fetch("https://api.github.com/gists/" + eski, { method: "DELETE", headers: GH(), signal: AbortSignal.timeout(30000) }).catch(() => {});
  console.log("Gün içi gist'i açıldı (" + ay + ")"); return id;
}
async function rtPut(id, files) { const r = await fetch("https://api.github.com/gists/" + id, { method: "PATCH", headers: GH(), signal: AbortSignal.timeout(60000), body: JSON.stringify({ files }) }); return r.ok; }
async function m15Save(eod = false) {
  setM15({}); if (!GIST_TOKEN || !GIST_ID) return null; const ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return null;
  const seed = eod && !(ptr.m15w || []).length, L = [...new Set([...syms, ...TARA.list, ...WATCH, "XU100", "XU030", "XTUMY"])], M = {};   /* ilk gün sonu: Yahoo'nun verdiği 60 gün → arşiv tohumu */
  for (let i = 0; i < L.length; i += CONC) await Promise.all(L.slice(i, i + CONC).map(async s => { const r = await fetchRange(s, "15m", seed ? "60d" : "5d").catch(() => []); if (r.length >= 30) M[s] = r; }));
  const n = Object.keys(M).length; if (n < 100) { console.log(`⚠ 15 dk mum: yalnız ${n} hisse — yazılmadı.`); return null; }
  const bad = numAudit(M); for (const b of bad) delete M[b.split(" ")[0]]; if (bad.length) console.log("🔢 Sayı denetçisi (15 dk): " + bad.slice(0, 8).join(", "));
  for (const s in M) M15[s] = m15Last(M[s], 5);
  const id = await rtGist(ptr); if (id) console.log((await rtPut(id, { "m15.json": { content: JSON.stringify({ ts: Date.now(), ...m15Pack(M15), bad }) } })) ? `15 dk mum yazıldı: ${n} hisse` : "15 dk mum yazılamadı");
  if (!eod || !ptr.hist) return M15;
  const OWN = process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte", W = m15Weeks(seed ? M : M15), yaz = [];
  for (const [w, S] of Object.entries(W).sort()) { let old = null;
    try { const r = await fetch(`https://gist.githubusercontent.com/${OWN}/${ptr.hist}/raw/m15_${w}.json?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) }); if (r.ok) old = await r.json(); else if (r.status !== 404) continue; } catch { continue; }   /* okunamadı → bu hafta yazılmaz */
    const all = {}; for (const s of new Set([...Object.keys(S), ...Object.keys(old?.d || {})])) all[s] = m15Merge(old ? m15Unpack(old, s) : [], S[s] || []);
    if (await rtPut(ptr.hist, { [`m15_${w}.json`]: { content: JSON.stringify({ ts: Date.now(), ...m15Pack(all) }) } })) yaz.push(w); }
  const P2 = await gistGet("eagle_ptr.json", {}); if (P2 === READ_FAILED) return M15;
  const hepsi = [...new Set([...(P2.m15w || []), ...yaz])].sort(), sil = hepsi.slice(0, -26);
  if (sil.length) await rtPut(ptr.hist, Object.fromEntries(sil.map(w => [`m15_${w}.json`, null])));
  P2.m15w = hepsi.slice(-26); await gistPut({ "eagle_ptr.json": { content: JSON.stringify(P2) } });
  console.log(`15 dk arşivi: ${yaz.length} hafta yazıldı${seed ? " (60 gün tohum)" : ""} · toplam ${P2.m15w.length} hafta`); return M15;
}
// 1G grafiği: 5 dk kapanış (Yahoo spark, 20'li toplu istek) · tarama evreni + endeksler · canlı dosyayla aynı anda (seansta 5 dk'da bir)
/* 📈 2026-12-11 kullanıcı "günlük grafikler 5 dk mumlardan oluşsun": 5 dk mum yalnız tarama evrenindeydi (206 hisse), öteki ~400 hissenin 1G grafiği 15 dk idi → canlı dosyadaki tüm hisseler (+0,7 sn, ölçüldü) */
async function m5Save(ptr) { const L = [...new Set([...ALLSYMS, ...syms, "XU100", ...EXTRA.filter(x => x !== "USDTRY")])], S = await fetchSpark(L, 6, "5m"), k = Object.keys(S); if (k.length < 100) return;
  const t0 = Math.floor(Math.min(...k.flatMap(s => S[s].t.slice(0, 1))) * 1000 / SLOT5) * SLOT5, d = {};
  for (const s of k) d[s] = [S[s].t.map(t => Math.round((t * 1000 - t0) / SLOT5)), S[s].c, S[s].pc];
  const id = await rtGist(ptr); if (id && await rtPut(id, { "m5.json": { content: JSON.stringify({ ts: Date.now(), t0, slot: SLOT5, d }) } })) console.log(`5 dk mum yazıldı: ${k.length}`); }

// ⚡ XU030 ÇOK KISA VADE (2026-12-01): 5 dk mumlarda RSI14 · Bollinger(20,2) konumu · EMA9/21 · son dönüş olayı (≤1 saat).
// Ölçüm (60 gün, 5 dk): RSI/Bollinger/EMA dönüşleri 15–60 dk ufukta üç dönemde tutarlı kazanç vermedi → BİLGİ, işlem sinyali değil.
function xiCore(R) {
  R = (R || []).filter(b => b.close > 0); if (R.length < 40) return null; const I = xiInd(R), j = I.n - 1, b = I.bb(j); let ev = null;
  for (let i = j; i > j - 12 && i > 30 && !ev; i--) for (const [k, f] of Object.entries(I.X)) { const d = f(i); if (d) { ev = { k, dir: d, ago: (j - i) * 5 }; break; } }
  let ew = null; try { const P = paCore(R), x = [...P.sat.map(z => ({ ...z, d: -1 })), ...P.al.map(z => ({ ...z, d: 1 }))].find(z => EWK.includes(z.k)); if (x) ew = { k: x.k, d: x.d, why: String(x.why || "").replace(/^Elliott /, "").replace(/ \(.*\)$/, "") }; } catch {}   // 🌊 motorun Elliott'u 5 dk mumlarda
  return { ew, t: R[j].ts, c: I.c[j], rsi: +(I.rsi[j] ?? 50).toFixed(1), bbp: b && b.u > b.l ? Math.round((I.c[j] - b.l) / (b.u - b.l) * 100) : null, tr: I.e9[j] > I.e21[j] ? 1 : -1, ev };
}
function xiStats(R) {
  R = (R || []).filter(b => b.close > 0); if (R.length < 500) return []; const I = xiInd(R), day = b => new Date(b.ts + 3 * 3600e3).toISOString().slice(0, 10), days = [...new Set(R.map(day))], t1 = days[Math.floor(days.length / 3)], t2 = days[Math.floor(days.length * 2 / 3)], out = [];
  for (const [k, f] of Object.entries(I.X)) for (const H of [6, 12]) { const P = [[], [], []], A = [];
    for (let i = 30; i < I.n - H; i++) { if (day(R[i]) !== day(R[i + H])) continue; const d = f(i); if (!d) continue; const r = d * (I.c[i + H] / I.c[i] - 1) * 100; A.push(r); P[day(R[i]) < t1 ? 0 : day(R[i]) < t2 ? 1 : 2].push(r); }
    const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; out.push({ k, dk: H * 5, n: A.length, hit: A.length ? Math.round(A.filter(x => x > 0).length / A.length * 100) : 0, av: +av(A).toFixed(3), ok: P.every(p => p.length && av(p) > 0) }); }
  return out;
}
const xiLine = (x, S) => !x ? "" : `⚡ ÇOK KISA VADE (5 dk, ~15 dk gecikmeli): RSI ${x.rsi} · Bollinger %${x.bbp ?? "?"} · EMA9/21 ${x.tr > 0 ? "yukarı" : "aşağı"}${x.ev ? ` · son dönüş: ${x.ev.k} ${x.ev.dir > 0 ? "↑" : "↓"} ${x.ev.ago ? x.ev.ago + " dk önce" : "şimdi"}` : " · son 1 saatte dönüş yok"}`
  + ` · Elliott (5 dk): ${x.ew ? `${x.ew.d > 0 ? "↑" : "↓"} ${x.ew.why}` : "formasyon yok"}` + (S && S.length ? `\n   ölçüm (60 gün): ${S.some(r => r.ok) ? "tutarlı kural: " + S.filter(r => r.ok).map(r => `${r.k} ${r.dk} dk %${r.hit}`).join(", ") : `isabet %${Math.min(...S.map(r => r.hit))}–${Math.max(...S.map(r => r.hit))} → kenar yok, işlem sinyali değil (bilgi)`}` : "");
// 🩺 SİSTEM SAĞLIĞI (ABD tarafından): son tarama / canlı fiyat / komut / gün sonu zamanları (st.health) → site kartı; seansta tarama 35 dk susarsa uyarı (2 saatte en çok 1)
const hMark = (st, k) => { if (st) { st.health = st.health || {}; st.health[k] = Date.now(); } };
// 📑 TEMEL VERİ + ALTIN BAĞI (2026-12-06, kullanıcı): F/K, PD/DD, piyasa değeri, 52 hafta en yüksek/düşük → TradingView açık tarama servisi (tüm BIST, tek istek),
// günde 1 kez gist eagle_fund.json. Altın hisseleri (TRALT/TRMET/TRENJ) için XAUTRY (ons altın × USD/TRY) ile son 120 işlem günü günlük getiri korelasyonu ve betası:
// "altın %1 düşünce hisse ortalama %b düşer" — basit doğrusal regresyon (ölçüm, öneri değil). Uygulama grafik altında gösterir.
const GOLDS = ["TRALT", "TRMET", "TRENJ"];
async function goldLink() {
  const [g, u] = await Promise.all([fetchRange("XAU", "1d", "1y").catch(() => []), fetchRange("TRY=X", "1d", "1y").catch(() => [])]);
  const day = ts => istDay(ts), U = new Map(u.map(r => [day(r.ts), r.close])), X = new Map(g.filter(r => U.has(day(r.ts))).map(r => [day(r.ts), r.close * U.get(day(r.ts))]));
  const out = {};
  for (const sym of GOLDS) { try { const d = await fetchDaily(sym), P = d.filter(r => X.has(day(r.ts))).slice(-121); if (P.length < 60) continue;
    const a = [], b = []; for (let i = 1; i < P.length; i++) { a.push(X.get(day(P[i].ts)) / X.get(day(P[i - 1].ts)) - 1); b.push(P[i].close / P[i - 1].close - 1); }
    const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n; let cv = 0, va = 0, vb = 0;
    for (let i = 0; i < n; i++) { cv += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; }
    out[sym] = { r: +(cv / Math.sqrt(va * vb)).toFixed(2), b: +(cv / va).toFixed(2), n, x1: +((X.get(day(P.at(-1).ts)) / X.get(day(P.at(-2).ts)) - 1) * 100).toFixed(2) }; } catch {} }
  return out;
}
/* 📉 2026-12-06: TR 2 yıllık tahvil faizi geçmişi (ana sayfa kartı) — CNBC açık grafik verisi: 5Y haftalık + 1Y günlük birleşik. Yahoo'da yok, TradingView pencere aracı göstermiyor. */
async function tbHist() { try { const g = async r => ((await (await fetch(`https://ts-api.cnbc.com/harmony/app/charts/${r}.json?symbol=TR2Y`, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) })).json())?.barData?.priceBars || []).map(b => [Math.round(b.tradeTimeinMills / 1000), +(+b.close).toFixed(2)]).filter(x => x[0] > 0 && x[1] > 0);
    const [w, d] = await Promise.all([g("5Y"), g("1Y")]), d0 = d.length ? d[0][0] : Infinity, A = [...w.filter(x => x[0] < d0), ...d].sort((a, b) => a[0] - b[0]);
    return A.length > 50 ? { t: A.map(x => x[0]), c: A.map(x => x[1]) } : null; } catch (e) { console.error("Tahvil geçmişi:", e.message); return null; } }
async function fundRefresh(force = false) {
  try { const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
    if (!force) { const cur = await gistGet("eagle_fund.json", null); if (cur && cur !== READ_FAILED && cur.day === today) return false; }
    const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ columns: ["name", "market_cap_basic", "price_earnings_ttm", "price_book_fq", "price_52_week_high", "price_52_week_low"], filter: [{ left: "type", operation: "equal", right: "stock" }], range: [0, 2000] }) }).then(x => x.json());
    const f = {}; for (const x of r?.data || []) { const [s, mc, pe, pb, h52, l52] = x.d; f[s] = [mc ? Math.round(mc / 1e6) : null, pe != null ? +pe.toFixed(2) : null, pb != null ? +pb.toFixed(2) : null, h52, l52]; }
    if (Object.keys(f).length < 300) return false;
    await gistPut({ "eagle_fund.json": { content: JSON.stringify({ day: today, ts: Date.now(), kaynak: "TradingView (piyasa değeri mn TL, F/K, PD/DD, 52H yüksek, 52H düşük)", f, g: await goldLink(), tb: await tbHist() }) } });
    console.log(`Temel veri: ${Object.keys(f).length} hisse`); return true; } catch (e) { console.error("Temel veri:", e.message); return false; }
}
async function silentCheck(st) { const h = st?.health || {}, now = Date.now(); if (!isTradingHours() || !h.scan || now - h.scan < 35 * 6e4 || (st.silentAt && now - st.silentAt < 2 * 3600e3)) return false;
  st.silentAt = now; await sendTG(`🩺 SİSTEM UYARISI · ${fmtTime()}\nSon tarama ${Math.round((now - h.scan) / 6e4)} dk önce — tarama döngüsü durmuş olabilir (GitHub Actions). Canlı fiyat ve komutlar çalışıyor; zincir kendini yeniden başlatmayı dener.`); return true; }
// Telegram bot kullanıcı adı (uygulamadaki tek dokunuş bağlantısı t.me/<bot>?start=... için) — günde bir
async function tgUser(st) { if (st?.botUser && st.botUserD === istDayOf(Date.now())) return st.botUser; try { const j = await (await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getMe`, { signal: AbortSignal.timeout(10000) })).json(); if (j?.result?.username && st) { st.botUser = j.result.username; st.botUserD = istDayOf(Date.now()); } } catch {} return st?.botUser || null; }
// BIST 100 bileşenleri (uygulama ana sayfası) — Borsa MCP; alınamazsa eski liste kalır
async function xu100List(st) { if (st?.xu100?.src === "tv" && Date.now() - st.xu100.d < 6 * 864e5) return st.xu100.list;
  try { const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ columns: ["name"], symbols: { symbolset: ["SYML:BIST;XU100"] }, range: [0, 200] }), signal: AbortSignal.timeout(15000) }).then(x => x.json());
    const L = [...new Set((r?.data || []).map(x => String(x.s || "").split(":")[1]).filter(x => /^[A-Z0-9]{3,6}$/.test(x)))].sort(); /* açık kaynak: TradingView endeks bileşenleri */
    if (L.length >= 95 && L.length <= 105) { if (st) st.xu100 = { d: Date.now(), list: L, src: "tv" }; return L; } } catch (e) { console.error("XU100 (TradingView):", e.message); }
  try { const r = await mcpCall("get_index_data", { code: "XU100", market: "bist", include_components: true }); const t = typeof r === "string" ? r : JSON.stringify(r || ""), i = t.toLowerCase().indexOf("component"), A = new Set(ALLSYMS);
    const L = [...new Set((t.slice(Math.max(0, i)).match(/\b[A-Z][A-Z0-9]{3,5}\b/g) || []).filter(x => A.has(x)))].sort(); if (L.length >= 90 && st) st.xu100 = { d: Date.now(), list: L.slice(0, 110) }; } catch (e) { console.error("XU100 listesi:", e.message); }
  return st?.xu100?.list || null; }
// 🗂 BİLDİRİM KUYRUĞU (2026-12-03, kullanıcı: "otomatik bildirimler 90 dk'da bir gelsin"): acil olmayan anlık mesajlar (yeni AL, takip tetiği,
// endeks dönüşü, VİOP endeks önerisi, MA20 limit, AI TRADER işlemleri) kuyruğa girer; 90 dk'lık raporla TEK Telegram mesajı + TEK telefon bildirimi.
// ANINDA kalanlar (para doğrudan risk altında): /alarm fiyat alarmları, portföy stop/sert düşüş, VİOP/varant pozisyon uyarıları; gün sonu özeti.
async function flushQ(st) { const q = st?.pendQ || []; if (!q.length) return 0; st.pendQ = [];
  await sendTG(`🗂 SON 90 DK — ${q.length} bildirim · ${fmtTime()}\n\n` + q.map(x => x.text).join("\n\n— — —\n\n"));
  await pushAll(st, "🗂 90 dk özeti", q.map(x => x.title).join(" · "), "ozet90"); return q.length; }
// 📑 VİOP / VARANT POZİSYONLARI (2026-11-30): /vadeli · /varant. Değer dayanak hisse fiyatından (vadeli: spot ≈ vadeli − baz; varant: Black-Scholes, oynaklık = dayanağın 20 g geçmiş oynaklığı, faiz /faiz).
const posKeys = st => [...new Set([...Object.values(st.fut || {}), ...Object.values(st.war || {})].map(x => x.sym))];
// ⚡ ANLIK UYARILAR (2026-11-29, canlı fiyatla 5 dk'da bir): /alarm fiyat alarmları (tek seferlik) + PORTFÖYÜM'ün yalnız FİYATA bağlı
// ölçülmüş uyarıları (girişin %8 altı stop · gün ≤ −%4). Diğer uyarılar (RSI uyumsuzluk, Elliott, 200 HMA) 15 dk'lık taramada kalır.
function ixKarne(d) { if (!d || d.length < 300) return null; const A = [], S = [], f = (a, k) => a.length ? { n: a.length, h: Math.round(a.filter(r => k * r > 0).length / a.length * 100), o: +(a.reduce((p, q) => p + q, 0) / a.length).toFixed(2) } : { n: 0, h: null, o: null };
  for (let i = 250; i < d.length - 10; i++) { const w = d.slice(i - 250, i + 1), k = getSignals(enrichData(w), getHigherTrend(w), w); if (!k) continue; const r = (d[i + 10].close / d[i].close - 1) * 100; if (k.final === "AL") A.push(r); else if (k.final === "SAT") S.push(r); }
  const w = d.slice(-251), k = getSignals(enrichData(w), getHigherTrend(w), w); return { sig: k?.final || "NÖTR", conf: k?.confidence || 0, al: f(A, 1), sat: f(S, -1), gun: d.length - 260 }; }
/* 🕐 15 dk mumları İstanbul saatine göre saatlik muma toplar (TradingView BIST gibi saat başı: 10:00, 11:00 … 17:00 → günde 8 mum).
   Açılış seansı (09:4x) 10:00 mumuna, kapanış seansı (18:00–18:10) 17:00 mumuna katılır. Açılış = saatin ilk mumu, kapanış = son mumu. */
export function saatlik(R) { const M = new Map();
  for (const b of [...(R || [])].filter(b => b && b.close > 0).sort((x, y) => x.ts - y.ts)) { const ist = b.ts + 3 * 3600e3, g0 = Math.floor(ist / 864e5) * 864e5, sa = Math.min(17, Math.max(10, Math.floor((ist - g0) / 3600e3))), k = g0 + sa * 3600e3 - 3 * 3600e3, x = M.get(k), hi = b.high > 0 ? b.high : b.close, lo = b.low > 0 ? b.low : b.close;
    if (!x) M.set(k, { ts: k, open: b.open > 0 ? b.open : b.close, high: hi, low: lo, close: b.close }); else { x.high = Math.max(x.high, hi); x.low = Math.min(x.low, lo); x.close = b.close; } }
  return [...M.values()]; }
async function histSave() {
  if (!GIST_TOKEN || !GIST_ID) return false; let ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return false;
  const H = { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, files = {}, list = [...new Set([...ALLSYMS, ...syms, "XU100", ...EXTRA])];
  const pk = a0 => { const a = a0.filter(r => r.close > 0); return { t: a.map(r => Math.round(r.ts / 1000)), c: a.map(r => r.close) }; };   /* 2 haneye yuvarlanıp 0 olan çok eski fiyatlar atılır */
  // 🧠 HAFIZA (2026-11-30): geçmiş her gün baştan çekilmez — kayıtlı h_<SYM>.json okunur, yalnız son 1 ay günlük / 3 ay haftalık / 6 ay aylık
  // çekilip birleştirilir (aynı gün/hafta/ay yenisiyle değişir). Kayıt yoksa veya 10 günden eskiyse tam çekim. Çekim başarısızsa eski veri korunur.
  const OWN = process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte", old = {}, mk = (o, k) => o?.[k]?.t ? o[k].t.map((t, i) => ({ ts: t * 1000, close: o[k].c[i], open: o[k].o?.[i], high: o[k].h?.[i], low: o[k].l?.[i], volume: o[k].v?.[i] })) : [];
  const mrg = (a, b, key) => { const M = new Map(a.map(r => [key(r.ts), r])); for (const r of b) if (r.close > 0) M.set(key(r.ts), r); return [...M.values()].sort((x, y) => x.ts - y.ts); };
  const dK = ts => istDayOf(ts), mK = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 7);
  if (ptr.hist) for (let i = 0; i < list.length; i += 16) await Promise.all(list.slice(i, i + 16).map(async s => { try { const r = await fetch(`https://gist.githubusercontent.com/${OWN}/${ptr.hist}/raw/h_${s}.json?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }); if (r.ok) old[s] = await r.json(); } catch {} }));
  /* 🕐 SAATLİK GRAFİK (2026-12-10, kullanıcı "1 haftalık grafikler … 1 saatlik mumlarla detaylandır" + "hassas onay: … saatlik veri, ek çekim yok"):
     h = son 92 gün saatlik mum. Yahoo'ya EK istek yok: her gün zaten çekilen 15 dk mumlardan (fetchIntra) toplanır; ilk kez (dosyada hb yoksa)
     15 dk haftalık arşivinden (m15_<hafta>.json, bot kendi yazdı) BİR KEZ doldurulur. Arşiv okunamazsa hb yazılmaz → ertesi gün yeniden dener. */
  const A15 = {}; let hbOk = false;
  if (ptr.hist && (ptr.m15w || []).length && list.some(s => old[s] && !old[s].hb)) for (const w of ptr.m15w.slice(-14)) { try { const r = await fetch(`https://gist.githubusercontent.com/${OWN}/${ptr.hist}/raw/m15_${w}.json?t=${Date.now()}`, { signal: AbortSignal.timeout(60000) }); if (!r.ok) continue; const o = await r.json(); hbOk = true; for (const s of Object.keys(o.d || {})) if (!old[s]?.hb) (A15[s] = A15[s] || []).push(...m15Unpack(o, s)); } catch {} }
  const pkO = a => { const r2 = x => Math.round(x * 100) / 100; return { t: a.map(r => Math.round(r.ts / 1000)), o: a.map(r => r2(r.open)), h: a.map(r => r2(r.high)), l: a.map(r => r2(r.low)), c: a.map(r => r2(r.close)) }; };
  const B5 = { n: 0 };   /* 📅 5Y günlük (2026-12-10 kullanıcı): 5 yıllık günlük kapanış bir kez çekilir, turda en çok 150 hisse (bot yavaşlamasın), sonra günlük veriyle birleşir */
  let inc = 0; const IXK = {}; for (const s of ["XU100", "XU030", "XTUMY"]) { try { IXK[s] = ixKarne(await fetchDaily(s)); } catch {} }
  for (let i = 0; i < list.length; i += CONC) await Promise.all(list.slice(i, i + CONC).map(async s => {
    const o = old[s]; let fresh = o?.d?.t?.length > 30 && o?.m?.t?.length > 0 && Date.now() - (o.ts || 0) < 10 * 864e5 && (o.sv === 1 || !BOLX[s]); if (fresh) inc++;   /* sv: yalnız bolunme.json hisseleri (CCOLA) bir kez tam çekilir; diğerleri tazelemeye devam (2026-12-08 kullanıcı: tüm dosyaları baştan çekme) */
    const dw = a => { const x = dedupWeeks(a); if (a.sp) x.sp = a.sp; return x; };
    let [d, w, m, q] = await Promise.all(fresh ? [fetchRange(s, "1d", "1mo").catch(() => []), fetchRange(s, "1wk", "3mo").then(dw).catch(() => []), fetchRange(s, "1mo", "6mo").catch(() => []), fetchIntra(s).catch(() => [])]
      : [fetchDaily(s).catch(() => []), fetchWeekly(s).catch(() => []), fetchMonthlyMax(s).catch(() => []), fetchIntra(s).catch(() => [])]);
    if (fresh && (d.sp || w.sp || m.sp)) { fresh = false; [d, w, m] = await Promise.all([fetchDaily(s).catch(() => []), fetchWeekly(s).catch(() => []), fetchMonthlyMax(s).catch(() => [])]); }   /* yeni bölünme: kayıtlı eski fiyatlar düzeltilmemiş → tam çekim */
    if (fresh) { d = mrg(mk(o, "d"), d, dK); w = dedupWeeks(mrg(mk(o, "w"), w, weekKey)).slice(-261); m = mrg(mk(o, "m"), m, mK); if (!q.length) q = mk(o, "i"); }
    if (d.length < 5 && m.length < 5) return;
    let pa = null; try { const P = paCore(d), sl = x => ({ k: x.k, why: x.why, m: x.m }); pa = { al: P.al.map(sl), sat: P.sat.map(sl), warn: P.warn.map(x => ({ k: x.k, t: x.t })) }; } catch {}   // 🌊 motorun Elliott/formasyon sonucu → uygulama ELLIOTT kartı
    let d5 = mk(o, "d5"), d5f = false; if ((!o?.d5b || !fresh) && B5.n < 150) { B5.n++; const f = await fetchRange(s, "1d", "5y").catch(() => []); if (f.length > 30) { d5 = f; d5f = true; } }
    d5 = mrg(d5, d, dK).filter(r => r.ts >= Date.now() - 1830 * 864e5);
    const hh = mrg(mk(o, "h"), saatlik([...(A15[s] || []), ...q.filter(r => r.open > 0)]), t => t).filter(r => r.ts >= Date.now() - 92 * 864e5);
    const b = d.slice(-260); files["h_" + s + ".json"] = { content: JSON.stringify({ ts: Date.now(), sv: 1, pa, ix: IXK[s] || undefined, vf: VIOPSET.has(s) || s === "XU030" ? viopCode(s) : undefined, dv: (() => { try { const f = divFlags(d); return { r: f.pdiv ? 1 : f.ndiv ? -1 : 0, m: f.pdivM ? 1 : f.ndivM ? -1 : 0 }; } catch { return null; } })(), d: { t: b.map(r => Math.round(r.ts / 1000)), o: b.map(r => r.open), h: b.map(r => r.high), l: b.map(r => r.low), c: b.map(r => r.close), v: b.map(r => r.volume || 0) }, w: pk(w), m: pk(m), i: pk(q), h: hh.length ? pkO(hh) : undefined, hb: o?.hb || hbOk ? 1 : undefined, d5: d5.length > 300 ? pk(d5) : undefined, d5b: (o?.d5b && fresh) || d5f ? 1 : undefined }) }; }));
  // 📊 TARAMA EVRENİ (2026-12-01, kullanıcı kuralı): son 20 gün ortalama işlem hacmine (TL) göre ilk 200 · fon krizi hisseleri hariç (excluded.json; GESAN/EUPWR istisna) · haftada bir
  try { const EX = new Set([...EXCL.list.filter(x => !EXCL.istisna.includes(x)), ...(EXCL.kalici || [])]), V = [];
    for (const [n, f] of Object.entries(files)) { const s = n.slice(2, -5); if (EX.has(s) || EXTRA.includes(s) || /^(XU|ALTIN$|OPT)/.test(s)) continue; const d = JSON.parse(f.content).d, k = d?.c?.length || 0; if (k < 25) continue; let t = 0; for (let i = k - 20; i < k; i++) t += d.c[i] * (d.v[i] || 0); V.push([s, t / 20]); }
    const cur = await gistGet("eagle_uni.json", null);
    if (V.length >= 250 && cur !== READ_FAILED && (!cur?.d || Date.now() - cur.d > 6 * 864e5)) { const list = V.sort((a, b) => b[1] - a[1]).slice(0, 200).map(x => x[0]);
      await gistPut({ "eagle_uni.json": { content: JSON.stringify({ d: Date.now(), kural: "20g ort. işlem hacmi ilk 200, fon krizi hariç (GESAN/EUPWR istisna)", list }) } }); console.log(`Tarama evreni tazelendi: ${list.length} hisse (hacim esaslı)`);
      // 🗄️ EVREN ARŞİVİ (2026-12-06): haftanın ilk 200'ü tarihli saklanır → ileride ölçümler o günün GERÇEK evreniyle (borsadan çıkanlar dahil) yapılır.
      // Okunamazsa (READ_FAILED) YAZILMAZ: arşiv asla boş sanılıp ezilmez. Geçen haftanın listesinde olup bu hafta verisi gelmeyen hisse "cikan"a yazılır.
      const ar = await gistGet("eagle_uni_hist.json", null);
      if (ar !== READ_FAILED) { const A = ar && ar.w ? ar : { w: {}, cikan: {} }, gun = new Date().toISOString().slice(0, 10), son = Object.keys(A.w).sort().at(-1), var_ = new Set(Object.keys(files).map(n => n.slice(2, -5)));   /* verisi hiç gelmeyen = çıkan (hariç listesine alınan sayılmaz) */ A.cikan = A.cikan || {};
        for (const x of (son ? A.w[son] : [])) if (!var_.has(x) && !A.cikan[x]) A.cikan[x] = gun;
        A.w[gun] = list; await gistPut({ "eagle_uni_hist.json": { content: JSON.stringify(A) } }); } } } catch (e) { console.error("Evren:", e.message); }
  const names = Object.keys(files); if (names.length < 100) { console.log(`⚠ Grafik verisi: yalnız ${names.length} hisse — yazılmadı.`); return false; }
  if (!ptr.hist) { const r = await fetch("https://api.github.com/gists", { method: "POST", headers: H, signal: AbortSignal.timeout(60000), body: JSON.stringify({ public: false, description: "EAGLE EYE — hisse başına grafik verisi", files: { "_oku.txt": { content: "EAGLE EYE: h_<SEMBOL>.json = günlük 260 + haftalık 5y + aylık tüm zamanlar + 15 dk son 5 seans" } } }) });
    if (!r.ok) { console.error("Grafik gist'i oluşturulamadı: HTTP " + r.status); return false; } ptr = { ...ptr, hist: (await r.json()).id }; await gistPut({ "eagle_ptr.json": { content: JSON.stringify(ptr) } }); }
  let ok = 0; for (let i = 0; i < names.length; i += 80) { const part = Object.fromEntries(names.slice(i, i + 80).map(n => [n, files[n]]));
    const r = await fetch("https://api.github.com/gists/" + ptr.hist, { method: "PATCH", headers: H, signal: AbortSignal.timeout(60000), body: JSON.stringify({ files: part }) }); if (r.ok) ok += Object.keys(part).length; else console.error("Grafik gist'i yazılamadı: HTTP " + r.status); }
  console.log(`Grafik verisi yazıldı: ${ok}/${names.length} hisse (${inc} hisse hafızadan + son günler, kalanı tam çekim)`); return ok > 0;
}

// ---------- Performans analitiği (beklenti / drawdown / Sharpe) ----------
/* 🎯 GÜVEN KALİBRASYONU (2026-12-10, ABD S3; kullanıcı "bunları da yap"): puan dilimi → gerçekleşen isabet (R > 0 oranı) ve ortalama R.
   Bilgi satırı, kararı değiştirmez. 20 sonuç birikmeden gösterilmez (null). Dilimler: <70 · 70–85 · ≥85. */
const grokLine = (sym, g) => `🐦 Grok/X (${sym}): ${g.label} (${g.score >= 0 ? "+" : ""}${g.score})${g.posts != null ? ` · ${g.posts} X gönderisi okundu` : ""}\n${g.ozet}${g.uyari ? "\n⚠ " + g.uyari : ""}`;
// GÜNLÜK AI YORUM (günde 1). Grok sonucu ARTIK MESAJDA AYRI SATIR. Eskiden: (a) GEMINI anahtarı yoksa Grok hiç çağrılmıyordu,
// (b) Grok yalnız Gemini'nin girdisiydi → Gemini başarısızsa parası ödenen Grok sonucu çöpe gidiyordu, (c) hatalar hiç görünmüyordu.
// Dönüş: Telegram mesaj metni | null.
async function aiDaily(st, signals, bearRegime) {
  if (!(geminiEnabled() || grokEnabled()) || st.lastLlmDay === st.dayKey) return null;
  st.lastLlmDay = st.dayKey;   // başarısız olsa da bugün tekrar deneme (Grok+Gemini en fazla 1/gün)
  const top = signals.filter(s => s.signal === "AL").slice(0, 5);
  let g = null, gLine = "";
  if (grokEnabled() && top[0]) {
    g = await grokXSentiment(top[0].sym);
    gLine = g ? grokLine(top[0].sym, g) : `🐦 Grok/X (${top[0].sym}): alınamadı — ${grokLastError() || "bilinmeyen hata"} (/aitest ile kontrol et)`;
  }
  let advice = null;
  if (geminiEnabled()) {
    const ctx = `Borsa İstanbul AI TRADER günlük durum. Kısa (en çok 5 cümle), Türkçe, nesnel yorum yap: öne çıkanlar, riskler, rejim.\n`
      + `Rejim: ${bearRegime ? "DÜŞÜŞ (savunma)" : "NORMAL"}.\n`
      + `Açık pozisyonlar: ${Object.entries(st.pos).map(([s, p]) => `${s} ${p.lot}@${p.entry}`).join(", ") || "yok"}.\n`
      + `En güçlü AL adayları: ${top.map(s => `${s.sym}(puan ${s.confidence}/100, R:R ${s.rr || "?"}${s.analyst ? ", analist " + s.analyst : ""})`).join(", ") || "yok"}.\n`
      + `Kurulum performansı: ${Object.entries(setupStats(st.trades)).map(([k, v]) => `${k} ${v.w}/${v.n}`).join(", ") || "veri yok"}.`
      + (g ? `\nX (Twitter) duyarlılığı — Grok, ${top[0].sym}: ${g.label} (${g.score}) — ${g.ozet}${g.uyari ? " · uyarı: " + g.uyari : ""}` : "");
    advice = await geminiAdvise(ctx);
  }
  const parts = [];
  if (advice) parts.push(advice); else if (geminiEnabled()) parts.push("Gemini yorumu alınamadı (/aitest ile kontrol et).");
  if (gLine) parts.push(gLine);
  if (!advice && !gLine) return null;   // Gemini kapalı/başarısız + Grok çağrılmadı (AL adayı yok) → mesaj yok
  const tag = [advice && "Gemini", g && "Grok"].filter(Boolean).join("+");
  return `🦾 GÜNLÜK AI YORUM${tag ? ` (${tag})` : ""}\n` + parts.join("\n\n") + "\n\n⚠ Yalnız yorum — AI TRADER kararlarına girmez.";
}

// ---------- Telegram komutları (/durum /pozisyonlar) ----------
function buildStatus(st) {
  const priceOf = p => p.last || p.entry;
  const eq = st.cash + Object.entries(st.pos).reduce((a, [, p]) => a + p.lot * priceOf(p), 0);
  const portRet = (eq - st.start) / st.start * 100;
  const lines = Object.entries(st.pos).map(([s, p]) => {
    const cur = priceOf(p), pr = (cur - p.entry) / p.entry * 100;
    return `• ${s} ${p.lot} lot · ${p.entry}₺→${cur}₺ · K/Z ${pr >= 0 ? "+" : ""}${pr.toFixed(1)}%`;
  });
  let m = `📊 AI TRADER — DURUM (anlık)\n${fmtTime()}\n`;
  m += `\n💼 Değer: ${Math.round(eq).toLocaleString("tr-TR")}₺ · Nakit: ${Math.round(st.cash).toLocaleString("tr-TR")}₺`;
  m += `\n📈 Toplam getiri: ${portRet >= 0 ? "+" : ""}${portRet.toFixed(2)}%`;
  m += `\n\n📌 Açık pozisyonlar (${lines.length}/5):\n` + (lines.join("\n") || "yok");
  const io = istekOzet(); if (io) m += `\n\n${istekSatir(io)}`;
  return m;
}
// 📋 İSTEK UYUMU CANLIDA (2026-12-08, ABD'den): istek defteri (repo .claude/istek/defter.jsonl) → /durum + site sağlık kartı. ✅ yalnız kullanıcının "#N tamam" mesajıyla.
export function istekOzet(txt) { try { const L = (txt ?? _rfs(new URL("../.claude/istek/defter.jsonl", import.meta.url), "utf8")).trim().split("\n").filter(Boolean).map(l => JSON.parse(l)), c = k => L.filter(x => (x.durum === "tamam" ? "teslim" : x.durum) === k).length;
  return { onay: c("onay"), teslim: c("teslim"), acik: c("acik") }; } catch { return null; } }
// 📲 TELEGRAM'DAN ONAY (2026-12-08, ABD önerisi 6): kullanıcının kendi sohbetinden "#N tamam" → st.istekOnay; yerelde istek.mjs onay-tg deftere işler (teslimden sonra olan)
import { onayMesaji } from "../tools/istek-lib.mjs";
import { nakitKarsi, nakitLine } from "./nakit.mjs";
import { z52Tick } from "./zirve52.mjs";
import { xuPanik } from "./swing.mjs";   /* 🌊 kademeli çıkış + XU100 panik (yalnız cfg bayrağıyla) */
export function istekTgOnay(st, raw, unix) { const ids = [...new Set([...String(raw || "").matchAll(/#(\d{1,4})\b/g)].map(m => +m[1]))].filter(n => onayMesaji(raw, n)); if (!ids.length || !st) return [];
  const t = new Date((unix || Date.now() / 1e3) * 1e3).toISOString(); st.istekOnay = [...(st.istekOnay || []), ...ids.map(id => ({ id, t, m: String(raw).slice(0, 120) }))].slice(-200); return ids; }
export const istekSatir = io => `📋 İstekler: ✅ ${io.onay} onaylı · 🟡 ${io.teslim} onayını bekliyor · ⏳ ${io.acik} yapılıyor`;
async function handleCommands(st, ctx = {}) {   // ctx: { signals, bearRegime } (o anki tarama)
  if (!TG_TOKEN || !TG_CHAT || !st) return;
  let updates = [];
  try {
    const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getUpdates?offset=${st.tgOffset || 0}&timeout=0`, { signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    updates = j.result || [];
  } catch { return; }
  if (!updates.length) return;
  let off = st.tgOffset || 0, replied = 0;
  setTgKomut(true); try {   /* 🔕 komut yanıtları her zaman Telegram'a */
  for (const u of updates) {
    off = u.update_id + 1;
    const raw = (u.message?.text || "").trim();
    const txt = (raw.toLowerCase().split(/\s+/)[0] || "").split("@")[0];   // yalnız komut kelimesi: "/karne 7", "/tara@EagleBot" de tanınır
    if (String(u.message?.chat?.id) !== String(TG_CHAT)) continue;
    { const on = istekTgOnay(st, raw, u.message?.date); if (on.length) { await sendTG(`✅ Onay kaydedildi: ${on.map(n => "#" + n).join(" ")}\nİstek defterine bilgisayarda işlenir (node tools/istek.mjs onay-tg).`); replied++; await sleep(300); continue; } }
    if (txt === "/durum" || txt === "/pozisyonlar") {
      await sendTG(buildStatus(st)); replied++; await sleep(300);
    } else if (txt === "/start") {
      await sendTG(buildStatus(st) + "\n\n" + HELP); replied++; await sleep(300);
    } else if (txt === "/performans" || txt === "/perf") {
      await sendTG(perfReport(st, await ideasLoad().catch(() => null))); replied++; await sleep(300);
    } else if (txt === "/aitest") {
      await sendTG("🔧 AI anahtarları test ediliyor…");
      const d = await llmDiag();
      await sendTG(`🔧 AI TEST\n• Gemini (${d.geminiModel}): ${d.gemini}\n• Grok (${d.grokModel}): ${d.grok}`); replied++; await sleep(300);
    } else if (txt === "/komutlar" || txt === "/help" || txt === "/yardim" || txt === "/yardım") {
      await sendTG(HELP); replied++; await sleep(300);
    } else if (txt === "/start" && /^\/start\s+fav_/i.test(raw)) {   // uygulamadaki tek dokunuş: t.me/<bot>?start=fav_THYAO_ASELS…
      const L = raw.split(/\s+/)[1].slice(4).toUpperCase().split("_").filter(x => ALLSYMS.includes(x)); st.favs = [...new Set(L)].slice(0, 20);
      await sendTG(st.favs.length ? `⭐ ${st.favs.length} favori takip uyarılarına eklendi: ${st.favs.join(", ")}` : "⭐ Favori bulunamadı."); replied++; await sleep(300);
    } else if (txt === "/lig") {
      const b = await ideasLoad(), V = b ? srcVerdict(b) : []; await sendTG(V.length ? "🏆 STRATEJİ LİGİ (son 90 gün, ort. R · %90 GA)\n" + V.map((x, i) => `${i + 1}. ${x.k.replace(/^(KV|EW):/, "")}: ${x.n} sonuç · R ${x.m} [${x.lo}…${x.hi}] → ${x.v}`).join("\n") : "🏆 Strateji ligi: karnede henüz sonuçlanmış fikir yok."); replied++; await sleep(300);
    } else if (txt === "/favoriler" || txt === "/favori") {   // uygulama ⭐ favorileri → takip uyarıları (uygulama: Favoriler → "Bota aktar")
      const L = raw.toUpperCase().split(/[\s,]+/).slice(1).map(x => x.replace(/[^A-Z0-9]/g, "")).filter(x => /^[A-Z][A-Z0-9]{2,5}$/.test(x) && ALLSYMS.includes(x));
      if (/^\/FAVORI(LER)?\s+SIL/i.test(raw)) { st.favs = []; await sendTG("⭐ Favoriler bottan silindi (takip listesi yalnız varsayılan)."); }
      else if (L.length) { st.favs = [...new Set(L)].slice(0, 20); await sendTG(`⭐ ${st.favs.length} favori takip uyarılarına eklendi: ${st.favs.join(", ")}\nSeansta sinyal değişince / tetik gelince bildirilir. Silmek: /favoriler sil`); }
      else await sendTG(`Kullanım: uygulamada Favoriler → "Bota aktar" (ya da /favoriler THYAO ASELS …)${st.favs?.length ? "\nŞu an: " + st.favs.join(", ") : ""}`);
      replied++; await sleep(300);
    } else if (txt === "/faiz") {
      const v = +String(raw.split(/\s+/)[1] || "").replace(",", ".").replace("%", ""); if (v > 0 && v < 200) { st.rf = v; await sendTG(`🏦 TL faizi %${v} kaydedildi (varant teorik değeri, hesaplayıcılar, vadeli baz notu).`); } else await sendTG(`Kullanım: /faiz 38  (yıllık %, TCMB politika faizi)${st.rf ? " · şu an %" + st.rf : " · henüz girilmedi"}`); replied++; await sleep(300);
    } else if (txt === "/vadeli") {   // /vadeli ekle F_THYAO1226 uzun 315 2 [çarpan] · /vadeli sil KOD · /vadeli
      const a = raw.trim().split(/\s+/).slice(1); st.fut = st.fut || {};
      if (/^ekle$/i.test(a[0] || "")) { const c = (a[1] || "").toUpperCase(), x = viopExp(c), side = /^(k|kisa|kısa|short|sat)/i.test(a[2] || "") ? -1 : 1, e = +String(a[3] || "").replace(",", "."), n = Math.max(1, +a[4] || 1), mult = +a[5] || (x?.sym === "XU030" ? 10 : 100);
        if (!x || !(e > 0)) await sendTG("Kullanım: /vadeli ekle F_THYAO1226 uzun 315 2  (yön: uzun|kısa · fiyat · adet · isteğe bağlı çarpan; varsayılan pay 100, endeks 10 — aracı kurumundaki sözleşme büyüklüğüyle kontrol et)");
        else { st.fut[c] = { sym: x.sym, side, e, n, mult, exp: x.exp, d: istDayOf(Date.now()) }; await sendTG(`📑 ${c} kaydedildi: ${side > 0 ? "uzun" : "kısa"} ${n} kontrat @ ${e} · çarpan ${mult} · vade ${x.exp}. Seansta 5 dk'da bir izlenir (dayanak −%5 / +%10, vadeye ≤3 gün, bilanço haftası).`); } }
      else if (/^sil$/i.test(a[0] || "")) { const c = (a[1] || "").toUpperCase(); if (st.fut[c]) { delete st.fut[c]; await sendTG(`📑 ${c} silindi.`); } else await sendTG("Kullanım: /vadeli sil KOD"); }
      else { const sy = Object.values(st.fut).map(f => f.sym), P = sy.length ? Object.fromEntries(Object.entries(await fetchSpark(sy).catch(() => ({}))).map(([k, v]) => [k, v.p])) : {}, L = posEval({ ...st, war: {} }, P);
        await sendTG(L.length ? `📑 VADELİ POZİSYONLAR · ${fmtTime()}\n` + L.map(x => x.line).join("\n") + "\n\nDeğer dayanak hisse fiyatından (vadeli ≈ spot + baz)." : "Vadeli pozisyon yok. Eklemek: /vadeli ekle F_THYAO1226 uzun 315 2"); }
      replied++; await sleep(300);
    } else if (txt === "/varant") {   // /varant ekle KOD DAYANAK alim|satim KULLANIM GG.AA.YYYY ORAN FİYAT [ADET] · /varant sil KOD · /varant
      const a = raw.trim().split(/\s+/).slice(1); st.war = st.war || {};
      if (/^ekle$/i.test(a[0] || "")) { const k = (a[1] || "").toUpperCase(), sym = (a[2] || "").toUpperCase(), call = !/^s/i.test(a[3] || ""), K = +String(a[4] || "").replace(",", "."), dm = String(a[5] || "").match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/), ratio = +String(a[6] || "").replace(",", "."), e = +String(a[7] || "").replace(",", "."), n = +a[8] || 0;
        if (!k || !sym || !(K > 0) || !dm || !(ratio > 0) || !(e > 0)) await sendTG("Kullanım: /varant ekle KOD DAYANAK alim|satim KULLANIM GG.AA.YYYY ORAN FİYAT [ADET]\nörn. /varant ekle THYAOV ThYAO alim 330 26.03.2027 0,1 1,25 1000");
        else { const d = await fetchDaily(sym).catch(() => []), v = hvNow(d); if (!v) await sendTG(`${sym} verisi alınamadı.`);
          else { st.war[k] = { sym, call, K, exp: `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`, ratio, e, n, v: +v.toFixed(3), d: istDayOf(Date.now()) }; const L = posEval({ ...st, fut: {}, war: { [k]: st.war[k] } }, { [sym]: d.at(-1).close });
            await sendTG(`🎟 ${k} kaydedildi.\n` + (L[0]?.line || "") + `\nOynaklık (20 g) %${(v * 100).toFixed(1)} · seansta 5 dk'da bir izlenir (+%50 / +%100 / −%50, vadeye ≤3 gün, bilanço haftası).`); } } }
      else if (/^sil$/i.test(a[0] || "")) { const k = (a[1] || "").toUpperCase(); if (st.war[k]) { delete st.war[k]; await sendTG(`🎟 ${k} silindi.`); } else await sendTG("Kullanım: /varant sil KOD"); }
      else { const sy = [...new Set(Object.values(st.war).map(w => w.sym))], P = sy.length ? Object.fromEntries(Object.entries(await fetchSpark(sy).catch(() => ({}))).map(([k, v]) => [k, v.p])) : {}, L = posEval({ ...st, fut: {} }, P);
        await sendTG(L.length ? `🎟 VARANTLAR · ${fmtTime()}\n` + L.map(x => x.line).join("\n") + "\n\nTeorik değer (Black-Scholes, dayanağın geçmiş oynaklığı); piyasa fiyatı ihraççı kotasyonuna göre farklı olabilir." : "Varant yok. Eklemek: /varant ekle KOD DAYANAK alim KULLANIM GG.AA.YYYY ORAN FİYAT"); }
      replied++; await sleep(300);
    } else if (txt === "/viop") {
      const a = await assetSig("XU030"), xi = xiCore(await fetchRange("XU030", "5m", "5d").catch(() => [])); await sendTG(`📈 VİOP · ${fmtTime()}\n` + (xi ? xiLine(xi, st.xiS?.rows) + "\n" : "") + (a ? assetLine(a) + `\nEndeks kontratı: ${viopCode("XU030")}${a.dir !== "NÖTR" && !a.stale ? ` → ${a.dir === "AL" ? "yükseliş: alış (uzun)" : "düşüş: satış (kısa)"}` : ""}` : "XU030 verisi alınamadı.") + `\n\n📑 Pay vadeli (Borsa İstanbul listesi) · aktif vadeler ${viopCodes("THYAO").map(x => x.slice(-4)).join(" · ")} · endeks ${viopCodes("XU030").map(x => x.slice(-4)).join(" · ")}\n${[...VIOPSET].join(", ")}\nKaldıraçlı · günlük teminat riski · motor endekste ayrıca ölçülmedi.`); replied++; await sleep(300);
    } else if (txt === "/metaller" || txt === "/altin" || txt === "/altın") {
      const L = []; for (const k of ["XAU", "XAG", "XPD"]) { const a = await assetSig(k); if (a) L.push(assetLine(a) + (await yahooHeadlines(k, 2)).map(h => `\n   📰 ${h.t}`).join("")); }
      await sendTG(`🥇 DEĞERLİ METALLER · ${fmtTime()} (ons, USD · teknik motor + Yahoo başlıkları)\n` + (L.join("\n") || "Veri alınamadı.")); replied++; await sleep(300);
    } else if (txt === "/karnem") {
      await sendTG(myKarne(st, await ideasLoad())); replied++; await sleep(300);
    } else if (txt === "/haftaozet" || txt === "/haftaözet") {
      await sendTG(weekReport(st, await ideasLoad())); replied++; await sleep(300);
    } else if (txt === "/karne") {
      const b = await ideasLoad(); await sendTG(b ? karneText(b, 30) + "\n\n" + karneText(b, 7) : "Karne okunamadı."); replied++; await sleep(300);
    } else if (txt === "/tara") {
      await sendTG(buildScanMsg(ctx.signals || [], 0, null, true)); replied++; await sleep(300);
    } else if (txt === "/alarm" || txt === "/alarmlar") {   // /alarm THYAO 320 · /alarm sil THYAO · /alarm (liste)
      const a = raw.trim().split(/\s+/).slice(1); st.alarms = st.alarms || {};
      if (a[0] && /^sil$/i.test(a[0])) { const sy = (a[1] || "").toUpperCase(); if (sy && st.alarms[sy]) { delete st.alarms[sy]; await sendTG(`🔕 ${sy} alarmları silindi.`); } else await sendTG("Kullanım: /alarm sil SEMBOL"); }
      else if (a[0] && a[1]) { const sy = a[0].toUpperCase().replace(/\.IS$/, ""), px = +String(a[1]).replace(",", ".");
        const cur = (await fetchSpark([sy]).catch(() => ({})))[sy]?.p;
        if (!(px > 0) || !(cur > 0)) await sendTG(`Alarm kurulamadı: ${!(px > 0) ? "fiyat geçersiz" : sy + " fiyatı alınamadı (sembolü kontrol et)"}.`);
        else { (st.alarms[sy] = st.alarms[sy] || []).push({ px, up: px > cur, d: new Date().toISOString().slice(0, 10) }); st.alarms[sy] = st.alarms[sy].slice(-5);
          await sendTG(`🔔 Alarm kuruldu: ${sy} ${px > cur ? "≥" : "≤"} ${px}₺ (şimdi ${cur}₺). Seansta 5 dk'da bir kontrol edilir; tetiklenince Telegram + telefon bildirimi, sonra silinir.`); } }
      else { const L = Object.entries(st.alarms).flatMap(([sy, arr]) => arr.map(x => `• ${sy} ${x.up ? "≥" : "≤"} ${x.px}₺`)); await sendTG(L.length ? "🔔 ALARMLAR\n" + L.join("\n") + "\n\nSilmek: /alarm sil SEMBOL" : "Alarm yok. Kurmak: /alarm THYAO 320"); }
      replied++; await sleep(300);
    } else if (txt === "/ekle") {
      const [, sy, pr, lt] = raw.split(/\s+/), sym = (sy || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), e = parseFloat(String(pr || "").replace(",", ".")), lot = lt ? parseInt(lt, 10) : null;
      if (!sym || !(e > 0)) await sendTG("Kullanım: /ekle SEMBOL FİYAT [LOT]  (örn. /ekle THYAO 314 100)");
      else { st.my = st.my || {}; st.my[sym] = { e, lot: lot > 0 ? lot : null, d: istDayOf(Date.now()) }; await sendTG(`💼 ${sym} portföyüne eklendi @${e}₺${lot > 0 ? ` · ${lot} lot` : ""}. Çıkış uyarıları seansta anında, özeti gün sonunda gelir.\n\n` + await myMsg(st, ctx.signals || [])); }
      replied++; await sleep(300);
    } else if (txt === "/cikar" || txt === "/çıkar" || txt === "/çikar") {
      const sym = (raw.split(/\s+/)[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!sym || !st.my?.[sym]) await sendTG(`Kullanım: /cikar SEMBOL${st.my && Object.keys(st.my).length ? ` · portföyde: ${Object.keys(st.my).join(", ")}` : " · portföy boş"}`);
      else { const m = st.my[sym], gx = +String(raw.split(/\s+/)[2] || "").replace(",", "."), x = gx > 0 ? gx : (await fetchSpark([sym]).catch(() => ({})))[sym]?.p;
        if (m.e > 0 && x > 0) { const r = +((x / m.e - 1) * 100).toFixed(2); st.myLog = [...(st.myLog || []), { sym, e: m.e, x, d0: m.d || "", d1: new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), r }].slice(-300);
          await sendTG(`💼 ${sym} portföyünden çıkarıldı · giriş ${m.e}₺ → çıkış ${x}₺ (${pct(r)})${gx > 0 ? "" : " [çıkış = son fiyat; kendi fiyatın için: /cikar " + sym + " FİYAT]"} · /karnem'e işlendi.`); }
        else await sendTG(`💼 ${sym} portföyünden çıkarıldı${m.e > 0 ? " (çıkış fiyatı alınamadı → karneme işlenmedi)" : ""}.`);
        delete st.my[sym]; }
      replied++; await sleep(300);
    } else if (txt === "/portfoyum" || txt === "/portföyüm" || txt === "/portfoy") {
      await sendTG(await myMsg(st, ctx.signals || [])); replied++; await sleep(300);
    } else if (txt === "/push" || txt === "/bildirim") {   // ABD tarafıyla aynı ad: /bildirim
      const arg = raw.slice(raw.indexOf(" ") + 1).trim();
      if (/^(sil|kapat)$/i.test(arg)) { st.push = []; await sendTG("📲 Telefon bildirimleri kapatıldı (tüm cihazlar)."); }
      else if (!vapidKeys()) await sendTG("📲 Telefon bildirimi için GitHub Secret 'VAPID_PRIVATE' eksik. Eklenince tekrar dene.");
      else { const sub = parseSub(arg);
        if (!sub) await sendTG("📲 Abonelik kodu okunamadı. Uygulamada 📬 → '🔔 Bildirim ayarları' → 'Telefon bildirimlerini aç' düğmesine bas, kopyalanan metni (/bildirim …) olduğu gibi buraya yapıştır.");
        else { st.push = [...(st.push || []).filter(x => x.endpoint !== sub.endpoint), sub].slice(-5); const r = await sendPush(sub, { title: "✅ EAGLE EYE bildirimleri açık", body: "Yeni AL, portföy uyarısı ve gün sonu özeti bu telefona da gelecek.", tag: "test", url: "./" });
          await sendTG(r === "ok" ? `📲 Telefon bildirimleri açıldı (${st.push.length} cihaz). Telefona deneme bildirimi gönderildi.` : "📲 Abonelik kaydedildi ama deneme bildirimi gönderilemedi — uygulamayı ana ekrandan açıp tekrar dene."); } }
      replied++; await sleep(300);
    } else if (txt === "/temalar" || txt === "/tema") {
      await sendTG(themesMsg(await shortTermC())); replied++; await sleep(300);
    } else if (txt === "/piyasa") {
      const k = await shortTermC(); await sendTG(`📊 PİYASA · ${fmtTime()}\n\n` + (moversLine(k) || "Veri alınamadı.") + "\n\n" + (themeLine(k) || "")); replied++; await sleep(300);
    } else if (txt === "/takvim") {
      const C = await calendarBuild(st); await sendTG(`📅 TAKVİM (30 gün) · ${fmtTime()}\n` + (C.length ? C.map(e => `${e.d.slice(8, 10)}.${e.d.slice(5, 7)} ${e.c === "US" ? "🇺🇸" : "🇹🇷"} ${e.t}${e.prev != null && e.prev !== "" ? ` (önceki ${e.prev})` : ""}`).join("\n") : "Kayıt yok.")); replied++; await sleep(300);
    } else if (txt === "/model") {
      await sendTG(await modelStatus(st)); replied++; await sleep(300);
    } else if (txt === "/takip") {
      await sendTG(await watchMsg(ctx.signals || [], !!ctx.bearRegime, st)); replied++; await sleep(300);
    } else if (txt === "/endeks") {   // ABD (2026-12-07): XU100 + XU030 tek mesaj · yön, ortalamalar, rejim
      const L = [];
      for (const x of ["XU100", "XU030"]) { const d = (await fetchDaily(x).catch(() => [])).filter(b => b.close > 0), c = d.map(b => b.close), n = c.length; if (n < 22) { L.push(`${x}: veri yok`); continue; }
        const ma = k => n >= k ? c.slice(-k).reduce((a, b) => a + b, 0) / k : null, m50 = ma(50), m200 = ma(200), v = c[n - 1], ch = k => (v / c[n - 1 - k] - 1) * 100;
        L.push(`🏛 ${x} ${v.toLocaleString("tr-TR", { maximumFractionDigits: 0 })}\ngün ${pct(ch(1))} · hafta ${pct(ch(5))} · ay ${pct(ch(21))}\nMA50 ${m50 ? pct((v / m50 - 1) * 100) : "–"} · MA200 ${m200 ? pct((v / m200 - 1) * 100) : "–"} · ${m200 ? (v < m200 ? "🐻 düşüş rejimi" : "yükseliş rejimi") : ""}`); }
      await sendTG(`📈 ENDEKSLER · ${fmtTime()}\n\n` + L.join("\n\n"));
    } else if (txt.startsWith("/kural")) {   // 🏷 etiket kuralları: /kural · /kural KOD kapat|ac
      const [, kod, ne] = raw.split(/\s+/), K = etiketKarne(st.trades, st.pos); st.ruleOn = st.ruleOn || [];
      const _bk = bayrakKomut(st, BAYR, kod, ne); if (_bk) await sendTG(_bk);   /* 🚦 canlı bayrak kuralları (bot/kural.mjs) */
      if (kod && ETIKET[kod] && /^(kapat|ac|aç)$/i.test(ne || "")) { st.ruleOn = /^kapat$/i.test(ne) ? st.ruleOn.filter(x => x !== kod) : [...new Set([...st.ruleOn, kod])]; }
      await sendTG(`🏷 ETİKET KURALLARI · ${fmtTime()}
` + Object.entries(K).map(([k, v]) => karneSatir(k, v, st.ruleOn)).join("\n") + `\n\nKanıtlanan kural sana sorulur, ONAYINLA açılır: /kural KOD ac · kapatmak: /kural KOD kapat\n\n` + kuralListe(st, BAYR, _kapi));
      replied++; await sleep(300);
    } else if (txt.startsWith("/hisse")) {
      const sym = (raw.split(/\s+/)[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!sym) await sendTG("Kullanım: /hisse SEMBOL  (örn. /hisse THYAO)");
      else { const x = await ideaFor(sym, ctx.signals || [], !!ctx.bearRegime, st), mc = await mcpStock(sym, x.c).catch(() => ""); await sendTG(`🔎 HİSSE ÖNERİSİ · ${fmtTime()}\n\n${x.text}${(() => { const g = (ctx.signals || []).find(z => z.sym === sym); return g && g.pv ? `\n   pivot ${g.pv.p} · direnç ${g.pv.r1} · destek ${g.pv.s1}${g.ca ? " · ⚠ son günlerde %30+ sıçrama: bölünme/bedelsiz olabilir, sinyale temkinli bak" : ""}${g.ew ? "\n   🚨 Supertrend bugün aşağı döndü (Eylül 2026 çöküşünde en çok düşenleri önden ayıran işaret)" : ""}` : ""; })()}${mc ? "\n   " + mc : ""}\n\nKural: yalnız botun kalite filtrelerini geçen sinyal AL/SAT; diğerleri BEKLE + tetik seviyesi.\n⚠ Yatırım tavsiyesi değildir.`); }
      replied++; await sleep(300);
    } else if (txt.startsWith("/yorum")) {
      // Grok + X (Twitter) duyarlılığı — istek üzerine: /yorum ASELS
      const sym = (raw.split(/\s+/)[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!sym) await sendTG("Kullanım: /yorum SEMBOL  (örn. /yorum ASELS)");
      else if (!grokEnabled()) await sendTG(`🐦 ${sym}: Grok/X yorumu için XAI_API_KEY secret'ı gerekli.`);
      else {
        await sendTG(`🐦 ${sym} için X gönderileri Grok ile inceleniyor…`);
        const g = await grokXSentiment(sym);
        if (!g) await sendTG(`🐦 ${sym}: Grok/X yorumu alınamadı — ${grokLastError() || "geçici sorun"}`);
        else await sendTG(grokLine(sym, g));
      }
      replied++; await sleep(300);
    } else if (txt.startsWith("/")) {   // bilinmeyen komut → sessiz kalma, yardımı gönder
      await sendTG(`❓ "${raw.split(/\s+/)[0]}" komutunu tanımıyorum.\n\n` + HELP); replied++; await sleep(300);
    }
  }
  } finally { setTgKomut(false); }
  st.tgOffset = off; if (replied) hMark(st, "cmd");
  await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
  if (replied) console.log(`${replied} Telegram komutu yanıtlandı.`);
}

// PİYASA BAĞLAMI — main() ve portföy simülatörü AYNI kodu kullanır: rejim (XU100 < MA200 → savunma), genişlik (AL oranı),
// piyasa vol ölçeği, göreli güç (RS vs XU100 60g) + zayıf-RS AL elemesi (dip hariç), sektör gücü. Sinyaller yerinde
// zenginleşir (rs, secStrong); filtrelenmiş dizi döner.
// 🚨 Piyasa geneli erken uyarı satırı: dedektörün bugün tetiklendiği hisse oranı ≥ 2 × 2 yıllık ortalama (bot/erken-uyari.json). Yalnız ölçümde isabeti ≥%65 olanlar:
// dağıtım günleri (▼ isabet %75, 20 gün XTUMY −%13,5) · Supertrend yukarı dönüşü (▲ %65, +%3,5). Yeni mesaj DEĞİL: rapordaki rejim satırına eklenir (bildirim-politikasi).
function ewLine() { if (EWC.n < 100) return ""; const A = [];
  for (const [k, p] of Object.entries(EWJ.piyasa || {})) { if (p.isabet < 65 || p.alarm < 5 || p.yon * p.ileri20 < 2) continue;   /* isabet ≥%65 VE 20 gün sonucu doğru yönde ≥2 puan (bugün: dağıtım, Supertrend yukarı) */ const pay = (EWC.k[k] || 0) / EWC.n * 100; if (piyasaAlarm(pay, p.ort)) A.push(`${p.yon < 0 ? "▼" : "▲"} ${p.ad.split(" (")[0].toLowerCase()} %${pay.toFixed(0)} (olağan %${p.ort.toFixed(0)}; geçmişte 20 günde ${p.yon < 0 ? "düşüş" : "yükseliş"} %${p.isabet})`); }
  return A.length ? `\n🚨 Erken uyarı (piyasa geneli): ${A.join(" · ")}` : ""; }
const WATCH = (process.env.WATCH || "AKSEN,ALARK,ASELS,ASTOR,EUPWR,KCHOL,PGSUS,THYAO,TRMET,TUPRS,XBANK,YEOTK").split(",").map(s => s.trim().toUpperCase()).filter(Boolean).sort();   // alfabetik; XBANK = bankacılık endeksi
let _wCache = null;   // bir çalışmada tek hesap (uyarı + rapor aynı veriyi kullanır)
// TEK HİSSE trade önerisi (takip listesi + /hisse komutu). Kural botun kendisi: kalite filtreli canlı sinyal AL/SAT, değilse BEKLE + tetik.
async function watchEval(signals, bearRegime, st) {
  if (_wCache) return _wCache;
  const out = []; for (const sym of [...new Set([...WATCH, ...(st?.favs || [])])].slice(0, 30)) out.push(await ideaFor(sym, signals, bearRegime, st));   // takip + uygulama favorileri (/favoriler)
  return (_wCache = out);
}
async function watchMsg(signals, bearRegime, st) {
  const w = await watchEval(signals, bearRegime, st);
  return `🎯 TAKİP LİSTESİ · ${fmtTime()}\n\n` + w.map(x => x.text).join("\n\n") + "\n\n⚠ Yatırım tavsiyesi değildir.";
}
// TETİK UYARISI: tetik seviyesi ALTINDAN ÜSTÜNE geçince (önceki taramada altındaydı) anında; hisse başına günde 1.
async function watchAlerts(signals, bearRegime, st) {
  const d = new Date().toISOString().slice(0, 10), w = await watchEval(signals, bearRegime, st);
  if (!st.watchHit || st.watchHit.d !== d) st.watchHit = { d, s: [] };
  st.watchPrev = st.watchPrev || {};
  const hits = [];
  for (const x of w) {
    if (!x.trig) continue;
    const before = st.watchPrev[x.sym];
    if (x.trig.hit && before === x.trig.t + ":0" && !st.watchHit.s.includes(x.sym)) { hits.push(x); st.watchHit.s.push(x.sym); }
    st.watchPrev[x.sym] = x.trig.t + ":" + (x.trig.hit ? 1 : 0);
  }
  if (!hits.length) return 0;
  for (const x of hits) if (x.atr > 0 && !/^X[A-Z]/.test(x.sym)) _newIdeas.push({ k: "TETIK", sym: x.sym, d: d, e: x.c, s: +(x.c - 2 * x.atr).toFixed(2), t: +(x.c + 4 * x.atr).toFixed(2), h: 10 });
  await qMsg(st, `🎯 Tetik: ${hits.map(x => x.sym).join(", ")}`, `🎯 TETİK — takip listesi · ${fmtTime()}\n` + hits.map(x => `${x.sym} @${x.c}₺: ${x.trig.text}`).join("\n") + "\n\nGün içi fiyat; teyit için kapanışı bekle.\n⚠ Yatırım tavsiyesi değildir.");
  return 1;
}

// ---------- MODEL PORTFÖY (aylık + 3 aylık) — Pazartesi 08:00 (workflow), kaçarsa haftanın ilk seans raporunda ----------
async function mpData() {
  const data = {};
  for (let i = 0; i < syms.length; i += CONC) await Promise.all(syms.slice(i, i + CONC).map(async s => { data[s] = await fetchDaily(s).catch(() => []); }));
  const idx = await fetchDaily("XU100").catch(() => []);
  return idx.length < 200 ? null : { m: buildModels(data, idx), data, idx };
}
// st verilirse: geçen haftanın modelinin GERÇEK getirisi (stop yiyen stop fiyatından) + birikimli, XU100'e karşı; yeni model st.mp'ye yazılır
async function mpSend(st = null) {
  const r = await mpData();
  if (!r) { console.error("Model portföy: XU100 verisi yok"); return false; }
  const { m, data, idx } = r, wk = weekKey(Date.now()), f = v => v == null ? "?" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
  let perf = "";
  if (st?.mp?.monthly && st.mp.wk !== wk) {
    const ret = (list, kind) => { const rr = list.map(x => { const ex = st.mp.stopped?.[kind + ":" + x.sym] ?? data[x.sym]?.at(-1)?.close; return ex ? (ex / x.price - 1) * 100 : null; }).filter(v => v != null); return rr.length ? rr.reduce((a, b) => a + b, 0) / rr.length : null; };
    const h = { wk: st.mp.wk, m: ret(st.mp.monthly, "m"), q: ret(st.mp.quarterly, "q"), x: st.mp.xu ? (idx.at(-1).close / st.mp.xu - 1) * 100 : null };
    st.mpHist = (st.mpHist || []).concat([h]).slice(-52);
    const cum = k => (st.mpHist.reduce((a, y) => a * (1 + (y[k] || 0) / 100), 1) - 1) * 100;
    perf = `📈 Geçen haftanın modeli (${st.mp.date} → bugün, stop yiyen stop fiyatından): aylık ${f(h.m)} · 3 aylık ${f(h.q)} · XU100 ${f(h.x)}\nBirikimli (${st.mpHist.length} hafta): aylık ${f(cum("m"))} · 3 aylık ${f(cum("q"))} · XU100 ${f(cum("x"))}`;
  }
  const all = [...m.monthly, ...m.quarterly];
  const ens = await Promise.all([...new Set(all.map(x => x.sym))].map(async s => [s, await earnDays(s, st)]));
  const em = Object.fromEntries(ens); for (const x of all) x.earn = em[x.sym];
  const ok = await sendTG(modelMsg(m, fmtTime(), perf));
  if (ok && st) st.mp = { wk, date: new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" }), xu: idx.at(-1).close, stopped: {},
    monthly: m.monthly.map(({ sym, price, stop }) => ({ sym, price, stop })), quarterly: m.quarterly.map(({ sym, price, stop }) => ({ sym, price, stop })) };
  return ok;
}
// MODEL STOP UYARISI: kapanışa yakın (17:30+) stop altındaki model hissesi → anında "modelden çık" (portföy başına bir kez)
async function mpStops(st) {
  if (!st.mp?.monthly) return 0;
  st.mp.stopped = st.mp.stopped || {};
  const hits = [], px = {};
  for (const [kind, list, name] of [["m", st.mp.monthly, "aylık"], ["q", st.mp.quarterly || [], "3 aylık"]]) for (const x of list) {
    if ((kind + ":" + x.sym) in st.mp.stopped) continue;
    if (!(x.sym in px)) px[x.sym] = (await fetchDaily(x.sym).catch(() => [])).at(-1)?.close ?? null;
    const c = px[x.sym]; if (c && c < x.stop) { st.mp.stopped[kind + ":" + x.sym] = c; hits.push(`${x.sym} @${c}₺ < stop ${x.stop} (${name} model)`); }
  }
  if (!hits.length) return 0;
  await sendTG(`🛑 MODEL PORTFÖY STOP · ${fmtTime()}\n` + hits.join("\n") + "\n\nStop altında → modelden çık (haftalık performansa bu fiyattan yazılır).\n⚠ Yatırım tavsiyesi değildir.");
  return 1;
}
// ---------- ⚡ KISA VADE KATMANI (1–3 gün) — 2026-11-28 ölçümü (2 yıl saatlik → günlük; giriş gün kapanışı; getiri − aynı gün tüm likit hisseler) ----------
//  ENDEKS DÖNÜŞ GÜNÜ (XU100 gün içi dünkü kapanışın ≤%1 altına iner, kapanışı üstünde): dipten en çok toparlanan 10 hisse → 1g +%0.83, 3g +%1.48
//    (yarılar +1.49/+1.47; yalnız 18 gün → küçük örnek). Ertesi gün XU100 ort +%0.45 (normal gün +%0.03), %56 yükseliyor.
//  GÜÇLÜ KAPANIŞ (gün ≥+%4, kapanış gün aralığının üst %20'si, hacim ≥1.5×): 1g +%0.37, 3g +%0.39 (yarılar +0.44/+0.34, n=2183).
//  SERT DÜŞÜŞ (gün ≤−%4): 1g −%0.67, 3g −%1.25 (yarılar −0.95/−1.44) → kısa vadede zayıflık SÜRÜYOR, "dipten al" yanlış.
//  Ölçülüp REDDEDİLENLER (şans düzeyi): saatlik RSI dönüşü, gün içi −%2→dünkü kapanış üstü, 3g −%5→EMA20 geri alma.
// 📐 FORMASYONLAR (2026-11-28 ölçümü, günlük 2 yıl, 196 hisse, piyasaya göre fazla getiri; eğitim %60 / test %40):
//  ✓ ELLIOTT ZİGZAG ABC (yükselen trendde düzeltme bitti: kapanış > MA50, MA50 20 günde yükselen; H→A→B(<H)→C(<A), B tepesi kırıldı;
//    Elliott eğitim serileri kuralı: B = A'nın %38.2–78.6'sı). 5 YIL (2021-06→2026-11, 3 dönem: ≤2023-06 / 2023-07–2024 / 2025+) canlı kodla:
//    ✓ ABC (zigzag %10) 10g +%1.26 [0.56/0.69/2.25] · ✓ 5. DALGA 3g +%0.77 · 10g +%2.43 [2.36/3.04/1.36] · ✓ 3. DALGA 10g +%0.63 · 20g +%1.03 (3 dönemde de +)
//    · ✓ SAT itki bitti 20g −%3.42 [−4.44/−2.08/−4.05] · ✓ SAT üçgen aşağı 10g −%0.97 · 20g −%2.06 (3 dönemde de −)
//    · ~ ÜÇGEN yukarı 10g +%0.41 [3.17/−2.81/1.86] karışık (kullanıcı isteğiyle tutuldu, ölçüm mesajda) · ✗ ABC %6 (10g +%0.27, 2 dönemde −) çıkarıldı
//    · uyarılar 5 yıl: ikili dip 10g −%1.39 · RSI uyumsuzluk −%0.69 · ≥%25 düşüş dönüşü 20g −%0.98 · hacimli düşen trend kırılımı −%1.61 · düz kırılım +%0.15 (zayıf)
const themeLine = k => k?.themes?.length >= 6 ? `🎨 TEMALAR (1 ay): en güçlü ${k.themes.slice(0, 3).map(t => `${t.n} ${pct(t.m1)}`).join(" · ")}\n   en zayıf ${k.themes.slice(-3).reverse().map(t => `${t.n} ${pct(t.m1)}`).join(" · ")} (ölçüm: güçlü 3 tema 10g +%0.5 · zayıf 3 tema 10g −%0.6, 5 yılda ✓)` : "";
// Saf çekirdek (canlı shortTerm + portföy simülatörü AYNI kod): data = { SYM: günlük mumlar (son mum = değerlendirilen gün) }, x = XU100 günlük
async function wmaScan() {
  const out = [];
  for (let i = 0; i < syms.length; i += CONC) await Promise.all(syms.slice(i, i + CONC).map(async s => { const r = wma200Status(await fetchWeekly(s).catch(() => [])); if (r && r.k !== "YAKIN") out.push({ sym: s, ...r }); }));
  const o = { SAT: 0, AL: 1, KIRILIM: 2, IZLE: 3 }; return out.sort((p, q) => o[p.k] - o[q.k] || p.sym.localeCompare(q.sym));
}
// ⚡ KISA VADE AL (1–3 gün) — yalnız ölçülmüş kaynaklar (3g piyasaya göre): dönüş günü toparlanan +%1.48 · güçlü kapanış +%0.39 ·
// trendde 3g düşüş +%0.26 · RSI2 (XU100 MA200 üstü) rastgeleye +%0.4. Dışlanan: gün ≤−%4 (−%1.25) ve endeks ≤−%1 iken ≥+%1 (−%1.0).
// Seviye (1–3 günlük işleme göre): giriş kapanış · stop 1×ATR (en çok %5) · hedef 1.5×ATR (en çok %7.5) · en çok 3 iş günü.
// Kaynak başına kota (dönüş 5 · güçlü 3 · trend3 3 · RSI2 3), toplam ≤10. Karnede "KV" olarak ölçülür.
function kvList(k, all = false) {
  const seen = new Set(), out = [], lone = r => k.xDay <= -1 && r.dr >= 1;
  const push = (r, why) => { if (seen.has(r.sym) || k.weakSet.has(r.sym) || lone(r) || !(r.atr > 0)) return false; seen.add(r.sym);
    const sd = Math.min(r.atr, r.c * 0.05), td = Math.min(1.5 * r.atr, r.c * 0.075);
    out.push({ ...r, why, stop: +(r.c - sd).toFixed(2), tgt: +(r.c + td).toFixed(2) }); return true; };
  const take = (arr, why, n) => { if (!all && isMuted("KV:" + why)) return; let c = 0; for (const r of arr || []) { if (c >= n) break; if (push(r, why)) c++; } };
  take((k.ew || []).filter(r => r.k === "W5"), "Elliott 5. dalga", 3);          // 3g +%0.84 ✓ (5 yıl)
  if (k.rev) take(k.top, "dönüş günü", 4);                                        // 3g +%0.75 (yalnız 2025+ güçlü)
  take((k.trend || []).filter(r => r.s52), "52 hafta zirvesi", 2);                // 3g +%0.39 ✓
  take((k.ew || []).filter(r => r.k === "W3"), "Elliott 3. dalga", 2);           // 3g +%0.33 ✓
  take(k.strong, "güçlü kapanış", 2);                                              // kullanıcı isteğiyle tutuluyor (5 yılda 3g −%0.08)
  take(k.pull3, "trendde 3g düşüş", 2);
  take(k.pdiv, "RSI pozitif uyumsuzluk", 2);                                       // kullanıcı isteği; 1g +%0.23 · 3g ≈0
  take((k.rsi2 || []).map(r => ({ sym: r.sym, c: r.c, dr: 0, atr: (r.c - r.stop) / 2 })), "RSI2 dönüşü", 2);
  return out.slice(0, 10);
}
function paMsg(k) {
  const ew = (k.ew || []).filter(r => !isMuted("EW:" + r.k)).slice(0, 8), w = k.paw || [], g = t => [...new Set(w.filter(x => t.includes(x.k)).map(x => x.sym))];
  let m = "📐 ELLIOTT / FORMASYONLAR (ölçümlü)";
  m += ew.length ? "\n" + ew.map(r => `🟢 ${r.sym} · ${r.why} · giriş ${r.c}₺ · hedef ${r.tgt}₺ · stop ${r.stop}₺ (ölçüm ${r.m})`).join("\n") : "\nBugün Elliott AL kurulumu yok (5. dalga / zigzag ABC / üçgen / 3. dalga).";
  const sat = k.ews || []; if (sat.length) m += "\n" + sat.slice(0, 8).map(r => `🔴 ${r.sym} · ${r.why} · seviye ${r.lv}₺ (ölçüm ${r.m})`).join("\n");
  const dip = g(["DIP", "DIV", "W"]), tz = g(["DTK!"]), dt = g(["DTK"]);
  const ck = g(["CAK"]); if (ck.length) m += `\n⛔ Elliott kurulumu tuzak/dip uyarısıyla çakıştı → AL VERİLMEDİ (çakışma 10g −%1.8, 5 yıl): ${ck.join(", ")}`;
  if (dip.length) m += `\n⚠ Dipten dönüş görünümü (5 yıl ölçümü 10–20g −%0.7…−%1.4 → 10 gün tutmaya ALMA): ${dip.slice(0, 12).join(", ")}`;
  if (tz.length) m += `\n⚠ Düşen trend kırılımı — sert düşüş sonrası hacimli (10g −%1.6, TUZAK): ${tz.slice(0, 12).join(", ")}`;
  if (dt.length) m += `\n📐 Düşen trend kırılımı (ölçüm zayıf, 5 yıl 10g +%0.2 → tek başına alım değil): ${dt.slice(0, 12).join(", ")}`;
  return m;
}
function shortTermMsg(k, final, ayi = false) {
  const kv = kvList(k);
  let m = `⚡ KISA VADE AL (1–3 gün)${final ? " — gün sonu" : ""}${ayi && kv.length ? "\nXU030 düşüş rejiminde" : ""}${k.rev ? `\n🔄 Endeks dönüş günü: XU100 gün içi ${pct(k.xLow)} → ${pct(k.xDay)} (ertesi gün ölçümü ort +%0.45)` : ""}`;
  m += kv.length ? "\n" + kv.map(r => `🟢 ${r.sym} · giriş ${r.c}₺ · hedef ${r.tgt}₺ · stop ${r.stop}₺ · ${r.why}${costNote(r.c)}`).join("\n") : "\nBugün ölçülmüş kısa vade AL koşulu oluşmadı.";
  if (final && k.ma20?.length && !isMuted("MA20")) m += `\n📌 Yarın MA20 LİMİT ALIM (gün içi MA20'ye değerse; ölçüm aynı gün +%0.61, 3g +%0.57, en çok 5 gün):\n` + k.ma20.map(r => `🟢 ${r.sym} · limit ${r.lim}₺ (şu an %${r.dist.toFixed(1)} yukarıda) · hedef ${r.tgt}₺ · stop ${r.stop}₺`).join("\n");
  if (final) m += "\n\n" + paMsg(k);
  if (k.ndiv?.length) m += `\n🔻 KISA VADE SAT — RSI negatif uyumsuzluk + boyun kırıldı (1g −%0.4 · 3g −%0.6, 5 yılda ✓): ` + k.ndiv.map(r => `${r.sym} ${r.c}₺`).join(", ");
  m += `\n🧊 Uzak dur (gün ≤−%4; 3g piyasaya −%1.3): ` + (k.weak.length ? k.weak.map(r => `${r.sym} ${pct(r.dr)}`).join(", ") : "yok");
  if (!k.upMkt) m += "\n(RSI2 dönüşü yalnız XU100 MA200 üstündeyken — şu an kapalı)";
  return m;
}

// Model portföyün güncel durumu (kayıt anından beri ve bugün), stop yiyen stop fiyatından — /model ve gün sonu özeti
async function mpPerf(st) {
  if (!st?.mp?.monthly) return null;
  const all = [...new Set([...st.mp.monthly, ...(st.mp.quarterly || [])].map(x => x.sym))];
  const D2 = Object.fromEntries(await Promise.all(all.map(async s => [s, (await fetchDaily(s).catch(() => [])).slice(-2)])));
  const avg = v => v.length ? v.reduce((p, q) => p + q, 0) / v.length : null;
  const calc = (list, k) => { const since = [], day = [], rows = [];
    for (const x of list) { const b = D2[x.sym] || [], cur = b.at(-1)?.close ?? null, stp = st.mp.stopped?.[k + ":" + x.sym];
      const r = stp != null ? (stp / x.price - 1) * 100 : cur ? (cur / x.price - 1) * 100 : null;
      if (r != null) since.push(r); if (stp == null && cur && b.length > 1) day.push((cur / b[0].close - 1) * 100);
      rows.push(`${x.sym} ${x.price}→${stp ?? cur ?? "?"}₺ ${pct(r)}${stp != null ? " 🛑" : ""}`); }
    return { since: avg(since), day: avg(day), rows }; };
  const xu = await fetchDaily("XU100").catch(() => []);
  return { m: calc(st.mp.monthly, "m"), q: calc(st.mp.quarterly || [], "q"), xSince: st.mp.xu && xu.length ? (xu.at(-1).close / st.mp.xu - 1) * 100 : null, xDay: xu.length > 1 ? (xu.at(-1).close / xu.at(-2).close - 1) * 100 : null, xu: xu.at(-1)?.close ?? null };
}
async function modelStatus(st) {
  const p = await mpPerf(st);
  if (!p) return "💼 Henüz kayıtlı model portföy yok — her Pazartesi 08:00'de gelir.";
  return `💼 MODEL PORTFÖY — ${st.mp.date} tarihinden beri (stop yiyen 🛑 stop fiyatından)\n${fmtTime()}\n\n🗓 AYLIK: ${pct(p.m.since)} (bugün ${pct(p.m.day)})\n` + p.m.rows.join("\n")
    + `\n\n📆 3 AYLIK: ${pct(p.q.since)} (bugün ${pct(p.q.day)})\n` + p.q.rows.join("\n") + `\n\n🏛 XU100 aynı dönem ${pct(p.xSince)} · bugün ${pct(p.xDay)}\n⚠ Yatırım tavsiyesi değildir.`;
}
// 📲 TELEFON BİLDİRİMİ (Web Push, 2026-11-29): ana ekrana eklenmiş uygulamaya doğrudan. Abonelik uygulamadan /push ile gelir (st.push, en çok 5 cihaz).
// Gönderilenler: yeni AL (seans), portföy çıkış uyarısı, gün sonu özeti başlığı. Biten abonelik (404/410) silinir. VAPID_PRIVATE secret yoksa sessizce kapalı.
async function myMsg(st, signals) {
  if (!st.my || !Object.keys(st.my).length) return "💼 PORTFÖYÜM boş. Eklemek için: /ekle THYAO 314 (lot isteğe bağlı: /ekle THYAO 314 100)";
  const r = await myEval(st, signals);
  return `💼 PORTFÖYÜM · ${fmtTime()}\n` + r.map(x => x.text).join("\n") + "\n\nYalnız ölçülmüş çıkış uyarıları kullanılır. ⚠ Yatırım tavsiyesi değildir.";
}
// seans içi: bir hissede YENİ çıkış uyarısı çıkınca anında (hisse başına günde 1)
async function myAlerts(st, signals) {
  if (!st.my || !Object.keys(st.my).length) return 0;
  const d = new Date().toISOString().slice(0, 10); if (!st.myAl || st.myAl.d !== d) st.myAl = { d, s: {} };
  const hit = (await myEval(st, signals)).filter(x => x.W?.length && st.myAl.s[x.sym] !== x.key);
  for (const x of hit) st.myAl.s[x.sym] = x.key;
  if (hit.length) { await sendTG(`⚠ PORTFÖY UYARISI · ${fmtTime()}\n` + hit.map(x => x.text).join("\n")); await pushAll(st, "⚠ Portföy uyarısı", hit.map(x => x.text.replace(/^🔴 /, "")).join("\n"), "portfoy"); }
  return hit.length;
}
// 🏆 VADEYE GÖRE EN İYİLER (kullanıcı isteği 2026-11-28). Her vadede YALNIZ o vadede ✓ çıkan kurulumlar (5 yıl / 3 dönemde aynı yön),
// o vadedeki ölçülmüş fazla getiriye (%) göre sıralanır. Kaynak başına en çok 2 hisse; aynı vadede AL ve SAT kaynağı çakışan hisse alınmaz;
// ek kaynaklar "+N teyit" (teyit sayısı ayrıca ölçülmedi → sıralamayı değiştirmez). Susturulan kaynak girmez.
// Ölçümler: günlük 5y (hz.mjs) · 200 HMA haftalık 5y (wk.mjs: 1h≈5g, 2h≈10g, 4h≈20g, 12h≈60g) · GÜÇLÜ AL/SAT taraması 2y (eğitim/test).
// Dışarıda kalanlar (5 yılda ✓ değil): güçlü kapanış, endeks dönüş günü (yalnız 2025+), RSI2, zigzag ABC, üçgen yukarı, 200 HMA 2. hafta teyidi.
const VADE = [["3g", "⚡ 2–3 GÜN", 3], ["5g", "📅 HAFTALIK", 5], ["10g", "📅 2 HAFTA", 10], ["20g", "🗓 AYLIK", 20], ["60g", "📆 3 AYLIK", 60]];
const VSRC = {   // e: { ufuk(gün): MALİYET SONRASI (fiyat adımı + %0.1 kayma, ort. ~%0.22) NET fazla getiri % } — yalnız ✓ ve net > 0 ufuklar (2026-11-29, hzc.mjs)
  "EW:W5": { n: "Elliott 5. dalga", e: { 3: 0.62, 5: 0.94, 10: 2.47, 20: 1.59, 60: 3.04 } },
  S52: { n: "52 hafta zirvesi kırılımı", e: { 3: 0.19, 5: 0.24, 10: 0.58, 20: 1.09, 60: 2.40 } },
  "EW:W3": { n: "Elliott 3. dalga", e: { 3: 0.11, 5: 0.20, 10: 0.34, 20: 0.93, 60: 2.18 } },
  MA20: { n: "MA20 limit (yarın, değerse)", e: { 3: 0.02, 5: 0.07, 10: 0.19, 20: 0.29 } },
  TT: { n: "trend şablonu", e: { 5: 0.04, 10: 0.31, 20: 0.69, 60: 1.80 } },
  TREND3: { n: "trendde 3g düşüş", e: { 5: 0.07, 10: 0.26, 20: 0.26 } },
  GUCLUAL: { n: "GÜÇLÜ AL (tarama, 2y)", e: { 10: 1.38 } },
  LTEMA: { n: "lider tema üyesi (1 ay ilk 3)", e: { 5: 0.03, 10: 0.22 } },
  GOLD: { n: "altın kesişim", e: { 20: 0.76 } },
  WMA_AL: { n: "200 HMA geri çekilme", e: { 20: 1.71, 60: 6.99 } },
  R70: { n: "RSI14 70'i yukarı kesti", e: { 60: 1.30 } }, TTP: { n: "trend şablonunda MA50'ye çekilme", e: { 60: 1.14 } }, MOMP: { n: "60g momentum ilk %10", e: { 60: 0.99 } },
  ZTEMA: { sat: 1, n: "zayıf tema üyesi (1 ay son 3)", e: { 5: 0.34, 10: 0.58, 20: 1.01, 60: 2.10 } },
  NDIV: { sat: 1, n: "RSI negatif uyumsuzluk + boyun", e: { 3: 0.64, 5: 0.79 } },
  UZAK: { sat: 1, n: "sert düşüş günü (≤−%4)", e: { 3: 0.81, 5: 1.03, 10: 1.10, 20: 1.27, 60: 1.57 } },
  "EW:IMP": { sat: 1, n: "Elliott itki bitti", e: { 20: 2.92, 60: 5.48 } }, "EW:TRI-": { sat: 1, n: "Elliott üçgen aşağı", e: { 5: 0.70 } },
  TUZAK: { sat: 1, n: "hacimli düşen trend tuzağı", e: { 10: 1.51, 20: 1.72, 60: 5.01 } }, W2: { sat: 1, n: "ikili dip tuzağı", e: { 5: 0.53, 10: 1.25, 20: 1.90, 60: 2.99 } },
  DIPW: { sat: 1, n: "dipten dönüş görünümü", e: { 60: 3.06 } }, MOMN: { sat: 1, n: "60g momentum son %10", e: { 60: 3.35 } },
  WMA_SAT: { sat: 1, n: "200 HMA aşağı kırılım", e: { 5: 1.06, 10: 1.62, 20: 2.23 } }, WMA_KIR: { sat: 1, n: "200 HMA ilk kırılım haftası (kovalama)", e: { 5: 2.01, 10: 3.09, 20: 3.55, 60: 4.57 } },
  GUCLUSAT: { sat: 1, n: "GÜÇLÜ SAT (tarama, 2y)", e: { 10: 0.88 } },
};
// İŞLEM MALİYETİ: BIST fiyat adımı (alış-satış farkı ~1 adım) + %0.1 kayma, gidiş-dönüş %. Kullanıcı düşük fiyat FİLTRESİ istemedi → yalnız uyarı.
const costNote = p => costPct(p) >= 0.5 ? ` · ⚠ alış-satış maliyeti ~%${costPct(p).toFixed(1)}` : "";
// Satır tabanlı kurulumlarda vadeye göre seviye: stop = m×ATR (tavanlı), hedef = R katı (3–5g 1.5R · 10–20g 2R · 60g 2.5R)
const vLev = (h, c, atr) => { const m = { 3: 1, 5: 1.5, 10: 2, 20: 2.5, 60: 3 }[h], cap = { 3: 0.05, 5: 0.06, 10: 0.08, 20: 0.10, 60: 0.15 }[h], R = h <= 5 ? 1.5 : h <= 20 ? 2 : 2.5;
  const sd = Math.min((atr > 0 ? atr : c * 0.03) * m, c * cap); return { stop: +(c - sd).toFixed(2), tgt: +(c + R * sd).toFixed(2) }; };
function vadePicks(k, wl, ls, nAl = 10, nSat = 6) {
  const C = [], add = (key, sym, lv) => { if (VSRC[key] && !isMuted(key)) C.push({ key, sym, ...lv }); }, row = (key, r) => add(key, r.sym, { c: r.c, atr: r.atr });
  if (k) { for (const r of k.ma20 || []) add("MA20", r.sym, { c: r.lim, stop: r.stop, tgt: r.tgt, lim: 1, fix: 1 });
    for (const r of k.ew || []) add("EW:" + r.k, r.sym, { c: r.c, stop: r.stop, tgt: r.tgt, fix: 1 });
    for (const r of k.ews || []) add("EW:" + r.k, r.sym, { c: r.c, lv: r.lv });
    for (const r of k.pull3 || []) row("TREND3", r);
    for (const r of k.trend || []) { if (r.s52) row("S52", r); if (r.tt) row("TT", r); if (r.ttp) row("TTP", r); if (r.gold) row("GOLD", r); if (r.r70) row("R70", r); }
    for (const r of k.mom?.top || []) row("MOMP", r); for (const r of k.mom?.bot || []) add("MOMN", r.sym, { c: r.c });
    for (const r of k.weak || []) add("UZAK", r.sym, { c: r.c });
    for (const r of k.ndiv || []) add("NDIV", r.sym, { c: r.c });
    for (const r of k.themeTop || []) row("LTEMA", r); for (const r of k.themeBot || []) add("ZTEMA", r.sym, { c: r.c });
    for (const r of k.paw || []) { if (r.k === "DTK!") add("TUZAK", r.sym, { c: r.c }); if (r.k === "W") add("W2", r.sym, { c: r.c }); if (r.k === "DIP") add("DIPW", r.sym, { c: r.c }); } }
  for (const r of ls?.gz || []) r.tier === "GÜÇLÜ AL" ? add("GUCLUAL", r.sym, { c: r.e, stop: r.s, tgt: r.t, fix: 1 }) : add("GUCLUSAT", r.sym, { c: r.e });
  for (const r of wl || []) { const c = +(r.lv * (1 + r.d / 100)).toFixed(2), sp = +(r.lv * 0.99).toFixed(2);
    if (r.k === "AL" && /GERİ/.test(r.t)) add("WMA_AL", r.sym, { c, stop: sp, tgt: +(c + 2 * Math.max(c - sp, c * 0.02)).toFixed(2), fix: 1 });
    else if (r.k === "SAT") add("WMA_SAT", r.sym, { c, lv: r.lv }); else if (r.k === "KIRILIM") add("WMA_KIR", r.sym, { c, lv: r.lv }); }
  const out = {};
  for (const [id, , h] of VADE) {
    const by = {}; for (const x of C) { const e = VSRC[x.key].e[h]; if (e == null) continue; (by[x.sym] = by[x.sym] || []).push({ ...x, sat: !!VSRC[x.key].sat, sc: e, n: VSRC[x.key].n }); }
    // hisse başına kaynaklar güçlüden zayıfa; kotası (kaynak başına 2) dolan kaynak yerine hissenin SIRADAKİ kaynağı denenir
    const pick = (sat, n) => { const used = {}, o = [];
      const cand = Object.values(by).filter(a => a.every(x => x.sat === sat)).map(a => [...a].sort((p, q) => q.sc - p.sc)).sort((p, q) => q[0].sc - p[0].sc || q.length - p.length);
      for (let round = 0; round < 6 && o.length < n; round++) for (const b of cand) { if (o.length >= n || o.some(x => x.sym === b[0].sym)) continue;
        const t = b.find(x => (used[x.key] || 0) < 2); if (!t) continue; if (round === 0 && t !== b[0]) continue;   // 1. tur: yalnız en güçlü kaynağıyla
        used[t.key] = (used[t.key] || 0) + 1; const lv = !sat && !t.fix ? vLev(h, t.c, t.atr) : {};
        o.push({ key: t.key, sym: t.sym, c: t.c, stop: t.stop, tgt: t.tgt, lv: t.lv, lim: t.lim, ...lv, n: t.n, sc: t.sc, m: `${sat ? "−" : "+"}%${t.sc}`, conf: [...new Set(b.filter(x => x !== t).map(x => x.n))] }); }
      for (const b of cand) { if (o.length >= n) break; if (o.some(x => x.sym === b[0].sym)) continue; const t = b[0], lv = !sat && !t.fix ? vLev(h, t.c, t.atr) : {};   // başka kaynak yoksa kota esner
        o.push({ key: t.key, sym: t.sym, c: t.c, stop: t.stop, tgt: t.tgt, lv: t.lv, lim: t.lim, ...lv, n: t.n, sc: t.sc, m: `${sat ? "−" : "+"}%${t.sc}`, conf: [...new Set(b.slice(1).map(x => x.n))] }); }
      return o.sort((p, q) => q.sc - p.sc || q.conf.length - p.conf.length); };
    out[id] = { al: pick(false, nAl), sat: pick(true, nSat), clash: Object.entries(by).filter(([, a]) => a.some(x => x.sat) && a.some(x => !x.sat)).map(([s]) => s) };
  }
  return out;
}
function vadeMsg(V, ids = ["3g", "10g", "20g", "60g"], nAl = 3, nSat = 2) {
  const L = x => x.conf.length ? ` · +${x.conf.length} teyit` : "";
  let m = "🏆 VADEYE GÖRE EN İYİLER (5 yılda tutarlı kurulumlar · getiriler alış-satış maliyeti düşülmüş NET)\n⏱ Gün içi: yalnız MA20 limit ölçümde tuttu → aşağıdaki 📌 listesi";
  for (const [id, lab, h] of VADE) { if (!ids.includes(id)) continue; const v = V[id] || { al: [], sat: [] };
    m += `\n\n${lab} (${h} gün):` + (v.al.length ? "\n" + v.al.slice(0, nAl).map((x, i) => `${i + 1}. 🟢 ${x.sym} · ${x.lim ? "limit " : "giriş "}${x.c}₺ · hedef ${x.tgt}₺ · stop ${x.stop}₺ · ${x.n} (${x.m}/${h}g net)${L(x)}${costNote(x.c)}`).join("\n") : "\nAL adayı yok.");
    if (v.sat.length) m += "\n" + v.sat.slice(0, nSat).map(x => `🔴 ${x.sym} · ${x.n} (${x.m}/${h}g) → elde varsa çık, alma${L(x)}`).join("\n"); }
  return m;
}
// GÜN SONU ÖZETİ (seans bitince ~18:20; Yahoo BIST verisi ~15 dk gecikmeli → kapanış fiyatı oturmuş olsun)
async function daySummary(st) {
  const today = new Date().toISOString().slice(0, 10), istD = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const eq = st.cash + Object.values(st.pos || {}).reduce((a, p) => a + p.lot * (p.last || p.entry), 0);
  const dp = st.dayKey === today && st.dayStart ? (eq / st.dayStart - 1) * 100 : null;
  const closed = (st.trades || []).filter(t => t.close === today), opened = Object.entries(st.pos || {}).filter(([, p]) => p.date === today);
  let m = `🌇 GÜN SONU ÖZETİ\n${fmtTime()}\n\n📊 AI TRADER: ${Math.round(eq).toLocaleString("tr-TR")}₺ · bugün ${pct(dp)} · başlangıçtan ${pct((eq / st.start - 1) * 100)} · açık ${Object.keys(st.pos || {}).length} poz`;
  m += `\n   Bugün açılan (${opened.length}): ${opened.map(([s, p]) => `${s} @${p.entry}`).join(", ") || "-"}`;
  m += `\n   Bugün kapanan (${closed.length}): ${closed.map(t => `${t.sym} ${pct(t.pnlPct)} ${t.reason}`).join(", ") || "-"}`;
  const p = await mpPerf(st);
  await vixLoad();
  if (p) m += `\n\n🏛 XU100 ${p.xu ?? "?"} · bugün ${pct(p.xDay)}${_vix != null ? ` · 🌪 VIX ${_vix.toFixed(1)}${_vix > 25 ? " (>25)" : ""}` : ""}\n💼 Model portföy (${st.mp.date} tarihinden beri): aylık ${pct(p.m.since)} (bugün ${pct(p.m.day)}) · 3 aylık ${pct(p.q.since)} (bugün ${pct(p.q.day)}) · XU100 ${pct(p.xSince)}`;
  else { const xu = await fetchDaily("XU100").catch(() => []); m += `\n\n🏛 XU100 ${xu.at(-1)?.close ?? "?"} · bugün ${pct(xu.length > 1 ? (xu.at(-1).close / xu.at(-2).close - 1) * 100 : null)}`; }
  const sig = Object.entries(st.lastScan?.w || {}).map(([sym, v]) => ({ sym, ...v }));
  const w = await watchEval(sig, false, st);
  m += `\n\n🎯 Takip: ` + w.map(x => `${x.mark || ""}${x.sym} ${x.c ?? "?"}₺ ${pct(x.chg)}`).join(" · ");
  const ls = st.lastScan, alNew = st.alSeen?.d === istD ? st.alSeen.s : [];
  if (ls) m += `\n\n🦅 Son tarama: ${ls.al.length} AL · ${ls.sat.length} SAT${ls.al.length ? `\n   AL: ${ls.al.join(", ")}` : ""}`;
  m += `\n   Bugün ilk kez AL olan: ${alNew.join(", ") || "yok"}`;
  try { const k = await shortTermC(); if (k) m += "\n\n" + shortTermMsg(k, true, await x30Ayi()); } catch (e) { console.error("Kısa vade:", e.message); }
  try { const wl = await wmaScan(); _site.wma = wl; const G = { AL: [], SAT: [], KIRILIM: [], IZLE: [] }; for (const r of wl) G[r.k].push(r);
    const held = new Set([...Object.keys(st.pos || {}), ...(st.mp?.monthly || []).map(x => x.sym), ...(st.mp?.quarterly || []).map(x => x.sym), ...WATCH]);
    const hit = wl.filter(r => r.k === "SAT" && held.has(r.sym));
    m += "\n\n🧭 200 HAFTALIK ORTALAMA (hafta kapanışında kesinleşir · güven bandı −%1)";
    if (hit.length) m += "\n⚠ PORTFÖY/TAKİP: " + hit.map(r => `${r.sym} 200 HMA ${r.lv}₺ altına kırdı → çık/azalt`).join(" · ");
    m += G.AL.length ? "\n" + G.AL.slice(0, 10).map(r => `${r.sym}: ${r.t}`).join("\n") : "\n🟢 AL kurulumu yok (geri çekilme / teyit).";
    if (G.SAT.length) m += `\n🔴 SAT (−%1 bandı altına kırdı; ölçüm 8h −%2.4): ${G.SAT.map(r => `${r.sym} ${r.lv}₺`).join(", ")}`;
    if (G.KIRILIM.length) m += `\n🔔 YUKARI KIRILIM (takibe al; alım geri çekilmede): ${G.KIRILIM.map(r => `${r.sym} ${r.lv}₺${r.d >= 5 ? " (kovalama)" : ""}`).join(", ")}`;
    if (G.IZLE.length) m += `\n🟡 Bantta (SAT değil, −%1 altı kapanış SAT): ${G.IZLE.map(r => `${r.sym} ${r.lv}₺`).join(", ")}`;
  } catch (e) { console.error("200 HMA:", e.message); }
  try { const b = benchObj(st); _site.bench = b; if (b) m += "\n\n" + benchLine(st); } catch (e) { console.error("Endeks kıyası:", e.message); }
  try { await viopRefresh(st); } catch {}
  try { await temRefresh(st); } catch {}
  try { if (st.intEarned) m += `\n\n🏦 Boştaki nakit %${CASH_RATE * 100}/yıl faizle değerlendiriliyor: toplam +${Math.round(st.intEarned).toLocaleString("tr-TR")}₺`; } catch {}
  try { const pv = viopCode("THYAO"), iv = viopCode("XU030"), pe = viopExp(pv), ie = viopExp(iv), L = [];
    if (pe && daysTo(pe.exp) <= 3) L.push(`pay vadeli (${pv.slice(-4)}) ${pe.exp} — ${daysTo(pe.exp)} gün`); if (ie && daysTo(ie.exp) <= 3) L.push(`endeks ${iv} ${ie.exp} — ${daysTo(ie.exp)} gün`);
    if (L.length) m += "\n\n⏳ VİOP VADE SONU: " + L.join(" · ") + " → açık pozisyonu çevir/kapat"; } catch (e) { console.error("Vade:", e.message); }
  try { const ks = posKeys(st); if (ks.length) { const P = {}; for (const k of ks) { const d = await fetchDaily(k).catch(() => []); if (d.length) P[k] = d.at(-1).close; for (const w of Object.values(st.war || {})) if (w.sym === k) { const v = hvNow(d); if (v) w.v = +v.toFixed(3); } }
      const E = posEval(st, P); if (E.length) m += "\n\n📑 VADELİ / VARANT POZİSYONLARIN\n" + E.map(x => x.line).join("\n"); } } catch (e) { console.error("Pozisyonlar:", e.message); }
  try { const R = []; for (const sym of [...new Set([...VIOPSET, ...posKeys(st)])]) { const en = await earnDays(sym, st).catch(() => null); if (en == null || en < 0 || en > 7) continue;
      const d = await fetchDaily(sym).catch(() => []), mv = d.slice(-253).map((b, i, a) => i ? Math.abs(b.close / a[i - 1].close - 1) * 100 : 0).slice(1).sort((x, y) => x - y); if (mv.length < 100) continue;
      R.push({ sym, en, p95: +mv[Math.floor(mv.length * 0.95)].toFixed(1), mx: +mv.at(-1).toFixed(1), mine: posKeys(st).includes(sym) }); }
    if (R.length) { _site.earnRisk = R; m += "\n\n🗓 BİLANÇO HAFTASI (VİOP/varant riski · son 1 yılda günlerin %5'i ±p95'i aştı)\n" + R.sort((a, b) => a.en - b.en).map(x => `${x.mine ? "⚠ " : ""}${x.sym}: ${x.en} gün sonra · tipik büyük gün ±%${x.p95} · en büyük ±%${x.mx}${x.mine ? " (pozisyonun var)" : ""}`).join("\n"); } } catch (e) { console.error("Bilanço haftası:", e.message); }
  try { if (!st.xiS || Date.now() - st.xiS.d > 7 * 864e5) { const S_ = xiStats(await fetchRange("XU030", "5m", "60d")); if (S_.length) st.xiS = { d: Date.now(), rows: S_ }; } } catch (e) { console.error("XU030 kısa vade ölçümü:", e.message); }
  try { const X = await assetSig("XU030"); if (X) { _site.xu30 = { ...X, code: viopCode("XU030"), xs: st.xiS?.rows || null }; m += `\n\n📈 VİOP ENDEKS (${viopCode("XU030")})\n` + assetLine(X) + (X.dir !== "NÖTR" ? `\n→ ${X.dir === "AL" ? "yükseliş beklentisi: alış (uzun)" : "düşüş beklentisi: satış (kısa)"} · kaldıraçlı, teminat riski` : ""); } } catch (e) { console.error("XU030:", e.message); }
  try { const M = []; for (const k of ["XAU", "XAG", "XPD"]) { const a = await assetSig(k); if (a) M.push({ ...a, news: await yahooHeadlines(k, 2) }); }
    if (M.length) { _site.metals = M; m += "\n\n🥇 DEĞERLİ METALLER (ons, USD · teknik motor)\n" + M.map(a => assetLine(a) + a.news.map(h => `\n   📰 ${h.t}`).join("")).join("\n"); } } catch (e) { console.error("Metaller:", e.message); }
  if (_vixNote) m += "\n\n" + _vixNote;
  try { const k = await shortTermC(), tl = themeLine(k), ml = moversLine(k); if (tl) m += "\n\n" + tl; if (ml) m += "\n\n" + ml; _site.themes = k?.themes || null; _site.movers = k?.movers || null; } catch (e) { console.error("Temalar:", e.message); }
  try { const C = await calendarBuild(st); _site.takvim = C; const cl = calLine(C); if (cl) m += "\n\n" + cl; } catch (e) { console.error("Takvim:", e.message); }
  try { const R = await riskRadar(await shortTermC()); _site.radar = R; m += "\n\n" + radarLine(R); } catch (e) { console.error("Risk radarı:", e.message); }
  try { const P = await portfoyRiskCanli(await gistGet(PAPER_FILE, null), fetchDaily); if (P) { _site.portRisk = P; m += "\n\n" + portfoyRiskSatir(P); } } catch (e) { console.error("Portföy riski:", e.message); }   /* 🛡 D12/D14 gölge (bot/risk-golge.mjs) */
  try { const R = piyasaRozet(await fetchDaily("XU100"), istDay); if (R) { _site.ibd = R; m += "\n" + piyasaRozetSatir(R); } } catch (e) { console.error("IBD rozeti:", e.message); }   /* E19 bilgi rozeti (bot/egitim.mjs) */
  try { const V = vadePicks(await shortTermC(), _site.wma || [], st.lastScan); _site.vade = V; const head = m.indexOf("\n\n"); m = m.slice(0, head) + "\n\n" + vadeMsg(V) + m.slice(head); } catch (e) { console.error("Vade listeleri:", e.message); }
  // 💼 PORTFÖYÜM en üstte (son taramanın SAT / GÜÇLÜ SAT sinyalleriyle)
  try { if (st.my && Object.keys(st.my).length) { const ls = st.lastScan || {}, sg = (ls.sat || []).map(sym => ({ sym, signal: "SAT", bigDrop: (ls.gz || []).some(g => g.sym === sym && g.tier === "GÜÇLÜ SAT") }));
    const pm = (await myMsg(st, sg)).replace(/\n\nYalnız ölçülmüş çıkış uyarıları kullanılır\. ⚠ Yatırım tavsiyesi değildir\.$/, ""), head = m.indexOf("\n\n"); m = m.slice(0, head) + "\n\n" + pm + m.slice(head); } } catch (e) { console.error("Portföyüm:", e.message); }
  return m + "\n\n⚠ Yatırım tavsiyesi değildir.";
}
// 🩺 SESSİZ BAYATLAMA BEKÇİSİ (2026-12-08, ABD önerisi 7): MCP önbelleği/endeks taraması 4 Aralık'tan beri yazılmıyordu ve kimse fark etmedi.
// Gün sonunda gist dosyalarının ts'i sınırla kıyaslanır → bayatsa günde 1 🩺 uyarı + site sağlık kartı (st.bayat). Backtest 8 günü geçtiyse iş akışı BİR kez tetiklenir.
export const BEKCI = { "eagle_mcp.json": [2, "MCP önbelleği (Hisse Kartı)"], "eagle_index.json": [2, "Endeks taraması"], "eagle_fund.json": [3, "F/K verisi"], "eagle_backtest.json": [8, "Haftalık backtest"] };
export function bayatlar(yas, now = Date.now()) { return Object.entries(BEKCI).filter(([f, [g]]) => yas[f] && now - yas[f] > g * 864e5).map(([f, [g, ad]]) => ({ f, ad, gun: Math.floor((now - yas[f]) / 864e5), sinir: g })); }
async function bekci(st) {
  const yas = {}; for (const f of Object.keys(BEKCI)) { const o = await gistGet(f, null); if (o && o !== READ_FAILED && o.ts) yas[f] = o.ts; }
  const B = bayatlar(yas), d = istDayOf(Date.now()); st.bayat = B.length ? { d, l: B } : undefined; if (!B.length || st.bayatDay === d) return B.length;
  st.bayatDay = d; let bt = "";
  if (B.some(x => x.f === "eagle_backtest.json") && process.env.GH_TOKEN && process.env.GITHUB_REPOSITORY) { try { const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/backtest.yml/dispatches`, { method: "POST", headers: { Authorization: "Bearer " + process.env.GH_TOKEN, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main" }) }); bt = r.ok ? "\nBacktest yeniden başlatıldı." : `\nBacktest başlatılamadı (HTTP ${r.status}).`; } catch { bt = "\nBacktest başlatılamadı."; } }
  await sendTG(`🩺 SİSTEM UYARISI · bayat veri\n` + B.map(x => `• ${x.ad}: ${x.gun} gündür yazılmadı (sınır ${x.sinir} gün)`).join("\n") + (B.some(x => /mcp|index/.test(x.f)) ? `\nMCP: ${mcpHealth.last || "neden bilinmiyor"} · node tools/live.mjs` : "") + bt);
  return B.length;
}
async function runSummaryMode() {
  const st = await gistGet(PAPER_FILE, null), istD = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  if (!st || st === READ_FAILED || typeof st.cash !== "number") { console.error("Gün sonu: gist okunamadı"); return; }
  if (st.eodDone === istD && process.env.MODE !== "summary") { console.log("Gün sonu özeti bugün zaten gönderildi."); return; }
  // FİKİR KARNESİ: açık fikirleri sonuçlandır (HEDEF / STOP / SÜRE, R katı), bugünün kısa vade fikirlerini kaydet, eşiği ayarla
  let karne = "";
  try {
    const b = await ideasEval();
    if (b) {
      karne = karneText(b, 30); _site.karneP = { ...karneStats(b), kalT: (() => { try { return perfStats(st).kal; } catch { return null; } })() };
      st.muted = muteCalc(b); setMuted(st); const mt = mutedText(st.muted); if (mt) karne += "\n" + mt;
      const old = st.alertMinConf || 65, nw = tuneMinConf(b, old);
      if (nw !== old) { st.alertMinConf = nw; karne += `\n🎚 Yeni AL bildirimi eşiği: puan ≥${nw} (karne: puan ${old} eşiğinde ortalama R ≤ 0; yalnız sıkılaşır)`; }
    }
    const k = await shortTermC();
    if (k) await ideasAdd(kvList(k, true).map(r => ({ k: "KV", sym: r.sym, d: k.day, e: r.c, s: r.stop, t: r.tgt, h: 3, why: r.why })));
    if (k) await ideasAdd((k.ew || []).map(r => ({ k: "EW", src: r.k, sym: r.sym, d: k.day, e: r.c, s: r.stop, t: r.tgt, h: r.k === "W3" || r.k === "TRI" ? 20 : 10, why: r.why })));
    if (k) await ideasAdd((k.trend || []).filter(r => r.s52).map(r => { const l = vLev(20, r.c, r.atr); return { k: "S52", sym: r.sym, d: k.day, e: r.c, s: l.stop, t: l.tgt, h: 20 }; }));
    if (k?.ma20) st.ma20 = { made: k.day, items: k.ma20, hit: [] };   // ertesi işlem günü seansta izlenir
  } catch (e) { console.error("Fikir karnesi:", e.message); }
  // KAPANIŞ FİYATLARI (2026-12-01 hatası): toplu günlük dosya (eagle_ohlc) son seans taramasında (~17:45) kalıyordu → 18:10 kapanışı yerine
  // seans içi fiyatlar görünüyordu (30 Kasım: 19 hissenin 15'inde fark). Gün sonunda kapanışla yeniden yazılır.
  try { const dm = new Map(), L = [...new Set(syms)]; for (let i = 0; i < L.length; i += CONC) await Promise.all(L.slice(i, i + CONC).map(async s => { const d = await fetchDaily(s).catch(() => []); if (d.length > 30) dm.set(s, d); }));
    if (dm.size >= 50) console.log(`Kapanış fiyatlarıyla günlük dosya: ${dm.size} hisse ${await ohlcSave(dm) ? "yazıldı" : "YAZILAMADI"}`); } catch (e) { console.error("Kapanış ohlc:", e.message); }
  try { await flushQ(st); } catch (e) { console.error("Bildirim kuyruğu:", e.message); }   // seansın son 90 dk birikimi
  const _ds = await daySummary(st), ok = await sendTG(_ds + (karne ? "\n\n" + karne : ""), { aksam: true });   /* 🔕 akşam özeti Telegram'a gider */
  try { const v = _site.vade?.["3g"]?.al || []; await pushAll(st, "🌇 Gün sonu özeti", (v.length ? "2–3 gün: " + v.slice(0, 3).map(x => x.sym).join(", ") : "Gün sonu özeti Telegram'da") + (st.my && Object.keys(st.my).length ? " · portföy kontrol edildi" : ""), "gunsonu"); } catch (e) { console.error("Push:", e.message); }
  try { const R = await mcpReco(st); _site.mcp = { ok: R.ok, err: R.err, sc: R.sc, an: Object.fromEntries(Object.entries(R.an).map(([s, a]) => [s, { c: anTr(a.consensus), b: (a.strong_buy || 0) + (a.buy || 0), h: a.hold || 0, s: (a.sell || 0) + (a.strong_sell || 0), mt: a.mean_target, px: R.px[s] }])) }; await sendTG(mcpRecoMsg(R)); } catch (e) { console.error("MCP önerileri:", e.message); }
  try { await mcpCacheBuild(st); } catch (e) { console.error("MCP önbelleği:", e.message); }   // uygulamanın Hisse Kartı / ENDEKS TARA verisi (gün sonu kapanışıyla)
  try { await bekci(st); } catch (e) { console.error("Bekçi:", e.message); }   /* 🩺 sessiz bayatlama bekçisi (#175) */
  try { await liveSave(); } catch (e) { console.error("Canlı fiyat:", e.message); }   // kapanış fiyatları (uygulama listesi/1G grafiği)
  try { await m15Save(true); } catch (e) { console.error("15 dk mum:", e.message); }   // gün sonu: kapanış mumları + haftalık arşiv
  try { await histSave(); } catch (e) { console.error("Uzun dönem grafik:", e.message); }
  // site verisi: kısa vade, MA20 limit, 200 HMA, karne, model portföy (gün sonu)
  try { const k = await shortTermC(); await siteSave({ kisa: k ? { day: k.day, ayi: (await x30Ayi()) || undefined, rev: k.rev, xDay: k.xDay, upMkt: k.upMkt, al: kvList(k), ma20: isMuted("MA20") ? [] : k.ma20 || [], weak: k.weak.map(r => ({ sym: r.sym, dr: r.dr })), ew: (k.ew || []).filter(r => !isMuted("EW:" + r.k)).slice(0, 12).map(r => ({ sym: r.sym, c: r.c, why: r.why, m: r.m, stop: r.stop, tgt: r.tgt })), paw: (k.paw || []).map(r => ({ sym: r.sym, k: r.k, t: r.t })), ews: (k.ews || []).map(r => ({ sym: r.sym, why: r.why, m: r.m, lv: r.lv })) } : null,
      wma: _site.wma || [], vade: _site.vade || null, radar: _site.radar || null, bench: _site.bench || null, denendi: DENOZ, health: st.health || null, bayat: st.bayat || null, pushLast: st.pushLast || null, pushLog: (st.pushLog || []).filter(x => x.ok > 0), bot: await tgUser(st), xu100: await xu100List(st), lig: await (async () => { try { const b = await ideasLoad(); return b ? srcVerdict(b).slice(0, 20) : null; } catch { return null; } })(), vade: { pay: viopCodes("THYAO").map(x => x.slice(-4)), endeks: viopCodes("XU030").map(x => x.slice(-4)) }, xu30: _site.xu30 || null, metals: _site.metals || null, viop: [...VIOPSET], tem: Object.fromEntries([...VIOPSET, "XU030D", ...METALK].filter(k => TEM[k]).map(k => [k, { s: TEM[k].s, p: TEM[k].p, src: TEM[k].src }])), earnRisk: _site.earnRisk || null, rf: st.rf || null, themes: _site.themes || null, movers: _site.movers || null, takvim: _site.takvim || null, karneP: _site.karneP || null, muted: st.muted || {}, mcp: _site.mcp || null, karne: karne || "", model: st.mp || null, mpHist: st.mpHist || [], mpPerf: await mpPerf(st).then(p => p && { m: { since: p.m.since, day: p.m.day }, q: { since: p.q.since, day: p.q.day }, xSince: p.xSince }).catch(() => null) }); } catch (e) { console.error("Site verisi:", e.message); }
  // 🚦 Canlı kurallar + giriş farkı (ABD, 2026-12-07): haftalık karnede onaylı bayrakların canlı ort. R'si ve geri alma eşiği
function kuralSatir(st) {
  const M = mergeTrades(st.trades || [], st.pos || {}), K = bayrakKarne(M, BAYR.acik || []), G = kaymaKarne(M), r = x => (x >= 0 ? "+" : "") + x.toFixed(2);
  return (K.length ? "\n\n🚦 CANLI KURALLAR\n" + K.map(k => `${(BAYR.acik.find(b => b.bayrak === k.bayrak) || {}).sen || k.bayrak} · ${k.n} poz · ort. R ${k.n ? r(k.avgR) : "–"} · geri alma < ${k.esik ?? "?"} · ${k.durum}`).join("\n") : "")
    + (G.n ? `\n📏 Giriş farkı: ${G.n} poz · ort. %${r(G.ort)} · medyan %${r(G.med)}` : "");
}
  // HAFTALIK KARNE (Cuma): haftanın fikir karnesi + AI TRADER / model portföy / XU100 haftası — tek mesaj
  if (ok && new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", weekday: "short" }).format(new Date()) === "Fri") {
    try {
      const b = await ideasLoad(), eqL = st.equityLog || [], w0 = eqL.length > 5 ? eqL[eqL.length - 6].eq : eqL[0]?.eq, w1 = eqL.at(-1)?.eq;
      const x = await fetchDaily("XU100").catch(() => []), xw = x.length > 5 ? (x.at(-1).close / x.at(-6).close - 1) * 100 : null, p = await mpPerf(st);
      await sendTG(`📅 HAFTALIK KARNE · ${fmtTime()}\n\n` + (b ? karneText(b, 7) : "Karne okunamadı.")
        + `\n\n📊 AI TRADER hafta: ${w0 && w1 ? pct((w1 / w0 - 1) * 100) : "?"} · 🏛 XU100 hafta: ${pct(xw)}`
        + (p ? `\n💼 Model portföy (${st.mp.date} tarihinden beri): aylık ${pct(p.m.since)} · 3 aylık ${pct(p.q.since)} · XU100 ${pct(p.xSince)}` : "")
        + kuralSatir(st) + "\n\n⚠ Yatırım tavsiyesi değildir.");
    } catch (e) { console.error("Haftalık karne:", e.message); }
  }
  try { if (ok && new Date(Date.now() + 3 * 3600e3).getUTCDay() === 5 && st.lastWeekRep !== weekKey(Date.now())) { const b = await ideasLoad(); if (b && await sendTG(weekReport(st, b))) { st.lastWeekRep = weekKey(Date.now()); await siteSave({}); } } } catch (e) { console.error("Haftalık özet:", e.message); }   /* siteSave: haftalık özet siteye hemen (#172) */
  // YALNIZ seans kapandıktan sonra (≥18:00) "bugün gönderildi" işaretlenir: gün içinde elle test özeti gerçek gün sonunu ATLATMASIN (30 Kasım hatası)
  const _im = (new Date().getUTCHours() * 60 + new Date().getUTCMinutes() + 180) % 1440;
  if (ok) { hMark(st, "eod"); st.lastSummaryDay = istD; if (_im >= closeMin(istD)) st.eodDone = istD; await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); }
  console.log(`Gün sonu özeti ${ok ? "gönderildi" : "GÖNDERİLEMEDİ"}`);
}
// ---------- FİKİR KARNESİ (ABD botundan): gönderilen her fikir kaydedilir, ufku dolunca günlük mumlarla sonuçlanır ----------
// Fikir: { k: AL|TETIK|DONUS|GUCLU, sym, d (giriş günü), e (giriş), s (stop), t (hedef), h (ufuk, işlem günü), conf? }
// Sonuç: giriş gününden SONRAKİ mumlarda önce stop'a bakılır (aynı mumda ikisi = STOP, temkinli), sonra hedef; ufuk dolarsa SÜRE (kapanıştan).
const IDEAS = "eagle_ideas.json", _newIdeas = [];
async function ideasLoad() { const x = await gistGet(IDEAS, { open: [], closed: [] }); return x === READ_FAILED || !x ? null : { open: x.open || [], closed: x.closed || [] }; }
async function ideasAdd(items) {
  if (!items.length) return; const b = await ideasLoad(); if (!b) return;
  const key = i => i.k + ":" + i.sym + ":" + i.d, have = new Set([...b.open, ...b.closed].map(key)), acik = new Set(b.open.map(i => i.k + ":" + i.sym));   /* 2026-12-07 fb: aynı tür + hisse fikri açıkken yeniden yazılmaz (AL her gün "yeni" sayılıyordu → tek düşüş 2–3 stop sayılıyordu: MEGMT, HUNER) */
  let n = 0; for (const i of items) if (!have.has(key(i)) && !acik.has(i.k + ":" + i.sym) && i.e > i.s && i.t > i.e) { b.open.push(i); have.add(key(i)); acik.add(i.k + ":" + i.sym); n++; }
  if (n) await gistPut({ [IDEAS]: { content: JSON.stringify(b) } });
}
async function ideasEval() {
  const b = await ideasLoad(); if (!b) return null;
  const still = [], cache = new Map(), bars = s => cache.get(s) || cache.set(s, fetchDaily(s).catch(() => [])).get(s);   // sembol başına TEK çekim
  for (const i of b.open) {
    const after = (await bars(i.sym)).filter(x => istDayOf(x.ts) > i.d); let res = null;
    for (let n = 0; n < after.length; n++) { const x = after[n];   // cd = sonucun GERÇEKLEŞTİĞİ gün (eskiden verinin son günüydü → 30 günlük karne penceresi kayıyordu)
      if (x.low <= i.s) { res = { r: "STOP", x: i.s, cd: istDayOf(x.ts) }; break; } if (x.high >= i.t) { res = { r: "HEDEF", x: i.t, cd: istDayOf(x.ts) }; break; } if (n + 1 >= i.h) { res = { r: "SÜRE", x: x.close, cd: istDayOf(x.ts) }; break; } }
    if (res) b.closed.push({ ...i, ...res, R: +((res.x - i.e) / (i.e - i.s)).toFixed(2) }); else still.push(i);
  }
  b.open = still; b.closed = b.closed.slice(-2000);   /* 2026-12-11 kullanıcı "KAL/KAPAT verisinin genişliğini arttır": 500 → 2000 sonuç */
  await gistPut({ [IDEAS]: { content: JSON.stringify(b) } });
  return b;
}
const KN = { AL: "🔔 Yeni AL", TETIK: "🎯 Takip tetiği", KV: "⚡ Kısa vade AL", MA20: "📌 MA20 limit", DONUS: "🔄 Dönüş günü", GUCLU: "🚀 Güçlü kapanış", RSI2: "🔄 RSI2 dönüşü", EW: "📐 Elliott", S52: "📈 52 hafta zirvesi" };
function karneText(b, days) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), c = b.closed.filter(x => x.cd >= lim);
  if (!c.length) return `📒 KARNE (${days} gün): henüz sonuçlanan fikir yok · açık ${b.open.length}`;
  const g = {}; for (const x of c) (g[x.k] = g[x.k] || []).push(x);
  return `📒 KARNE (${days} gün · açık ${b.open.length})\n` + Object.entries(g).map(([k, a]) => `${KN[k] || k}: ${a.length} fikir · hedef ${a.filter(x => x.r === "HEDEF").length} · stop ${a.filter(x => x.r === "STOP").length} · süre ${a.filter(x => x.r === "SÜRE").length} · isabet %${Math.round(a.filter(x => x.R > 0).length / a.length * 100)} · ort ${(a.reduce((p, x) => p + x.R, 0) / a.length).toFixed(2)}R`).join("\n");
}
// 📒 CANLI KARNE PANELİ (site): kaynak başına sonuç + birikimli R eğrisi + son sonuçlananlar. R = (çıkış − giriş) / (giriş − stop).
function myKarne(st, b, days = 90) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), L = (st.myLog || []).filter(x => x.d1 >= lim);
  const S = a => a.length ? { n: a.length, w: a.filter(v => v > 0).length, m: a.reduce((p, v) => p + v, 0) / a.length } : null;
  const me = S(L.map(x => x.r)), bot = S((b?.closed || []).filter(x => x.cd >= lim && x.e > 0 && x.x > 0).map(x => (x.x / x.e - 1) * 100));
  const ln = (t, o) => o ? `${t}: ${o.n} işlem · isabet %${Math.round(o.w / o.n * 100)} · ort. ${pct(o.m)}` : `${t}: henüz sonuç yok`;
  let m = `🧾 KARNEM (son ${days} gün)\n${ln("👤 Senin kararların", me)}\n${ln("🦾 Bot fikirleri", bot)}`;
  if (me && bot) m += `\n→ ${me.m >= bot.m ? "Senin kararların botun önünde" : "Bot fikirleri senin önünde"} (fark ${Math.abs(me.m - bot.m).toFixed(2)} puan/işlem)`;
  if (L.length) m += "\n\nSon kararların:\n" + L.slice(-8).reverse().map(x => `• ${x.sym} ${x.e}→${x.x}₺ ${pct(x.r)} (${x.d1})`).join("\n");
  return m + "\n\nKayıt: /ekle SEMBOL FİYAT ile aç, /cikar SEMBOL [FİYAT] ile kapat.";
}
// 📆 HAFTALIK ÖZET + KAL/KAPAT (ABD botundan): Cuma gün sonu + /haftaozet. Kaynak başına 90 gün: n, ort. R, %90 güven aralığı → karar.
function srcVerdict(b, days = 90) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), g = {};
  for (const x of b?.closed || []) if (x.cd >= lim && typeof x.R === "number") (g[srcKey(x)] = g[srcKey(x)] || []).push(x.R);
  return Object.entries(g).map(([k, a]) => { const n = a.length, m = a.reduce((p, v) => p + v, 0) / n, sd = n > 1 ? Math.sqrt(a.reduce((p, v) => p + (v - m) ** 2, 0) / (n - 1)) : 0, h = 1.645 * sd / Math.sqrt(n), lo = m - h, hi = m + h;
    const auto = k === "AL" || k === "TETIK";   // AL/TETİK: eşik ayarıyla (tuneMinConf) yönetilir, susturulmaz
    const v = n < 20 ? "VERİ AZ" : auto ? "EŞİK AYARI" : hi < 0 ? "KAPAT (kanıtlı)" : m <= 0 ? "KAPAT (susturuldu)" : lo > 0 ? "KAL (kanıtlı)" : "KAL (belirsiz)";
    return { k, n, m: +m.toFixed(2), lo: +lo.toFixed(2), hi: +hi.toFixed(2), v }; }).sort((a, b) => b.m - a.m);
}
/* ⚖ KAL / KAPAT (2026-12-11 kullanıcı "genişliğini arttır, gerekirse geriye dönük ölç"): canlı pencere 90 → 365 gün; canlıda <20 sonuç varsa
   karar geriye dönük ölçümden (tools/kv-geri.mjs, aynı kod, ~1,7 yıl) gelir ve "geçmiş" diye yazılır. Susturma (isMuted) yalnız canlı karneyle kalır. */
function kalKapat(b, G = KVGERI) {
  const L = Object.fromEntries(srcVerdict(b, 365).map(x => [x.k, x])), H = Object.fromEntries((G?.V || []).map(x => [x.k, x])), r = x => `${x.n} · R ${x.m} [${x.lo}…${x.hi}]`;
  const K = [...new Set([...Object.keys(L), ...Object.keys(H)])].map(k => { const l = L[k], h = H[k], v = l && l.n >= 20 ? l.v : h ? h.v.replace("(susturuldu)", "(ort. ≤ 0)") + ", geçmişe göre" : l.v; return { k, l, h, v, m: (l && l.n >= 20 ? l : h || l).m }; }).sort((p, q) => q.m - p.m);
  if (!K.length) return "";
  return `\n\n⚖ KAL / KAPAT (ort. R ve %90 güven aralığı · canlı son 365 gün · geçmiş ${G?.pencere || "-"} aynı kodla; ≥20 sonuçla karar)\n` + K.map(x => `${/^KAL/.test(x.v) ? "🟢" : /^KAPAT/.test(x.v) ? "🔴" : "⚪"} ${x.k.replace(/^(KV|EW):/, "")}: canlı ${x.l ? r(x.l) : "yok"} · geçmiş ${x.h ? r(x.h) : "yok"} → ${x.v}`).join("\n");
}
function weekReport(st, b) {
  const wk = weekKey(Date.now()), C = (b?.closed || []).filter(x => x.cd >= wk), cnt = r => C.filter(x => x.r === r).length;
  const eqL = st.equityLog || [], e0 = [...eqL].reverse().find(x => x.d < wk)?.eq, e1 = eqL.at(-1)?.eq;
  let m = `📆 HAFTALIK ÖZET (${wk} haftası)\n🦾 Sonuçlanan bot fikri: ${C.length}${C.length ? ` · hedef ${cnt("HEDEF")} · stop ${cnt("STOP")} · süre ${cnt("SÜRE")} · ort. R ${(C.reduce((p, x) => p + (x.R || 0), 0) / C.length).toFixed(2)}` : ""}`;
  if (e0 > 0 && e1 > 0) m += `\n💼 Sanal trader bu hafta: ${pct((e1 / e0 - 1) * 100)} (${Math.round(e1).toLocaleString("tr-TR")}₺)`;
  const bl = benchLine(st); if (bl) m += "\n" + bl;
  { const nl = nakitLine(nakitKarsi(st)); if (nl) m += "\n" + nl; }
  m += kalKapat(b);
  return m;
}
function muteCalc(b, days = 90, minN = 20) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), g = {};
  for (const x of b?.closed || []) if (x.cd >= lim && x.k !== "AL" && x.k !== "TETIK" && typeof x.R === "number") (g[srcKey(x)] = g[srcKey(x)] || []).push(x.R);
  const out = {}; for (const [k, a] of Object.entries(g)) { const r = a.reduce((p, v) => p + v, 0) / a.length; if (a.length >= minN && r <= 0) out[k] = { n: a.length, r: +r.toFixed(2) }; }
  return out;
}
const mutedText = m => { const e = Object.entries(m || {}); return e.length ? "🔇 Susturulan kaynaklar (karne: 90 günde ≥20 sonuç, ort. R ≤ 0; düzelirse kendiliğinden açılır): " + e.map(([k, v]) => `${k.replace(/^(KV|EW):/, "")} (${v.n} fikir, ort. R ${v.r})`).join(" · ") : ""; };
// EŞİK AYARI (ABD botundan): son 90 gün ≥20 sonuçlanmış AL fikri olan eşiklerden; mevcut eşikte ort. R ≤ 0 ise ort. R > 0 olan EN DÜŞÜK
// daha yüksek eşik seçilir. Yalnız SIKILAŞIR (bot kendi kendine gevşemez).
function tuneMinConf(b, cur) {
  const lim = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), a = b.closed.filter(x => x.k === "AL" && x.cd >= lim && x.conf != null);
  const st_ = t => { const s = a.filter(x => x.conf >= t); return { n: s.length, r: s.length ? s.reduce((p, x) => p + x.R, 0) / s.length : 0 }; };
  const c = st_(cur); if (c.n < 20 || c.r > 0) return cur;
  for (const t of [75, 85, 90]) if (t > cur) { const s = st_(t); if (s.n >= 20 && s.r > 0) return t; }
  return cur;
}
// MAKRO TAKVİM: TCMB PPK (bot/macro.json) + TÜİK enflasyon (her ayın 3'ü; hafta sonuysa ilk iş günü) 10:00
function macroToday(d) {
  const out = [];
  if ((MACRO.ppk || []).includes(d)) out.push("TCMB faiz kararı 14:00");
  const [y, mo] = d.split("-").map(Number); let c = new Date(Date.UTC(y, mo - 1, 3)); while ([0, 6].includes(c.getUTCDay())) c = new Date(c.getTime() + 864e5);
  if (c.toISOString().slice(0, 10) === d) out.push("TÜİK enflasyon verisi 10:00");
  return out;
}
const istHM = () => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); return +p.find(x => x.type === "hour").value * 60 + +p.find(x => x.type === "minute").value; };
export function endeksGeri(closed, xu, now = Date.now()) { const lim = new Date(now - 56 * 864e5).toISOString().slice(0, 10), gun = b => new Date(b.ts + 3 * 3600e3).toISOString().slice(0, 10);
  const px = d => { let v = null; for (const b of xu || []) { if (gun(b) > d) break; v = b.close; } return v; };
  const A = (closed || []).filter(x => x.k === "AL" && x.cd >= lim && x.e > 0 && x.x > 0).map(x => { const a = px(x.d), b = px(x.cd); return a > 0 && b > 0 ? (x.x / x.e - b / a) * 100 : null; }).filter(Number.isFinite);
  if (A.length < 10) return { n: A.length, zayif: false }; const m = A.reduce((p, q) => p + q, 0) / A.length; return { n: A.length, fark: +m.toFixed(1), zayif: m < 0 }; }
const egLine = g => g?.zayif ? `⚠ Son 8 haftada sonuçlanan ${g.n} AL fikri XU100'ün ortalama %${Math.abs(g.fark).toString().replace(".", ",")} gerisinde kaldı: yeni AL'lerde temkin (bilgi, karar etkisiz)` : "";
/* 🐻 XU030 düşüş rejimi (2026-12-08 kullanıcı): kapanış 200 gün ortalamasının altında → "Yeni AL" mesajına "XU030 düşüş rejiminde" satırı; rejim bitince satır yok.
   Ölçüm (portfolio-sim --alolc, 2 yıl, XU100 < MA200): düşüş rejiminde AL isabet %16, ort. R −0,51 (yükselişte %44, +0,11) */
let _x30 = null; async function x30Ayi() { if (_x30 != null) return _x30; try { const c = (await fetchDaily("XU030")).map(b => b.close).filter(v => v > 0); _x30 = c.length >= 200 && c.at(-1) < c.slice(-200).reduce((a, b) => a + b, 0) / 200; } catch { _x30 = false; } return _x30; }
const moversLine = k => { const M = k?.movers; if (!M) return ""; const f = a => a.slice(0, 5).map(r => `${r.sym} ${pct(r.dr)}`).join(", ");
  return `🚀 GÜNÜN HAREKETLİLERİ: yükselen ${f(M.up)}\n   düşen ${f(M.down)}` + (M.vol.length ? `\n   olağandışı hacim: ${M.vol.slice(0, 5).map(r => `${r.sym} ${r.vr}× (${pct(r.dr)})`).join(", ")}` : "") + "\n   (bilgi; gün ≤−%4 düşenler 3 günde piyasanın ~%1.3 gerisinde kalıyor)"; };
const themesMsg = k => !k?.themes?.length ? "🎨 Tema verisi alınamadı." : `🎨 TEMALAR · ${fmtTime()}\n(1 aylık getiriye göre · 1G / 1H / 1A / 3A · eşit ağırlık)\n` + k.themes.map((t, i) => `${i + 1}. ${t.n}: ${pct(t.d1)} / ${pct(t.w1)} / ${pct(t.m1)} / ${pct(t.m3)} · lider ${t.lead}`).join("\n") + "\n\nÖlçüm (5 yıl): en güçlü 3 temanın hisseleri 10g +%0.5, en zayıf 3 temanınki 10g −%0.6.";
// 📅 TAKVİM (The New Money listesi): 30 gün — TCMB/TÜİK (macro.json kuralı) + Borsa MCP ekonomik takvim (TR ve ABD, yüksek önem) + bilanço tarihleri
// (takip listesi, portföy, son taramanın AL hisseleri; get_earnings). Bilgi — işlem kuralı değil.
async function calendarBuild(st) {
  const today = istDayOf(Date.now()), end = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), ev = [];
  for (let t = Date.now(); ; t += 864e5) { const d = istDayOf(t); if (d > end) break; for (const x of macroToday(d)) ev.push({ d, t: x, c: "TR", k: "makro" }); }
  for (const c of ["TR", "US"]) { const r = await mcpCall("get_economic_calendar", { country: c, period: "1m" }, 25000);
    for (const e of (Array.isArray(r?.events) ? r.events : [])) if (e.date >= today && e.date <= end && (e.importance === "high" || c === "TR")) ev.push({ d: e.date, t: String(e.event || "").replace(/\s+/g, " ").trim(), c, k: "ekonomi", imp: e.importance, prev: e.previous ?? null }); }
  const list = [...new Set([...WATCH.filter(s => !/^X(BANK|U\d{3}|USIN|UMAL|UHIZ)$/.test(s)), ...Object.keys(st?.my || {}), ...(st?.lastScan?.al || [])])].slice(0, 30);
  for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(async s => { const r = await mcpCall("get_earnings", { symbol: s, market: "bist" }, 20000); const d = r?.next_earnings_date;
    if (d && d >= today && d <= new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10)) ev.push({ d, t: `${s} bilanço`, c: "TR", k: "bilanço", sym: s }); }));
  const seen = new Set(); return ev.filter(e => { const key = e.d + e.t; return seen.has(key) ? false : seen.add(key); }).sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0);
}
const calLine = ev => { const soon = ev.filter(e => e.d <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) && (e.k !== "ekonomi" || e.c === "TR" || e.imp === "high"));
  return soon.length ? "📅 7 GÜNLÜK TAKVİM: " + soon.slice(0, 10).map(e => `${e.d.slice(8, 10)}.${e.d.slice(5, 7)} ${e.c === "US" ? "🇺🇸 " : ""}${e.t}`).join(" · ") : ""; };
// 🛰 RİSK RADARI (kullanıcı isteği 2026-11-29) — BİLGİ PANELİ, işlem kararı DEĞİL. Eşikler önceden sabit (standart değerler).
// ÖLÇÜM (5 yıl, radar.mjs; olay = XU100 sonraki 20 günde ≥%10 düşüş, taban TL %12.2 / dolar %17.5): hiçbir gösterge tabandan anlamlı iyi değil
// (en iyisi MOVE 20g +%25: ×1.3 TL / ×1.2 $), düşüşlerin %57–60'ı alarm YOKKEN geldi, 2+ alarm günlerinden sonra 20g getiri ORTALAMADAN İYİ (+%6.0 vs +%3.4).
async function riskRadar(k) {
  const fred = async id => { try { const t = await (await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) })).text();
    return t.trim().split("\n").slice(1).map(l => l.split(",")).filter(r => r[1] && r[1] !== ".").slice(-40).map(r => ({ d: r[0], c: +r[1] })); } catch { return []; } };
  const [hy, nf, mv, tr, xb, xu] = await Promise.all([fred("BAMLH0A0HYM2"), fred("NFCI"), fetchGlobal("^MOVE").catch(() => []), fetchGlobal("TRY=X").catch(() => []), fetchDaily("XBANK").catch(() => []), fetchDaily("XU100").catch(() => [])]);
  const L = (a, b = 0) => a.length > b ? a[a.length - 1 - b].close ?? a[a.length - 1 - b].c : null, f = (v, d = 2) => v == null ? "?" : (+v).toFixed(d), I = [];
  const hyv = L(hy), hy20 = L(hy, 20); I.push({ n: "ABD yüksek getiri spread'i", v: hyv != null ? `%${f(hyv)}${hy20 != null ? ` (20g ${hyv - hy20 >= 0 ? "+" : ""}${f(hyv - hy20)})` : ""}` : "?", a: hyv != null && (hyv > 5 || (hy20 != null && hyv - hy20 >= 0.75)) });
  const nfv = L(nf); I.push({ n: "Finansal koşullar (NFCI)", v: f(nfv), a: nfv != null && nfv > 0 });
  const mvv = L(mv), mv20 = L(mv, 20); I.push({ n: "MOVE (tahvil oynaklığı)", v: mvv != null ? `${f(mvv, 0)}${mv20 ? ` (20g ${pct((mvv / mv20 - 1) * 100)})` : ""}` : "?", a: mvv != null && (mvv > 130 || (mv20 && mvv / mv20 - 1 >= 0.25)) });
  const trv = L(tr), tr5 = L(tr, 5); I.push({ n: "USD/TRY", v: trv != null ? `${f(trv)}${tr5 ? ` (5g ${pct((trv / tr5 - 1) * 100)})` : ""}` : "?", a: trv != null && tr5 && trv / tr5 - 1 >= 0.05 });
  const rel = xb.length > 20 && xu.length > 20 ? ((L(xb) / L(xb, 20)) / (L(xu) / L(xu, 20)) - 1) * 100 : null; I.push({ n: "Bankalar (XBANK) / XU100, 20g", v: rel == null ? "?" : pct(rel), a: rel != null && rel <= -8 });
  const br = k?.br50 ?? null; I.push({ n: "Genişlik: MA50 üstü hisse", v: br == null ? "?" : `%${br}`, a: br != null && br < 30 });
  return { items: I, n: I.filter(x => x.a).length, of: I.filter(x => x.v !== "?").length };
}
const radarLine = R => `🛰 RİSK RADARI: ${R.n}/${R.of} eşik aşıldı · ` + R.items.map(x => `${x.a ? "⚠ " : ""}${x.n} ${x.v}`).join(" · ") + "\n   (bilgi — 5 yıl ölçümü: bu göstergeler BIST düşüşlerini önceden haber vermedi; işlem kararı için kullanılmaz)";
// 🌪 VIX (kullanıcı isteği 2026-11-29): VIX > 25 → uyarı. ÖLÇÜM (5 yıl, BIST günü için önceki ABD kapanışı): VIX>25 günlerinden sonra XU100 10g getirisi
// her dönemde ≥ normal günler (2025+: +%0.90 vs +%0.36 · ≤2023-06: +%4.08 vs +%2.81), 10 günlük en büyük düşüş daha KÖTÜ DEĞİL (−%3.8 vs −%4.1).
// → AI TRADER boyutu OTOMATİK küçültülmez (ölçüm desteklemiyor); yalnız bilgi + temkin uyarısı.
function gecAL(st, signals) { const m = st?.alIlk?.m; if (!m) return []; const A = new Set(signals.filter(s => s.signal === "AL").map(s => s.sym)), S = new Set(signals.filter(s => s.signal === "SAT").map(s => s.sym));
  return Object.entries(m).filter(([k]) => !A.has(k)).map(([sym, r]) => { const px = _PX[sym] ?? null, ch = px && r.e ? +((px / r.e - 1) * 100).toFixed(1) : null;
    return { sym, ilk: r.h, e: r.e, px, ch, t: r.t, s: r.s, neden: S.has(sym) ? "şimdi SAT" : ch != null && ch > 0 ? "geç kaldı, kovalama" : "teyit zayıfladı, bekle" }; }).sort((a, b) => (b.ch ?? -99) - (a.ch ?? -99)); }
const siteRow = s => { const l = lv(s); return { sym: s.sym, tier: tierOf(s), e: s.price, t: l.tgt, s: l.stop, conf: s.confidence }; };
const HELP = "🦾 KOMUTLAR\n/durum — AI TRADER anlık\n/performans — işlem istatistiği\n/endeks — XU100 + XU030 yön ve rejim\n/model — model portföy ve getirisi\n/takip — takip listesi (12 hisse/endeks)\n/ekle SEMBOL FİYAT [LOT] — kendi portföyüne ekle (çıkış uyarıları gelir)\n/cikar SEMBOL [FİYAT] — portföyünden çıkar (sonuç /karnem'e işlenir)\n/viop — XU030 endeks vadeli önerisi + pay vadeli kontratlar\n/vadeli ekle F_THYAO1226 uzun 315 2 — VİOP pozisyonu izle (/vadeli · /vadeli sil KOD)\n/varant ekle KOD DAYANAK alim KULLANIM GG.AA.YYYY ORAN FİYAT — varant izle (/varant · /varant sil KOD)\n/faiz 38 — TL faizi (varant/hesaplayıcı)\n/favoriler … — uygulama favorilerini takip uyarılarına ekle (uygulamadan tek dokunuş)\n/metaller — altın · gümüş · paladyum (motor + haberler)\n/karnem — senin kararların vs bot fikirleri\n/lig — strateji ligi (90 gün gerçek sonuç)\n/haftaozet — haftalık özet + kaynakların kal/kapat kararı\n/portfoyum — portföyünün durumu ve çıkış uyarıları\n/alarm SEMBOL FİYAT — fiyat alarmı (seansta 5 dk; /alarm liste · /alarm sil SEMBOL)\n/bildirim … — telefon bildirimini aç (uygulamada 📬 → Bildirim ayarları) · /bildirim sil — kapat\n/temalar — 18 temanın 1G/1H/1A/3A performansı\n/piyasa — günün hareketlileri + temalar\n/takvim — 30 günlük ekonomi ve bilanço takvimi\n/hisse SEMBOL — herhangi bir hisse için trade önerisi + Borsa MCP kartı (analist, teknik, F/K, bilanço) (örn. /hisse THYAO)\n/tara — tüm AL/SAT listesi (giriş · hedef · stop)\n/karne — gönderilen fikirlerin sonucu (HEDEF/STOP/SÜRE, 7 ve 30 gün)\n/kural — etiket kuralları (canlı / onay bekliyor / ölçülüyor) · /kural KOD ac|kapat (kanıtlanan kural yalnız onayınla açılır)\n/yorum SEMBOL — Grok ile X (Twitter) duyarlılığı\n/aitest — AI anahtar testi\n\nNot: bot seansta 15 dk'da bir çalışır → cevap en geç ~15 dk içinde; seans dışında bir sonraki çalışmada.";
// 🌅 AÇILIŞ ÖNCESİ RAPOR (2026-12-08, kullanıcı: "yeni bot açılıştan önce rapor iletsin" + "Açılış yönü tahmini ve yeni al'lar gelsin"): işlem günü 09:45 TEK mesaj; tarama/işlem yok.
// Açılış yönü ÖLÇÜLDÜ (bot/acilis-olc.mjs, 2 yıl saatlik ES=F): S&P vadeli BIST kapanışından (15:00 UTC) beri ≤ −%0,3 → açılış %60 aşağı (taban %33), 3 dönemin üçünde de, plasebo %100.
export function acilisTahmin(es, prevDay, nowMs, O = ACO.P2_ES_gece_03) {   // es: saatlik [{ts, close}] · yalnız KAPANMIŞ mumlar (ölçümle aynı)
  const lim = Date.parse(prevDay + "T15:00:00Z"), a = es.filter(x => x.ts + 3600e3 <= lim).at(-1), b = es.filter(x => x.ts + 3600e3 <= nowMs).at(-1);
  if (!a || !b || b.ts <= a.ts || !(a.close > 0) || !(b.close > 0)) return null;
  const ch = b.close / a.close - 1, k = ch <= -0.003 ? "asagi" : ch >= 0.003 ? "yukari" : "notr", r = O?.[k]; if (!r) return null;
  const yuz = v => `%${Math.round(v * 100)}`, ok = { asagi: "↓ AŞAĞI", yukari: "↑ YUKARI", notr: "→ belirgin değil" }[k];
  const kanit = k === "asagi" ? `açılış ${yuz(r.asagiAcilis)} aşağı (normalde ${yuz(O.taban.asagiAcilis)})` : `açılış ${yuz(1 - r.asagiAcilis)} yukarı`;
  return { k, ch, line: `Açılış yönü: ${ok} · S&P vadeli BIST kapanışından beri ${pct(ch * 100)}\n   2 yıl ölçüm, bu durumda: ${kanit} · ort. boşluk ${pct(r.ortBosluk)}` };
}
const prevTradingDay = day => { let t = Date.parse(day + "T12:00:00Z"); for (let i = 0; i < 10; i++) { t -= 864e5; const d = new Date(t).toISOString().slice(0, 10), w = new Date(t).getUTCDay(); if (w && w !== 6 && !isHoliday(d)) return d; } return null; };
async function runPreopenMode() {
  const st = await gistGet(PAPER_FILE, null), d = istDayOf(Date.now());
  if (!st || st === READ_FAILED || typeof st.cash !== "number") { console.error("Açılış öncesi: gist okunamadı — gönderilmedi"); return; }
  if (st.preDay === d) { console.log("Açılış öncesi raporu bugün zaten gönderildi."); return; }
  const pd = prevTradingDay(d), L = [`🌅 AÇILIŞ ÖNCESİ · ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`];
  try { const t = acilisTahmin(await fetchRange("ES=F", "60m", "5d"), pd, Date.now()); if (t) L.push(t.line); } catch (e) { console.error("Açılış yönü:", e.message); }
  const chg = r => r.length >= 2 ? (r.at(-1).close / r.at(-2).close - 1) * 100 : null, g = async s => { try { return await fetchGlobal(s); } catch { return []; } };
  const [sp, nq, vx, tr, au, br] = await Promise.all([g("^GSPC"), g("^IXIC"), fetchVix().catch(() => []), g("TRY=X"), g("GC=F"), g("BZ=F")]), px = (r, n = 2) => r.length ? (+r.at(-1).close).toFixed(n) : "?";
  L.push(`ABD dün: S&P 500 ${pct(chg(sp))} · Nasdaq ${pct(chg(nq))} · VIX ${px(vx, 1)}`);
  L.push(`Kur/emtia: USD/TRY ${px(tr)} (${pct(chg(tr))}) · Altın ${px(au, 0)}$ (${pct(chg(au))}) · Brent ${px(br, 1)}$ (${pct(chg(br))})`);
  if (await x30Ayi()) L.push("XU030 düşüş rejiminde");
  try {   /* YENİ AL: dün ilk kez AL olan (önceki gün AL değil) ve son taramada hâlâ AL olan hisselerin HEPSİ · bugünkü motorla yeniden hesap · kullanıcı 2026-12-08: "hacimce ilk 150 önemsiz, AL varsa belirt" → hacim/puan süzgeci YOK */
    const son = new Set(st.lastScan?.al || []), aday = st.alSeen?.d === pd ? (st.alSeen.s || []).filter(x => son.has(x)) : [], rk = x => { const i = syms.indexOf(x); return i < 0 ? 999 : i; };
    const S = (await Promise.all(aday.map(x => scanOne(x).catch(() => null)))).filter(s => s && s.signal === "AL").sort((a, b) => rk(a.sym) - rk(b.sym));
    L.push(S.length ? `\n🔔 YENİ AL (dün, kapanışta hâlâ AL)\n` + S.map(sigLine).join("\n") : "\n🔔 Yeni AL: yok");
  } catch (e) { console.error("Yeni AL:", e.message); }
  try { const C = (await calendarBuild(st)).filter(e => e.d === d); if (C.length) L.push(`\n📅 Bugün: ` + C.slice(0, 8).map(e => `${e.c === "US" ? "🇺🇸 " : "🇹🇷 "}${e.t}`).join(" · ")); } catch (e) { console.error("Takvim:", e.message); }
  try { const R = await riskRadar(await shortTermC()); if (R.n) L.push(`🛰 Risk radarı: ${R.n}/${R.of} eşik · ` + R.items.filter(x => x.a).map(x => `${x.n} ${x.v}`).join(" · ")); } catch (e) { console.error("Risk radarı:", e.message); }
  const ok = await sendTG(L.join("\n"));
  if (ok !== false) { st.preDay = d; await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); try { await siteSave({ pre: { d, m: L.slice(1).join("\n") } }); } catch (e) { console.error("Site (açılış öncesi):", e.message); } }   /* site = Telegram (eşlik testi) */
  console.log(`Açılış öncesi raporu ${ok !== false ? "gönderildi" : "GÖNDERİLEMEDİ"}`);
}
async function runPortfolioMode() {
  const st0 = await gistGet(PAPER_FILE, null), st = (st0 && st0 !== READ_FAILED && typeof st0.cash === "number" && st0.pos) ? st0 : null;
  const ok = await mpSend(st);
  if (ok && st) { st.lastMPWeek = weekKey(Date.now()); await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); }
  console.log(`Model portföy ${ok ? "gönderildi" : "GÖNDERİLEMEDİ"} (hafta ${weekKey(Date.now())})`);
}

// ---------- Ana ----------
async function uniLoad() {   // haftalık hacim evreni (eagle_uni.json) → syms yerinde güncellenir; okunamazsa symbols.json kalır
  const u = await gistGet("eagle_uni.json", null); if (!u || u === READ_FAILED || !Array.isArray(u.list) || u.list.length < 150) return;
  const EX = new Set([...EXCL.list.filter(x => !EXCL.istisna.includes(x)), ...(EXCL.kalici || [])]), L = u.list.filter(x => !EX.has(x)); if (L.length >= 150) { syms.length = 0; syms.push(...L); }
}
async function main() {
  if (!["poll", "live"].includes(process.env.EAGLE_MODE)) await uniLoad().catch(() => {});
  if (process.env.EAGLE_MODE === "portfolio") return runPortfolioMode();
  if (process.env.EAGLE_MODE === "preopen") return runPreopenMode();
  if (process.env.EAGLE_MODE === "summary") return runSummaryMode();
  if (process.env.EAGLE_MODE === "data") {   // push sonrası seans dışı: veri akışı (canlı fiyat + gerekirse grafik hafızası)
    await liveSave().catch(e => console.error("Canlı fiyat:", e.message));
    const ptr = await gistGet("eagle_ptr.json", {}); let age = Infinity;
    try { const r = await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.hist}/raw/h_XU100.json?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }); if (r.ok) age = Date.now() - ((await r.json()).ts || 0); } catch {}
    let miss = false; for (const f of ["h_XPD", "h_XTUMY"]) try { const r = await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.hist}/raw/${f}.json?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }); miss = miss || !r.ok; } catch {}   /* XTUMY grafik dosyası yoksa da yeniden yaz · CCOLA ayrı tetik yok: günlük olağan tazelemede kendisi tam çekilir */
    if (TG_TOKEN && await setMenuApp(PANEL_URL)) console.log("📊 Telegram menü düğmesi kuruldu");   /* seans dışı push sonrası da (yalnız runPaper'da kalınca hafta sonu hiç kurulmadı) */
    try { const R = ptr?.rt?.id ? await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.rt.id}/raw/m15.json?t=${Date.now()}`, { signal: AbortSignal.timeout(15000) }).then(r => r.ok ? r.json() : null).catch(() => null) : null;
      if (!R || !Object.keys(R.d || {}).length) await m15Save(false); } catch (e) { console.error("15 dk mum:", e.message); }   /* 15 dk dosyası boşsa seans dışında da yaz (Hisse Tara) */
    try { await ohlcFix(); } catch (e) { console.error("Günlük dosya endeks:", e.message); }   // yeni eklenen varlık (XU030/metaller) dosyası yoksa hemen yaz
    if (ptr && ptr !== READ_FAILED && (age > 20 * 3600e3 || miss)) await histSave().catch(e => console.error("Grafik hafızası:", e.message)); else console.log(`Grafik hafızası taze (${Math.round(age / 36e5)} sa) — yeniden çekilmedi.`);
    return;
  }
  if (process.env.EAGLE_MODE === "poll") {   // ⚡ ~30 sn'de bir (ABD tarafından): yalnız Telegram'a bak; yeni komut varsa komut modu (yoksa gist'e dokunmaz)
    if (!TG_TOKEN || !TG_CHAT) return; const fs = await import("node:fs"), F = "/tmp/eagle_tgoff"; let off = 0;
    if (!fs.existsSync("/tmp/eagle_menu") && await setMenuApp(PANEL_URL)) try { fs.writeFileSync("/tmp/eagle_menu", "1"); } catch {}   /* 📊 menü düğmesi: iş başına bir kez */ try { off = +fs.readFileSync(F, "utf8") || 0; } catch {}
    if (!off) { const s0 = await gistGet(PAPER_FILE, null); off = s0 && s0 !== READ_FAILED ? s0.tgOffset || 0 : 0; }
    let ups = []; try { ups = (await (await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getUpdates?offset=${off}&timeout=0`, { signal: AbortSignal.timeout(10000) })).json()).result || []; } catch { return; }
    if (ups.some(u => String(u.message?.chat?.id) === String(TG_CHAT) && (u.message?.text || "").startsWith("/"))) { process.env.EAGLE_MODE = "cmd"; await main(); }
    if (ups.length) try { fs.writeFileSync(F, String(ups.at(-1).update_id + 1)); } catch {}
    /* 2026-12-06: temel veri (F/K, PD/DD, piyasa değeri, 52H, tahvil geçmişi, altın bağı) seans dışında / hafta sonu da günde bir yazılsın — yalnız canlı modda çağrıldığı için hiç yazılmamıştı */
    { const FD = "/tmp/eagle_fundday", td = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }); let last = ""; try { last = fs.readFileSync(FD, "utf8"); } catch {}
      if (last !== td && GIST_TOKEN && GIST_ID) { await fundRefresh(); try { fs.writeFileSync(FD, td); } catch {} } }
    return;
  }
  if (process.env.EAGLE_MODE === "live") {   // taramalar arası 5 dk: canlı fiyat dosyası + fiyat alarmları + portföy stop/sert düşüş uyarısı
    const S = await liveSave(); await fundRefresh(); if (!S || !isTradingHours()) return;
    const st = await gistGet(PAPER_FILE, null); if (!st || st === READ_FAILED || typeof st.cash !== "number") return;
    const a1 = await quickAlerts(st, S), a2 = await silentCheck(st); if (a1 || a2) await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
    return;
  }
  // KOMUT MODU (seans dışı saatlik tetik): bekleyen Telegram komutu yoksa hemen çık; varsa (gerekiyorsa tarayıp) cevapla.
  // Eskiden komutlar yalnız seans içinde okunuyordu → hafta sonu/gece yazılan /tara Pazartesi'ye kadar cevapsız kalıyordu.
  if (process.env.EAGLE_MODE === "cmd") {
    // TELAFİ: işlem günü 18:20–23:59 arası gün sonu özeti gönderilmemişse (bot o saatte çalışmadıysa) şimdi gönder
    try { const d = new Date(Date.now() + 3 * 3600e3), im = d.getUTCHours() * 60 + d.getUTCMinutes(), istD = d.toISOString().slice(0, 10);
      if (d.getUTCDay() >= 1 && d.getUTCDay() <= 5 && !isHoliday(istD) && im >= closeMin(istD) + 40) { const s0 = await gistGet(PAPER_FILE, null); if (s0 && s0 !== READ_FAILED && s0.eodDone !== istD) { console.log("Gün sonu özeti kaçırılmış — şimdi gönderiliyor."); await runSummaryMode(); } } } catch (e) { console.error("Gün sonu telafisi:", e.message); }
    const st = await gistGet(PAPER_FILE, null);
    if (!st || st === READ_FAILED || !TG_TOKEN || !TG_CHAT) return console.log("Komut modu: gist/Telegram yok.");
    setMuted(st);
    let ups = [];
    try { const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getUpdates?offset=${st.tgOffset || 0}&timeout=0`, { signal: AbortSignal.timeout(15000) }); ups = (await r.json()).result || []; } catch {}
    const mine = ups.filter(u => String(u.message?.chat?.id) === String(TG_CHAT) && (u.message?.text || "").startsWith("/"));
    if (!mine.length) { if (ups.length) { st.tgOffset = ups.at(-1).update_id + 1; await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); } return console.log("Komut modu: bekleyen komut yok."); }
    let signals = [], bearRegime = false;
    if (mine.some(u => /^\/(tara|hisse|takip|start)/i.test(u.message.text))) {   // canlı sinyal gerektirenler → tara
      const sig = await scanAll(), idxRows = await fetchDaily("XU100").catch(() => []), mc = marketContext(sig, idxRows, idxRows.at(-1)?.close ?? null);
      signals = mc.signals; bearRegime = mc.bearRegime;
    }
    await handleCommands(st, { signals, bearRegime });
    return console.log(`Komut modu: ${mine.length} komut işlendi.`);
  }
  const t0 = Date.now();
  console.log("Tarama başlıyor:", syms.length, "sembol");
  const _dm = new Map();   // bu taramada çekilen günlük veri → uygulama için eagle_ohlc.json (ek istek yok)
  try { if (isTradingHours() || !(await gistGet("eagle_ptr.json", {}))?.rt) await m15Save(false); }   /* dosya hiç yoksa seans dışında da ilk kez yaz (Hisse Tara beklemesin) */ catch (e) { console.error("15 dk mum:", e.message); }
  let signals = await scanAll({ gecTut: true, fetchDaily: async s => { const d = await fetchDaily(s); if (d.length) _dm.set(s, d); return d; }, fetchWeekly });
  console.log(`Tarama bitti ${((Date.now() - t0) / 1e3).toFixed(1)}s · geç giriş AL ${signals.filter(s => s.gec).length} (yalnız Eagle) · ${signals.filter(s => !s.gec).length} sinyal (${signals.filter(s => s.signal === "AL" && !s.gec).length} AL, ${signals.filter(s => s.signal === "SAT").length} SAT)`);

  const xuNow = await fetchIndexClose("XU100").catch(() => null);  // endeks (XU100) anlık

  // ---------- GÖRELİ GÜÇ (RS vs XU100) + SEKTÖR LİDERLİĞİ + PİYASA REJİMİ ----------
  const idxRows = await fetchDaily("XU100").catch(() => []);
  // CANLI VERİ DENETİMİ (ABD botundan): seans içinde (10:20 sonrası; Yahoo ~15 dk gecikmeli) XU100'ün son mumu BUGÜN değilse ya da son fiyat
  // 45 dk'dan eskiyse veri bayat → AI TRADER işlem yapmaz, yeni AL bildirimi gitmez, raporda ⛔ satırı (2026-11-28 "bot bugünü görmüyordu" dersi).
  {
    const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }), hm = istHM(), xl = idxRows.at(-1), age = idxRows.t ? (Date.now() - idxRows.t) / 60000 : null;
    if (isTradingHours() && hm >= 620 && hm <= closeMin(todayIst) && (!xl || istDayOf(xl.ts) !== todayIst || (age != null && age > 45)))
      setStaleNote(`⛔ VERİ BAYAT: XU100 son veri ${!xl ? "yok" : istDayOf(xl.ts) !== todayIst ? istDayOf(xl.ts) + " tarihli (bugün değil — tatil ya da Yahoo sorunu)" : Math.round(age) + " dk önce"} → bu taramada AI TRADER işlem yapmadı, yeni AL bildirimi gönderilmedi.`);
    await vixLoad();
    const mc_ = macroToday(todayIst); if (mc_.length) setMacroNote("📅 Bugün: " + mc_.join(" · ") + " — açıklama saatine yakın kırılımlara temkinli yaklaş (sahte kırılım riski).");
  }
  const mc = marketContext(signals, idxRows, xuNow);
  signals = mc.signals; const _gecSig = signals.filter(s => s.gec); signals = signals.filter(s => !s.gec);   /* geç giriş AL: listelere/bildirimlere girmez, yalnız Eagle (cfg.gecAl) */
  const { bearRegime, breadth, volScale } = mc;
  console.log(`Rejim: XU100 ${xuNow ?? "?"} vs MA200 ${mc.xuMA200 ? mc.xuMA200.toFixed(0) : "?"} → ${bearRegime ? "DÜŞÜŞ (savunma)" : "NORMAL"}`);
  console.log(`Genişlik(AL%): ${(breadth * 100).toFixed(0)} · piyasa vol %${(mc.sd * 100).toFixed(0)} → risk ölçeği ${volScale}`);
  console.log(`Göreli güç: XU100 60g %${mc.idxRet60.toFixed(1)} · zayıf-RS elenen AL: ${mc.rsCut}`);

  // ---------- HABER-DUYARLI SİNYAL: haberin etkisine göre güveni ayarla ----------
  let news = [];
  try { news = await fetchNews(); } catch (e) { console.error("Haber çekme:", e.message); }
  const newsScores = {};   // sembol -> toplam haber etki skoru
  for (const it of news) {
    try {
      const r = analyzeNewsImpact(it.title || "", it.desc || "");
      // r.all = etkilenen HİSSELERİN HEPSİ (r.affected görüntüleme için ilk 6 → sektör haberi keyfi 6 hisseye gidiyordu)
      for (const [sym, sc] of (r.all || r.affected || [])) newsScores[sym] = (newsScores[sym] || 0) + sc;
    } catch {}
  }
  let adjusted = 0;
  for (const s of signals) {
    const ns = newsScores[s.sym] || 0;
    if (!ns) continue;
    const adj = Math.max(-15, Math.min(15, Math.round(ns * 8)));   // ±15 puan tavan
    // Pozitif haber AL'a +, SAT'a − (haber satışı çürütür); negatif tersi
    s.confidence = Math.max(0, Math.min(99, s.confidence + (s.signal === "AL" ? adj : -adj)));
    s.news = (ns > 0 ? "📰+" : "📰") + ns.toFixed(1);
    adjusted++;
  }
  if (adjusted) {
    // haber ayarından sonra güce göre yeniden sırala
    signals.sort((a, b) => a.signal !== b.signal ? (a.signal === "AL" ? -1 : 1) : b.confidence - a.confidence);
    console.log(`Haber-duyarlı: ${adjusted} sinyal ayarlandı (${news.length} başlık)`);
  }

  // Haberleri Gist'e yaz (app proxy başarısız olursa oradan okur)
  if (GIST_ID && GIST_TOKEN && news.length) {
    try {
      await gistPut({ "eagle_news.json": { content: JSON.stringify({ ts: Date.now(), items: news }) } });
      console.log(`Haber: ${news.length} başlık Gist'e yazıldı`);
    } catch (e) { console.error("Haber Gist:", e.message); }
  }

  // Her run: tara + pozisyon yönet (sessiz, state'e biriktir). Mesaj saat başı gider.
  let st = null;
  if (GIST_ID && GIST_TOKEN) {
    // MCP olay/analist/temel katmanı — yalnız en güçlü 6 AL adayı (hız + fail-safe; bot sunucu-tarafı, CORS yok)
    st = await runPaper([...signals, ..._gecSig], xuNow, bearRegime, null, { breadth, volScale, idxRet60: mc.idxRet60, stale: !!_staleNote, xuPanik: mc.xuPanik, xuHmm: mc.xuHmm }); setMuted(st);
  } else {
    console.log("⚠ Gist yok — AI TRADER atlandı (state kalıcı olmadan paper trading her çalışmada sıfırlanır). GH_GIST_TOKEN + GIST_ID secret'larını ekle.");
  }

  // Telegram komutlarına cevap ver (/durum, /pozisyonlar) — her run
  if (st) await handleCommands(st, { signals, bearRegime });

  // ---------- RAPOR: 30 dk'da bir (tarama 15 dk'da bir; yeni AL ayrıca ANINDA) ----------
  const istHour = +new Date().toLocaleString("en-US", { timeZone: "Europe/Istanbul", hour: "2-digit", hour12: false });
  const istMin = +new Date().toLocaleString("en-US", { timeZone: "Europe/Istanbul", minute: "2-digit" });
  const slot = Math.floor((istHour * 60 + istMin) / 90);   // 90 dk dilimi (2026-12-03: 30 dk → 90 dk, kullanıcı isteği)
  const istDay = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });   // YYYY-MM-DD (İstanbul)
  // manual = elle "Run workflow" (her seferinde rapor). Döngü koşusu (EAGLE_MODE=loop) workflow_dispatch olsa da saatlik raporlar.
  const manual = (process.env.EAGLE_MODE || (process.env.GITHUB_EVENT_NAME === "workflow_dispatch" ? "manual" : "")) === "manual";
  // Anahtar GÜN + yarım saat dilimi (dünün son dilimi sabahın raporunu yutmasın). State yoksa (gist erişilemiyor) her taramada
  // mesaj yerine yaklaşık 30 dk'da bir: yalnız dilimin ilk 15 dk'sındaki tarama.
  const doReport = manual || (st ? (st.lastReportSlot !== slot || st.lastReportDay !== istDay) : ((istHour * 60 + istMin) % 90) < 15);
  let sent = 0;
  // YENİ AL → rapor beklemeden ANINDA bildir (hisse başına günde 1 kez). Rapor taramasında ayrı mesaj atılmaz, HİSSE TARA'da 🆕.
  let newSet = null, dirty = false;
  if (st) {
    if (!st.alSeen || st.alSeen.d !== istDay) st.alSeen = { d: istDay, s: [] };
    /* 2026-12-08 kullanıcı: "Yeni AL" yalnız önceki işlem günü AL OLMAYAN hisse (AL kalan hisse her gün yeniden "yeni" bildiriliyordu: HUNER 1-3-7 Aralık) · ölçüm: tekrar AL kalitesi düşük değil, karar gürültü */
    if (!st.alDay || st.alDay.d !== istDay) { if (st.alDay?.d) st.alPrev = st.alDay.s; st.alDay = { d: istDay, s: [] }; }
    st.alDay.s = [...new Set([...st.alDay.s, ...signals.filter(s => s.signal === "AL").map(s => s.sym)])];
    /* 📒 ETİKET KARNESİ + DÖNME SAYACI (2026-12-11 kullanıcı "hepsini yap"): yapışkan AL etiketi ("geç kaldı, kovalama" …) ve gün içi AL↔SAT dönmeleri günlük arşive → tools/bildirim-olc.mjs ölçer. Yalnız kayıt, karar etkisiz */
    if (st.gecSon?.d && st.gecSon.d !== istDay) { st.gecLog = [...(st.gecLog || []), ...st.gecSon.r].filter(x => Date.parse(istDay) - Date.parse(x.d) < 90 * 864e5).slice(-600); st.gecSon = null; }
    if (st.flip?.d && st.flip.d !== istDay) { st.flipLog = [...(st.flipLog || []), ...Object.entries(st.flip.m).map(([sym, v]) => ({ d: st.flip.d, sym, ...v }))].filter(x => Date.parse(istDay) - Date.parse(x.d) < 90 * 864e5).slice(-1500); st.flip = null; }
    if (isTradingHours()) { if (!st.flip) st.flip = { d: istDay, m: {}, p: {} }; const hh = fmtTime().match(/\d{1,2}:\d{2}/)?.[0] || "";
      for (const s of signals) if (s.signal === "AL" || s.signal === "SAT") { const pv = st.flip.p[s.sym]; if (pv && pv !== s.signal) { const v = st.flip.m[s.sym] || (st.flip.m[s.sym] = { n: 0, h: hh }); v.n++; v.l = hh; } st.flip.p[s.sym] = s.signal; } }
    if (!st.alIlk || st.alIlk.d !== istDay) st.alIlk = { d: istDay, m: {} };
    if (isTradingHours()) for (const s of signals.filter(s => s.signal === "AL")) if (!st.alIlk.m[s.sym]) { const l = lv(s); st.alIlk.m[s.sym] = { h: fmtTime().match(/\d{1,2}:\d{2}/)?.[0] || "", e: s.price, t: l.tgt, s: l.stop }; }
    const prevAL = new Set(st.alPrev || []), seen = new Set(st.alSeen.s), fresh = signals.filter(s => s.signal === "AL" && !seen.has(s.sym) && !prevAL.has(s.sym));
    if (fresh.length) {
      newSet = new Set(fresh.map(s => s.sym)); st.alSeen.s.push(...newSet);
      const minC = st.alertMinConf || 65, _rk = s => { const i = syms.indexOf(s.sym); return i < 0 ? 999 : i; }, al = fresh.filter(s => (s.confidence || 0) >= minC && _rk(s) < 150).sort((a, b) => _rk(a) - _rk(b));   // karneye göre eşik · 2026-12-06: yalnız hacimce ilk 150 (evren hacim sıralı), hacme göre sıralı
      if (!doReport && isTradingHours() && !_staleNote && al.length) { const ayi = await x30Ayi(); await qMsg(st, `🔔 Yeni AL: ${al.map(x => x.sym).join(", ")}` + (ayi ? " · XU030 düşüş rejiminde" : ""), `🔔 YENİ AL SİNYALİ · ${fmtTime()}\n` + (ayi ? "XU030 düşüş rejiminde\n" : "") + al.map(sigLine).join("\n") + (_vixNote ? "\n" + _vixNote : "") + (_macroNote ? "\n" + _macroNote : "") + "\n\n⚠ Yatırım tavsiyesi değildir."); sent++; }
      /* yeni AL telefon bildirimi 90 dk özetinde (kuyruk) */
      if (isTradingHours() && !_staleNote) for (const s of al) { const l = lv(s); _newIdeas.push({ k: "AL", sym: s.sym, d: istDay, e: s.price, s: l.stop, t: l.tgt, h: 10, conf: s.confidence || 0, et: 1, orb: s.orb, ttm: s.ttm }); }   /* orb/ttm: 2026-12-07 etiket ölçümü (karar etkisiz) */
      dirty = true;
    }
  }
  // Son taramanın özeti (gün sonu özeti için): AL/SAT listeleri + takip hisselerinin canlı sinyali
  if (!_staleNote) { try { await ohlcSave(_dm); } catch (e) { console.error("OHLC:", e.message); } }
  try { const S = await liveSave(); if (st && S && isTradingHours() && await quickAlerts(st, S, true)) dirty = true; } catch (e) { console.error("Canlı fiyat:", e.message); }
  try { if (st && isTradingHours() && !_staleNote && await xu30Watch(st)) dirty = true; } catch (e) { console.error("XU030:", e.message); }
  hMark(st, "scan");
  if (st) { st.lastScan = { t: Date.now(), gz: signals.filter(s => tierOf(s).startsWith("GÜÇLÜ")).slice(0, 30).map(siteRow), al: signals.filter(s => s.signal === "AL").map(s => s.sym), sat: signals.filter(s => s.signal === "SAT").map(s => s.sym), w: Object.fromEntries(signals.filter(s => WATCH.includes(s.sym)).map(s => [s.sym, { signal: s.signal, confidence: s.confidence, stopLoss: s.signal === "SAT" ? lv(s).stop : s.stopLoss, target1: s.signal === "SAT" ? lv(s).tgt : s.target1,   /* SAT: motor ham alanı AL yönlü kalıyordu (fb 2026-12-06) */ dip: s.dip, price: s.price, atr: s.atr, pUp: s.pUp, pDn: s.pDn, strongClose: s.strongClose, bigDrop: s.bigDrop, trendUp: s.trendUp, trendDn: s.trendDn }])) }; dirty = true; }
  // BOT DURDU UYARISI (ABD botundan): seans içinde aynı gün önceki çalışmadan 45 dk+ geçtiyse (GitHub zamanlayıcı gecikmesi) bildir
  if (st) {
    const prev = st.lastRunAt;
    if (isTradingHours() && prev && istDayOf(prev) === istDay && Date.now() - prev > 45 * 60000) { await sendTG(`⚠ Bot ${Math.round((Date.now() - prev) / 60000)} dk çalışmadı (GitHub zamanlayıcı gecikmesi) — şimdi yeniden çalışıyor. Bu arada AL/SAT ve stop kontrolleri yapılamadı.`); sent++; }
    st.lastRunAt = Date.now(); dirty = true;
  }
  // ANINDA UYARILAR (seans içinde her tarama): takip listesi tetiği + kapanışa yakın model portföy stop'u — veri bayatsa YOK
  if (st && isTradingHours() && !_staleNote) {
    try { sent += await watchAlerts(signals, bearRegime, st); dirty = true; } catch (e) { console.error("Tetik uyarısı:", e.message); }
    // 🔄 ENDEKS DÖNÜŞÜ (gün içi, günde 1): XU100 bugün dünkü kapanışın ≤%1 altına indi ve şimdi üstünde → anında + o anki en çok toparlananlar
    try {
      const xt = idxRows.at(-1), xp = idxRows.at(-2)?.close;
      if (xt && xp && istDayOf(xt.ts) === istDay && st.revDay !== istDay && xt.low <= xp * 0.99 && xt.close > xp) {
        const k = await shortTermC();
        if (k?.rev) { await qMsg(st, "🔄 Endeks dönüşü", `🔄 ENDEKS DÖNÜŞÜ (gün içi) · ${fmtTime()}\n` + shortTermMsg(k, false, await x30Ayi()) + "\n\nGün içi fiyat (~15 dk gecikmeli); kesin liste gün sonu özetinde.\n⚠ Yatırım tavsiyesi değildir."); st.revDay = istDay; sent++; dirty = true; }
      }
    } catch (e) { console.error("Endeks dönüşü:", e.message); }
    // 📌 MA20 LİMİT DOLDU: dünkü listedeki hisse bugün gün içi MA20 limitine değdi → anında bildirim + karne (giriş = limit, 5 gün)
    if (st.ma20?.items?.length && st.ma20.made < istDay) {
      const hits = [];
      for (const r of st.ma20.items) { if (st.ma20.hit.includes(r.sym)) continue; const b = (await fetchDaily(r.sym).catch(() => [])).at(-1);
        if (b && istDayOf(b.ts) === istDay && b.low <= r.lim) { st.ma20.hit.push(r.sym); hits.push(r); _newIdeas.push({ k: "MA20", sym: r.sym, d: istDay, e: Math.min(r.lim, b.open), s: r.stop, t: r.tgt, h: 5 }); } }
      if (hits.length) { await qMsg(st, `✅ MA20 limit: ${hits.map(r => r.sym).join(", ")}`, `✅ MA20 LİMİT DOLDU · ${fmtTime()}\n` + hits.map(r => `🟢 ${r.sym} · alım ${r.lim}₺ · hedef ${r.tgt}₺ · stop ${r.stop}₺ · en çok 5 gün`).join("\n") + "\n\nÖlçüm: aynı gün piyasaya +%0.61, 3g +%0.57 (limit fiyattan alımda).\n⚠ Yatırım tavsiyesi değildir."); sent++; }
      dirty = true;
    }
    // 17:30 sonrası HER taramada (kapanışa en yakın fiyat); uyarılan hisse st.mp.stopped'da → tekrar yok
    if (istHour * 60 + istMin >= 1050) { try { sent += await mpStops(st); dirty = true; } catch (e) { console.error("Model stop:", e.message); } }
  }
  if (st && dirty && !doReport) await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });   // rapor taramasında aşağıda kaydedilir
  if (_newIdeas.length) { try { await ideasAdd(_newIdeas); } catch (e) { console.error("Fikir karnesi:", e.message); } }

  if (doReport) {
    try { if (st && await flushQ(st)) dirty = true; } catch (e) { console.error("Bildirim kuyruğu:", e.message); }   // son 90 dk'nın birikmiş bildirimleri
    // 1) HİSSE TARA — TÜM AL/SAT (en güçlü 15 ayrıntılı + kalanı kısa liste)
    try { const b = await ideasLoad(); setEg(endeksGeri(b?.closed, idxRows));   /* taramanın zaten yüklediği XU100 günlüğü: ek çekim yok */ setEgNote(egLine(_eg)); } catch (e) { console.error("Endeks gerisi:", e.message); }
    await sendTG(buildScanMsg(signals, gistErr, newSet, false, gecAL(st, signals))); sent++;
    // 1b) TAKİP LİSTESİ — kullanıcının hisseleri için ayrı trade önerisi mesajı (her raporda)
    try { await sendTG(await watchMsg(signals, bearRegime, st)); sent++; } catch (e) { console.error("Takip listesi:", e.message); }
    try { if (st && !_staleNote && await myAlerts(st, signals)) dirty = true; } catch (e) { console.error("Portföy uyarısı:", e.message); }
    try { if (st && st.lastThemeDay !== st.dayKey) { const tl = themeLine(await shortTermC()); if (tl) { await sendTG(`🌅 GÜNÜN TEMALARI · ${fmtTime()}\n` + tl); st.lastThemeDay = st.dayKey; } } } catch (e) { console.error("Temalar:", e.message); }   // günün ilk raporu (sabah)
    // site verisi: tarama + takip listesi + AI TRADER (her raporda)
    try {
      const gz = s => tierOf(s).startsWith("GÜÇLÜ") ? 0 : 1, w = await watchEval(signals, bearRegime, st);
      await siteSave({ ...(() => { try { const b = benchObj(st); return b ? { bench: b } : {}; } catch { return {}; } })(), istek: istekOzet() || undefined, ...(st?.health ? { health: st.health } : {}), scan: { t: Date.now(), bear: bearRegime, xu: xuNow ?? null, xuMa: mc.xuMA200 ? Math.round(mc.xuMA200) : null, stale: _staleNote || "", macro: _macroNote || "", vix: _vix, vixNote: _vixNote || "",
          al: signals.filter(s => s.signal === "AL").sort((a, b) => gz(a) - gz(b) || b.confidence - a.confidence).map(siteRow),
          sat: signals.filter(s => s.signal === "SAT").sort((a, b) => gz(a) - gz(b) || b.confidence - a.confidence).map(siteRow), bos: Object.values(_BOS).sort((a, b) => a.g - b.g).slice(0, 12), z52: st ? z52Tick(st, _Z52, _PX, xuNow, istDay, isTradingHours() && istHour * 60 + istMin >= 1050) : undefined, gec: (_g => { if (_g.length) st.gecSon = { d: istDay, r: _g.map(x => ({ d: istDay, sym: x.sym, e: x.e, px: x.px, n: x.neden })) }; return _g; })(gecAL(st, signals)), eg: _eg?.zayif ? _eg : undefined },
        takip: w.map(x => ({ sym: x.sym, text: x.text })),
        trader: st ? { nk: nakitKarsi(st) || undefined, closed: (st.trades || []).slice(0, 15).map(t => ({ sym: t.sym, entry: t.entry, exit: t.exit, pnlPct: t.pnlPct, reason: t.reason, open: t.open, close: t.close, setup: t.setup })), cash: st.cash, start: st.start, kilit: kilitOzet(st), pos: Object.entries(st.pos || {}).map(([s, p]) => ({ sym: s, lot: p.lot, entry: p.entry, last: (signals.find(x => x.sym === s) || {}).price || p.entry, sl: p.sl, tp: p.tp, setup: p.setup })) } : null });
    } catch (e) { console.error("Site verisi:", e.message); }

    // 2) AI TRADER durumu (saatlik): yeni pozisyon?, açık pozisyonlar + açılıştan beri K/Z
    if (st) {
      const priceOf = s => signals.find(x => x.sym === s)?.price || st.pos[s]?.last || st.pos[s]?.entry;
      const eq = st.cash + Object.entries(st.pos).reduce((a, [s, p]) => a + p.lot * priceOf(s), 0);
      const portRet = (eq - st.start) / st.start * 100;
      const idxRet = (st.xuStart && xuNow) ? (xuNow - st.xuStart) / st.xuStart * 100 : null;
      const rel = idxRet != null ? portRet - idxRet : null;
      const openLines = Object.entries(st.pos).map(([s, p]) => {
        const cur = priceOf(s), pr = (cur - p.entry) / p.entry * 100;
        return `• ${s} ${p.lot} lot · giriş ${p.entry}₺ → ${cur}₺ · K/Z ${pr >= 0 ? "+" : ""}${pr.toFixed(1)}%`;
      });
      const ho = st.hourOpens || [], hc = st.hourCloses || [];
      let m2 = `📊 AI TRADER — DURUM\n${fmtTime()}\n`;
      m2 += `\n🆕 Son rapordan beri: ${ho.length ? ho.length + " yeni pozisyon açıldı" : "yeni pozisyon açılmadı"}`;
      if (ho.length) m2 += "\n" + ho.join("\n");
      if (hc.length) m2 += `\n\n✅ Son rapordan beri ${hc.length} kapanış:\n` + hc.join("\n");
      m2 += `\n\n📌 Açık pozisyonlar (${openLines.length}/5) — açılıştan beri K/Z:\n` + (openLines.join("\n") || "yok");
      m2 += `\n\n💼 Değer: ${Math.round(eq).toLocaleString("tr-TR")}₺ · Nakit: ${Math.round(st.cash).toLocaleString("tr-TR")}₺`;
      m2 += `\n📈 Toplam getiri: ${portRet >= 0 ? "+" : ""}${portRet.toFixed(2)}%`;
      if (idxRet != null) {
        m2 += `\n🏛 XU100: ${idxRet >= 0 ? "+" : ""}${idxRet.toFixed(2)}%`;
        m2 += `\n⚖️ Endekse relatif: ${rel >= 0 ? "+" : ""}${rel.toFixed(2)}% ${rel >= 0 ? "✅ üstünde" : "🔻 altında"}`;
      }
      m2 += `\n🌐 Rejim: ${bearRegime ? "DÜŞÜŞ — savunma" : "NORMAL"} · genişlik %${Math.round(breadth * 100)} · risk ölçeği ${volScale}${st.eqRisk < 1 ? " · 🛡 kısık (eq MA20 altı)" : ""}` + ewLine();
      const ss = setupStats(st.trades);
      if (Object.keys(ss).length) m2 += "\n🧪 Kurulum (kazanan/toplam): " + Object.entries(ss).map(([k, v]) => `${k} ${v.w}/${v.n}${v.pnl ? ` (${v.pnl >= 0 ? "+" : ""}${Math.round(v.pnl)}₺)` : ""}`).join(" · ");
      const pz = Object.entries(setupPauses(st.trades, st.dayKey));   // neden işlem açılmıyor? → görünür olsun
      if (pz.length) m2 += "\n⏸ Durdurulan kurulum: " + pz.map(([k, v]) => `${k} (son 10 işlem ${v.pnl10}₺ · ${v.daysLeft} gün sonra küçük riskle yeniden denenir)`).join(" · ");
      await sendTG(m2); sent++; await sleep(400);
      // Günde 1 kez performans özeti (beklenti/drawdown/Sharpe/kurulum)
      if (st.lastPerfDay !== st.dayKey && (st.trades || []).length) { await sendTG(perfReport(st)); sent++; st.lastPerfDay = st.dayKey; await sleep(400); }
      // GÜNLÜK AI YORUM — Gemini sentezi + Grok/X duyarlılığı (günde 1; maliyet tavanı)
      const ai = await aiDaily(st, signals, bearRegime);
      if (ai) { await sendTG(ai); sent++; await sleep(400); }
      // raporu kaydet: bu saati işaretle, saatlik birikimi sıfırla
      // POZİSYON TARAMA (1-2 ay · Stage-2) — SADECE BİLGİ, AI TRADER'a/işlemlere ETKİSİ YOK; günde 1
      if (st.lastPosDay !== st.dayKey) {
        st.lastPosDay = st.dayKey;   // başarısız olsa da bugün tekrar deneme (~195 fetch → tek/gün)
        try {
          const pos = await positionScan(syms, idxRows);
          // EN AZ 5 HİSSE (kullanıcı isteği): Stage-2 adayı 5'ten azsa aylık model portföyün ölçülmüş sırasıyla tamamla
          // (düşük oynaklık + MA200 üstü + endeksten güçlü → endeksten en güçlü).
          let fill = [];
          if (pos.length < 5) { const m = await mpData().catch(() => null); if (m) fill = m.monthly.filter(x => !pos.some(p => p.sym === x.sym)).slice(0, 5 - pos.length); }
          if (pos.length || fill.length) {
            const n = pos.length + fill.length;
            let mp = `📅 TUTUŞ LİSTESİ — haftalık (~5 gün) & aylık (~1 ay) — ${n} hisse${pos.length > 12 ? ", en güçlü 12 ayrıntılı" : ""}\n${fmtTime()}\n\n`
              + pos.slice(0, 12).map(p => `${p.sym} @${p.price}₺ · Stage-2 · skor ${p.score} · RS6a ${p.rs >= 0 ? "+" : ""}${p.rs} · ADX ${p.adx} · RSI ${p.rsi}${p.obvUp ? " · OBV↑" : ""} · stop ${p.stop}`).join("\n")
              + (pos.length > 12 ? `\n➕ Diğer ${pos.length - 12}: ` + pos.slice(12).map(p => p.sym).sort().join(", ") : "")   // sessiz kesim yok
              + (fill.length ? (pos.length ? "\n" : "") + fill.map(x => `${x.sym} @${x.price}₺ · ${x.tag} · RS6a ${x.rs >= 0 ? "+" : ""}${x.rs}${x.vol != null ? ` · oynaklık %${x.vol}` : ""} · stop ${x.stop}`).join("\n")
                + `\n(Stage-2 adayı ${pos.length} → en az 5 için aylık model sırasıyla tamamlandı)` : "");
            mp += `\n\n📏 Ölçüm (son 12 ay, 2026-11, bot/hold-backtest.mjs): bu listedeki hisseler piyasayı 5 günde ort. +%0.9, 21 günde +%2.3 geçti (iki yarıda da pozitif). Ayrı haftalık kurallar (geri çekilme, kırılım) piyasayı geçmedi → haftalık ve aylık için en iyi aday bu liste.`;
            mp += `\n\n⚠ Sadece bilgi · AI TRADER bunları İŞLEME ALMAZ.`;
            await sendTG(mp); sent++; await sleep(400);
          }
        } catch (e) { console.error("Pozisyon tarama:", e.message); }
      }
      // ENDEKS TARA — günde 1, 5 endeksi MCP'den tara → eagle_index.json'a yaz (app gist'ten okur, CORS yok)
      if (st.lastIdxDay !== st.dayKey) {
        st.lastIdxDay = st.dayKey;
        try {
          const ix = await scanIndices();
          const nStk = Object.values(ix.indices).reduce((a, v) => a + v.length, 0);
          // MCP boş dönerse (sunucu kapalı/taşındı) eski iyi veriyi BOŞ listeyle ezme
          if (nStk) { await gistPut({ "eagle_index.json": { content: JSON.stringify(ix) } }); console.log(`Endeks taraması yazıldı (${nStk} hisse)`); }
          else console.log("⚠ Endeks taraması boş döndü (MCP) — eski eagle_index.json korunuyor.");
        } catch (e) { console.error("Endeks tarama:", e.message); }
        try { await mcpCacheBuild(st); } catch (e) { console.error("MCP önbelleği:", e.message); }
      } else if (st.mcpPart?.d === st.dayKey && !st.mcpPart.tekrar && st.mcpPart.eksik?.length && Date.now() - st.mcpPart.t > 3600e3) {
        console.log(`MCP önbelleği yarımdı: ${st.mcpPart.eksik.length} eksik kalem bir kez daha deneniyor`); st.mcpPart.tekrar = true;
        try { await mcpCacheBuild(st, st.mcpPart.eksik); } catch (e) { console.error("MCP önbelleği (tekrar):", e.message); }
      }
      // HABER PUANI ARŞİVİ — günde 1 kayıt (gün içinde son rapor kazanır), son 180 gün. Amaç: ileride "haber puanı kazandırıyor mu"
      // ölçülebilsin (geçmiş haber saklanmıyordu → hiç ölçülemiyordu). Gist okunamazsa YAZILMAZ (mevcut arşiv ezilmesin).
      if (Object.keys(newsScores).length) {
        try {
          const ar = await gistGet(NEWS_ARCH, { days: {} });
          if (ar !== READ_FAILED && ar && typeof ar === "object") {
            ar.days = ar.days || {};
            ar.days[istDay] = Object.fromEntries(Object.entries(newsScores).filter(([, v]) => Math.abs(v) >= 0.05).map(([k, v]) => [k, +v.toFixed(2)]));
            const ks = Object.keys(ar.days).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 180))) delete ar.days[k];
            await gistPut({ [NEWS_ARCH]: { content: JSON.stringify(ar) } });
          }
        } catch (e) { console.error("Haber arşivi:", e.message); }
      }
      // MODEL PORTFÖY yedeği: Pazartesi 08:00 gönderimi kaçtıysa haftanın İLK seans raporunda gönder (haftada 1)
      if (isTradingHours() && !_staleNote && st.lastMPWeek !== weekKey(Date.now())) { try { if (await mpSend(st)) { st.lastMPWeek = weekKey(Date.now()); sent++; } } catch (e) { console.error("Model portföy:", e.message); } }
      st.lastReportHour = istHour; st.lastReportSlot = slot; st.lastReportDay = istDay; st.hourOpens = []; st.hourCloses = [];
      await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
      console.log(`Rapor gönderildi · değer ~${Math.round(eq)}₺ · getiri ${portRet.toFixed(2)}% · poz ${openLines.length}`);
    }
  } else {
    console.log(`${istHour}:${istMin >= 30 ? "30" : "00"} dilimi raporu zaten gönderildi — sessiz tarama/yönetim. Birikim: ${(st?.hourOpens || []).length} açılış, ${(st?.hourCloses || []).length} kapanış.`);
  }

  console.log(`${sent} Telegram mesajı gönderildi. Toplam ${((Date.now() - t0) / 1e3).toFixed(1)}s`);
}
// Doğrudan çalıştırınca tetikle; import edilince (test harness) tetikleme.
export { HELP, aiDaily, assetLine, assetSig, calLine, calendarBuild, daySummary, flushQ, fundRefresh, goldLink, hMark, handleCommands, histSave, hvNow, ideasAdd, ideasEval, ideasLoad, kalKapat, karneText, kvList, liveSave, macroToday, mcpCacheBuild, mcpReco, mcpRecoMsg, mcpStock, modelStatus, muteCalc, myKarne, myMsg, ohlcSave, radarLine, riskRadar, scanIndices, shortTermMsg, silentCheck, srcVerdict, tbHist, themeLine, tuneMinConf, vLev, vadeMsg, vadePicks, viopCode, viopRefresh, watchAlerts, watchMsg, weekReport, wmaScan, xiCore, xiLine, xiStats, xu100List, xu30Gate, xu30Watch };
export { TG_ACIL, feedTut, sendTG, siteMsgTut, tgGider } from "./ileti.mjs";
export { candlePatterns, divFlags, ideaFor, marketContext, paCore, rsi2Core, setMuted, shortCore, shortTerm, temRefresh, themeCore, tickAsagi, tickYakin, tierOf, trendFlags, wma200Status, zigzag } from "./analiz.mjs";
export { buildScanMsg, hvRank, scanAll, scanOne, setSimNow, sigLine, viopCodes, vixLoad } from "./tara.mjs";
export { benchLine, benchObj, bsm, costPct, disabledSetups, eqFill, futPx, futVal, heldInfo, intRetro, kalSatir, kalibre, karneStats, marginOf, mcpEnrich, myEval, perfStats, posAlerts, posEval, qMsg, quickAlerts, riskMult, runPaper, setupOf, setupPauses, setupStats, viopExp } from "./trader.mjs";
const _entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === _entry) {
  main().catch(async e => {
    console.error("FATAL:", e);
    try { await sendTG("⚠ EAGLE EYE bot HATASI: " + (e?.message || e)); } catch {}
    process.exit(1);
  });
}
export const _setWatchCache = v => { _wCache = v; };   // yalnız test
