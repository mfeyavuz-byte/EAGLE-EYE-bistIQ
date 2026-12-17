// 📏 KAYNAK BAZLI ÖLÇÜM (2026-12-06, kullanıcı: "backtest Hisse Tara, MCP önerileri ve Eagle Sinyalleri'ni AYRI ölçsün").
// Her kaynak geçmişe aynı kuralla uygulanır; sinyalden sonraki N gün getirisi XU100'e göre (fazla getiri) ölçülür, SAT ters yönde sayılır.
// Ölçüm kuralı (olcum becerisi): üç dönemin üçünde de ortalama > 0 ise "tutarlı ✓", değilse "kenar yok" (bilgi).
//  • Hisse Tara  : uygulamanın taraması = motor getSignals, 15 dk mum + günlük üst trend (uygulama/kart ile AYNI), güven ≥ %50, son ~60 gün (Yahoo 15 dk sınırı)
//  • MCP önerileri: Borsa MCP önayarlarının kuralları (aşırı satım RSI<30, yükseliş momentumu RSI>50 + MACD>sinyal + gün +, aşırı alım RSI>70, düşüş momentumu) günlük, 2 yıl
//  • Eagle Sinyalleri: motorun günlük AL/SAT'ı (botun tarama girdisi), güven ≥ %60, 2 yıl — canlı sonuç ayrıca sitedeki "Canlı karne"de
// Kullanım: node bot/src-backtest.mjs [--json=/tmp/src.json] [--n=100]
import { readFileSync, writeFileSync } from "node:fs";
import { getSignals, enrichData, getHigherTrend } from "./engine.mjs";
import { plaseboGecti } from "./kapi.mjs";   /* 🚪 ortak plasebo eşiği (null → RED) */
import { fetchRange, istDay } from "./data.mjs";
import { gunIciKarar, gunSonu, onayFark, onayMetni } from "./onay15.mjs";   /* ⏱ gün içi onay, yalnız ölçüm */
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=")[1];
const N = +(arg("n") || 200), EVREN = arg("evren") || "pit", RJ = f => JSON.parse(readFileSync(new URL("./" + f, import.meta.url), "utf8")), EXJ = RJ("excluded.json");
// 🧬 GEÇMİŞ EVREN (2026-12-06, hayatta kalma yanlılığı): her hafta o günkü 20 g TL hacmiyle ilk N (canlı kural) · eski: --evren=sabit (bugünkü listenin ilk N'i)
const EXS = new Set([...EXJ.list.filter(x => !EXJ.istisna.includes(x)), ...(EXJ.kalici || [])]);
const SYMS = EVREN === "pit" ? RJ("allsymbols.json").filter(s => !EXS.has(s) && !/^(XU|ALTIN$|OPT)/.test(s)) : RJ("symbols.json").slice(0, N);
const pool = async (xs, f, c = 6) => { const out = []; let i = 0; await Promise.all(Array.from({ length: c }, async () => { while (i < xs.length) { const k = i++; try { out[k] = await f(xs[k]); } catch { out[k] = null; } } })); return out; };
const rsiOf = (c, p = 14) => { const r = Array(c.length).fill(null); let g = 0, l = 0; for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1]; if (i <= p) { g += Math.max(d, 0); l += Math.max(-d, 0); if (i === p) { g /= p; l /= p; r[i] = 100 - 100 / (1 + g / (l || 1e-9)); } continue; } g = (g * (p - 1) + Math.max(d, 0)) / p; l = (l * (p - 1) + Math.max(-d, 0)) / p; r[i] = 100 - 100 / (1 + g / (l || 1e-9)); } return r; };
const ema = (c, p) => { const k = 2 / (p + 1), o = []; c.forEach((v, i) => o.push(i ? v * k + o[i - 1] * (1 - k) : v)); return o; };

const xu = await fetchRange("XU100", "1d", "2y"), XM = new Map(xu.map(r => [istDay(r.ts), r.close])), XD = xu.map(r => istDay(r.ts));
const fwd = (rows, i, h) => { if (i + h >= rows.length) return null; const d0 = istDay(rows[i].ts), d1 = istDay(rows[i + h].ts), x0 = XM.get(d0), x1 = XM.get(d1); if (!(x0 > 0 && x1 > 0)) return null; return ((rows[i + h].close / rows[i].close) - (x1 / x0)) * 100; };
const acc = () => ({ A: [], P: [[], [], []] });
const put = (a, day, t1, t2, v) => { a.A.push(v); a.P[day < t1 ? 0 : day < t2 ? 1 : 2].push(v); };
const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
// 🎲 PLASEBO (2026-12-06): aynı ufukta RASTGELE giriş (aynı dönem, aynı hisse havuzu) → kuralın ortalaması rastgele ortalamaların kaçıncı yüzdeliğinde?
// Kenarı olmayan bir kural 3 dönemin üçünde de + çıkma şansına ~%12,5 sahip; plasebo ≥95. yüzdelik değilse "şanstan ayrışmıyor".
const POOLF = { 3: [], 5: [], 10: [] }; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const placebo = (A, h, dir) => { const P = POOLF[h]; if (!P || P.length < 100 || A.length < 10) return null; const real = av(A), N = Math.min(A.length, 400), M = [];
  for (let r = 0; r < 500; r++) { let t = 0; for (let k = 0; k < N; k++) t += dir * P[Math.floor(rnd() * P.length)]; M.push(t / N); }
  return Math.round(M.filter(x => x < real).length / M.length * 100); };
const sum = (name, a, h) => { const dir = /SAT/.test(name) ? -1 : 1, pl = placebo(a.A, h, dir); return { n: name, h, adet: a.A.length, ort: +av(a.A).toFixed(2), isabet: a.A.length ? Math.round(a.A.filter(x => x > 0).length / a.A.length * 100) : 0, donem: a.P.map(p => +av(p).toFixed(2)), ok: a.P.every(p => p.length >= 5 && av(p) > 0) && plaseboGecti(pl), pl }; };   /* Codex 2026-12-08: plasebo ölçülemezse RED (eskiden null = geçti) */

const daily = new Map((await pool(SYMS, async s => [s, await fetchRange(s, "1d", "2y")])).filter(x => x && x[1]?.length > 250));
const wkOf = day => new Date(Date.parse(day) - ((new Date(day).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10), UNI = new Map();
if (EVREN === "pit") { const IX = new Map([...daily].map(([s, d]) => [s, new Map(d.map((r, i) => [istDay(r.ts), i]))]));
  for (const day of XD) { const w = wkOf(day); if (UNI.has(w)) continue; const V = [];
    for (const [s, d] of daily) { const j = (IX.get(s).get(day) ?? -1) - 1; if (j < 25) continue; let t = 0; for (let i = j - 19; i <= j; i++) t += d[i].close * (d[i].volume || 0); V.push([s, t / 20]); }
    UNI.set(w, new Set(V.sort((a, b) => b[1] - a[1]).slice(0, N).map(x => x[0]))); } }
const inU = (s, day) => EVREN !== "pit" || !!UNI.get(wkOf(day))?.has(s);
const days2 = XD.slice(-480), t1 = days2[Math.floor(days2.length / 3)], t2 = days2[Math.floor(days2.length * 2 / 3)];
const eD = XD.slice(215), e1 = eD[Math.floor(eD.length / 3)], e2 = eD[Math.floor(eD.length * 2 / 3)];   // Eagle: MA200 için ilk ~210 gün ısınma → dönemler kalan günlerden

// ── MCP önayarları + Eagle (günlük motor), 2 yıl ──
const M = { "MCP · aşırı satım (AL)": [acc(), acc()], "MCP · yükseliş momentumu (AL)": [acc(), acc()], "MCP · aşırı alım (SAT)": [acc(), acc()], "MCP · düşüş momentumu (SAT)": [acc(), acc()] };
const E = { "Eagle · günlük AL": [acc(), acc()], "Eagle · günlük SAT": [acc(), acc()] }, H2 = [5, 10];
// 🎯 PUAN → ÖLÇÜLMÜŞ İSABET (2026-12-06): "güven" adı "puan" oldu (olasılık değil, oyların karışımı). Puan dilimi başına 10 gün sonucu.
const ALS = [];   /* ⏱ günlük AL örnekleri (puan ≥ 60) → saatlik onay */
const PB = {}, pbKey = (f, c) => `${f} · puan ${c >= 90 ? "90+" : Math.floor(c / 10) * 10 + "-" + (Math.floor(c / 10) * 10 + 9)}`;
for (const [sym, d] of daily) {
  const c = d.map(r => r.close), rs = rsiOf(c), e26 = ema(c, 26), m = ema(c, 12).map((v, i) => v - e26[i]), sg = ema(m, 9);
  for (let i = 60; i < d.length - 10; i++) { const day = istDay(d[i].ts); if (day < days2[0]) continue; const ch = c[i] / c[i - 1] - 1;
    if (!inU(sym, day)) continue;   // o hafta evrende değildi
    if (i % 3 === 0) for (const h of [3, 5, 10]) { const f = fwd(d, i, h); if (f != null) POOLF[h].push(f); }   // plasebo havuzu: koşulsuz rastgele giriş
    const hits = [["MCP · aşırı satım (AL)", rs[i] < 30, 1], ["MCP · yükseliş momentumu (AL)", rs[i] > 50 && m[i] > sg[i] && ch > 0 && !(rs[i - 1] > 50 && m[i - 1] > sg[i - 1]), 1],
      ["MCP · aşırı alım (SAT)", rs[i] > 70, -1], ["MCP · düşüş momentumu (SAT)", rs[i] < 50 && m[i] < sg[i] && ch < 0 && !(rs[i - 1] < 50 && m[i - 1] < sg[i - 1]), -1]];
    for (const [k, on, dir] of hits) if (on) H2.forEach((h, j) => { const f = fwd(d, i, h); if (f != null) put(M[k][j], day, t1, t2, dir * f); });
    if (i % 5 === 0 && i >= 210) { const w = d.slice(0, i + 1), g = getSignals(enrichData(w.slice(-300)), getHigherTrend(w), w);   // haftada bir örnek (hız)
      if (g && g.confidence >= 60 && (g.final === "AL" || g.final === "SAT")) H2.forEach((h, j) => { const f = fwd(d, i, h); if (f != null) put(E["Eagle · günlük " + g.final][j], day, e1, e2, (g.final === "AL" ? 1 : -1) * f); });
      if (g && g.confidence >= 60 && g.final === "AL") ALS.push({ sym, day, i, dip: !!g.dipSignal });
      if (g && g.confidence >= 50 && (g.final === "AL" || g.final === "SAT")) { const f = fwd(d, i, 10), k = pbKey(g.final, g.confidence); if (f != null) put(PB[k] = PB[k] || acc(), day, e1, e2, (g.final === "AL" ? 1 : -1) * f); } } }
}
// ── Hisse Tara: 15 dk mum + günlük üst trend (uygulamayla aynı), son ~60 gün ──
const T = { "Hisse Tara · AL": [acc(), acc()], "Hisse Tara · SAT": [acc(), acc()] }, H1 = [3, 5];
const A15 = [];   /* ⏱ günlük AL + 15 dk kararı */
const i15 = new Map((await pool([...daily.keys()].filter(s => EVREN !== "pit" || [...UNI.entries()].slice(-14).some(([, u]) => u.has(s))), async s => [s, await fetchRange(s, "15m", "60d")])).filter(x => x && x[1]?.length > 200));
const dd = [...new Set([...i15.values()].flatMap(r => r.map(b => istDay(b.ts))))].sort(), u1 = dd[Math.floor(dd.length / 3)], u2 = dd[Math.floor(dd.length * 2 / 3)];
for (const [s, R] of i15) { const d = daily.get(s), DI = new Map(d.map((r, k) => [istDay(r.ts), k]));
  for (const day of dd) { const k = DI.get(day); if (k == null || k < 210) continue; const end = R.findLastIndex(b => istDay(b.ts) === day); if (end < 120) continue;
    if (!inU(s, day)) continue;
    const w = d.slice(0, k + 1), g = getSignals(enrichData(R.slice(Math.max(0, end - 300), end + 1)), getHigherTrend(w), w);
    { const g1 = getSignals(enrichData(w.slice(-300)), getHigherTrend(w), w); if (g && g1 && g1.final === "AL" && g1.confidence >= 60) A15.push({ sym: s, day, on: g.final === "AL", dip: !!g1.dipSignal, r: { 5: fwd(d, k, 5), 10: fwd(d, k, 10) } }); }
    if (g && g.confidence >= 50 && (g.final === "AL" || g.final === "SAT")) H1.forEach((h, j) => { const f = fwd(d, k, h); if (f != null) put(T["Hisse Tara · " + g.final][j], day, u1, u2, (g.final === "AL" ? 1 : -1) * f); }); } }

// ── ⏱ Gün içi onay: günlük AL'i saatlik (2 yıl) ve 15 dk (60 gün) karar ayırıyor mu ──
const SA = new Map((await pool([...new Set([...ALS, ...A15].map(x => x.sym))], async s => [s, await fetchRange(s, "60m", "2y")])).filter(x => x && x[1]?.length > 200));
const s60 = x => { const d = daily.get(x.sym), k = d.findIndex(r => istDay(r.ts) === x.day); return SA.has(x.sym) ? gunIciKarar(SA.get(x.sym), d.slice(0, k + 1), gunSonu(x.day)) : null; };
const A60 = ALS.map(x => { const f = s60(x), d = daily.get(x.sym); return { ...x, on: f == null ? null : f === "AL", r: { 5: fwd(d, x.i, 5), 10: fwd(d, x.i, 10) } }; });
const UY = A15.map(x => { const f = s60(x); return f == null ? null : (f === "AL") === x.on; }).filter(x => x != null);
const onay = { uyum: UY.length ? Math.round(UY.filter(Boolean).length / UY.length * 100) : null, uyumN: UY.length, veri60: A60.filter(x => x.on != null).length, aday60: A60.length,
  r: [["15 dk", A15], ["saatlik", A60]].flatMap(([ad, L]) => [10, 5].flatMap(h => [{ ad, ...onayFark(L, h) }, { ad: ad + " · yalnız dip", ...onayFark(L.filter(x => x.dip), h) }])) };
console.log(`\n⏱ Gün içi onay (günlük AL, puan ≥ 60) · saatlik ↔ 15 dk aynı karar %${onay.uyum} (${onay.uyumN}) · saatlik verisi olan ${onay.veri60}/${onay.aday60}`); for (const f of onay.r) console.log(onayMetni(f.ad, f));

const out = { t: Date.now(), onay, evren: EVREN, hisse: daily.size, gun2y: days2.length, gun15: dd.length,
  gruplar: [{ k: "Hisse Tara", not: "15 dk mum + günlük üst trend, puan ≥ 50 · son " + dd.length + " işlem günü", r: Object.entries(T).flatMap(([n, a]) => a.map((x, j) => sum(n, x, H1[j]))) },
    { k: "MCP önerileri", not: "Borsa MCP önayar kuralları, günlük · son " + days2.length + " işlem günü", r: Object.entries(M).flatMap(([n, a]) => a.map((x, j) => sum(n, x, H2[j]))) },
    { k: "Puan → ölçülmüş isabet", not: "motorun günlük AL/SAT puanı dilimlere ayrıldı · 10 gün sonra XU100'e göre · puan olasılık değildir, isabet buradadır", r: Object.keys(PB).sort().map(k => sum(k, PB[k], 10)) },
    { k: "Eagle Sinyalleri", not: "motorun günlük AL/SAT'ı, puan ≥ 60 · son " + days2.length + " işlem günü (canlı sonuç: Canlı karne)", r: Object.entries(E).flatMap(([n, a]) => a.map((x, j) => sum(n, x, H2[j]))) }] };
for (const g of out.gruplar) { console.log("\n" + g.k + " (" + g.not + ")"); for (const r of g.r) console.log(`  ${r.n} ${r.h}g: ${r.adet} sinyal · XU100'e göre ort. ${r.ort >= 0 ? "+" : ""}${r.ort}% · isabet %${r.isabet} · dönemler ${r.donem.join(" / ")} ${r.pl != null ? " · plasebo " + r.pl + ". yüzdelik" : ""} ${r.ok ? "✓ tutarlı" : "· kenar yok"}`); }
{ const L = JSON.parse(readFileSync(new URL("./kural-defteri.json", import.meta.url), "utf8")), n = L.kurallar.length + out.gruplar.reduce((a, g) => a + g.r.length, 0);   // 🧮 kural sayımı
  out.sayim = { n, sans: Math.round(n * 0.125), not: `Bugüne kadar ölçülen kural × ufuk: ${n}. Kenarı olmayan kuralların ~%12,5'i 3 dönemde de + çıkar → ~${Math.round(n * 0.125)} tanesi şansla "tutarlı" görünebilir; bu yüzden plasebo ≥95. yüzdelik şartı var.` }; console.log("\n" + out.sayim.not); }
const J = arg("json"); if (J) writeFileSync(J, JSON.stringify(out));
