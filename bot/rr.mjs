// 📐 #340 KAZANÇ/RİSK (R:R): motor stop ve hedefi kuruşa yuvarlar (hedef = kurulumun R katı) → yuvarlanmış fiyattan hesaplanan oran tam sınırdaki adayı eliyordu (3,00 → 2,99).
// rrDuz: yuvarlama aralığına giren motor katı varsa gerçek oran odur; yoksa ham oran (TOBO gibi yapısal hedefler).
export const MOTOR_KAT = [1.5, 2, 2.2, 2.5, 3, 4, 5];
export function rrDuz(p, s, t) {
  if (!(p > 0 && s > 0 && t > 0 && p > s)) return 0;
  const h = p < 1 ? 0.00005 : 0.005, ham = (t - p) / (p - s), lo = (t - h - p) / (p - s + h), hi = p - s - h > 0 ? (t + h - p) / (p - s - h) : Infinity;
  const k = MOTOR_KAT.filter(x => x >= lo - 1e-9 && x <= hi + 1e-9).sort((a, b) => Math.abs(a - ham) - Math.abs(b - ham))[0];
  return k ?? +ham.toFixed(2);
}
// 🧱 Yapısal hedef (deney YH): fiyatın en az %1 üstündeki EN YAKIN direnç = son 120 günün tepe noktası (iki yanında 5 gün daha alçak); yoksa 52 hafta zirvesi; o da yoksa (zirvede) null = önü açık
export function direncOf(a, p) {
  if (!Array.isArray(a) || a.length < 30 || !(p > 0)) return null; const d = a.slice(0, -1), T = [];
  for (let i = Math.max(5, d.length - 120); i < d.length - 5; i++) { const x = d[i].high; if (x > p * 1.01 && d.slice(i - 5, i).every(b => b.high <= x) && d.slice(i + 1, i + 6).every(b => b.high <= x)) T.push(x); }
  if (T.length) return +Math.min(...T).toFixed(2); const z = Math.max(...d.slice(-250).map(b => b.high)); return z > p * 1.01 ? +z.toFixed(2) : null;
}
