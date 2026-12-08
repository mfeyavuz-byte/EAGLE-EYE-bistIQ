// ✂️ Bölünme düzeltmesi bot = uygulama (kalıcı, ağsız) · 2026-12-08: 148 gerçek seride fark 0 bulundu → aynı eşitlik sabit örneklerle kilitli.
// Uygulamadaki _splitFix (standalone/index.html) ile bot/data.mjs applySplits aynı girdide aynı mumları üretmeli.
import { readFileSync } from "node:fs";
import { applySplits } from "./data.mjs";
const A = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), i = A.indexOf("function _splitFix("), j = A.indexOf("\nasync function fetchYahooChart", i);
let f = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) f++; };
if (i < 0 || j < 0) { console.log("  ✗ uygulamada _splitFix bulunamadı"); process.exit(1); }
const _splitFix = new Function(A.slice(i, j) + "; return _splitFix;")();
const D = d => Date.parse(d + "T07:00:00Z"), B = (d, o, h, l, c, v = 100) => ({ ts: D(d), open: o, high: h, low: l, close: c, volume: v });
const ev = (d, n, m) => ({ date: D(d) / 1000, numerator: n, denominator: m });
const dg = (from, n, f0, k0, f1) => { const a = []; let c = f0; for (let k = 0; k < n; k++) { c *= k > k0 ? f1 : 0.995; a.push({ ts: D(from) + k * 864e5, close: +c.toFixed(3) }); } return a; };
const CASES = [
  ["CCOLA 11:1 (günlük seri kendi kanıtı)", () => [B("2024-07-15", 860, 880, 850, 874), B("2024-07-22", 875, 895, 870, 890.5), B("2024-07-29", 890, 900, 76, 77.64), B("2024-08-05", 77, 78, 68, 68.86)], [ev("2024-08-13", 1100, 100)], null],
  ["veri zaten düzeltilmiş", () => [B("2024-07-22", 80, 81, 79, 80.9), B("2024-07-29", 80, 81, 76, 77.6)], [ev("2024-08-13", 1100, 100)], null],
  ["küçük bedelsiz %10", () => [B("2024-03-01", 100, 101, 90, 91), B("2024-03-04", 91, 92, 88, 89)], [ev("2024-03-04", 110, 100)], null],
  ["INFO gerçek çöküş (yanlış pozitif olmamalı)", () => [B("2026-08-31", 2.6, 2.7, 2.4, 2.415), B("2026-09-07", 2.4, 2.6, 2.3, 2.44), B("2026-09-14", 2.4, 2.45, 1.7, 1.78), B("2026-09-21", 1.75, 1.8, 1.05, 1.07)], [ev("2026-09-15", 200, 100)], dg("2026-08-25", 30, 2.6, 12, 0.92)],
  ["haftalık + ayrı günlük kanıt", () => [B("2024-07-15", 860, 880, 850, 874), B("2024-07-22", 875, 895, 76, 77.64), B("2024-07-29", 77.6, 78, 70, 70.4)], [ev("2024-08-13", 1100, 100)], [{ ts: D("2024-07-23"), close: 890.5 }, { ts: D("2024-07-24"), close: 80.2 }, { ts: D("2024-07-25"), close: 77.64 }]],
  ["CCOLA 2006 1:2 elle tablo (aylık)", () => [B("2006-03-01", 40, 42, 39, 41), B("2006-04-01", 41, 43, 40, 42), B("2006-05-01", 42, 43, 20, 21.2), B("2006-06-01", 21, 22, 20, 21.5)], [ev("2006-05-12", 2, 1)], [{ ts: D("2006-05-10"), close: 42.4 }, { ts: D("2006-05-11"), close: 42.2 }, { ts: D("2006-05-12"), close: 21.3 }, { ts: D("2006-05-15"), close: 21.2 }]],
];
console.log("Bölünme bot = uygulama:");
for (const [ad, mk, sp, d] of CASES) { const a = mk(), c = mk(); const r = applySplits(a, sp, d || a); _splitFix(c, sp, d || c);
  const ayni = a.length === c.length && a.every((z, k) => ["open", "high", "low", "close", "volume"].every(x => Math.abs(z[x] - c[k][x]) < 1e-9));
  ok(ayni, `${ad} (${r.length ? "düzeltildi" : "dokunulmadı"})`); }
console.log(f ? `\n✗ ${f} hata` : "\n✓ bölünme eşitlik testleri geçti"); process.exit(f ? 1 : 0);
