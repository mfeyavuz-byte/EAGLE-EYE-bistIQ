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
const { LIVE_FLAGS: LF_ } = await import("./trader.mjs");
const { buildModels } = await import("./model-portfolio.mjs");
const { swingAlan: SWA } = await import("./swing.mjs");
const { riskKarti, xuAlfa, xuAlfaSatir } = await import("./qt.mjs");   /* 📐 site Backtest risk kartı (#241) */
const { scanAll, marketContext, runPaper, perfStats, shortCore, setupStats, setSimNow, kvList } = await import("./run.mjs");
const { mergeTrades, setupKarne, exitKarne, hurdle, featKarne, posStats } = await import("./atif.mjs");
const { fetchDaily, fetchWeekly, fetchHourly, istDay, weeklyAsOf } = await import("./data.mjs");
const { gunIciKarar, gunSonu } = await import("./onay15.mjs"), OS = await import("./olcum-suz.mjs"), { sectorOf: SEKOF, VIOPSET } = await import("./analiz.mjs");   /* 🧪 #309 ölçüm paketi: yalnız simülatör */
const { default: syms } = await import("./symbols.json", { with: { type: "json" } });
const { default: ALLS } = await import("./allsymbols.json", { with: { type: "json" } }), { default: EXCL } = await import("./excluded.json", { with: { type: "json" } });

const ARGS = process.argv.slice(2), OFF = Object.fromEntries(((ARGS.find(a => a.startsWith("--off=")) || "").slice(6)).split(",").filter(Boolean).map(k => [k, 1])), CACHE = (ARGS.find(a => a.startsWith("--cache=")) || "").slice(8), REV = ARGS.includes("--ters-yol"), HOURLY = ARGS.includes("--saatlik"), OZET = ARGS.includes("--ozet"), START = 500000, STEPS = 4;
/* 💻 Ağır ölçüm yalnız CI (2026-12-13, Mac enerjisi): --yillik GitHub Actions deney.yml'de; Mac'te yalnız küçük örneklem önbelleği (…-hizli.json) ya da açık --tam. */
if (ARGS.includes("--yillik") && !process.env.CI && !ARGS.includes("--tam") && !/hizli/.test(CACHE)) { console.error("⛔ --yillik ağır ölçüm: GitHub Actions'ta koşar (bot/deney-baslat.json düzenle + push). Mac'te küçük örneklem: --cache=~/.cache/eagle-2017-hizli.json · zorla: --tam"); process.exit(1); }
const SOFF_M = { GG0: { rsi: 1 }, GG70: { rsiEsik: 70 } };   /* sinyali değiştiren senaryolar: veri çekilmeden önce denetlenir (2026-12-11 Codex denetimi: birlikte koşulursa öteki senaryolar da aynı sinyallerle ölçülür) */
{ const o = (ARGS.find(a => a.startsWith("--sen=")) || "").slice(6).split(",").filter(Boolean); if (o.some(k => SOFF_M[k]) && o.length > 1) { console.error(`✗ ${o.filter(k => SOFF_M[k]).join(",")} sinyal süzgecini değiştirir: tek başına koşulmalı (--sen=${o.find(k => SOFF_M[k])})`); process.exit(2); } }
const FROM = ARGS.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || (ARGS.includes("12ay") ? new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10) : "2026-06-16");   // segment başına 4 nokta → günde 13 kontrol

console.log(`Veri çekiliyor…`);
const D = {}, W = {};
const HB = {}, HR = {};   // --saatlik: hisse → (gün → saatlik mumlar)
// --cache=dosya: veriyi bir kez çek, diske yaz; sonraki koşular oradan okur (paralel sadeleştirme testi Yahoo'yu yormasın)
const { existsSync, readFileSync, writeFileSync } = await import("node:fs");
// 🧬 HAYATTA KALMA YANLILIĞI (2026-12-06): varsayılan evren GEÇMİŞE GÖRE (--evren=pit): her hafta, o günkü veriyle 607 hisseden
// "20 gün ort. işlem hacmi (TL) ilk 200, fon krizi hariç" — canlıdaki haftalık evren kuralının aynısı. Bugünkü listeyle (symbols.json) geçmişi
// test etmek, sonradan yükselip listeye giren hisseleri geçmişe taşır. Eski davranış: --evren=sabit.
const EVREN = (ARGS.find(a => a.startsWith("--evren=")) || "--evren=pit").slice(8), SYM0 = syms.slice();
const EX = new Set([...EXCL.list.filter(x => !EXCL.istisna.includes(x)), ...(EXCL.kalici || [])]);
const POOL = EVREN === "pit" ? ALLS.filter(s => !EX.has(s) && !/^(XU|ALTIN$|OPT)/.test(s)) : SYM0;
const pool8 = async (xs, f) => { for (let b = 0; b < xs.length; b += 8) await Promise.all(xs.slice(b, b + 8).map(f)); };
if (CACHE && existsSync(CACHE)) { const c = JSON.parse(readFileSync(CACHE, "utf8")); Object.assign(D, c.D); Object.assign(W, c.W); Object.assign(HR, c.HR || {}); }
else {
  await pool8(POOL, async s => { D[s] = await fetchDaily(s).catch(() => []); });
}
const IDX0 = CACHE && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")).IDX : await fetchDaily("XU100");
const UNI = new Map();   // hafta başı günü → o haftanın evreni
{ const dd = IDX0.map(x => istDay(x.ts)).filter(d => d >= FROM); let wk = null, cur = SYM0;
  for (const day of dd) { const k = new Date(Date.parse(day) - ((new Date(day).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    if (k !== wk) { wk = k; if (EVREN === "pit") { const V = []; for (const s of POOL) { const a = D[s] || []; let j = -1; for (let q = a.length - 1; q >= 0; q--) if (istDay(a[q].ts) < day) { j = q; break; } if (j < 25) continue; let t = 0; for (let i = j - 19; i <= j; i++) t += a[i].close * (a[i].volume || 0); V.push([s, t / 20]); }
        cur = V.sort((a, b) => b[1] - a[1]).slice(0, 200).map(x => x[0]); } }
    UNI.set(day, cur); } }
const EVER = [...new Set([...UNI.values()].flat())];
if (!(CACHE && existsSync(CACHE))) {
  await pool8(EVER, async s => { W[s] = await fetchWeekly(s).catch(() => []); if (HOURLY) HR[s] = await fetchHourly(s).catch(() => []); });
  for (const s of Object.keys(D)) if (!EVER.includes(s)) delete D[s];   // hiç evrene girmeyen hisse gereksiz
  if (CACHE) writeFileSync(CACHE, JSON.stringify({ D, W, HR, IDX: IDX0 }));
}
console.log(`Evren: ${EVREN === "pit" ? `geçmişe göre (her hafta hacim ilk 200, ${POOL.length} hisseden) · dönem boyunca ${EVER.length} farklı hisse` : `sabit (bugünkü liste, ${SYM0.length})`}`);
if (HOURLY) for (const s of EVER) { const m = new Map(); for (const h of HR[s] || []) { const d = istDay(h.ts); (m.get(d) || m.set(d, []).get(d)).push(h); } HB[s] = m; }
if (HOURLY) console.log(`Saatlik veri: ${Object.values(HB).filter(m => m.size).length}/${EVER.length} hisse`);
const IDX = IDX0;
const BITIS = (ARGS.find(a => a.startsWith("--bitis=")) || "").slice(8);   /* kapalı dönem (deney): ana ölçüm bu tarihte biter */
const days = IDX.map(x => istDay(x.ts)).filter(d => d >= FROM && (!BITIS || d <= BITIS));
/* ⏱ GÜN İÇİ GİRİŞ (2026-12-07, kullanıcı: "gün içinde de alsın"): canlı bot seansta her taramada yarım günlük mumla giriyor; simülatör eskiden
   yalnız kapanışta sinyal veriyordu (Codex P0). --gunici: günde 3 noktada (2., 4., 6. saatlik mumdan sonra) o anki yarım günlük mum saatlik
   veriden kurulur, sinyal CANLI kodla yeniden hesaplanır, giriş o anın fiyatından. Adım = 41 adımlı yolda o saatin yeri (9 saatlik gün). */
const GUNICI = ARGS.includes("--gunici") && ARGS.includes("--saatlik"), CP = [[1, 8], [3, 17], [5, 26]];
if (days.length < 5) { console.log("Yeterli gün yok."); process.exit(1); }
const upto = (a, day) => { let j = -1; for (let k = (a || []).length - 1; k >= 0; k--) if (istDay(a[k].ts) <= day) { j = k; break; } return j; };
const bar = (s, day) => { const a = D[s] || [], j = upto(a, day); return j < 0 ? null : (istDay(a[j].ts) === day ? a[j] : { open: a[j].close, high: a[j].close, low: a[j].close, close: a[j].close }); };   // o gün işlem yoksa düz

// --- 1) Her günün sinyalleri (bir kez; tüm senaryolar aynı sinyalleri kullanır) ---
const SUZ = new Set((ARGS.find(a => a.startsWith("--sen=")) || "").slice(6).split(",").flatMap(k => OS.SUZ_SEN[k] || [])); let _p52Ay = null, _p52 = [];   /* #309: istenen senaryonun günlük etiketleri */
console.log(`Sinyaller yeniden üretiliyor: ${days.length} işlem günü (${days[0]} → ${days.at(-1)})…`);
async function buildDays(opts) {
const DAY = {}; let _mpWk = null, _mpSet = new Set(), _mpDay = [];   /* 📊 #299 model portföy (aylık Stage-2) haftalık üyeliği: Pazartesi 08:00 gibi ÖNCEKİ günün verisiyle */
const ONAYN = { al: 0, degil: 0, yok: 0 }, ONLY0 = (ARGS.find(a => a.startsWith("--sen=")) || "").slice(6).split(",");   /* ⏱ canlı onay15'in simülatör karşılığı: 15 dk geçmişi yok → saatlik karar; yalnız --saatlik ve kapanış taramasında, veri yoksa canlıdaki gibi süzgeç uygulanmaz */
for (const day of days) {
  { const u = UNI.get(day) || SYM0; syms.length = 0; syms.push(...u); }   // o haftanın evreni (scanAll ve kısa vade aynı listeyi kullanır)
  const io = { gecTut: true, opts: { ...opts, off: { ...OFF, ...SOFF() } },
    fetchDaily: async s => { const a = D[s] || [], j = upto(a, day); return j < 0 ? [] : a.slice(0, j + 1); },
    fetchWeekly: async s => { const a = D[s] || [], j = upto(a, day); return j < 0 ? [] : weeklyAsOf(W[s] || [], a, j); },
    intraToday: s => HB?.[s]?.get(day) || [],   /* ORB etiketi (kapanış: tüm gün saatlik) */
  };
  const ir = IDX.slice(0, upto(IDX, day) + 1), xuNow = ir.at(-1)?.close ?? null;
  const intra = [];
  if (GUNICI) for (const [h, k] of CP) {
    const ref = HB.XU100?.get(day) || Object.values(HB).find(m => m.get(day)?.length > h)?.get(day); if (!ref || ref.length <= h) continue;
    setSimNow(ref[h].ts + 3600e3);
    const io2 = { gecTut: true, opts: io.opts, fetchWeekly: io.fetchWeekly, intraToday: s => HB[s]?.get(day)?.slice(0, h + 1), fetchDaily: async s => { const a = D[s] || []; let j = upto(a, day); if (j >= 0 && istDay(a[j].ts) === day) j--; const P = j < 0 ? [] : a.slice(0, j + 1), hs = HB[s]?.get(day);
      if (!hs || hs.length <= h) return P; const q = hs.slice(0, h + 1); return [...P, { ts: q[0].ts, date: "", open: q[0].open, high: Math.max(...q.map(b => b.high)), low: Math.min(...q.map(b => b.low)), close: q.at(-1).close, volume: q.reduce((x, b) => x + (b.volume || 0), 0) }]; } };
    const s2 = await scanAll(io2); setSimNow(null);
    const m2 = marketContext(s2, ir.slice(0, -1), ir.at(-2)?.close ?? xuNow, OFF); intra.push({ k, son: ref[h].ts + 3600e3, signals: m2.signals, mc: m2 }); }
  const sig = await scanAll(io);
  const mc = marketContext(sig, ir, xuNow, OFF);
  const sd = {}; for (const s of syms) { const a = D[s] || [], j = upto(a, day); if (j >= 21) sd[s] = a.slice(j - 300 < 0 ? 0 : j - 300, j + 1); }   // 300 gün: 52h zirve/trend (≥261), Elliott (≥130), kısa trend (≥70) — eskiden 41 gündü → bu kurulumlar simülasyonda HİÇ oluşmuyordu
  { const t_ = Date.parse(day + "T12:00:00Z"), wk = new Date(t_ - ((new Date(t_).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    if (wk !== _mpWk) { _mpWk = wk; try { const M = buildModels(Object.fromEntries(Object.entries(sd).map(([k, a]) => [k, a.slice(0, -1)])), ir.slice(0, -1)); _mpSet = new Set((M.monthly || []).map(x => x.sym)); } catch { _mpSet = new Set(); } }
    for (const x of [mc.signals, ...intra.map(z => z.signals)]) for (const g of x) g.inMP = _mpSet.has(g.sym);  _mpDay = [..._mpSet]; }
  /* 🧭 #304 KES15 / STG2: önceki günün kapanışıyla (ileriye bakış yok) evrende kesitsel sıra (52H yakınlık + 12-1 momentum yüzdelik ortalaması, ilk %15) ve Stage-2 bağlamı */
  { const sma = (c, n, e) => { if (e < n) return null; let t = 0; for (let i = e - n; i < e; i++) t += c[i]; return t / n; }, F = [];
    for (const [k, a0] of Object.entries(sd)) { const a = a0.slice(0, -1), c = a.map(x => x.close), n = c.length; if (n < 253) continue;
      const p52 = c[n - 1] / Math.max(...a.slice(-252).map(x => x.high)), m121 = c[n - 22] / c[n - 253] - 1, s50 = sma(c, 50, n), s150 = sma(c, 150, n), s200 = sma(c, 200, n), s200o = sma(c, 200, n - 20);
      F.push({ k, p52, m121, st2: c[n - 1] > s50 && s50 > s150 && s150 > s200 && s200 > s200o }); }
    const pr = key => { const v = F.map(f => f[key]).sort((x, y) => x - y); return f => v.findIndex(x => x >= f[key]) / Math.max(1, v.length - 1); }, P1 = pr("p52"), P2 = pr("m121");
    const R = F.map(f => [f.k, (P1(f) + P2(f)) / 2]).sort((x, y) => y[1] - x[1]), KES = new Set(R.slice(0, Math.ceil(R.length * 0.15)).map(x => x[0])), ST2 = new Set(F.filter(f => f.st2).map(f => f.k));
    for (const x of [mc.signals, ...intra.map(z => z.signals)]) for (const g of x) { g.kes = KES.has(g.sym); g.st2 = ST2.has(g.sym); }
    /* 🧪 #309 süzgeç etiketleri: kesitsel sıralar ÖNCEKİ günün verisiyle; veto kapanış taramasında bugünün mumunu da görür (giriş kapanışta, olay ölçümüyle aynı), gün içi noktalarda görmez */
    if (HOURLY) for (const [L_, son, kap] of [[mc.signals, gunSonu(day), true], ...intra.map(z => [z.signals, z.son, false])]) for (const g of L_) if (g.signal === "AL" || (g.signal === "SAT" && VIOPSET.has(g.sym) && (g.confidence || 0) >= 80)) { const a = sd[g.sym] || [], f = gunIciKarar(HR[g.sym], kap ? a : a.slice(0, -1), son); if (kap && g.signal === "AL") ONAYN[f == null ? "yok" : f === "AL" ? "al" : "degil"]++; g.k15 = f ?? undefined; }
    if (SUZ.size) { const pm = new Map(F.map(f => [f.k, f.p52])), K52 = SUZ.has("k52") ? OS.ustDilim(F, "p52", OS.P309.KES) : null;
      if (SUZ.has("p52") && _p52Ay !== day.slice(0, 7)) { _p52Ay = day.slice(0, 7); _p52 = [...F].sort((x, y) => y.p52 - x.p52).slice(0, OS.P309.SEPET).map(f => f.k); }
      const GS = SUZ.has("sek3") ? OS.gucluSektor(F.map(f => { const a = sd[f.k], n = a.length - 1; return [f.k, n > 64 ? a[n - 1].close / a[n - 64].close - 1 : NaN]; }), SEKOF) : null;
      for (const [L_, kap] of [[mc.signals, true], ...intra.map(z => [z.signals, false])]) for (const g of L_) { if (g.signal !== "AL") continue; const a = sd[g.sym] || [], once = a.slice(0, -1); g.suz = {};
        if (K52) g.suz.k52 = K52.has(g.sym); if (SUZ.has("veto")) g.suz.veto = !OS.vetoVar(kap ? a : once); if (SUZ.has("sok")) g.suz.sok = !OS.sokVar(kap ? a : once); if (GS) g.suz.sek3 = GS.has(SEKOF(g.sym)); if (SUZ.has("sade")) g.suz.sade = OS.sadeGiris(pm.get(g.sym) ?? 0, once); } } }
  DAY[day] = { mp: _mpDay, p52: _p52, intra, short: shortCore(sd, ir.slice(-2)), signals: mc.signals, mc, xuNow, nAL: sig.filter(s => s.signal === "AL" && !s.gec).length, nSAT: sig.filter(s => s.signal === "SAT").length };
}
if (HOURLY) { const t = ONAYN.al + ONAYN.degil + ONAYN.yok; console.log(`⏱ Hisse Tara onayı (saatlik vekil): kapanış AL satırı ${t} · onaylı ${ONAYN.al} · onaysız ${ONAYN.degil} · saatlik veri yok ${ONAYN.yok}`); if (ONLY0.some(x => /^ONAY/.test(x)) && (!t || ONAYN.yok > t * 0.2)) { console.error("✗ ONAY ölçülemedi: saatlik veri eksik (" + ONAYN.yok + "/" + t + ")"); process.exit(1); } }
// genişlik patlaması: AL oranı ≤%10'dan 10 gün içinde ≥%40'a → 20 gün düşüş rejimini kaldır (DENEY)
let on = -1; days.forEach((d, i) => { const b = DAY[d].mc.breadth; if (b >= 0.4 && days.slice(Math.max(0, i - 10), i).some(x => DAY[x].mc.breadth <= 0.1)) on = i; DAY[d].thrust = on >= 0 && i - on < 20; });
return DAY;
}
const DAY = await buildDays({}), DAYM = {};   /* kurulum modu (TOBO) yalnız istenen senaryoda kurulur */
{ const SM = { J: ["tobo", { tobo: true }] }, L = (process.argv.find(a => a.startsWith("--sen=")) || "").slice(6).split(",").filter(Boolean);
  for (const [c, [m, o]] of Object.entries(SM)) if (!process.argv.includes("--ozet") && (L.length ? L.includes(c) : c === "J") && !DAYM[m]) DAYM[m] = await buildDays(o); }
// 🔔 YENİ AL ÖLÇÜMÜ (2026-12-08, kullanıcı "önce ölç"): bot "Yeni AL" kuralı (AL, güven ≥ 65) kapanışta · seviye lv (stop min(2 ATR, %8), hedef 2×) · 10 gün
// gruplar: tekrar (önceki gün de AL) / ilk gün × düşüş rejimi (XU100 < MA200) / değil · 3 dönem · plasebo: aynı günlerde rastgele hisse, aynı seviye kuralı (1000 tekrar)
if (ARGS.includes("--alolc")) {
  const lvl = s => { const p = s.price, d = Math.min(s.atr > 0 ? 2 * s.atr : p * 0.03, p * 0.08); return { st: p - d, tg: p + 2 * d, d }; };
  const out = (sym, day, p, l) => { const a = D[sym] || []; let j = upto(a, day); if (j < 0) return null; const A = a.slice(j + 1, j + 11); if (A.length < 3) return null;
    for (const b of A) { if (b.low <= l.st) return -1; if (b.high >= l.tg) return 2; } return (A.at(-1).close - p) / l.d; };
  /* Codex 2026-12-08: (1) plasebo TOHUMLU (aynı koşu aynı sonuç) · (2) düşüş rejimi ayrı DÖNEMLERE bölünür (tek dönem = tek olay) · (3) kayma yalnız BİLGİ sütunu (%0,2 gidiş-dönüş varsayımı, karar etkisiz; komisyon yok) */
  let _sd = 20261208; const rnd = () => { _sd = (_sd + 0x6D2B79F5) | 0; let t = Math.imul(_sd ^ (_sd >>> 15), 1 | _sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const KAY = 0.002, EP = {}; { let e = 0, was = false; for (const day of days) { const b = !!DAY[day]?.mc?.bearRegime; if (b && !was) e++; if (b) EP[day] = e; was = b; } }
  const rows = []; let prev = new Set();
  for (const day of days) { const X = DAY[day]; if (!X) continue; const al = X.signals.filter(s => s.signal === "AL" && !s.gec && (s.confidence || 0) >= 65 && s.price > 0), pool = X.signals.filter(s => !s.gec && s.price > 0);
    const pr = pool.map(q => out(q.sym, day, q.price, lvl(q))).filter(r => r != null);   /* plasebo havuzu: o günün tüm hisselerinin sonucu bir kez */
    for (const s of al) { const r = out(s.sym, day, s.price, lvl(s)); if (r != null) { const l = lvl(s); rows.push({ day, rep: prev.has(s.sym), bear: !!X.mc.bearRegime, ep: EP[day], r, k: KAY * s.price / l.d, pool: pr }); } }
    prev = new Set(al.map(s => s.sym)); }
  const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), T = [...new Set(rows.map(r => r.day))].sort(), cut = [T[Math.floor(T.length / 3)], T[Math.floor(2 * T.length / 3)]];
  const plac = L => { const m = mean(L.map(x => x.r)); let below = 0; const N = 1000;
    for (let k = 0; k < N; k++) { let t = 0, n = 0; for (const x of L) { if (!x.pool.length) continue; t += x.pool[Math.floor(rnd() * x.pool.length)]; n++; } if (n && t / n < m) below++; } return below / N * 100; };
  const rep = (ad, L) => { if (!L.length) return console.log(`  ${ad.padEnd(26)} n0`); const d = [0, 1, 2].map(k => L.filter(x => (k === 0 ? x.day < cut[0] : k === 1 ? x.day >= cut[0] && x.day < cut[1] : x.day >= cut[1])).map(x => x.r));
    console.log(`  ${ad.padEnd(26)} n${String(L.length).padStart(5)} · isabet %${(L.filter(x => x.r > 0).length / L.length * 100).toFixed(0).padStart(3)} · stop %${(L.filter(x => x.r === -1).length / L.length * 100).toFixed(0).padStart(3)} · ort. R ${mean(L.map(x => x.r)).toFixed(2).padStart(6)} (kayma ile ${mean(L.map(x => x.r - (x.k || 0))).toFixed(2)}) · dönemler ${d.map(a => a.length ? mean(a).toFixed(2) : "–").join(" / ")} · plasebo ${plac(L).toFixed(0)}. yüzdelik`); };
  console.log(`\nYENİ AL ÖLÇÜMÜ · ${days[0]} → ${days.at(-1)} · AL güven ≥ 65, kapanış · stop min(2 ATR, %8) · hedef 2× · 10 gün · dönem sınırları ${cut.join(", ")}`);
  rep("hepsi", rows); rep("ilk gün (yeni)", rows.filter(x => !x.rep)); rep("tekrar (dün de AL)", rows.filter(x => x.rep));
  rep("düşüş rejimi", rows.filter(x => x.bear)); rep("yükseliş rejimi", rows.filter(x => !x.bear));
  rep("ilk gün · düşüş", rows.filter(x => !x.rep && x.bear)); rep("ilk gün · yükseliş", rows.filter(x => !x.rep && !x.bear));
  rep("tekrar · düşüş", rows.filter(x => x.rep && x.bear)); rep("tekrar · yükseliş", rows.filter(x => x.rep && !x.bear));
  const epRep = L => { const E = [...new Set(L.filter(x => x.ep).map(x => x.ep))]; console.log(`  düşüş rejimi ${E.length} ayrı dönem:`); for (const e of E) { const M = L.filter(x => x.ep === e), ds = Object.keys(EP).filter(d => EP[d] === e); rep(`  ${ds[0]} → ${ds.at(-1)}`, M); } };
  epRep(rows);
  /* ⚡ KISA VADE AL (bildirim-olc, 2026-12-08): canlıdaki kvList seviyeleri (stop min(1 ATR, %5), hedef min(1,5 ATR, %7,5)), 3 gün */
  const outK = (sym, day, e, s0, t0, h) => { const a = D[sym] || []; let j = upto(a, day); if (j < 0) return null; const A = a.slice(j + 1, j + 1 + h); if (!A.length) return null;
    for (const b of A) { if (b.low <= s0) return -1; if (b.high >= t0) return (t0 - e) / (e - s0); } return (A.at(-1).close - e) / (e - s0); };
  const kv = []; for (const day of days) { const X = DAY[day]; if (!X?.short) continue; let L = []; try { L = kvList(X.short, true); } catch {} const pr = X.signals.filter(q => !q.gec && q.price > 0).map(q => outK(q.sym, day, q.price, q.price * 0.95, q.price * 1.075, 3)).filter(r => r != null);
    for (const r of L) { const v = outK(r.sym, day, r.c, r.stop, r.tgt, 3); if (v != null) kv.push({ day, bear: !!X.mc.bearRegime, ep: EP[day], r: v, k: KAY * r.c / Math.max(1e-9, r.c - r.stop), pool: pr }); } }
  console.log(`\nKISA VADE AL · stop min(1 ATR, %5) · hedef min(1,5 ATR, %7,5) · 3 gün`); rep("hepsi", kv); rep("düşüş rejimi", kv.filter(x => x.bear)); rep("yükseliş rejimi", kv.filter(x => !x.bear)); epRep(kv);
  process.exit(0);
}
function SOFF() { const o = (process.argv.find(a => a.startsWith("--sen=")) || "").slice(6).split(",").filter(Boolean); return Object.assign({}, ...o.map(k => SOFF_M[k] || {})); }   /* senaryonun sinyal süzgeci (GG0/GG70): yalnız o senaryonun kendi koşusunda */
const L = DAY[days.at(-1)];
console.log(`Doğrulama (son gün ${days.at(-1)}): ${L.nAL + L.nSAT} sinyal (${L.nAL} AL, ${L.nSAT} SAT) · XU100 ${L.xuNow} vs MA200 ${L.mc.xuMA200?.toFixed(0)} · genişlik %${Math.round(L.mc.breadth * 100)} · risk ölçeği ${L.mc.volScale} — canlı taramayla aynı olmalı`);

// --- 2) Senaryolar ---
/* #256 budandı (ölçümde ✗, sonuçlar bot/kural-defteri.json'da): TICK, ESB, ESB2, Z52, E200A, E200B, MOMK */
const SCEN = [   // B = canlı varsayılan (2026-11-22: düşüşte dip + zayıflama çıkışı). Yeni fikir İKİ yolda da B'yi geçmeli.
  ["B", "BUGÜNKÜ KOD (taban: dip + zayıflama çıkışı)", true, {}],
  ["SC", "ABD #5: SAT sinyali çıkışı yalnız kapanışta", true, { sigClose: true }],
  ["RC", "ABD #2: aday puanında RS ±30 tavan + bölünmeli hisse aday değil", true, { rsCap: true, caSkip: true }],
  ["CA", "ABD #2: yalnız bölünmeli hisse aday değil", true, { caSkip: true }],
  ["BE1", "ABD #6: başabaş +1R'de (2 ATR) · canlı +0,5R (#334)", true, { beR: 1 }],
  ["BE0", "ABD #6: başabaş YOK", true, { beR: 99 }],
  ["BE15", "#333: başabaş +1,5R'de (3 ATR) · canlı +0,5R (#334)", true, { beR: 1.5 }],
  ["BE05", "#334 canlı: başabaş +0,5R'de (1 ATR) — B ile aynı", true, { beR: 0.5 }],
  ["BE2P", "Bayrak kanıtı: başabaş eski +%2 (B +0,5R taşır, #334)", true, { beR: null }],
  ["RR3", "Stockton: yalnız R:R ≥ 3", true, { minRR: 3 }],
  ["CD5", "Tendler: stoptan sonra 5 gün aynı hisse yok", true, { slCool: 5 }],
  ["LH", "Tendler: 3 ardışık zarar → yarım risk", true, { lossHalf: true }],
  ["ST", "Supertrend aşağı dönüşü: yeni AL yok + elde tutulandan kapanışta çık (Gemini)", true, { stAvoid: true }],
  ["SKER", "Aday sırası: güven/upside yerine verimlilik oranı (er) + kırılım + RS (Gemini SKOR_ER)", true, { scoreEr: true }],
  ["KP", "Yeni giriş yalnız kapanışta (gün içi giriş yok)", true, { entryClose: true }],
  ["BD", "Boşluk dolumu: −%2…−%9,5 aşağı açılan yükselen likit hisse, açılışta al, kapanışta sat (en çok 3)", true, { bosluk: { esik: 2, max: 3 } }],
  ["BDY", "Boşluk dolumu: −%2…, yalnız gün sonu çıkışı (gün içi stop/başabaş yok; hisse ölçümüyle aynı), en çok 3", true, { bosluk: { esik: 2, max: 3, yalin: 1 } }],
  ["GG0", "Geç giriş süzgeci (RSI ≥ 63) kapalı", true, {}],
  ["GG70", "Geç giriş eşiği RSI ≥ 70", true, {}],
  ["SOG0", "Soğuma kapalı (son 10 işlemi zararlı kurulum 30 gün durmaz)", true, { coolOff: true }],
  ["KH", "#340 A: hedef = kurulumun R katı (kart hedefi), stop 2 ATR", true, { kartHedef: true }],
  ["YH", "#340 B: hedef = en yakın direnç, kazanç/risk ≥ 3 (2 ATR stopa göre); motor R:R süzgeci yerine", true, { minRR: 0, yapisal: 3 }],
  ["YH15", "#340 B: aynı, eşik 1,5", true, { minRR: 0, yapisal: 1.5 }],
  ["RR2", "R:R eşiği 2 (canlı 1,5)", true, { minRR: 2 }],
  ["RR0", "R:R eşiği yok (RR3 ikinci ölçüm)", true, { minRR: 0 }],
  ["BMN", "Düşüş rejiminde kurulum kısıtı yok (yalnız 2 poz, yarım risk)", true, { savYok: false, bearMode: "none", buzYok: false }],
  ["AC", "Soğuma kapalı + R:R 2", true, { coolOff: true, minRR: 2 }],
  ["FK", "Faiz kapısı: beklenen kazanç 7 günlük nakit faizini geçmiyorsa girilmez", true, { faizKapi: { gun: 7 } }],
  ["FTB", "#333 taban + TARİHSEL TCMB faizi (FTK'nın kıyas tabanı)", true, { faizTarih: true }],
  ["FTK", "#333 faiz kapısı + TARİHSEL TCMB faizi (FTB ile kıyasla; #256 geçersiz ölçümün yenisi)", true, { faizKapi: { gun: 7 }, faizTarih: true }],
  ["FKAC", "Faiz kapısı + soğuma kapalı + R:R 2", true, { faizKapi: { gun: 7 }, coolOff: true, minRR: 2 }],
  ["SKER0", "SKER kapalı (ikinci ölçüm)", true, { scoreEr: false }],
  ["BDY5", "Boşluk dolumu: yalnız gün sonu çıkışı, en çok 5, yarım risk", true, { bosluk: { esik: 2, max: 5, risk: 0.5, yalin: 1 } }],
  ["BD3", "Boşluk dolumu: yalnız −%3 ve daha sert açılış (en çok 3)", true, { bosluk: { esik: 3, max: 3 } }],
  ["BD5", "Boşluk dolumu: −%2…, en çok 5 pozisyon, yarım risk", true, { bosluk: { esik: 2, max: 5, risk: 0.5 } }],
  ["LG", "Limit giriş: ilk AL fiyatı, ~3 iş günü geçerli (2026-12-11 ABD limitOf)", true, { limitIlk: { atr: 0, gun: 4 } }],
  ["LGA", "Limit giriş: ilk AL − 0,5 ATR, ~3 iş günü", true, { limitIlk: { atr: 0.5, gun: 4 } }],
  ["LG1", "Limit giriş: ilk AL fiyatı, yalnız ertesi gün", true, { limitIlk: { atr: 0, gun: 1 } }],
  ["LG7", "Limit giriş: ilk AL fiyatı, ~5 iş günü", true, { limitIlk: { atr: 0, gun: 7 } }],
  ["ORB", "Gün içi giriş yalnız açılış aralığı (ilk saat) kırılımında", true, { orbReq: true }],
  ["TTM", "Gün içi giriş yalnız TTM sıkışma/çıkışta", true, { ttmReq: true }],
  ["OT", "Gün içi giriş ORB VE TTM", true, { orbReq: true, ttmReq: true }],
  ["ORBG", "Gün içi giriş açık, yalnız açılış aralığı kırılımında (KP kapalı)", true, { entryClose: false, orbReq: true }],
  ["TTMG", "Gün içi giriş açık, yalnız TTM sıkışma/çıkışta (KP kapalı)", true, { entryClose: false, ttmReq: true }],
  ["XRR", "RR3 KAPALI (değer ölçümü: R:R süzgeci olmasa)", true, { minRR: 0 }],
  ["XSK", "SKER KAPALI (değer ölçümü: eski puan sıralaması)", true, { scoreEr: false }],
  ["UZ5", "Uzama: MA20'den %5'ten uzak AL'e girme (dip muaf)", true, { maxExt: 5 }],
  ["UZ8", "Uzama: MA20'den %8'den uzak AL'e girme (dip muaf)", true, { maxExt: 8 }],
  ["BP10", "Sosnoff: tek pozisyon ≤ %10 (taban %30)", true, { maxCost: 0.10 }],
  ["F", "düşüş rejiminde HİÇ alım yok", true, { savYok: false, bearMode: "none" }],
  ["G", "düşüş rejiminde yalnız LİDER (RS≥5, MA50 üstü)", true, { savYok: false, bearMode: "leader" }],
  ["H", "+ başarısız kırılım çıkışı (3 gün içinde girişin %1 altı)", true, { failExit: true }],
  ["I", "zayıflama çıkışı KAPALI (2026-11-22 öncesi kod)", true, { weakExit: false }],
  ["J", "+ TOBO kurulumu", true, {}, "tobo"],
  /* 🧱🌊 2026-12-12 (kullanıcı "hepsini önerdiğin sırayla yap … ölç ve ekle", ONERILER-KIRILIM-SWING.md): kurulum + süzgeç + çıkış deneyleri, parametreler baştan sabit */
  ["DPN", "Dip kurulumu yalnız XU100 panikteyken (60 g zirvesinden ≥ %20 aşağı)", true, { dipPanik: true }],
  ["KEL", "Çeyrek Kelly (kurulum p, b; yalnız küçültür, f* ≤ 0 → giriş yok)", true, { kelly: 1 }],
  ["KEL2", "Çeyrek Kelly, tavan 2× taban risk (kanıtlı kuruluma büyütür)", true, { kelly: 2 }],
  ["HMK", "XU100 HMM çalkantıdayken savunma (qtmath prompt'u)", true, { savYok: false, hmm: "savunma" }],
  ["HMD", "Dip kurulumu yalnız XU100 HMM çalkantıdayken", true, { hmm: "dip" }],
  ["GEC0", "Geç giriş AL'i Eagle'da da yok (eski davranış)", true, { gecAl: false }],
  ["GARCH", "GARCH(1,1) oynaklık boyutlama (hedef σ %3, çarpan 0,5–1,5)", true, { garch: 0.03 }],
  ["GARCH0", "GARCH kapalı (canlı bayrak kanıtı: B garch taşır)", true, { garch: 0 }],
  ["KP0", "Bayrak kanıtı: gün içi giriş geri (entryClose kapalı)", true, { entryClose: false }],
  ["SOG1", "Bayrak kanıtı: soğuma geri (coolOff kapalı)", true, { coolOff: false }],
  ["HEP0", "Bayrak kanıtı: tüm trade bayrakları kapalı (minRR, SKER, KP, soğuma kaldırma, geç giriş, sektör sıralaması)", true, { minRR: 0, scoreEr: false, entryClose: false, coolOff: false, gecAl: false, sekPri: 0 }],
  ["GEC", "Geç giriş (RSI ≥ 63) AL'i yalnız Eagle alır", true, { gecAl: true }],
  /* 🧪 #304 (kullanıcı 2026-12-14 "1 hariç diğerlerine katılıyorum … hisse tarafında en iyi al sonuçlarını verirken sadeleştirmek"): denetim değerlendirmesi deney paketi */
  ["PYR1", "Piramit eklemesi ≤ ilk lot (1×)", true, { pyrCap: 1 }],
  ["KES15", "Dip olmayan AL yalnız kesitsel ilk %15 (52H yakınlık + 12-1 momentum, önceki gün)", true, { kesTop: 0.15 }],
  ["STG2", "Dip olmayan AL yalnız Stage-2 bağlamında (önceki gün)", true, { stg2: true }],
  /* 🧪 #309 (kullanıcı 2026-12-15 "Hepsini kur"): ölçüm paketi; süzgeçler aday siler, parametreler baştan sabit (bot/olcum-suz.mjs P309) */
  ["VTEM", "VİOP: teminat kapanışı %50 yerine %90 (kendi stopu çalışsın)", true, { viopTem: 0.9 }],
  ["VTEM0", "Bayrak kanıtı: VİOP teminat kapanışı %50 (B viopTem 0,9 taşır, #318)", true, { viopTem: 0.5 }],
  ["VRSI", "VİOP: RSI ≥ 63 iken kontrat açılmaz (hisse aynı)", true, { viopRsi: 63 }],
  ["VVADE", "VİOP: vadeye < 15 gün kala sonraki ayın kontratı", true, { viopVade: 15 }],
  ["VHEP", "VİOP: VTEM + VRSI + VVADE birlikte", true, { viopTem: 0.9, viopRsi: 63, viopVade: 15 }],
  ["STG0", "Stage-2 süzgeci kapalı (2026-12-18'den beri B ile aynı, #319; ölçüm: STG2)", true, { stg2: false }],
  ["KES52", "Dip olmayan AL yalnız 52H yakınlıkta kesitsel ilk %15 (momentum yok)", true, { suz: "k52" }],
  ["P52", "Aylık 52H sepeti: ayın en yakın 10 hissesi sinyalsiz aday (en çok 3 poz, stop 2 ATR, hedef 2R)", true, { mpBuy: 3, mpL: "p52" }],
  ["VETO", "Son 5 günde satılan boşluk ya da açılan tavan kilidi → giriş yok (dip dahil)", true, { suz: "veto", suzDip: true }],
  ["SOK", "Son 10 günde hacimli sert düşüş (≥ 3× hacim, ≤ −%5) → dip olmayan AL yok (ABD süzgeci)", true, { suz: "sok" }],
  ["FREN1", "Günlük zarar freni %1 (canlı bayrak #332)", true, { gunFren: 0.01 }],
  ["FREN2", "Bayrak kanıtı: günlük zarar freni %2 (B %1 taşır, #332)", true, { gunFren: 0.02 }],
  ["FREN3", "Günlük zarar freni %3 (eski canlı değer)", true, { gunFren: 0.03 }],
  ["VKISA", "VİOP kısa açık (canlı bayrak #319)", true, { viopKisa: true }],
  ["VKISA0", "Bayrak kanıtı: VİOP yalnız uzun (B viopKisa taşır, #319)", true, { viopKisa: false }],
  ["SAVYOK", "Savunma yok (canlı bayrak #317: yalnız dip, 2 poz, yarım risk ve VİOP yasağı kalktı)", true, { savYok: true }],
  ["SAVVAR", "Bayrak kanıtı: savunma açık (B savYok taşır, #317)", true, { savYok: false }],
  ["ONAY", "Günlük AL yalnız Hisse Tara kararı da AL ise (saatlik vekil; dip dahil, #315'teki ONAY60)", true, { onay15: true }],
  ["ONAY0", "Bayrak kanıtı: Hisse Tara onayı kapalı (B onay15 taşır, #316)", true, { onay15: false }],
  ["SOKD", "Hacimli sert düşüş süzgeci dip AL'de de geçerli", true, { suz: "sok", suzDip: true }],
  ["SEKR", "Dip olmayan AL yalnız 3 ayın en güçlü 3 sektöründe (sektörü bilinen hisseler)", true, { suz: "sek3" }],
  ["SADE", "Sade giriş: 52H ≥ %95 ya da retest onayı; dip yalnız XU100 panikteyken", true, { suz: "sade", dipPanik: true }],
  ["CAL12", "Kurulum önseli 2017–2024 yıllarından, sabit (yalnız 12 ay koşusu)", true, { calSabit: true }],
  ["POS8", "En çok 8 pozisyon (taban 5; savunmada 2 + 3)", true, { posAdd: 3 }],
  ["POS12", "En çok 12 pozisyon (taban 5; savunmada 2 + 7)", true, { posAdd: 7 }],
  ["ABL0", "Sadeleştirme: işlem değiştirmeyen puan eklemeleri kapalı (SEK + SKER)", true, { sekPri: 0, scoreEr: false }],
  ["ABL1", "Sadeleştirme karşıtı: tüm puan eklemeleri açık (SEK + SKER + MPT 20 + RSI63 önceliği)", true, { sekPri: 20, scoreEr: true, mpPri: 20, rsiPri: 63 }],
  ["MPB", "Model portföy işlem alır: haftanın aylık model üyesi sinyal yokken de aday (kurulum model, stop 2 ATR, hedef 2R, en çok 2 poz; rejim kapısı geçerli)", true, { mpBuy: 2 }],
  ["MPT", "Model portföy → Eagle Trader: haftanın aylık model portföyü (Stage-2) üyesi aday +20 puan (sinyal silmez)", true, { mpPri: 20 }],
  ["MPT2", "Model portföy güçlü öncelik: üye aday +100 puan (önce o alınır)", true, { mpPri: 100 }],
  ["SEK", "Sektör yumuşak sıralama: güçlü sektördeki aday +20 puan (ABD edge, sinyal silmez)", true, { sekPri: 20 }],
  ["SEK0", "SEK kapalı (canlı bayrak kanıtı: B sekPri=20 taşır → SEK0 tabanın altında kalırsa SEK katkı veriyor)", true, { sekPri: 0 }],
  ["CAL", "Kurulum önseli geçmiş yıllardan (yalnız --yillik; ABD calib)", true, { cal: true }],
  ["WFK", "Walk-forward kurulum seçimi: son 3 yılın ≥ 2'sinde kaybettiren kurulum o yıl kapalı (yalnız --yillik; ABD setuplive)", true, { wfk: true }],
  ["META", "Meta-etiket: geçmiş yıllarla eğitilmiş lojistik model aday sırasına 0–100 puan (yalnız --yillik; ABD metalabel)", true, { meta: true }],
  ["RSI63", "Motor AL + RSI ≥ 63 adayı öne (9 yıl ✓ 60g)", true, { rsiPri: 63 }],
  ["DK", "DPN + KAD8 birlikte", true, { dipPanik: true, kad: "e8" }],
  ["KAD8", "Kademeli %25 (+%5,5, stop girişe) + %25 (+%12), kalan EMA8 kapanışında çıkar", true, { kad: "e8" }],
  ["K", "+ genişlik patlaması → savunmadan erken çıkış", true, { savYok: false }, "thrust"],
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
  // 2026-12-06 kullanıcı (fey-bot-3): başabaş, yarım satış istatistiği, ortalama R çarpanı, skor sadeleştirme, kart stopu, "bekle" uyarısı → ölçüm
  ["BC", "+ başabaş = giriş + maliyet", true, { beCost: true }],
  ["MS", "+ yarım satış birleşik istatistik (duraklatma + çarpan)", true, { mergeStats: true }],
  ["RR", "+ risk çarpanı ortalama R (birleşik istatistik)", true, { mergeStats: true, rmR: true }],
  ["NS", "skordan rr + upside çıkarıldı", true, { noRrUp: true }],
  ["KS", "kart stopu/hedefi (motor profili, ~1×ATR)", true, { stopCard: true }],
  ["WH", "+ motorun 'bekle' uyarısına limit emir (dip hariç)", true, { waitHint: true }],
  ["E", "+ BC + MS + RR + WH birlikte", true, { beCost: true, mergeStats: true, rmR: true, waitHint: true }],
];
const ONLY = (ARGS.find(a => a.startsWith("--sen=")) || "").slice(6).split(",").filter(Boolean);   // ör. --sen=B,L
/* 🧪 2026-12-13 (SEK ölçüm hatası): B canlı bayrakları (bot/bayraklar.json) taşır → bayrağı canlıdaki değeriyle açan senaryo B ile özdeştir, ölçüm değildir.
   Sessizce "✗ 0/10 yıl" yazmak yerine dur; canlı bayrak kapalı hâliyle ölçülür (ör. SEK0, HEP0). */
{ const LF = Object.fromEntries((JSON.parse((await import("node:fs")).readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")).acik || []).map(b => [b.bayrak, b.deger ?? true]));
  const ayni = SCEN.filter(([id, , , cfg]) => id !== "B" && ONLY.includes(id) && cfg && Object.keys(cfg).length && Object.entries(cfg).every(([k, v]) => (LF[k] ?? false) === v)).map(x => x[0]);
  if (ayni.length) { console.error(`✗ ${ayni.join(",")} canlı bayrakla aynı (bot/bayraklar.json) → B ile özdeş, ölçüm değil. Kapalı hâliyle ölçün (ör. SEK0).`); process.exit(1); } }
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
  return { ma20, volR: v20 > 0 ? (a[j].volume || 0) / v20 : 0, rs: ret60 - mc.idxRet60, ...SWA(a.slice(0, j + 1)) };   /* e8/e21: kademeli çıkış (KAD8) */
}
/* 🕳 BOŞLUK DOLUMU adayları (deney BD*, 2026-12-11 #206): o gün −%2…−%9,5 aşağı açılan, dünkü veriyle yükseliş eğilimli (kapanış > MA50, MA20 > MA50) ve likit (20 g ≥ 20 M₺) hisseler · açılış = simülatörün k=0 fiyatı (saatlik ilk mum), günlük açılışla %0,5 içinde (Yahoo açılış kusuru elenir) · ileriye bakmaz */
const GAPC = new Map();
function gapOf(day, N) { if (GAPC.has(day)) return GAPC.get(day); const out = [];
  for (const [s, a] of Object.entries(D)) { const j = upto(a, day); if (j < 61 || istDay(a[j].ts) !== day) continue; const b = a[j], p = a[j - 1]; if (!(p.close > 0 && b.open > 0) || b.open === p.close) continue;
    const g = (b.open / p.close - 1) * 100; if (g > -2 || g <= -9.5) continue;
    const w = a.slice(j - 50, j), ma50 = w.reduce((x, y) => x + y.close, 0) / 50, w20 = w.slice(-20), ma20 = w20.reduce((x, y) => x + y.close, 0) / 20, tl = w20.reduce((x, y) => x + y.close * (y.volume || 0), 0) / 20;
    if (tl < 20e6 || !(p.close > ma50 && ma20 > ma50)) continue; const px = ptPrice(s, day, b, 0, N); if (!(px > 0) || Math.abs(px / b.open - 1) > 0.005) continue;
    let atr = 0; for (let k = j - 14; k < j; k++) atr += Math.max(a[k].high - a[k].low, Math.abs(a[k].high - a[k - 1].close), Math.abs(a[k].low - a[k - 1].close));
    out.push({ sym: s, price: px, gap: +g.toFixed(2), atr: atr / 14, avgVol: w20.reduce((x, y) => x + (y.volume || 0), 0) / 20 }); }
  GAPC.set(day, out); return out; }
const realFetch = globalThis.fetch; let leaks = 0; const LEAKU = new Map();   /* sızan istekler (URL → adet): çıkışta stderr'e, deney.mjs hata metninde görünsün */
const leakRap = () => { if (leaks) process.stderr.write(`Ağ sızıntısı ${leaks} istek:\n` + [...LEAKU].slice(0, 20).map(([u, n]) => `  ${n}× ${u}`).join("\n") + "\n"); };
async function simulate(cfg, intraday, mode, GUN = days) {   /* GUN: --yillik için yıl dilimi */
  const DD = DAYM[mode] || DAY;
  globalThis.fetch = async u => { leaks++; const k = String(u?.url ?? u).replace(/([?&](?:token|key|apikey|access_token)=)[^&]*/gi, "$1…").slice(0, 200); LEAKU.set(k, (LEAKU.get(k) || 0) + 1); throw new Error("simülasyonda ağ KAPALI: " + u); };   // ikinci güvenlik katmanı
  const log = console.log; console.log = (...a) => { if (!String(a[0]).startsWith("[TG]")) log(...a); };
  const TA = new Map(), EA = new Map(); let GD = null;
  if (cfg.garch == null && LF_.garch) cfg = { ...cfg, garch: LF_.garch };   /* canlı bayrak garch açıkken B de taşır (#301); GARCH0 = kapalı hâli */
  if (cfg.garch) { const { garch11, garchCarpan } = await import("./risk-golge.mjs"), GM = new Map();   /* 🛡 GARCH boyut deneyi: o günden ÖNCEKİ 250 kapanışla σ, çarpan = hedef / σ ∈ [0,5 · 1,5] */
    cfg = { ...cfg, garchF: s => { const k = s + "|" + GD; if (!GM.has(k)) { const a = D[s] || [], j = upto(a, GD) - 1, c = j > 61 ? a.slice(Math.max(0, j - 250), j + 1).map(x => x.close) : null, r = c ? c.slice(1).map((v, i) => v / c[i] - 1) : null, g = r ? garch11(r) : null; GM.set(k, g ? garchCarpan(g.sigma, cfg.garch) : 1); } return GM.get(k); } }; }
  if (cfg.calSabit) { if (ARGS.includes("--yillik")) throw new Error("CAL12 yalnız 12 ay koşusunda (yıllıkta CAL: ileriye bakış yok)"); const { readdirSync } = await import("node:fs"), u = new URL("./deney-ci/", import.meta.url), f = readdirSync(u).filter(x => /^yillik-.*\.json$/.test(x)).sort((a, b) => a.slice(-18).localeCompare(b.slice(-18))).at(-1);
    cfg = { ...cfg, calPri: OS.calOnsel(JSON.parse(readFileSync(new URL(f, u), "utf8")), days[0].slice(0, 4)) }; process.stderr.write(`CAL12 önseli (${f}): ${JSON.stringify(cfg.calPri)}\n`); }
  const HN = { gun: 0, aday: 0, kalan: 0, acilan: 0, bos: 0, suz: 0, el: {} }; let hAc = false, hIlk = true; cfg = { ...cfg, huni: (w, n, t) => { if (!hAc) return; if (w === "=kalan") { HN.kalan += n; if (!n) HN.bos++; return; } if (hIlk) { HN.aday += t; hIlk = false; } if (n) HN.el[w] = (HN.el[w] || 0) + n; } };   /* 🔻 #309 aday hunisi: yalnız kapanış taraması */
  let st = { cash: START, start: START, pos: {}, trades: [], dayKey: null, dayStart: START, startDate: GUN[0], xuStart: null, equityLog: [], lastReportHour: -1, hourOpens: [], hourCloses: [], tgOffset: 0 };
  const N = intraday ? (HOURLY ? 41 : 1 + 3 * STEPS) : 1, bearDays = { n: 0 };
  try {
    for (const day of GUN) { GD = day;
      const { signals, mc, xuNow, thrust } = DD[day];
      const bear = mc.bearRegime && !(mode === "thrust" && thrust);
      if (bear) bearDays.n++;
      for (let k = 0; k < N; k++) {
        const last = k === N - 1;
        const IN = !last && GUNICI ? DD[day].intra?.find(x => x.k === k) : null;   /* gün içi giriş noktası */
        const sigs = last ? signals.map(s => ({ ...s })) : IN ? IN.signals.map(s => ({ ...s })) : [];
        /* gecAl kapalıyken runPaper geç giriş AL'ini scanMap'ten önce siler (run.mjs #245) → eldeki hisse fiyatsız kalıp currentPrice ağa çıkıyordu (GEC0 sızıntısı, 2026-12-13 #285): o sinyal yok sayılır, NÖTR fiyat satırı eklenir */
        for (const s of [...Object.keys(st.pos), ...Object.keys(st.pend || {}), ...Object.keys(st.ilkAL?.m || {}), ...Object.keys(st.fpos || {}) /* 2026-12-17: VİOP pozisyonu da her noktada fiyat alır */]) if (!sigs.some(x => x.sym === s && !(x.gec && !cfg.gecAl))) { const b = bar(s, day); if (b) sigs.push({ sym: s, signal: "NÖTR", confidence: 0, price: last ? b.close : ptPrice(s, day, b, k, N), ...(last ? held(s, day, mc) : {}) }); }
        /* 📊 MPB (#300): kapanışta model portföy üyesi, sinyali yoksa "MP" satırı (fiyat + 14g ATR + 20g hacim); trader cfg.mpBuy ile "model" kurulumu olarak aday yapar */
        if (cfg.suz) for (const s of sigs) if (s.signal === "AL" && (!s.dip || cfg.suzDip) && s.suz?.[cfg.suz] === false) { s.blackout = true; if (last) HN.suz++; }   /* #309: süzgeç dışı AL aday olmaz (trader blackout kapısı); eldeki pozisyon ve piramit kuralı aynı */
        if (cfg.mpBuy && last) for (const s of (cfg.mpL === "p52" ? DD[day].p52 : DD[day].mp) || []) { if (sigs.some(x => x.sym === s) || st.pos[s] || st.pend?.[s]) continue; const a = D[s] || [], j = upto(a, day); if (j < 21 || istDay(a[j].ts) !== day) continue;
          let tr = 0; for (let q = j - 13; q <= j; q++) tr += Math.max(a[q].high - a[q].low, Math.abs(a[q].high - a[q - 1].close), Math.abs(a[q].low - a[q - 1].close));
          sigs.push({ sym: s, signal: "MP", mpB: 1, inMP: true, confidence: 50, price: a[j].close, atr: +(tr / 14).toFixed(4), avgVol: Math.round(a.slice(j - 19, j + 1).reduce((x, b) => x + (b.volume || 0), 0) / 20), htf: "YUKARI", rr: 2, dip: 0 }); }
        hAc = last; hIlk = true; const once_ = last ? new Set(Object.keys(st.pos)) : null;
        st = await runPaper(sigs, xuNow, bear, { state: st, forceTrading: true, today: day, cfg, isClose: last }, { gap: k === 0 && N > 1 && cfg.bosluk ? gapOf(day, N) : null, breadth: (IN ? IN.mc : mc).breadth, volScale: (IN ? IN.mc : mc).volScale, xuPanik: (IN ? IN.mc : mc).xuPanik, xuHmm: (IN ? IN.mc : mc).xuHmm, short: last ? DD[day].short : null });
        if (last) { HN.gun++; HN.acilan += Object.keys(st.pos).filter(s => !once_.has(s)).length; }
        for (const t of st.trades) { const k = `${t.id}|${t.close}|${t.lot}|${t.reason}|${t.pnl}`; if (!TA.has(k)) TA.set(k, t); } for (const e of st.equityLog || []) EA.set(e.d, e);   /* canlı Eagle 300 işlem / 260 gün keser → simülasyon TAMAMINI biriktirir (2026-12-13: 9 yıllık koşuda yalnız son 300 işlem kalıyordu) */
      }
      st.hourOpens = []; st.hourCloses = [];
    }
  } finally { globalThis.fetch = realFetch; console.log = log; }
  if (TA.size > st.trades.length) st.trades = [...TA.values()].sort((a, b) => String(b.close).localeCompare(String(a.close)));
  if (EA.size > (st.equityLog || []).length) st.equityLog = [...EA.values()].sort((a, b) => String(a.d).localeCompare(String(b.d)));
  const lastDay = GUN.at(-1), eq = st.cash + Object.entries(st.pos).reduce((a, [s, p]) => a + p.lot * (bar(s, lastDay)?.close || p.last || p.entry), 0);
  return { st, eq, bearDays: bearDays.n, huni: HN };
}

// EĞİTİM/TEST (ABD botundan): ilk %60 günün getirisi / son %40 günün getirisi — yeni kural İKİSİNDE de tabanı geçmeli
const tt = st => { const e = st.equityLog || []; if (e.length < 10) return "?"; const k = Math.floor(e.length * 0.6); return `${((e[k].eq / START - 1) * 100).toFixed(2)}% / ${((e.at(-1).eq / e[k].eq - 1) * 100).toFixed(2)}%`; };
const xu0 = DAY[days[0]].xuNow, xu1 = L.xuNow, fmt = n => Math.round(n).toLocaleString("tr-TR");
/* 📅 --yillik (2026-12-12, kullanıcı "2017'den bugüne … test et"): her takvim yılı 500.000₺ ile SIFIRDAN. Uzun pencerede tek koşu yanıltır:
   sabit %39 nakit faizi 9 yıl bileşiklenip getiriyi yutar, şişen sermaye likidite sınırına (hacmin %5'i) takılıp işlem sayısını düşürür, sermaye kaydı 260 gün tutulur.
   Ölçüt: faiz HARİÇ işlem kârı (% başlangıç) · yıl içi en büyük düşüş · pozisyon sayısı · ilk senaryoya (taban) göre yıl yıl fark. --deney=dosya → yıllık tablo JSON. */
/* 🚶 WALK-FORWARD TÜRETME (#255): CAL/WFK/META yıl Y'de yalnız TABAN (ilk senaryo) koşusunun Y'den ÖNCEKİ yıllarını kullanır (ileriye bakış yok) */
const { egit } = await import("./meta.mjs");
function wfTur(cfg, y, B0, Rcur) { if (!(cfg.cal || cfg.wfk || cfg.meta)) return cfg; const src = B0 || Rcur, gec = Object.keys(src.y).filter(k => k < y).sort(), o = { ...cfg };
  if (cfg.cal) { const m = {}; for (const k of gec) for (const [s, v] of Object.entries(src.y[k].kur || {})) { const a = m[s] ||= { n: 0, w: 0 }; a.n += v.n; a.w += v.w; } o.calPri = Object.fromEntries(Object.entries(m).filter(([, a]) => a.n >= 20).map(([s, a]) => [s, a.w / a.n])); }
  if (cfg.wfk) { const son = gec.slice(-3), S = new Set(son.flatMap(k => Object.keys(src.y[k].kur || {}))); o.wfkSkip = son.length >= 2 ? [...S].filter(s => son.filter(k => (src.y[k].kur?.[s]?.pnl || 0) < 0).length >= 2) : []; }
  if (cfg.meta) o.metaW = egit(gec.flatMap(k => src.y[k]._tr || []));
  return o; }
if (ARGS.includes("--yillik")) { const Y = [...new Set(days.map(d => d.slice(0, 4)))], T = [];
  for (const [id, label, intraday, cfg, mode] of SCEN) { if (ONLY.length && !ONLY.includes(id)) continue; const R = { id, label, y: {} };
    for (const y of Y) { const G = days.filter(d => d.startsWith(y)); if (G.length < 60) continue; const cY = wfTur(cfg, y, T[0], R), r = await simulate(cY, intraday, mode, G), faiz = r.st.intEarned || 0;
      let pk = START, dd = 0; for (const e of r.st.equityLog || []) { pk = Math.max(pk, e.eq); dd = Math.max(dd, 1 - e.eq / pk); }
      const p = posStats(mergeTrades(r.st.trades, r.st.pos)); R.y[y] = { isl: +((r.eq - START - faiz) / START * 100).toFixed(2), g: +((r.eq / START - 1) * 100).toFixed(2), dd: +(dd * 100).toFixed(1), n: p.n, avgR: +(p.avgR || 0).toFixed(2), suz: cfg.suz ? r.huni.suz : undefined, wf: cY.wfkSkip || cY.calPri || (cY.metaW ? { metaN: cY.metaW.n, w: cY.metaW.w } : undefined), kur: setupStats(r.st.trades), _tr: (r.st.trades || []).filter(t => t.feat).map(t => ({ feat: t.feat, pnl: t.pnl })), xu: +((DAY[G.at(-1)].xuNow / DAY[G[0]].xuNow - 1) * 100).toFixed(1), gun: G.length }; }
    T.push(R); if (cfg.suz) console.log(`  ${id}: süzgeç yıl yıl elenen AL satırı (kapanış): ` + Object.entries(R.y).map(([y, v]) => `${y} ${v.suz}`).join(" · ")); console.log(`  ${id}: ` + Object.entries(R.y).map(([y, v]) => `${y} ${v.isl >= 0 ? "+" : ""}${v.isl}% (${v.n})`).join(" · ")); }
  const b = T[0]; console.log(`\nFAİZ HARİÇ İŞLEM KÂRI, yıl yıl (her yıl 500.000₺'den) · taban ${b.id} · ${OFF.rsi ? "sinyal: geç giriş süzgeci KAPALI (--off=rsi)" : "sinyal: bugünkü motor"}`);
  console.log("Sen. │ " + Object.keys(b.y).map(y => y.padStart(7)).join(" ") + " │ toplam │ tabanı geçtiği yıl │ en kötü DD");
  for (const r of T) { const ys = Object.keys(b.y), top = ys.reduce((a, y) => a + (r.y[y]?.isl || 0), 0), w = ys.filter(y => r.y[y] && r.y[y].isl > b.y[y].isl).length;
    console.log(`${r.id.padEnd(5)}│ ` + ys.map(y => ((r.y[y]?.isl >= 0 ? "+" : "") + (r.y[y]?.isl ?? "-")).padStart(7)).join(" ") + ` │ ${(top >= 0 ? "+" : "") + top.toFixed(1)} │ ${r === b ? "-" : w + "/" + ys.length} │ %${Math.max(...ys.map(y => r.y[y]?.dd || 0))}`); }
  const DF = (ARGS.find(a => a.startsWith("--deney=")) || "").slice(8); if (DF) writeFileSync(DF, JSON.stringify({ from: days[0], to: days.at(-1), yillik: true, off: OFF, sen: T.map(r => ({ ...r, y: Object.fromEntries(Object.entries(r.y).map(([k, v]) => { const { _tr, ...z } = v; return [k, z]; })) })), meta: (await import("./olcum-meta.mjs")).olcumMeta({ days, mod: { yillik: true, saatlik: ARGS.includes("--saatlik"), gunici: GUNICI, off: OFF, toplam: "yıllık yüzdelerin toplamı, bileşik değil (her yıl 500.000₺)" }, evren: EVREN, senaryo: Object.fromEntries(T.map(r => [r.id, (SCEN.find(s => s[0] === r.id) || [])[3] || {}])), cache: CACHE || null }) }));
  console.log(`Ağ sızıntısı: ${leaks} ${leaks ? "✗" : "✓"}`); leakRap(); process.exit(0); }
const res = [];
for (const [id, label, intraday, cfg, mode] of SCEN) { if ((OZET && id !== "B") || (ONLY.length && !ONLY.includes(id))) continue; res.push({ id, label, ...(await simulate(cfg, intraday, mode)) }); }
// 📊 SİTE BACKTEST SEKMESİ (2026-12-01): --json=dosya → özet JSON (bot/btsave.mjs gist'e yazar). Nakit %39 faiz ve VİOP defteri simülasyonda dahil.
{ const J = (ARGS.find(a => a.startsWith("--json=")) || "").slice(7);
  if (J) { const r = res[0], p = perfStats(r.st), g = (r.eq / START - 1) * 100, x = (xu1 - xu0) / xu0 * 100, ex = {}, T = r.st.trades || [];
    for (const t of T) { const k = t.reason || "?"; ex[k] = ex[k] || { n: 0, pnl: 0 }; ex[k].n++; ex[k].pnl += t.pnl || 0; }
    const out = { ts: Date.now(), from: days[0], to: days.at(-1), gun: days.length, yol: HOURLY ? "saatlik" : "günlük", start: START, son: Math.round(r.eq), g: +g.toFixed(2), x: +x.toFixed(2), fark: +(g - x).toFixed(2),
      dd: +p.maxDD.toFixed(1), n: p.n, isabet: +p.winR.toFixed(0), pf: isFinite(p.pf) ? +p.pf.toFixed(2) : null, beklenti: Math.round(p.expc), faiz: Math.round(r.st.intEarned || 0), faizOran: 39,
      viop: T.filter(t => t.fut).length, viopPnl: Math.round(T.filter(t => t.fut).reduce((a, t) => a + (t.pnl || 0), 0)), egitimTest: tt(r.st), alfa: xuAlfa(r.st.equityLog, new Map(IDX0.map(x => [istDay(x.ts), x.close]))), risk: riskKarti((r.st.equityLog || []).map(e => e.eq)), kurulum: setupStats(T), cikis: ex, evren: EVREN, ...(() => { const M = mergeTrades(T, r.st.pos), h = hurdle(M); return { poz: posStats(M), feat: featKarne(M), kurulumR: setupKarne(M), engel: h && { notional: Math.round(h.notional), gun: +h.hold.toFixed(1), islem: Math.round(h.pnl), faiz: Math.round(h.cost), net: Math.round(h.net) }, plasebo: placebo(M) }; })(), notlar: "Bugünkü kurallar geçmişe uygulandı · haber/MCP katmanı geçmişe üretilemez · nakit %39/yıl faiz · VİOP vadeli fiyat = spot × (1 + faiz × kalan gün)" };
    writeFileSync(J, JSON.stringify(out)); console.log("Backtest JSON yazıldı:", J); } }
{ const F = (ARGS.find(a => a.startsWith("--islemler=")) || "").slice(11);   // uzlaştırma için: ilk senaryonun işlemleri (tools/uzlastir.mjs okur)
  if (F) { const r = res[0]; writeFileSync(F, JSON.stringify({ id: r.id, from: days[0], to: days.at(-1), evren: EVREN, huni: r.huni, trades: r.st.trades, pos: r.st.pos, aday: r.st.aday || {}, intEarned: r.st.intEarned || 0, eq: r.eq })); console.log("İşlem dökümü yazıldı:", F); } }
if (OZET) {   // haftalık Telegram özeti: yalnız BUGÜNKÜ KOD
  const r = res[0], p = perfStats(r.st), g = (r.eq / START - 1) * 100, x = (xu1 - xu0) / xu0 * 100;
  console.log(`${days[0]} → ${days.at(-1)} · ${HOURLY ? "saatlik" : "günlük"} yol${REV ? " (ters)" : ""}`);
  console.log(`Getiri ${g >= 0 ? "+" : ""}${g.toFixed(2)}% · XU100 ${x >= 0 ? "+" : ""}${x.toFixed(1)}% · fark ${(g - x) >= 0 ? "+" : ""}${(g - x).toFixed(1)} puan`);
  console.log(`Max DD %${p.maxDD.toFixed(1)} · ${p.n} işlem · isabet %${p.winR.toFixed(0)} · PF ${isFinite(p.pf) ? p.pf.toFixed(2) : "∞"} · beklenti ${Math.round(p.expc)}₺/işlem`);
  console.log(`Ağ sızıntısı: ${leaks}`); leakRap();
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
for (const r of res) console.log(`  ${r.id}: ${r.label}${SCEN.find(x => x[0] === r.id)?.[3]?.suz ? ` · süzgeç ${r.huni.suz} AL satırını eledi (kapanış)` : ""}`);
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
// 📐 POZİSYON BAZLI KARNE (2026-12-06): yarım satış + kalanı tek işlem · faiz engeli · kurulum ortalama R · plasebo
function placebo(M, reps = 1000) {   // aynı günlerde, o haftanın evreninden RASTGELE hisse → aynı tutma süresi; strateji ortalaması kaçıncı yüzdelikte?
  const L = M.filter(m => !m.fut && m.notional > 0 && m.open && m.close); if (L.length < 10) return null;
  const px = (s, d) => { const a = D[s] || [], j = upto(a, d); return j < 0 ? null : a[j].close; };
  const real = L.reduce((a, m) => a + m.pnl / m.notional, 0) / L.length; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const means = []; for (let r = 0; r < reps; r++) { let t = 0, n = 0; for (const m of L) { const U = UNI.get(m.open) || SYM0; for (let k = 0; k < 5; k++) { const s = U[Math.floor(rnd() * U.length)], a = px(s, m.open), b = px(s, m.close); if (a > 0 && b > 0) { t += b / a - 1; n++; break; } } } means.push(n ? t / n : 0); }
  means.sort((a, b) => a - b); return { real: real * 100, p50: means[reps >> 1] * 100, p95: means[Math.floor(reps * 0.95)] * 100, pct: Math.round(means.filter(x => x < real).length / reps * 100), n: L.length };
}
console.log("\nPozisyon bazlı (yarım satış birleşik) · faiz engeli (%39) · plasebo (aynı gün, rastgele hisse, 1000 tekrar):");
const { islemOzet, dairePlasebo } = await import("./eslesme.mjs"), DX = [];
const daire = M => dairePlasebo(M.filter(m => !m.fut && m.notional > 0), days, (s, d) => { const a = D[s] || [], j = upto(a, d); return j < 0 ? null : a[j].close; });   /* 🔁 A4 dairesel tarih bloğu plasebosu */   // --deney=dosya: tools/deney.mjs için senaryo başına günlük sermaye + özet (karar tablosu ve eşli bootstrap)
for (const r of res) { const M = mergeTrades(r.st.trades, r.st.pos), p = posStats(M), h = hurdle(M), pl = placebo(M), K = setupKarne(M);
  DX.push({ id: r.id, label: r.label, eq: r.eq, faiz: Math.round(r.st.intEarned || 0), log: (r.st.equityLog || []).map(e => [e.d, e.eq]), poz: p, engel: h, plasebo: pl, daire: daire(M), isl: islemOzet(M) });   /* 🔗 işlem bazında eşleşme (bot/eslesme.mjs) */
  console.log(`  ${r.id}: ${p.n} poz · isabet %${p.winR.toFixed(0)} · PF ${isFinite(p.pf) ? p.pf.toFixed(2) : "∞"} · ort. R ${p.avgR.toFixed(2)}` + (h ? ` · ort. pozisyon ${fmt(h.notional)}₺ × ${h.hold.toFixed(1)} gün · işlem ${fmt(h.pnl)}₺ − faiz engeli ${fmt(h.cost)}₺ = ${h.net >= 0 ? "+" : ""}${fmt(h.net)}₺/poz` : "")
    + (pl ? ` · plasebo: strateji %${pl.real.toFixed(2)}/poz, rastgele medyan %${pl.p50.toFixed(2)}, %95 ${pl.p95.toFixed(2)} → ${pl.pct}. yüzdelik ${pl.pct >= 95 ? "✓" : "(şans dışı değil)"}` : ""));
  console.log(`      kurulum: ` + Object.entries(K).map(([k, v]) => `${k} ${v.w}/${v.n} R ${v.avgR.toFixed(2)} (${fmt(v.pnl)}₺)`).join(" · ")); }
/* 🧪 #309: aday hunisi · giriş anı · VİOP dökümü (ilk senaryonun işlemleri; --golge ve --islemler koşularında) */
let EK309 = null; if (ARGS.some(a => /^--(golge|islemler)=/.test(a))) { const r0 = res[0];
  const M0 = mergeTrades(r0.st.trades, r0.st.pos), GA = OS.girisAni(M0.map(m => ({ ...m, close: m.close || days.at(-1) })), s => D[s], istDay, (s, d) => HB[s]?.get(d));
  const { viopDokum, viopMetni } = await import("./viop-dokum.mjs"), kap = (s, d) => { const a = D[s] || [], j = upto(a, d); return j < 0 ? null : a[j].close; }, XK = d => { const j = upto(IDX, d); return j < 0 ? null : IDX[j].close; };
  const KS = r0.st.trades.filter(t => t.fut && t.yon < 0); console.log(`\nVİOP KISA · ${KS.length} işlem · toplam ${KS.reduce((a, t) => a + t.pnl, 0)}₺ · kazanan ${KS.filter(t => t.pnl > 0).length}`);
  const VZ = viopDokum(r0.st.trades.filter(t => !(t.yon < 0)), { sinyal: (s, d) => [DAY[d]?.signals, ...(DAY[d]?.intra || []).map(z => z.signals)].map(L => L?.find(x => x.sym === s && x.signal === "AL")).find(Boolean), fiyat: kap, mum: (s, d) => bar(s, d), xu: XK, liste: d => (UNI.get(d) || []).filter(s => VIOPSET.has(s)) });
  console.log("\n" + OS.huniMetni(r0.huni) + "\n\n" + OS.girisMetni(GA) + "\n\n" + viopMetni(VZ));
  EK309 = { huni: r0.huni, girisAni: GA, viop: VZ }; }
/* 👤 --golge=dosya (B6–B8, 2026-12-13): ilk senaryonun (taban) işlemleri gerçek değişmeden başka çıkış / stop / hedefle yeniden kapatılır (bot/golge.mjs) */
{ const GF = (ARGS.find(a => a.startsWith("--golge=")) || "").slice(8); if (GF) { const { golgeTablo, golgeMetni } = await import("./golge.mjs"), r0 = res[0], G = golgeTablo(mergeTrades(r0.st.trades, r0.st.pos), s => D[s], istDay);
  console.log("\n" + golgeMetni(G));
  writeFileSync(GF, JSON.stringify({ from: days[0], to: days.at(-1), sen: r0.id, ...G, ek309: EK309 }) + "\n"); } }
/* 🛡 --riskg=dosya (D13/D15/D16, 2026-12-13): taban işlemlerinde GARCH boyut gölgesi, kaldıraçsız devre kesici, Kelly ↔ alt sınır (bot/risk-golge.mjs) */
{ const RF = (ARGS.find(a => a.startsWith("--riskg=")) || "").slice(8); if (RF) { const { riskGolgeSim, riskGolgeMetni } = await import("./risk-golge.mjs"), r0 = res[0], Z = riskGolgeSim(mergeTrades(r0.st.trades, r0.st.pos), s => D[s], istDay);
  console.log("\n" + riskGolgeMetni(Z)); writeFileSync(RF, JSON.stringify({ from: days[0], to: days.at(-1), sen: r0.id, ...Z }) + "\n"); } }
/* 🎓 --egitim=dosya (C9–C11, 2026-12-13): taban işlemlerine giriş anı etiketleri (önceki kapanışa kadar veri) + kesit faktörleri + meta → eğitim/doğrulama/son test karnesi (bot/egitim.mjs) */
{ const EF = (ARGS.find(a => a.startsWith("--egitim=")) || "").slice(9); if (EF) { const { girisEtiket, kesitFaktor, egitimKarne, egitimMetni, dagitimIBD, takipGunu, hmmEtiket, usd20, ppkHafta, IBD } = await import("./egitim.mjs"), r0 = res[0], S = [], KF = new Map();
  const USD = await (await import("./data.mjs")).fetchRange("USDTRY", "1d", "10y")   /* "max" aylık döner (2026-12-13) */.catch(() => []), PPK = JSON.parse(readFileSync(new URL("./macro.json", import.meta.url), "utf8")).ppk || [];
  const ix = a => { const m = new Map(); (a || []).forEach((x, i) => m.set(istDay(x.ts), i)); return m; }, IX = new Map(), ixOf = s => IX.get(s) || (IX.set(s, ix(D[s])), IX.get(s)), XI = ix(IDX0), UI = ix(USD);
  const seri = (s, g) => { const j = ixOf(s).get(g); return j == null ? null : D[s].slice(Math.max(0, j - 252), j + 1).map(x => x.close); };
  for (const m of mergeTrades(r0.st.trades, r0.st.pos)) { if (m.fut || !(m.risk > 0) || !D[m.sym]) continue; const i0 = ixOf(m.sym).get(m.open); if (!(i0 > 0)) continue; const g = istDay(D[m.sym][i0 - 1].ts);
    const E = girisEtiket(D[m.sym], i0 - 1, { X: IDX0, xi: XI.get(g) ?? -1 }); if (!E) continue;
    if (!KF.has(g)) KF.set(g, kesitFaktor(UNI.get(m.open) || SYM0, g, seri)); const k = KF.get(g);
    const xj = XI.get(g) ?? -1, uj = UI.get(g) ?? -1, dI = xj >= 0 ? dagitimIBD(IDX0, xj) : null, tg = xj >= 0 ? takipGunu(IDX0, xj) : null;
    S.push({ t: m.open, g, R: m.pnl / m.risk, feat: m.feat, E: { ...E, zirve52: k.n >= 20 ? k.zirve.has(m.sym) : null, mom121: k.n >= 20 ? k.mom.has(m.sym) : null,
      ibdBaski: dI ? dI.n >= IBD.BASKI : null, takipGunu: xj >= 0 ? tg != null && xj - tg < IBD.TAKIP_PENCERE : null, ppkHafta: ppkHafta(g, PPK),
      usdSok: uj >= 0 && usd20(USD, uj) != null ? usd20(USD, uj) > 0.03 : null, usdSakin: uj >= 0 && usd20(USD, uj) != null ? usd20(USD, uj) < 0.005 : null } }); }
  /* E17 HMM: kesim = eğitim parçasının sonu (işlemlerin %60'ı); model yalnız öncesiyle uydurulur, süzgeç nedensel */
  { const T = S.map(x => x.t).sort(), H = T.length ? hmmEtiket(IDX0, T[Math.floor(T.length * 0.6)], istDay) : null; for (const x of S) x.E.hmmCalkanti = H && H.gun.has(x.g) ? H.gun.get(x.g) > 0.5 : null; }
  const K = egitimKarne(S); console.log("\n" + egitimMetni(K)); writeFileSync(EF, JSON.stringify({ from: days[0], to: days.at(-1), sen: r0.id, ...K }) + "\n"); } }
{ const DF = (ARGS.find(a => a.startsWith("--deney=")) || "").slice(8); if (DF) writeFileSync(DF, JSON.stringify({ from: days[0], to: days.at(-1), yol: REV ? "ters" : "normal", evren: EVREN, start: START, meta: (await import("./olcum-meta.mjs")).olcumMeta({ days, mod: { saatlik: ARGS.includes("--saatlik"), gunici: GUNICI, ters: !!REV }, evren: EVREN, senaryo: Object.fromEntries(DX.map(r => [r.id, (SCEN.find(s => s[0] === r.id) || [])[3] || {}])), cache: CACHE || null }), sen: DX })); }
// ORB + TTM etiket karnesi (2026-12-07): giriş anı (gün içi / kapanış) × etiket → poz, isabet, ort. R, K/Z (karar etkisiz, yalnız ölçüm)
if (ARGS.includes("--orb")) { const { rOf } = await import("./atif.mjs"); for (const r of res) { const M = mergeTrades(r.st.trades, r.st.pos).filter(m => !m.fut && m.feat && m.feat.gi != null), G = {};
  const add = (k, m) => { const g = G[k] = G[k] || { n: 0, w: 0, R: 0, p: 0 }; g.n++; g.w += m.pnl > 0; g.R += rOf(m); g.p += m.pnl; };
  for (const m of M) { const gi = m.feat.gi ? "gün içi" : "kapanış"; add(`${gi} · hepsi`, m); add(`${gi} · ORB ${m.feat.orb === 1 ? "var" : m.feat.orb === 0 ? "yok" : "?"}`, m); add(`${gi} · TTM ${m.feat.ttm || "-"}`, m); if (m.feat.orb === 1 && (m.feat.ttm === "on" || m.feat.ttm === "fired")) add(`${gi} · ORB+TTM`, m); }
  console.log(`\nORB/TTM karnesi (${r.id}, ${M.length} poz):`); for (const [k, g] of Object.entries(G).sort()) console.log(`  ${k.padEnd(22)} n${String(g.n).padStart(4)} · isabet %${(g.w / g.n * 100).toFixed(0).padStart(3)} · ort. R ${(g.R / g.n >= 0 ? "+" : "") + (g.R / g.n).toFixed(2)} · ${fmt(g.p)}₺`); } }
if (ARGS.includes("--feat")) { const r = res[0], F = featKarne(mergeTrades(r.st.trades, r.st.pos)); console.log(`\nÖzellik katkısı (${r.id}, pozisyonlar 3 dilim → ort. R; puanlamayı değiştirmez):`);
  for (const [k, v] of Object.entries(F)) console.log(`  ${k.padEnd(9)} ` + v.map(x => `[${(+x.lo).toFixed(2)}…${(+x.hi).toFixed(2)}] n${x.n} R ${x.avgR >= 0 ? "+" : ""}${x.avgR.toFixed(2)}`).join(" · ")); }
console.log(`\nAğ sızıntısı (simülasyon sırasında dış istek): ${leaks} ${leaks ? "✗" : "✓"}`); leakRap();
process.exit(leaks ? 1 : 0);
