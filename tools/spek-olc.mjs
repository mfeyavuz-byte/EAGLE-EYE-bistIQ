// 📐 ÇOKLU PİYASA SPESİFİKASYONU → BIST OLAY ÖLÇÜMÜ (2026-12-12, kullanıcı "bist için uyarlanabilecekleri … derin düşünerek … önerilerle gel"; arsiv/oneriler/ONERILER-SPEK.md)
// Ağ YOK, 2 yıllık önbellek (~/.cache/eagle-sim-2y.json). Olay günü KAPANIŞTA giriş (KP canlıda açık), 1/5/10 gün sonra XU100'e göre fazla getiri, %0,2 maliyet düşülür.
// Kıyas: 3 dönem (takvim üçte biri) + PLASEBO (aynı hisseler, rastgele gün, 500 tekrar → olayın yüzdeliği). Parametreler spesifikasyondaki değerler, baştan sabit.
// Evrenin ortalaması zaten XU100 gerisinde (küçük hisseler + maliyet) → asıl ölçü "FARK": olay − aynı dönemde rastgele gün (dönem ağırlıklı plasebo).
// Karar: ✓ = 10g fark > 0, 3 dönemde fark +, plasebo ≥ %95 · ✓ kaçın = fark < 0, 3 dönem −, plasebo ≤ %5 · ≈ = yön var, şart eksik · ✗ = yön yok
import { readFileSync, writeFileSync } from "node:fs";
import { ema } from "../bot/swing.mjs";
const C = JSON.parse(readFileSync(process.env.HOME + "/.cache/eagle-sim-2y.json", "utf8")), COST = 0.2;
const day = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), XM = new Map(C.IDX.map(r => [day(r.ts), r.close])), XD = C.IDX.map(r => day(r.ts));
const t1 = XD[Math.floor(XD.length / 3)], t2 = XD[Math.floor(XD.length * 2 / 3)], per = d => d < t1 ? 0 : d < t2 ? 1 : 2, H = [1, 5, 10];
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const fz = (a, j, h) => { const k = j + h; if (k >= a.length) return null; const x0 = XM.get(day(a[j].ts)), x1 = XM.get(day(a[k].ts)); return x0 && x1 ? (a[k].close / a[j].close - x1 / x0) * 100 - COST : null; };
/* göstergeler (tüm seri bir kez; j günündeki değer yalnız ≤ j mumlarından: EMA/ATR/HA geriye dönük özyinelemeli, sızıntı yok) */
function hazir(a) {
  const c = a.map(b => b.close), e8 = ema(c, 8), e21 = ema(c, 21), e200 = ema(c, 200), m12 = ema(c, 12), m26 = ema(c, 26), mac = m12.map((x, i) => x - m26[i]), sig = ema(mac, 9);
  const ha = []; a.forEach((b, i) => { const hc = (b.open + b.high + b.low + b.close) / 4, ho = i ? (ha[i - 1].o + ha[i - 1].c) / 2 : (b.open + b.close) / 2; ha.push({ o: ho, c: hc }); });
  const tr = a.map((b, i) => i ? Math.max(b.high - b.low, Math.abs(b.high - a[i - 1].close), Math.abs(b.low - a[i - 1].close)) : b.high - b.low), atr = []; tr.forEach((t, i) => atr.push(i < 10 ? null : i === 10 ? tr.slice(1, 11).reduce((p, q) => p + q, 0) / 10 : (atr[i - 1] * 9 + t) / 10));
  /* UT Bot (key 1, ATR 10, kaynak Heikin-Ashi kapanışı): ATR izleyen stop, kaynak stopu yukarı keserse AL */
  const ut = [], src = ha.map(h => h.c), utAl = new Array(a.length).fill(false);
  for (let i = 0; i < a.length; i++) { const n = atr[i] ? 1 * atr[i] : null; if (n == null) { ut.push(src[i]); continue; } const p = ut[i - 1], s = src[i], s1 = src[i - 1];
    ut.push(s > p && s1 > p ? Math.max(p, s - n) : s < p && s1 < p ? Math.min(p, s + n) : s > p ? s - n : s + n); utAl[i] = s1 <= p && s > ut[i] && s > p; }
  const v20 = i => { let t = 0; for (let k = i - 20; k < i; k++) t += a[k].volume || 0; return t / 20; };
  return { c, e8, e21, e200, mac, sig, ha, utAl, v20 };
}
const OLAY = {
  "Momentum +%2…7,5, hacim ≥2×": (a, g, j) => { const r = a[j].close / a[j - 1].close - 1; return r >= 0.02 && r < 0.075 && (a[j].volume || 0) >= 2 * g.v20(j); },
  "Günlük ≥ +%7,5 (tavana yakın)": (a, g, j) => a[j].close / a[j - 1].close - 1 >= 0.075,
  "  ↳ +%7,5…9,5 (dolabilir)": (a, g, j) => { const r = a[j].close / a[j - 1].close - 1; return r >= 0.075 && r < 0.095; },
  "  ↳ ≥ +%9,5 (tavan, kapanışta dolmayabilir)": (a, g, j) => a[j].close / a[j - 1].close - 1 >= 0.095 && a[j].close >= a[j].high * 0.999,
  "HA yeşile döndü + MACD yukarı kesti": (a, g, j) => g.ha[j].c > g.ha[j].o && g.ha[j - 1].c <= g.ha[j - 1].o && [j, j - 1].some(k => g.mac[k] > g.sig[k] && g.mac[k - 1] <= g.sig[k - 1]),
  "UT Bot AL (1, 10, HA)": (a, g, j) => g.utAl[j],
  "EMA bulutu yeşile döndü (8 > 21)": (a, g, j) => g.e8[j] > g.e21[j] && g.e8[j - 1] <= g.e21[j - 1],
  "200 EMA yukarı geri kazanım": (a, g, j) => j >= 200 && g.c[j] > g.e200[j] && g.c[j - 1] <= g.e200[j - 1],
  "200 EMA altında (5 günde bir)": (a, g, j) => j >= 200 && g.c[j] < g.e200[j] && j % 5 === 0,
};
const EV = Object.fromEntries(Object.keys(OLAY).map(k => [k, []])), HAM = [[], [], []];
for (const [s, a] of Object.entries(C.D)) { if (!a || a.length < 260 || /^XU/.test(s)) continue; const g = hazir(a);
  for (let j = 60; j < a.length - 10; j++) { if (!(a[j - 1].close > 0)) continue; const x = H.map(h => fz(a, j, h)); if (x[2] == null) continue; HAM[per(day(a[j].ts))].push(x[2]);
    for (const [k, f] of Object.entries(OLAY)) if (f(a, g, j)) EV[k].push({ s, j, d: day(a[j].ts), x }); } }
const ort = v => v.length ? v.reduce((p, q) => p + q, 0) / v.length : 0, f2 = x => (x >= 0 ? "+" : "") + x.toFixed(2);
console.log(`📐 Spesifikasyon → BIST olay ölçümü · ${Object.keys(C.D).length} hisse · ${XD[0]} → ${XD.at(-1)} · kapanışta giriş, XU100'e göre fazla getiri %, maliyet %${COST} düşülmüş\n`);
const BZ = HAM.map(ort); console.log("rastgele gün 10g (dönem 1|2|3): " + BZ.map(f2).join(" | ") + "  ← fark bunlara göre\n");
console.log("olay                                   n     1g      5g     10g   10g FARK   fark dönem (1|2|3)            plasebo  karar");
const out = [];
for (const [k, L] of Object.entries(EV)) { if (!L.length) { console.log(k.padEnd(38), "olay yok"); continue; }
  const m = H.map((_, i) => ort(L.map(e => e.x[i]).filter(v => v != null))), P = [0, 1, 2].map(p => ort(L.filter(e => per(e.d) === p).map(e => e.x[2]))), Pn = [0, 1, 2].map(p => L.filter(e => per(e.d) === p).length);
  const M = []; for (let r = 0; r < 500; r++) { let t = 0; for (let p = 0; p < 3; p++) for (let q = 0; q < Pn[p]; q++) t += HAM[p][Math.floor(rnd() * HAM[p].length)]; M.push(t / L.length); }
  const pm = ort(M), fk = m[2] - pm, D = P.map((v, i) => Pn[i] ? v - BZ[i] : null), yz = M.filter(v => v < m[2]).length / M.length * 100;
  const art = D.every(v => v != null && v > 0), eks = D.every(v => v != null && v < 0);
  const kr = fk > 0 ? (art && yz >= 95 ? "✓" : "≈") : (eks && yz <= 5 ? "✓ kaçın" : yz <= 5 ? "≈ kaçın" : "✗");
  console.log(`${k.padEnd(38)} ${String(L.length).padStart(5)}  ${m.map(f2).map(v => v.padStart(6)).join("  ")}   ${f2(fk).padStart(6)}   ${D.map((v, i) => (v == null ? "-" : f2(v)) + "(" + Pn[i] + ")").join(" | ").padEnd(28)} %${yz.toFixed(0).padStart(3)}    ${kr}`);
  out.push({ olay: k, n: L.length, g1: +m[0].toFixed(2), g5: +m[1].toFixed(2), g10: +m[2].toFixed(2), fark10: +fk.toFixed(2), farkDonem: D.map(v => v == null ? null : +v.toFixed(2)), plasebo: +yz.toFixed(1), karar: kr }); }
writeFileSync(new URL("../bot/spek-olc.json", import.meta.url), JSON.stringify({ tarih: new Date().toISOString().slice(0, 10), pencere: [XD[0], XD.at(-1)], olay: out }, null, 1));
if (process.argv.includes("--kaydet")) { const f = new URL("../bot/kural-defteri.json", import.meta.url), D = JSON.parse(readFileSync(f, "utf8")), T = new Date().toISOString().slice(0, 10);
  for (const r of out) D.kurallar.push({ ad: "olay: " + r.olay.trim(), kaynak: "tools/spek-olc.mjs", tarih: T, pencere: `${XD[0]}→${XD.at(-1)} (2 yıl önbellek)`, n: r.n, sonuc: `${r.karar} · 10g fark ${r.fark10} · dönem ${r.farkDonem.join("/")} · plasebo %${r.plasebo}` });
  writeFileSync(f, JSON.stringify(D, null, 1)); console.log("→ bot/kural-defteri.json'a " + out.length + " satır yazıldı"); }
