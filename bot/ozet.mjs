// EAGLE EYE bot — ozet.mjs: raporlar: gün sonu, açılış öncesi, haftalık, risk radarı, vade/fikir/izleme, VİOP tazeleme.
// bot/run.mjs'ten davranış değiştirmeden taşındı (2026-12-13, kullanıcı onayı); run.mjs aynı adları dışa vermeye devam eder.
import { fposSatir, fposSite, hesapDeger } from "./fpos-site.mjs";
import ACO from "./acilis-olc.json" with { type: "json" };
import ALLSYMS from "./allsymbols.json" with { type: "json" };
import { bayrakKarne, kaymaKarne, mergeTrades } from "./atif.mjs";
import BAYR from "./bayraklar.json" with { type: "json" };
import { fetchDaily, fetchGlobal, fetchRange, fetchVix, fetchWeekly, istDay, weekKey, yahooHeadlines } from "./data.mjs";
import DENOZ from "./denendi-ozet.json" with { type: "json" };
import { piyasaRozet, piyasaRozetSatir } from "./egitim.mjs";
import { enrichData, getHigherTrend, getSignals } from "./engine.mjs";
import { closeMin, isHoliday } from "./gate.mjs";
import KVGERI from "./kv-geri.json" with { type: "json" };
import MACRO from "./macro.json" with { type: "json" };
import { anSummary, mcpCall, mcpHealth, mcpRows } from "./mcp.mjs";
import { nakitKarsi, nakitLine } from "./nakit.mjs";
import { traderSite } from "./trader-site.mjs";
import { gunSonuEk } from "./param.mjs";
import { portfoyRiskCanli, portfoyRiskSatir } from "./risk-golge.mjs";
import syms from "./symbols.json" with { type: "json" };
import { READ_FAILED, TG_TOKEN, _site, gistGet, gistPut, pushAll, sendTG, siteSave } from "./ileti.mjs";
import THEMES_ from "./themes.json" with { type: "json" };
import { ANAME, CONC, SEKTOR, TEM, VIOPSET, earnDays, ideaFor, isMuted, istDayOf, lv, paCore, setMuted, shortTermC, temRefresh, trendFlags, wma200Status, xiInd } from "./analiz.mjs";
import { _vix, _vixNote, fmtTime, hvAt, isTradingHours, scanOne, sigLine, viopCodes, vixLoad } from "./tara.mjs";
import { nakitFaiz, METALK, PAPER_FILE, benchLine, benchObj, costPct, daysTo, karneStats, myEval, pct, perfStats, posEval, srcKey, viopExp } from "./trader.mjs";
import { EWK, WATCH, histSave, liveSave, m15Save, mcpCacheBuild, ohlcSave, viopCode } from "./kayit.mjs";
import VIOPJ from "./viop.json" with { type: "json" };
import { viopKapananUyari } from "./yeni-ozellik.mjs";

async function viopRefresh(st) {
  if (!st || (st.viopL?.d && Date.now() - st.viopL.d < 7 * 864e5)) return false;
  try { const r = await fetch("https://borsaistanbul.com/piyasalar/viop/piyasa-isleyisi/veri-dagitici-kuruluslarda-viop-sozlesmeleri", { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) }); if (!r.ok) return false;
    const t = (await r.text()).replace(/<[^>]+>/g, " "), A = new Set(ALLSYMS), L = [...new Set(t.match(/\b[A-Z][A-Z0-9]{3,5}\b/g) || [])].filter(x => A.has(x)).sort();
    if (L.length < 30) { console.log(`VİOP listesi şüpheli (${L.length}) — eski liste korunuyor.`); return false; }
    st.viopL = { d: Date.now(), list: L }; VIOPSET.clear(); for (const x of L) VIOPSET.add(x); console.log(`VİOP pay vadeli listesi tazelendi: ${L.length} hisse`); return true; } catch (e) { console.error("VİOP listesi:", e.message); return false; }
}
// 🧮 VARANT/OPSİYON (Black-Scholes, temettüsüz) — uygulama/site hesaplayıcısıyla aynı formül
const hvNow = d => { const c = (d || []).map(b => b.close).filter(x => x > 0); return hvAt(c, c.length - 1); };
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
function xiStats(R) {
  R = (R || []).filter(b => b.close > 0); if (R.length < 500) return []; const I = xiInd(R), day = b => new Date(b.ts + 3 * 3600e3).toISOString().slice(0, 10), days = [...new Set(R.map(day))], t1 = days[Math.floor(days.length / 3)], t2 = days[Math.floor(days.length * 2 / 3)], out = [];
  for (const [k, f] of Object.entries(I.X)) for (const H of [6, 12]) { const P = [[], [], []], A = [];
    for (let i = 30; i < I.n - H; i++) { if (day(R[i]) !== day(R[i + H])) continue; const d = f(i); if (!d) continue; const r = d * (I.c[i + H] / I.c[i] - 1) * 100; A.push(r); P[day(R[i]) < t1 ? 0 : day(R[i]) < t2 ? 1 : 2].push(r); }
    const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; out.push({ k, dk: H * 5, n: A.length, hit: A.length ? Math.round(A.filter(x => x > 0).length / A.length * 100) : 0, av: +av(A).toFixed(3), ok: P.every(p => p.length && av(p) > 0) }); }
  return out;
}
const hMark = (st, k) => { if (st) { st.health = st.health || {}; st.health[k] = Date.now(); } };
// 📑 TEMEL VERİ + ALTIN BAĞI (2026-12-06, kullanıcı): F/K, PD/DD, piyasa değeri, 52 hafta en yüksek/düşük → TradingView açık tarama servisi (tüm BIST, tek istek),
// günde 1 kez gist eagle_fund.json. Altın hisseleri (TRALT/TRMET/TRENJ) için XAUTRY (ons altın × USD/TRY) ile son 120 işlem günü günlük getiri korelasyonu ve betası:
// "altın %1 düşünce hisse ortalama %b düşer" — basit doğrusal regresyon (ölçüm, öneri değil). Uygulama grafik altında gösterir.
async function tgUser(st) { if (st?.botUser && st.botUserD === istDayOf(Date.now())) return st.botUser; try { const j = await (await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getMe`, { signal: AbortSignal.timeout(10000) })).json(); if (j?.result?.username && st) { st.botUser = j.result.username; st.botUserD = istDayOf(Date.now()); } } catch {} return st?.botUser || null; }
// BIST 100 bileşenleri (uygulama ana sayfası) — Borsa MCP; alınamazsa eski liste kalır
const _qOf = t => { const d = new Date(t + 108e5); return d.getUTCFullYear() * 4 + Math.floor(d.getUTCMonth() / 3); };
async function xu100List(st) { if (st?.xu100?.src === "tv" && Date.now() - st.xu100.d < 6 * 864e5 && _qOf(st.xu100.d) === _qOf(Date.now())) return st.xu100.list;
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
let _wCache = null;   // bir çalışmada tek hesap (uyarı + rapor aynı veriyi kullanır)
// TEK HİSSE trade önerisi (takip listesi + /hisse komutu). Kural botun kendisi: kalite filtreli canlı sinyal AL/SAT, değilse BEKLE + tetik.
async function watchEval(signals, bearRegime, st) {
  if (_wCache) return _wCache;
  const out = []; for (const sym of [...new Set([...WATCH, ...(st?.favs || [])])].slice(0, 30)) out.push(await ideaFor(sym, signals, bearRegime, st));   // takip + uygulama favorileri (/favoriler)
  return (_wCache = out);
}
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
async function myMsg(st, signals) {
  if (!st.my || !Object.keys(st.my).length) return "💼 PORTFÖYÜM boş. Eklemek için: /ekle THYAO 314 (lot isteğe bağlı: /ekle THYAO 314 100)";
  const r = await myEval(st, signals);
  return `💼 PORTFÖYÜM · ${fmtTime()}\n` + r.map(x => x.text).join("\n") + "\n\nYalnız ölçülmüş çıkış uyarıları kullanılır. ⚠ Yatırım tavsiyesi değildir.";
}
// seans içi: bir hissede YENİ çıkış uyarısı çıkınca anında (hisse başına günde 1)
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
  const eq = hesapDeger(st), V = fposSite(st);
  const dp = st.dayKey === today && st.dayStart ? (eq / st.dayStart - 1) * 100 : null;
  const closed = (st.trades || []).filter(t => t.close === today), opened = Object.entries(st.pos || {}).filter(([, p]) => p.date === today);
  let m = `🌇 GÜN SONU ÖZETİ\n${fmtTime()}\n\n📊 AI TRADER: ${Math.round(eq).toLocaleString("tr-TR")}₺ · bugün ${pct(dp)} · başlangıçtan ${pct((eq / st.start - 1) * 100)} · açık ${Object.keys(st.pos || {}).length} hisse${V.length ? ` + ${V.length} VİOP` : ""}`;
  m += `\n   Bugün açılan (${opened.length + V.filter(f => f.d === today).length}): ${[...opened.map(([s, p]) => `${s} @${p.entry}`), ...V.filter(f => f.d === today).map(f => `${f.sym} VİOP ${f.side < 0 ? "kısa" : "uzun"} @${f.e}`)].join(", ") || "-"}`;
  if (V.length) m += `\n   Açık VİOP (${V.length}):\n` + V.map(f => "   " + fposSatir(f)).join("\n");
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
  try { if (st.intEarned) m += `\n\n🏦 Boştaki nakit %${+(nakitFaiz(istDay(Date.now())) * 100).toFixed(1)}/yıl faizle değerlendiriliyor: toplam +${Math.round(st.intEarned).toLocaleString("tr-TR")}₺`; } catch {}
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
  try { const K = []; for (const [k] of SEKTOR) { const a = await assetSig(k).catch(() => null); if (a) K.push({ key: k, n: a.n.replace(/ endeksi$/, ""), c: a.c, dr: a.dr, r21: a.r21, dir: a.dir, conf: a.conf ?? null, tt: a.tt || false, stale: a.stale }); }
    if (K.length) _site.sektor = K; } catch (e) { console.error("Sektör endeksleri:", e.message); }   /* 📊 #298 24 sektör endeksi teknik motorla (yalnız site; Telegram'a ek satır yok) */
  try { const M = []; for (const k of ["XAU", "XAG", "XPD"]) { const a = await assetSig(k); if (a) M.push({ ...a, news: await yahooHeadlines(k, 2) }); }
    if (M.length) { _site.metals = M; m += "\n\n🥇 DEĞERLİ METALLER (ons, USD · teknik motor)\n" + M.map(a => assetLine(a) + a.news.map(h => `\n   📰 ${h.t}`).join("")).join("\n"); } } catch (e) { console.error("Metaller:", e.message); }
  if (_vixNote) m += "\n\n" + _vixNote;
  try { const k = await shortTermC(), tl = themeLine(k), ml = moversLine(k); if (tl) m += "\n\n" + tl; if (ml) m += "\n\n" + ml; _site.themes = k?.themes ? k.themes.map(t => ({ ...t, all: THEMES_[t.n] || t.mem })) : null; _site.themeMiss = k?.themes ? Object.keys(THEMES_).filter(n => !k.themes.some(t => t.n === n)).map(n => ({ n, all: THEMES_[n] })) : null;   /* #298 sitede tam üye listesi (ölçüm sıralaması aynı: yalnız likit üyeler) */ _site.movers = k?.movers || null; } catch (e) { console.error("Temalar:", e.message); }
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
  let _kap = null; try { _kap = await liveSave(); } catch (e) { console.error("Canlı fiyat:", e.message); }   // kapanış fiyatları (uygulama listesi/1G grafiği)
  try { await m15Save(true); } catch (e) { console.error("15 dk mum:", e.message); }   // gün sonu: kapanış mumları + haftalık arşiv
  try { await histSave(); } catch (e) { console.error("Uzun dönem grafik:", e.message); }
  // site verisi: kısa vade, MA20 limit, 200 HMA, karne, model portföy (gün sonu)
  try { await gunSonuEk(st, istD, { sendTG, daily: fetchDaily, kapiD: (await gistGet("eagle_kapi.json", null).catch(() => null))?.d || null }); } catch (e) { console.error("Gün sonu ölçümleri:", e.message); }   // #343 stop kalitesi, süzgeç karnesi, bakım
  try { const k = await shortTermC(); await siteSave({ trader: traderSite(st, s => _kap?.[s]?.p), kisa: k ? { day: k.day, ayi: (await x30Ayi()) || undefined, rev: k.rev, xDay: k.xDay, upMkt: k.upMkt, al: kvList(k), ma20: isMuted("MA20") ? [] : k.ma20 || [], weak: k.weak.map(r => ({ sym: r.sym, dr: r.dr })), ew: (k.ew || []).filter(r => !isMuted("EW:" + r.k)).slice(0, 12).map(r => ({ sym: r.sym, c: r.c, why: r.why, m: r.m, stop: r.stop, tgt: r.tgt })), paw: (k.paw || []).map(r => ({ sym: r.sym, k: r.k, t: r.t })), ews: (k.ews || []).map(r => ({ sym: r.sym, why: r.why, m: r.m, lv: r.lv })) } : null,
      wma: _site.wma || [], vade: _site.vade || null, radar: _site.radar || null, bench: _site.bench || null, denendi: DENOZ, health: st.health || null, bayat: st.bayat || null, pushLast: st.pushLast || null, pushLog: (st.pushLog || []).filter(x => x.ok > 0), bot: await tgUser(st), xu100: await xu100List(st), lig: await (async () => { try { const b = await ideasLoad(); return b ? srcVerdict(b).slice(0, 20) : null; } catch { return null; } })(), vade: { pay: viopCodes("THYAO").map(x => x.slice(-4)), endeks: viopCodes("XU030").map(x => x.slice(-4)) }, xu30: _site.xu30 || null, metals: _site.metals || null, sektor: _site.sektor || null, viop: [...VIOPSET], tem: Object.fromEntries([...VIOPSET, "XU030D", ...METALK].filter(k => TEM[k]).map(k => [k, { s: TEM[k].s, p: TEM[k].p, src: TEM[k].src }])), earnRisk: _site.earnRisk || null, rf: st.rf || null, themes: _site.themes || null, themeMiss: _site.themeMiss || null, movers: _site.movers || null, takvim: _site.takvim || null, karneP: _site.karneP || null, muted: st.muted || {}, mcp: _site.mcp || null, karne: karne || "", model: st.mp || null, mpHist: st.mpHist || [], mpPerf: await mpPerf(st).then(p => p && { m: { since: p.m.since, day: p.m.day }, q: { since: p.q.since, day: p.q.day }, xSince: p.xSince }).catch(() => null) }); } catch (e) { console.error("Site verisi:", e.message); }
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
let _x30 = null; async function x30Ayi() { if (_x30 != null) return _x30; try { const c = (await fetchDaily("XU030")).map(b => b.close).filter(v => v > 0); _x30 = c.length >= 200 && c.at(-1) < c.slice(-200).reduce((a, b) => a + b, 0) / 200; } catch { _x30 = false; } return _x30; }
const moversLine = k => { const M = k?.movers; if (!M) return ""; const f = a => a.slice(0, 5).map(r => `${r.sym} ${pct(r.dr)}`).join(", ");
  return `🚀 GÜNÜN HAREKETLİLERİ: yükselen ${f(M.up)}\n   düşen ${f(M.down)}` + (M.vol.length ? `\n   olağandışı hacim: ${M.vol.slice(0, 5).map(r => `${r.sym} ${r.vr}× (${pct(r.dr)})`).join(", ")}` : "") + "\n   (bilgi; gün ≤−%4 düşenler 3 günde piyasanın ~%1.3 gerisinde kalıyor)"; };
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
  { const ym = makroYarinSatir(d, st); if (ym) L.push(ym); }
  try { const R = await riskRadar(await shortTermC()); if (R.n) L.push(`🛰 Risk radarı: ${R.n}/${R.of} eşik · ` + R.items.filter(x => x.a).map(x => `${x.n} ${x.v}`).join(" · ")); } catch (e) { console.error("Risk radarı:", e.message); }
  const ok = await sendTG(L.join("\n"));
  if (ok !== false) { st.preDay = d; await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); try { await siteSave({ pre: { d, m: L.slice(1).join("\n") } }); } catch (e) { console.error("Site (açılış öncesi):", e.message); } }   /* site = Telegram (eşlik testi) */
  console.log(`Açılış öncesi raporu ${ok !== false ? "gönderildi" : "GÖNDERİLEMEDİ"}`);
}
export const _setWatchCache = v => { _wCache = v; };   // yalnız test

function makroYarinSatir(todayIso, st) {
  const t = new Date(todayIso + "T12:00:00Z");
  do { t.setUTCDate(t.getUTCDate() + 1); } while (t.getUTCDay() === 0 || t.getUTCDay() === 6);
  const yarin = t.toISOString().slice(0, 10), p = [];
  const mc = macroToday(yarin); if (mc.length) p.push(`📅 Yarın (${yarin.slice(8, 10)}.${yarin.slice(5, 7)}): ${mc.join(" · ")}`);
  const pv = viopExp(viopCode("THYAO", new Date(todayIso + "T12:00:00Z")));
  if (pv && daysTo(pv.exp, Date.parse(todayIso + "T12:00:00Z")) <= 2) p.push(`VİOP vade sonu yakın (${pv.exp})`);
  const ku = viopKapananUyari(VIOPJ, st, todayIso); if (ku.metin) p.push(ku.metin);
  return p.length ? p.join("\n") : null;
}
export { _newIdeas, anLine, assetLine, assetSig, calLine, calendarBuild, daySummary, flushQ, hMark, hvNow, ideasAdd, ideasEval, ideasLoad, kalKapat, karneText, kvList, macroToday, makroYarinSatir, mcpReco, mcpRecoMsg, moversLine, mpPerf, muteCalc, myMsg, radarLine, riskRadar, runPreopenMode, runSummaryMode, shortTermMsg, srcVerdict, themeLine, tuneMinConf, vLev, vadeMsg, vadePicks, viopRefresh, watchEval, weekReport, wmaScan, x30Ayi, xiStats, xu100List };
