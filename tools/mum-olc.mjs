// 🕯 MUM FORMASYONLARI ÖLÇÜMÜ (2026-12-13, kullanıcı "evet ölç"): arsiv/src/App.js'teki 5 formasyon (çekiç, kayan yıldız, sabah/akşam yıldızı,
// üç beyaz asker) — hiç ölçülmemişti. Yöntem tools/olc-sablon.mjs ile birebir: geçmişe göre evren (haftalık 20 g TL hacmi ilk 200), dönem 3'e bölünür,
// XU100'e göre fazla getiri, %0,2 kayma, plasebo (aynı dönemde rastgele giriş, 500 tekrar, yüzdelik ≥ 95), ✓ = 3 dönem + VE plasebo ≥ 95.
// Her formasyon iki biçimde: "ham" (arşivdeki tanım, bağlamsız) ve "bağlam" (klasik tanım: dönüş formasyonu önceki 5 günlük harekete karşı).
// SAT yönlü (kayan yıldız, akşam yıldızı) = sonraki fazla getiri NEGATİFSE kazanç (çıkış/kaçınma sinyali; açığa satış değil).
// Kullanım: node tools/mum-olc.mjs [--y=5y] [--h=5,10] [--maliyet=0.2] [--kaydet]   (--kaydet: her kural bot/kural-defteri.json'a satır)
import { readFileSync, writeFileSync } from "node:fs";
import { fetchRange, istDay } from "../bot/data.mjs";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("=");
const N = 200, Y = arg("y") || "5y", H = (arg("h") || "5,10").split(",").map(Number), COST = +(arg("maliyet") || 0.2), KAYDET = process.argv.includes("--kaydet");
// ── formasyonlar (arşiv App.js tanımları) ──
const govde = b => Math.abs(b.close - b.open), ust = b => b.high - Math.max(b.close, b.open), alt = b => Math.min(b.close, b.open) - b.low;
const cekic = b => b.high > b.low && alt(b) > govde(b) * 2 && ust(b) < govde(b) * 0.5;
const kayan = b => b.high > b.low && ust(b) > govde(b) * 2 && alt(b) < govde(b) * 0.5;
const yildiz = (c1, c2) => govde(c2) < Math.max(0.001, (c1.high - c1.low) * 0.35);
const sabah = (c1, c2, c3) => yildiz(c1, c2) && c1.close < c1.open && c3.close > c3.open && c3.close > (c1.open + c1.close) / 2;
const aksam = (c1, c2, c3) => yildiz(c1, c2) && c1.close > c1.open && c3.close < c3.open && c3.close < (c1.open + c1.close) / 2;
const asker = (c1, c2, c3) => c1.close > c1.open && c2.close > c2.open && c3.close > c3.open && c3.close > c2.close && c2.close > c1.close;
const dus = (d, i, k) => i - k - 5 >= 0 && d[i - k].close < d[i - k - 5].close, yuk = (d, i, k) => i - k - 5 >= 0 && d[i - k].close > d[i - k - 5].close;   /* önceki 5 günlük hareket (formasyon öncesi mumda biter) */
const K = [
  ["çekiç (ham)", 1, (d, i) => cekic(d[i])], ["çekiç (düşüş sonrası)", 1, (d, i) => cekic(d[i]) && dus(d, i, 1)],
  ["kayan yıldız (ham)", -1, (d, i) => kayan(d[i])], ["kayan yıldız (yükseliş sonrası)", -1, (d, i) => kayan(d[i]) && yuk(d, i, 1)],
  ["sabah yıldızı (ham)", 1, (d, i) => sabah(d[i - 2], d[i - 1], d[i])], ["sabah yıldızı (düşüş sonrası)", 1, (d, i) => sabah(d[i - 2], d[i - 1], d[i]) && dus(d, i, 2)],
  ["akşam yıldızı (ham)", -1, (d, i) => aksam(d[i - 2], d[i - 1], d[i])], ["akşam yıldızı (yükseliş sonrası)", -1, (d, i) => aksam(d[i - 2], d[i - 1], d[i]) && yuk(d, i, 2)],
  ["üç beyaz asker (ham)", 1, (d, i) => asker(d[i - 2], d[i - 1], d[i])], ["üç beyaz asker (düşüş sonrası)", 1, (d, i) => asker(d[i - 2], d[i - 1], d[i]) && dus(d, i, 2)],
];
const J = f => JSON.parse(readFileSync(new URL("../bot/" + f, import.meta.url), "utf8")), EXCL = J("excluded.json");
const EX = new Set([...EXCL.list.filter(x => !EXCL.istisna.includes(x)), ...(EXCL.kalici || [])]);
const SYMS = J("allsymbols.json").filter(s => !EX.has(s) && !/^(XU|ALTIN$|OPT)/.test(s));
const xu = await fetchRange("XU100", "1d", Y), XM = new Map(xu.map(r => [istDay(r.ts), r.close])), XD = xu.map(r => istDay(r.ts));
const t1 = XD[Math.floor(XD.length / 3)], t2 = XD[Math.floor(XD.length * 2 / 3)];
const DATA = new Map(); for (let b = 0; b < SYMS.length; b += 8) await Promise.all(SYMS.slice(b, b + 8).map(async s => { try { const d = await fetchRange(s, "1d", Y); if (d && d.length >= 60) DATA.set(s, d); } catch {} }));
const wk = day => new Date(Date.parse(day) - ((new Date(day).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10), UNI = new Map();
{ const IX = new Map([...DATA].map(([s, d]) => [s, new Map(d.map((r, i) => [istDay(r.ts), i]))]));
  for (const day of XD) { const w = wk(day); if (UNI.has(w)) continue; const V = [];
    for (const [s, d] of DATA) { const j = (IX.get(s).get(day) ?? -1) - 1; if (j < 25) continue; let t = 0; for (let i = j - 19; i <= j; i++) t += d[i].close * (d[i].volume || 0); V.push([s, t / 20]); }
    UNI.set(w, new Set(V.sort((a, b) => b[1] - a[1]).slice(0, N).map(x => x[0]))); } }
const R = K.map(() => H.map(() => [[], [], []])), POOL = H.map(() => [[], [], []]);
for (const [s, d] of DATA) for (let i = 10; i < d.length; i++) { const day = istDay(d[i].ts); if (!UNI.get(wk(day))?.has(s)) continue; const p = day < t1 ? 0 : day < t2 ? 1 : 2;
  const b = d[i]; if (!(b.open > 0 && b.high > 0 && b.low > 0)) continue;
  H.forEach((h, j) => { if (i + h >= d.length) return; const x0 = XM.get(day), x1 = XM.get(istDay(d[i + h].ts)); if (!(x0 && x1)) return;
    const f = (d[i + h].close / d[i].close - x1 / x0) * 100; if (i % 3 === 0) POOL[j][p].push(f);
    K.forEach(([, dir, fn], k) => { let v = false; try { v = fn(d, i); } catch {} if (v) R[k][j][p].push(dir * f - COST); }); }); }
const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const placebo = (r, j, dir) => { const all = r.flat(), real = av(all), M = []; if (all.length < 10) return null;
  for (let t = 0; t < 500; t++) { let s = 0, n = 0; r.forEach((a, p) => { const P = POOL[j][p]; for (let k = 0; k < Math.min(a.length, 300); k++) { s += dir * P[Math.floor(rnd() * P.length)] - COST; n++; } }); M.push(n ? s / n : 0); }
  return Math.round(M.filter(x => x < real).length / M.length * 100); };
const OUT = [];
console.log(`MUM FORMASYONLARI · ${XD[0]} → ${XD.at(-1)} · dönem sınırları ${t1} / ${t2} · evren geçmişe göre (haftalık hacim ilk ${N}, ${DATA.size} hisse verisi) · kayma %${COST}`);
K.forEach(([ad, dir], k) => { const sat = []; console.log(`\n${ad} ${dir > 0 ? "(AL yönü)" : "(SAT/çıkış yönü)"}`);
  H.forEach((h, j) => { const r = R[k][j], all = r.flat(), pl = placebo(r, j, dir), ok = r.every(a => a.length >= 10 && av(a) > 0) && pl != null && pl >= 95;
    sat.push(`${h}g ${ok ? "✓" : "✗"} (ort ${av(all).toFixed(2)}%, plasebo ${pl ?? "?"}, n ${all.length})`);
    console.log(`  ${h} gün: ${all.length} sinyal · ort. ${av(all).toFixed(2)}% · isabet %${Math.round(all.filter(x => x > 0).length / (all.length || 1) * 100)} · dönemler ${r.map(a => av(a).toFixed(2)).join(" / ")} · plasebo ${pl ?? "?"}. → ${ok ? "✓ TUTARLI" : "kenar yok"}`); });
  OUT.push({ ad: "mum: " + ad, kaynak: "tools/mum-olc.mjs", tarih: new Date().toISOString().slice(0, 10), sonuc: (sat.some(x => x.includes("✓")) ? "✓ " : "✗ kenar yok · ") + sat.join(" · ") });   /* denendi.mjs: başta ✓ / ✗ */ });
{ const f = new URL("../bot/kural-defteri.json", import.meta.url), L = JSON.parse(readFileSync(f, "utf8"));
  if (KAYDET) { L.kurallar.push(...OUT); writeFileSync(f, JSON.stringify(L, null, 1)); }
  const n = L.kurallar.length; console.log(`\nKural sayımı: defterde ${n} kural (bu ölçüm ${K.length} kural). Kenarı olmayanların ~%12,5'i 3 dönemde de + çıkar → ~${Math.round(n * 0.125)} şansla tutarlı görünebilir.${KAYDET ? " · deftere yazıldı" : ""}`); }
