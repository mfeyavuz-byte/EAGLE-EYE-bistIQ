import { test } from "node:test";
import { deepEqual, equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENDEKSLER, endeksBirlestir, endeksTopla, tvEndeks } from "./endeks-tara.mjs";
const yanit = (d, ok = true) => async () => ({ ok, json: async () => ({ data: d }) }), L = [{ sym: "AAA", name: "AAA", close: 1, chg: 0, vol: 1 }];
test("endeks taraması: TradingView satırı dosya biçimine çevrilir; hata ve bozuk satır boş döner", async () => {
  deepEqual(await tvEndeks("XU030", yanit([{ d: ["GUBRF", 271, 0.7434, 1250894] }, { d: ["X", 5, 1, 1] }, { d: ["SIFIR", 0, 1, 1] }])), [{ sym: "GUBRF", name: "GUBRF", close: 271, chg: 0.74, vol: 1250894 }]);
  deepEqual(await tvEndeks("XU030", yanit([], false)), []); deepEqual(await tvEndeks("XU030", async () => { throw new Error("ağ"); }), []); });
test("endeks taraması: MCP 503 iken beş endeks dolar; TradingView boşsa MCP yedek", async () => {
  let n = 0; const a = await endeksTopla(async () => { n++; return []; }, async () => L); ok(ENDEKSLER.every(k => a.indices[k].length === 1)); equal(n, 0);
  const b = await endeksTopla(async () => [{ symbol: "BBB", close: 2, change: 1, volume: 3 }], async () => []); equal(b.indices.XU100[0].sym, "BBB"); equal(b.kaynak.XU100, "mcp");
  const c = await endeksTopla(async () => { throw new Error("503"); }, async () => []); equal(c.kaynak.XU100, "yok"); equal(endeksBirlestir(c, null).yaz, false); });
test("endeks taraması: boş endeks eski listeyi silmez, eksik gün tamam sayılmaz", () => {
  const bos = Object.fromEntries(ENDEKSLER.map(k => [k, L])), y = endeksBirlestir({ ts: 2, indices: { ...bos, XU030: [] } }, { indices: { XU030: [{ sym: "ESKI" }] } });
  equal(y.d.indices.XU030[0].sym, "ESKI"); deepEqual(y.eksik, ["XU030"]); ok(!y.tam && y.yaz); ok(endeksBirlestir({ ts: 2, indices: bos }, null).tam);
  ok(readFileSync(new URL("./run.mjs", import.meta.url), "utf8").includes("if (b.tam) st.idxGun = st.dayKey;")); });
