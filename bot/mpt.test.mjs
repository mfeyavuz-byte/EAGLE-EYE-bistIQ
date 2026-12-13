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
