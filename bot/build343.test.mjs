import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { suzKarne, fmtSuz } from "./suzkarne.mjs"; import { paraNerede, bakim, gunSonuEk } from "./param.mjs"; import { traderSite } from "./trader-site.mjs";
const islem = (i, o = {}) => ({ sym: "S" + i, id: `S${i}@2026-12-22`, open: "2026-12-22", close: "2026-12-29", entry: 10, exit: 11, lot: 100, pnl: 100, risk: 100, reason: "TP", setup: "trend", feat: { krr: 2 }, ...o });
test("son build #343: süzgeç karnesi oran ve kuruluma göre, yarım satış tek işlem, eski ve VİOP dışarıda", () => {
  const st = { trades: [islem(1), islem(1, { pnl: 50, reason: "TP-yarı" }), islem(2, { pnl: -80, feat: { krr: 3 }, setup: "dip" }), islem(3, { open: "2026-12-01" }), islem(4, { fut: "F_X" }), islem(5)], pos: { S5: { id: "S5@2026-12-22" } } }, k = suzKarne(st);
  assert.equal(k.n, 2); assert.equal(k.pnl, 70); assert.deepEqual(k.oran.map(g => [g.k, g.n, g.pnl]), [["1,5 – 3 arası", 1, 150], ["3 ve üstü", 1, -80]]); assert.match(fmtSuz(k), /dip: 1 işlem, 0 kazanç, −80₺ \(ort\. −0,8R\)/); assert.equal(suzKarne({}).n, 0);
});
test("son build #343: 20 işlem raporu bir kez, bakım pazartesi bir kez", async () => {
  const st = { trades: Array.from({ length: 20 }, (_, i) => islem(i)) }, m = [], dep = { sendTG: async x => (m.push(x), true), daily: async () => [], kapiD: "2026-12-01" };
  await gunSonuEk(st, "2027-01-04", dep); await gunSonuEk(st, "2027-01-04", dep); assert.equal(m.filter(x => /SÜZGEÇ/.test(x)).length, 1); assert.equal(m.filter(x => /BAKIM/.test(x)).length, 1);
  const b = { trades: st.trades.slice(1) }; m.length = 0; await gunSonuEk(b, "2027-01-05", dep); assert.equal(m.filter(x => /SÜZGEÇ|BAKIM/.test(x)).length, 0);   // #345 kurulum kararı ayrı mesaj
});
test("son build #343: bakım yalnız eskimede konuşur", () => {
  const tatil = { kapali: ["2027-10-29"] }, e = { tatil };
  assert.deepEqual(bakim("2026-12-21", e), []); assert.match(bakim("2027-01-22", e)[0], /PPK/); assert.match(bakim("2026-12-21", { ...e, kapiD: "2026-12-01" })[0], /20 gündür/); assert.match(bakim("2027-10-01", { ...e, ppk: "2028-01-01" })[0], /takvimi bitiyor/); assert.match(bakim("2026-12-28", { ...e, tatil: { ...tatil, dogrula: "2027" } })[0], /taslak/);
});
test("son build #343: Param Nerede toplamı hesap değerine eşit, kazanç kaynağı ayrı, kart çizilir", () => {
  const st = { cash: 1000, intEarned: 40, start: 1000, trades: [islem(1), islem(2, { fut: "F_X", pnl: -30 })], pos: { AAA: { lot: 10, entry: 5, last: 6 } }, fpos: { BBB: { sym: "BBB", code: "F_BBB1226", exp: "2026-12-31", side: 1, n: 1, mult: 100, e: 10, margin: 200, sl: 9, tp: 12, last: 10 } } }, now = Date.parse("2026-12-22T10:00:00Z"), q = paraNerede(st, () => 0, now);
  assert.equal(q.nakit + q.hisse + q.viop, q.eq); assert.deepEqual([q.kHisse, q.kViop, q.faiz, q.vade.length], [100, -30, 40, 1]); const t = traderSite(st, () => 0, now); assert.ok(t.para && t.suz);
  const h = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8"), f = new Function("esc", h.slice(h.indexOf("function paramKart"), h.indexOf("\n", h.indexOf("\n", h.indexOf("function paramKart")) + 1)) + ";return paramKart")(x => x), c = f(t); assert.match(c, /Param Nerede/); assert.match(c, /31\.12/); assert.match(c, /Süzgeç 1,5 karnesi/); assert.equal(f({}), ""); assert.ok(h.indexOf("function paramKart") > h.indexOf("var esc="), "esc ile aynı kapsam");
});
test("son build #343: stop kalitesi dosyası iki botta aynı imzada", async () => { const m = await import("./stopk.mjs"); assert.equal(typeof m.yol, "function"); assert.equal(m.SK.SONRA, 10); });
