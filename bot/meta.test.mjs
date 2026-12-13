import { egit, metaP, vek } from "./meta.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
let z = 3; const r = () => (z = (z * 16807) % 2147483647) / 2147483647;
const T = Array.from({ length: 400 }, () => { const er = r(), br = r() < 0.5; return { feat: { er, breakout: br, conf: 50 }, pnl: (er * 0.6 + (br ? 0.3 : 0) + r() * 0.5) > 0.7 ? 10 : -10 }; });
const M = egit(T), hi = metaP(M, { er: 0.95, breakout: true, confidence: 50 }), lo = metaP(M, { er: 0.05, breakout: false, confidence: 50 });
ok(M && M.n === 400 && hi > 0.6 && lo < 0.4 && egit(T.slice(0, 10)) === null && metaP(null, {}) === 0.5 && vek({}).length === 8, `meta-etiket: geçmişle eğitilen model iyi adaya yüksek (${hi.toFixed(2)}), kötüye düşük (${lo.toFixed(2)}) olasılık; < 40 işlem → model yok`);
console.log(fail ? `✗ ${fail} hata` : "✓ meta testleri geçti"); process.exit(fail ? 1 : 0);
