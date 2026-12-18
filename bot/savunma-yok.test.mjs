// 🛡 SAVUNMA KALDIRILDI (#317, kullanıcı 2026-12-18): düşüş rejimi ve düşük AL oranı alımı, pozisyon sayısını, riski ve VİOP'u kısmaz; bayrak kapatılırsa eski kural aynen döner
import { test } from "node:test";
import { equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runPaper } from "./trader.mjs";
import { ONAYLI, ZAYIF, canliFlags } from "./kural.mjs";
const G = "2026-12-18", R = k => Array.from({ length: 20 }, (_, i) => Math.sin(i * (k + 1)) / 50), sig = (sym, k, x = {}) => ({ sym, signal: "AL", price: 100, st2: true, k15: "AL", confidence: 80, target1: 130, stopLoss: 94, dip: 0, htf: "YUKARI", rs: 3, rr: 5, atr: 2, avgVol: 1e8, rets20: R(k), secStrong: false, ...x });
const kos = async (sigs, cfg, { bear = true, breadth = 0.2, pos = {} } = {}) => runPaper(sigs, 10000, bear, { state: { cash: 5e6, start: 5e6, pos, trades: [], dayKey: G, dayStart: 5e6, equityLog: [] }, forceTrading: true, today: G, cfg: { garch: 0, ...cfg }, isClose: true }, { breadth, volScale: 1 });
const S = ["AAAA", "BBBB", "CCCC", "DDDD", "EEEE", "FFFF"].map((s, k) => sig(s, k));
test("savunma yok: düşüşte dip olmayan AL alınır, pozisyon sınırı 5, risk tam", async () => {
  const y = await kos(S, {}), n = await kos(S, {}, { bear: false, breadth: 0.6 }), e = await kos(S, { savYok: false });
  equal(y.savunma, false); ok(Object.keys(y.pos).length > 2 && Object.keys(y.pos).length <= 5, Object.keys(y.pos).join()); equal(JSON.stringify(Object.values(y.pos).map(p => [p.lot, p.sl])), JSON.stringify(Object.values(n.pos).map(p => [p.lot, p.sl])), "düşüşte lot ve stop normal rejimle aynı");
  equal(Object.keys(e.pos).length, 0, "bayrak kapalı: eski savunma (yalnız dip)"); equal(e.savunma, true); });
test("savunma yok: dip AL tam riskle alınır, eski kuralda yarım", async () => {
  const d = [sig("DIPA", 1, { dip: 60 })], y = Object.values((await kos(d, {})).pos)[0], e = Object.values((await kos(d, { savYok: false })).pos)[0]; ok(y && e && Math.abs(y.risk0 / e.risk0 - 2) < 0.1, `${y?.risk0} ${e?.risk0}`); });
test("savunma yok: VİOP ve ekleme düşüş rejimine bakmaz", () => { const T = readFileSync(new URL("./trader.mjs", import.meta.url), "utf8"); ok(T.includes("if (ddOK && !ayi)") && T.includes("(ayi ? 0.5 : 1) * 0.5 / pyrSl") && T.includes("const ayi = bearRegime && !cfg.savYok")); });
test("savunma yok: bayrak onaylı ve canlı, Hisse Tara onayı da canlı", () => { const f = canliFlags(JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8"))); equal(f.savYok, true); equal(f.onay15, true); ok("SAVYOK" in ONAYLI && "SAVYOK" in ZAYIF); });
