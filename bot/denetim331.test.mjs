// #331 denetim kusurları: arama kutusu, MA200 değeri/yazısı, açılan sembolün adı ve fiyatı, VİOP açıklama satırları
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
const A = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), al = n => A.match(new RegExp("^(?:async )?function " + n + "\\(.*$", "m"))[0];
const { g, y, b } = new Function([al("_gun200"), al("_maYazi"), al("_bekleYazi"), "return{g:_gun200,y:_maYazi,b:_bekleYazi}"].join("\n"))();
const H = (n, c) => Array.from({ length: n }, () => ({ close: c }));
test("denetim kusurları: MA200 yazısı yalnız günlük 200 kapanışla", () => {
  assert.equal(g(H(199, 10)), null); assert.equal(g(undefined), null); assert.equal(g(H(260, 10)), 10);
  assert.equal(y("AL", 11, H(260, 10)), "MA200 üstünde"); assert.equal(y("AL", 9, H(260, 10)), "Günlük trend yukarı"); assert.equal(y("AL", 11, H(60, 10)), "Günlük trend yukarı");
  assert.equal(y("SAT", 9, H(260, 10)), "MA200 altında"); assert.equal(y("SAT", 11, H(260, 10)), "Günlük trend aşağı");
  const W = ["MA200 altında ama dip şartları (≥4/7) tutmuyor", "ADX 15"], D = ["Dip şartları (≥4/7) tutmuyor", "ADX 15"];
  assert.deepEqual(b(W, 9, H(260, 10)), W); assert.deepEqual(b(W, 11, H(260, 10)), D); assert.deepEqual(b(W, 9, null), D);
});
test("denetim kusurları: açılan sembolün fiyatı canlı dosyadan, yoksa günlük dosyadan", async () => {
  const f = (live, sym) => new Function("_liveGet", "_symGet", al("_acFiyat") + "\nreturn _acFiyat")(async () => live, async () => sym);
  assert.deepEqual(await f({ p: 110, pc: 100 }, null)("X"), { price: 110, rate: 10, hacim: 0 });
  assert.deepEqual(await f(null, { d: { c: [100, 95], v: [1, 7] } })("X"), { price: 95, rate: -5, hacim: 7 });
  assert.equal(await f(null, null)("X"), null);
});
test("denetim kusurları: sayfa kalıbı", () => {
  assert.ok(A.includes(".sy-hd{grid-template-columns:minmax(0,1fr)!important}") && A.includes('className:"sy-hd"'), "arama kutusu telefonda alt satırda");
  assert.ok(!A.includes("L({...h})") && !/[^\w$.]L\(h\)/.test(A), "toplu tazeleme açılan sembolün fiyatını silmez");
  assert.ok(A.includes('name:"BIST 100 Endeksi"')); assert.ok(!A.includes("Kontrat ayın son iş günü 18:15") && !A.includes("Hisseye dokun: kontrat grafiği"));
});
