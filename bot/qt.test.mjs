// bot/qt.mjs ↔ qtmath altın değerleri (bot/qt-altin.json, üretici: python3 -E tools/qt-altin.py <qtmath klasörü>)
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import * as Q from "./qt.mjs";
const A = JSON.parse(readFileSync(new URL("./qt-altin.json", import.meta.url), "utf8"));
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const yak = (a, b, t = 1e-9) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= t * Math.max(1, Math.abs(b));
const her = (L, f, t) => L.every(x => yak(f(x), x.at(-1), t));
ok(her(A.ncdf, ([x]) => Q.ncdf(x), 1e-12) && her(A.nppf, ([p]) => Q.nppf(p), 1e-9), "qtmath altın: normal dağılım cdf/ppf (scipy ile ±1e-9)");
ok(her(A.emax, ([n, s]) => Q.expMaxSharpe(n, s)) && her(A.psr, ([a, b, n, s, k]) => Q.psr(a, b, n, s, k)) && her(A.dsr, ([a, t, s, n, sk, ku]) => Q.dsr(a, t, s, n, sk, ku)), "qtmath altın: beklenen maks. Sharpe, PSR, DSR");
ok(yak(Q.sharpeTAuto(A.r1), A.tauto[0]) && yak(Q.sharpeTAuto(A.r2, 5), A.tauto[1]) && her(A.reqN, ([s, t]) => Q.reqN(s, t)), "qtmath altın: Lo (2002) Sharpe t-istatistiği, gereken örnek sayısı");
ok(her(A.kelly, ([p, b]) => Q.kelly(p, b)) && yak(Q.sharpe(A.r1), A.sharpe[0]) && yak(Q.annSharpe(Q.sharpe(A.r1)), A.sharpe[1]) && yak(Q.maxDD(A.eq), A.maxdd), "qtmath altın: Kelly (kelly_fraction), Sharpe, yıllık Sharpe, maks. düşüş");
{ const m = Q.moments(A.r1); ok(yak(m.skew, A.mom[0]) && yak(m.kurt, A.mom[1]), "qtmath altın: çarpıklık / basıklık (scipy yanlı, Pearson)"); }
{ const s = Q.stationary(A.P), f = Q.hmmFilter(A.r2, A.P, A.mu, A.sd); ok(s.every((v, i) => yak(v, A.stat[i])) && f.length === A.filt.length && f.every((r, t) => r.every((v, i) => yak(v, A.filt[t][i], 1e-9))), "qtmath altın: HMM durağan dağılım ve nedensel süzgeç (360 gün)"); }
{ const F = Q.hmmFit(A.r2, 2, 200), t = 1e-4; ok(F && F.mu.every((v, i) => yak(v, A.fit.mu[i], t)) && F.sd.every((v, i) => yak(v, A.fit.sd[i], t)) && F.P.every((r, i) => r.every((v, j) => yak(v, A.fit.P[i][j], t))) && yak(F.ll, A.fit.ll, 1e-6),
  `qtmath altın: HMM Baum-Welch (sarsıntısız başlangıç, ±1e-4) · ort ${F?.mu.map(x => x.toFixed(4))} σ ${F?.sd.map(x => x.toFixed(4))}`); }
ok([Q.sharpe([1, 1, 1]), Q.sharpe([NaN, 1]), Q.psr(0.1, 0, 1), Q.kelly(1.2), Q.kelly(0.5, 0), Q.maxDD([1, -1]), Q.esHist([1, 2]), Q.hmmFit([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), Q.hmmFilter([0.1], [[0.5, 0.6], [0.5, 0.5]], [0, 0], [1, 1]), Q.farkDSR([1], [1], 5), Q.riskKarti([1, 2])].every(x => x === null),
  "bozuk veri: sıfır varyans, NaN, kısa seri, geçersiz olasılık, tekil girdi → çökmeden null");
{ const r = [-0.05, -0.04, ...new Array(38).fill(0.001)]; ok(Q.esHist(r, 0.95) === 0.045 && Q.esHist(r, 0.975) === 0.05, "tarihsel ES: en kötü %5 dilimin ortalaması (40 günde 2 gün → %4,5)"); }
{ const rB = A.r1.slice(0, 250), rS = rB.map((x, i) => x + (i % 2 ? 0.0012 : -0.001)), f1 = Q.farkDSR(rS, rB, 1), f60 = Q.farkDSR(rS, rB, 60);
  ok(f1 && f60 && f1.dsr > 0.8 && f60.dsr < 0.3 && f1.dsr === f1.psr0 && f60.sr0 > 0, `deney kapısı DSR: deneme sayısı arttıkça şans payı büyür (1 deneme ${(f1?.dsr * 100).toFixed(1)} → 60 deneme ${(f60?.dsr * 100).toFixed(1)})`); }
{ const k = Q.riskKarti(A.eq); ok(k && yak(k.dd, +(A.maxdd * 100).toFixed(2), 1e-12) && k.gun === 299 && k.psr > 0 && k.psr <= 100, `risk kartı: Sharpe ${k?.sharpe}, Lo t ${k?.t}, PSR %${k?.psr}, maks. düşüş %${k?.dd}, ES95 %${k?.es95}`); }
{ const c = [100]; for (const x of A.r2) c.push(c.at(-1) * Math.exp(x));   /* r2: 150 gün sakin, 60 gün çalkantı (σ %2,5), 150 gün sakin */
  const a = Q.hmmSon(c), b = Q.hmmSon(c.slice(0, 201)); ok(a != null && b != null && b > 0.5 && a < 0.5 && Q.hmmSon(c.slice(0, 50)) === null && Q.hmmSon(c.slice(0, 201)) === b, `HMM süzgeci: sakin dönem sonunda P(çalkantı) ${a}, çalkantının içinde ${b}, kısa seri null, tekrar çağrı önbellekten`); }
{ const { kellyCarpan } = await import("./atif.mjs"), M = (s, r, n) => Array.from({ length: n }, () => ({ setup: s, pnl: r * 100, risk: 100 }));
  const iyi = [...M("trend", 2, 8), ...M("trend", -1, 7)], kotu = [...M("dip", 0.5, 4), ...M("dip", -1, 11)];
  const k1 = kellyCarpan("trend", iyi), k2 = kellyCarpan("trend", iyi, { tavan: 2 }), k0 = kellyCarpan("dip", kotu), az = kellyCarpan("trend", iyi.slice(0, 9));
  ok(k1 === 1 && k2 > 1 && k2 <= 2 && k0 === 0 && az === 1, `Kelly boyutu: güçlü kurulum KEL ${k1} / KEL2 ${k2?.toFixed(2)} (tavan 2), eksi kenar ${k0} (giriş yok), kanıt < 10 → ${az}`); }
{ const R = botKaynak(), S = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), H = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
  ok(/cfg\.kelly \? kellyCarpan\(/.test(R) && /cfg\.hmm === "dip"/.test(R) && /cfg\.hmm === "savunma" && mkt\.xuHmm > 0\.5/.test(R) && /xuHmm: hmmSon\(idxRows/.test(R) && /\["KEL", /.test(S) && /\["HMD", /.test(S) && /risk: riskKarti\(/.test(S) && /BT\.risk\?/.test(H),
    "HMM süzgeci + Kelly deneyleri yalnız cfg bayrağıyla (canlıda kapalı), site Backtest risk satırı bağlı"); }
{ const dus = Array.from({ length: 20 }, (_, i) => i % 5 ? 0.01 : -0.05), ayni = { w: 0.2, r: dus }, ters = { w: 0.2, r: dus.map(x => -x) };
  const e1 = Q.portES([ayni]), e2 = Q.portES([ayni, ayni]), eh = Q.portES([ayni, ters]), f = Q.esPay([ayni], { w: 0.2, r: dus }, 0.015), f0 = Q.esPay([ayni, ayni, ayni], ayni, 0.01);
  ok(Math.abs(e1 - 0.01) < 1e-12 && Math.abs(e2 - 0.02) < 1e-12 && eh === 0 && Math.abs(f - 0.5) < 1e-4 && f0 === 0 && Q.esPay([], ayni, 0.05) === 1 && Q.portES([{ w: 0.2, r: [0.1, NaN] }]) === 0,
    `portföy kötü gün bütçesi: tek poz ES %${(e1 * 100).toFixed(1)}, aynı yönlü iki poz %${(e2 * 100).toFixed(1)}, ters yönlü 0 (çeşitlendirme), bütçe %1,5 → aday payı ${f.toFixed(2)}, bütçe doluysa 0, bozuk veri 0`); }
console.log(fail ? `✗ ${fail} hata` : "✓ qtmath testleri geçti"); process.exit(fail ? 1 : 0);
