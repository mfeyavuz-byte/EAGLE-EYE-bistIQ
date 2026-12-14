// 📈 STG2 (#308): Stage-2 tanımı canlı tarama ↔ simülatör aynı, son mum (bugün) hariç, bayrak onaylı ve canlı
import { test } from "node:test";
import { ok, equal } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stage2 } from "./tara.mjs";
import { ONAYLI, ZAYIF, canliFlags } from "./kural.mjs";
const seri = (n, f) => Array.from({ length: n }, (_, i) => ({ close: f(i) }));
test("Stage-2: yükselen trend ✓, düşen ✗, kısa geçmiş ✗", () => {
  ok(stage2(seri(300, i => 10 + i * 0.1)), "düzenli yükselen seri Stage-2");
  ok(!stage2(seri(300, i => 50 - i * 0.1)), "düşen seri Stage-2 değil");
  ok(!stage2(seri(253, i => 10 + i * 0.1)), "son mum hariç 252 mum < 253 → false (simülatörle aynı alt sınır)");
});
test("Stage-2: son mum (bugünün kısmi mumu) karara girmez", () => {
  const a = seri(300, i => 10 + i * 0.1); a.push({ close: 1 });
  ok(stage2(a), "bugünkü çöküş mumu önceki günün kapanışına dayalı kararı değiştirmez");
  const b = seri(300, i => 10 + i * 0.1); b[b.length - 1] = { close: 1 }; b.push({ close: 100 });
  ok(!stage2(b), "dünkü kapanış SMA50 altındaysa Stage-2 değil");
});
test("Stage-2: simülatördeki tanımla aynı (kaynak metni)", () => {
  const sim = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8");
  ok(sim.includes("c[n - 1] > s50 && s50 > s150 && s150 > s200 && s200 > s200o") && sim.includes("a0.slice(0, -1)") && sim.includes("if (n < 253) continue"), "simülatör tanımı değişmedi");
});
test("STG2 bayrağı onaylı, kanıt zayıf etiketli ve canlı", () => {
  const B = JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")), r = B.acik.find(x => x.sen === "STG2");
  ok(r && r.bayrak === "stg2" && r.geriAl.n === 20 && r.geriAl.avgR === -0.17, "bayraklar.json kaydı + önceden yazılmış geri alma eşiği");
  ok("STG2" in ONAYLI && "STG2" in ZAYIF, "ONAYLI + ZAYIF");
  equal(canliFlags(B).stg2, true, "trader cfg.stg2 canlı");
});
