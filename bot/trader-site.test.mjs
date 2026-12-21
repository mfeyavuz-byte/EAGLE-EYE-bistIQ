import { test } from "node:test";
import { equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { traderSite } from "./trader-site.mjs";
const oku = f => readFileSync(new URL(f, import.meta.url), "utf8"), now = Date.parse("2026-12-21T15:45:00Z");
const st = { cash: 1000, start: 2000, trades: [{ sym: "K", entry: 1, exit: 2, pnlPct: 100, close: "2026-12-18" }], pos: { A: { lot: 10, entry: 5, last: 6, sl: 4, tp: 9, setup: "dip", date: "2026-12-21" } }, fpos: { V: { sym: "V", code: "F_V1226", exp: "2026-12-31", side: -1, n: 2, mult: 100, e: 100, margin: 500, sl: 110, tp: 80, date: "2026-12-21", last: 98 } } };
test("trader tazelik: canlı fiyat önce, yoksa son bilinen fiyat (girişe düşmez); durum değişmez", () => {
  const b = JSON.stringify(st), a = traderSite(st, s => (s === "A" ? 7 : 0), now), c = traderSite(st, () => undefined, now);
  equal(a.t, now); equal(a.pos[0].last, 7); equal(c.pos[0].last, 6); equal(c.fpos[0].spot, 98); equal(c.closed.length, 1); equal(c.cash, 1000); equal(traderSite(null), null); equal(JSON.stringify(st), b); });
test("trader tazelik: rapor, raporsuz tarama ve gün sonu aynı kaynaktan yazar", () => {
  const R = oku("./run.mjs"), O = oku("./ozet.mjs"), k = R.indexOf("raporu zaten gönderildi — sessiz tarama");
  equal(R.split("trader: traderSite(st, _sitePx)").length, 3); ok(R.slice(k, k + 500).includes("siteSave({ trader: traderSite")); ok(O.includes("siteSave({ trader: traderSite(st, s => _kap?.[s]?.p)")); ok(!/traderSite/.test(oku("./trader.mjs"))); });
