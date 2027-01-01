// EAGLE EYE bot — trader.mjs: Eagle Trader (kağıt hesap): runPaper, performans, kurulum istatistiği, risk, pozisyon değerlendirme.
// bot/run.mjs'ten davranış değiştirmeden taşındı (2026-12-13, kullanıcı onayı); run.mjs aynı adları dışa vermeye devam eder.
import { kellyCarpan, mergeTrades, rOf as rOfT, riskMultR } from "./atif.mjs";
import BAYR from "./bayraklar.json" with { type: "json" };
import { fetchDaily, fetchWeekly, istDay } from "./data.mjs";
import EWJ from "./erken-uyari.json" with { type: "json" };
import { piyasaAlarm } from "./erken-uyari.mjs";
import { ETIKET, canliKurallar, etiketKarne, etiketler, karneSatir, onerilecek } from "./etiket.mjs";
import { isHoliday } from "./gate.mjs";
import { KAPI, canliFlags, kuralBildir } from "./kural.mjs";
import { anSummary, mcpCall } from "./mcp.mjs";
import { metaP } from "./meta.mjs";
import { swingAlan, swingCikis } from "./swing.mjs";
import { READ_FAILED, TG_TOKEN, feedTut, gistGet, gistPut, pushAll, sendTG, siteMsgTut } from "./ileti.mjs";
import { TEM, VIOPSET, divFlags, earnDays, lv, paCore, sectorOf, tickOf, tierOf, trendFlags, wma200Status } from "./analiz.mjs";
import { EWC, fmtTime, isTradingHours, viopCodes } from "./tara.mjs";
import VIOPJ from "./viop.json" with { type: "json" };
import { viopKapananUyari } from "./yeni-ozellik.mjs";

const VER = (process.env.GITHUB_SHA || "").slice(0, 7) || undefined;   // uzlastir: işlemi açan kod sürümü
let LIVE_FLAGS = canliFlags(BAYR), _kapi = null;   // onaylı bayraklar canlı cfg'ye (simülatördeki B de taşır)

const PANEL_URL = "https://mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/";
async function setMenuApp(url) {   /* sohbetin solundaki menü düğmesi uygulamayı Telegram içinde açar */
  try { const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/setChatMenuButton`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ menu_button: { type: "web_app", text: "📊 Panel", web_app: { url } } }), signal: AbortSignal.timeout(10e3) });
    return !!(await r.json())?.ok; } catch { return false; }
}
const PAPER_FILE = "feybot_paper.json";
const START = +(process.env.START_CASH || 500000);   // başlangıç sermayesi (varsayılan 500.000₺)
const ncdf = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
function bsm(S, K, T, r, v, call) {
  if (!(S > 0 && K > 0 && v > 0)) return null; if (T <= 0) return { p: Math.max(0, call ? S - K : K - S), d: call ? (S > K ? 1 : 0) : (S < K ? -1 : 0), th: 0 };
  const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r + v * v / 2) * T) / sq, d2 = d1 - sq, df = Math.exp(-r * T), pdf = Math.exp(-d1 * d1 / 2) / Math.sqrt(2 * Math.PI);
  const p = call ? S * ncdf(d1) - K * df * ncdf(d2) : K * df * ncdf(-d2) - S * ncdf(-d1), th = (-(S * pdf * v) / (2 * Math.sqrt(T)) - (call ? r * K * df * ncdf(d2) : -r * K * df * ncdf(-d2))) / 365;
  return { p, d: call ? ncdf(d1) : ncdf(d1) - 1, th };
}
// Geçmiş oynaklık (20 gün, yıllık) ve son 1 yıl içindeki sırası (0–100)
const viopExp = code => { const m = String(code).match(/^F_([A-Z0-9]+?)(\d{2})(\d{2})$/); if (!m) return null; const last = new Date(Date.UTC(2000 + +m[3], +m[2], 0)); while (last.getUTCDay() === 0 || last.getUTCDay() === 6 || isHoliday(last.toISOString().slice(0, 10))) last.setUTCDate(last.getUTCDate() - 1); return { sym: m[1], exp: last.toISOString().slice(0, 10) }; };
const daysTo = (iso, base = Date.now()) => Math.ceil((Date.parse(iso + "T15:00:00Z") - base) / 864e5);
// 🏦 NAKİT FAİZİ (kullanıcı 2026-12-01: bot kurulduğundan beri TL faizi ortalama %39) — boştaki nakit günlük %39/365 işler
const CASH_RATE = 0.39;   // VİOP taşıma maliyeti + simülatör tabanı + faiz engeli (fiili fonlama %39). Canlı nakit faizi: nakitFaiz
// 🏦 #333 TARİHSEL POLİTİKA FAİZİ (TCMB 1 hafta repo, borç verme; kaynak tcmb.gov.tr "1 Hafta Repo" tablosu, 2026-12-21 okundu) — yalnız deney (cfg.faizTarih):
// Gemini denetimi #256: FK 2017–2022'ye bugünkü %39'u uyguluyordu. Canlı nakit faizi 2026-12-22'den beri bu tablodan (#340).
export const TCMB = [["2016-11-25",8],["2018-06-01",16.5],["2018-06-08",17.75],["2018-09-14",24],["2019-07-26",19.75],["2019-09-13",16.5],["2019-10-25",14],["2019-12-13",12],["2020-01-17",11.25],["2020-02-20",10.75],["2020-03-18",9.75],["2020-04-23",8.75],["2020-05-22",8.25],["2020-09-25",10.25],["2020-11-20",15],["2020-12-25",17],["2021-03-19",19],["2021-09-24",18],["2021-10-22",16],["2021-11-19",15],["2021-12-17",14],["2022-08-19",13],["2022-09-23",12],["2022-10-21",10.5],["2022-11-25",9],["2023-02-24",8.5],["2023-06-23",15],["2023-07-21",17.5],["2023-08-25",25],["2023-09-22",30],["2023-10-27",35],["2023-11-24",40],["2023-12-22",42.5],["2024-01-26",45],["2024-03-22",50],["2024-12-27",47.5],["2025-01-24",45],["2025-03-07",42.5],["2025-04-18",46],["2025-07-25",43],["2025-09-12",40.5],["2025-10-24",39.5],["2025-12-12",38],["2026-01-23",37],["2026-10-23",36]];   // 2026-12-10 PPK: %36 sabit (2026-12-21 doğrulandı)
// 🏦 #340 CANLI NAKİT FAİZİ: hesap 2026-12-21'e kadar sabit %39 ile işledi (geçmiş yeniden yazılmaz), sonrası TCMB politika faizi. PPK_SONRAKI geçince tools/live.mjs tabloyu güncelletir.
export const NAKIT_TCMB = "2026-12-22", PPK_SONRAKI = "2027-01-21";
export const nakitFaiz = d => (d >= NAKIT_TCMB ? faizOn(d, true) : CASH_RATE);
// Bileşik nakit büyümesi (d0 → d1, gün gün oran): "faiz üstü" ve "nakde karşı" aynı oranla kıyaslanır
export const nakitCarpan = (d0, now = Date.now()) => { let k = 1, t = Date.parse(d0); if (!isFinite(t)) return 1; for (; t + 864e5 <= now; t += 864e5) k *= 1 + nakitFaiz(new Date(t + 864e5).toISOString().slice(0, 10)) / 365; return k * (1 + nakitFaiz(new Date(now).toISOString().slice(0, 10)) / 365 * Math.max(0, (now - t) / 864e5)); };
export const faizOn = (d, tarih) => { if (!tarih || !d) return CASH_RATE; let r = TCMB[0][1]; for (const [t, v] of TCMB) { if (t <= d) r = v; else break; } return r / 100; };
// 📑 VİOP TEMİNATI: teminat/kontrat = PSR × fiyat × sözleşme büyüklüğü (Gedik Yatırım tablosu, Takasbank PSR + kurum uygulaması)
const TKEY = { XU030: "XU030D", XAU: "XAUUSD", XAG: "XAGUSD", XPD: "XPDUSD" }, METALK = new Set(["XAUUSD", "XAGUSD", "XPDUSD", "XPTUSD"]);
// teminat = PSR × YAKIN VADE fiyatı × büyüklük (kullanıcının Takasbank listesiyle 33/33 doğrulandı); yakın vade ≈ spot × (1 + %39 × kalan gün/365). Metaller: USD, spot.
const marginOf = (sym, price, base = Date.now()) => { const k = TKEY[sym] || sym, r = TEM[k]; if (!r || !(price > 0)) return null; if (METALK.has(k)) return +(r.p * price * r.s).toFixed(2);
  const x = viopExp(viopCodes(sym, new Date(base))[0]); return +(r.p * (x ? futPx(price, x.exp, base) : price) * r.s).toFixed(2); };
const futPx = (S, exp, base) => S * (1 + CASH_RATE * Math.max(0, daysTo(exp, base)) / 365);
const futVal = (st, priceOf, base) => Object.values(st.fpos || {}).reduce((a, f) => { const S = priceOf(f.sym); return a + f.margin + (S > 0 ? f.side * (futPx(S, f.exp, base) - f.e) * f.n * f.mult : 0); }, 0);
// Geriye dönük faiz: işlem geçmişinden her günün yatırılmış tutarı → boştaki nakit × %39/365 × gün; equityLog de düzeltilir
// 📈 GÜNLÜK FAİZ EĞRİSİ (2026-12-06, kullanıcı: "faizi tek seferde koydun, günlük ekle"): sermaye kaydındaki boşluklar (bot 11 Eyl–22 Kas çalışmadı)
// iş günü iş günü doldurulur; nakit faizi günlük birikimle (bileşik, %39/365) iki uç arasında dağıtılır → grafikte basamak yok.
function eqFill(E) {
  const out = []; for (let i = 0; i < (E || []).length; i++) { out.push(E[i]); const a = E[i], b = E[i + 1]; if (!b) break;
    const days = []; for (let t = Date.parse(a.d) + 864e5; t < Date.parse(b.d); t += 864e5) { const w = new Date(t).getUTCDay(); if (w && w < 6) days.push(new Date(t).toISOString().slice(0, 10)); }
    const n = Math.round((Date.parse(b.d) - Date.parse(a.d)) / 864e5); if (!days.length || n < 2) continue;
    const g = Math.pow(b.eq / a.eq, 1 / n); for (const d of days) out.push({ ...a, d, eq: Math.round(a.eq * Math.pow(g, Math.round((Date.parse(d) - Date.parse(a.d)) / 864e5))), fill: 1 }); }
  return out; }
function intRetro(st, today) {
  const E = st.equityLog || []; if (E.length < 2) { st.intRetro = { d: today, total: 0 }; return 0; }
  const inv = d => (st.trades || []).filter(t => t.open && t.close && t.open <= d && d < t.close).reduce((a, t) => a + (t.entry || 0) * (t.lot || 0), 0) + Object.values(st.pos || {}).filter(p => p.date && p.date <= d).reduce((a, p) => a + p.entry * p.lot, 0);
  let cum = 0; for (let i = 0; i < E.length; i++) { E[i].eq = Math.round(E[i].eq + cum); if (i < E.length - 1) { const g = Math.max(0, Math.round((Date.parse(E[i + 1].d) - Date.parse(E[i].d)) / 864e5)), idle = Math.max(0, E[i].eq - cum - inv(E[i].d)); cum += idle * CASH_RATE / 365 * g; } }
  const tail = Math.max(0, Math.round((Date.parse(today) - Date.parse(E.at(-1).d)) / 864e5)); cum += Math.max(0, st.cash) * CASH_RATE / 365 * tail;
  st.cash += cum; st.intEarned = (st.intEarned || 0) + cum; st.intRetro = { d: today, total: Math.round(cum) }; return cum;
}
function setupOf(s) { return s.mpB ? "model" : s.tobo ? "tobo" : s.dip ? "dip" : (s.htf === "YUKARI" ? "trend" : "counter"); }
// 🔁 #333 çıkış nedeni dağılımı (SIG/BE/TP/SL/TS/ZAMAN…) — başabaş stop ne sıklıkla kesiyor, site + mesaj
export function cikisSay(trades) { const m = {}; for (const t of trades || []) { const k = t.reason || "?"; (m[k] ||= { n: 0, pnl: 0 }); m[k].n++; m[k].pnl += t.pnl || 0; } for (const v of Object.values(m)) v.pnl = Math.round(v.pnl); return m; }
function setupStats(trades) {
  const m = {};
  for (const t of trades || []) { const k = t.setup || "?"; (m[k] = m[k] || { n: 0, w: 0, pnl: 0 }); m[k].n++; if ((t.pnl || 0) > 0) m[k].w++; m[k].pnl += (t.pnl || 0); }
  return m;
}
// AMPİRİK BUDAMA + SOĞUMA: ≥10 kapanan işlemi olan ve SON 10 işlemi net zararda olan kurulum, son işleminin kapanışından
// itibaren COOL_DAYS gün durur; sonra küçük riskle (riskMult 0.6) yeniden denenir. Yeni deneme de zarar ederse yine durur.
// Eskiden süresizdi: kapalı kurulum işlem açmadığı için yeni veri hiç gelmiyor → bir kez kapanan ASLA geri açılmıyordu
// (2026-11: trend Temmuz'dan, dip Ağustos'tan kilitliydi → düşüş rejiminde yalnız dip açılabildiği için AI TRADER hiç işlem açamıyordu).
const COOL_DAYS = 30;
function setupPauses(trades, today = new Date().toISOString().slice(0, 10), pos = null) {
  const by = {}, out = {}; if (pos) trades = mergeTrades(trades, pos);   // pos verilirse yarım satış + kalanı TEK işlem sayılır
  for (const t of trades || []) (by[t.setup || "?"] = by[t.setup || "?"] || []).push(t);
  for (const [k, arr] of Object.entries(by)) {
    if (arr.length < 10) continue;
    const last10 = [...arr].sort((a, b) => String(b.close || "").localeCompare(String(a.close || ""))).slice(0, 10);   // en yeni 10
    const pnl10 = last10.reduce((a, t) => a + (t.pnl || 0), 0);
    const ago = (Date.parse(today) - Date.parse(last10[0].close)) / 864e5;   // tarih yoksa NaN → güvenli taraf: durdur
    if (pnl10 < 0 && !(ago >= COOL_DAYS)) out[k] = { pnl10: Math.round(pnl10), daysLeft: isFinite(ago) ? Math.ceil(COOL_DAYS - ago) : COOL_DAYS };
  }
  return out;
}
// 🧊 EAGLE TRADER KİLİDİ (2026-12-10, kullanıcı "görünür yap"): savunmada yalnız dip açılır; dip soğumadaysa hiç giriş olmaz → sitede neden + bitiş tarihi. Yalnız bilgi, karar değişmez.
function disabledSetups(trades, today, pos = null) {
  return new Set(Object.keys(setupPauses(trades, today, pos)));
}

// PORTFÖY YÖNETİCİSİ (anahtarsız, kural-tabanlı): kurulumun GERÇEK beklentisine göre risk çarpanı
function riskMult(setup, st, merge = false, pr = null) {   /* pr: CAL deneyi önseli (geçmiş yılların kurulum isabeti) */
  const s = setupStats(merge ? mergeTrades(st.trades, st.pos) : st.trades)[setup];
  if ((!s || s.n < 3) && pr == null) return 1;            // yeterli kanıt yok → nötr
  const wr = ((s?.w || 0) + (pr != null ? 8 * pr : 4)) / ((s?.n || 0) + 8);       // Bayes (Beta 4,4): küçük örneği %50e shrink
  return wr > 0.55 ? 1.3 : wr < 0.45 ? 0.6 : 1;
}
function corr(a, b) {
  if (!a || !b || a.length < 5 || b.length < 5) return 0;
  const n = Math.min(a.length, b.length), x = a.slice(-n), y = b.slice(-n);
  const mx = x.reduce((q, v) => q + v, 0) / n, my = y.reduce((q, v) => q + v, 0) / n;
  let nu = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { const u = x[i] - mx, w = y[i] - my; nu += u * w; dx += u * u; dy += w * w; }
  return (dx && dy) ? nu / Math.sqrt(dx * dy) : 0;
}

// MCP olay/analist/temel katmanı (sunucu-tarafı; yalnız en güçlü adaylar — hız + fail-safe).
// Sinyalleri yerinde zenginleştirir: s.blackout (kazanç yakın), s.weakFund (zararda), s.analyst + güven tilt'i.
async function mcpEnrich(cands) {
  const now = Date.now();
  for (const s of cands) {
    const c0 = s.confidence;
    const [ear, an, fr] = await Promise.all([
      mcpCall("get_earnings", { symbol: s.sym, market: "bist" }),
      mcpCall("get_analyst_data", { symbol: s.sym, market: "bist" }),
      mcpCall("get_financial_ratios", { symbol: s.sym, market: "bist" }),
    ]);
    if (ear?.next_earnings_date) {                                  // kazanç kara listesi: ≤3 gün → gap riski, açma
      const days = Math.round((Date.parse(ear.next_earnings_date) - now) / 864e5);
      if (days >= 0 && days <= 3) { s.blackout = true; s.mcpNote = `bilanço ${days}g`; }
    }
    // analist teyidi → güven tilt'i. Yeni BorsaMCP upside_potential vermiyor → ortalama hedef fiyattan (mean_target) hesapla
    const as_ = anSummary(an), cons = as_?.consensus || "", mt = +(as_?.mean_target) || 0;
    const up = typeof an?.upside_potential === "number" ? an.upside_potential : (mt > 0 && s.price > 0 ? (mt - s.price) / s.price * 100 : undefined);
    if (/strong buy/i.test(cons)) s.confidence = Math.min(99, s.confidence + 8);
    else if (/buy/i.test(cons)) s.confidence = Math.min(99, s.confidence + 4);
    else if (/sell/i.test(cons)) s.confidence = Math.max(0, s.confidence - 6);
    if (cons) s.analyst = cons + (typeof up === "number" ? ` ${up.toFixed(0)}%` : "");
    const pe = fr?.valuation?.pe_ratio;                             // temel kapısı: zarar eden şirket (PE≤0) → ele
    if (typeof pe === "number" && pe <= 0) { s.weakFund = true; s.mcpNote = (s.mcpNote ? s.mcpNote + " · " : "") + "zararda(PE<0)"; }
    s._mcpAdj = s.confidence - c0;                                  // güven ayarı → günlük önbelleğe yazılır
  }
}

// 🏦 BORSA MCP ÖNERİLERİ (kullanıcı isteği 2026-11-28): sunucunun KENDİ taramaları (XU100) + analist konsensüsü + tek hisse kartı.
// Bunlar botun ölçtüğü kurallar DEĞİL → mesajda "bilgi" diye ayrı gösterilir; botun AL/SAT kararını değiştirmez (yalnız mevcut mcpEnrich güven ayarı).
function qMsg(st, title, text) { if (!st) return sendTG(text); siteMsgTut(text); feedTut(text, "kuyruk"); st.pendQ = [...(st.pendQ || []), { t: Date.now(), title, text }].slice(-30); return Promise.resolve(true); }
function posEval(st, P) {   // P: { SYM: fiyat }
  const out = [], rf = (st.rf || 0) / 100;
  for (const [k, f] of Object.entries(st.fut || {})) { const S = P[f.sym]; if (!(S > 0)) continue; const mv = f.side * (S / f.e - 1) * 100, pnl = f.side * (S - f.e) * f.n * f.mult, dt = daysTo(f.exp);
    out.push({ id: "F:" + k, t: "fut", k, sym: f.sym, mv, pnl, dt, line: `📑 ${k} ${f.side > 0 ? "uzun" : "kısa"} ${f.n} kontrat · giriş ${f.e} → dayanak ${S} (${pct(mv)}) · K/Z ≈ ${Math.round(pnl).toLocaleString("tr-TR")}₺ · vadeye ${dt} gün` }); }
  for (const [k, w] of Object.entries(st.war || {})) { const S = P[w.sym]; if (!(S > 0)) continue; const T = Math.max(0, daysTo(w.exp)) / 365, b = bsm(S, w.K, T, rf, w.v || 0.4, w.call); if (!b) continue;
    const th = b.p * w.ratio, ch = w.e > 0 ? (th / w.e - 1) * 100 : 0, dt = daysTo(w.exp);
    out.push({ id: "W:" + k, t: "war", k, sym: w.sym, ch, dt, line: `🎟 ${k} (${w.sym} ${w.call ? "alım" : "satım"} ${w.K}) · teorik ${th.toFixed(3)}₺ (alış ${w.e} → ${pct(ch)}) · delta ${b.d.toFixed(2)} · günlük zaman kaybı ${(b.th * w.ratio).toFixed(4)}₺ · vadeye ${dt} gün${st.rf ? "" : " · ⚠ faiz girilmedi (/faiz ORAN)"}` }); }
  return out;
}
function posAlerts(st, P) {
  const A = [], seen = st.posAl = st.posAl || {}, once = (key, msg) => { if (!seen[key]) { seen[key] = Date.now(); A.push(msg); } };
  for (const x of posEval(st, P)) {
    if (x.dt <= 3 && x.dt >= 0) once(x.id + ":vade", `⏳ ${x.k}: vadeye ${x.dt} gün — ${x.t === "fut" ? "pozisyonu çevir (sonraki vadeye) ya da kapat" : "zaman kaybı hızlanır, kapatmayı düşün"}`);
    if (x.t === "fut") { if (x.mv <= -5) once(x.id + ":-5", `🔴 ${x.k}: dayanak aleyhine ${pct(x.mv)} — kaldıraçla teminatın büyük kısmı gitmiş olabilir (stop?)`); if (x.mv >= 10) once(x.id + ":+10", `🟢 ${x.k}: dayanak lehine ${pct(x.mv)} — kâr al / stopu yükselt`); }
    else { if (x.ch >= 100) once(x.id + ":+100", `🟢 ${x.k}: teorik değer +%100 — kârın bir kısmını al`); else if (x.ch >= 50) once(x.id + ":+50", `🟢 ${x.k}: teorik değer +%50`); if (x.ch <= -50) once(x.id + ":-50", `🔴 ${x.k}: teorik değer −%50`); }
  }
  return A;
}
async function quickAlerts(st, S, alarmsOnly = false) {
  if (!st || !S) return 0; const out = [], d = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  for (const [sym, arr] of Object.entries(st.alarms || {})) { const p = S[sym]?.p; if (!(p > 0)) continue; const keep = [];
    for (const a of arr) { if (a.up ? p >= a.px : p <= a.px) out.push(`🔔 ${sym} ALARM: ${a.up ? "≥" : "≤"} ${a.px}₺ — şimdi ${p}₺`); else keep.push(a); }
    if (keep.length) st.alarms[sym] = keep; else delete st.alarms[sym]; }
  if (!alarmsOnly) for (const [sym, m] of Object.entries(st.my || {})) { const x = S[sym]; if (!x || !(x.p > 0)) continue; const W = [], K = [];
    if (m.e > 0 && x.p <= m.e * 0.92) { W.push(`girişin %8 altı (stop ${+(m.e * 0.92).toFixed(2)}₺)`); K.push("stop"); }
    if (x.pc > 0 && (x.p / x.pc - 1) * 100 <= -4) { W.push(`bugün ${pct((x.p / x.pc - 1) * 100)} (sert düşüş: 3g −%1.25)`); K.push("dusus"); }
    if (!W.length) continue; if (!st.myQ || st.myQ.d !== d) st.myQ = { d, s: {} }; const key = K.join("|");
    if (st.myQ.s[sym] === key) continue; st.myQ.s[sym] = key; out.push(`🔴 ${sym} ${x.p}₺${m.e > 0 ? ` (girişten ${pct((x.p / m.e - 1) * 100)})` : ""} — ÇIK/AZALT: ${W.join(" · ")}`); }
  if (!alarmsOnly) { const P = {}; for (const k of Object.keys(S)) P[k] = S[k].p; out.push(...posAlerts(st, P)); }
  if (!out.length) return 0;
  await sendTG(`⚡ ANLIK UYARI · ${fmtTime()}\n` + out.join("\n")); await pushAll(st, "⚡ Anlık uyarı", out.join("\n").replace(/🔴 |🔔 /g, ""), "anlik");
  return out.length;
}

// 📈 GRAFİK VERİSİ — TÜM ARANABİLİR HİSSELER (2026-11-29): uygulamada aranabilen 616 hissenin (bot/allsymbols.json) her biri için gün sonunda
// hisse başına küçük dosya "h_<SEMBOL>.json" (son 260 gün günlük + 5 yıl haftalık + tüm zamanlar aylık kapanış) → AYRI gist (ptr.hist).
// Uygulama yalnız açılan hissenin dosyasını çeker (~25 KB). Ana gist küçük kalır; 80'er dosyalık parçalar halinde yazılır.
// 📈 ENDEKS SİNYALİ + GERİYE DÖNÜK KARNE (2026-12-06, ABD ixSigHtml): günlük motor kararı her gün için (yalnız o güne kadarki veriyle, ileriye bakmaz)
// → 10 gün sonra endeks yönü tuttu mu. Uygulama endeks grafiğinin altında tek satır (h_<ENDEKS>.json ix). Gün sonunda bir kez.
export function kalibre(L, puan, R) { const A = (L || []).filter(x => puan(x) > 0 && Number.isFinite(R(x))); if (A.length < 20) return null;
  return { n: A.length, d: [[0, 70, "<70"], [70, 85, "70–85"], [85, 999, "≥85"]].map(([a, b, ad]) => { const X = A.filter(x => puan(x) >= a && puan(x) < b);
    return { ad, n: X.length, w: X.length ? Math.round(X.filter(x => R(x) > 0).length / X.length * 100) : 0, r: X.length ? +(X.reduce((p, x) => p + R(x), 0) / X.length).toFixed(2) : 0 }; }).filter(x => x.n) }; }
export const kalSatir = (ad, k) => k ? `🎯 Puan → gerçek isabet · ${ad} (${k.n} sonuç): ` + k.d.map(x => `${x.ad} %${x.w} · ${x.r >= 0 ? "+" : ""}${x.r.toFixed(2)}R (${x.n})`).join(" · ") : "";
function perfStats(st) {
  const cl = mergeTrades(st.trades || [], st.pos || {}), n = cl.length;   // 2026-12-06: pozisyon bazlı (yarım kâr satışı + kalanı TEK işlem)
  const wins = cl.filter(t => (t.pnl || 0) > 0), losses = cl.filter(t => (t.pnl || 0) <= 0);
  const sum = a => a.reduce((x, t) => x + (t.pnl || 0), 0);
  const winR = n ? wins.length / n * 100 : 0;
  const avgW = wins.length ? sum(wins) / wins.length : 0, avgL = losses.length ? sum(losses) / losses.length : 0;
  const expc = n ? sum(cl) / n : 0;                                       // işlem başına beklenti (₺)
  const lossSum = Math.abs(sum(losses));
  const pf = lossSum > 0 ? sum(wins) / lossSum : (sum(wins) > 0 ? Infinity : 0);
  const eq = (st.equityLog || []).map(e => e.eq);
  let peak = -Infinity, maxDD = 0;
  for (const v of eq) { if (v > peak) peak = v; const dd = peak > 0 ? (peak - v) / peak * 100 : 0; if (dd > maxDD) maxDD = dd; }
  const rets = []; for (let i = 1; i < eq.length; i++) if (eq[i - 1] > 0) rets.push((eq[i] - eq[i - 1]) / eq[i - 1]);
  const mean = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const sd = rets.length ? Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length) : 0;
  const sharpe = sd > 0 ? mean / sd * Math.sqrt(252) : 0;                 // yıllıklandırılmış (basit)
  /* 4a (2026-12-08): faiz üstü — nakit %39 getirisinin üstü. Sharpe/Sortino günlük faiz düşülerek; faiz üstü getiri = toplam getiri − aynı günlerde nakit bileşik getirisi (puan) */
  const rf = CASH_RATE / 252, dn = rets.filter(r => r < rf), dsd = dn.length ? Math.sqrt(dn.reduce((a, r) => a + (r - rf) ** 2, 0) / rets.length) : 0;
  const sharpeX = sd > 0 ? (mean - rf) / sd * Math.sqrt(252) : 0, sortino = dsd > 0 ? (mean - rf) / dsd * Math.sqrt(252) : 0;
  const gun = st.startDate ? (Date.now() - Date.parse(st.startDate)) / 864e5 : null, faizUstu = gun && st.start > 0 && eq.length ? ((eq.at(-1) / st.start - 1) - (nakitCarpan(st.startDate) - 1)) * 100 : null;
  const kal = kalibre(cl.filter(t => !t.fut), t => t.feat?.conf, rOfT);
  return { n, winR, avgW, avgL, expc, pf, maxDD, sharpe, sharpeX, sortino, faizUstu, kal };
}
// 🆚 ENDEKS KIYASI (2026-11-29): sanal trader başlangıçtan beri getirisi vs XU100 aynı dönem → fark (puan). Bot endeksi geçiyor mu?
function benchObj(st) {
  if (!st?.xuStart || !(st.xuLast > 0) || !(st.start > 0)) return null;
  const eq = st.cash + Object.values(st.pos || {}).reduce((a, p) => a + p.lot * (p.last || p.entry), 0) + futVal(st, s => st.fpos?.[s]?.last || 0, Date.now());
  const p = (eq / st.start - 1) * 100, x = (st.xuLast / st.xuStart - 1) * 100;
  // 💡 #333 getiri ayrımı: işlem (kapanan + açık) ↔ boştaki nakit faizi — faiz motorun kenarı değildir
  const fz = st.intEarned || 0, ip = ((eq - st.start - fz) / st.start) * 100, fp = (fz / st.start) * 100;
  return { s: st.startDate || "", p: +p.toFixed(2), x: +x.toFixed(2), a: +(p - x).toFixed(2), ip: +ip.toFixed(2), fp: +fp.toFixed(2), it: Math.round(eq - st.start - fz), fz: Math.round(fz), kur: setupStats(st.trades), cik: cikisSay(st.trades), u: new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }) };
}
export const ayrimSatir = b => (b?.ip != null ? `\n🧾 Getiri ayrımı: işlemler ${pct(b.ip)} (${b.it >= 0 ? "+" : ""}${b.it.toLocaleString("tr-TR")}₺) · nakit faizi ${pct(b.fp)} (+${b.fz.toLocaleString("tr-TR")}₺)${b.ip <= 0 && b.fp > 0 ? " → kâr faizden, işlem kenarı yok ⚠" : ""}` : "");
function benchLine(st) {
  const b = benchObj(st); if (!b) return "";
  return `🆚 ENDEKS KIYASI (${b.s}'ten beri): sanal trader ${pct(b.p)} · XU100 ${pct(b.x)} → fark ${b.a >= 0 ? "+" : ""}${b.a.toFixed(1)} puan ${b.a >= 0 ? "(endeksi geçiyor ✅)" : "(endeksin gerisinde ⚠)"}` + ayrimSatir(b);
}
function perfReport(st, b = null) {
  const p = perfStats(st);
  let m = `📊 PERFORMANS\n${fmtTime()}\n`;
  m += `\n📈 İşlem: ${p.n} · İsabet: %${p.winR.toFixed(0)}`;
  m += `\n💰 Beklenti/işlem: ${p.expc >= 0 ? "+" : ""}${Math.round(p.expc)}₺ · PF: ${isFinite(p.pf) ? p.pf.toFixed(2) : "∞"}`;
  m += `\n📊 Ort. kazanç: +${Math.round(p.avgW)}₺ · ort. kayıp: ${Math.round(p.avgL)}₺`;
  m += `\n📉 Max drawdown: %${p.maxDD.toFixed(1)} · Sharpe (faiz üstü): ${p.sharpeX.toFixed(2)} · Sortino: ${p.sortino.toFixed(2)}`;
  if (p.faizUstu != null) m += `\n🏦 Faiz üstü getiri: ${p.faizUstu >= 0 ? "+" : ""}${p.faizUstu.toFixed(1)} puan (nakit şimdi %${+(nakitFaiz(istDay(Date.now())) * 100).toFixed(1)}/yıl, bileşik)`;
  if (p.kal) m += "\n" + kalSatir("Eagle Trader", p.kal);
  { const k = b ? karneStats(b).kal : null; if (k) m += "\n" + kalSatir("Yeni AL fikirleri, 90 gün", k); }
  const ss = setupStats(st.trades);
  if (Object.keys(ss).length) m += "\n🧪 Kurulum: " + Object.entries(ss).map(([k, v]) => `${k} ${v.w}/${v.n} (${v.pnl >= 0 ? "+" : ""}${Math.round(v.pnl)}₺)`).join(" · ");
  { const c = cikisSay(st.trades), k = Object.keys(c).sort((x, y) => c[y].n - c[x].n); if (k.length) m += "\n🚪 Çıkış nedeni: " + k.map(x => `${x} ${c[x].n} (${c[x].pnl >= 0 ? "+" : ""}${c[x].pnl}₺)`).join(" · "); }
  { const b = benchObj(st); if (b) m += ayrimSatir(b); }
  if (st.intEarned) m += `\n🏦 Boştaki nakit faizi (şimdi %${+(nakitFaiz(istDay(Date.now())) * 100).toFixed(1)}/yıl): +${Math.round(st.intEarned).toLocaleString("tr-TR")}₺`;
  const fp_ = Object.values(st.fpos || {}); if (fp_.length) m += "\n📑 VİOP: " + fp_.map(f => `${f.code} ${f.side < 0 ? "kısa" : "uzun"} ${f.n} kontrat (teminat ${Math.round(f.margin).toLocaleString("tr-TR")}₺)`).join(" · ");
  const bl = benchLine(st); if (bl) m += "\n" + bl;
  return m;
}

// ---------- AI TRADER (paper trading) ----------
async function currentPrice(sym, scanMap) {
  if (scanMap[sym]) return scanMap[sym].price;
  const d = await fetchDaily(sym);                 // taramada yoksa güncel fiyat = son günlük kapanış
  return d.length ? d[d.length - 1].close : null;
}

// Elde tutulan hisse için zayıflama girdileri (portföy simülatöründeki held() ile AYNI formül): MA20, hacim oranı, RS(60g) − endeks
async function heldInfo(sym, idxRet60 = 0) {
  const a = await fetchDaily(sym), j = a.length - 1; if (j < 60) return {};
  const c = a.slice(j - 19, j + 1), ma20 = c.reduce((x, b) => x + b.close, 0) / 20, v20 = c.reduce((x, b) => x + (b.volume || 0), 0) / 20;
  const w_ = swingAlan(a); return { ma20, volR: v20 > 0 ? (a[j].volume || 0) / v20 : 0, rs: (a[j].close - a[j - 59].close) / a[j - 59].close * 100 - idxRet60, e8: w_.e8, e21: w_.e21 };
}
// 🧹 Tek seferlik idempotent temizlik: aynı gün açılıp "Vade sonu" ile kapanan sahte VİOP çırpınma kayıtlarını arşivler (st.cash / equityLog'a dokunmaz)
function temizleViopChurn(st, today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)) {
  if (!st || st.viopChurnClean || !Array.isArray(st.trades)) return 0;
  const churn = [], temiz = [];
  for (const t of st.trades) {
    if (t?.fut && t.open && t.open === t.close && t.reason === "Vade sonu") churn.push(t);
    else temiz.push(t);
  }
  if (!churn.length) { st.viopChurnClean = { d: today, n: 0, pnl: 0 }; return 0; }
  const pnl = churn.reduce((s, t) => s + (t.pnl || 0), 0);
  st.churnArsiv = [...(st.churnArsiv || []), ...churn].slice(-100);
  st.trades = temiz;
  st.viopChurnClean = { d: today, n: churn.length, pnl: Math.round(pnl) };
  return churn.length;
}
async function runPaper(signals, xuNow, bearRegime = false, _test = null, mkt = {}) {
  if (!_test) { _kapi = await gistGet(KAPI.FILE, null); LIVE_FLAGS = canliFlags(BAYR, _kapi, await gistGet(PAPER_FILE, null)); }
  const today = (_test && _test.today) || new Date().toISOString().slice(0, 10);   // _test.today: portföy simülatörünün günü
  // Çıkış ayarları. Varsayılanlar = CANLI davranış; yalnız portföy simülatörü _test.cfg ile senaryo dener
  // (beR: başabaşı +%2 yerine ilk riskin (2×ATR) katında yap · sigExitDip:false → dip kurulumunu SAT sinyali kapatmaz).
  const cfg = { beR: null, sigExitDip: true, failExit: false, weakExit: true, bearMode: "dip", short: false, shortRevOnly: false, avoidWeak: false,
    beCost: false, mergeStats: false, rmR: false, noRrUp: false, stopCard: false, waitHint: false, sigClose: true, rsCap: false, caSkip: true, stAvoid: false, buzYok: true,   /* 🧊 2026-12-10 kullanıcı "dipte soğusun ama buz tutmasın": ölçüm 12 ay = taban, kapalı dönem (Eylül–Aralık kilit) +8,37 / B +8,72 belirgin kötü değil */ scoreEr: false, entryClose: false, maxExt: 0,   /* 2026-12-06 ABD: sigClose + caSkip simülatörde tabanla birebir (simülatör zaten kapanışta çıkar, verisi düzeltilmiş) → canlı simülatöre eşitlendi · rsCap iki yolda tutmadı (+58,7 / +41,1) kapalı */   // 2026-12-06 DENEYLER (simülatörde ölçülür; canlıya ancak iki yolda da tabanı geçerse): başabaş = giriş + maliyet · yarım satış birleşik istatistik · risk çarpanı ort. R · skordan rr/upside çıkar · kart stopu/hedefi · motorun "bekle" uyarısına limit emir   // 2026-11-22 SAATLİK simülasyon: dip + zayıflama çıkışı iki yolda da eski kodu geçti; lider karışıktı → geri alındı
    ...LIVE_FLAGS, ...((_test && _test.cfg) || {}) };
  const ayi = bearRegime && !cfg.savYok;   /* 🛡 SAVUNMA KALDIRILDI (#317, kullanıcı 2026-12-18 "botun savunmasını kaldır"): cfg.savYok açıkken XU100 < MA200 ve AL oranı < %40 hiçbir şeyi kısmaz (yalnız dip · en çok 2 poz · yarım risk · yarım ekleme · VİOP'ta yeni uzun yok). Geri getirme: /kural SAVYOK kapat */
  if (!cfg.gecAl) signals = signals.filter(s => !s.gec);   /* geç giriş (RSI ≥ 63) AL'i Eagle yalnız cfg.gecAl ile görür (#245) */
  const tag = [...new Set(["beCost", "mergeStats", "rmR", "noRrUp", "stopCard", "waitHint", "minRR", "scoreEr", ...Object.keys(LIVE_FLAGS)])].filter(k => cfg[k]).join(",") || undefined;   // açık deney bayrakları → pozisyon etiketi (karne bayrak bazlı izler) · 2026-12-08 fb: canlı bayraklar dosyadan (KP entryClose etiketsizdi → geri alma karnesi hep 0)
  const atClose = !_test || _test.isClose !== false;   // simülatör gün içi noktalarda false verir
  // zayıflama çıkışı simülasyondaki gibi KAPANIŞA YAKIN değerlendirilir (17:30 sonrası; gün içi kısmi hacimle erken tetiklenmesin)
  const nearClose = _test ? atClose : (() => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); return +p.find(x => x.type === "hour").value * 60 + +p.find(x => x.type === "minute").value >= 1050; })();
  let st = _test && "state" in _test ? _test.state : await gistGet(PAPER_FILE, null);
  // KRİTİK: Gist okunamadıysa (geçici hata) state'i BİLMİYORUZ → bu run'ı ATLA, ASLA sıfırlama/yazma.
  if (st === READ_FAILED) {
    console.log("⚠ Gist okunamadı (geçici) — AI TRADER bu run atlandı, portföy KORUNDU (sıfırlama YOK).");
    return;
  }
  // Yalnız gist GERÇEKTEN boşsa (ilk kez) temiz başlat. VAR OLAN portföy ASLA silinmez (start değişse bile).
  const valid = st && typeof st.cash === "number" && st.pos && typeof st.pos === "object";
  if (!valid) {
    const keepOffset = (st && st.tgOffset) || 0;
    st = { cash: START, start: START, pos: {}, trades: [], dayKey: today, dayStart: START, startDate: today, xuStart: xuNow || null, lastReportHour: -1, hourOpens: [], hourCloses: [], tgOffset: keepOffset };
    await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
    console.log(`🆕 İlk kez: portföy ${START.toLocaleString("tr-TR")}₺ ile başlatıldı.`);
  }
  // Migrasyon: eksik alanları tamamla — pozisyonları ASLA silmeden.
  st.pos = st.pos || {}; st.trades = st.trades || [];
  if (!_test && !st.viopChurnClean) { const nC = temizleViopChurn(st, today); if (nC) console.log(`[temizlik] VİOP vade-sonu çırpınma: ${nC} sahte kayıt st.churnArsiv'e taşındı`); }
  if (typeof st.start !== "number") st.start = st.cash;
  if (!st.dayStart) st.dayStart = st.start;
  if (!st.dayKey) st.dayKey = today;
  if (!st.startDate) st.startDate = today;
  if (!st.xuStart && xuNow) st.xuStart = xuNow;   // endeks başlangıcı (relatif getiri için)
  if (xuNow > 0) st.xuLast = xuNow;                 // son endeks (endeks kıyası: /performans, gün sonu, site, uygulama)
  if (!_test && (st.equityLog || []).length > 1) st.equityLog = eqFill(st.equityLog);   // her çalışmada: bot durduysa boşluklar günlük faizle dolar (dolu günlere dokunmaz)
  if (!_test && !st.intRetro && st.startDate) { const r_ = intRetro(st, today); console.log(`Nakit faizi (geriye dönük, %${CASH_RATE * 100}): +${Math.round(r_)}₺`); }
  else if (st.lastIntDay && today > st.lastIntDay) { const dd = Math.round((Date.parse(today) - Date.parse(st.lastIntDay)) / 864e5), it = Math.max(0, st.cash) * (_test ? faizOn(today, cfg.faizTarih) : nakitFaiz(today)) / 365 * dd; st.cash += it; st.intEarned = (st.intEarned || 0) + it; }
  st.lastIntDay = today; st.fpos = st.fpos || {};
  const _base = Date.parse(today + "T12:00:00Z");
  // günlük yedek (bozulursa geri yükle). BEKLENİR: ana kayıtla aynı anda gist'e iki PATCH gitmesin (çakışma = işlem kaybı).
  if (st.lastBackupDay !== today && !_test) { const _bk = JSON.stringify(st); st.lastBackupDay = today; await gistPut({ "feybot_paper_backup.json": { content: _bk } }); }
  const scanMap = Object.fromEntries(signals.map(s => [s.sym, s]));
  const satSet = new Set(signals.filter(s => s.signal === "SAT").map(s => s.sym)), alSet = new Set(signals.filter(s => s.signal === "AL").map(s => s.sym));
  const opened = [], closed = [];
  // Taramada çıkmayan pozisyon → son bilinen fiyat (p.last); eskiden giriş fiyatı kullanılıyordu (boyut/fren hesabı sapıyordu)
  const _pf = s => (scanMap[s]?.price) || st.pos[s]?.last || st.fpos?.[s]?.last || 0;
  const equity = st.cash + Object.entries(st.pos).reduce((a, [s, p]) => a + p.lot * ((scanMap[s]?.price) || p.last || p.entry), 0) + futVal(st, _pf, _base);
  // YENİ GÜN: günlük zarar frenini BU günün açılış değerine bağla. Eskiden işlemlerden SONRA yapılıyordu →
  // günün ilk taraması (10:00) dünün referansına bakıp yanlışlıkla alım yapmayabiliyordu.
  if (st.dayKey !== today) { st.dayStart = equity; st.dayKey = today; }

  // Pozisyon yönetiminin TAMAMI (alım + satım) sadece BIST seansında: hafta içi 09:55–18:05.
  // Açılış (09:55) dahil → gece verilen kararlar sabah açılışta uygulanır.
  const trading = (_test && "forceTrading" in _test ? _test.forceTrading : isTradingHours()) && !mkt.stale;   // veri bayatsa işlem YOK
  // MCP (bilanço kara listesi / zararda şirket / analist): her hisse GÜNDE 1 sorgulanır, sonuç state'te saklanır → filtre günün
  // TÜM taramalarında geçerli. Eskiden yalnız günün ilk taramasında uygulanıyor, sonrakilerde unutuluyordu.
  if (trading && !_test) {
    if (st.mcpDay !== today) { st.mcpDay = today; st.mcpC = {}; delete st.lastMcpDay; }
    st.mcpC = st.mcpC || {};
    const todo = signals.filter(s => s.signal === "AL").slice(0, 6).filter(s => !st.mcpC[s.sym]);
    if (todo.length) { try { await mcpEnrich(todo); } catch {} for (const s of todo) st.mcpC[s.sym] = { b: s.blackout ? 1 : 0, w: s.weakFund ? 1 : 0, a: s.analyst || "", d: s._mcpAdj || 0, n: s.mcpNote || "" }; }
    for (const s of signals) {
      const c = st.mcpC[s.sym]; if (!c || todo.includes(s)) continue;
      if (c.b) s.blackout = true; if (c.w) s.weakFund = true; if (c.a) s.analyst = c.a; if (c.n) s.mcpNote = c.n;
      if (c.d) s.confidence = Math.max(0, Math.min(99, s.confidence + c.d));
    }
  }
  if (!trading) {
    console.log("⏰ Piyasa dışı — pozisyon yönetimi yok (ne alım ne satım).");
  } else {

  // --- KAPAMA: TP/SL/trailing + SAT sinyali ---
  for (const [sym, ps] of Object.entries({ ...st.pos })) {
    const cur = await currentPrice(sym, scanMap);
    if (cur == null || !isFinite(cur)) continue;
    if (ps.last > 0 && ps.lastD && Date.parse(today) - Date.parse(ps.lastD) <= 4 * 864e5 && (cur < ps.last * 0.7 || cur > ps.last * 1.4)) {   /* ≤4 gün: en çok 2 seans × %10 */ const r = ps.last / cur;   /* ABD #2: bölünme/bedelsiz → sahte stop yok */
      ps.lot = Math.round(ps.lot * r); for (const k of ["entry", "sl", "tp", "peak", "atr"]) if (ps[k] > 0) ps[k] = +(ps[k] / r).toFixed(2);
      ps.caAdj = today; closed.push(`🔁 ${sym} bölünme/bedelsiz düzeltmesi: ×${r.toFixed(2)} lot, fiyatlar ÷${r.toFixed(2)}`); }
    ps.last = cur; ps.lastD = today;   // güncel fiyatı pozisyona yaz (performans/valuation için)
    if (ps.setup === "bosluk" && ps.yalin && !atClose) continue;   /* 🕳 BDY: gün içi stop/başabaş/iz süren stop yok, yalnız gün sonu çıkışı (hisse ölçümüyle aynı) */
    if (ps.kay == null && ps.t0 && Date.now() - ps.t0 > 4 * 60e3) ps.kay = +((cur / ps.entry - 1) * 100).toFixed(2);   /* ABD giriş farkı (2026-12-07): girişten sonraki ilk taramada fiyat − giriş, % (kayma kararı veriyle) */
    const pct = (cur - ps.entry) / ps.entry;
    if (pct >= 0.02) { const np = Math.max(ps.peak || 0, cur); if (np > (ps.peak || 0)) ps.peak = np; }
    // BREAKEVEN: +%2'de stop'u girişe çek (kârı koru, başabaşa kilitle)
    const beAt = cfg.beR ? cfg.beR * ((ps.atr > 0 ? 2 * ps.atr : ps.entry * 0.03) / ps.entry) : 0.02;
    const beLv = cfg.beCost ? +(ps.entry * (1 + costPct(ps.entry) / 100)).toFixed(2) : ps.entry;   // beCost: başabaş = giriş + alış-satış maliyeti (tam girişte çıkış zaten zarardı)
    if (!cfg.kad && pct >= beAt && (!ps.sl || ps.sl < beLv)) ps.sl = beLv;
    const trailLv = ps.peak ? +((ps.atr && ps.atr > 0 ? ps.peak - 3 * ps.atr : ps.peak * 0.985)).toFixed(2) : null;  // ATR chandelier (yoksa %1.5)
    const daysHeld = ps.date ? Math.round((Date.parse(today) - Date.parse(ps.date)) / 864e5) : 0;
    /* 🌊 kademeli çıkış (cfg.kad, bot/swing.mjs): %25 + %25, ilk kademede stop girişe, kalan EMA8/EMA21 kapanışıyla · varsayılan yarı kâr / iz süren / +%2 başabaş bu modda kapalı */
    if (cfg.kad) { const sm_ = scanMap[sym]?.e21 != null ? scanMap[sym] : (_test || !nearClose ? scanMap[sym] : await heldInfo(sym, mkt.idxRet60 || 0)), sx = swingCikis(ps, cur, sm_, cfg, nearClose);
      if (sx && !sx.kapat) { const q = sx.sat, pnl = +((cur - ps.entry) * q).toFixed(0); st.cash += q * cur; ps.lot -= q;
        st.trades.unshift({ sym, entry: ps.entry, exit: cur, lot: q, pnl, pnlPct: +(pct * 100).toFixed(2), open: ps.date, close: today, reason: sx.neden, setup: ps.setup || "?", feat: ps.feat, id: ps.id, risk: ps.risk0, ver: ps.ver, tag: ps.tag, kay: ps.kay });
        closed.push(`💰 ${sym} kademeli ${sx.neden} ${q} lot @ ${cur}₺ · +%${(pct * 100).toFixed(2)} · stop ${ps.sl}`); continue; }
      ps._emaX = !!sx?.kapat; }
    // KISMİ KÂR: ilk hedefe ulaşınca yarısını sat (bir kez), kalanı trailing'e bırak
    if (!cfg.kad && !ps.partial && ps.tp && cur >= ps.tp && ps.lot >= 2) {
      const half = Math.floor(ps.lot / 2);
      const pnl = +((cur - ps.entry) * half).toFixed(0), pnlPct = +(pct * 100).toFixed(2);
      st.cash += half * cur;
      st.trades.unshift({ sym, entry: ps.entry, exit: cur, lot: half, pnl, pnlPct, open: ps.date, close: today, reason: "TP-yarı", setup: ps.setup || "?", feat: ps.feat, id: ps.id, risk: ps.risk0, ver: ps.ver, tag: ps.tag, kay: ps.kay });
      ps.lot -= half; ps.partial = true; ps.tp = +(cur * 1.05).toFixed(2);   // kalan için hedefi yukarı taşı
      closed.push(`💰 ${sym} YARI KÂR @ ${cur}₺ · +%${pnlPct} (${pnl >= 0 ? "+" : ""}${pnl}₺) · kalan ${ps.lot} lot trailing'de`);
      continue;
    }
    // TAM KAPAMA: stop(breakeven dahil) / trailing / SAT sinyali / (kısmi yapılmadıysa hedef)
    const hitSL = ps.sl && cur <= ps.sl, hitTS = !cfg.kad && !!trailLv && cur <= trailLv, hitSIG = satSet.has(sym) && (cfg.sigExitDip || ps.setup !== "dip") && (!cfg.sigClose || nearClose);   /* ABD #5: gün içi kısmi mumla SAT çıkışı */
    const hitTP = !cfg.kad && !ps.partial && ps.tp && cur >= ps.tp, hitEMA = !!ps._emaX;
    const hitSTX = !!cfg.stAvoid && nearClose && scanMap[sym]?.ew === "stDonus";   /* deney ST: elde tutulana Supertrend aşağı dönüşünde çık */
    const hitTIME = daysHeld >= 14 && Math.abs(pct) < 0.02;
    const hitKISA = ps.setup === "kisa" && daysHeld >= 5;
    const hitBD = ps.setup === "bosluk" && atClose;   /* 🕳 boşluk dolumu: aynı gün kapanışta çık (deney BD*) */   // kısa vade: ~3 iş günü (5 takvim günü) sonra çık
    const sm = scanMap[sym];   // DENEY çıkışları (cfg; canlıda kapalı)
    const hitFAIL = cfg.failExit && atClose && !ps.pyr && daysHeld >= 1 && daysHeld <= 3 && cur < ps.entry * 0.99;
    // ZAYIFLAMA: o gün sinyali OLMAYAN pozisyon MA20 altına hacimle (>1.2×) kapanıyor ve endeksten belirgin zayıf (RS<−5) → çık
    let hitWEAK = false;
    if (cfg.weakExit && nearClose && (!sm || sm.signal === "NÖTR")) {
      const hi = sm?.ma20 != null ? sm : (_test ? {} : await heldInfo(sym, mkt.idxRet60 || 0));
      hitWEAK = hi.ma20 > 0 && cur < hi.ma20 && (hi.volR || 0) > 1.2 && (hi.rs ?? 0) < -5;
    }   // ÖLÜ PARA: 14 günde kıpırdamadı → sermayeyi boşalt
    if (hitSL || hitTS || hitSIG || hitTP || hitTIME || hitFAIL || hitWEAK || hitKISA || hitSTX || hitBD || hitEMA) {
      const reason = hitBD && !hitSL && !hitTS ? "BD" : hitSL ? (ps.sl >= ps.entry ? "BE" : "SL")   /* stop girişin üstünde/eşit: başabaş ya da ekleme sonrası kâr stopu */ : hitTS ? "TS" : hitSIG ? "SIG" : hitTP ? "TP" : hitFAIL ? "FAIL" : hitWEAK ? "WEAK" : hitSTX ? "ST" : hitKISA ? "KISA" : hitEMA ? "EMA" : "ZAMAN";
      const label = { SL: "Zarar Durdur", BE: "Başabaş (kâr korundu)", TS: "Trailing Stop", SIG: "SAT sinyali", TP: "Hedef", ZAMAN: "Ölü para (zaman stopu)", FAIL: "Başarısız kırılım", WEAK: "Zayıflama", ST: "Supertrend aşağı", BD: "Boşluk dolumu: gün sonu", KISA: "Kısa vade süresi doldu" }[reason];
      const pnl = +((cur - ps.entry) * ps.lot).toFixed(0), pnlPct = +(pct * 100).toFixed(2);
      st.cash += ps.lot * cur;
      st.trades.unshift({ sym, entry: ps.entry, exit: cur, lot: ps.lot, pnl, pnlPct, open: ps.date, close: today, reason, setup: ps.setup || "?", feat: ps.feat, id: ps.id, risk: ps.risk0, ver: ps.ver, tag: ps.tag, kay: ps.kay });
      delete st.pos[sym];
      const lab = reason === "BE" && pnl < 0 ? "Başabaş stopu: fiyat stopun altından geçti" : label;   // "kâr korundu" yalnız gerçekten kâr/sıfırsa
      closed.push(`${pct >= 0 ? "📈" : "📉"} ${sym} @ ${cur}₺ · ${lab} · K/Z %${pnlPct} (${pnl >= 0 ? "+" : ""}${pnl}₺)`);
    }
    // PYRAMIDING: kazanan (+%4) + hâlâ AL sinyalli pozisyona BİR kez ekle (R:R edge'ini büyüt)
    if (st.pos[sym] && !ps.pyr && ps.setup !== "bosluk" && pct >= 0.04 && scanMap[sym]?.signal === "AL") {
      const pyrSl = (ps.atr && ps.atr > 0) ? 2 * ps.atr : cur * 0.03;
      let addQ = Math.floor(equity * 0.01 * (ayi ? 0.5 : 1) * 0.5 / pyrSl);   // yarım tranş, aynı risk paritesi
      if (addQ * cur > st.cash) addQ = Math.floor(st.cash / cur);
      if (cfg.pyrCap) addQ = Math.min(addQ, Math.floor(ps.lot * cfg.pyrCap));   /* deney PYR1 (#304): ekleme ≤ ilk lot × pyrCap (nakit azken 46 lot + 49.722 lot ekleme kuyruğu) */
      if (addQ > 0) {
        const nl = ps.lot + addQ;
        ps.entry = +(((ps.entry * ps.lot) + (cur * addQ)) / nl).toFixed(2);   // ağırlıklı ortalama giriş
        ps.lot = nl; st.cash -= addQ * cur; ps.pyr = true; ps.risk0 = (ps.risk0 || 0) + Math.round(addQ * pyrSl);   /* #256 avgR kökü: eklemenin riski R paydasına (TUKAS 2022: 46 lot risk 3₺ + 49.722 lot ekleme → 4.448 R) */
        ps.sl = Math.max(ps.sl || 0, +(cur - pyrSl).toFixed(2));              // stop'u yukarı çek
        opened.push(`➕ ${sym} EKLEME ${addQ} lot @ ${cur}₺ (pyramid) · ort. giriş ${ps.entry}₺ · stop ${ps.sl}`);
      }
    }
  }

  // --- AÇMA: ATR-tabanlı risk + piyasa rejimi + kurulum öğrenme ---
  // Seçim: güven+potansiyel+R:R+RS+sektör+dip. Boyut: işlem başına SABİT %risk (lot = risk / ATR-stop mesafesi).
  const defensive = (cfg.hmm === "savunma" && mkt.xuHmm > 0.5) || ayi || (!cfg.savYok && mkt.breadth != null && mkt.breadth < 0.4);   // breadth proxy: AL oranı <%40 → savunma
  const _eq = (st.equityLog || []).map(e => e.eq), _eqMA = _eq.length >= 20 ? _eq.slice(-20).reduce((a, b) => a + b, 0) / 20 : null;
  const eqRisk = (_eqMA && _eq[_eq.length - 1] < _eqMA) ? 0.6 : 1; st.eqRisk = eqRisk;   // equity-curve de-risking: kendi MA20 altı → risk kıs
  const MAX_POS = (defensive ? 2 : 5) + (cfg.posAdd || 0);   // düşüş/zayıf-genişlik → az pozisyon · cfg.posAdd: simülatör deneyi
  const RISK_PCT = (cfg.risk || 0.01) * (defensive ? (cfg.defMult || 0.5) : 1) * (mkt.volScale || 1) * eqRisk * (cfg.lossHalf && (st.trades || []).slice(0, 3).length === 3 && st.trades.slice(0, 3).every(t => t.pnl < 0) ? 0.5 : 1);   /* cfg.lossHalf: Tendler sarı bölge, 3 ardışık zarar → yarım risk */   // cfg.risk/defMult: "daha fazla risk" deneyi (2026-12-06)   // %1 risk × vol × equity-curve
  const MAXCOST = cfg.maxCost || 0.30;   /* cfg.maxCost: Sosnoff alım gücü tavanı deneyi */                               // tek pozisyon en fazla portföyün %30'u
  const upside = s => (s.target1 && s.price) ? (s.target1 - s.price) / s.price * 100 : 0;
  const ddOK = !st.dayStart || (equity - st.dayStart) / st.dayStart > -(cfg.gunFren || 0.03);   /* 🛑 günlük zarar freni: o gün değer bu kadar düşerse YENİ giriş yok (hisse + VİOP), eldeki pozisyon kapanmaz · canlı %1 (#332, önce %2 #319, kullanıcı 2026-12-18) */
  const disabled = cfg.coolOff ? new Set() : disabledSetups(st.trades, today, cfg.mergeStats ? st.pos : null); for (const k of cfg.wfkSkip || []) disabled.add(k);   /* WFK deneyi: geçmiş yıllarda kaybettiren kurulum */   /* cfg.coolOff: soğuma kapalı deneyi (SOG0, 2026-12-11 kullanıcı "sanal trader işlem yapmaya başlamalı") */
  // ⏳ BEKLEYEN LİMİT EMİRLER (cfg.waitHint): motor "GERİ ÇEKİLME / TEPKİ BEKLE" dediyse piyasadan alınmaz, giriş − 0,5 ATR'ye limit konur;
  // fiyat limite inerse limitten dolar · SAT sinyali gelirse ya da 4 takvim günü (~2-3 iş günü) içinde dolmazsa iptal. Dip kurulumu beklemez (hızlı dönüşü kaçırmasın).
  st.pend = st.pend || {}; const fills = [];
  if (cfg.waitHint || cfg.limitIlk) for (const [s, p] of Object.entries(st.pend)) {
    if (st.pos[s] || satSet.has(s) || (Date.parse(today) - Date.parse(p.d)) / 864e5 > (p.g || 4)) { delete st.pend[s]; continue; }
    const cur = scanMap[s]?.price ?? (_test ? null : await currentPrice(s, scanMap).catch(() => null));
    if (cur != null && cur <= p.lim) { fills.push({ ...p.sig, price: p.lim, _fill: 1 }); delete st.pend[s]; }
  }  // ampirik: son 10'u net-zararlı kurulumu 30 gün durdur (soğuma)
  let candidates = signals.filter(s => s.signal === "AL" && !st.pos[s.sym] && !s.blackout && !s.weakFund);
  if (cfg.mpBuy) { const nM = Object.values(st.pos).filter(p => p.setup === "model").length;   /* 📊 MPB deneyi (#300, yalnız simülatör): model portföy üyesi sinyalsiz aday */
    candidates.push(...signals.filter(s => s.signal === "MP" && s.mpB && !st.pos[s.sym] && s.price > 0).slice(0, Math.max(0, cfg.mpBuy - nM)).map(s => ({ ...s, signal: "AL" }))); }
  /* 📒 ATLANAN SİNYAL KARNESİ (4a, 2026-12-08, Tendler/ABD S4): süzgecin elediği AL adayı günde bir kez kaydedilir (giriş, 2 ATR stop, 2R hedef) → tools/karne.mjs 10 gün sonrasını ölçer: hangi süzgeç fırsat kaçırıyor. Karar etkisiz. */
  const _atla = (why, f) => { const out = candidates.filter(s => !f(s)); cfg.huni?.(why, out.length, candidates.length); /* 🔻 #309: yalnız simülatör sayacı, canlıda yok */ if (!_test && out.length) { st.atla = (st.atla || []).filter(x => Date.parse(today) - Date.parse(x.d) < 40 * 864e5);
      for (const s of out) if (!st.atla.some(x => x.sym === s.sym && x.d === today) && s.price > 0) { const dd = s.atr > 0 ? 2 * s.atr : s.price * 0.03; st.atla.push({ sym: s.sym, d: today, why, e: s.price, s: +(s.price - dd).toFixed(2), t: +(s.price + 2 * dd).toFixed(2), ...(s.rr > 0 ? { rr: s.rr } : {}), kur: setupOf(s) }); }   /* #340: rr = motorun GERÇEK oranı (s/t karne için sabit 2R) */
      st.atla = st.atla.slice(-400); } candidates = candidates.filter(f); };
  _atla("soğuma", s => !disabled.has(setupOf(s)));
  /* 🧯 BOZUK SEVİYE KİLİDİ (2026-12-11, kullanıcı "ikisini de yap"): Yahoo'da kaydı olmayan bölünme/bedelsiz (ONCSM 1→13) geçmişi bozar → ATR fiyattan büyük, stop eksi, hedef 7 kat çıkıyordu.
     ATR > fiyatın %30'u, stop ≤ 0 ya da hedef > 2× giriş ise aday atlanır. Strateji değişmez; normal hissede ATR %2–8. */
  _atla("bozuk seviye", s => !(s.price > 0 && (s.atr > s.price * 0.3 || (s.sl != null && s.sl <= 0) || (s.stopLoss != null && s.stopLoss <= 0) || s.target1 > s.price * 2)));   /* 🧊 2026-12-10 kullanıcı "görünür yap": soğumadaki kurulumun adayı eskisi gibi elenir, artık atlanan kaydına da girer */
  st.savunma = defensive;   /* site: kilit satırı (kilitOzet) */
  if (cfg.avoidWeak && mkt.short?.weakSet) candidates = candidates.filter(s => !mkt.short.weakSet.has(s.sym));   // gün ≤−%4: kısa vadede zayıflık sürüyor
  const _buz = defensive && cfg.buzYok && disabled.has("dip");   /* 🧊 buz tutmasın (2026-12-10 kullanıcı): savunmada dip soğumadaysa dip dışı kurulum girebilir ("leader": yalnız lider); dip soğuması, 2 poz ve yarım risk aynı */
  if (_buz && cfg.buzYok === "leader") _atla("rejim", s => s.leader);
  if (defensive && !_buz) _atla("rejim", cfg.bearMode === "none" ? () => true : cfg.bearMode === "leader" ? s => s.leader : s => s.dip);   // düşüş/zayıf-genişlik → SADECE dip
  // 🏷 GÖLGE ETİKET + CANLI KAPI (bot/etiket.mjs): etiket her adaya yazılır; yalnız karnede KANITLANAN kural davranışı değiştirir (olumsuz → girilmez, olumlu → +10 sıra puanı)
  if (!_test && TG_TOKEN && st.menuApp !== PANEL_URL && await setMenuApp(PANEL_URL)) st.menuApp = PANEL_URL;   /* 📊 Telegram menü düğmesi → uygulama (Mini App, ABD'den); bir kez */
  const _ekK = etiketKarne(st.trades, st.pos), _ekC = canliKurallar(_ekK, st.ruleOn || []), _ekX = { dag: ewAktif("dagitim") };
  candidates = candidates.map(s => ({ ...s, _ek: etiketler(s, _ekX) })); _atla("etiket", s => !s._ek.some(k => _ekC.has(k) && ETIKET[k].yon < 0));
  if (!_test) { const yeni = onerilecek(_ekK, st.ruleOn || [], st.ruleAsk || []); st.ruleAsk = [...new Set([...(st.ruleAsk || []), ...yeni])];   /* 2026-12-07 kullanıcı: "Onayımla olsun" → kanıtlanan kural yalnız önerilir */
    for (const k of yeni) await qMsg(st, "🟡 Kural onay bekliyor", `🟡 KURAL KANITLANDI · ONAYINI BEKLİYOR · ${fmtTime()}
${karneSatir(k, _ekK[k], st.ruleOn || [])}
Açılırsa: ${ETIKET[k].yon < 0 ? "bu etiketli hisseye yeni giriş yapılmaz." : "bu etiketli aday sıralamada öne alınır."}
Açmak için: /kural ${k} ac`); }
  if (cfg.caSkip) _atla("ca", s => !s.ca);
  if (cfg.minRR) _atla("RR<" + cfg.minRR, s => s.mpB || (s.rr || 0) >= cfg.minRR);
  if (cfg.yapisal) _atla("direnç yakın", s => s.mpB || s.dr == null || (s.dr - s.price) / (s.atr > 0 ? 2 * s.atr : s.price * 0.03) >= cfg.yapisal);   /* deney YH (#340): 2 ATR stopa göre en yakın dirence kazanç/risk ≥ eşik; önü açıksa geçer */
  if (cfg.dipPanik) _atla("dip panik dışı", s => !s.dip || !!mkt.xuPanik);
  if (cfg.kesTop) _atla("kesitsel dışı", s => s.mpB || s.dip || s.kes);   /* deney KES15 (#304): dip olmayan AL yalnız BIST evreninde 52H yakınlık + 12-1 momentum bileşik sırasında ilk %15 (simülatör s.kes'i önceki günün verisiyle verir) */
  if (cfg.stg2) _atla("Stage-2 dışı", s => s.mpB || s.dip || s.st2);   /* deney STG2 (#304): dip olmayan AL yalnız Stage-2 bağlamında (fiyat > SMA50 > SMA150 > SMA200, SMA200 20 g yükselen; önceki gün) */
  if (cfg.onay15) _atla("Hisse Tara onayı yok", s => s.mpB || s.k15 == null || s.k15 === "AL");   /* ⏱ ONAY (#316, kullanıcı 2026-12-18 "hisse tara onayını ekle"): günlük AL yalnız Hisse Tara'nın 15 dk kararı da AL ise alınır (dip dahil) · 15 dk verisi yoksa süzgeç uygulanmaz (ölçümle aynı) */
  if (cfg.hmm === "dip") _atla("dip HMM sakin", s => !s.dip || mkt.xuHmm > 0.5);   /* deney HMD · budandı #256 (✗): TICK, ESB, E200, MOMK, Z52 */
   /* 📐 deney HMD: dip kurulumu yalnız XU100 HMM çalkantıdayken */   /* 🌊 deney DPN: dip kurulumu yalnız XU100 panikteyken (bot/swing.mjs xuPanik) */
  if (cfg.orbReq && !nearClose) candidates = candidates.filter(s => s.orb === 1);   /* deney ORB: gün içi giriş yalnız açılış aralığı kırılımında */
  if (cfg.ttmReq && !nearClose) candidates = candidates.filter(s => s.ttm === "on" || s.ttm === "fired");   /* deney TTM: gün içi giriş yalnız sıkışma/çıkışta */
  /* 🎯 LİMİT GİRİŞ (deney LG*, 2026-12-11 kullanıcı "limit alım kuralı ne olacak, ilk AL sinyali mi" · ABD limitOf): günün İLK AL fiyatı saklanır; kapanışta fiyat ilk AL fiyatının (− atr × ATR) üstündeyse piyasadan alınmaz, o fiyata limit konur (g takvim günü, SAT gelirse iptal); gün içinde AL listesinden düşen hisse de limitle beklenir · VARSAYILAN KAPALI, yalnız onayla canlı */
  if (cfg.limitIlk) { if (st.ilkAL?.d !== today) st.ilkAL = { d: today, m: {} };
    const _PK = ["sym", "signal", "confidence", "atr", "avgVol", "rets20", "er", "preMom", "breakout", "dip", "rs", "htf", "tobo", "stopLoss", "target1", "rr", "secStrong", "inMP", "mpB", "ret60", "analyst"];
    for (const c of candidates) if (!st.ilkAL.m[c.sym]) st.ilkAL.m[c.sym] = { p: c.price, sig: Object.fromEntries(_PK.filter(k => c[k] != null).map(k => [k, c[k]])) };
    if (nearClose) { const L = cfg.limitIlk, lim0 = sym => { const r = st.ilkAL.m[sym]; if (!r) return null; const a = r.sig.atr > 0 ? r.sig.atr : r.p * 0.03; return +(r.p - (L.atr || 0) * a).toFixed(2); }, keep = [];
      const koy = (sym, lim, why) => { if (!st.pend[sym] && Object.keys(st.pend).length < 6) { st.pend[sym] = { lim, d: today, g: L.gun || 4, hint: why, sig: st.ilkAL.m[sym].sig }; if (!_test) opened.push(`🎯 ${sym} · ilk AL ${st.ilkAL.m[sym].p}₺, şimdi üstünde → limit ${lim}₺`); } };
      for (const c of candidates) { const lim = lim0(c.sym); if (lim == null || c.price <= lim) keep.push(c); else koy(c.sym, lim, "ilk AL"); }
      for (const sym of Object.keys(st.ilkAL.m)) if (!st.pos[sym] && !st.pend[sym] && !satSet.has(sym) && !signals.some(x => x.sym === sym && x.signal === "AL")) { const lim = lim0(sym), cur = scanMap[sym]?.price;
        if (cur != null && cur <= lim) fills.push({ ...st.ilkAL.m[sym].sig, price: cur, _fill: 1 }); else koy(sym, lim, "ilk AL (listeden düştü)"); }
      candidates = keep; } }
  if (cfg.entryClose && !nearClose) candidates = [];   /* deney: yeni giriş yalnız kapanışa yakın (simülatör eski davranışı) */
  if (cfg.maxExt) _atla("uzama", s => s.dip || !(s.m20 > 0) || (s.price / s.m20 - 1) * 100 <= cfg.maxExt);   /* deney UZAMA: MA20'den maxExt%'den uzak AL'e girme (dip muaf) */
  if (cfg.stAvoid) candidates = candidates.filter(s => s.ew !== "stDonus");   /* deney ST: Supertrend aşağı dönen hisseye AL yok */
  if (!_test) for (const m of kuralBildir(st, BAYR, _kapi)) await qMsg(st, "🚦 Canlı kural", m);
  if (!_test) for (const b of (BAYR.acik || []).filter(b => b.bayrak in LIVE_FLAGS)) if (!(st.flagSeen || []).includes(b.bayrak)) { st.flagSeen = [...(st.flagSeen || []), b.bayrak];   /* onaylı canlı bayrak: bir kez bildir */
    await qMsg(st, "🚦 Canlı kural", `🚦 CANLI KURAL AÇILDI: ${b.sen}${b.bayrak === "minRR" ? ` · Eagle Trader yalnız R:R ≥ ${b.deger} sinyale girer` : b.bayrak === "entryClose" ? " · Eagle Trader yeni pozisyonu yalnız 17:30 sonrası (kapanışa yakın) açar" : ""}\nBeklenti (12 ay simülatör): getiri ${b.beklenti?.getiri || "?"} · en büyük düşüş ${b.beklenti?.dd || "?"}\nGeri alma: ${b.geriAl?.n || 20} işlemde ort. R < ${b.geriAl?.avgR ?? "?"} → kapatılır`); }   /* Stockton 3:1 deneyi */
  if (cfg.slCool) { const lim = Date.parse(today) - cfg.slCool * 864e5; candidates = candidates.filter(s => !(st.trades || []).some(t => t.sym === s.sym && t.reason === "SL" && Date.parse(t.close) >= lim)); }   /* Tendler intikam kilidi: stoptan sonra N gün aynı hisse yok */   /* ABD #2: bölünme/bedelsiz boşluğu olan hisse aday değil */
  candidates = candidates
    .map(s => ({ ...s, _score: (cfg.sekPri && s.secStrong ? cfg.sekPri : 0) + (cfg.mpPri && s.inMP ? cfg.mpPri : 0) + (cfg.metaW ? metaP(cfg.metaW, s) * 100 : 0) + (cfg.rsiPri && !s.dip && s.rsi >= cfg.rsiPri ? 100 : 0) + (s._ek || []).filter(k => _ekC.has(k) && ETIKET[k].yon > 0).length * 10 + (cfg.scoreEr ? (s.er || 0) * 40 : (s.confidence || 0) + (cfg.noRrUp ? 0 : upside(s) * 0.6 + (s.rr || 0) * 3)) + (cfg.rsCap ? Math.max(-30, Math.min(30, s.rs || 0)) : (s.rs || 0)) * 0.8 + (s.secStrong ? 5 : 0) + (s.dip ? s.dip * 2.5 : 0) + (s.ret60 || 0) * 0.3 + (s.er || 0) * 8 + (s.preMom || 0) * 0.4 + (s.breakout || 0) * 15 }))   // güven+potansiyel+R:R+göreli güç+sektör+dip(backtest:en iyi kenar)
    .sort((a, b) => b._score - a._score);
  cfg.huni?.("=kalan", candidates.length);
  st.aday = st.aday || {}; st.aday[today] = candidates.slice(0, 5).map(c => [c.sym, Math.round(c._score)]);   // uzlastir: günün ilk 5 adayı (son tarama), 90 gün
  for (const d of Object.keys(st.aday).sort().slice(0, -90)) delete st.aday[d];
  if (fills.length) candidates = [...fills.filter(f => !disabled.has(setupOf(f))), ...candidates.filter(c => !fills.some(f => f.sym === c.sym))];
  if (cfg.garch && !cfg.garchF && !_test && candidates.length) { const { garch11, garchCarpan } = await import("./risk-golge.mjs"), GM = new Map();   /* 🛡 GARCH CANLI (#301, kullanıcı 2026-12-14 "GARCH canlıya alınsın"): simülatörle aynı — bugünden ÖNCEKİ 250 kapanışla GARCH(1,1) σ, lot çarpanı = hedef σ / σ ∈ [0,5 · 1,5] */
    for (const s of candidates.slice(0, 15)) { try { let a = (await fetchDaily(s.sym)).filter(x => x.close > 0); if (a.length && istDay(a.at(-1).ts) === today) a = a.slice(0, -1); const c = a.length > 61 ? a.slice(-251).map(x => x.close) : null, r = c ? c.slice(1).map((v, i) => v / c[i] - 1) : null, g = r ? garch11(r) : null; GM.set(s.sym, g ? garchCarpan(g.sigma, cfg.garch) : 1); } catch { } }
    cfg.garchF = s => GM.get(s) ?? 1; }
  for (const sig of candidates) {
    if (Object.keys(st.pos).length >= MAX_POS || !ddOK) break;
    const sec = sectorOf(sig.sym);                                       // SEKTÖR LİMİTİ: aynı sektörde en fazla 2 poz
    if (sec && Object.keys(st.pos).filter(s => sectorOf(s) === sec).length >= 2) continue;
    const _topS = candidates[0]?._score || 0, _maxC = Math.max(0, ...Object.values(st.pos).map(pp => corr(sig.rets20, pp.rets20)));
    if (_maxC > 0.8 && (sig._score || 0) < _topS * 0.85) continue;   // yüksek korelasyon + zayıf aday → atla (ikisi de güçlüyse ikisi de alınır)
    const conf = sig.confidence || 0, j = sig.price, up = upside(sig);
    // ATR-tabanlı stop (2×ATR) + 2R hedef; ATR yoksa %3 stop'a düş (volatiliteye duyarlı).
    if (cfg.waitHint && !sig._fill && !sig.dip && /BEKLE/.test(sig.hint || "")) {   // motorun "bekle" uyarısı → limit emir (dip kurulumu hariç)
      if (!st.pend[sig.sym] && Object.keys(st.pend).length < 6) { const a = sig.atr > 0 ? sig.atr : j * 0.03, K = ["sym", "signal", "confidence", "atr", "avgVol", "rets20", "er", "preMom", "breakout", "dip", "rs", "htf", "tobo", "stopLoss", "target1", "rr", "secStrong", "inMP", "mpB", "ret60", "analyst"];
        st.pend[sig.sym] = { lim: +(j - 0.5 * a).toFixed(2), d: today, hint: sig.hint, sig: Object.fromEntries(K.filter(k => sig[k] != null).map(k => [k, sig[k]])) };
        opened.push(`⏳ ${sig.sym} · motor "${sig.hint.toLowerCase()}" dedi → limit ${st.pend[sig.sym].lim}₺ (2-3 iş günü geçerli)`); }
      continue;
    }
    const cardSL = cfg.stopCard && sig.stopLoss > 0 && sig.stopLoss < j;   // kart stopu/hedefi (motor profili) — ölçüm deneyi
    let slDist = cardSL ? +(j - sig.stopLoss).toFixed(2) : (sig.atr && sig.atr > 0) ? +(2 * sig.atr).toFixed(2) : +(j * 0.03).toFixed(2);
    let sl = +(j - slDist).toFixed(2), tp = cardSL && sig.target1 > j ? +(+sig.target1).toFixed(2) : +(j + (cfg.kartHedef && sig.rr > 0 ? sig.rr : cfg.yapisal ? (sig.dr > j ? (sig.dr - j) / slDist : 3) : 2) * slDist).toFixed(2);   /* #340 deney: KH hedef = kurulumun R katı · YH hedef = direnç, önü açıksa 3R */
    // RİSK PARİTESİ: her işlem equity'nin sabit %'sini riske atar → lot = risk / stop-mesafesi
    const setup = setupOf(sig);
    const rm = cfg.kelly ? kellyCarpan(setup, mergeTrades(st.trades, st.pos), { tavan: cfg.kelly, baz: cfg.risk || 0.01 }) : cfg.rmR ? riskMultR(setup, st.trades, st.pos) : riskMult(setup, st, cfg.mergeStats, cfg.calPri?.[setup]); const rmG = cfg.garchF ? cfg.garchF(sig.sym) : 1;   /* 🛡 GARCH (2026-12-13 deney · 2026-12-14 canlı bayrak garch, #301) */   /* 📐 cfg.kelly: kesirli Kelly deneyi KEL/KEL2 (tavan 1/2) */                                       // PORTFÖY YÖNETİCİSİ: beklentisi yüksek kuruluma çok, zayıfa az risk
    let Q = slDist > 0 ? Math.floor(equity * RISK_PCT * rm * rmG / slDist) : 0;
    if (Q * j > equity * MAXCOST) Q = Math.floor(equity * MAXCOST / j);   // tek-pozisyon tavanı
    if (Q * j > st.cash) Q = Math.floor(st.cash / j);                     // nakit sınırı
    if (sig.avgVol && Q > sig.avgVol * 0.05) Q = Math.floor(sig.avgVol * 0.05);  // LİKİDİTE: günlük hacmin en fazla %5'i
    /* 💰 FAİZ KAPISI (cfg.faizKapi, 2026-12-11 Gemini denetimi + kullanıcı "yapılabilirleri yap"; ABD "edge gate"): beklenen kazanç (kurulumun Bayes isabeti × R:R − kayıp) tutma süresinin nakit faizini geçmiyorsa girilmez · yalnız deney */
    if (cfg.faizKapi && Q > 0) { const s_ = setupStats(cfg.mergeStats ? mergeTrades(st.trades, st.pos) : st.trades)[setup], wr = s_ ? (s_.w + 4) / (s_.n + 8) : 0.5, rr = (tp - j) / slDist;
      if ((wr * rr - (1 - wr)) * Q * slDist <= Q * j * faizOn(today, cfg.faizTarih) / 365 * (cfg.faizKapi.gun || 7)) { if (!_test) st.atla = [...(st.atla || []), { sym: sig.sym, d: today, why: "faiz", e: j, s: sl, t: tp }].slice(-400); continue; } }
    if (Q > 0 && sl < j) {
      st.cash -= Q * j;
      st.pos[sig.sym] = { id: `${sig.sym}@${today}`, ver: VER, tag, risk0: Math.round(Q * slDist), lot: Q, entry: j, date: today, t0: Date.now(), sl, tp, peak: 0, setup, atr: (sig.atr && sig.atr > 0) ? sig.atr : null, rets20: sig.rets20, feat: { ek: sig._ek || [], er: sig.er, preMom: sig.preMom, breakout: sig.breakout, dip: sig.dip, conf: sig.confidence, krr: sig.rr > 0 ? sig.rr : null, rs: sig.rs, regime: bearRegime ? "D" : "N", breadth: mkt.breadth != null ? +mkt.breadth.toFixed(2) : null, gi: nearClose ? 0 : 1, orb: sig.orb, ttm: sig.ttm, k15: sig.k15 ?? null } };
      const costPct = Math.round(Q * j / equity * 100);
      const why = `setup ${setup}(×${rm})${sig.analyst ? " · analist " + sig.analyst : ""}${sig.rs != null ? " · RS " + sig.rs : ""} · R:R ${sig.rr || "?"}`;
      opened.push(`📈 ${sig.sym} · ${Q} lot @ ${j}₺ (%${costPct} · ${setup}) · puan ${conf} · pot %${up.toFixed(1)} · stop ${sl} · hedef ${tp}\n   ↳ ${why}`);
    }
  }
  /* 🕳 BOŞLUK DOLUMU (deney BD*, 2026-12-11 kullanıcı "Evet, ölç", #206): tools/vurkac.mjs'te kenar adayı → yükselen likit hisse −%esik…−%9,5 aşağı açılırsa AÇILIŞTA al, aynı gün kapanışta sat (hitBD) · mkt.gap = açılış adayları (simülatör verir; canlıda yok) · risk: 1 ATR'ye göre lot, stop 2 ATR · ana pozisyon sayısından ayrı en çok cfg.bosluk.max · VARSAYILAN KAPALI */
  if (cfg.bosluk && mkt.gap?.length && !atClose && ddOK && !disabled.has("bosluk")) { const B_ = cfg.bosluk; let nB = Object.values(st.pos).filter(p => p.setup === "bosluk").length;
    for (const g of mkt.gap.filter(g => g.gap <= -(B_.esik || 2)).sort((a, b) => a.gap - b.gap)) { if (nB >= (B_.max || 3)) break; if (st.pos[g.sym]) continue;
      const j = g.price, a = g.atr > 0 ? g.atr : j * 0.03; let Q = Math.floor(equity * RISK_PCT * (B_.risk || 1) / a);
      if (Q * j > equity * MAXCOST) Q = Math.floor(equity * MAXCOST / j); if (Q * j > st.cash) Q = Math.floor(st.cash / j); if (g.avgVol && Q > g.avgVol * 0.05) Q = Math.floor(g.avgVol * 0.05); if (Q <= 0) continue;
      st.cash -= Q * j; nB++; st.pos[g.sym] = { id: `${g.sym}@${today}b`, ver: VER, tag, risk0: Math.round(Q * a), lot: Q, entry: j, date: today, t0: Date.now(), sl: +(j - 2 * a).toFixed(2), tp: null, peak: 0, setup: "bosluk", atr: a, rets20: g.rets20 || [], feat: { gap: g.gap }, ...(B_.yalin ? { yalin: 1 } : {}) };
      opened.push(`🕳 ${g.sym} · boşluk %${g.gap} · ${Q} lot @ ${j}₺ · gün sonu çıkış`); } }
  // ⚡ KISA VADE AÇILIŞLARI (cfg.short; gün SONU, mkt.short): endeks dönüş günü dipten en çok toparlananlar + güçlü kapanış → en çok 3 'kisa' poz
  if (cfg.short && atClose && mkt.short && ddOK && !disabled.has("kisa")) {
    const K = mkt.short, seen = new Set(), vsrc = cfg.shortSrc === "vade"   // "vade": 5 yılda 3 günde ✓ kaynaklar (5. dalga, 52h zirve, 3. dalga)
      ? [...(K.ew || []).filter(r => r.k === "W5").map(r => ({ ...r, _k: "w5" })), ...(K.trend || []).filter(r => r.s52).map(r => ({ ...r, _k: "52h" })), ...(K.ew || []).filter(r => r.k === "W3").map(r => ({ ...r, _k: "w3" }))]
      : [...(K.rev ? K.top : []), ...(cfg.shortRevOnly ? [] : K.strong)];
    const list = vsrc.filter(r => !seen.has(r.sym) && seen.add(r.sym) && !st.pos[r.sym] && !(K.weakSet || new Set()).has(r.sym));
    let nK = Object.values(st.pos).filter(p => p.setup === "kisa").length;
    for (const r of list) {
      if (nK >= 3 || Object.keys(st.pos).length >= 8) break;
      const j = r.c, slDist = r.atr > 0 ? +(2 * r.atr).toFixed(2) : +(j * 0.03).toFixed(2), sl = +(j - slDist).toFixed(2), tp = +(j + 2 * slDist).toFixed(2);
      let Q = slDist > 0 ? Math.floor(equity * RISK_PCT * (cfg.rmR ? riskMultR("kisa", st.trades, st.pos) : riskMult("kisa", st, cfg.mergeStats)) / slDist) : 0;
      if (Q * j > equity * MAXCOST) Q = Math.floor(equity * MAXCOST / j);
      if (Q * j > st.cash) Q = Math.floor(st.cash / j);
      if (r.avgVol && Q > r.avgVol * 0.05) Q = Math.floor(r.avgVol * 0.05);
      if (Q <= 0 || sl >= j) continue;
      st.cash -= Q * j; nK++;
      st.pos[r.sym] = { id: `${r.sym}@${today}`, ver: VER, tag, risk0: Math.round(Q * slDist), lot: Q, entry: j, date: today, t0: Date.now(), sl, tp, peak: 0, setup: "kisa", atr: r.atr > 0 ? +r.atr.toFixed(4) : null, feat: { kisa: r._k || (K.rev && K.top.some(x => x.sym === r.sym) ? "donus" : "guclu"), dr: +(r.dr || 0).toFixed(2) } };
      opened.push(`⚡ ${r.sym} · ${Q} lot @ ${j}₺ (kısa vade · ${{ donus: "endeks dönüşü", w5: "Elliott 5. dalga", "52h": "52 hafta zirvesi", w3: "Elliott 3. dalga" }[st.pos[r.sym].feat.kisa] || "güçlü kapanış"}) · stop ${sl} · hedef ${tp} · en çok 3 iş günü`);
    }
  }
  // 📑 VİOP DEFTERİ (2026-12-01): güçlü AL (güven ≥80) alan pay vadeli hissede uzun vadeli kontrat. Risk işlem başına %0,5 (stop mesafesi × 100 pay),
  // teminat tek pozisyonda ≤ %15, toplam ≤ %30 sermaye, en çok 3 pozisyon; vadeli fiyat = spot × (1 + faiz × kalan gün) → faiz farkı (baz) maliyeti hesapta.
  // Kapanış: stop / hedef / SAT sinyali / vadeye ≤1 gün / zarar teminatın %50'si (teminat tamamlama yerine kapat). Hisse işlemlerinden ayrı defter.
  /* 🩹 2026-12-17: tarama yalnız AL/SAT satırı döndürür → sinyalsiz günde fiyat bayat kalıyor, stop/hedef denetlenmiyor, vade sonunda eski fiyattan kapanıyordu (9 yılda 611 işlemin 186'sı). Artık hisse pozisyonu gibi her taramada güncel fiyat; fiyat yoksa o tur işlem yok. */
  for (const [sym, f] of Object.entries(st.fpos)) { const S = scanMap[sym]?.price ?? (_test ? null : await currentPrice(sym, scanMap).catch(() => null)); if (!(S > 0)) continue;
    if (f.last > 0 && f.lastD && Date.parse(today) - Date.parse(f.lastD) <= 4 * 864e5 && (S < f.last * 0.7 || S > f.last * 1.4)) { const r = f.last / S; f.mult *= r; for (const k of ["e", "sl", "tp"]) if (f[k] > 0) f[k] = +(f[k] / r).toFixed(4); closed.push(`🔁 ${f.code} bölünme/bedelsiz düzeltmesi: çarpan ×${r.toFixed(2)}, fiyatlar ÷${r.toFixed(2)}`); }   /* Borsa da kontrat büyüklüğünü ayarlar → sahte stop yok */
    f.last = S; f.lastD = today; const fp = futPx(S, f.exp, _base), pnl = f.side * (fp - f.e) * f.n * f.mult, dt = daysTo(f.exp, _base);
    const why = (f.side < 0 ? S >= f.sl : S <= f.sl) ? "Zarar Durdur" : (f.side < 0 ? S <= f.tp : S >= f.tp) ? "Hedef" : f.side < 0 ? (alSet.has(sym) ? "AL sinyali" : dt <= 1 ? "Vade sonu" : pnl <= -0.5 * f.margin ? "Teminatın %50'si kayıp" : null) : satSet.has(sym) ? "SAT sinyali" : dt <= 1 ? "Vade sonu" : pnl <= -(cfg.viopTem || 0.5) * f.margin ? (cfg.viopTem === 0.9 ? "Teminatın %90'ı kayıp" : "Teminatın %50'si kayıp") : null;   /* VTEM (#320): yalnız uzun; ölçüm uzunla yapıldı */
    if (why) { st.cash += f.margin + pnl; const pnlPct = +(pnl / f.margin * 100).toFixed(1); st.trades.unshift({ sym, fut: f.code, entry: f.e, exit: +fp.toFixed(2), spot: S, lot: Math.round(f.n * f.mult), ...(f.rk > 0 ? { vR: +(pnl / f.rk).toFixed(2) } : {}), pnl: Math.round(pnl), pnlPct, open: f.date, close: today, reason: why, setup: "viop", yon: f.side });
      closed.push(`📑 ${f.code} ${f.side < 0 ? "KISA " : ""}${f.n} kontrat kapandı · ${why} · K/Z ${pnl >= 0 ? "+" : ""}${Math.round(pnl)}₺ (teminata göre %${pnlPct})`); delete st.fpos[sym]; } }
  if (ddOK && !ayi) { let fm = Object.values(st.fpos).reduce((a, f) => a + f.margin, 0);
    /* 🔻 VİOP KISA (#319, kullanıcı 2026-12-18 "viop short da açabilir"): günlük SAT, puan ≥ 80 → kısa pay vadeli; stop üstte, hedef altta (lv), AL sinyalinde kapanır; teminat ve adet sınırları uzunla ortak · aynı gün kapanan kısa yeniden açılmaz
       ⏱ Hisse Tara onayı VİOP'ta da geçerli: uzun için 15 dk AL, kısa için 15 dk SAT; 15 dk verisi yoksa uygulanmaz */
    const yonu = x => x.signal === "AL" ? 1 : x.signal === "SAT" && cfg.viopKisa ? -1 : 0, taraOk = x => !cfg.onay15 || x.k15 == null || x.k15 === x.signal, { engelli: vkEng } = viopKapananUyari(VIOPJ, st, today);
    for (const sig of signals.filter(x => yonu(x) && taraOk(x) && (x.confidence || 0) >= 80 && !vkEng.has(x.sym) && !st.trades.some(t => t.fut && t.sym === x.sym && t.close === today) && VIOPSET.has(x.sym) && !st.fpos[x.sym] && x.price > 0 && !(cfg.viopRsi && yonu(x) > 0 && x.rsi >= cfg.viopRsi)).sort((a, b) => (b.confidence || 0) - (a.confidence || 0))) {
      if (Object.keys(st.fpos).length >= 3) break; const yon = yonu(sig), S = sig.price, l = lv(sig), _vk = viopCodes(sig.sym, new Date(_base)), _d0 = daysTo(viopExp(_vk[0])?.exp, _base), code = (_d0 <= 1 || (cfg.viopVade && _d0 < cfg.viopVade)) ? _vk[1] : _vk[0], x = viopExp(code)   /* vade sonu ≤1g otomatik sonraki vade (churning koruması) · viopTem/viopRsi/viopVade: yalnız deney */, m1 = marginOf(sig.sym, S, _base); if (!x || !m1 || !(yon > 0 ? l.stop < S : l.stop > S && l.tgt < S)) continue;
      const n = Math.floor(equity * 0.005 / (Math.abs(S - l.stop) * 100)), mg = +(n * m1).toFixed(2); if (n < 1 || mg > equity * 0.15 || fm + mg > equity * 0.30 || mg > st.cash * 0.5) continue;
      const fp = +futPx(S, x.exp, _base).toFixed(2); st.cash -= mg; fm += mg; st.fpos[sig.sym] = { sym: sig.sym, code, exp: x.exp, side: yon, n, mult: 100, e: fp, margin: mg, sl: l.stop, tp: l.tgt, date: today, last: S, lastD: today, rk: Math.round(Math.abs(S - l.stop) * n * 100) };
      opened.push(`📑 ${code} ${yon > 0 ? "UZUN" : "KISA"} ${n} kontrat @ ~${fp} (dayanak ${S}) · teminat ${Math.round(mg).toLocaleString("tr-TR")}₺ (kontrat başı ${Math.round(m1).toLocaleString("tr-TR")}₺) · stop ${l.stop} · hedef ${l.tgt} · puan ${sig.confidence}`); } }
  } // seans (trading) bloğu sonu

  // Günlük equity logu (performans/analitik) — İŞLEM GÜNÜ başına 1 nokta. Seans dışı (hafta sonu elle çalıştırma) nokta
  // eklemez: eskiden Cumartesi/Pazar düz noktalar ekleniyordu → Sharpe/drawdown ve eq-MA20 risk kısıcısı sulanıyordu.
  const eqEnd = st.cash + Object.entries(st.pos).reduce((a, [s, p]) => a + p.lot * ((scanMap[s]?.price) || p.last || p.entry), 0) + futVal(st, _pf, _base);
  st.equityLog = st.equityLog || [];
  if (trading) {
    if (!st.equityLog.length || st.equityLog[st.equityLog.length - 1].d !== today) st.equityLog.push({ d: today, eq: Math.round(eqEnd), ex: eqEnd > 0 ? +(1 - st.cash / eqEnd).toFixed(3) : 0 });
    else { st.equityLog[st.equityLog.length - 1].eq = Math.round(eqEnd); st.equityLog[st.equityLog.length - 1].ex = eqEnd > 0 ? +(1 - st.cash / eqEnd).toFixed(3) : 0; }
  }
  st.equityLog = st.equityLog.slice(-260);
  st.trades = st.trades.slice(0, 300);
  // YENİ POZİSYON açıldıysa saatlik raporu BEKLEMEDEN hemen bildir (kapanış + saatlik özet aynen devam)
  if (opened.length) { try { await qMsg(_test ? null : st, "🆕 AI TRADER işlem", `🆕 AI TRADER — yeni işlem · ${fmtTime()}\n` + opened.join("\n")); } catch {} }
  // Aç/kapat'ları saatlik özete de biriktir (saat başı rapor olduğu gibi sürer)
  st.hourOpens = (st.hourOpens || []).concat(opened);
  st.hourCloses = (st.hourCloses || []).concat(closed);
  await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
  return st;
}

// ---------- Grok / Gemini (yalnız YORUM — alım/satım kararına GİRMEZ) ----------
function ewAktif(k) { const p = EWJ.piyasa?.[k]; return EWC.n >= 100 && !!p && piyasaAlarm((EWC.k[k] || 0) / EWC.n * 100, p.ort); }   // 🏷 etiket bağlamı (dağıtım alarmı bugün açık mı)
const pct = v => v == null || !isFinite(v) ? "?" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
async function myEval(st, signals = []) {
  const out = [];
  for (const [sym, p] of Object.entries(st.my || {})) {
    const d = await fetchDaily(sym).catch(() => []); if (d.length < 30) { out.push({ sym, err: true, text: `${sym}: veri alınamadı` }); continue; }
    const c = d.at(-1).close, dr = d.length > 1 ? (c / d.at(-2).close - 1) * 100 : 0, pnl = p.e > 0 ? (c / p.e - 1) * 100 : null, W = [];
    const live = signals.find(x => x.sym === sym); if (live?.signal === "SAT") W.push(`bot ${tierOf(live)} sinyali`);
    if (dr <= -4) W.push(`bugün ${pct(dr)} (sert düşüş: 3g −%1.25)`);
    if (divFlags(d).ndiv) W.push("RSI negatif uyumsuzluk + boyun kırıldı (3g −%0.6)");
    for (const x of paCore(d).sat) W.push(x.why.replace(" → SAT/çık", "").replace(" → SAT/uzak dur", "") + ` (${x.m})`);
    const wm = wma200Status(await fetchWeekly(sym).catch(() => [])); if (wm?.k === "SAT") W.push(`200 HMA ${wm.lv}₺ altına kırdı (8h −%2.4)`);
    if (p.e > 0 && c <= p.e * 0.92) W.push(`girişin %8 altı (stop ${+(p.e * 0.92).toFixed(2)}₺)`);
    const tf = trendFlags(d), plus = [tf.tt && "trend şablonunda", tf.s52 && "52h zirve kırdı"].filter(Boolean);
    const en = await earnDays(sym, st).catch(() => null); if (en != null && en <= 14) plus.push(`📅 bilanço ${en} gün sonra (açıklama günü sert hareket riski)`);
    out.push({ sym, c, pnl, W, key: W.join("|"), text: `${W.length ? "🔴" : "✅"} ${sym} ${c}₺ (bugün ${pct(dr)}${pnl != null ? ` · girişten ${pct(pnl)}` : ""}) — ${W.length ? "ÇIK/AZALT: " + W.join(" · ") : "tut"}${plus.length ? " (" + plus.join(", ") + ")" : ""}` });
  }
  return out;
}
const costPct = p => p > 0 ? tickOf(p) / p * 100 + 0.1 : 0;
const SRC_TR = k => ({ AL: "🔔 Yeni AL (tarama)", TETIK: "🎯 Takip tetiği", MA20: "📌 MA20 limit", S52: "📈 52 hafta zirvesi", DONUS: "🔄 Dönüş günü", GUCLU: "🚀 Güçlü kapanış", RSI2: "🔄 RSI2" }[k]
  || (k.startsWith("KV:") ? "⚡ " + k.slice(3) : k.startsWith("EW:") ? "📐 Elliott " + ({ W5: "5. dalga", W3: "3. dalga", ABC: "zigzag ABC", TRI: "üçgen" }[k.slice(3)] || k.slice(3)) : k));
function karneStats(b, days = 90) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), raw = (b?.closed || []).filter(x => x.cd >= lim && typeof x.R === "number").sort((p, q) => p.cd < q.cd ? -1 : 1), g = {};
  /* Aynı hisse/gün/girişteki KV:52h ve S52 çift sayılmasın (S52 tercih edilir) */
  const s52Keys = new Set(raw.filter(x => srcKey(x) === "S52").map(x => `${x.sym}|${x.d}|${x.e}`));
  const c = raw.filter(x => { const sk = srcKey(x); return (sk === "KV:52h" || sk === "KV:52 hafta zirvesi") ? !s52Keys.has(`${x.sym}|${x.d}|${x.e}`) : true; });
  for (const x of c) (g[srcKey(x)] = g[srcKey(x)] || []).push(x);
  const src = Object.entries(g).map(([k, a]) => ({ k, n: SRC_TR(k), c: a.length, h: a.filter(x => x.r === "HEDEF").length, s: a.filter(x => x.r === "STOP").length, z: a.filter(x => x.r === "SÜRE").length,
    w: Math.round(a.filter(x => x.R > 0).length / a.length * 100), r: +(a.reduce((p, x) => p + x.R, 0) / a.length).toFixed(2), sum: +a.reduce((p, x) => p + x.R, 0).toFixed(1) })).sort((p, q) => q.c - p.c);
  let cum = 0; const curve = []; for (const x of c) { cum += x.R; const last = curve.at(-1); if (last && last.d === x.cd) last.v = +cum.toFixed(2); else curve.push({ d: x.cd, v: +cum.toFixed(2) }); }
  return { days, n: c.length, open: (b?.open || []).length, r: c.length ? +(c.reduce((p, x) => p + x.R, 0) / c.length).toFixed(2) : null, w: c.length ? Math.round(c.filter(x => x.R > 0).length / c.length * 100) : null,
    src, curve, kal: kalibre(c.filter(x => x.k === "AL"), x => x.conf, x => x.R), last: c.slice(-15).reverse().map(x => ({ sym: x.sym, k: SRC_TR(srcKey(x)), d: x.d, cd: x.cd, e: x.e, r: x.r, R: x.R })) };
}
// 🔇 KARNEYE GÖRE OTOMATİK SUSTURMA (2026-11-28): son 90 günde ≥20 sonuçlanmış fikri olan kaynağın ortalama R'si ≤ 0 ise kaynak
// mesajlardan / listelerden / "en iyi" sıralamadan çıkar. Fikirleri GÖLGEDE kaydedilmeye devam eder → ort. R > 0'a dönerse kendiliğinden açılır.
// Yeni AL (tarama) ve takip tetiği susturulmaz (AL eşiği tuneMinConf ile ayrıca sıkılaşır).
const srcKey = x => x.k === "KV" ? "KV:" + (x.why || "?") : x.k === "EW" ? "EW:" + (x.src || "?") : x.k;

export { CASH_RATE, LIVE_FLAGS, METALK, PANEL_URL, PAPER_FILE, _kapi, benchLine, benchObj, bsm, costPct, daysTo, disabledSetups, eqFill, futPx, futVal, heldInfo, intRetro, karneStats, marginOf, mcpEnrich, myEval, pct, perfReport, perfStats, posAlerts, posEval, qMsg, quickAlerts, riskMult, runPaper, setMenuApp, setupOf, setupPauses, setupStats, srcKey, temizleViopChurn, viopExp };
