// VİOP iyileştirme deneyi: bayraklar yalnız cfg ile çalışır, varsayılan davranış aynı
import { test } from "node:test"; import { ok, equal } from "node:assert/strict"; import { runPaper } from "./run.mjs";
const ac = (cfg, gun = "2026-12-01", rsi = 70) => runPaper([{ sym: "THYAO", signal: "AL", confidence: 85, price: 315.5, atr: 6, rr: 2, rsi }], 10977, false, { state: { cash: 500000, start: 500000, pos: {}, trades: [], seen: {}, equityLog: [], startDate: gun, lastIntDay: gun, intRetro: { d: "x" } }, forceTrading: true, today: gun, cfg, isClose: true }, {});
test("VİOP deneyi: varsayılan aynı, RSI ve vade bayrakları", async () => {
  equal((await ac({})).fpos.THYAO.code, "F_THYAO1226"); ok(!(await ac({ viopRsi: 63 })).fpos.THYAO); ok((await ac({ viopRsi: 63 }, "2026-12-01", 50)).fpos.THYAO);
  equal((await ac({ viopVade: 15 })).fpos.THYAO.code, "F_THYAO1226"); equal((await ac({ viopVade: 15 }, "2026-12-21")).fpos.THYAO.code, "F_THYAO0127"); equal((await ac({}, "2026-12-21")).fpos.THYAO.code, "F_THYAO1226"); });
