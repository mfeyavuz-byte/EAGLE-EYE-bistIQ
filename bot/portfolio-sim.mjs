// PORTFÖY SİMÜLATÖRÜ — AI TRADER'ı geçmişte gün gün AYNI KODLA yeniden oynatır. Yalnız ölçüm aracı: canlıya etkisi yok,
// gist'e/Telegram'a ASLA yazmaz (anahtarlar silinir + simülasyon sırasında dış ağ tamamen kapatılır).
// Kullanım: node bot/portfolio-sim.mjs [başlangıç YYYY-AA-GG] [--ters-yol]   (varsayılan 2026-06-16 = botun canlıya başladığı gün)
//   --ters-yol: gün içi sıra varsayımını tersine çevirir (kırmızı mumda önce dip) → sonucun bu varsayıma duyarlılığını sınar.
//
// Her gün, o günün verisiyle (gelecek sızıntısı yok): scanAll (canlı tarayıcı) → marketContext (rejim/genişlik/RS, canlı kod)
// → runPaper (canlı AI TRADER). Gün içi: 20 dk'da bir tarayan botu taklit etmek için fiyat açılış → tepe/dip → kapanış yolunda
// 13 noktada gezdirilir (kırmızı mumda önce tepe, yeşilde önce dip — standart varsayım); AL/SAT sinyalleri kapanışta.
// Dahil DEĞİL (geçmişe dönük üretilemez): haber puanı, MCP katmanı (bilanço kara listesi / PE<0 / analist).
// Sınır: tek dönem, kısa örnek → ince ayar için değil, bariz yapısal hataları görmek için.
for (const k of ["GH_GIST_TOKEN", "GIST_ID", "TG_TOKEN", "TG_CHAT", "XAI_API_KEY", "GEMINI_API_KEY"]) delete process.env[k];
const { scanAll, marketContext, runPaper, perfStats, shortCore, setupStats } = await import("./run.mjs");
const { fetchDaily, fetchWeekly, fetchHourly, istDay, weeklyAsOf } = await import("./data.mjs");
const { default: syms } = await import("./symbols.json", { with: { type: "json" } });

const ARGS = process.argv.slice(2), OFF = Object.fromEntries(((ARGS.find(a => a.startsWith("--off=")) || "").slice(6)).split(",").filter(Boolean).map(k => [k, 1])), CACHE = (ARGS.find(a => a.startsWith("--cache=")) || "").slice(8), REV = ARGS.includes("--ters-yol"), HOURLY = ARGS.includes("--saatlik"), OZET = ARGS.includes("--ozet"), START = 500000, STEPS = 4;
const FROM = ARGS.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || (ARGS.includes("12ay") ? new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10) : "2026-06-16");   // segment başına 4 nokta → günde 13 kontrol

console.log(`Veri çekiliyor (${syms.length} hisse × günlük+haftalık + XU100)…`);
const D = {}, W = {};
const HB = {}, HR = {};   // --saatlik: hisse → (gün → saatlik mumlar)
// --cache=dosya: veriyi bir kez çek, diske yaz; sonraki koşular oradan okur (paralel sadeleştirme testi Yahoo'yu yormasın)
const { existsSync, readFileSync, writeFileSync } = await import("node:fs");
if (CACHE && existsSync(CACHE)) { const c = JSON.parse(readFileSync(CACHE, "utf8")); Object.assign(D, c.D); Object.assign(W, c.W); Object.assign(HR, c.HR || {}); }
else {
  for (let b = 0; b < syms.length; b += 8) await Promise.all(syms.slice(b, b + 8).map(async s => { [D[s], W[s]] = await Promise.all([fetchDaily(s), fetchWeekly(s)]); if (HOURLY) HR[s] = await fetchHourly(s); }));
  if (CACHE) writeFileSync(CACHE, JSON.stringify({ D, W, HR, IDX: await fetchDaily("XU100") }));
}
if (HOURLY) for (const s of syms) { const m = new Map(); for (const h of HR[s] || []) { const d = istDay(h.ts); (m.get(d) || m.set(d, []).get(d)).push(h); } HB[s] = m; }
if (HOURLY) console.log(`Saatlik veri: ${Object.values(HB).filter(m => m.size).length}/${syms.length} hisse`);
const IDX = CACHE && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")).IDX : await fetchDaily("XU100");
const days = IDX.map(x => istDay(x.ts)).filter(d => d >= FROM);
if (days.length < 5) { console.log("Yeterli gün yok."); process.exit(1); }
const upto = (a, day) => { let j = -1; for (let k = (a || []).length - 1; k >= 0; k--) if (istDay(a[k].ts) <= day) { j = k; break; } return j; };
const bar = (s, day) => { const a = D[s] || [], j = upto(a, day); return j < 0 ? null : (istDay(a[j].ts) === day ? a[j] : { open: a[j].close, high: a[j].close, low: a[j].close, close: a[j].close }); };   // o gün işlem yoksa düz

// --- 1) Her günün sinyalleri (bir kez; tüm senaryolar aynı sinyalleri kullanır) ---
console.log(`Sinyaller yeniden üretiliyor: ${days.length} işlem günü (${days[0]} → ${days.at(-1)})…`);
async function buildDays(opts) {
const DAY = {};
for (const day of days) {
  const io = { opts: { ...opts, off: OFF },
    fetchDaily: async s => { const a = D[s] || [], j = upto(a, day); return j < 0 ? [] : a.slice(0, j + 1); },
    fetchWeekly: async s => { const a = D[s] || [], j = upto(a, day); return j < 0 ? [] : weeklyAsOf(W[s] || [], a, j); },
  };
  const sig = await scanAll(io);
  const ir = IDX.slice(0, upto(IDX, day) + 1), xuNow = ir.at(-1)?.close ?? null;
  const mc = marketContext(sig, ir, xuNow, OFF);
  const sd = {}; for (const s of syms) { const a = D[s] || [], j = upto(a, day); if (j >= 21) sd[s] = a.slice(j - 300 < 0 ? 0 : j - 300, j + 1); }   // 300 gün: 52h zirve/trend (≥261), Elliott (≥130), kısa trend (≥70) — eskiden 41 gündü → bu kurulumlar simülasyonda HİÇ oluşmuyordu
  DAY[day] = { short: shortCore(sd, ir.slice(-2)), signals: mc.signals, mc, xuNow, nAL: sig.filter(s => s.signal === "AL").length, nSAT: sig.filter(s => s.signal === "SAT").length };
}
// genişlik patlaması: AL oranı ≤%10'dan 10 gün içinde ≥%40'a → 20 gün düşüş rejimini kaldır (DENEY)
let on = -1; days.forEach((d, i) => { const b = DAY[d].mc.breadth; if (b >= 0.4 && days.slice(Math.max(0, i - 10), i).some(x => DAY[x].mc.breadth <= 0.1)) on = i; DAY[d].thrust = on >= 0 && i - on < 20; });
return DAY;
}
const DAY = await buildDays({}), DAYT = SCEN_NEED_TOBO() ? await buildDays({ tobo: true }) : null;
function SCEN_NEED_TOBO() { const o = (process.argv.find(a => a.startsWith("--sen=")) || "").slice(6); return !process.argv.includes("--ozet") && (!o || o.split(",").includes("J")); }
const L = DAY[days.at(-1)];
console.log(`Doğrulama (son gün ${days.at(-1)}): ${L.nAL + L.nSAT} sinyal (${L.nAL} AL, ${L.nSAT} SAT) · XU100 ${L.xuNow} vs MA200 ${L.mc.xuMA200?.toFixed(0)} · genişlik %${Math.round(L.mc.breadth * 100)} · risk ölçeği ${L.mc.volScale} — canlı taramayla aynı olmalı`);

// --- 2) Senaryolar ---
const SCEN = [   // B = canlı varsayılan (2026-11-22: düşüşte dip + zayıflama çıkışı). Yeni fikir İKİ yolda da B'yi geçmeli.
  ["B", "BUGÜNKÜ KOD (taban: dip + zayıflama çıkışı)", true, {}],
  ["F", "düşüş rejiminde HİÇ alım yok", true, { bearMode: "none" }],
  ["G", "düşüş rejiminde yalnız LİDER (RS≥5, MA50 üstü)", true, { bearMode: "leader" }],
  ["H", "+ başarısız kırılım çıkışı (3 gün içinde girişin %1 altı)", true, { failExit: true }],
  ["I", "zayıflama çıkışı KAPALI (2026-11-22 öncesi kod)", true, { weakExit: false }],
  ["J", "+ TOBO kurulumu", true, {}, "tobo"],
  ["K", "+ genişlik patlaması → savunmadan erken çıkış", true, {}, "thrust"],
  ["S1", "+ KISA VADE: dönüş günü + güçlü kapanış (≤3 poz, 3 gün)", true, { short: true }],
  ["S2", "+ KISA VADE: yalnız endeks dönüş günü", true, { short: true, shortRevOnly: true }],
  ["S3", "+ gün ≤−%4 düşeni alma", true, { avoidWeak: true }],
  ["S4", "+ S1 + S3", true, { short: true, avoidWeak: true }],
  ["SV", "+ KISA VADE (vade ölçümü): 5. dalga + 52h zirve + 3. dalga (≤3 poz, 3 gün)", true, { short: true, shortSrc: "vade" }],
  // 2026-12-06 kullanıcı: "Eagle Trader günlük/kısa vade açabilsin, daha fazla risk alsın" → ölçüm
  ["R15", "işlem başı risk %1,5 (taban %1)", true, { risk: 0.015 }],
  ["R2", "işlem başı risk %2", true, { risk: 0.02 }],
  ["RD", "düşüşte risk yarıya inmesin (×1)", true, { defMult: 1 }],
  ["RP", "risk %1,5 + 2 pozisyon fazla", true, { risk: 0.015, posAdd: 2 }],
  ["RS1", "risk %1,5 + KISA VADE (S1)", true, { risk: 0.015, short: true }],
];
const ONLY = (ARGS.find(a => a.startsWith("--sen=")) || "").slice(6).split(",").filter(Boolean);   // ör. --sen=B,L
const pathPrice = (b, k, N) => {
  if (N === 1) return b.close;
  const [x1, x2] = (b.close < b.open) !== REV ? [b.high, b.low] : [b.low, b.high], seg = [[b.open, x1], [x1, x2], [x2, b.close]];
  if (k === 0) return b.open;
  const si = Math.floor((k - 1) / STEPS), f = ((k - 1) % STEPS + 1) / STEPS, [p, q] = seg[si];
  return +(p + (q - p) * f).toFixed(4);
};
// Gün içi fiyat: --saatlik ise GERÇEK saatlik mumlar (her mum: açılış→tepe/dip→kapanış; belirsizlik saat içine iner),
// yoksa günlük mumdan sentetik yol. N noktaya orantılı örneklenir; son nokta (sinyal anı) günlük kapanıştır.
const PC = new Map();
function ptPrice(s, day, b, k, N) {
  const key = s + day; let a = PC.get(key);
  if (!a) {
    const hs = HOURLY && HB[s]?.get(day);
    a = hs && hs.length ? hs.flatMap(h => { const [x1, x2] = (h.close < h.open) !== REV ? [h.high, h.low] : [h.low, h.high]; return [h.open, x1, x2, h.close]; }) : Array.from({ length: 1 + 3 * STEPS }, (_, i) => pathPrice(b, i, 1 + 3 * STEPS));
    PC.set(key, a);
  }
  return a[Math.round(k * (a.length - 1) / Math.max(1, N - 2))];
}
// elde tutulan (sinyalsiz) hisse için zayıflama çıkışının girdileri: MA20, hacim oranı, RS
function held(s, day, mc) {
  const a = D[s] || [], j = upto(a, day); if (j < 60) return {};
  const c = a.slice(j - 19, j + 1), ma20 = c.reduce((x, b) => x + b.close, 0) / 20, v20 = c.reduce((x, b) => x + (b.volume || 0), 0) / 20;
  const ret60 = (a[j].close - a[j - 59].close) / a[j - 59].close * 100;
  return { ma20, volR: v20 > 0 ? (a[j].volume || 0) / v20 : 0, rs: ret60 - mc.idxRet60 };
}
const realFetch = globalThis.fetch; let leaks = 0;
async function simulate(cfg, intraday, mode) {
  const DD = mode === "tobo" ? DAYT : DAY;
  globalThis.fetch = async u => { leaks++; throw new Error("simülasyonda ağ KAPALI: " + u); };   // ikinci güvenlik katmanı
  const log = console.log; console.log = (...a) => { if (!String(a[0]).startsWith("[TG]")) log(...a); };
  let st = { cash: START, start: START, pos: {}, trades: [], dayKey: null, dayStart: START, startDate: days[0], xuStart: null, equityLog: [], lastReportHour: -1, hourOpens: [], hourCloses: [], tgOffset: 0 };
  const N = intraday ? (HOURLY ? 41 : 1 + 3 * STEPS) : 1, bearDays = { n: 0 };
  try {
    for (const day of days) {
      const { signals, mc, xuNow, thrust } = DD[day];
      const bear = mc.bearRegime && !(mode === "thrust" && thrust);
      if (bear) bearDays.n++;
      for (let k = 0; k < N; k++) {
        const last = k === N - 1;
        const sigs = last ? signals.map(s => ({ ...s })) : [];
        for (const s of Object.keys(st.pos)) if (!sigs.some(x => x.sym === s)) { const b = bar(s, day); if (b) sigs.push({ sym: s, signal: "NÖTR", confidence: 0, price: last ? b.close : ptPrice(s, day, b, k, N), ...(last ? held(s, day, mc) : {}) }); }
        st = await runPaper(sigs, xuNow, bear, { state: st, forceTrading: true, today: day, cfg, isClose: last }, { breadth: mc.breadth, volScale: mc.volScale, short: last ? DD[day].short : null });
      }
      st.hourOpens = []; st.hourCloses = [];
    }
  } finally { globalThis.fetch = realFetch; console.log = log; }
  const lastDay = days.at(-1), eq = st.cash + Object.entries(st.pos).reduce((a, [s, p]) => a + p.lot * (bar(s, lastDay)?.close || p.last || p.entry), 0);
  return { st, eq, bearDays: bearDays.n };
}

// EĞİTİM/TEST (ABD botundan): ilk %60 günün getirisi / son %40 günün getirisi — yeni kural İKİSİNDE de tabanı geçmeli
const tt = st => { const e = st.equityLog || []; if (e.length < 10) return "?"; const k = Math.floor(e.length * 0.6); return `${((e[k].eq / START - 1) * 100).toFixed(2)}% / ${((e.at(-1).eq / e[k].eq - 1) * 100).toFixed(2)}%`; };
const xu0 = DAY[days[0]].xuNow, xu1 = L.xuNow, fmt = n => Math.round(n).toLocaleString("tr-TR");
const res = [];
for (const [id, label, intraday, cfg, mode] of SCEN) { if ((OZET && id !== "B") || (ONLY.length && !ONLY.includes(id))) continue; res.push({ id, label, ...(await simulate(cfg, intraday, mode)) }); }
// 📊 SİTE BACKTEST SEKMESİ (2026-12-01): --json=dosya → özet JSON (bot/btsave.mjs gist'e yazar). Nakit %39 faiz ve VİOP defteri simülasyonda dahil.
{ const J = (ARGS.find(a => a.startsWith("--json=")) || "").slice(7);
  if (J) { const r = res[0], p = perfStats(r.st), g = (r.eq / START - 1) * 100, x = (xu1 - xu0) / xu0 * 100, ex = {}, T = r.st.trades || [];
    for (const t of T) { const k = t.reason || "?"; ex[k] = ex[k] || { n: 0, pnl: 0 }; ex[k].n++; ex[k].pnl += t.pnl || 0; }
    const out = { ts: Date.now(), from: days[0], to: days.at(-1), gun: days.length, yol: HOURLY ? "saatlik" : "günlük", start: START, son: Math.round(r.eq), g: +g.toFixed(2), x: +x.toFixed(2), fark: +(g - x).toFixed(2),
      dd: +p.maxDD.toFixed(1), n: p.n, isabet: +p.winR.toFixed(0), pf: isFinite(p.pf) ? +p.pf.toFixed(2) : null, beklenti: Math.round(p.expc), faiz: Math.round(r.st.intEarned || 0), faizOran: 39,
      viop: T.filter(t => t.fut).length, viopPnl: Math.round(T.filter(t => t.fut).reduce((a, t) => a + (t.pnl || 0), 0)), egitimTest: tt(r.st), kurulum: setupStats(T), cikis: ex, notlar: "Bugünkü kurallar geçmişe uygulandı · haber/MCP katmanı geçmişe üretilemez · nakit %39/yıl faiz · VİOP vadeli fiyat = spot × (1 + faiz × kalan gün)" };
    writeFileSync(J, JSON.stringify(out)); console.log("Backtest JSON yazıldı:", J); } }
if (OZET) {   // haftalık Telegram özeti: yalnız BUGÜNKÜ KOD
  const r = res[0], p = perfStats(r.st), g = (r.eq / START - 1) * 100, x = (xu1 - xu0) / xu0 * 100;
  console.log(`${days[0]} → ${days.at(-1)} · ${HOURLY ? "saatlik" : "günlük"} yol${REV ? " (ters)" : ""}`);
  console.log(`Getiri ${g >= 0 ? "+" : ""}${g.toFixed(2)}% · XU100 ${x >= 0 ? "+" : ""}${x.toFixed(1)}% · fark ${(g - x) >= 0 ? "+" : ""}${(g - x).toFixed(1)} puan`);
  console.log(`Max DD %${p.maxDD.toFixed(1)} · ${p.n} işlem · isabet %${p.winR.toFixed(0)} · PF ${isFinite(p.pf) ? p.pf.toFixed(2) : "∞"} · beklenti ${Math.round(p.expc)}₺/işlem`);
  console.log(`Ağ sızıntısı: ${leaks}`);
  process.exit(leaks ? 1 : 0);
}
console.log(`\nSONUÇ${REV ? " (TERS gün içi yol)" : ""} — ${days[0]} → ${days.at(-1)} (${days.length} işlem günü · ${res[0].bearDays} gün düşüş rejimi) · başlangıç ${fmt(START)}₺ · aynı dönem XU100 %${((xu1 - xu0) / xu0 * 100).toFixed(1)}`);
// 📐 PİYASADAN BAĞIMSIZ (nötr) ÖLÇÜM (2026-11-30): her gün pozisyon oranı (ex) kadar XU100 vadeli satılmış gibi → günlük getiri − ex·endeks getirisi.
// Faiz (vadeli satışın baz kazancı) EKLENMEDİ → temkinli; gerçek nötr sonuç kabaca + ortalama pozisyon oranı × TL faizi kadar daha iyi olur.
const neutral = st => { const E = st.equityLog || []; let v = 1, pk = 1, dd = 0, exS = 0; const part = [];
  for (let i = 1; i < E.length; i++) { const x0 = DAY[E[i - 1].d]?.xuNow, x1 = DAY[E[i].d]?.xuNow; if (!(x0 > 0 && x1 > 0)) continue; const rp = E[i].eq / E[i - 1].eq - 1, ex = E[i - 1].ex || 0, rn = rp - ex * (x1 / x0 - 1);
    v *= 1 + rn; exS += ex; pk = Math.max(pk, v); dd = Math.max(dd, 1 - v / pk); part.push({ d: E[i].d, v }); }
  const n = part.length, cut = k => part[Math.min(n - 1, Math.floor(n * k))]?.v || 1;
  return { g: (v - 1) * 100, dd: dd * 100, ex: n ? exS / n * 100 : 0, p: [(cut(1 / 3) - 1) * 100, (cut(2 / 3) / cut(1 / 3) - 1) * 100, (v / cut(2 / 3) - 1) * 100] }; };
for (const r of res) { const N = neutral(r.st); console.log(`  ${r.id} NÖTR (XU100 korumalı, faizsiz): ${N.g >= 0 ? "+" : ""}${N.g.toFixed(2)}% · max DD %${N.dd.toFixed(1)} · ort. pozisyon oranı %${N.ex.toFixed(0)} · 3 dönem: ${N.p.map(x => (x >= 0 ? "+" : "") + x.toFixed(1) + "%").join(" / ")}`); }
console.log("Sen. | Son değer   | Getiri  | Max DD | İşlem | İsabet | PF   | Beklenti/işlem | Açık poz | eğitim %60 / TEST %40");
for (const r of res) {
  const p = perfStats(r.st);
  console.log(`  ${r.id}  | ${fmt(r.eq).padStart(10)}₺ | ${((r.eq / START - 1) * 100).toFixed(2).padStart(6)}% | %${p.maxDD.toFixed(1).padStart(4)} | ${String(p.n).padStart(5)} | %${p.winR.toFixed(0).padStart(4)}  | ${(isFinite(p.pf) ? p.pf.toFixed(2) : "∞").padStart(4)} | ${(Math.round(p.expc) + "₺").padStart(14)} | ${Object.keys(r.st.pos).length} | ${tt(r.st)}`);
}
for (const r of res) console.log(`  ${r.id}: ${r.label}`);
console.log("\nÇıkış sebebine göre (adet · toplam K/Z):");
for (const r of res) {
  const by = {}; for (const t of r.st.trades) { const k = t.reason; (by[k] = by[k] || { n: 0, pnl: 0 }); by[k].n++; by[k].pnl += t.pnl; }
  console.log(`  ${r.id}: ` + Object.entries(by).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `${k} ${v.n} (${v.pnl >= 0 ? "+" : ""}${fmt(v.pnl)}₺)`).join(" · "));
}
console.log("\nKuruluma göre (kazanan/adet · K/Z):");
for (const r of res) {
  const by = {}; for (const t of r.st.trades) { const k = t.setup; (by[k] = by[k] || { n: 0, w: 0, pnl: 0 }); by[k].n++; if (t.pnl > 0) by[k].w++; by[k].pnl += t.pnl; }
  console.log(`  ${r.id}: ` + Object.entries(by).map(([k, v]) => `${k} ${v.w}/${v.n} (${v.pnl >= 0 ? "+" : ""}${fmt(v.pnl)}₺)`).join(" · "));
}
console.log(`\nAğ sızıntısı (simülasyon sırasında dış istek): ${leaks} ${leaks ? "✗" : "✓"}`);
process.exit(leaks ? 1 : 0);
