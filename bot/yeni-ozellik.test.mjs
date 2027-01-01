import test from "node:test";
import assert from "node:assert/strict";
import { geceRejim, portKorelasyon, rsZirve52, bistPead, hesapKomut, yaklasmaUyari, gunlukEkle, gunlukKarne, aylikBirlesikOzet, sabahBrifing, kararAksiyon } from "./yeni-ozellik.mjs";

test("geceRejim, portKorelasyon, rsZirve52, bistPead", () => {
  assert.equal(geceRejim({ tur: 1.8, spy: 1.1, vix: 13.5, usdtry: 0.1 }).durum, "pozitif");
  assert.equal(geceRejim({ tur: -2.1, spy: -1.0, vix: 27, usdtry: 1.0 }).durum, "temkin");

  const mk = fn => Array.from({ length: 80 }, (_, i) => ({ close: fn(i), high: fn(i) * 1.01 }));
  const k = portKorelasyon(mk(i => 100 + i + Math.sin(i) * 3), { A: mk(i => 50 + i * 0.5 + Math.sin(i) * 1.5) });
  assert.ok(k.uyari && k.carpan === 0.5);

  const xu = Array.from({ length: 70 }, (_, i) => ({ close: 10000 - i * 30, high: 10100 - i * 30 }));
  const stk = Array.from({ length: 70 }, (_, i) => ({ close: i === 10 ? 120 : 100 + i * 0.1, high: i === 10 ? 122 : 100 + i * 0.1 }));
  assert.equal(rsZirve52(stk, xu).kirilim, true);

  const bars = Array.from({ length: 25 }, (_, i) => ({ open: 100, close: 100, volume: i === 24 ? 500 : 100 }));
  bars[24] = { open: 105, close: 107, volume: 500 };
  assert.equal(bistPead(bars).pead, true);
});

test("hesapKomut, yaklasmaUyari, gunluk, aylik, brifing, kararAksiyon", () => {
  assert.match(hesapKomut("THYAO 340 325 1", 500000, new Set(["THYAO"])), /333 lot.*VİOP/s);
  assert.match(hesapKomut("THYAO 300 325", 500000), /stop < giriş/);
  assert.equal(yaklasmaUyari([{ sym: "THYAO", tip: "tetik", seviye: 340 }], () => 337).length, 1);
  const st = {};
  assert.match(gunlukEkle(st, "THYAO +4.1 plan", "2027-01-01"), /Kaydedildi/);
  assert.match(gunlukEkle(st, "SASA -2.5 fomo", "2027-01-01"), /Kaydedildi/);
  assert.match(gunlukKarne(st), /#plan: 1 işlem.*#fomo: 1 işlem/s);
  assert.match(aylikBirlesikOzet({ ay: "2026-12", islem: 525, faiz: 83909, xu: -19.3 }), /AYLIK ÖZET/);
  const ks = [{ id: "viop", ad: "VİOP kazandırıyor mu", hazir: true }];
  assert.match(sabahBrifing({ rejim: "NORMAL", gece: { ozet: "pozitif (TUR +1.50%)" }, kararlar: ks }), /Gece \(TUR\/ABD\)/);
  assert.match(kararAksiyon(st, "beklet viop", ks, "2027-01-01"), /Beklemeye alındı/);
});
