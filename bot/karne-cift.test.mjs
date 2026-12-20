// Aynı 52 hafta zirvesi sinyali karnede iki kez sayılmaz (S52 + KV:52h)
import test from "node:test";
import assert from "node:assert/strict";
import { karneStats } from "./trader.mjs";

test("karneStats: KV:52h ve S52 çift sayımını engeller", () => {
  const d = new Date().toISOString().slice(0, 10);
  const K = karneStats({
    open: [],
    closed: [
      { k: "S52", sym: "BAHKM", d, cd: d, e: 10, r: "HEDEF", R: 2 },
      { k: "KV", why: "52 hafta zirvesi", sym: "BAHKM", d, cd: d, e: 10, r: "HEDEF", R: 2 },
      { k: "AL", sym: "THYAO", d, cd: d, e: 300, r: "STOP", R: -1 },
    ],
  });
  assert.equal(K.n, 2);
});
