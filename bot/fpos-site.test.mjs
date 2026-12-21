import { test } from "node:test";
import { equal, ok, deepEqual } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fposSite } from "./fpos-site.mjs";
import { futPx, futVal } from "./trader.mjs";
const oku = f => readFileSync(new URL(f, import.meta.url), "utf8"), now = Date.parse("2026-12-21T12:00:00Z");
const st = { fpos: { A: { sym: "A", code: "F_A1226", exp: "2026-12-31", side: -1, n: 4, mult: 100, e: 105.73, margin: 6386, sl: 110.91, tp: 91.67, date: "2026-12-21", last: 104.2 }, B: { sym: "B", code: "F_B1226", exp: "2026-12-31", side: 1, n: 1, mult: 100, e: 346.02, margin: 4636.66, sl: 324.18, tp: 377.64, date: "2026-12-21", last: 341 } } };
test("eagle trader viop: her açık kontrat satır olur; toplam motorun değeriyle aynı (kısa ve uzun)", () => {
  const F = fposSite(st, () => 0, now); equal(F.length, 2); equal(F[0].px, +futPx(104.2, "2026-12-31", now).toFixed(2)); ok(F[0].pl > 0 && F[1].pl < 0);
  ok(Math.abs(F.reduce((a, f) => a + f.mg + f.pl, 0) - futVal(st, s => st.fpos[s].last, now)) < 5);
  equal(fposSite(st, () => 120, now)[0].spot, 120); ok(fposSite(st, () => 120, now)[0].pl < 0); });
test("eagle trader viop: boş durum ve girdi değişmez", () => { deepEqual(fposSite(null), []); deepEqual(fposSite({}), []); const b = JSON.stringify(st); fposSite(st, () => 1, now); equal(JSON.stringify(st), b); });
test("eagle trader viop: siteye gider, sitede çizilir ve değere katılır", () => {
  ok(oku("./trader-site.mjs").includes("fpos: fposSite(st")); const h = oku("../standalone/bot.html"); ok(h.includes("FP.map(fr)")); ok(h.includes("(f.mg||0)+(f.pl||0)")); ok(!oku("./trader.mjs").includes("fposSite")); });
