import { test } from "node:test";
import { equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fposSatir, fposSite, hesapDeger } from "./fpos-site.mjs";
import { futVal } from "./trader.mjs";
import { traderSite } from "./trader-site.mjs";
const now = Date.parse("2026-12-21T15:45:00Z"), oku = f => readFileSync(new URL(f, import.meta.url), "utf8");
const st = { cash: 100000, start: 100000, trades: [], pos: { H: { lot: 10, entry: 5, last: 6 } }, fpos: { A: { sym: "A", exp: "2026-12-31", side: -1, n: 4, mult: 100, e: 105.73, margin: 6386.4, last: 103.3, date: "2026-12-21" } } };
test("mesaj hesap değeri: motorun değeriyle aynı; VİOP yoksa eski hesap", () => {
  ok(Math.abs(hesapDeger(st, () => 0, now) - (100000 + 60 + futVal(st, () => 103.3, now))) < 3); equal(hesapDeger({ cash: 5, pos: { H: { lot: 2, entry: 3 } } }), 11); equal(hesapDeger({ cash: 5 }), 5);
  equal(hesapDeger(st, s => (s === "H" ? 7 : 0), now) - hesapDeger(st, () => 0, now), 10); equal(traderSite(st, () => 0, now).eq, Math.round(hesapDeger(st, () => 0, now))); });
test("mesaj hesap değeri: VİOP satırı yön ve K/Z yazar", () => { const s = fposSatir(fposSite(st, () => 0, now)[0]); ok(/^• A VİOP KISA 4 kontrat · 105\.73₺ → .*K\/Z \+/.test(s), s); });
test("mesaj hesap değeri: üç mesaj da ortak hesabı kullanır, elle toplama kalmadı", () => { for (const f of ["./run.mjs", "./ozet.mjs", "./komut.mjs"]) { const s = oku(f); ok(s.includes("hesapDeger(st")); ok(!/eq = st\.cash \+/.test(s), f); } });
