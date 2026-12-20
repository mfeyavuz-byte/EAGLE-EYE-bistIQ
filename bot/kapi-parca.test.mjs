// #332 parçalı kapı: her koşu en çok KAPI.PARCA kural ölçer, kalanlar eski sonucuyla ve kendi tarihiyle korunur; günlük fren %1 canlı
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { KAPI, TERS, kapiSec, kapiBirles, kapiDosya, kapiKurallar, bayrakDurumlar, canliFlags } from "./kural.mjs";
const BAY = JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")), A = BAY.acik;
const olc = A.filter(b => TERS[b.sen]).map(b => b.sen);
test("parçalı kapı: 6 kural seçer, hiç ölçülmemişler önce, sonra en eski", () => {
  assert.equal(KAPI.PARCA, 6); assert.equal(olc.length, 12);
  const eski = { d: "2026-12-14", kurallar: Object.fromEntries(["RR3", "SKER", "KP", "SOG0", "GG0", "SEK", "GARCH"].map(s => [s, { kanit: "tutuyor" }])) };
  eski.kurallar.SKER.kanit = "olculemedi";
  const s1 = kapiSec(A, eski);
  assert.equal(s1.length, 6); for (const s of ["ONAY", "SAVYOK", "FREN1", "VKISA", "VTEM", "SKER"]) assert.ok(s1.includes(s), s);
  const y = kapiBirles(A, kapiDosya(A, s1.map(s => ({ ad: "sim: " + TERS[s], sonuc: "✗ x" })), { d: "2026-12-27" }), eski, s1);
  assert.equal(y.kurallar.ONAY.d, "2026-12-27"); assert.equal(y.kurallar.RR3.d, "2026-12-14"); assert.equal(y.kurallar.RR3.kanit, "tutuyor"); assert.equal(y.kurallar.S1.kanit, "olculmuyor");
  const s2 = kapiSec(A, y); assert.deepEqual(s2.slice().sort(), ["GARCH", "GG0", "KP", "RR3", "SEK", "SOG0"]);
  const z = kapiBirles(A, kapiDosya(A, s2.map(s => ({ ad: "sim: " + TERS[s], sonuc: "✗ x" })), { d: "2027-01-03" }), y, s2);
  assert.ok(olc.every(s => z.kurallar[s].d && z.kurallar[s].kanit === "tutuyor"), "iki haftada 12 kuralın hepsi ölçüldü");
  assert.deepEqual(kapiSec(A, z).slice().sort(), s1.slice().sort(), "üçüncü hafta yine en eskiler");
});
test("parçalı kapı: tazelik kural başına; eski sonuç kanıt sayılmaz, kural canlı kalır", () => {
  const K = { d: "2027-01-03", kurallar: { RR3: { kanit: "dustu", d: "2026-12-01" }, KP: { kanit: "dustu", d: "2027-01-03" } } }, now = new Date("2027-01-04T10:00:00Z");
  assert.deepEqual(Object.keys(kapiKurallar(K, now)), ["KP"]);
  const D = Object.fromEntries(bayrakDurumlar(BAY, K, null, now).map(x => [x.sen, x.durum]));
  assert.equal(D.RR3, "canli"); assert.equal(D.KP, "dustu");
  assert.equal(Object.keys(kapiKurallar({ d: "2027-01-01", kurallar: { RR3: { kanit: "tutuyor" } } }, now)).length, 1, "tarihsiz eski kayıt dosya tarihini kullanır");
});
test("günlük fren %1: FREN1 canlı, ters hâli %2; diğer dört kural canlı", () => {
  const f = canliFlags(BAY); assert.equal(f.gunFren, 0.01); assert.equal(TERS.FREN1, "FREN2");
  for (const [k, v] of [["onay15", true], ["savYok", true], ["viopKisa", true], ["viopTem", 0.9]]) assert.equal(f[k], v, k);
  const sim = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"); assert.ok(/\["FREN2", [^\n]*gunFren: 0\.02/.test(sim) && /\["FREN1", [^\n]*gunFren: 0\.01/.test(sim));
});
