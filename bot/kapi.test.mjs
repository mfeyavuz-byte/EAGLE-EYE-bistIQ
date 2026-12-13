// 🚪 ortak ölçüm kapısı testi (2026-12-08, #171)
import { pDeger, bh, blokPlasebo, plaseboGecti, ikiOlcum, kararlilik, kapiKarar, yonOf, tohum } from "./kapi.mjs";
import { readFileSync } from "node:fs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
ok(pDeger(97) === 0.03 && pDeger(100) === 0.0005 && pDeger(null) === null, "p-değeri: olasılık %97 → 0,03 · %100 → en az 1/2000");
ok(JSON.stringify(bh([0.01, 0.04, 0.03, 0.2], 0.1)) === "[true,true,true,false]", "BH: q=0,10, 4 deneme (sıralı eşik k·q/m)");
ok(JSON.stringify(bh([0.03, null, null, null, null, null, null, null, null, null], 0.1)) === "[false,false,false,false,false,false,false,false,false,false]", "BH: 10 denemede tek p=0,03 geçmez (çoklu deneme cezası)");
ok(bh([0.004, ...Array(9).fill(null)], 0.1)[0] === true, "BH: 10 denemede p=0,004 geçer");
const r = tohum(1), a = [r(), r()], r2 = tohum(1); ok(a[0] === r2() && a[1] === r2(), "tohumlu üreteç tekrarlanabilir");
const n = 400, g = [...Array(n)].map((_, i) => Math.sin(i / 3) * 0.01), iyi = g.map(x => x > 0.005 ? 1 : 0), ort = (b, G) => { let s = 0, c = 0; b.forEach((v, i) => { if (v) { s += G[i]; c++; } }); return c ? s / c : 0; };
const P1 = blokPlasebo(iyi, g, ort), r3 = tohum(7), P2 = blokPlasebo(g.map(() => (r3() < 0.3 ? 1 : 0)), g, ort);
ok(P1.yuzdelik >= 95 && P1.p <= 0.05, `blok plasebo: gerçek kenar %${P1.yuzdelik} (p ${P1.p})`);
ok(P2.yuzdelik < 95, `blok plasebo: rastgele işaret %${P2.yuzdelik} → geçmez`);
ok(blokPlasebo([1, 0, 1], [1, 2, 3], ort) === null, "kısa seri → plasebo yok (null)");
ok(plaseboGecti(95) && !plaseboGecti(94.9) && !plaseboGecti(null), "plasebo eşiği %95, null → RED");
ok(yonOf("✓ ...") === 1 && yonOf("≈ x") === 1 && yonOf("✗ x") === -1, "yön: ✓/≈ olumlu, ✗ olumsuz");
ok(ikiOlcum(null, 1) === null && ikiOlcum({ sonuc: "✗ x" }, 1) === false && ikiOlcum({ yon: 1 }, 1) === true, "iki ölçüm: ilk / ters / aynı");
ok(kararlilik([{ sonuc: "✓ a" }, { sonuc: "✗ b" }, { sonuc: "≈ c" }]) === "✓✗≈", "kararlılık etiketi");
ok(kapiKarar("✓", { bhOk: false, iki: true }).karar === "≈" && kapiKarar("✓", { bhOk: true, iki: false }).karar === "≈" && kapiKarar("✓", { bhOk: true, iki: null }).karar === "✓" && kapiKarar("✗", { bhOk: true }).karar === "✗", "kapı yalnız sıkılaştırır (✓ → ≈), ✗'i geçirmez");
const D = readFileSync(new URL("../tools/deney.mjs", import.meta.url), "utf8");
ok(/from "\.\.\/bot\/kapi\.mjs"/.test(D) && /kapiKarar\(gec0/.test(D) && /deneme: DEN \+ 1, p, yon, bh: bhOk, iki/.test(D), "deney: kapı kararı + kayıtta p / yön / BH / iki ölçüm");
ok(kapiKarar("✓", { bhOk: true, iki: null, dsr: 0.97 }).karar === "✓" && /deflated Sharpe %80/.test(kapiKarar("✓", { bhOk: true, iki: true, dsr: 0.8 }).neden) && kapiKarar("✓", { bhOk: true, iki: null }).karar === "✓" && kapiKarar("✗", { bhOk: true, dsr: 0.1 }).karar === "✗"
  && /farkDSR\(rx, rb, L\.kurallar\.filter/.test(D) && /dsr: \+DS\.dsr/.test(D), "deney kapısı deflated Sharpe: ✓ için DSR ≥ %95 (deneme sayısı = tüm deney kayıtları), hesaplanamazsa şart yok, kayıtta dsr");
{ const { yillikKarar } = await import("./kapi.mjs"), Y = (a, dd = 5) => ({ y: Object.fromEntries(a.map((v, i) => [2017 + i, { isl: v, dd }])) });
  const B = Y([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), iyi = yillikKarar(Y([1, 1, 1, 1, 1, 1, 1, -1, -1, -1]), B), sansli = yillikKarar(Y([90, -1, -1, -1, -1, -1, -1, 1, 1, 1]), B), riskli = yillikKarar(Y([2, 2, 2, 2, 2, 2, 2, 2, 2, 2], 9), B), kotu = yillikKarar(Y([-1, -1, -1, -1, -1, -1, 1, 1, 1, 1]), B);
  const c = iyi.karar === "✓" && sansli.karar === "✗" && riskli.karar === "≈" && kotu.karar === "✗" && yillikKarar(Y([1, 1]), Y([0, 0])) === null;
  ok(c, "yıllık tutarlılık: 7/10 ✓ · tek büyük yılla toplam ama 3/10 ✗ · her yıl iyi ama düşüş +4 puan ≈ · 4/10 ✗ · 2 yıl veri yok"); }
{ const { kumeBoot } = await import("./kapi.mjs"); const v = [], k = [], vi = [], ki = []; let z = 1; const r = () => (z = (z * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let c = 0; c < 40; c++) { const m = r() * 2 + 0.15; for (let j = 0; j < 50; j++) { v.push(m + r() * 0.1); k.push(c); vi.push(m + r() * 0.1); ki.push(c * 50 + j); } }
  const K = kumeBoot(v, k), I = kumeBoot(vi, ki), K2 = kumeBoot(v, k);
  ok(K && I && K.kume === 40 && I.kume === 2000 && K.pct < I.pct && I.pct > 99 && K.pct === K2.pct && kumeBoot([1, 2], [1, 2]) === null, `kümeli bootstrap: aynı bloktaki 50 olay tek küme sayılır (40 küme %${K?.pct} ↔ bağımsız sanılırsa %${I?.pct}), tohumla aynı sonuç, < 10 küme null`); }
console.log(fail ? `✗ ${fail} hata` : "✓ ölçüm kapısı testleri geçti"); process.exit(fail ? 1 : 0);
