// 🌅 AÇILIŞ YÖNÜ ÖLÇÜMÜ (2026-12-08, kullanıcı: "Açılış yönü tahmini ve yeni al'lar gelsin"): 09:45'te bilinen gece hareketi XU100 açılış boşluğunu (açılış / önceki kapanış) önceden söylüyor mu?
// Tahminciler: P1 = S&P 500 son tamamlanan seans getirisi (5 yıl, günlük) · P2 = S&P vadeli (ES=F) BIST kapanışından (15:00 UTC) 09:00 İstanbul'a (06:00 UTC) değişim (2 yıl, saatlik).
// BIST açılışlarının ~%70'i zaten YUKARI → "isabet" yanıltır. Ölçü: tahminci 3 kovaya (aşağı ≤ −eşik · nötr · yukarı ≥ +eşik); kabul = 3 dönemin hepsinde "aşağı" kovasında aşağı açılış oranı tabandan ≥ 10 puan yüksek
// + yukarı/aşağı kovaların ortalama boşluk farkı > 0 + plasebo (tahminci karıştırma, 1000) %95 üstü.
// Kullanım: node bot/acilis-olc.mjs   → JSON özet (bot/acilis-olc.json)
import { writeFileSync } from "node:fs";
const Y = async (s, iv, r) => { const j = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=${iv}&range=${r}`, { headers: { "User-Agent": "Mozilla/5.0" } })).json();
  const R = j.chart.result[0], q = R.indicators.quote[0]; return R.timestamp.map((t, i) => ({ t: t * 1000, o: q.open[i], c: q.close[i] })).filter(x => x.o != null && x.c != null); };
const day = t => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);   // İstanbul günü (UTC+3)
const usDay = t => new Date(t - 5 * 3600e3).toISOString().slice(0, 10);
export function olc(rows, dz = 0.003, seed = 20261208) {   // rows: [{d, p (tahminci), g (boşluk)}] → 3 kova (aşağı / nötr / yukarı): aşağı açılış oranı + ort. boşluk; 3 dönem; plasebo
  const V = rows.filter(r => r.p != null), kova = p => p <= -dz ? "asagi" : p >= dz ? "yukari" : "notr";
  const ist = a => { const o = {}; for (const k of ["asagi", "notr", "yukari"]) { const x = a.filter(r => kova(r.p) === k); o[k] = { n: x.length, asagiAcilis: x.length ? +(x.filter(r => r.g < 0).length / x.length).toFixed(3) : null, ortBosluk: x.length ? +(x.reduce((q, r) => q + r.g, 0) / x.length * 100).toFixed(3) : null }; } o.taban = { asagiAcilis: +(a.filter(r => r.g < 0).length / (a.length || 1)).toFixed(3) }; return o; };
  const fark = a => { const d = a.filter(r => kova(r.p) === "asagi"), u = a.filter(r => kova(r.p) === "yukari"); return d.length && u.length ? u.reduce((q, r) => q + r.g, 0) / u.length - d.reduce((q, r) => q + r.g, 0) / d.length : 0; };
  const n = V.length, k = Math.ceil(n / 3), D = [V.slice(0, k), V.slice(k, 2 * k), V.slice(2 * k)].map(a => ({ bas: a[0]?.d, son: a.at(-1)?.d, ...ist(a), farkYuzde: +(fark(a) * 100).toFixed(3) }));
  let s = seed; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296, f0 = fark(V), P = V.map(r => r.p); let ust = 0;
  for (let i = 0; i < 1000; i++) { const p = [...P]; for (let j = p.length - 1; j > 0; j--) { const m = Math.floor(rnd() * (j + 1)); [p[j], p[m]] = [p[m], p[j]]; } if (f0 > fark(V.map((r, x) => ({ ...r, p: p[x] })))) ust++; }
  const T = ist(V), gecti = D.every(d => d.asagi.n >= 15 && d.asagi.asagiAcilis > d.taban.asagiAcilis + 0.1 && d.farkYuzde > 0) && ust / 10 >= 95;
  return { n, ...T, farkYuzde: +(f0 * 100).toFixed(3), donem: D, plasebo: ust / 10, gecti };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const [xu, sp, es] = await Promise.all([Y("XU100.IS", "1d", "5y"), Y("^GSPC", "1d", "5y"), Y("ES=F", "60m", "730d")]);
  const gap = []; for (let i = 1; i < xu.length; i++) gap.push({ d: day(xu[i].t), g: xu[i].o / xu[i - 1].c - 1, ayni: xu[i].o === xu[i - 1].c });
  const spr = sp.map((x, i) => i ? { d: usDay(x.t), r: x.c / sp[i - 1].c - 1 } : null).filter(Boolean);
  const p1 = gap.map(g => { const a = spr.filter(x => x.d < g.d).at(-1); return { d: g.d, g: g.g, p: a?.r ?? null }; });
  const esAt = (d, hUTC, onceki) => { const lim = Date.parse(d + "T00:00:00Z") + hUTC * 3600e3; const a = es.filter(x => x.t + 3600e3 <= lim && (onceki == null || x.t >= onceki)); return a.at(-1); };
  const p2 = gap.map((g, i) => { if (i === 0) return null; const prev = gap[i - 1].d, a = esAt(prev, 15), b = esAt(g.d, 6, a?.t); return a && b && b.t > a.t && Date.parse(g.d) - Date.parse(prev) < 5 * 864e5 ? { d: g.d, g: g.g, p: b.c / a.c - 1 } : null; }).filter(Boolean);
  const out = { tarih: new Date().toISOString(), veri: { xu100Gun: xu.length, acilisKapanisAyni: +(gap.filter(g => g.ayni).length / gap.length).toFixed(3), esSaatlik: es.length },
    P1_SP500_onceki_seans: olc(p1, 0.005), P2_ES_gece_02: olc(p2, 0.002), P2_ES_gece_03: olc(p2, 0.003), P2_ES_gece_05: olc(p2, 0.005) };
  writeFileSync(new URL("./acilis-olc.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
}
