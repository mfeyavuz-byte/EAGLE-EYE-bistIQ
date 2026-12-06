// 📏 ÖLÇÜM ŞABLONU (olcum becerisi): yeni kuralı KURAL fonksiyonuna yaz → 3 dönem, XU100'e göre fazla getiri, maliyet sonrası, tutarlılık bayrağı.
// Kullanım: node tools/olc-sablon.mjs [--n=100] [--y=5y] [--h=5,10] [--maliyet=0.2]
import { readFileSync } from "node:fs";
import { fetchRange, istDay } from "../bot/data.mjs";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=")[1];
const N = +(arg("n") || 100), Y = arg("y") || "5y", H = (arg("h") || "5,10").split(",").map(Number), COST = +(arg("maliyet") || 0.2);
// ── KURAL: d = günlük mumlar [{ts,open,high,low,close,volume}], i = gün indeksi → 1 (AL) / -1 (SAT) / 0 ──
const KURAL = (d, i) => { const c = d.map(r => r.close); if (i < 20) return 0; const m20 = c.slice(i - 19, i + 1).reduce((a, b) => a + b) / 20; return c[i - 1] < m20 && c[i] > m20 ? 1 : 0; };   // örnek: MA20 yukarı kesişim
const SYMS = JSON.parse(readFileSync(new URL("../bot/symbols.json", import.meta.url), "utf8")).slice(0, N);
const xu = await fetchRange("XU100", "1d", Y), XM = new Map(xu.map(r => [istDay(r.ts), r.close])), XD = xu.map(r => istDay(r.ts));
const t1 = XD[Math.floor(XD.length / 3)], t2 = XD[Math.floor(XD.length * 2 / 3)], R = H.map(() => [[], [], []]);
for (const s of SYMS) { let d; try { d = await fetchRange(s, "1d", Y); } catch { continue; } if (!d || d.length < 60) continue;
  for (let i = 0; i < d.length; i++) { const dir = KURAL(d, i); if (!dir) continue; const day = istDay(d[i].ts), p = day < t1 ? 0 : day < t2 ? 1 : 2;
    H.forEach((h, j) => { if (i + h >= d.length) return; const x0 = XM.get(day), x1 = XM.get(istDay(d[i + h].ts)); if (!(x0 && x1)) return;
      R[j][p].push(dir * ((d[i + h].close / d[i].close - x1 / x0) * 100) - COST); }); } }
const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
H.forEach((h, j) => { const all = R[j].flat(), ok = R[j].every(a => a.length >= 10 && av(a) > 0);
  console.log(`${h} gün: ${all.length} sinyal · maliyet sonrası XU100'e göre ort. ${av(all).toFixed(2)}% · isabet %${Math.round(all.filter(x => x > 0).length / (all.length || 1) * 100)} · dönemler ${R[j].map(a => av(a).toFixed(2)).join(" / ")} → ${ok ? "✓ TUTARLI (canlıya aday)" : "kenar yok (bilgi)"}`); });
