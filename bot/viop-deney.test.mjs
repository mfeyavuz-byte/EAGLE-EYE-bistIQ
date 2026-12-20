// VİOP iyileştirme deneyi: bayraklar yalnız cfg ile çalışır, varsayılan davranış aynı
import { test } from "node:test"; import { ok, equal } from "node:assert/strict"; import { runPaper } from "./run.mjs";
const ac = (cfg, gun = "2026-12-01", rsi = 70) => runPaper([{ sym: "THYAO", signal: "AL", confidence: 85, price: 315.5, atr: 6, rr: 2, rsi }], 10977, false, { state: { cash: 500000, start: 500000, pos: {}, trades: [], seen: {}, equityLog: [], startDate: gun, lastIntDay: gun, intRetro: { d: "x" } }, forceTrading: true, today: gun, cfg, isClose: true }, {});
test("VİOP deneyi: varsayılan aynı, RSI ve vade bayrakları", async () => {
  equal((await ac({})).fpos.THYAO.code, "F_THYAO1226"); ok(!(await ac({ viopRsi: 63 })).fpos.THYAO); ok((await ac({ viopRsi: 63 }, "2026-12-01", 50)).fpos.THYAO);
  equal((await ac({ viopVade: 15 })).fpos.THYAO.code, "F_THYAO1226"); equal((await ac({ viopVade: 15 }, "2026-12-21")).fpos.THYAO.code, "F_THYAO0127"); equal((await ac({}, "2026-12-21")).fpos.THYAO.code, "F_THYAO1226"); });
test("VTEM canlı: onaylı bayrak, zarar %50–%90 arasında pozisyon açık, geri alma VİOP işlemleriyle", async () => {
  const { readFileSync } = await import("node:fs"), { canliFlags, ONAYLI, ZAYIF } = await import("./kural.mjs"), { bayrakKarne, mergeTrades } = await import("./atif.mjs"), B = JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")), b = B.acik.find(x => x.sen === "VTEM");
  equal(canliFlags(B).viopTem, 0.9); ok("VTEM" in ONAYLI && "VTEM" in ZAYIF && b.geriAl.n === 20);
  const dene = async (cfg, oran) => { let s = await ac(cfg); const f = s.fpos.THYAO; ok(f.rk > 0); f.sl = 1; const S = 315.5 - oran * f.margin / (f.n * f.mult); s = await runPaper([{ sym: "THYAO", signal: "NÖTR", confidence: 0, price: S }], 10977, false, { state: s, forceTrading: true, today: "2026-12-02", cfg, isClose: true }, {}); return s.trades.find(x => x.fut); };
  equal((await dene({ viopTem: 0.5 }, 0.7)).reason, "Teminatın %50'si kayıp"); ok(!(await dene({}, 0.7)), "canlı ayarda %70 kayıpta açık kalır"); const t = await dene({}, 1); equal(t.reason, "Teminatın %90'ı kayıp"); ok(t.vR < 0);
  const M = mergeTrades([{ ...t, open: "2026-12-21", close: "2026-12-22" }], {}), K = bayrakKarne(M, [b])[0]; equal(K.n, 1); ok(Math.abs(K.avgR - t.vR) < 1e-9); });
