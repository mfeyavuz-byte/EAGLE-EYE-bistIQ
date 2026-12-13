#!/usr/bin/env node
// EAGLE EYE — Otonom motor botu (bulutta, cihaz gerekmez)
// 1) ~195 BIST hissesini (bot/symbols.json) UYGULAMANIN KENDİ MOTORUYLA tarar (getSignals) -> AL/SAT -> Telegram
// 2) AI TRADER sanal portföyünü yönetir (aç/kapat, TP/SL/trailing) -> Telegram
// State Gist'te (feybot_paper.json). Bağımlılıksız (Node 20+ ESM).

import { piyasaAlarm } from "./erken-uyari.mjs";   // 🚨 erken uyarı (tools/erken-olc.mjs ile ölçüldü; yalnız BİLGİ)
import EWJ from "./erken-uyari.json" with { type: "json" };
import { ETIKET, etiketKarne, karneSatir } from "./etiket.mjs";
import { yahooHeadlines, fetchRange, fetchSpark, fetchDaily, fetchWeekly, fetchIndexClose, weekKey, istDay } from "./data.mjs";
import { buildModels, modelMsg } from "./model-portfolio.mjs";
import { mcpCall, mcpHealth, mcpRows, anSummary } from "./mcp.mjs";
import { sendPush, parseSub, vapidKeys } from "./webpush.mjs";
import { grokXSentiment, geminiAdvise, grokEnabled, geminiEnabled, llmDiag, grokLastError } from "./llm.mjs";
import { positionScan } from "./position-scan.mjs";
import { fetchNews } from "./news.mjs";
import syms from "./symbols.json" with { type: "json" };
import ALLSYMS from "./allsymbols.json" with { type: "json" };
import EXCL from "./excluded.json" with { type: "json" };
import { analyzeNewsImpact } from "./news-impact.mjs";
import { pathToFileURL } from "node:url";
import { isHoliday, closeMin } from "./gate.mjs";   // 🗓 BIST tatil takvimi (bot/tatil.json)
import BAYR from "./bayraklar.json" with { type: "json" };
import { readFileSync as _rfs } from "node:fs";   // 📋 istek defteri (istekOzet)
import { bayrakKomut, kuralListe } from "./kural.mjs";
import { GIST_ID, GIST_TOKEN, READ_FAILED, TG_CHAT, TG_TOKEN, gistErr, gistGet, gistPut, pushAll, sendTG, setTgKomut, siteSave, sleep } from "./ileti.mjs";
import { CONC, VIOPSET, earnDays, ideaFor, istDayOf, lv, marketContext, setMuted, shortTermC, tierOf } from "./analiz.mjs";
import { EWC, _BOS, _PX, _Z52, _eg, _macroNote, _staleNote, _vix, _vixNote, buildScanMsg, fmtTime, isTradingHours, scanAll, setEg, setEgNote, setMacroNote, setStaleNote, sigLine, viopCodes, vixLoad } from "./tara.mjs";
import { LIVE_FLAGS, PANEL_URL, PAPER_FILE, _kapi, benchObj, myEval, pct, perfReport, posEval, qMsg, quickAlerts, runPaper, setMenuApp, setupPauses, setupStats, viopExp } from "./trader.mjs";
import { WATCH, histSave, liveSave, m15Save, mcpCacheBuild, ohlcSave, viopCode, xiCore } from "./kayit.mjs";
import { _newIdeas, anLine, assetLine, assetSig, calendarBuild, flushQ, hMark, hvNow, ideasAdd, ideasLoad, karneText, macroToday, moversLine, mpPerf, myMsg, runPreopenMode, runSummaryMode, shortTermMsg, srcVerdict, themeLine, watchEval, weekReport, x30Ayi } from "./ozet.mjs";
const NEWS_ARCH  = "eagle_news_scores.json";   // günlük haber puanı arşivi (ölçüm için)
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
async function ohlcFix() {   /* günlük toplu dosyada XTUMY/XU030 yoksa yalnız onları ekle (tam tarama beklenmez) */
  const ptr = await gistGet("eagle_ptr.json", {}); if (!ptr?.ohlc || !GIST_TOKEN) return;
  const o = await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.ohlc}/raw/eagle_ohlc.json?t=${Date.now()}`, { signal: AbortSignal.timeout(30000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!o?.d || (o.d.XTUMY && o.d.XU030)) return; let n = 0;
  for (const k of ["XU030", "XTUMY"]) if (!o.d[k]) { const b = (await fetchDaily(k).catch(() => [])).slice(-260); if (b.length) { o.d[k] = { t: b.map(r => Math.round(r.ts / 1000)), o: b.map(r => r.open), h: b.map(r => r.high), l: b.map(r => r.low), c: b.map(r => r.close), v: b.map(r => r.volume || 0) }; n++; } }
  if (!n) return; o.n = Object.keys(o.d).length;
  const r = await fetch("https://api.github.com/gists/" + ptr.ohlc, { method: "PATCH", headers: { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ files: { "eagle_ohlc.json": { content: JSON.stringify(o) } } }) });
  console.log(`Günlük dosya: ${n} endeks eklendi (${r.status})`);
}
const xiLine = (x, S) => !x ? "" : `⚡ ÇOK KISA VADE (5 dk, ~15 dk gecikmeli): RSI ${x.rsi} · Bollinger %${x.bbp ?? "?"} · EMA9/21 ${x.tr > 0 ? "yukarı" : "aşağı"}${x.ev ? ` · son dönüş: ${x.ev.k} ${x.ev.dir > 0 ? "↑" : "↓"} ${x.ev.ago ? x.ev.ago + " dk önce" : "şimdi"}` : " · son 1 saatte dönüş yok"}`
  + ` · Elliott (5 dk): ${x.ew ? `${x.ew.d > 0 ? "↑" : "↓"} ${x.ew.why}` : "formasyon yok"}` + (S && S.length ? `\n   ölçüm (60 gün): ${S.some(r => r.ok) ? "tutarlı kural: " + S.filter(r => r.ok).map(r => `${r.k} ${r.dk} dk %${r.hit}`).join(", ") : `isabet %${Math.min(...S.map(r => r.hit))}–${Math.max(...S.map(r => r.hit))} → kenar yok, işlem sinyali değil (bilgi)`}` : "");
// 🩺 SİSTEM SAĞLIĞI (ABD tarafından): son tarama / canlı fiyat / komut / gün sonu zamanları (st.health) → site kartı; seansta tarama 35 dk susarsa uyarı (2 saatte en çok 1)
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
import { nakitKarsi } from "./nakit.mjs";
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
async function modelStatus(st) {
  const p = await mpPerf(st);
  if (!p) return "💼 Henüz kayıtlı model portföy yok — her Pazartesi 08:00'de gelir.";
  return `💼 MODEL PORTFÖY — ${st.mp.date} tarihinden beri (stop yiyen 🛑 stop fiyatından)\n${fmtTime()}\n\n🗓 AYLIK: ${pct(p.m.since)} (bugün ${pct(p.m.day)})\n` + p.m.rows.join("\n")
    + `\n\n📆 3 AYLIK: ${pct(p.q.since)} (bugün ${pct(p.q.day)})\n` + p.q.rows.join("\n") + `\n\n🏛 XU100 aynı dönem ${pct(p.xSince)} · bugün ${pct(p.xDay)}\n⚠ Yatırım tavsiyesi değildir.`;
}
// 📲 TELEFON BİLDİRİMİ (Web Push, 2026-11-29): ana ekrana eklenmiş uygulamaya doğrudan. Abonelik uygulamadan /push ile gelir (st.push, en çok 5 cihaz).
// Gönderilenler: yeni AL (seans), portföy çıkış uyarısı, gün sonu özeti başlığı. Biten abonelik (404/410) silinir. VAPID_PRIVATE secret yoksa sessizce kapalı.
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
const istHM = () => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); return +p.find(x => x.type === "hour").value * 60 + +p.find(x => x.type === "minute").value; };
export function endeksGeri(closed, xu, now = Date.now()) { const lim = new Date(now - 56 * 864e5).toISOString().slice(0, 10), gun = b => new Date(b.ts + 3 * 3600e3).toISOString().slice(0, 10);
  const px = d => { let v = null; for (const b of xu || []) { if (gun(b) > d) break; v = b.close; } return v; };
  const A = (closed || []).filter(x => x.k === "AL" && x.cd >= lim && x.e > 0 && x.x > 0).map(x => { const a = px(x.d), b = px(x.cd); return a > 0 && b > 0 ? (x.x / x.e - b / a) * 100 : null; }).filter(Number.isFinite);
  if (A.length < 10) return { n: A.length, zayif: false }; const m = A.reduce((p, q) => p + q, 0) / A.length; return { n: A.length, fark: +m.toFixed(1), zayif: m < 0 }; }
const egLine = g => g?.zayif ? `⚠ Son 8 haftada sonuçlanan ${g.n} AL fikri XU100'ün ortalama %${Math.abs(g.fark).toString().replace(".", ",")} gerisinde kaldı: yeni AL'lerde temkin (bilgi, karar etkisiz)` : "";
/* 🐻 XU030 düşüş rejimi (2026-12-08 kullanıcı): kapanış 200 gün ortalamasının altında → "Yeni AL" mesajına "XU030 düşüş rejiminde" satırı; rejim bitince satır yok.
   Ölçüm (portfolio-sim --alolc, 2 yıl, XU100 < MA200): düşüş rejiminde AL isabet %16, ort. R −0,51 (yükselişte %44, +0,11) */
const themesMsg = k => !k?.themes?.length ? "🎨 Tema verisi alınamadı." : `🎨 TEMALAR · ${fmtTime()}\n(1 aylık getiriye göre · 1G / 1H / 1A / 3A · eşit ağırlık)\n` + k.themes.map((t, i) => `${i + 1}. ${t.n}: ${pct(t.d1)} / ${pct(t.w1)} / ${pct(t.m1)} / ${pct(t.m3)} · lider ${t.lead}`).join("\n") + "\n\nÖlçüm (5 yıl): en güçlü 3 temanın hisseleri 10g +%0.5, en zayıf 3 temanınki 10g −%0.6.";
// 📅 TAKVİM (The New Money listesi): 30 gün — TCMB/TÜİK (macro.json kuralı) + Borsa MCP ekonomik takvim (TR ve ABD, yüksek önem) + bilanço tarihleri
// (takip listesi, portföy, son taramanın AL hisseleri; get_earnings). Bilgi — işlem kuralı değil.
function gecAL(st, signals) { const m = st?.alIlk?.m; if (!m) return []; const A = new Set(signals.filter(s => s.signal === "AL").map(s => s.sym)), S = new Set(signals.filter(s => s.signal === "SAT").map(s => s.sym));
  return Object.entries(m).filter(([k]) => !A.has(k)).map(([sym, r]) => { const px = _PX[sym] ?? null, ch = px && r.e ? +((px / r.e - 1) * 100).toFixed(1) : null;
    return { sym, ilk: r.h, e: r.e, px, ch, t: r.t, s: r.s, neden: S.has(sym) ? "şimdi SAT" : ch != null && ch > 0 ? "geç kaldı, kovalama" : "teyit zayıfladı, bekle" }; }).sort((a, b) => (b.ch ?? -99) - (a.ch ?? -99)); }
const siteRow = s => { const l = lv(s); return { sym: s.sym, tier: tierOf(s), e: s.price, t: l.tgt, s: l.stop, conf: s.confidence }; };
const HELP = "🦾 KOMUTLAR\n/durum — AI TRADER anlık\n/performans — işlem istatistiği\n/endeks — XU100 + XU030 yön ve rejim\n/model — model portföy ve getirisi\n/takip — takip listesi (12 hisse/endeks)\n/ekle SEMBOL FİYAT [LOT] — kendi portföyüne ekle (çıkış uyarıları gelir)\n/cikar SEMBOL [FİYAT] — portföyünden çıkar (sonuç /karnem'e işlenir)\n/viop — XU030 endeks vadeli önerisi + pay vadeli kontratlar\n/vadeli ekle F_THYAO1226 uzun 315 2 — VİOP pozisyonu izle (/vadeli · /vadeli sil KOD)\n/varant ekle KOD DAYANAK alim KULLANIM GG.AA.YYYY ORAN FİYAT — varant izle (/varant · /varant sil KOD)\n/faiz 38 — TL faizi (varant/hesaplayıcı)\n/favoriler … — uygulama favorilerini takip uyarılarına ekle (uygulamadan tek dokunuş)\n/metaller — altın · gümüş · paladyum (motor + haberler)\n/karnem — senin kararların vs bot fikirleri\n/lig — strateji ligi (90 gün gerçek sonuç)\n/haftaozet — haftalık özet + kaynakların kal/kapat kararı\n/portfoyum — portföyünün durumu ve çıkış uyarıları\n/alarm SEMBOL FİYAT — fiyat alarmı (seansta 5 dk; /alarm liste · /alarm sil SEMBOL)\n/bildirim … — telefon bildirimini aç (uygulamada 📬 → Bildirim ayarları) · /bildirim sil — kapat\n/temalar — 18 temanın 1G/1H/1A/3A performansı\n/piyasa — günün hareketlileri + temalar\n/takvim — 30 günlük ekonomi ve bilanço takvimi\n/hisse SEMBOL — herhangi bir hisse için trade önerisi + Borsa MCP kartı (analist, teknik, F/K, bilanço) (örn. /hisse THYAO)\n/tara — tüm AL/SAT listesi (giriş · hedef · stop)\n/karne — gönderilen fikirlerin sonucu (HEDEF/STOP/SÜRE, 7 ve 30 gün)\n/kural — etiket kuralları (canlı / onay bekliyor / ölçülüyor) · /kural KOD ac|kapat (kanıtlanan kural yalnız onayınla açılır)\n/yorum SEMBOL — Grok ile X (Twitter) duyarlılığı\n/aitest — AI anahtar testi\n\nNot: bot seansta 15 dk'da bir çalışır → cevap en geç ~15 dk içinde; seans dışında bir sonraki çalışmada.";
// 🌅 AÇILIŞ ÖNCESİ RAPOR (2026-12-08, kullanıcı: "yeni bot açılıştan önce rapor iletsin" + "Açılış yönü tahmini ve yeni al'lar gelsin"): işlem günü 09:45 TEK mesaj; tarama/işlem yok.
// Açılış yönü ÖLÇÜLDÜ (bot/acilis-olc.mjs, 2 yıl saatlik ES=F): S&P vadeli BIST kapanışından (15:00 UTC) beri ≤ −%0,3 → açılış %60 aşağı (taban %33), 3 dönemin üçünde de, plasebo %100.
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
export { HELP, aiDaily, fundRefresh, goldLink, handleCommands, mcpStock, modelStatus, myKarne, scanIndices, silentCheck, tbHist, watchAlerts, watchMsg, xiLine, xu30Gate, xu30Watch };
export { TG_ACIL, feedTut, sendTG, siteMsgTut, tgGider } from "./ileti.mjs";
export { candlePatterns, divFlags, ideaFor, marketContext, paCore, rsi2Core, setMuted, shortCore, shortTerm, temRefresh, themeCore, tickAsagi, tickYakin, tierOf, trendFlags, wma200Status, zigzag } from "./analiz.mjs";
export { buildScanMsg, hvRank, scanAll, scanOne, setSimNow, sigLine, viopCodes, vixLoad } from "./tara.mjs";
export { benchLine, benchObj, bsm, costPct, disabledSetups, eqFill, futPx, futVal, heldInfo, intRetro, kalSatir, kalibre, karneStats, marginOf, mcpEnrich, myEval, perfStats, posAlerts, posEval, qMsg, quickAlerts, riskMult, runPaper, setupOf, setupPauses, setupStats, viopExp } from "./trader.mjs";
export { histSave, liveSave, mcpCacheBuild, ohlcSave, saatlik, viopCode, xiCore } from "./kayit.mjs";
export { BEKCI, _setWatchCache, acilisTahmin, assetLine, assetSig, bayatlar, calLine, calendarBuild, daySummary, flushQ, hMark, hvNow, ideasAdd, ideasEval, ideasLoad, kalKapat, karneText, kvList, macroToday, mcpReco, mcpRecoMsg, muteCalc, myMsg, radarLine, riskRadar, shortTermMsg, srcVerdict, themeLine, tuneMinConf, vLev, vadeMsg, vadePicks, viopRefresh, weekReport, wmaScan, xiStats, xu100List } from "./ozet.mjs";
const _entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === _entry) {
  main().catch(async e => {
    console.error("FATAL:", e);
    try { await sendTG("⚠ EAGLE EYE bot HATASI: " + (e?.message || e)); } catch {}
    process.exit(1);
  });
}
