// ATIF TESTİ (2026-12-06) — ağsız. bot/atif.mjs: yarım satış birleştirme, R, küçültülmüş çarpan, faiz engeli, bayrak karnesi. Çalıştır: node bot/atif.test.mjs
import { mergeTrades, rOf, setupKarne, riskMultR, hurdle, posStats, bayrakKarne } from "./atif.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const T = [   // en yeni başta (st.trades gibi)
  { sym: "AAA", id: "AAA@2026-01-05", open: "2026-01-05", close: "2026-01-12", reason: "BE", pnl: -100, lot: 50, entry: 100, setup: "trend", risk: 600, tag: "waitHint" },
  { sym: "AAA", id: "AAA@2026-01-05", open: "2026-01-05", close: "2026-01-08", reason: "TP-yarı", pnl: 1200, lot: 50, entry: 100, setup: "trend", risk: 600, tag: "waitHint" },
  { sym: "BBB", open: "2026-01-06", close: "2026-01-09", reason: "SL", pnl: -600, lot: 100, entry: 100, setup: "dip" },   // eski kayıt: id/risk yok
  { sym: "CCC", open: "2026-01-07", close: "2026-01-08", reason: "TP-yarı", pnl: 300, lot: 10, entry: 50, setup: "dip" },   // kalanı açık
];
const M = mergeTrades(T, { CCC: { date: "2026-01-07" } });
ok(M.length === 2, "yarım satış + kalan tek pozisyon; kalanı açık olan sayılmaz (2 poz)");
const a = M.find(m => m.sym === "AAA");
ok(a.pnl === 1100 && a.parts === 2 && a.reason === "BE" && a.notional === 10000, "AAA birleşik: K/Z 1100, 2 parça, son sebep BE, değer 10.000");
ok(Math.abs(rOf(a) - 1100 / 600) < 1e-9, "R = K/Z ÷ başlangıç riski (kayıtlı risk)");
ok(Math.abs(rOf(M.find(m => m.sym === "BBB")) + 1) < 1e-9, "eski kayıt: risk ≈ değerin %6'sı → SL = −1R");
const K = setupKarne(M); ok(K.trend.n === 1 && Math.abs(K.trend.shrunkR - (1100 / 600) / 11) < 1e-9, "küçük örnek sıfıra çekilir: rSum / (n + 10)");
ok(riskMultR("trend", T, {}) === 1, "n < 3 → çarpan 1");
const many = Array.from({ length: 6 }, (_, i) => ({ sym: "X" + i, open: "2026-02-0" + (i + 1), close: "2026-02-1" + i, pnl: -600, lot: 100, entry: 100, setup: "counter", risk: 600 }));
ok(riskMultR("counter", many, {}) === 0.5, "sürekli −1R → çarpan alt sınır 0,5");
const H = hurdle(M); ok(H && H.n === 2 && Math.abs(H.cost - (10000 * 0.39 * 7 / 365 + 10000 * 0.39 * 3 / 365) / 2) < 1e-6, "faiz engeli = değer × %39 × gün / 365 (ortalama)");
const P = posStats(M); ok(P.n === 2 && P.winR === 50, "pozisyon isabeti %50");
const B = bayrakKarne(M, [{ bayrak: "waitHint", acilis: "2026-01-01", geriAl: { n: 1, avgR: 0 } }]);
ok(B[0].n === 1 && /beklenti içinde/.test(B[0].durum), "bayrak karnesi: etiketli poz sayılır, eşik üstü → beklenti içinde");
const B2 = bayrakKarne(M, [{ bayrak: "waitHint", acilis: "2026-01-01", geriAl: { n: 1, avgR: 5 } }]);
ok(/TETİKLENDİ/.test(B2[0].durum), "eşik altı → geri alma ölçütü tetiklenir");
ok(bayrakKarne(M, [{ bayrak: "rmR", acilis: "2026-01-01" }])[0].durum.startsWith("izleniyor"), "örnek azsa hüküm yok (izleniyor)");
console.log(fail ? `\n❌ ${fail} başarısız` : "\n✅ atif testleri geçti"); process.exit(fail ? 1 : 0);
