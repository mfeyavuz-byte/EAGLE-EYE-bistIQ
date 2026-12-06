// ⚡ 15 DK / 5 DK MUM DOSYALARI (2026-12-06, ABD'den: gün içi mumları bot yazar, uygulama tek dosya okur).
// Neden: uygulama 150+ hisse için CORS vekiline gidiyordu; 7 vekilin hepsi 429/403/askı verdi → Hisse Tara 3 dk'da 11 hisse.
// Saf fonksiyonlar (ağ yok): paketle / aç / birleştir / haftaya böl. Ağ ve gist yazımı run.mjs m15Save / m5Save'de.
export const SLOT15 = 9e5, SLOT5 = 3e5;
const r2 = v => +(+v).toFixed(2);
// rows: [{ts, open, high, low, close, volume}] → [idx[], o[], h[], l[], c[], v[]] (idx = (ts - t0) / slot)
export function pack(map, slot = SLOT15) {
  let t0 = Infinity; for (const R of Object.values(map)) if (R.length) t0 = Math.min(t0, R[0].ts);
  if (!isFinite(t0)) return { t0: 0, slot, d: {} };
  t0 = Math.floor(t0 / slot) * slot; const d = {};
  for (const [s, R] of Object.entries(map)) { const A = R.filter(b => b.close > 0 && isFinite(b.close)); if (!A.length) continue;
    d[s] = [A.map(b => Math.round((b.ts - t0) / slot)), A.map(b => r2(b.open ?? b.close)), A.map(b => r2(b.high ?? b.close)), A.map(b => r2(b.low ?? b.close)), A.map(b => r2(b.close)), A.map(b => Math.round(b.volume || 0))]; }
  return { t0, slot, d };
}
export function unpack(o, s) { const x = o?.d?.[s]; if (!x) return []; const sl = o.slot || SLOT15; return x[0].map((k, i) => ({ ts: o.t0 + k * sl, open: x[1][i], high: x[2][i], low: x[3][i], close: x[4][i], volume: x[5][i] })); }
export function mergeRows(a, b) { const M = new Map(); for (const r of [...(a || []), ...(b || [])]) if (r.close > 0) M.set(r.ts, r); return [...M.values()].sort((x, y) => x.ts - y.ts); }
// İstanbul haftası (Pazartesi tarihi): arşiv dosyası m15_<YYYY-MM-DD>.json
export const weekOf = ts => { const d = new Date(ts + 3 * 3600e3), x = d.toISOString().slice(0, 10); return new Date(Date.parse(x) - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); };
export function byWeek(map) { const W = {}; for (const [s, R] of Object.entries(map)) for (const b of R) { const w = weekOf(b.ts); ((W[w] = W[w] || {})[s] = W[w][s] || []).push(b); } return W; }
// Son n İstanbul günü (canlı dosya küçük kalsın)
export function lastDays(R, n = 5) { const day = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), D = [...new Set(R.map(b => day(b.ts)))].slice(-n); return R.filter(b => D.includes(day(b.ts))); }
// 🔢 SAYI DENETÇİSİ (ABD numAudit): yayına girmeden bozuk sayı (NaN/sonsuz/≤0 fiyat, ±%80 sıçrama) → liste
export function numAudit(map) { const bad = [];
  for (const [s, R] of Object.entries(map)) { for (let i = 0; i < R.length; i++) { const b = R[i]; if (!(b.close > 0) || !isFinite(b.close) || !(b.high >= b.low)) { bad.push(`${s} mum ${i}`); break; }
      if (i && R[i - 1].close > 0 && Math.abs(b.close / R[i - 1].close - 1) > 0.8) { bad.push(`${s} %80+ sıçrama`); break; } } }
  return bad;
}
