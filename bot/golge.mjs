// 👤 GÖLGE ÇIKIŞLAR · STOP YERİ · HEDEF (B6–B8, 2026-12-13; abd video.mjs shadowExits / scaleOut / trailOut / haTrail düzeni).
// Gerçek işlemi DEĞİŞTİRMEZ: simülatörün aldığı her işlem (aynı giriş günü, aynı giriş fiyatı, aynı ilk risk) günlük çubuklar üzerinde
// başka çıkış / stop / hedef kurallarıyla yeniden kapatılır. Birim R = (çıkış − giriş) / hisse başı ilk risk. Karşılaştırma aynı işlemlerde.
// Çubuk sırası: gün j'de önce stop (dip ≤ stop → açılış stopun altındaysa açılıştan, değilse stoptan), sonra kapanış kuralı.
import { tohum } from "./kapi.mjs";

export const GOLGE = { H: 40, ZAMAN: 10, KADEME_H: 20, HEDEF_H: 20, GURULTU: 10, SALINIM: 20 };

const atr = (A, i, n = 14) => { let s = 0, k = 0; for (let j = Math.max(1, i - n + 1); j <= i; j++) { s += Math.max(A[j].high - A[j].low, Math.abs(A[j].high - A[j - 1].close), Math.abs(A[j].low - A[j - 1].close)); k++; } return k ? s / k : null; };
const ema = (A, i0, i, n) => { const a = 2 / (n + 1); let e = A[Math.max(0, i0 - 3 * n)].close; for (let j = Math.max(0, i0 - 3 * n) + 1; j <= i; j++) e = A[j].close * a + e * (1 - a); return e; };

// tek çıkış koşusu: stopOf(j, durum) → o günün stopu · kapat(j) → kapanışta çık mı · H gün sonra son kapanış
function kos(A, i0, e, r, { stopOf, kapat = () => false, H = GOLGE.H }) {
  const son = Math.min(A.length - 1, i0 + H);
  for (let j = i0 + 1; j <= son; j++) { const s = stopOf(j); if (s != null && A[j].low <= s) return { R: (Math.min(A[j].open, s) - e) / r, gun: j - i0, neden: "stop" };
    if (kapat(j)) return { R: (A[j].close - e) / r, gun: j - i0, neden: "kural" }; }
  return { R: (A[son].close - e) / r, gun: son - i0, neden: son === A.length - 1 && son < i0 + H ? "açık" : "süre" };
}

// t: { entry, r (hisse başı ilk risk) } · A: günlük çubuklar · i0: giriş günü indeksi
export function cikislar(A, i0, t) {
  const e = t.entry, r = t.r, s0 = e - r; if (!(r > 0) || !A?.[i0] || i0 < 22) return null;
  let tepe = A[i0].close, iz = { 2: s0, 3: s0 };
  const atrIz = k => kos(A, i0, e, r, { stopOf: j => { const a = atr(A, j - 1); tepe = Math.max(tepe, A[j - 1].close); iz[k] = Math.max(iz[k], a ? tepe - k * a : s0); return iz[k]; } });
  const out = {};
  out.zaman = kos(A, i0, e, r, { stopOf: () => s0, kapat: j => j - i0 >= GOLGE.ZAMAN });
  tepe = A[i0].close; iz = { 2: s0, 3: s0 }; out.atr2 = atrIz(2); tepe = A[i0].close; out.atr3 = atrIz(3);
  { const ha = []; let o = (A[i0 - 20].open + A[i0 - 20].close) / 2, c = (A[i0 - 20].open + A[i0 - 20].high + A[i0 - 20].low + A[i0 - 20].close) / 4;
    for (let j = i0 - 19; j < A.length; j++) { const nc = (A[j].open + A[j].high + A[j].low + A[j].close) / 4; o = (o + c) / 2; c = nc; ha[j] = c < o; }
    out.ha = kos(A, i0, e, r, { stopOf: () => s0, kapat: j => ha[j] }); }
  out.ema = kos(A, i0, e, r, { stopOf: () => s0, kapat: j => ema(A, i0, j, 8) < ema(A, i0, j, 21) });
  { const d = Math.min(A[i0].low, A[i0 - 1].low), ds = d < e ? d : s0; out.dip = kos(A, i0, e, r, { stopOf: () => ds, kapat: j => j - i0 >= GOLGE.ZAMAN }); }
  { // kademeli: %25 +1R'de, %25 +2R'de; ilk kademeden sonra stop başabaş; kalan %50 stop ya da süre
    let R = 0, kalan = 1, s = s0, gun = GOLGE.KADEME_H; const son = Math.min(A.length - 1, i0 + GOLGE.KADEME_H);
    for (let j = i0 + 1; j <= son && kalan > 0; j++) { if (A[j].low <= s) { R += kalan * (Math.min(A[j].open, s) - e) / r; kalan = 0; gun = j - i0; break; }
      if (kalan === 1 && A[j].high >= e + r) { R += 0.25; kalan = 0.75; s = e; }
      if (kalan === 0.75 && A[j].high >= e + 2 * r) { R += 0.5; kalan = 0.5; } }
    if (kalan > 0) R += kalan * (A[son].close - e) / r; out.kademe = { R, gun, neden: kalan > 0 ? "süre" : "stop" }; }
  return out;
}

// B7 stop yeri: ilk risk (taban) · yapısal dip (giriş ve önceki gün dibi) · 2 / 3 ATR. Gürültü stopu: stop yendi, sonra 10 gün içinde kapanış girişi geçti.
export function stoplar(A, i0, t) {
  const e = t.entry, a = atr(A, i0); if (!a || !(t.r > 0) || i0 < 22) return null;
  const S = { ilk: e - t.r, dip: Math.min(A[i0].low, A[i0 - 1].low), atr2: e - 2 * a, atr3: e - 3 * a }, out = {};
  for (const [k, s] of Object.entries(S)) { if (!(s < e)) { out[k] = null; continue; } let vur = -1; const son = Math.min(A.length - 1, i0 + GOLGE.GURULTU);
    for (let j = i0 + 1; j <= son; j++) if (A[j].low <= s) { vur = j; break; }
    const gurultu = vur > 0 && A.slice(vur, Math.min(A.length, vur + GOLGE.GURULTU + 1)).some(x => x.close > e);
    out[k] = { mesafe: (e - s) / e * 100, vurdu: vur > 0, gurultu }; }
  return out;
}

// B8 hedef: 2R · ölçülen hareket (giriş + son 20 gün aralığı) · Fibonacci 1,272 / 1,618 (son 20 günün dibinden tepesine). Hedef ya da ilk stop ya da 20 gün.
export function hedefler(A, i0, t) {
  const e = t.entry, r = t.r, s0 = e - r; if (!(r > 0) || i0 < GOLGE.SALINIM + 1) return null;
  const P = A.slice(i0 - GOLGE.SALINIM, i0), lo = Math.min(...P.map(x => x.low)), hi = Math.max(...P.map(x => x.high));
  const H = { r2: e + 2 * r, olcu: e + (hi - lo), fib1272: lo + 1.272 * (hi - lo), fib1618: lo + 1.618 * (hi - lo) }, out = {};
  for (const [k, h] of Object.entries(H)) { if (!(h > e)) { out[k] = null; continue; }
    out[k] = kos(A, i0, e, r, { stopOf: () => s0, H: GOLGE.HEDEF_H });
    const son = Math.min(A.length - 1, i0 + GOLGE.HEDEF_H);   // hedef dokunuşu stoptan önce mi
    for (let j = i0 + 1; j <= son; j++) { if (A[j].low <= s0) break; if (A[j].high >= h) { out[k] = { R: (Math.max(A[j].open, h) - e) / r, gun: j - i0, neden: "hedef" }; break; } } }
  return out;
}

// aynı işlemlerde kural ↔ gerçek (ya da taban kural): ortalama R farkı, işaret çevirme p (tek yönlü), 3 dönem (giriş tarihine göre)
export function karsilastir(L, ad, taban = "gercek", { n = 2000, seed = 20261213 } = {}) {
  const d = L.filter(x => x[ad] != null && x[taban] != null).sort((a, b) => a.t < b.t ? -1 : 1).map(x => x[ad] - x[taban]); if (d.length < 20) return null;
  const top = d.reduce((a, b) => a + b, 0), rnd = tohum(seed); let ust = 0; for (let i = 0; i < n; i++) { let s = 0; for (const x of d) s += rnd() < 0.5 ? -x : x; if (s >= top) ust++; }
  const c = Math.ceil(d.length / 3), donem = [0, 1, 2].map(i => d.slice(i * c, (i + 1) * c).reduce((a, b) => a + b, 0) / Math.max(1, d.slice(i * c, (i + 1) * c).length));
  const R = L.filter(x => x[ad] != null).map(x => x[ad]);
  return { n: d.length, ortR: R.reduce((a, b) => a + b, 0) / R.length, isabet: R.filter(x => x > 0).length / R.length * 100, fark: top / d.length, p: +((ust + 1) / (n + 1)).toFixed(4), donem, donemPoz: donem.filter(x => x > 0).length };
}

// simülatör işlemleri → gölge tablo. M: birleşik pozisyonlar (atif.mergeTrades; entry = tutar / lot, r = risk / lot) · bars(hisse) → günlük çubuklar · gunOf(ts) → gün
export function golgeTablo(M, bars, gunOf) {
  const C = [], ST = [], HD = [];
  for (const m of M || []) { if (m.fut || !(m.lot > 0) || !(m.risk > 0) || !(m.notional > 0)) continue; const A = bars(m.sym); if (!A?.length) continue;
    const i0 = A.findIndex(x => gunOf(x.ts) === m.open); if (i0 < 0) continue; const t = { entry: m.notional / m.lot, r: m.risk / m.lot }, gR = m.pnl / m.risk;
    const c = cikislar(A, i0, t); if (c) C.push({ t: m.open, gercek: gR, ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.R])) });
    const s = stoplar(A, i0, t); if (s) ST.push(s);
    const h = hedefler(A, i0, t); if (h) HD.push({ t: m.open, ...Object.fromEntries(Object.entries(h).map(([k, v]) => [k, v ? v.R : null])) }); }
  const cik = Object.fromEntries(["zaman", "atr2", "atr3", "ha", "ema", "dip", "kademe"].map(k => [k, karsilastir(C, k)]));
  const stop = Object.fromEntries(["ilk", "dip", "atr2", "atr3"].map(k => { const v = ST.map(x => x[k]).filter(Boolean); return [k, v.length ? { n: v.length, mesafe: v.reduce((a, x) => a + x.mesafe, 0) / v.length, vurdu: v.filter(x => x.vurdu).length / v.length * 100, gurultu: v.filter(x => x.gurultu).length / Math.max(1, v.filter(x => x.vurdu).length) * 100 } : null]; }));
  const hedef = Object.fromEntries(["r2", "olcu", "fib1272", "fib1618"].map(k => [k, k === "r2" ? karsilastir(HD, "r2", "r2") : karsilastir(HD, k, "r2")]));
  return { n: C.length, gercekR: C.length ? C.reduce((a, x) => a + x.gercek, 0) / C.length : null, cik, stop, hedef };
}

const f2 = x => x == null ? "?" : (x >= 0 ? "+" : "") + x.toFixed(2);
export const golgeMetni = G => [`GÖLGE ÇIKIŞLAR (gerçek işlem değişmedi · ${G.n} işlem · gerçek ort. R ${f2(G.gercekR)} · fark = kural − gerçek, aynı işlemler)`,
  ...Object.entries(G.cik).map(([k, v]) => v ? `  ${k.padEnd(6)} ort. R ${f2(v.ortR)} · isabet %${v.isabet.toFixed(0)} · fark ${f2(v.fark)} R · p=${v.p} · dönem ${v.donem.map(f2).join(" / ")} (${v.donemPoz}/3)${v.fark > 0 && v.p < 0.05 && v.donemPoz === 3 ? " ✓" : ""}` : `  ${k}: az işlem`),
  `STOP YERİ (10 gün içinde stop yeme · yiyenlerin gürültü payı = sonra kapanış girişi geçti)`,
  ...Object.entries(G.stop).map(([k, v]) => v ? `  ${k.padEnd(6)} mesafe %${v.mesafe.toFixed(1)} · stop yedi %${v.vurdu.toFixed(0)} · gürültü stopu %${v.gurultu.toFixed(0)}` : `  ${k}: yok`),
  `HEDEF (aynı işlemler, ilk stop + 20 gün · fark = hedef − 2R)`,
  ...Object.entries(G.hedef).map(([k, v]) => v ? `  ${k.padEnd(7)} ort. R ${f2(v.ortR)} · isabet %${v.isabet.toFixed(0)}${k === "r2" ? "" : ` · fark ${f2(v.fark)} R · p=${v.p} · ${v.donemPoz}/3 dönem`}` : `  ${k}: az işlem`)].join("\n");
