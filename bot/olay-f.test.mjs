// node bot/olay-f.test.mjs — F21–F24: tavan serisi, açılış boşluğu, ek olaylar, XU100 faktör alfası
import { readFileSync } from "node:fs";
import { OLAYLAR, tavanSeri, tavanKapanis, olayOlc, olayMetni } from "./olay-f.mjs";
import { xuAlfa, xuAlfaSatir } from "./qt.mjs";
let bad = 0; const ok = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };
const b = (i, o, h, l, c) => ({ ts: Date.UTC(2020, 0, 1 + i), open: o, high: h, low: l, close: c, volume: 1000 }), gun = ts => new Date(ts).toISOString().slice(0, 10);
{ const a = [b(0, 100, 100, 100, 100), b(1, 101, 110, 101, 110), b(2, 112, 121, 112, 121), b(3, 133, 133, 120, 125), b(4, 125, 137.5, 125, 128)];
  ok(tavanKapanis(a, 1) && tavanSeri(a, 2) === 2 && OLAYLAR["Tavan 2. gün"](a, 2) && !OLAYLAR["Tavan 1. gün (tavanda kapanış)"](a, 2), "tavan serisi: 2 gün üst üste tavanda kapanış → 2. gün");
  ok(OLAYLAR["Tavan kilidi açıldı (dün tavan, bugün tavanda açılıp −%2+)"](a, 3), "kilit açılması: dün tavan, bugün tavanda açılıp %2+ geri");
  ok(OLAYLAR["Tavana değip döndü (kapanış tepeden −%2+)"](a, 4) && !tavanKapanis(a, 4), "tavana değip dönme ≠ tavanda kapanış");
  ok(OLAYLAR["Açılış boşluğu ≥ +%3 (açılış seansı dengesizliği)"](a, 3) && OLAYLAR["Açılış ≥ +%3, kapanış açılışın altında (boşluk satıldı)"](a, 3), "açılış boşluğu ve satılan boşluk"); }
{ let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 400, IDX = Array.from({ length: N }, (_, i) => b(i, 100, 100, 100, 100)), D = {};
  for (let k = 0; k < 30; k++) { let c = 50; D["H" + k] = Array.from({ length: N }, (_, i) => { const t = k < 10 && i % 20 === 5, o = c; c = t ? c * 1.1 : c * (1 + (r() - 0.5) * 0.02 + (k < 10 && i % 20 > 5 && i % 20 <= 15 ? 0.008 : 0)); return b(i, o, t ? c : Math.max(o, c), Math.min(o, c), c); }); }
  const R = olayOlc({ D, IDX }, gun, { bas: "2020-01-01", ek: { H1: { temettu: new Set([gun(Date.UTC(2020, 0, 51))]) } } }), t1 = R.olay.find(o => o.olay === "Tavan 1. gün (tavanda kapanış)"), ac = R.olay.find(o => /1\. gün.*ertesi açılış/.test(o.olay));
  ok(t1.n > 150 && t1.fark10 > 0 && t1.karar === "✓" && ac && ac.n === t1.n, `sentetik kenar: tavandan sonra 10 gün yükselen seri → ✓ (n ${t1.n}, fark ${t1.fark10}) · ertesi açılış girişi ayrıca ölçülür`);
  ok(R.olay.find(o => /Temettü/.test(o.olay)).karar === "· az olay" && R.olay.find(o => /Bedelsiz/.test(o.olay)).karar === "· olay/veri yok" && /F21–F23/.test(olayMetni(R)), "ek olay verisi yoksa 'veri yok', azsa karar yok"); }
{ const X = new Map(), L = []; let x = 1000, e = 1e5; for (let i = 0; i < 300; i++) { const d = gun(Date.UTC(2020, 0, 1 + i)), rx = Math.sin(i) * 0.01; x *= 1 + rx; e *= 1 + 0.5 * rx + 0.0004 + Math.cos(i * 3) * 0.0005; X.set(d, x); L.push({ d, eq: e }); }
  const A = xuAlfa(L, X); ok(A && Math.abs(A.beta - 0.5) < 0.02 && Math.abs(A.alfa - 10.08) < 1.5 && A.t > 2 && /anlamlı/.test(xuAlfaSatir(A)) && xuAlfa(L.slice(0, 10), X) === null, `XU100 alfası: β ${A.beta} (0,5) · yıllık α ${A.alfa}% (≈ 0,04 × 252)`); }
{ const P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), K = readFileSync(new URL("../tools/karne.mjs", import.meta.url), "utf8"), H = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8"), Y = readFileSync(new URL("../.github/workflows/deney.yml", import.meta.url), "utf8");
  ok(/alfa: xuAlfa\(r\.st\.equityLog/.test(P) && /xuAlfaSatir\(A\)/.test(K) && /BT\.alfa\?/.test(H) && /OLAYF\)/.test(Y) && /"GOLGE", "OLAYF"\]/.test(Y) && /matrix\.is\.sen == 'OLAYF'/.test(Y), "alfa: simülatör Backtest JSON + site + karne; OLAYF bulutta 2017 önbelleğiyle"); }
console.log(bad ? `✗ ${bad} hata` : "✓ F olay ve alfa testleri geçti"); process.exit(bad ? 1 : 0);
