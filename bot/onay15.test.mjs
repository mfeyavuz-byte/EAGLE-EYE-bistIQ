// ⏱ gün içi onay ölçümü: fark hesabı, ileriye bakmama, canlıdan ayrı kalma
import { test } from "node:test";
import { equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunIciKarar, gunSonu, onayFark } from "./onay15.mjs";
import { SUZ_SEN } from "./olcum-suz.mjs";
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
test("gün içi onay: senaryo tanımlı, canlı motor okumaz, ön kayıt var", () => {
  equal(SUZ_SEN.ONAY60[0], "k60"); ok(oku("./portfolio-sim.mjs").includes('["ONAY60", ')); for (const f of ["run", "trader", "tara"]) ok(!oku(`./${f}.mjs`).includes("onay15"), f); ok(oku("../tools/DENEY-ON-KAYIT-2026-12-17-ONAY.md").includes("GÖRÜLMEDEN")); });
