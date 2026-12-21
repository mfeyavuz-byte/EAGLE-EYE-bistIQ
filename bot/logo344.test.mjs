import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
test("ASELSAN yeni amblem #344: yerel dosya, kare, 3x ekrana yeterli, saydam", () => {
  const m = JSON.parse(readFileSync(new URL("../standalone/meta.json", import.meta.url), "utf8")); assert.equal(m.ASELS[1], "logos/ASELS.png");
  const b = readFileSync(new URL("../standalone/" + m.ASELS[1], import.meta.url)), w = b.readUInt32BE(16), h = b.readUInt32BE(20); assert.equal(b.toString("latin1", 1, 4), "PNG"); assert.equal(w, h); assert.ok(w >= 156); assert.equal(b[25], 6);
});
