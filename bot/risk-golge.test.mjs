// node bot/risk-golge.test.mjs — D12–D16 portföy riski gölgesi (işlem değişmez)
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { ledoitWolf, ozDeger, etkinBahis, garch11, garchCarpan, varEs, beta, portfoyRisk, portfoyRiskSatir, devreKesici, wilsonAlt, kellyAlt, RG } from "./risk-golge.mjs";
let bad = 0; const ok = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };
let s = 11; const u = () => (s = (s * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());

{ const e = ozDeger([[2, 1], [1, 2]]).sort(); ok(Math.abs(e[0] - 1) < 1e-9 && Math.abs(e[1] - 3) < 1e-9, "öz değer (Jacobi): [[2,1],[1,2]] → 1 ve 3"); }
{ const bag = Array.from({ length: 120 }, () => Array.from({ length: 5 }, () => g() * 0.02)), es = Array.from({ length: 120 }, () => { const m = g() * 0.02; return Array.from({ length: 5 }, () => m + g() * 0.002); });
  const a = etkinBahis(ledoitWolf(bag).S, Array(5).fill(0.2)), b = etkinBahis(ledoitWolf(es).S, Array(5).fill(0.2));
  ok(a.enb > 3.5 && b.enb < 1.5 && !a.yedek && ledoitWolf(bag).delta >= 0 && ledoitWolf(bag).delta <= 1, `etkin bağımsız bahis: 5 bağımsız hisse ≈ ${a.enb.toFixed(1)}, aynı yönlü 5 hisse ≈ ${b.enb.toFixed(1)}`);
  ok(etkinBahis([[1, 0], [0, 1e-12]], [0.5, 0.5]).yedek, `koşul sayısı > ${RG.KOND} → köşegen yedeği`); }
{ let h = 1e-4; const r = []; for (let i = 0; i < 600; i++) { const x = Math.sqrt(h) * g(); r.push(x); h = 1e-5 + 0.12 * x * x + 0.8 * h; }
  const G = garch11(r); ok(G && G.alpha >= 0.04 && G.alpha <= 0.2 && G.beta >= 0.7 && G.sigma > 0 && garchCarpan(0.04, 0.02) === RG.G_ALT && garchCarpan(0.001, 0.02) === RG.G_UST && garch11(r.slice(0, 30)) === null, `GARCH(1,1): α ${G.alpha} · β ${G.beta} (gerçek 0,12 / 0,80) · boyut çarpanı [0,5 · 1,5]`); }
{ const r = Array.from({ length: 100 }, (_, i) => i < 5 ? -0.05 : 0.001), v = varEs(r); ok(v.var === 0.05 && v.es === 0.05 && Math.abs(beta(r.map(x => 2 * x), r) - 2) < 1e-9, "VaR/ES %95: en kötü 5 gün −%5 · beta 2 kat hareket → 2"); }
{ const xu = Array.from({ length: 80 }, () => g() * 0.01), L = [{ sym: "A", w: 0.3, r: xu.map(x => 1.5 * x) }, { sym: "B", w: 0.2, r: xu.map(x => 0.5 * x + g() * 0.005) }], P = portfoyRisk(L, xu);
  ok(P.n === 2 && Math.abs(P.maruz - 0.5) < 1e-9 && P.stres < -0.025 && P.stres > -0.03 && /XU100 −%5 günde/.test(portfoyRiskSatir(P)) && portfoyRisk([], xu) === null, `canlı portföy: maruziyet %50, XU100 −%5 stresi ${(P.stres * 100).toFixed(2)}% (≈ 0,3×1,5 + 0,2×0,5)`); }
{ const G = Array.from({ length: 300 }, (_, i) => ({ d: (i < 150 ? "2020" : "2021") + "-01-01", r: i >= 50 && i < 80 ? [-0.03, -0.03] : [0.004, 0.004, 0.004, 0.004, 0.004, 0.004] }));
  const C = devreKesici(G); ok(C.kesikGun > 0 && C.mddCb < C.mddDuz && C.yil["2020"] && C.yil["2021"] && C.gun === 300, `devre kesici gölgesi (kaldıraçsız): düşüş ${C.mddDuz}% → ${C.mddCb}%, ${C.kesikGun} gün yarı maruziyet, yıl yıl bileşik`);
  ok(devreKesici([{ d: "2020-01-02", r: [0.1] }]).duz === 2, "ağırlık min(SIZE, 1/açık işlem): tek pozisyon %20 ile sınırlı (kaldıraç yok)"); }
{ ok(Math.abs(wilsonAlt(50, 100) - 0.4183) < 0.002 && wilsonAlt(0, 0) === 0, "Wilson alt ucu: 50/100 → ≈ 0,418");
  const K = kellyAlt([...Array(30).fill(2), ...Array(20).fill(-1)]); ok(K.f > K.fAlt && K.fAlt > 0 && Math.abs(K.f - 0.4) < 1e-9, `Kelly alt sınırı: f* ${K.f.toFixed(2)} → alt ${K.fAlt.toFixed(2)} (tek kaynak qt.kelly)`); }
{ const R = botKaynak(), P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), Y = readFileSync(new URL("../.github/workflows/deney.yml", import.meta.url), "utf8");
  ok(/portfoyRiskCanli\(await gistGet\(PAPER_FILE, null\), fetchDaily\)/.test(R) && /_site\.portRisk = P/.test(R) && /--riskg=/.test(P) && /--riskg=out\/\$ID-risk\.json/.test(Y) && /var PR=d\.portRisk/.test(readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8")), "canlı özet satırı + site bölümü (portRisk), simülatör --riskg, bulut GOLGE koşusunda"); }
{ const T = readFileSync(new URL("./trader.mjs", import.meta.url), "utf8"), P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8");
  ok(/const rmG = cfg\.garchF \? cfg\.garchF\(sig\.sym\) : 1/.test(T) && /RISK_PCT \* rm \* rmG/.test(T) && /\["GARCH", .*\{ garch: 0\.03 \}\]/.test(P) && /j = upto\(a, GD\) - 1/.test(P), "GARCH deneyi: yalnız cfg.garch ile (canlıda kapalı), σ giriş gününden ÖNCEKİ kapanışlarla"); }
console.log(bad ? `✗ ${bad} hata` : "✓ portföy riski gölgesi testleri geçti"); process.exit(bad ? 1 : 0);
