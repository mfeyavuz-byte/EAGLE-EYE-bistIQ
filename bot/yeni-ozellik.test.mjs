import test from "node:test";
import assert from "node:assert/strict";
import { geceRejim, portKorelasyon, rsZirve52, bistPead, hesapKomut, yaklasmaUyari, gunlukEkle, gunlukKarne, aylikBirlesikOzet, sabahBrifing, kararAksiyon, kararButonlari, usdRsZirve52, haftaSonuBtcKoprusu, volHedefCarpan, kaymaKaydet, kaymaKarne, kasaMutabakat, caprazKalpAtisi, kiyasKomut, scaleOutDeney } from "./yeni-ozellik.mjs";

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
  assert.equal(kararButonlari(ks).inline_keyboard.length, 1);
});

test("usdRsZirve52, haftaSonuBtcKoprusu, volHedefCarpan, kayma, mutabakat, kalpAtisi, kiyas, scaleOut", () => {
  const days = Array.from({ length: 80 }, (_, i) => `2026-${String(Math.floor(i / 28) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`);
  const usd = days.map((date, i) => ({ date, close: 35 + i * 0.01 }));
  const stk = days.map((date, i) => ({ date, close: 100 + i * 1.2 }));
  assert.equal(usdRsZirve52(stk, usd).usdZirve, true);

  assert.equal(haftaSonuBtcKoprusu([{ close: 100000 }, { close: 96000 }, { close: 92000 }]).sok, true);
  assert.equal(haftaSonuBtcKoprusu([{ close: 100000 }, { close: 99000 }, { close: 98500 }]).sok, false);

  const eqH = Array.from({ length: 25 }, (_, i) => ({ eq: 500000 * (i % 2 ? 1.04 : 0.96) }));
  assert.ok(volHedefCarpan(eqH, 0.18, 20).carpan < 1);

  const st = { cash: 100000, pos: {}, fpos: {}, equityLog: [{ d: "2027-01-01", eq: 100000 }] };
  assert.equal(kaymaKaydet(st, { sym: "THYAO", sinyalPx: 100, dolumPx: 100.2, tarih: "2027-01-01" }).bps, 20);
  assert.match(kaymaKarne(st), /\+20\.0 bps/);
  assert.equal(kasaMutabakat(st, 100500).ok, true);
  assert.equal(kasaMutabakat(st, 110000).ok, false);

  const now = Date.now();
  assert.equal(caprazKalpAtisi([{ ad: "kriptoIQ", ts: now - 8 * 36e5 }], now, 6).length, 1);
  assert.equal(caprazKalpAtisi([{ ad: "kriptoIQ", ts: now - 1 * 36e5 }], now, 6).length, 0);

  const rA = Array.from({ length: 70 }, (_, i) => ({ close: 100 + i + Math.sin(i) }));
  const rB = Array.from({ length: 70 }, (_, i) => ({ close: 50 + i * 0.5 + Math.sin(i) * 0.5 }));
  assert.match(kiyasKomut("THYAO", "PGSUS", rA, rB, { signal: "AL" }, { signal: "NÖTR" }), /THYAO vs PGSUS.*korelasyon/s);

  const sc = scaleOutDeney([{ r: -1, mfeR: 1.2 }, { r: 2, mfeR: 2.2 }]);
  assert.ok(sc.kadOrtR > sc.hamOrtR);
});

test("2027 Q1 BIST endeks & VİOP kapanan vadeler (ASTOR, VESTL son vade 0227; ORZAX evrende)", async () => {
  const { viopCodes } = await import("./tara.mjs");
  const syms = (await import("./symbols.json", { with: { type: "json" } })).default;
  const all = (await import("./allsymbols.json", { with: { type: "json" } })).default;
  assert.ok(syms.includes("ORZAX") && all.includes("ORZAX"));
  assert.deepEqual(viopCodes("ASTOR", new Date("2027-01-01T10:00:00Z")), ["F_ASTOR0127", "F_ASTOR0227"]);
  assert.deepEqual(viopCodes("VESTL", new Date("2027-01-01T10:00:00Z")), ["F_VESTL0127", "F_VESTL0227"]);
  assert.deepEqual(viopCodes("ASTOR", new Date("2027-03-01T10:00:00Z")), []);
  assert.deepEqual(viopCodes("VESTL", new Date("2027-03-01T10:00:00Z")), []);
  assert.equal(viopCodes("THYAO", new Date("2027-01-01T10:00:00Z")).length, 3);
});

test("temizleViopChurn ve onay15Analiz", async () => {
  const { temizleViopChurn } = await import("./trader.mjs");
  const { onay15Analiz } = await import("./yeni-ozellik.mjs");
  const st = {
    trades: [
      { sym: "ENJSA", fut: "F_ENJSA1226", open: "2026-12-31", close: "2026-12-31", reason: "Vade sonu", pnl: -200 },
      { sym: "THYAO", fut: "F_THYAO1226", open: "2026-12-10", close: "2026-12-31", reason: "Vade sonu", pnl: 500 },
      { sym: "ASELS", open: "2026-12-15", close: "2026-12-20", reason: "TP", pnl: 1200 }
    ],
    atla: [
      { sym: "RTALB", d: "2026-12-23", why: "Hisse Tara onayı yok", e: 10 },
      { sym: "RTALB", d: "2026-12-23", why: "Hisse Tara onayı yok", e: 10 },
      { sym: "POLHO", d: "2026-12-23", why: "Hisse Tara onayı yok", e: 20 }
    ]
  };
  assert.equal(temizleViopChurn(st, "2027-01-02"), 1);
  assert.equal(st.trades.length, 2);
  assert.equal(st.churnArsiv.length, 1);
  assert.equal(temizleViopChurn(st, "2027-01-02"), 0);   // idempotent
  const r = onay15Analiz(st, sy => ({ RTALB: 15, POLHO: 18 }[sy]));
  assert.equal(r.n, 2); assert.equal(r.win, 1); assert.match(r.metin, /ONAY15 ELENEN AL ANALİZİ/);
});

test("onay15CanliAB, viopKapananUyari ve makroYarinSatir", async () => {
  const { onay15CanliAB, viopKapananUyari } = await import("./yeni-ozellik.mjs");
  const { makroYarinSatir } = await import("./ozet.mjs");
  const st = {
    trades: [
      { sym: "THYAO", open: "2027-01-05", pnl: 500, pnlPct: 5, risk: 250, feat: { k15: "AL" } },
      { sym: "GARAN", open: "2027-01-06", pnl: -200, pnlPct: -2, risk: 200, feat: { k15: "NÖTR" } },
      { sym: "ESKI", open: "2026-12-20", pnl: 100, pnlPct: 1, feat: { k15: "AL" } }
    ],
    fpos: { ASTOR: { n: 1 } }
  };
  const ab = onay15CanliAB(st, { bas: "2027-01-02" });
  assert.equal(ab.n, 2); assert.equal(ab.gececek.n, 1); assert.equal(ab.elenecek.n, 1);
  assert.match(ab.metin, /ONAY15 KAPATMA SONRASI A\/B/);

  const viopJ = { kapanan: { ASTOR: "2027-02", VESTL: "2027-02" } };
  const u1 = viopKapananUyari(viopJ, st, "2027-02-18");
  assert.equal(u1.engelli.has("ASTOR"), true);
  assert.equal(u1.engelli.has("VESTL"), true);
  assert.match(u1.metin, /VİOP son vade ayı.*ASTOR.*açık pozisyon var/);
  assert.equal(viopKapananUyari(viopJ, { fpos: {} }, "2027-01-02").engelli.size, 0);

  const ym = makroYarinSatir("2027-01-20", st);   // 2027-01-21 TCMB PPK
  assert.match(ym, /Yarın \(21\.01\).*TCMB faiz kararı/);
});
