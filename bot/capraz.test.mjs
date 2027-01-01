import test from "node:test";
import assert from "node:assert/strict";
import { classify, otopsi, fmtOto } from "./otopsi.mjs";
import { kararRows, fmtKarar } from "./karar.mjs";
import { ghBudget, ghCanWrite, ghNote } from "./ghlimit.mjs";
import { karneStats, perfReport, runPaper } from "./trader.mjs";
import { istDay } from "./data.mjs";
import { kararlar, kararOzet } from "./karartakvim.mjs";

test("VİOP vade sonu (dt<=1) sonraki vadeye geçer, sahte vade turu kararda sayılmaz", async () => {
  const s0 = { cash: 500000, start: 500000, pos: {}, fpos: {}, trades: [], equityLog: [] };
  const sig = { sym: "THYAO", signal: "AL", confidence: 90, price: 315.5, atr: 6, stopLoss: 300, target1: 360, k15: "AL" };
  const s1 = await runPaper([sig], 10977, false, { state: s0, forceTrading: true, today: "2026-12-31", cfg: {}, isClose: true }, {});
  assert.equal(s1.fpos.THYAO?.code, "F_THYAO0127");
  // Aynı gün kapanan VİOP (uzun dahil) tekrar açılmaz
  const s2 = { cash: 500000, start: 500000, pos: {}, fpos: {}, trades: [{ sym: "THYAO", fut: "F_THYAO1226", open: "2026-12-31", close: "2026-12-31", reason: "Vade sonu", pnl: 10 }], equityLog: [] };
  const s3 = await runPaper([sig], 10977, false, { state: s2, forceTrading: true, today: "2026-12-31", cfg: {}, isClose: true }, {});
  assert.equal(s3.fpos.THYAO, undefined);
  const vk = kararlar(s2).find(k => k.id === "viop");
  assert.equal(vk.n, 0);
  assert.match(kararOzet({ ...s2, atla: [{ why: "Hisse Tara onayı yok" }] }), /KARAR TAKVİMİ/);
});

test("istDay argümansız ve perfReport faizli durumda çökmez", () => {
  assert.match(istDay(), /^\d{4}-\d{2}-\d{2}$/);
  const st = { start: 100000, cash: 100000, pos: {}, fpos: {}, intEarned: 1234, trades: [{ sym: "A", pnl: 500, pnlPct: 1, open: "2026-12-01", close: "2026-12-10", reason: "Hedef", setup: "trend" }], equityLog: [{ d: "2026-12-01", eq: 100000 }, { d: "2026-12-10", eq: 101734 }] };
  assert.match(perfReport(st), /PERFORMANS/);
  assert.match(perfReport(st), /nakit faizi/);
});

test("otopsi: boşluk, piyasa ve dar stop sınıflaması", () => {
  const rows = [{ d: "2026-12-01", open: 95, close: 94 }, { d: "2026-12-02", open: 95, close: 102 }];
  assert.equal(classify({ sym: "A", yon: 1, open: "2026-11-28", close: "2026-12-01", entry: 100, sl: 97, exit: 95, reason: "Zarar Durdur" }, rows, []), "bosluk");
  const rows2 = [{ d: "2026-12-01", open: 98, close: 96 }, { d: "2026-12-02", open: 97, close: 103 }];
  assert.equal(classify({ sym: "A", yon: 1, open: "2026-11-28", close: "2026-12-01", entry: 100, sl: 97, exit: 96, reason: "Zarar Durdur" }, rows2, []), "dar");
  const O = otopsi([{ sym: "A", yon: 1, open: "2026-11-28", close: "2026-12-01", entry: 100, sl: 97, exit: 96, pnl: -400, reason: "Zarar Durdur" }], () => rows2, []);
  assert.equal(O.n, 1);
  assert.match(fmtOto(O), /stop dar/);
});

test("karar panosu ve ghlimit", () => {
  const R = kararRows({ acik: [{ sen: "RR3", bayrak: "minRR" }, { sen: "KP", bayrak: "entryClose" }] }, { d: "2026-12-20", kurallar: { RR3: { kanit: "tutuyor" }, KP: { kanit: "dustu" } } });
  assert.equal(R[0].s, "✅");
  assert.equal(R[1].s, "⛔");
  assert.match(fmtKarar(R), /KARAR PANOSU/);
  const b = ghBudget(420);
  assert.equal(b.level, "soft");
  assert.equal(ghCanWrite(500), false);
  assert.match(ghNote(b), /420\/500/);
});

test("karneStats: KV:52h ve S52 çift sayımını engeller", () => {
  const d = new Date().toISOString().slice(0, 10);
  const K = karneStats({
    open: [],
    closed: [
      { k: "S52", sym: "BAHKM", d, cd: d, e: 10, r: "HEDEF", R: 2 },
      { k: "KV", why: "52 hafta zirvesi", sym: "BAHKM", d, cd: d, e: 10, r: "HEDEF", R: 2 },
      { k: "AL", sym: "THYAO", d, cd: d, e: 300, r: "STOP", R: -1 },
    ],
  });
  assert.equal(K.n, 2);
});
