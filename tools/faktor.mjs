// 🧭 FAKTÖR PORTFÖYLERİ (uzun vade, 2026-12-11 kullanıcı "kenarsızlık… kısa/orta/uzun vadede ölç · hepsini aynı anda"): her ay (21 işlem günü) en likit 150 hisseden
// faktöre göre ilk 10 hisse eşit ağırlıkla alınır, ay sonuna kadar tutulur. Kıyas: XU100 ve sabit %39 nakit. Kenar: XU100'e göre fazla > 0, 3 dönem aynı yön,
// plasebo (her ay rastgele 10 hisse, 1000 koşu) ≥ %95. Kayma %0,2 gidiş-dönüş × değişen pay. En kötü 10 (kaçınma kenarı) da yazılır.
// Sınırlar: evren bugünkü hisse havuzu (borsadan çıkanlar yok → hayatta kalan yanlılığı), F/K geçmişi yok (değer faktörü ölçülemez), nakit oranı 5 yıl sabit %39.
// Veri: ~/.cache/eagle-faktor-5y.json (yoksa bir kez Yahoo'dan çekilir, 7 gün geçerli; canlı veriye dokunmaz). Yalnız OKUR.
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { fetchRange } from "../bot/data.mjs";
import { faizOn } from "../bot/trader.mjs";
const YIL = (process.argv.find(a => a.startsWith("--y=")) || "--y=" + (process.env.CI ? "10y" : "5y")).slice(4);   /* 🧪 #309: bulutta 10 yıl (52H sepetinin ikinci, daha uzun ölçümü); Mac'te eski 5 yıl */
const C5 = homedir() + `/.cache/eagle-faktor-${YIL}.json`, SIM = homedir() + "/.cache/eagle-sim.json";
let V = existsSync(C5) && (Date.now() - statSync(C5).mtimeMs) / 864e5 < 7 ? JSON.parse(readFileSync(C5, "utf8")) : null;
if (!V) { const syms = Object.keys(JSON.parse(readFileSync(SIM, "utf8")).D); V = { XU100: await fetchRange("XU100", "1d", YIL), D: {} }; let k = 0;
  for (let i = 0; i < syms.length; i += 6) await Promise.all(syms.slice(i, i + 6).map(async s => { const r = await fetchRange(s, "1d", YIL).catch(() => []); if (r?.length > 260) V.D[s] = r.map(b => [b.ts, b.close, b.volume || 0]); k++; }));
  writeFileSync(C5, JSON.stringify(V)); console.log(`veri: ${Object.keys(V.D).length}/${syms.length} hisse, ${YIL}`); }
const day = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), X = V.XU100.filter(b => b.close > 0), T = X.map(b => day(b.ts)), N = T.length;
/* ✂️ Yahoo'da kaydı olmayan bedelsiz/bölünme (28 olay, ör. ADEL ×0,09): BIST günlük fiyat sınırı ±%10–20 → tek günde ×0,78 altı / ×1,25 üstü yalnız sermaye işlemidir; öncesi bu oranla geriye düzeltilir */
for (const a of Object.values(V.D)) for (let i = a.length - 1; i > 0; i--) { const r = a[i][1] / a[i - 1][1]; if (r < 0.78 || r > 1.25) for (let j = 0; j < i; j++) a[j] = [a[j][0], a[j][1] * r, a[j][2] / r]; }
const P = {}; for (const [s, a] of Object.entries(V.D)) { const m = new Map(a.map(r => [day(r[0]), r])), c = [], v = []; let lc = null; for (const t of T) { const r = m.get(t); if (r && r[1] > 0) lc = r[1]; c.push(r && r[1] > 0 ? r[1] : lc); v.push(r ? r[2] : 0); } P[s] = { c, v }; }
const S = Object.keys(P), REB = 21, START = 253, cash = Math.pow(1 + 0.39 / 365, 30.4) - 1;
const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
const F = {
  "Momentum 12-1": (p, t) => p.c[t - 21] / p.c[t - 252] - 1,
  "Momentum 6-1": (p, t) => p.c[t - 21] / p.c[t - 126] - 1,
  "52 hafta zirveye yakın": (p, t) => p.c[t] / Math.max(...p.c.slice(t - 251, t + 1)),
  "Düşük oynaklık": (p, t) => -sd(p.c.slice(t - 60, t + 1).map((x, i, a) => i ? x / a[i - 1] - 1 : 0).slice(1)),
};
const uygun = t => S.filter(s => { const p = P[s]; return p.c[t - 252] > 0 && p.c[t] > 0 && p.c[t + REB] > 0; }).map(s => [s, P[s].c.slice(t - 20, t).reduce((x, y, i) => x + y * P[s].v[t - 20 + i], 0) / 20]).sort((a, b) => b[1] - a[1]).slice(0, 150).map(x => x[0]);
const reb = []; for (let t = START; t + REB < N; t += REB) reb.push(t);
const ret = (L, t) => L.reduce((x, s) => x + (P[s].c[t + REB] / P[s].c[t] - 1), 0) / L.length;
const xr = t => X[t + REB].close / X[t].close - 1, U = reb.map(uygun);
function kos(sec) { let eq = 1, eqx = 1, eqc = 1, prev = new Set(); const fz = [];
  reb.forEach((t, k) => { const L = sec(U[k], t); if (!L.length) return; const ch = L.filter(s => !prev.has(s)).length / L.length, r = ret(L, t) - 0.002 * ch; prev = new Set(L);
    eq *= 1 + r; eqx *= 1 + xr(t); eqc *= 1 + cash; fz.push(r - xr(t)); });
  return { eq, eqx, eqc, fz }; }
let seed = 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pl = []; for (let r = 0; r < 1000; r++) pl.push(kos(u => { const a = [...u], o = []; while (o.length < 10 && a.length) o.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return o; }).eq);
const yil = reb.length * REB / 252, cagr = e => (Math.pow(e, 1 / yil) - 1) * 100, f = n => (n >= 0 ? "+" : "") + n.toFixed(1);
console.log(`🧭 FAKTÖR · ${T[START]} → ${T[reb.at(-1) + REB]} · ${reb.length} ay · evren ${S.length} hisse (en likit 150) · yıllık: XU100 %${f(cagr(kos(u => u.slice(0, 1)).eqx))} · nakit %39 sabit${YIL === "5y" ? "" : " (2023 öncesi için gerçek değil)"} %${f(cagr(Math.pow(1 + cash, reb.length)))} · rastgele 10 hisse (plasebo ortancası) %${f(cagr([...pl].sort((a, b) => a - b)[500]))}`);
const sonuc = [];
for (const [ad, fn] of Object.entries(F)) for (const [yon, uc] of [["ilk 10", 1], ["son 10 (kaçın)", -1]]) {
  const R = kos((u, t) => u.map(s => [s, fn(P[s], t)]).filter(x => isFinite(x[1])).sort((a, b) => uc * (b[1] - a[1])).slice(0, 10).map(x => x[0]));
  const t3 = [0, 1, 2].map(p => { const w = R.fz.filter((_, k) => Math.floor(k * 3 / R.fz.length) === p); return w.reduce((x, y) => x + y, 0) / w.length; }), ay = R.fz.filter(x => x > 0).length / R.fz.length * 100;
  const pc = pl.filter(e => e < R.eq).length / 10, kenar = uc > 0 ? R.eq > R.eqx && t3.every(x => x > 0) && pc >= 95 : R.eq < R.eqx && t3.every(x => x < 0) && pc <= 5;
  const l = `${ad} · ${yon}: yıllık %${f(cagr(R.eq))} (XU100 %${f(cagr(R.eqx))}) · XU100'ü geçen ay %${ay.toFixed(0)} · 3 dönem ${t3.map(x => x > 0 ? "✓" : "✗").join("")} · plasebo %${pc}${kenar ? " → KENAR" : ""}`;
  console.log("  " + l); sonuc.push({ ad: `Faktör: ${ad} ${yon}${YIL === "5y" ? "" : " (" + YIL + ")"}`, kenar, l }); }
/* 🧺 #343 ZİRVE 10 SEPETİ: aylık 52 hafta zirvesine en yakın 10 hisse, faiz ve maliyet SONRASI. Nakit = o günün TCMB oranı (sabit %39 değil); maliyet gidiş-dönüş %0,4 × değişen pay.
   Dilim: hesabın %30'u sepet + %70 nakit ↔ tamamı nakit. Kapı: yıllık > nakit VE > XU100, nakde karşı 3 dönem de artı, plasebo ≥ %95. Canlıya kendiliğinden girmez. */
{ const n10 = u10 => (u, t) => u.map(s => [s, F["52 hafta zirveye yakın"](P[s], t)]).filter(x => isFinite(x[1])).sort((a, b) => b[1] - a[1]).slice(0, u10).map(x => x[0]);
  const Z = sec => { let e = 1, tp = 1, dd = 0, n = 1, m = 1, tm = 1, dm = 0, x = 1, prev = new Set(); const fz = []; reb.forEach((t, k) => { const L = sec(U[k], t); if (!L.length) return; const ch = L.filter(s => !prev.has(s)).length / L.length; prev = new Set(L);
    const r = ret(L, t) - 0.004 * ch, c = Math.pow(1 + faizOn(T[t], true) / 365, 30.4) - 1; e *= 1 + r; n *= 1 + c; m *= 1 + 0.3 * r + 0.7 * c; x *= 1 + xr(t); fz.push(r - c);
    tp = Math.max(tp, e); dd = Math.min(dd, e / tp - 1); tm = Math.max(tm, m); dm = Math.min(dm, m / tm - 1); }); return { e, n, m, x, dd: dd * 100, dm: dm * 100, fz }; };
  const R = Z(n10(10)), d3 = [0, 1, 2].map(p => { const w = R.fz.filter((_, k) => Math.floor(k * 3 / R.fz.length) === p); return w.reduce((a, b) => a + b, 0) / w.length * 100; });
  const pz = []; for (let r = 0; r < 500; r++) pz.push(Z(u => { const a = [...u], o = []; while (o.length < 10 && a.length) o.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return o; }).e); const pc = pz.filter(v => v < R.e).length / 5;
  const gec = R.e > R.n && R.e > R.x && d3.every(v => v > 0) && pc >= 95;
  console.log(`\n🧺 ZİRVE 10 SEPETİ (maliyet %0,4, nakit = TCMB) · yıllık %${f(cagr(R.e))} ↔ nakit %${f(cagr(R.n))} ↔ XU100 %${f(cagr(R.x))} · en büyük düşüş (aylık) %${R.dd.toFixed(0)} · nakde karşı aylık fark dönemler ${d3.map(v => f(v)).join(" / ")} puan · plasebo %${pc.toFixed(1)}`);
  console.log(`   %30 sepet + %70 nakit: yıllık %${f(cagr(R.m))} (tamamı nakit %${f(cagr(R.n))}), en büyük düşüş %${R.dm.toFixed(1)}`); console.log(`   KARAR: ${gec ? "✓ kapıyı geçti → kullanıcıya sor" : "✗ kapıyı geçmedi → canlıya girmez"}`); }
if (process.argv.includes("--kaydet")) { const p = new URL("../bot/kural-defteri.json", import.meta.url), K = JSON.parse(readFileSync(p, "utf8"));
  for (const x of sonuc) { K.kurallar = K.kurallar.filter(k => k.ad !== x.ad); K.kurallar.push({ ad: x.ad, kaynak: "tools/faktor.mjs", tarih: new Date().toISOString().slice(0, 10), sonuc: (x.kenar ? "✓ kenar · " : "✗ kenar yok · ") + x.l }); }
  writeFileSync(p, JSON.stringify(K, null, 1)); console.log("kural defterine yazıldı"); }
