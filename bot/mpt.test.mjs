// 📊 #299 Model portföy → Eagle Trader deneyi (MPT): simülatör haftalık üyelik, trader puanı; canlı bayrak kapalı (önce ölç)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("MPT: model portföy üyesi aday puanı (yalnız deney, canlı bayrak kapalı)", () => {
  const T = readFileSync(new URL("./trader.mjs", import.meta.url), "utf8"), P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), F = JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8"));
  assert.match(T, /\(cfg\.mpPri && s\.inMP \? cfg\.mpPri : 0\)/);
  assert.match(P, /\["MPT", "Model portföy → Eagle Trader/); assert.match(P, /buildModels\(Object\.fromEntries\(Object\.entries\(sd\)\.map\(\(\[k, a\]\) => \[k, a\.slice\(0, -1\)\]\)\), ir\.slice\(0, -1\)\)/);   // önceki günün verisi (ileriye bakış yok)
  assert.ok(!(F.acik || []).some(x => x.bayrak === "mpPri"), "mpPri canlıda açılmadı");
});
test("MPB: model üyesi sinyalsiz aday (yalnız simülatör cfg.mpBuy; B etkilenmez)", () => {
  const T = readFileSync(new URL("./trader.mjs", import.meta.url), "utf8"), P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8");
  assert.match(T, /function setupOf\(s\) \{ return s\.mpB \? "model"/); assert.match(T, /if \(cfg\.mpBuy\) \{ const nM =/); assert.match(T, /s => s\.mpB \|\| \(s\.rr \|\| 0\) >= cfg\.minRR/);
  assert.match(P, /if \(cfg\.mpBuy && last\) for \(const s of \(cfg\.mpL === "p52" \? DD\[day\]\.p52 : DD\[day\]\.mp\)/);   /* #309: P52 listesi yalnız mpL ile, varsayılan model listesi aynı */ assert.match(P, /\["MPB", "Model portföy işlem alır/);
});
test("GARCH canlı bayrak (#301): onaylı, canlıda önceki 250 kapanış, simülatör B taşır, GARCH0 kapalı hâli", async () => {
  const T = readFileSync(new URL("./trader.mjs", import.meta.url), "utf8"), P = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), { ONAYLI, TERS } = await import("./kural.mjs"), { LIVE_FLAGS } = await import("./trader.mjs");
  assert.equal(LIVE_FLAGS.garch, 0.03); assert.ok(ONAYLI.GARCH && TERS.GARCH === "GARCH0");
  assert.match(T, /if \(cfg\.garch && !cfg\.garchF && !_test && candidates\.length\)/); assert.match(T, /istDay\(a\.at\(-1\)\.ts\) === today\) a = a\.slice\(0, -1\)/);
  assert.match(P, /if \(cfg\.garch == null && LF_\.garch\) cfg = \{ \.\.\.cfg, garch: LF_\.garch \}/); assert.match(P, /\["GARCH0", "GARCH kapalı/);
});
