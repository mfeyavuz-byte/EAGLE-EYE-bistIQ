// 📏 KAYNAK BAZLI ÖLÇÜM (2026-12-06, kullanıcı: "backtest Hisse Tara, MCP önerileri ve Eagle Sinyalleri'ni AYRI ölçsün").
// Her kaynak geçmişe aynı kuralla uygulanır; sinyalden sonraki N gün getirisi XU100'e göre (fazla getiri) ölçülür, SAT ters yönde sayılır.
// Ölçüm kuralı (olcum becerisi): üç dönemin üçünde de ortalama > 0 ise "tutarlı ✓", değilse "kenar yok" (bilgi).
//  • Hisse Tara  : uygulamanın taraması = motor getSignals, 15 dk mum + günlük üst trend (uygulama/kart ile AYNI), güven ≥ %50, son ~60 gün (Yahoo 15 dk sınırı)
//  • MCP önerileri: Borsa MCP önayarlarının kuralları (aşırı satım RSI<30, yükseliş momentumu RSI>50 + MACD>sinyal + gün +, aşırı alım RSI>70, düşüş momentumu) günlük, 2 yıl
//  • Eagle Sinyalleri: motorun günlük AL/SAT'ı (botun tarama girdisi), güven ≥ %60, 2 yıl — canlı sonuç ayrıca sitedeki "Canlı karne"de
// Kullanım: node bot/src-backtest.mjs [--json=/tmp/src.json] [--n=100]
import { readFileSync, writeFileSync } from "node:fs";
import { getSignals, enrichData, getHigherTrend } from "./engine.mjs";
import { fetchRange, istDay } from "./data.mjs";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=")[1];
const N = +(arg("n") || 100), SYMS = JSON.parse(readFileSync(new URL("./symbols.json", import.meta.url), "utf8")).slice(0, N);
const pool = async (xs, f, c = 6) => { const out = []; let i = 0; await Promise.all(Array.from({ length: c }, async () => { while (i < xs.length) { const k = i++; try { out[k] = await f(xs[k]); } catch { out[k] = null; } } })); return out; };
const rsiOf = (c, p = 14) => { const r = Array(c.length).fill(null); let g = 0, l = 0; for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1]; if (i <= p) { g += Math.max(d, 0); l += Math.max(-d, 0); if (i === p) { g /= p; l /= p; r[i] = 100 - 100 / (1 + g / (l || 1e-9)); } continue; } g = (g * (p - 1) + Math.max(d, 0)) / p; l = (l * (p - 1) + Math.max(-d, 0)) / p; r[i] = 100 - 100 / (1 + g / (l || 1e-9)); } return r; };
const ema = (c, p) => { const k = 2 / (p + 1), o = []; c.forEach((v, i) => o.push(i ? v * k + o[i - 1] * (1 - k) : v)); return o; };

const xu = await fetchRange("XU100", "1d", "2y"), XM = new Map(xu.map(r => [istDay(r.ts), r.close])), XD = xu.map(r => istDay(r.ts));
const fwd = (rows, i, h) => { if (i + h >= rows.length) return null; const d0 = istDay(rows[i].ts), d1 = istDay(rows[i + h].ts), x0 = XM.get(d0), x1 = XM.get(d1); if (!(x0 > 0 && x1 > 0)) return null; return ((rows[i + h].close / rows[i].close) - (x1 / x0)) * 100; };
const acc = () => ({ A: [], P: [[], [], []] });
const put = (a, day, t1, t2, v) => { a.A.push(v); a.P[day < t1 ? 0 : day < t2 ? 1 : 2].push(v); };
const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const sum = (name, a, h) => ({ n: name, h, adet: a.A.length, ort: +av(a.A).toFixed(2), isabet: a.A.length ? Math.round(a.A.filter(x => x > 0).length / a.A.length * 100) : 0, donem: a.P.map(p => +av(p).toFixed(2)), ok: a.P.every(p => p.length >= 5 && av(p) > 0) });

const daily = new Map((await pool(SYMS, async s => [s, await fetchRange(s, "1d", "2y")])).filter(x => x && x[1]?.length > 250));
const days2 = XD.slice(-480), t1 = days2[Math.floor(days2.length / 3)], t2 = days2[Math.floor(days2.length * 2 / 3)];
const eD = XD.slice(215), e1 = eD[Math.floor(eD.length / 3)], e2 = eD[Math.floor(eD.length * 2 / 3)];   // Eagle: MA200 için ilk ~210 gün ısınma → dönemler kalan günlerden

// ── MCP önayarları + Eagle (günlük motor), 2 yıl ──
const M = { "MCP · aşırı satım (AL)": [acc(), acc()], "MCP · yükseliş momentumu (AL)": [acc(), acc()], "MCP · aşırı alım (SAT)": [acc(), acc()], "MCP · düşüş momentumu (SAT)": [acc(), acc()] };
const E = { "Eagle · günlük AL": [acc(), acc()], "Eagle · günlük SAT": [acc(), acc()] }, H2 = [5, 10];
for (const [, d] of daily) {
  const c = d.map(r => r.close), rs = rsiOf(c), e26 = ema(c, 26), m = ema(c, 12).map((v, i) => v - e26[i]), sg = ema(m, 9);
  for (let i = 60; i < d.length - 10; i++) { const day = istDay(d[i].ts); if (day < days2[0]) continue; const ch = c[i] / c[i - 1] - 1;
    const hits = [["MCP · aşırı satım (AL)", rs[i] < 30, 1], ["MCP · yükseliş momentumu (AL)", rs[i] > 50 && m[i] > sg[i] && ch > 0 && !(rs[i - 1] > 50 && m[i - 1] > sg[i - 1]), 1],
      ["MCP · aşırı alım (SAT)", rs[i] > 70, -1], ["MCP · düşüş momentumu (SAT)", rs[i] < 50 && m[i] < sg[i] && ch < 0 && !(rs[i - 1] < 50 && m[i - 1] < sg[i - 1]), -1]];
    for (const [k, on, dir] of hits) if (on) H2.forEach((h, j) => { const f = fwd(d, i, h); if (f != null) put(M[k][j], day, t1, t2, dir * f); });
    if (i % 5 === 0 && i >= 210) { const w = d.slice(0, i + 1), g = getSignals(enrichData(w.slice(-300)), getHigherTrend(w), w);   // haftada bir örnek (hız)
      if (g && g.confidence >= 60 && (g.final === "AL" || g.final === "SAT")) H2.forEach((h, j) => { const f = fwd(d, i, h); if (f != null) put(E["Eagle · günlük " + g.final][j], day, e1, e2, (g.final === "AL" ? 1 : -1) * f); }); } }
}
// ── Hisse Tara: 15 dk mum + günlük üst trend (uygulamayla aynı), son ~60 gün ──
const T = { "Hisse Tara · AL": [acc(), acc()], "Hisse Tara · SAT": [acc(), acc()] }, H1 = [3, 5];
const i15 = new Map((await pool([...daily.keys()], async s => [s, await fetchRange(s, "15m", "60d")])).filter(x => x && x[1]?.length > 200));
const dd = [...new Set([...i15.values()].flatMap(r => r.map(b => istDay(b.ts))))].sort(), u1 = dd[Math.floor(dd.length / 3)], u2 = dd[Math.floor(dd.length * 2 / 3)];
for (const [s, R] of i15) { const d = daily.get(s), DI = new Map(d.map((r, k) => [istDay(r.ts), k]));
  for (const day of dd) { const k = DI.get(day); if (k == null || k < 210) continue; const end = R.findLastIndex(b => istDay(b.ts) === day); if (end < 120) continue;
    const w = d.slice(0, k + 1), g = getSignals(enrichData(R.slice(Math.max(0, end - 300), end + 1)), getHigherTrend(w), w);
    if (g && g.confidence >= 50 && (g.final === "AL" || g.final === "SAT")) H1.forEach((h, j) => { const f = fwd(d, k, h); if (f != null) put(T["Hisse Tara · " + g.final][j], day, u1, u2, (g.final === "AL" ? 1 : -1) * f); }); } }

const out = { t: Date.now(), hisse: daily.size, gun2y: days2.length, gun15: dd.length,
  gruplar: [{ k: "Hisse Tara", not: "15 dk mum + günlük üst trend, güven ≥ %50 · son " + dd.length + " işlem günü", r: Object.entries(T).flatMap(([n, a]) => a.map((x, j) => sum(n, x, H1[j]))) },
    { k: "MCP önerileri", not: "Borsa MCP önayar kuralları, günlük · son " + days2.length + " işlem günü", r: Object.entries(M).flatMap(([n, a]) => a.map((x, j) => sum(n, x, H2[j]))) },
    { k: "Eagle Sinyalleri", not: "motorun günlük AL/SAT'ı, güven ≥ %60 · son " + days2.length + " işlem günü (canlı sonuç: Canlı karne)", r: Object.entries(E).flatMap(([n, a]) => a.map((x, j) => sum(n, x, H2[j]))) }] };
for (const g of out.gruplar) { console.log("\n" + g.k + " (" + g.not + ")"); for (const r of g.r) console.log(`  ${r.n} ${r.h}g: ${r.adet} sinyal · XU100'e göre ort. ${r.ort >= 0 ? "+" : ""}${r.ort}% · isabet %${r.isabet} · dönemler ${r.donem.join(" / ")} ${r.ok ? "✓ tutarlı" : "· kenar yok"}`); }
const J = arg("json"); if (J) writeFileSync(J, JSON.stringify(out));
