// 🧾 TEMETTÜ / BEDELSİZ FİYAT DÜZELTMESİ DOĞRULAMASI (#304, kullanıcı 2026-12-14 soru 4): olay vetolarından önce. Yahoo olay günleri ↔ önbellek fiyatları (eagle-2017).
//   Ölçüt: temettü olay günü XU100-fazla getirisi ≈ −verim (eğim ≈ −1) ve ertesi gün eğim ≈ 0 → düşüş kapanış girişinden ÖNCE: OLAYF ölçümünde mekanik hata yok.
//   Bölünme/bedelsiz: olay günü ya da komşusunda |getiri| > %25 → düzeltme hatası şüphesi (olay ölçümünden dışlanmalı). Kullanım: node tools/temettu-dogrula.mjs (veri indirir, ~2 dk)
import { readFileSync } from "node:fs";
const C = JSON.parse(readFileSync(process.env.HOME + "/.cache/eagle-2017.json", "utf8"));
const gun = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10);
const yahoo = async s => { try { const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${s}.IS?interval=1d&range=10y&events=div,split`, { signal: AbortSignal.timeout(15000) }); return r.ok ? (await r.json())?.chart?.result?.[0] : null; } catch { return null; } };
const X = new Map(C.IDX.map(b => [gun(b.ts), b.close])), xd = [...X.keys()];
const S = Object.keys(C.D).filter(s => !/^XU/.test(s)).sort().filter((_, i) => i % 4 === 0);
const div = [], spl = []; let ok = 0;
for (const s of S) { const r = await yahoo(s); if (!r) continue; ok++; const a = C.D[s], ix = new Map(a.map((b, i) => [gun(b.ts), i]));
  const ex = (d) => { const i = ix.get(d); if (i == null || i < 2 || i + 1 >= a.length) return null; const xi = xd.indexOf(d); const xr = k => X.get(xd[xi + k]) / X.get(xd[xi + k - 1]) - 1;
    return { r0: a[i].close / a[i - 1].close - 1 - xr(0), r1: a[i + 1].close / a[i].close - 1 - xr(1), rm1: a[i - 1].close / a[i - 2].close - 1 - xr(-1), p: a[i - 1].close }; };
  for (const v of Object.values(r.events?.dividends || {})) { const e = ex(gun(v.date * 1000)); if (e && [e.r0, e.r1, e.rm1].every(Number.isFinite)) div.push({ ...e, y: v.amount / e.p }); }
  for (const v of Object.values(r.events?.splits || {})) { const e = ex(gun(v.date * 1000)); if (e && [e.r0, e.r1, e.rm1].every(Number.isFinite)) spl.push({ s, d: gun(v.date * 1000), ...e, oran: v.splitRatio }); } }
const md = (L, k) => { const v = L.map(o => o[k]).sort((x, y) => x - y); return (v[v.length >> 1] * 100).toFixed(2); }, m = (L, k) => (L.reduce((x, o) => x + o[k], 0) / L.length * 100).toFixed(2);
console.log(`hisse ${ok}/${S.length} · temettü n ${div.length}: ort. verim %${m(div, "y")} · XU100'e göre getiri: önceki gün %${m(div, "rm1")} · olay günü (kapanıştan önce) %${m(div, "r0")} · ertesi gün (girişten sonra) %${m(div, "r1")} · medyan olay günü %${md(div, "r0")} ertesi %${md(div, "r1")} · olay günü düşüşü ≈ verim oranı (eğim) ${(div.reduce((x, o) => x + o.r0 * o.y, 0) / div.reduce((x, o) => x + o.y * o.y, 0)).toFixed(2)} · ertesi gün eğim ${(div.reduce((x, o) => x + o.r1 * o.y, 0) / div.reduce((x, o) => x + o.y * o.y, 0)).toFixed(2)}`);
const big = spl.filter(o => Math.abs(o.r0) > 0.25 || Math.abs(o.r1) > 0.25 || Math.abs(o.rm1) > 0.25);
console.log(`bölünme/bedelsiz n ${spl.length}: ort. olay günü %${spl.length ? m(spl, "r0") : "-"} · ertesi gün %${spl.length ? m(spl, "r1") : "-"} · |getiri| > %25 olan (düzeltilmemiş şüphesi) ${big.length}`);
for (const o of big.slice(0, 8)) console.log(`  ${o.s} ${o.d} ${o.oran} · önceki %${(o.rm1 * 100).toFixed(1)} olay %${(o.r0 * 100).toFixed(1)} ertesi %${(o.r1 * 100).toFixed(1)}`);
