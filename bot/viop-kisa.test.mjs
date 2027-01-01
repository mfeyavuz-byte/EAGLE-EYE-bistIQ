// 🔻 VİOP kısa + Hisse Tara onayı + günlük fren %2 + Stage-2'siz giriş (#319, kullanıcı 2026-12-18)
import { test } from "node:test";
import { equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runPaper } from "./trader.mjs";
import { nedenYok } from "./neden.mjs";
import { ONAYLI, canliFlags } from "./kural.mjs";
const s0 = (x = {}) => ({ cash: 500000, start: 500000, pos: {}, trades: [], equityLog: [], startDate: "2026-12-01", lastIntDay: "2026-12-01", intRetro: { d: "x" }, ...x });
const tur = (st, gun, satir, cfg = {}) => runPaper(satir, 10977, false, { state: st, forceTrading: true, today: gun, cfg, isClose: true }, {});
const SAT = (x = {}) => ({ sym: "THYAO", signal: "SAT", k15: "SAT", confidence: 85, price: 315.5, atr: 6, rr: 2, ...x }), N = p => [{ sym: "THYAO", signal: "NÖTR", confidence: 0, price: p }];
test("VİOP kısa: SAT + Hisse Tara SAT açar; stop üstte, hedef altta; düşüşte kazanır, yükselişte kaybeder", async () => {
  const a = await tur(s0(), "2026-12-01", [SAT()]), f = { ...a.fpos.THYAO }; equal(f.side, -1); ok(f.sl > 315.5 && f.tp < 315.5); const J = JSON.stringify(a), kopya = () => JSON.parse(J);
  let t = (await tur(kopya(), "2026-12-02", N(f.tp - 0.5))).trades.find(x => x.fut); equal(t.reason, "Hedef"); ok(t.pnl > 0); equal(t.yon, -1);
  t = (await tur(kopya(), "2026-12-02", N(f.sl + 0.5))).trades.find(x => x.fut); equal(t.reason, "Zarar Durdur"); ok(t.pnl < 0);
  const s = await tur(kopya(), "2026-12-02", N(314)); ok(s.fpos.THYAO, "arada açık kalır"); const c = await tur(kopya(), "2026-12-02", [{ ...SAT({ price: 314 }), signal: "AL", k15: "NÖTR" }]); equal(c.trades.find(x => x.fut).reason, "AL sinyali"); ok(!c.fpos.THYAO); });
test("VİOP kısa: aynı gün kapanan kısa yeniden açılmaz, ertesi gün açılabilir", async () => {
  let s = await tur(s0(), "2026-12-01", [SAT()]); const sl = s.fpos.THYAO.sl; s = await tur(s, "2026-12-02", [SAT({ price: sl + 0.5 })]); ok(!s.fpos.THYAO); s = await tur(s, "2026-12-03", [SAT({ price: sl + 0.5 })]); equal(s.fpos.THYAO?.side, -1); });
test("VİOP Hisse Tara onayı: uzun 15 dk AL, kısa 15 dk SAT ister; veri yoksa uygulanmaz; bayrak kapalıysa kısa yok", async () => {
  const ac = async (x, cfg = {}) => (await tur(s0(), "2026-12-01", [x], { onay15: true, ...cfg })).fpos.THYAO?.side ?? 0, AL = k15 => ({ ...SAT(), signal: "AL", k15 });
  equal(await ac(SAT({ k15: "NÖTR" })), 0); equal(await ac(SAT({ k15: "AL" })), 0); equal(await ac(SAT({ k15: undefined })), -1); equal(await ac(AL("AL")), 1); equal(await ac(AL("SAT")), 0); equal(await ac(AL("NÖTR")), 0); equal(await ac(SAT(), { viopKisa: false }), 0); equal(await ac(SAT({ confidence: 79 })), 0); });
test("VİOP: en çok 3 pozisyon, toplam teminat %30'u aynı taramada da aşmaz", async () => {
  const L = ["THYAO", "AKBNK", "GARAN", "ASELS", "EREGL"].map((sym, i) => SAT({ sym, price: 100, atr: 0.6, signal: i % 2 ? "AL" : "SAT", k15: i % 2 ? "AL" : "SAT" })), s = await tur(s0(), "2026-12-01", L, { minRR: 99 }), F = Object.values(s.fpos); ok(F.length >= 1 && F.length <= 3, String(F.length)); ok(F.reduce((a, f) => a + f.margin, 0) <= 150001, String(F.reduce((a, f) => a + f.margin, 0))); });
test("günlük fren %1: gün içinde −%1,5 iken yeni giriş yok, −%0,5 iken var", async () => {
  const gir = async (d, cfg) => !!(await tur(s0({ dayKey: "2026-12-01", dayStart: 500000 / (1 - d) }), "2026-12-01", [SAT()], cfg)).fpos.THYAO; equal(await gir(0.015), false); equal(await gir(0.005), true); equal(await gir(0.015, { gunFren: 0.02 }), true); equal(await gir(0.025, { gunFren: 0.02 }), false); });
test("Stage-2 kalktı: Stage-2 dışı, dip olmayan AL alınır", async () => {
  const s = await tur(s0(), "2026-12-01", [{ sym: "AAAA", signal: "AL", price: 100, st2: false, k15: "AL", confidence: 80, target1: 130, stopLoss: 94, dip: 0, htf: "YUKARI", rs: 3, rr: 5, atr: 2, avgVol: 1e8, secStrong: false }]); ok(s.pos.AAAA); });
test("#319 bayrakları onaylı ve canlı; VİOP açılan gün 'işlem yok' yazılmaz", () => {
  const f = canliFlags(JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8"))); equal(f.gunFren, 0.01); equal(f.viopKisa, true); ok("FREN1" in ONAYLI && "VKISA" in ONAYLI && !("FREN2" in ONAYLI)); for (const k of ["savYok", "viopKisa", "viopTem", "gunFren"]) ok(k in f, k + " canlı");
  const t = Date.parse("2026-12-17T17:45:00+03:00"); equal(nedenYok({ lastScan: { t }, fpos: { A: { date: "2026-12-17" } } }, t), null); });
test("site: VİOP sekmesi Eagle kontratının yönünü yazar (kısa / uzun)", () => {
  ok(readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8").includes('"AI TRADER · "+(f.side<0?"kısa ":"uzun ")+f.n+" kontrat')); });
