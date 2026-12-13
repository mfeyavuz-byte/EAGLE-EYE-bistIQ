// node bot/golge.test.mjs — B6–B8 gölge çıkış · stop yeri · hedef (gerçek işlem değişmez)
import { readFileSync } from "node:fs";
import { cikislar, stoplar, hedefler, karsilastir, golgeTablo, golgeMetni, GOLGE } from "./golge.mjs";
let bad = 0; const ok = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };
const gun = i => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), bar = (i, c, w = 0.5) => ({ ts: Date.UTC(2026, 0, 1 + i), open: c, high: c + w, low: c - w, close: c });
// 30 gün yatay 100, giriş gün 30'da 100 (risk 2 → stop 98), sonra günde +1 tırmanış 12 gün, sonra sert düşüş
const yukari = [...Array.from({ length: 30 }, (_, i) => bar(i, 100)), ...Array.from({ length: 13 }, (_, k) => bar(30 + k, 100 + k)), ...Array.from({ length: 15 }, (_, k) => bar(43 + k, 112 - 3 * k))];
{ const c = cikislar(yukari, 30, { entry: 100, r: 2 });
  ok(c.zaman.R === 5 && c.zaman.gun === 10, `zaman stopu: 10. gün kapanışı (+${c.zaman.R} R)`);
  ok(c.atr3.R > 2 && c.atr3.neden === "stop" && c.ha.R > 0 && c.ema.gun > 12, `iz stoplar tırmanışı taşır ve düşüşte kapatır, EMA 8/21 kesişimi gecikmeli (ATR3 ${c.atr3.R.toFixed(2)} R, EMA ${c.ema.R.toFixed(2)}, HA ${c.ha.R.toFixed(2)})`);
  ok(c.kademe.R === 0.75 && c.kademe.neden === "stop", `kademeli: %25 +1R, %25 +2R, kalan %50 başabaş stopta (${c.kademe.R.toFixed(2)} R)`); }
const dusus = [...Array.from({ length: 30 }, (_, i) => bar(i, 100)), ...Array.from({ length: 20 }, (_, k) => bar(30 + k, 100 - k))];
{ const c = cikislar(dusus, 30, { entry: 100, r: 2 });
  ok(Object.values(c).every(x => x.R <= -0.5 && x.R >= -1.6), "düşen işlemde her kural ilk stop civarında keser (−1R bandı, açılış boşluğu hariç)"); }
{ const s = stoplar([...dusus.slice(0, 31), bar(31, 97), bar(32, 103), ...dusus.slice(33)], 30, { entry: 100, r: 2 });
  ok(s.ilk.vurdu && s.ilk.gurultu && s.dip.mesafe > 0 && s.atr3.mesafe > s.atr2.mesafe, "stop yeri: ilk stop yendi ve fiyat girişi geçti → gürültü stopu; ATR3 > ATR2 mesafe"); }
{ const A = [...Array.from({ length: 10 }, (_, i) => bar(i, 100)), ...Array.from({ length: 20 }, (_, i) => bar(10 + i, 95 + i * 0.5)), ...Array.from({ length: 20 }, (_, k) => bar(30 + k, 104.5 + k))];
  const h = hedefler(A, 30, { entry: 104.5, r: 2 });
  ok(h.r2.neden === "hedef" && h.r2.R >= 2 && h.fib1272 && h.fib1618.R >= h.fib1272.R, `hedef: 2R değdi, Fib 1,618 ≥ 1,272 (${h.fib1272.R.toFixed(2)} / ${h.fib1618.R.toFixed(2)} R)`); }
{ const L = Array.from({ length: 60 }, (_, i) => ({ t: gun(i), gercek: i % 2 ? 1 : -1, iyi: i % 2 ? 1.5 : -0.8, kotu: i % 2 ? 0.5 : -1.2 }));
  const a = karsilastir(L, "iyi"), b = karsilastir(L, "kotu");
  ok(a.fark > 0 && a.p < 0.05 && a.donemPoz === 3 && b.fark < 0 && b.p > 0.5 && karsilastir(L.slice(0, 10), "iyi") === null, "aynı işlemlerde fark: tutarlı iyi kural p<0,05 · 3/3, kötü kural değil, az işlem → yok"); }
{ const M = [{ sym: "X", open: gun(30), close: gun(40), pnl: 1000, lot: 100, notional: 10000, risk: 200 }, { sym: "X", fut: true, open: gun(30) }];
  const G = golgeTablo(M, () => yukari, ts => new Date(ts).toISOString().slice(0, 10));
  ok(G.n === 1 && G.gercekR === 5 && /GÖLGE ÇIKIŞLAR/.test(golgeMetni(G)) && /STOP YERİ/.test(golgeMetni(G)) && /HEDEF/.test(golgeMetni(G)), "simülatör işlemi gölge tabloya: giriş = tutar/lot, R = kâr/risk, vadeli hariç, metin üç bölüm"); }
{ const S = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), Y = readFileSync(new URL("../.github/workflows/deney.yml", import.meta.url), "utf8");
  ok(/--golge=/.test(S) && /golgeTablo\(/.test(S) && /GOLGE\)/.test(Y) && /"ERKEN", "GOLGE"[,\]]/.test(Y), "simülatör --golge ile tabloyu yazar, bulutta olay türü GOLGE"); }
console.log(bad ? `✗ ${bad} hata` : "✓ gölge çıkış testleri geçti"); process.exit(bad ? 1 : 0);
