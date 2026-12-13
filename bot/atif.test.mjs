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
{ const mk = (r, k) => ({ sym: "K" + k, open: "2026-02-01", tag: "gecAl", lot: 10, entry: 100, exit: 100 + r * 2, sl: 98, risk0: 20, pnl: r * 20, notional: 1000, closed: true });
  const kotu = Array.from({ length: 40 }, (_, k) => ({ ...mk(k % 2 ? -0.6 : -0.2, k) })), M2 = mergeTrades(kotu, {}), K2 = bayrakKarne(M2, [{ bayrak: "gecAl", acilis: "2026-01-01", beklenti: { avgR: 0.11 }, geriAl: { n: 20, avgR: -0.14 } }])[0], K3 = bayrakKarne(M2.slice(0, 3), [{ bayrak: "gecAl", acilis: "2026-01-01", beklenti: { avgR: 0.11 } }])[0];
  const c = K2 && K2.n >= 30 && K2.kanit === "⚠ bozuluyor" && K2.ust95 < 0.11 && K3.kanit === "veri az";
  console.log(c ? "  ✓ kanıt karnesi: 40 poz, üst %95 sınır beklentinin altında → ⚠ bozuluyor; 3 poz → veri az" : `  ✗ kanıt karnesi ${JSON.stringify(K2 && { n: K2.n, k: K2.kanit, u: K2.ust95 })}`); if (!c) process.exitCode = 1; }
{ const { otopsi } = await import("./atif.mjs"); const T = [{ sym: "A", open: "2026-02-02", close: "2026-02-03", lot: 10, entry: 100, exit: 95, sl: 98, risk: 20, pnl: -50, notional: 1000, reason: "SL", setup: "dip" }, { sym: "B", open: "2026-02-02", close: "2026-02-10", lot: 10, entry: 100, exit: 99.8, sl: 98, risk: 20, pnl: -2, notional: 1000, reason: "BE", setup: "trend" }, { sym: "C", open: "2026-02-02", close: "2026-02-03", lot: 10, entry: 100, exit: 98, sl: 98, risk: 20, pnl: -20, notional: 1000, reason: "SL", setup: "dip" }, { sym: "D", open: "2026-02-02", close: "2026-02-05", lot: 10, entry: 100, exit: 105, sl: 98, risk: 20, pnl: 50, notional: 1000, reason: "TP", setup: "dip" }];
  const O = otopsi(mergeTrades(T, {})), k = Object.fromEntries(O.map(o => [o.sinif, o.n]));
  const c = k["boşluk (stop açılışta aşıldı)"] === 1 && k["başabaş (küçük zarar)"] === 1 && k["aynı/ertesi gün stop"] === 1 && O.reduce((a, o) => a + o.n, 0) === 3;
  console.log(c ? "  ✓ kayıp otopsisi: −2,5 R boşluk · ertesi gün stop · başabaş ayrılır, kârlı işlem sayılmaz" : "  ✗ kayıp otopsisi " + JSON.stringify(k)); if (!c) process.exitCode = 1; }
console.log(fail ? `\n❌ ${fail} başarısız` : "\n✅ atif testleri geçti"); process.exit(fail ? 1 : 0);
