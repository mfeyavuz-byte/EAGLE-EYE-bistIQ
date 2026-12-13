// node bot/eslesme.test.mjs — işlem bazında eşleştirilmiş fark + değişen işlem sayacı (A1/A5)
import { readFileSync } from "node:fs";
import { eslestir, islemKanit, islemTers, islemMetni, islemOzet, ESL, dairePlasebo } from "./eslesme.mjs";
import { kapiKarar } from "./kapi.mjs";
import { kanitOf } from "./kural.mjs";
let bad = 0; const ok = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };
const gun = i => new Date(Date.UTC(2026, 0, 2 + i)).toISOString().slice(0, 10);
const T = Array.from({ length: 60 }, (_, i) => ["H" + i, gun(i), gun(i + 3), i % 2 ? 900 : -600, 50000]);

{ const e = eslestir(T, T.map(x => [...x]));
  ok(e.gecersiz && e.degisen === 0 && e.toplam === 60 && /GEÇERSİZ/.test(islemMetni(e)) && !islemKanit(e) && kanitOf("⊘ x") === "olculemedi", "A5: bayrak hiçbir işlemi değiştirmedi → geçersiz, kanıt yok, kapıda ölçülemedi"); }

{ const A = T.map((x, i) => i % 2 ? x : [x[0], x[1], x[2], 0, 50000]);   // aday zararlı işlemleri kârsız kapatıyor (her dönemde)
  const e = eslestir(T, A);
  ok(!e.gecersiz && e.degisen === 30 && e.farkli === 30 && e.top === 18000 && e.donemPoz === 3 && e.p < 0.05 && e.yuzdelik >= 95 && islemKanit(e), "tutarlı iyileşme: 30 değişen işlem, +18.000₺, p<0,05, plasebo ≥ %95, 3/3 dönem → kanıt");
  ok(kapiKarar("✓", { bhOk: true, iki: true, isl: islemKanit(e) }).karar === "✓" && kapiKarar("✓", { bhOk: true, iki: true, isl: false }).karar === "≈" && kapiKarar("✓", { bhOk: true, iki: true, isl: null }).karar === "✓", "kapı: işlem kanıtı yoksa ✓ → ≈, eski çıktıda (null) şart aranmaz"); }

{ const A = T.slice(0, 50).concat([["YENI", gun(70), gun(72), 400, 50000]]);   // aday 10 işlemi siler, 1 ekler
  const e = eslestir(T, A);
  ok(e.yalnizTaban === 10 && e.yalnizAday === 1 && e.degisen === 11 && !islemKanit(e) && /az örnek/.test(islemMetni(e)), "silinen/eklenen işlemler sayılır, 20'den az değişen işlem kanıt sayılmaz"); }

{ const A = T.map(x => [x[0], x[1], x[2], x[3] - 300, x[4]]);   // aday her işlemde kötü
  const e = eslestir(T, A);
  ok(islemTers(e) && !islemKanit(e) && e.donemPoz === 0, "her dönemde kötü aday → kapatma kanıtı (islemTers)"); }

{ const A = T.map((x, i) => [x[0], x[1], x[2], x[3] + (i < 40 ? 200 : -900), x[4]]);   // ilk 2 dönem iyi, son dönem çok kötü
  const e = eslestir(T, A);
  ok(e.donemPoz < ESL.DONEM && !islemKanit(e), "üç dönemden biri tutmazsa kanıt yok"); }

{ const days = Array.from({ length: 200 }, (_, i) => gun(i)), sicra = new Set([30, 60, 90, 120, 150, 180]);   // fiyat yalnız bu günlerde %5 sıçrar
  const fiyat = {}; for (const h of ["A", "B"]) { let p = 100; fiyat[h] = new Map(days.map((d, i) => [d, p *= sicra.has(i) ? 1.05 : 1.0005])); }
  const px = (h, d) => fiyat[h]?.get(d) ?? null, L = [...sicra].flatMap(i => ["A", "B"].map(h => ({ sym: h, open: days[i - 1], close: days[i + 1] })));
  const iyi = dairePlasebo(L, days, px), rast = dairePlasebo(L.map(m => ({ ...m, open: days[days.indexOf(m.open) + 10], close: days[days.indexOf(m.close) + 10] })), days, px);
  ok(iyi.pct >= 95 && iyi.n === 12 && rast.pct < 95 && dairePlasebo(L.slice(0, 5), days, px) === null, "A4 dairesel plasebo: sıçramadan önce giren zamanlama ≥ %95, kaydırılmış zamanlama değil, az işlem → yok"); }
ok(islemOzet([{ sym: "A", open: "2026-01-02", close: "2026-01-05", pnl: 12.6, notional: 1000.4 }, { sym: "F", fut: true, open: "2026-01-02" }]).length === 1, "işlem özeti: vadeli hariç, ₺ yuvarlanır");
{ const S = readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8"), D = readFileSync(new URL("../tools/deney.mjs", import.meta.url), "utf8");
  ok(/isl: islemOzet\(M\)/.test(S) && /eslestir\(b\.isl, x\.isl\)/.test(D) && /isl: E0 \? islemKanit\(E0\)/.test(D) && /gecersiz: true/.test(D), "simülatör işlem listesini yazar, deney eşleştirir, kapıya bağlar, geçersizi kaydeder"); }

console.log(bad ? `✗ ${bad} hata` : "✓ işlem eşleşmesi testleri geçti"); process.exit(bad ? 1 : 0);
