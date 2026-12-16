// 🧪 ölçüm paketi 309: saf fonksiyonlar + canlı davranışa dokunmama güvencesi
import { test } from "node:test";
import { ok, equal, deepEqual } from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { vetoVar, gucluSektor, vcp, calOnsel, ustDilim, girisAni, huniMetni, SUZ_SEN, sadeGiris, sokVar } from "./olcum-suz.mjs";
import { viopDokum, viopMetni } from "./viop-dokum.mjs";
import { temettuOncesi } from "./olay-f.mjs";
import { bazTablo } from "../tools/viop-baz.mjs";
const G = 864e5, T0 = Date.parse("2024-01-01T07:00:00Z"), gun = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), oku = f => readFileSync(new URL(f, import.meta.url), "utf8");
const bar = (i, o, h, l, c, v = 1e6) => ({ ts: T0 + i * G, open: o, high: h, low: l, close: c, volume: v });
test("ölçüm paketi 309: veto yalnız son 5 mumdaki satılan boşluğu görür", () => {
  const duz = n => Array.from({ length: n }, (_, i) => bar(i, 10, 10.1, 9.9, 10)), a = duz(20); ok(!vetoVar(a), "düz seri");
  a[17] = bar(17, 10.5, 10.6, 10, 10.1); ok(vetoVar(a), "+%5 açıldı, altında kapandı"); const b = duz(20); b[10] = bar(10, 10.5, 10.6, 10, 10.1); ok(!vetoVar(b), "eski olay sayılmaz"); });
test("ölçüm paketi 309: güçlü sektör en az 3 üye ister, ilk 3", () => {
  const S = { A1: "A", A2: "A", A3: "A", B1: "B", B2: "B", B3: "B", C1: "C", D1: "D", D2: "D", D3: "D", E1: "E", E2: "E", E3: "E" }, r = { A: .1, B: .2, C: .9, D: .3, E: -.1 };
  deepEqual([...gucluSektor(Object.keys(S).map(k => [k, r[S[k]]]), k => S[k])].sort(), ["A", "B", "D"]); });
test("ölçüm paketi 309: kesitsel ilk dilim, sayı olmayan değer sıraya girmez", () => deepEqual([...ustDilim([{ k: "x", p: 1 }, { k: "y", p: NaN }, { k: "z", p: 2 }, { k: "t", p: 0 }], "p", 0.25)], ["z"]));
test("ölçüm paketi 309: VCP daralma + kuruyan hacim + hacimli kırılım ister, geleceğe bakmaz", () => {
  const n = 80, c = [], h = [], l = [], v = []; for (let i = 0; i < n; i++) { const g = i < 50 ? 2 : i < 60 ? 1.2 : i < 70 ? 0.8 : 0.4; c.push(20); h.push(20 + g); l.push(20 - g); v.push(i < 69 ? 100 : 50); }
  c.push(21); h.push(21.1); l.push(20); v.push(300); const s = k => c.map(() => k), g = { h, l, c, v, sma50: s(19), sma200: s(18) }; ok(vcp(g, 80)); ok(!vcp({ ...g, v: v.map((x, i) => i === 80 ? 60 : x) }, 80), "hacimsiz kırılım değil"); ok(!vcp({ ...g, sma200: s(19.5) }, 80), "trend yok");
  const k = vcp(g, 80); c.push(1); h.push(99); l.push(0); v.push(9e9); g.sma50.push(19); g.sma200.push(18); equal(vcp(g, 80), k, "sonraki mum kararı değiştirmez"); });
test("ölçüm paketi 309: CAL12 önseli pencere yılını ve sonrasını görmez, n < 20 atılır", () => {
  const Y = { sen: [{ id: "B", y: { 2023: { kur: { trend: { n: 30, w: 9 }, dip: { n: 5, w: 5 } } }, 2025: { kur: { trend: { n: 100, w: 100 } } } } }] }; deepEqual(calOnsel(Y, "2025"), { trend: 0.3 }); });
test("ölçüm paketi 309: giriş anı, pahalı açılış R'yi düşürür", () => {
  const A = [bar(0, 10, 10, 10, 10), bar(1, 11, 12, 11, 12), bar(2, 12, 13, 12, 13), bar(3, 13, 13, 13, 13)], Z = girisAni([{ sym: "X", lot: 100, notional: 1000, risk: 100, pnl: 300, open: gun(A[0].ts), close: gun(A[3].ts) }], () => A, gun);
  equal(Z.n, 1); equal(Z.acilisFark, -1); equal(Z.gercekR, 3); });
test("ölçüm paketi 309: VİOP dökümü toplamı korur, kurulum sinyalden gelir", () => {
  const T = [{ fut: "F_A", sym: "A", entry: 10, lot: 100, pnl: 500, open: "2024-01-02", close: "2024-01-12", reason: "Hedef" }, { fut: "F_B", sym: "B", entry: 10, lot: 100, pnl: -200, open: "2024-01-02", close: "2024-01-05", reason: "Zarar Durdur" }, { sym: "C", pnl: 999 }];
  const Z = viopDokum(T, { sinyal: s => s === "A" ? { htf: "YUKARI" } : { dip: 3 }, fiyat: (s, d) => d === "2024-01-02" ? 10 : 11, xu: () => 100, liste: () => ["A", "B", "D", "E", "F", "G"] });
  equal(Z.n, 2); equal(Z.toplam, 300); equal(Z.kurulum.reduce((a, x) => a + x.pnl, 0), 300); deepEqual(Z.kurulum.map(x => x.k), ["trend", "dip"]); ok(/VİOP DÖKÜMÜ · 2 işlem/.test(viopMetni(Z))); equal(viopDokum([], {}).n, 0); });
test("ölçüm paketi 309: temettü öncesi koşu, yerleştirilmiş kenarı bulur ve hak gününü tutmaz", () => {
  const N = 900, IDX = Array.from({ length: N }, (_, i) => bar(i, 100, 100, 100, 100)), D = {}, ek = {};
  for (let s = 0; s < 8; s++) { const hak = new Set([200 + s, 500 + s, 800 + s]), a = []; let p = 50; for (let i = 0; i < N; i++) { const once = [...hak].some(h => i > h - 16 && i < h); p *= once ? 1.005 : hak.has(i) ? 0.9 : 1; a.push(bar(i, p, p, p, p)); } D["H" + s] = a; ek["H" + s] = { temettu: new Set([...hak].map(i => gun(a[i].ts))) }; }
  const R = temettuOncesi({ D, IDX }, gun, ek, { bas: "2024-01-01", reps: 200 }); equal(R.n, 24); ok(R.g > 7 && R.g < 8, "hak günü −%10 düşüşü sonuca girmedi: " + R.g); equal(R.karar, "✓"); });
test("ölçüm paketi 309: VİOP baz, teorik = gerçek ise sapma 0; vadeye < 2 gün atlanır", () => {
  const s = Date.parse("2026-12-15T15:00:00Z"), T = bazTablo([{ kod: "AF2027", kok: "A", gercek: 100 * (1 + 0.39 * 45 / 365), vade: "20270129" }, { kod: "AZ2026", kok: "A", gercek: 1, vade: "20261216" }], { A: 100 }, s); equal(T.length, 1); ok(Math.abs(T[0].sapma) < 1e-9); ok(Math.abs(T[0].oran - 39) < 1e-9); });
test("ölçüm paketi 309: huni metni boşta patlamaz", () => { ok(/veri yok/.test(huniMetni(null))); ok(/rejim/.test(huniMetni({ gun: 2, aday: 10, kalan: 1, acilan: 1, bos: 1, el: { rejim: 9 } }))); ok(sadeGiris(0.96, [])); });
test("ölçüm paketi 309: canlı bot paketi içe aktarmaz, sayaç varsayılan kapalı, senaryolar tanımlı", () => {
  for (const f of readdirSync(new URL(".", import.meta.url)).filter(f => f.endsWith(".mjs") && !f.endsWith(".test.mjs") && !["portfolio-sim.mjs", "olcum-suz.mjs", "viop-dokum.mjs"].includes(f))) ok(!/olcum-suz|viop-dokum/.test(oku("./" + f)), f + " ölçüm modülünü içe aktarmamalı");
  const t = oku("./trader.mjs"), s = oku("./portfolio-sim.mjs"); equal((t.match(/cfg\.huni/g) || []).length, (t.match(/cfg\.huni\?\.\(/g) || []).length, "sayaç yalnız isteğe bağlı çağrı"); ok(!/huni/.test(oku("./bayraklar.json")));
  for (const k of [...Object.keys(SUZ_SEN), "STG0", "CAL12"]) ok(s.includes(`["${k}", `), k + " SCEN'de"); const J = JSON.parse(oku("./deney-baslat.json")); ok(J.isler.length && J.isler.every(i => i.sen)); });

test("hacimli sert düşüş: hacim + yön + pencere şartı, geleceğe bakmaz", () => {
  const s = (j, c, v) => { const a = Array.from({ length: 80 }, (_, i) => bar(i, 10, 10.1, 9.9, 10)); for (let k = j; k < 80; k++) a[k] = bar(k, c, c + .1, c - .1, c); a[j].volume = v; return a; };
  ok(sokVar(s(75, 9.3, 4e6)), "−%7, 4× hacim"); ok(!sokVar(s(75, 9.3, 2e6)), "hacimsiz"); ok(!sokVar(s(75, 9.7, 4e6)), "−%3"); ok(!sokVar(s(75, 10.7, 4e6)), "yükseliş"); ok(!sokVar(s(60, 9.3, 4e6)), "20 gün önce"); ok(!sokVar(s(75, 9.3, 4e6).slice(0, 75)), "olaydan önce bilinmez"); ok(!sokVar([]));
  ok(SUZ_SEN.SOK[0] === "sok" && SUZ_SEN.SOKD[0] === "sok"); ok(!readFileSync(new URL("./trader.mjs", import.meta.url), "utf8").includes("sokVar"), "canlı motor kullanmaz"); });
