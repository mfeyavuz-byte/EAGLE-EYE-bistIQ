// 🎯 META-ETİKET (#255, ABD metalabel.mjs): AL adayının "kârla kapanır mı" olasılığı. Saf JS lojistik regresyon, 8 özellik, L2 cezalı.
// Yalnız GEÇMİŞ yılların kapanan işlemleriyle eğitilir (portfolio-sim --yillik: yıl Y için Y'den önceki yıllar; ileriye bakış yok).
// Canlıda kullanılmaz: cfg.metaW yalnız simülatör deneyinde (META) dolar. Sinyal silmez, aday sırasına 0–100 puan ekler.
export const OZ = ["er", "preMom", "breakout", "dip", "conf", "rs", "bear", "ek"];
export function vek(f = {}) { const n = (v, s = 1) => Number.isFinite(+v) ? Math.max(-3, Math.min(3, +v / s)) : 0;
  return [n(f.er), n(f.preMom, 10), f.breakout ? 1 : 0, n(f.dip, 2), n(f.conf ?? f.confidence, 50), n(f.rs, 10), f.regime === "D" || f.bear ? 1 : 0, Math.min(3, (f.ek || f._ek || []).length)]; }
const sig = z => 1 / (1 + Math.exp(-z));
export function egit(trades, { it = 300, lr = 0.1, l2 = 0.01 } = {}) {
  const X = [], y = []; for (const t of trades || []) { if (!t.feat || t.fut) continue; X.push(vek(t.feat)); y.push((t.pnl || 0) > 0 ? 1 : 0); }
  if (X.length < 40) return null; const w = new Array(OZ.length + 1).fill(0);
  for (let k = 0; k < it; k++) { const g = new Array(w.length).fill(0); for (let i = 0; i < X.length; i++) { const e = sig(w[0] + X[i].reduce((a, x, j) => a + x * w[j + 1], 0)) - y[i]; g[0] += e; X[i].forEach((x, j) => g[j + 1] += e * x); }
    for (let j = 0; j < w.length; j++) w[j] -= lr * (g[j] / X.length + (j ? l2 * w[j] : 0)); }
  return { w: w.map(v => +v.toFixed(4)), n: X.length };
}
export const metaP = (M, s) => M && M.w ? sig(M.w[0] + vek(s).reduce((a, x, j) => a + x * M.w[j + 1], 0)) : 0.5;
