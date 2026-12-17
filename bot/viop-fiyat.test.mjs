// 🩹 VİOP bayat fiyat (2026-12-17, #312): eldeki kontrat her taramada güncel fiyat alır; sinyal yokken stop/hedef çalışır, vade sonu eski fiyattan kapanmaz
import { test } from "node:test";
import { ok, equal } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runPaper } from "./run.mjs";
import { viopDokum, viopMetni } from "./viop-dokum.mjs";
const s0 = () => ({ cash: 500000, start: 500000, pos: {}, trades: [], seen: {}, equityLog: [], startDate: "2026-12-01", lastIntDay: "2026-12-01", intRetro: { d: "x" } });
const tur = (st, gun, satir) => runPaper(satir, 10977, false, { state: st, forceTrading: true, today: gun, cfg: {}, isClose: true }, {});
const AL = { sym: "THYAO", signal: "AL", confidence: 85, price: 315.5, atr: 6, rr: 2 }, N = p => [{ sym: "THYAO", signal: "NÖTR", confidence: 0, price: p }];
test("VİOP bayat fiyat: sinyalsiz günde stop güncel fiyatla çalışır", async () => {
  let s = await tur(s0(), "2026-12-01", [AL]); const f = { ...s.fpos.THYAO }; ok(f.sl > 0 && f.lastD === "2026-12-01"); s = await tur(s, "2026-12-03", N(f.sl - 1));
  const t = s.trades.find(x => x.fut); equal(t.reason, "Zarar Durdur"); equal(t.spot, f.sl - 1); ok(t.pnl < 0); });
test("VİOP bayat fiyat: vade sonu güncel fiyattan kapanır; fiyat yoksa eski fiyattan kapanmaz", async () => {
  let s = await tur(s0(), "2026-12-01", [AL]); const f = { ...s.fpos.THYAO }, orta = (f.sl + 315.5) / 2; s = await tur(s, "2026-12-31", []); ok(s.fpos.THYAO, "fiyat yok → o tur işlem yok"); equal(s.trades.filter(x => x.fut).length, 0);
  s = await tur(s, "2026-12-31", N(orta)); const t = s.trades.find(x => x.fut); equal(t.reason, "Vade sonu"); equal(t.spot, orta); });
test("VİOP bayat fiyat: bölünme sahte stop üretmez", async () => {
  let s = await tur(s0(), "2026-12-01", [AL]); const f = { ...s.fpos.THYAO }; s = await tur(s, "2026-12-02", N(157.75)); const g = s.fpos.THYAO; ok(g, "pozisyon açık kaldı"); equal(g.mult, 200); ok(Math.abs(g.sl - f.sl / 2) < 0.01 && Math.abs(g.e - f.e / 2) < 0.01); });
test("VİOP bayat fiyat: canlı yol fiyatı currentPrice'tan alır, simülatör VİOP pozisyonuna da satır ekler", () => {
  const T = readFileSync(new URL("./trader.mjs", import.meta.url), "utf8"), P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"); ok(!/scanMap\[sym\]\?\.price \|\| f\.last/.test(T), "bayat fiyata düşüş geri gelmemeli"); ok(/Object\.entries\(st\.fpos\)\) \{ const S = scanMap\[sym\]\?\.price \?\? \(_test \? null : await currentPrice\(/.test(T)); ok(/Object\.keys\(st\.fpos \|\| \{\}\)/.test(P)); });
test("VİOP bayat fiyat: döküm bekçisi gün aralığı dışındaki çıkışı sayar", () => {
  const t = spot => [{ fut: "F", sym: "A", entry: 10, lot: 100, pnl: 1, open: "2026-01-02", close: "2026-01-05", reason: "Vade sonu", spot }], o = { mum: () => ({ high: 11, low: 10 }), fiyat: () => 10, xu: () => 1, liste: () => [] };
  equal(viopDokum(t(10.5), o).disi, 0); const Z = viopDokum(t(12), o); equal(Z.disi, 1); ok(/geçersiz/.test(viopMetni(Z))); });
