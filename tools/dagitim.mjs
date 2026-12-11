// 📉 ENDEKS DAĞITIM GÜNÜ ÖLÇÜMÜ (ABD "dağıtım günü rejimi", 2026-12-11 #203) · salt ölçüm, canlıya dokunmaz: node tools/dagitim.mjs
// Dağıtım günü (IBD): XU100 %0,2+ düşer VE hacim bir önceki günden yüksek. Son 25 seansta N ve üstü → temkin.
// Ölçüt: alarmın BAŞLADIĞI gün (üst üste sayılmaz) XU100'ün sonraki 20 seans getirisi ↔ tüm günler; plasebo: aynı sayıda rastgele gün (1000 kez);
// 3 dönem yönü. Kenar: 20 g getiri tabandan ≥ 2 puan kötü · ✓✓✓ · plasebo ≥ %95. BIST'teki hisse bazlı dağıtım alarmı (erken-uyari, isabet %75) ayrıca var.
import { writeFileSync } from "node:fs";
const r = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/XU100.IS?range=10y&interval=1d", { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(30e3) });
const q = (await r.json()).chart.result[0], T = q.timestamp, Q = q.indicators.quote[0];
const B = T.map((t, i) => ({ d: new Date((t + 10800) * 1000).toISOString().slice(0, 10), c: Q.close[i], v: Q.volume[i] })).filter(b => b.c > 0 && b.v > 0);
const H = 20, dist = B.map((b, i) => i > 0 && b.c <= B[i - 1].c * 0.998 && b.v > B[i - 1].v ? 1 : 0);
const cnt = B.map((_, i) => i < 25 ? null : dist.slice(i - 24, i + 1).reduce((a, x) => a + x, 0)), fwd = B.map((b, i) => i + H < B.length ? (B[i + H].c / b.c - 1) * 100 : null);
const ok = B.map((_, i) => cnt[i] != null && fwd[i] != null), all = B.map((_, i) => i).filter(i => ok[i]), base = all.reduce((a, i) => a + fwd[i], 0) / all.length;
const T3 = [B[all[0]].d, B[all[Math.floor(all.length / 3)]].d, B[all[Math.floor(2 * all.length / 3)]].d], per = d => d < T3[1] ? 0 : d < T3[2] ? 1 : 2;
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const out = [];
for (const N of [4, 5, 6, 7, 8]) {
  const ev = all.filter(i => cnt[i] >= N && !(cnt[i - 1] >= N)), on = all.filter(i => cnt[i] >= N);   // ev: alarmın başladığı gün
  if (ev.length < 8) { out.push({ N, n: ev.length, yok: 1 }); continue; }
  const m = ev.reduce((a, i) => a + fwd[i], 0) / ev.length, dus = ev.filter(i => fwd[i] < 0).length / ev.length * 100;
  const pd = [0, 1, 2].map(p => { const e = ev.filter(i => per(B[i].d) === p), b = all.filter(i => per(B[i].d) === p); return e.length ? e.reduce((a, i) => a + fwd[i], 0) / e.length - b.reduce((a, i) => a + fwd[i], 0) / b.length : null; });
  let k = 0; for (let t = 0; t < 1000; t++) { let s = 0; for (let j = 0; j < ev.length; j++) s += fwd[all[Math.floor(rnd() * all.length)]]; if (m < s / ev.length) k++; }
  const uc = pd.map(x => x == null ? "-" : x < 0 ? "✓" : "✗").join(""), kenar = m - base <= -2 && uc === "✓✓✓" && k / 10 >= 95;
  out.push({ N, n: ev.length, gun: (on.length / all.length * 100).toFixed(0), m: +m.toFixed(2), fark: +(m - base).toFixed(2), dus: +dus.toFixed(0), uc, plas: k / 10, kenar });
}
const f = x => (x >= 0 ? "+" : "") + x.toFixed(2).replace(".", ",");
const md = `# XU100 dağıtım günü ölçümü · ${new Date().toISOString().slice(0, 10)} (\`node tools/dagitim.mjs\`)

${B[0].d} → ${B.at(-1).d} · ${B.length} seans. Dağıtım günü: XU100 %0,2+ düşüş ve hacim dünden yüksek. Alarm: son 25 seansta N ve üstü; ölçüm alarmın başladığı günden 20 seans sonrası. Taban (tüm günler) 20 seans: %${f(base)}.
Kenar: tabandan ≥ 2 puan kötü · 3 dönemde de tabandan kötü (✓✓✓) · plasebo ≥ %95.

| Eşik | Alarm sayısı | Günlerin %'si alarmda | 20 seans sonra | Tabana göre | Düşen | 3 dönem | Plasebo | Sonuç |
|---|---|---|---|---|---|---|---|---|
${out.map(o => o.yok ? `| ${o.N}+ | ${o.n} | yetersiz | | | | | | |` : `| ${o.N}+ | ${o.n} | %${o.gun} | %${f(o.m)} | ${f(o.fark)} puan | %${o.dus} | ${o.uc} | %${o.plas.toFixed(0)} | ${o.kenar ? "**✓ kenar**" : "✗ kenar yok"} |`).join("\n")}
`;
writeFileSync(new URL("../bot/dagitim-olc.md", import.meta.url), md); console.log(md);
console.log(JSON.stringify(out.map(o => [o.N, o.n, o.fark, o.uc, o.plas, o.kenar])));
