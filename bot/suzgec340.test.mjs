// #340: süzgeç 1,5 · yuvarlama · gerçek oran kaydı · nakit faizi TCMB · cihaz haberi · kuru koşu içerik eşlemesi · deney hedefleri
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { execFileSync } from "node:child_process";
import { rrDuz, direncOf } from "./rr.mjs"; import { LIVE_FLAGS, nakitFaiz, nakitCarpan, faizOn, CASH_RATE, runPaper } from "./trader.mjs"; import { cihazMetin } from "./ileti.mjs"; import { nakitKarsi } from "./nakit.mjs";
test("süzgeç 1.5 #340: motorun her katı yuvarlamaya rağmen 1,5 eşiğini geçer", () => {
  let n = 0;
  for (const k of [1.5, 2, 2.2, 2.5, 3, 4, 5]) for (let p = 0.4; p < 400; p *= 1.013) for (const c of [0.02, 0.0333, 0.05, 0.0817, 0.12]) { const pp = +p.toFixed(p < 1 ? 4 : 2), q = pp < 1 ? 4 : 2, s = +(pp * (1 - c)).toFixed(q), t = +(pp * (1 + c * k)).toFixed(q); assert.ok(rrDuz(pp, s, t) >= 1.5, `${pp} ${c} ${k}`); if (pp > 20) assert.equal(rrDuz(pp, s, t), k, `${pp} ${c} ${k}`); n++; }
  assert.ok(n > 5000); assert.equal(rrDuz(100, 90, 107), 0.7); assert.equal(rrDuz(100, 101, 110), 0); assert.equal(rrDuz(100, 90, null), 0);
});
test("süzgeç 1.5 #340: direnç = üstteki en yakın tepe, yoksa 52 hafta zirvesi, zirvede önü açık", () => {
  const B = v => v.map(h => ({ high: h })), duz = Array(60).fill(90), t = [...duz]; t[20] = 120; t[40] = 110;
  assert.equal(direncOf(B(t), 100), 110); assert.equal(direncOf(B(t), 115), 120); assert.equal(direncOf(B(t), 130), null); const u = Array(300).fill(90); u[100] = 140; assert.equal(direncOf(B(u), 100), 140);
});
const S0 = () => ({ cash: 1e6, start: 1e6, pos: {}, trades: [], equityLog: [], startDate: "2026-01-02", dayStart: 1e6 }), sg = (sym, o) => ({ sym, signal: "AL", price: 100, atr: 2, confidence: 80, avgVol: 1e7, st2: true, ...o });
const kos = async (sig, cfg) => { const l = console.log; console.log = () => {}; try { return await runPaper(sig, 10000, false, { state: S0(), forceTrading: true, nearClose: true, today: "2026-01-05", cfg: { entryClose: false, caSkip: false, onay15: false, ...cfg } }); } finally { console.log = l; } };
test("süzgeç 1.5 #340: 1,5 geçer, altı elenir; KH ve YH hedefi", async () => {
  const a = await kos([sg("AA", { rr: 1.5 }), sg("BB", { rr: 1.4 })], { minRR: 1.5 }); assert.ok(a.pos.AA); assert.ok(!a.pos.BB); assert.equal(a.pos.AA.tp, 108); assert.equal(a.pos.AA.feat.krr, 1.5);
  assert.equal((await kos([sg("AA", { rr: 3 })], { minRR: 1.5, kartHedef: true })).pos.AA.tp, 112);
  const y = await kos([sg("AA", { dr: 113 }), sg("BB", { dr: 105 }), sg("CC", { dr: null })], { minRR: 0, yapisal: 3 }); assert.equal(y.pos.AA.tp, 113); assert.ok(!y.pos.BB); assert.equal(y.pos.CC.tp, 112);
});
test("süzgeç 1.5 #340: elenen adayda gerçek oran ve kurulum yazılır", () => { const T = readFileSync(new URL("./trader.mjs", import.meta.url), "utf8"); assert.match(T, /s\.rr > 0 \? \{ rr: s\.rr \} : \{\}\), kur: setupOf\(s\)/); });
test("süzgeç 1.5 #340: canlı nakit faizi TCMB'den, geçmiş %39 kalır", () => {
  assert.equal(nakitFaiz("2026-12-21"), CASH_RATE); assert.equal(nakitFaiz("2026-12-22"), 0.36); assert.equal(faizOn("2026-12-22", false), CASH_RATE);
  const g = nakitCarpan("2026-12-19", Date.parse("2026-12-24T00:00:00Z")); assert.ok(Math.abs(g - (1 + 0.39 / 365) ** 2 * (1 + 0.36 / 365) ** 3) < 1e-9, String(g)); assert.equal(nakitCarpan("x"), 1);
  assert.equal(nakitKarsi({ start: 1000, startDate: "2026-01-01", equityLog: [{ eq: 1000 }] }, Date.parse("2027-01-01"), 0).nakit, 1000);
});
test("süzgeç 1.5 #340: cihaz düşünce acil mesaj, düşmeyince yok", () => { assert.match(cihazMetin(1, 1), /^🩺 SİSTEM UYARISI .*1 cihazda[^]*Kalan cihaz: 1/); assert.equal(cihazMetin(0, 2), null); });
test("süzgeç 1.5 #340: kuru koşu sıra farkı fark değil, içerik ve adet farkı fark", () => {
  const d = mkdtempSync(join(tmpdir(), "kk-")), y = (f, h) => { const p = join(d, f); writeFileSync(p, JSON.stringify({ mod: "m", kod: 0, log: [], yaz: h.map(x => ({ t: "tg", h: x })) })); return p; }, A = y("a", ["1", "2", "3"]);
  const k = B => { try { return [0, String(execFileSync("node", [new URL("../tools/kuru-karsilastir.mjs", import.meta.url).pathname, A, B], { env: { ...process.env, KURU_BEYAN: "" }, stdio: "pipe" }))]; } catch (e) { return [e.status, String(e.stdout)]; } };
  assert.deepEqual([k(y("b", ["2", "1", "3"]))[0], /sırası farklı/.test(k(y("b", ["2", "1", "3"]))[1])], [0, true]); const e = k(y("c", ["0", "1", "2", "3"])); assert.equal(e[0], 1); assert.match(e[1], /✗ 1 fark/); assert.equal(k(y("e", ["1", "2", "3", "3"]))[0], 1);
});
test("canlı süzgeç 1,5 #341: canlı bayrak 1,5, eşik ve üstü geçer, altı elenir", async () => { assert.equal(LIVE_FLAGS.minRR, 1.5); const a = await kos([sg("AA", { rr: 1.5 }), sg("BB", { rr: 1.49 }), sg("CC", { rr: 2 })], { minRR: LIVE_FLAGS.minRR }); assert.deepEqual([!!a.pos.AA, !!a.pos.BB, !!a.pos.CC], [true, false, true]); });
