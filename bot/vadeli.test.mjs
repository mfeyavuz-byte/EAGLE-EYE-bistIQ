// 📑 #297 VİOP kontrat fiyatı biriktirme (saf fonksiyonlar, ağ yok)
import test from "node:test";
import assert from "node:assert/strict";
import { vfMerge, vfRoot, istGun } from "./vadeli.mjs";
test("VİOP kontrat: kök adı ve günlük birikim", () => {
  assert.equal(vfRoot("THYAOZ2026"), "THYAO"); assert.equal(vfRoot("XU030DG2027"), "XU030D"); assert.equal(vfRoot("XAUTRY1!"), "XAUTRY");
  const t0 = Date.parse("2026-12-14T09:00:00Z"), r = p => [{ c: "THYAO1!", p, ch: 1, ex: null, v: 1, oi: 1 }, { c: "THYAOZ2026", p, ch: 1, ex: "20261231", v: 1, oi: 1 }];
  let o = vfMerge(null, r(340), t0); o = vfMerge(o, r(341), t0 + 3e5); o = vfMerge(o, r(345), t0 + 864e5);
  assert.deepEqual(o.d["THYAOZ2026"], [[istGun(t0), 341], [istGun(t0 + 864e5), 345]]);   // aynı gün üzerine yazar, ertesi gün ekler
  assert.equal(o.q["THYAO1!"][0], 345); assert.ok(o.i["THYAO1!"].length >= 1 && !o.i["THYAOZ2026"]);   // gün içi yalnız sürekli kontrat
  assert.ok(o.i["THYAO1!"].every(x => x[0] >= Math.floor((t0 + 864e5 - 2 * 864e5) / 6e4)));
  const z = vfMerge(o, [], t0 + 500 * 864e5); assert.ok(!z.d["THYAOZ2026"]);   // 400 günden eski ve listede yok → silinir
});
