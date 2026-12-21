import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { kararlar, kararStep, fiyatsiz, fmtFiyatsiz } from "./karartakvim.mjs"; import { traderSite } from "./trader-site.mjs"; import { TG_ACIL } from "./ileti.mjs";
const t = (i, o = {}) => ({ sym: "S" + i, id: `S${i}@x`, open: "2026-12-23", close: "2026-12-29", entry: 10, exit: 9, lot: 10, pnl: -10, risk: 10, reason: "SL", setup: "trend", feat: { krr: 2 }, ...o });
test("gelişim #345: karar takvimi eşikte bir kez sorar, eski işlem sayılmaz", async () => {
  const st = { trades: Array.from({ length: 10 }, (_, i) => t(i)).concat(t(99, { open: "2026-07-01" })) }, m = [], s = async x => (m.push(x), true); await kararStep(st, "2026-12-30", s); await kararStep(st, "2026-12-31", s);
  assert.equal(m.length, 1); assert.match(m[0], /Trend kurulumu/); assert.match(m[0], /−1R/); assert.equal(kararlar({ trades: [] }).filter(k => k.hazir).length, 0);
  const b = { trades: Array.from({ length: 15 }, (_, i) => t(i, { reason: "BE", exit: 9.95, setup: "x" })) }; assert.match(kararlar(b).find(k => k.id === "basabas").sonuc, /−%0,5/); const h = { trades: st.trades }; await kararStep(h, "2026-12-30", async () => false); assert.deepEqual(h.kararS, {});
});
test("gelişim #345: fiyatı gelmeyen açık pozisyon acil uyarı olur, taze olan olmaz", async () => {
  const g = d => [{ ts: Date.parse(d + "T07:00:00Z"), close: 5 }], st = { pos: { ALBRK: {}, THYAO: {}, YOK: {} }, fpos: { a: { sym: "DOAS" } } }, L = await fiyatsiz(st, "2026-12-22", async s => (s === "YOK" ? Promise.reject(1) : g(s === "ALBRK" ? "2026-12-10" : "2026-12-21")));
  assert.deepEqual(L, [{ s: "ALBRK", d: "2026-12-10" }, { s: "YOK", d: null }]); assert.match(fmtFiyatsiz(L), /ALBRK: son fiyat 10\.12\.2026/); assert.match(fmtFiyatsiz(L), TG_ACIL); assert.deepEqual(await fiyatsiz({}, "2026-12-22", async () => []), []);
});
test("gelişim #345: site karar takvimini çizer", () => {
  const s = traderSite({ cash: 1000, start: 1000, trades: [t(1)], pos: {} }), h = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8"), i = h.indexOf("function paramKart"), j = h.indexOf("\n", h.indexOf("\n", i) + 1), f = new Function("esc", h.slice(i, j) + ";return paramKart")(x => x); assert.match(f(s), /Karar Takvimi/); assert.match(f(s), /Trend kurulumu tam lotla sürsün mü <b>1\/10/);
});
