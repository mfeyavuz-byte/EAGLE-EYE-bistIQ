// ORB/TTM ölçümü geçerli mi: süzgeç yalnız gün içi girişte çalışır; entryClose açıkken tabanla aynı çıkar (#256 hatası)
import { test } from "node:test";
import { ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
const oku = f => readFileSync(new URL(f, import.meta.url), "utf8"), sim = oku("./portfolio-sim.mjs"), tr = oku("./trader.mjs");
test("ORBG/TTMG gün içi giriş açık: entryClose kapalı ve süzgeç açık; canlıda ORB/TTM yok", () => {
  ok(/\["ORBG",[^\n]*\{ entryClose: false, orbReq: true \}\]/.test(sim)); ok(/\["TTMG",[^\n]*\{ entryClose: false, ttmReq: true \}\]/.test(sim));
  ok(/cfg\.orbReq && !nearClose/.test(tr) && /cfg\.ttmReq && !nearClose/.test(tr)); ok(!/orbReq|ttmReq/.test(oku("./bayraklar.json")));
});
