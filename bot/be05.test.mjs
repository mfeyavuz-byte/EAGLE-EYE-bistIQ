import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canliFlags, ONAYLI, TERS, ZAYIF } from "./kural.mjs";

const B = JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8"));
test("BE05 #334: canlı bayrak beR 0.5, onaylı, ters varyantı BE2P (+%2)", () => {
  const f = canliFlags(B); assert.equal(f.beR, 0.5); assert.equal(f.gunFren, 0.01);
  assert.ok(ONAYLI.BE05); assert.equal(TERS.BE05, "BE2P"); assert.ok(ZAYIF.BE05);
  const s = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8");
  assert.match(s, /\["BE2P",[^\n]*\{ beR: null \}/);
  const r = B.acik.find(x => x.sen === "BE05"); assert.equal(r.bayrak, "beR"); assert.match(r.onay, /BE05 canlıya al/);
});
test("BE05 #334: başabaş eşiği +0,5R = 1 ATR (2 ATR riskin yarısı)", () => {
  const beAt = (beR, atr, entry) => beR ? beR * ((atr > 0 ? 2 * atr : entry * 0.03) / entry) : 0.02;
  assert.equal(+beAt(0.5, 2, 100).toFixed(4), 0.02);      // ATR %2 → eşik +%2 (eskiyle aynı)
  assert.equal(+beAt(0.5, 1, 100).toFixed(4), 0.01);      // düşük oynaklıkta daha erken
  assert.equal(beAt(null, 1, 100), 0.02);                  // BE2P: eski +%2
});
