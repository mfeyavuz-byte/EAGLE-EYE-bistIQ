// 💥 uyarı etiketi: yalnız dip AL'de yazılır, karar etkisiz, bot ve uygulama aynı hesabı kullanır
import { test } from "node:test";
import { ok, equal } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sokVar, SOK_NOT } from "./sok.mjs";
import { sigLine } from "./tara.mjs";
const oku = f => readFileSync(new URL(f, import.meta.url), "utf8");
const S = { sym: "XYZAB", signal: "AL", confidence: 70, price: 10, atr: 0.3, dip: 5, sok: true };
test("hacimli sert düşüş etiketi: dip AL'de yazılır; trend AL, SAT ve temiz dipte yazılmaz", () => {
  ok(sigLine(S).includes(SOK_NOT)); for (const d of [{ dip: 0 }, { signal: "SAT" }, { sok: undefined }]) ok(!sigLine({ ...S, ...d }).includes("sert düşüş"), JSON.stringify(d)); });
test("hacimli sert düşüş etiketi: uygulama ile bot aynı sonucu verir", () => {
  const h = oku("../standalone/index.html"), src = h.match(/function _sokVar\(a\)\{.*\}/)[0], f = new Function(src + ";return _sokVar")(); let s = 11, var_ = 0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 400; k++) { let c = 10; const a = Array.from({ length: 50 + Math.floor(rnd() * 40) }, () => { c *= 1 + (rnd() - 0.5) * 0.16; return { close: c, volume: rnd() < 0.15 ? 5e6 : 1e6 * rnd() }; }); const x = sokVar(a); var_ += x; equal(f(a), x); }
  ok(var_ > 20 && var_ < 380, "iki sonuç da denendi"); equal(f(undefined), false); ok(h.includes("Son 10 günde hacimli sert düşüş: geçmişte bu dip alımları zayıf kaldı")); });
test("hacimli sert düşüş etiketi: karar etkisiz (trader ve sıralama sok alanını okumaz)", () => {
  ok(!/\bsok\b|sokVar/.test(oku("./trader.mjs"))); equal((oku("./tara.mjs").match(/\.sok\b/g) || []).length, 1, "yalnız sokNote okur"); });
