import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { faizOn, TCMB, ayrimSatir, cikisSay, CASH_RATE } from "./trader.mjs";

test("denetim-p #333: tarihsel faiz yalnız deneyde, tablo sıralı, canlı oran değişmez", () => {
  assert.equal(faizOn("2019-01-01", false), CASH_RATE);
  assert.equal(faizOn("2017-06-01", true), 0.08);
  assert.equal(faizOn("2018-10-01", true), 0.24);
  assert.equal(faizOn("2021-12-17", true), 0.14);   // karar günü yeni oran
  assert.equal(faizOn("2024-06-01", true), 0.5);
  assert.ok(TCMB.every((r, i) => !i || r[0] > TCMB[i - 1][0]));
});

test("denetim-p #333: getiri ayrımı (işlem ↔ faiz) ve çıkış nedeni sayımı", () => {
  const s = ayrimSatir({ ip: -1.84, fp: 15.52, it: -9168, fz: 77578 });
  assert.match(s, /işlemler -1\.84%/); assert.match(s, /nakit faizi \+15\.52%/); assert.match(s, /kâr faizden/);
  assert.doesNotMatch(ayrimSatir({ ip: 3, fp: 2, it: 100, fz: 50 }), /kâr faizden/);
  assert.equal(ayrimSatir(null), "");
  const c = cikisSay([{ reason: "BE", pnl: -10 }, { reason: "BE", pnl: 5 }, { reason: "TP-yarı", pnl: 100 }, {}]);
  assert.deepEqual(c.BE, { n: 2, pnl: -5 }); assert.equal(c["?"].n, 1);
});

test("denetim-p #333: başabaş ve tarihsel faiz varyantları simülatörde", () => {
  const s = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8");
  for (const [k, v] of [["BE05", "beR: 0.5"], ["BE1", "beR: 1"], ["BE15", "beR: 1.5"], ["BE0", "beR: 99"], ["FTB", "faizTarih: true"], ["FTK", "faizTarih: true"]])
    assert.match(s, new RegExp(`\\["${k}",[^\\n]*${v.replace(".", "\\.")}`), k);
});

test("denetim-p #333: kuru koşu beyanlı fark yeşil, beyansız fark kırmızı", () => {
  const d = mkdtempSync(join(tmpdir(), "kb-")), A = join(d, "a.json"), B = join(d, "b.json");
  writeFileSync(A, JSON.stringify({ mod: "cmd", kod: 0, yaz: [{ t: "tg", u: "x", h: "1" }], log: [] }));
  writeFileSync(B, JSON.stringify({ mod: "cmd", kod: 0, yaz: [{ t: "tg", u: "x", h: "2" }], log: [] }));
  const kos = env => { try { execFileSync("node", [new URL("../tools/kuru-karsilastir.mjs", import.meta.url).pathname, A, B], { env: { ...process.env, ...env }, stdio: "pipe" }); return 0; } catch (e) { return e.status; } };
  assert.equal(kos({ KURU_BEYAN: "", KURU_MOD: "komut" }), 1);
  assert.equal(kos({ KURU_BEYAN: "komut", KURU_MOD: "komut" }), 0);
  assert.equal(kos({ KURU_BEYAN: "hepsi", KURU_MOD: "data" }), 0);
  assert.equal(kos({ KURU_BEYAN: "data", KURU_MOD: "komut" }), 1);
});
