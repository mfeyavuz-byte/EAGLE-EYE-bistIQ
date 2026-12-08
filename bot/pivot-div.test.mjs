// 📐 S1 pivot diverjans (bot/pivot-div.mjs) — ölçüm öncesi doğruluk
import { pivotDiv } from "./pivot-div.mjs";
let f = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) f++; };
const seri = (n, ek = {}) => Array.from({ length: n }, (_, i) => ({ high: 101, low: 99, close: 100, rsi: 50, ...(ek[i] || {}) }));
const n = 100, j = n - 1, D = (i, low, rsi) => ({ [i]: { low, high: low + 2, close: low + 1, rsi } }), T = (i, high, rsi) => ({ [i]: { high, low: high - 2, close: high - 1, rsi } });
console.log("Pivot diverjans:");
ok(pivotDiv(seri(n, { ...D(j - 30, 90, 30), ...D(j - 10, 88, 35) })).al, "AL: ikinci dip daha düşük, RSI daha yüksek (+5) → pozitif diverjans");
ok(!pivotDiv(seri(n, { ...D(j - 30, 90, 30), ...D(j - 10, 88, 31) })).al, "RSI farkı ≤ 2 → yok");
ok(!pivotDiv(seri(n, { ...D(j - 30, 90, 30), ...D(j - 10, 92, 35) })).al, "ikinci dip daha yüksek → diverjans değil");
ok(!pivotDiv(seri(n, { ...D(j - 30, 90, 30), ...D(j - 2, 88, 35) })).al, "son 3 mumdaki dip pivot sayılmaz (ileriye bakış yok)");
ok(!pivotDiv(seri(n, { ...D(j - 50, 90, 30), ...D(j - 20, 88, 35) })).al, "son pivot 15 mumdan eski → yok");
ok(!pivotDiv(seri(n, { ...D(j - 14, 90, 30), ...D(j - 10, 88, 35) })).al, "iki dip arası < 8 mum → yok");
ok(pivotDiv(seri(n, { ...T(j - 30, 110, 70), ...T(j - 10, 112, 64) })).sat, "SAT: ikinci tepe daha yüksek, RSI daha düşük → negatif diverjans");
ok(!pivotDiv(seri(50)).al && !pivotDiv(seri(50)).sat, "kısa seri → sinyal yok");
console.log(f ? `\n✗ ${f} hata` : "\n✓ pivot diverjans testleri geçti"); process.exit(f ? 1 : 0);
