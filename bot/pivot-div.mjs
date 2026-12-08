// 📐 S1 PİVOT DİVERJANS (2026-12-08, kullanıcı: "bu kodu yaz"): motorun RSI diverjansı bugün 3 mumluk kaba bakış (kapanış 2 gün öncekinden düşük + RSI yüksek).
// Pivot tabanlı: dip/tepe = 3 sol / 3 sağ mum (son 3 mum pivot olamaz → ileriye bakış yok), iki pivot arası 8–60 mum, RSI farkı > 2, son pivot ≤ 15 mum önce.
// AL: son iki dipte fiyat daha düşük, RSI daha yüksek · SAT: son iki tepede fiyat daha yüksek, RSI daha düşük. (bot run.mjs divFlags ile aynı pivot kuralı, boyun şartı yok)
// CANLI DEĞİL: ölçüm için deney --kok kopyasında motora takılır; geçerse uygulama + bot motoruna birlikte (motor-esitle) — yalnız kullanıcı onayıyla.
export function pivotDiv(t, K = 3, LB = 75) {
  const j = t.length - 1, o = { al: false, sat: false }; if (j < LB + K) return o;
  const L = [], H = [];
  for (let i = j - LB; i <= j - K; i++) { let lo = 1, hi = 1;
    for (let q = 1; q <= K; q++) { if (t[i - q].low < t[i].low || t[i + q].low <= t[i].low) lo = 0; if (t[i - q].high > t[i].high || t[i + q].high >= t[i].high) hi = 0; }
    if (lo) L.push(i); if (hi) H.push(i); }
  const R = i => t[i].rsi;
  if (L.length >= 2) { const i2 = L.at(-1), i1 = L.at(-2); o.al = i2 - i1 >= 8 && i2 - i1 <= 60 && j - i2 <= 15 && t[i2].low < t[i1].low && R(i1) != null && R(i2) != null && R(i2) > R(i1) + 2; }
  if (H.length >= 2) { const i2 = H.at(-1), i1 = H.at(-2); o.sat = i2 - i1 >= 8 && i2 - i1 <= 60 && j - i2 <= 15 && t[i2].high > t[i1].high && R(i1) != null && R(i2) != null && R(i2) < R(i1) - 2; }
  return o;
}
