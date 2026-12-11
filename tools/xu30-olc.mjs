// 📈 VİOP ENDEKS ÖNERİSİ ÖLÇÜMÜ (2026-12-11, Codex denetimi "motor endekste ayrıca geriye ölçülmedi" + kullanıcı "1-2-3"): bot XU030 günlük motor yönüyle (AL/SAT)
// VİOP önerisi veriyor. Burada aynı fonksiyonlar (getSignals + enrichData + getHigherTrend, haftalık o güne kadar) 5 yılın her gününde çalışır; yön değiştiği gün
// (bildirim anı) ve yönde kalınan her gün için 1/5/10 gün sonrası endeks getirisi, koşulsuz ortalamaya göre fazla, 3 dönem ve plasebo (rastgele gün, %95).
// Yalnız OKUR. Kullanım: node tools/xu30-olc.mjs [--endeks=XU030]
import { fetchRange, fetchWeekly, weeklyAsOf } from "../bot/data.mjs";
import { getSignals, enrichData, getHigherTrend } from "../bot/engine.mjs";
const EN = (process.argv.find(a => a.startsWith("--endeks=")) || "=XU030").split("=")[1];
const D = (await fetchRange(EN, "1d", "5y")).filter(b => b.close > 0), W = await fetchWeekly(EN), H = [1, 5, 10];
const dir = [], N = D.length;
for (let i = 260; i < N; i++) { const a = D.slice(0, i + 1), k = getSignals(enrichData(a), getHigherTrend(weeklyAsOf(W, D, i)), weeklyAsOf(W, D, i)); dir[i] = /SAT/.test(k?.final || "") ? "SAT" : /AL/.test(k?.final || "") ? "AL" : "NÖTR"; }
const fwd = (i, h) => i + h < N ? (D[i + h].close / D[i].close - 1) * 100 : null, mean = v => v.reduce((s, x) => s + x, 0) / v.length;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const idx = Object.keys(dir).map(Number), base = h => mean(idx.map(i => fwd(i, h)).filter(x => x != null));
const ayrik = (I, h) => { const o = []; let son = -1e9; for (const i of I) if (i >= son + h) { o.push(i); son = i; } return o; };   /* üst üste binmeyen pencereler (2026-12-11): ardışık günler aynı getiriyi tekrar sayıp anlamlılığı şişirmesin */
const olc = (ad, I0, sgn) => { const out = []; for (const h of H) { const I = ayrik(I0, h), v = I.map(i => fwd(i, h)).filter(x => x != null).map(x => sgn * x); if (v.length < 8) { out.push(`${h}g n${v.length} az`); continue; }
    const fz = mean(v) - sgn * base(h), t3 = [0, 1, 2].map(p => { const w = I.filter((_, k) => Math.floor(k * 3 / I.length) === p).map(i => fwd(i, h)).filter(x => x != null).map(x => sgn * x); return w.length ? mean(w) - sgn * base(h) : 0; });
    let ge = 0; for (let r = 0; r < 1000; r++) { let s = 0, c = 0; while (c < v.length) { const j = idx[Math.floor(rnd() * idx.length)], x = fwd(j, h); if (x == null) continue; s += sgn * x; c++; } if (mean(v) > s / v.length) ge++; }
    out.push(`${h}g ${fz >= 0 ? "+" : ""}${fz.toFixed(2)}% (n${v.length}, ${t3.map(x => x > 0 ? "✓" : "✗").join("")}, plasebo %${ge / 10 | 0})`); }
  console.log(`  ${ad.padEnd(22)} ${out.join(" · ")}`); };
console.log(`📈 ${EN} motor yönü · ${new Date(D[260].ts).toISOString().slice(0, 10)} → ${new Date(D.at(-1).ts).toISOString().slice(0, 10)} · ${idx.length} gün · koşulsuz ort. 1g ${base(1).toFixed(2)}% 5g ${base(5).toFixed(2)}% 10g ${base(10).toFixed(2)}%`);
console.log("  (fazla getiri = yönde tutulsa kazanılan − koşulsuz endeks; SAT için işaret ters)");
olc("AL'a dönüş (bildirim)", idx.filter(i => dir[i] === "AL" && dir[i - 1] !== "AL"), 1);
olc("SAT'a dönüş (bildirim)", idx.filter(i => dir[i] === "SAT" && dir[i - 1] !== "SAT"), -1);
olc("AL'da her gün", idx.filter(i => dir[i] === "AL"), 1);
olc("SAT'ta her gün", idx.filter(i => dir[i] === "SAT"), -1);
console.log("Kenar: üç dönem ✓✓✓ ve plasebo ≥ %95 ve fazla > 0. Yoksa mesajda \"ölçüldü, kenar yok\".");
