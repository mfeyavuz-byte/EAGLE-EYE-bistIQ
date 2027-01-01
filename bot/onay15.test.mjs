// ⏱ gün içi onay ölçümü: fark hesabı, ileriye bakmama, canlıdan ayrı kalma
import { test } from "node:test";
import { equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunIciKarar, gunSonu, onayFark } from "./onay15.mjs";
import { ONAYLI, ZAYIF, canliFlags } from "./kural.mjs";
import { runPaper } from "./trader.mjs";
import { tohum } from "./kapi.mjs";
const oku = f => readFileSync(new URL(f, import.meta.url), "utf8"), gun = i => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const uret = (etki, r = tohum(5)) => Array.from({ length: 60 }, (_, d) => Array.from({ length: 20 }, () => { const on = r() < 0.4; return { day: gun(d), on, r: { 10: (r() - 0.5) * 6 + (on ? etki : 0) } }; })).flat();
test("gün içi onay: gerçek fark bulunur, farksız veri geçmez, az veri ölçülemez", () => {
  const v = onayFark(uret(2), 10); ok(v.ok && v.fark > 1.5 && v.pl >= 95, JSON.stringify(v)); const z = onayFark(uret(-2), 10); ok(!z.ok && z.fark < -1.5);
  ok(!onayFark(uret(0), 10).ok); const a = onayFark(uret(2).slice(0, 30), 10); equal(a.pl, null); ok(!a.ok); ok(!onayFark([], 10).ok); equal(onayFark([{ day: gun(0), on: null, r: { 10: 1 } }], 10).n, 0); });
test("gün içi onay: yalnız gün sonuna kadarki mumlar görülür, kısa veri null", () => {
  equal(gunSonu("2026-12-17"), Date.parse("2026-12-18T00:00:00+03:00"));
  const r = tohum(9), mum = (n, t0, dt, e) => { let c = 100; return Array.from({ length: n }, (_, i) => { c *= 1 + e + (r() - 0.5) * 0.02; return { ts: t0 + i * dt, open: c, high: c * 1.01, low: c * 0.99, close: c, volume: 1e6 }; }); };
  const G = mum(260, 0, 864e5, 0.002), M = mum(400, 0, 36e5, 0.001), b = M[300].ts, once = gunIciKarar(M, G, b); ok(["AL", "SAT", "BEKLE"].includes(once) || typeof once === "string");
  equal(gunIciKarar(M.slice(0, 300).concat(M.slice(300).map(x => ({ ...x, close: 1, low: 1 }))), G, b), once, "sonraki mumlar kararı değiştirmez"); equal(gunIciKarar(M.slice(0, 100), G), null); equal(gunIciKarar(null, G), null); });
test("gün içi onay: ön kayıt, simülatör tabanı canlıyla aynı süzgeci taşır, kapalı hâli ölçülebilir", () => {
  const P = oku("./portfolio-sim.mjs"); ok(P.includes('["ONAY0", ') && P.includes("onay15: false") && P.includes("g.k15 = f ?? undefined")); ok(oku("../tools/DENEY-ON-KAYIT-2026-12-17-ONAY.md").includes("GÖRÜLMEDEN")); });
test("Hisse Tara onayı bayrağı: kullanıcı onayıyla kapatıldı, geri alma eşiği ve tanımı arşivde", () => {
  const B = JSON.parse(oku("./bayraklar.json")), r = B.kapali.find(x => x.sen === "ONAY"); ok(r.bayrak === "onay15" && r.geriAl.n === 20 && r.geriAl.avgR === -0.31 && /kanıt zayıf/.test(r.kanit)); ok("ONAY" in ONAYLI && "ONAY" in ZAYIF); equal(canliFlags(B).onay15, undefined); });
test("Hisse Tara onayı: açıkken 15 dk AL değilse alınmaz, AL ise ve veri yoksa alınır, dip dahil", async () => {
  const s = (sym, k15, x = {}) => ({ sym, signal: "AL", price: 100, st2: true, k15, confidence: 80, target1: 130, stopLoss: 94, dip: 0, htf: "YUKARI", rs: 3, rr: 5, atr: 2, avgVol: 1e7, secStrong: false, ...x });
  const al = async (sig, cfg = { onay15: true }) => { const st = await runPaper([sig], 10000, false, { state: { cash: 500000, start: 500000, pos: {}, trades: [], dayKey: "2026-12-18", dayStart: 500000 }, forceTrading: true, today: "2026-12-18", cfg, isClose: true }, { breadth: 0.6 }); return Object.keys(st.pos).length; };
  equal(await al(s("AAAA", "AL")), 1, "onaylı"); equal(await al(s("BBBB", "NÖTR")), 0, "onaysız"); equal(await al(s("CCCC", "SAT")), 0, "ters"); equal(await al(s("DDDD", undefined)), 1, "veri yok");
  equal(await al(s("EEEE", "NÖTR", { dip: 60 })), 0, "dip onaysız"); equal(await al(s("BBBB", "NÖTR"), { onay15: false }), 1, "bayrak kapalı"); });
