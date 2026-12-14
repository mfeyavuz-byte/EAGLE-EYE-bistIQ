// 🛡 KANIT KORUMASI TESTİ (#305) — ağsız, saf fonksiyon. Çalıştır: node bot/kanit.test.mjs  (ya da node --test bot/kanit.test.mjs)
import test from "node:test";
import assert from "node:assert/strict";
import { paketKur, ciktiDogrula, koru, istem, sablon, temiz, GUVENLI, VERI_YAS_DK } from "./kanit.mjs";

const SIMDI = Date.parse("2026-12-14T09:00:00Z"), TZ = "Europe/Istanbul", MAX = VERI_YAS_DK * 6e4;   // 12:00 İstanbul
const o = (id, sembol, alan, deger, birim = "", x = {}) => ({ id, sembol, piyasa: "BIST", alan, deger, birim, kaynak: "tarama", ts: SIMDI - 10 * 6e4, guncel: SIMDI - 10 * 6e4, ...x });
const OGE = [o("thyao.sinyal", "THYAO", "sinyal", "AL"), o("thyao.guven", "THYAO", "guven", 82, "/100"), o("thyao.rr", "THYAO", "rr", 2.1, "R"),
  o("thyao.fiyat", "THYAO", "fiyat", 312.75, "TL"), o("rejim", "XU100", "rejim", "NORMAL")];
const kur = (L = OGE, x = {}) => paketKur(L, { simdi: SIMDI, maxYasMs: MAX, piyasa: "BIST", ...x });
const J = (...c) => JSON.stringify({ iddialar: c.map(([metin, ...kanit]) => ({ metin, kanit })) });
const dogrula = ham => ciktiDogrula(ham, kur().paket, { tz: TZ });

test("geçerli kanıt + kanıta bağlı iddialar → kabul (TR ondalık, yüzde değil sayı, saat, kod çiti)", () => {
  const pk = kur(); assert.equal(pk.ok, true); assert.equal(pk.paket.length, 5);
  const v = dogrula("```json\n" + J(["THYAO motorda AL; güven 82/100, R:R 2,1.", "thyao.sinyal", "thyao.guven", "thyao.rr"],
    ["Son fiyat 312,75 TL (11:50 verisi).", "thyao.fiyat"], ["Rejim NORMAL.", "rejim"]) + "\n```");
  assert.equal(v.ok, true, JSON.stringify(v.hatalar)); assert.equal(v.iddialar.length, 3);
  assert.match(sablon(pk.paket), /THYAO: sinyal AL · guven 82\/100 · rr 2,1R · fiyat 312,75TL/);
  assert.match(istem(pk.paket, "görev", TZ), /"zaman":"2026-12-14 11:50"/);   // istem yerel saatle
});

test("eksik / bozuk / kaynağı belirsiz veri → paket düşer", () => {
  assert.match(kur([]).hatalar.join(), /kanıt yok/);
  assert.match(kur([o("a", "THYAO", "fiyat", null)]).hatalar.join(), /değer eksik/);
  assert.match(kur([o("a", "THYAO", "fiyat", NaN)]).hatalar.join(), /değer eksik/);
  assert.match(kur([o("a", "THYAO", "fiyat", 1, "TL", { kaynak: "" })]).hatalar.join(), /kaynak belirsiz/);
  assert.match(kur([o("a", "thyao", "fiyat", 1)]).hatalar.join(), /sembol geçersiz/);
  assert.match(kur([o("a", "THYAO", "fiyat", 1, "TL", { piyasa: "ABD" })]).hatalar.join(), /piyasa uyuşmuyor/);
  assert.match(kur([o("a", "THYAO", "fiyat", 1, "TL", { ts: undefined })]).hatalar.join(), /zaman damgası yok/);
  assert.match(kur([o("a", "THYAO", "fiyat", 1), o("a", "GARAN", "fiyat", 2)]).hatalar.join(), /kimlik tekrarı/);
  assert.match(kur([null]).hatalar.join(), /bozuk kanıt/);
});

test("bayat veri ve tanımsız yaş sınırı → paket düşer (sayı uydurulmaz)", () => {
  assert.match(kur([o("a", "THYAO", "fiyat", 1, "TL", { ts: SIMDI - 46 * 6e4, guncel: SIMDI - 46 * 6e4 })]).hatalar.join(), /bayat: a 46 dk/);
  assert.equal(kur([o("a", "THYAO", "fiyat", 1, "TL", { ts: SIMDI - 44 * 6e4, guncel: SIMDI - 44 * 6e4 })]).ok, true);
  assert.match(kur(OGE, { bayat: "⛔ VERİ BAYAT: XU100 son veri 2026-12-12 tarihli" }).hatalar.join(), /veri bayat/);
  assert.match(kur(OGE, { maxYasMs: null }).hatalar.join(), /yaşı sınırı tanımlı değil/);
  assert.match(kur([o("a", "THYAO", "fiyat", 1, "TL", { ts: SIMDI + 6e4, guncel: SIMDI + 6e4 })]).hatalar.join(), /gelecekte/);
});

test("çelişkili veri (aynı sembol + alan, farklı değer) → paket düşer", () => {
  assert.match(kur([o("a", "THYAO", "fiyat", 312.75), o("b", "THYAO", "fiyat", 299)]).hatalar.join(), /çelişkili veri: THYAO\|fiyat/);
});

test("desteksiz iddia → red", () => {
  assert.match(dogrula(J(["THYAO güçlü."])).hatalar.join(), /kanıt kimliği yok/);
  assert.match(dogrula(J(["Bilanço iyi geldi.", "thyao.bilanco"])).hatalar.join(), /pakette olmayan kanıt kimliği/);
});

test("yanlış sayı, yüzde, sembol, sinyal, tarih ve saat → red", () => {
  assert.match(dogrula(J(["Güven 85/100.", "thyao.guven"])).hatalar.join(), /sayı kanıtla eşleşmiyor \(85\)/);
  assert.match(dogrula(J(["Fiyat 312,8 TL.", "thyao.guven"])).hatalar.join(), /sayı kanıtla eşleşmiyor/);   // değer başka kanıtta: alıntılanmamış
  assert.match(dogrula(J(["%12 yükseldi.", "thyao.fiyat"])).hatalar.join(), /sayı kanıtla eşleşmiyor \(12\)/);
  assert.match(dogrula(J(["Güven −82.", "thyao.guven"])).hatalar.join(), /sayı kanıtla eşleşmiyor/);    // işaret ters
  assert.match(dogrula(J(["GARAN da AL veriyor.", "thyao.sinyal"])).hatalar.join(), /kanıtsız sembol\/terim GARAN/);
  assert.match(dogrula(J(["THYAO motorda SAT.", "thyao.sinyal"])).hatalar.join(), /"SAT" alıntılanan sinyal/);
  assert.match(dogrula(J(["Veri 2026-12-13 tarihli.", "thyao.fiyat"])).hatalar.join(), /tarih kanıtla eşleşmiyor/);
  assert.match(dogrula(J(["Veri 10:15 itibarıyla.", "thyao.fiyat"])).hatalar.join(), /saat kanıtla eşleşmiyor/);
  assert.equal(dogrula(J(["Veri 14.12.2026 tarihli.", "thyao.fiyat"])).ok, true);
});

test("yönlendirme / kesinlik dili → red (AI öneri ya da emir üretmez)", () => {
  for (const m of ["THYAO kesinlikle yükselir.", "Hemen alın.", "Pozisyon açılmalı: pozisyon aç.", "Satın almak mantıklı.", "Tavsiye: tut."])
    assert.equal(dogrula(J([m, "thyao.sinyal"])).ok, false, m);
});

test("model / biçim hatası → red, tekrar sorma yok (koru tek çağrı, günlüğe teknik neden)", () => {
  for (const ham of [null, "", "THYAO: güçlü görünüyor", "{bozuk", "[]", JSON.stringify({ iddialar: [] }), JSON.stringify({ iddialar: [{ metin: "x", kanit: ["rejim"] }], ek: 1 }),
    JSON.stringify({ iddialar: [{ metin: "Rejim NORMAL.", kanit: ["rejim"], kaynak: "uydurma" }] })])
    assert.equal(dogrula(ham).ok, false, String(ham));
  const log = []; const eski = console.error; console.error = (...a) => log.push(a.join(" "));
  try { const v = koru("test", "{bozuk", kur()); assert.equal(v.ok, false); assert.equal(koru("test", J(["Rejim NORMAL.", "rejim"]), kur({}, {})).ok, false); }
  finally { console.error = eski; }
  assert.equal(log.length, 2); assert.match(log[0], /^\[kanit\] test: çıktı JSON değil/);
  assert.equal(temiz("hata Bearer abc.def sk-ant-123 AIzaXYZ"), "hata *** *** ***");
  assert.match(GUVENLI, /Veri doğrulanamadı/);
});
