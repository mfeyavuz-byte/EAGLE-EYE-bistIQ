// ⏱ GÜN İÇİ ONAY ölçümü (2026-12-17, kullanıcı "Evet, ölç"): günlük AL, Hisse Tara'nın gün içi kararıyla (aynı motor) ayrılınca fark var mı? Yalnız ölçüm, canlı kullanmaz.
// Ön kayıt: tools/DENEY-ON-KAYIT-2026-12-17-ONAY.md · satır = { day, on, dip, r: { 5, 10 } } (r = XU100'e göre fazla getiri, %)
import { getSignals, enrichData, getHigherTrend } from "./engine.mjs";
import { blokPlasebo, plaseboGecti } from "./kapi.mjs";
/* mumlar: gün içi, bitisTs'e kadar (ileriye bakmaz) · gunluk: üst trend için aynı güne kadar günlük mumlar */
export function gunIciKarar(mumlar, gunluk, bitisTs = Infinity, n = 300) { const e = (mumlar || []).findLastIndex(b => b.ts < bitisTs); if (e < 119) return null;
  return getSignals(enrichData(mumlar.slice(Math.max(0, e - n + 1), e + 1)), getHigherTrend(gunluk), gunluk)?.final ?? null; }
export const gunSonu = gun => Date.parse(gun) + 21 * 3600e3;   // İstanbul gece yarısı (UTC+3)
const ort = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, y2 = v => v == null ? null : +v.toFixed(2);
export function onayFark(satirlar, h) {
  const S = satirlar.filter(s => s.on != null && s.r?.[h] != null).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : 0), on = S.map(s => s.on ? 1 : 0), R = S.map(s => s.r[h]);
  const fark = (I, G) => { let a = 0, n = 0, b = 0, m = 0; for (let i = 0; i < I.length; i++) if (I[i]) { a += G[i]; n++; } else { b += G[i]; m++; } return n && m ? a / n - b / m : 0; };
  const V = S.filter(s => s.on).map(s => s.r[h]), Y = S.filter(s => !s.on).map(s => s.r[h]), G = [...new Set(S.map(s => s.day))], d = [0, 1, 2].map(k => { const a = G[Math.floor(G.length * k / 3)], b = G[Math.floor(G.length * (k + 1) / 3)], P = S.filter(s => s.day >= a && (!b || s.day < b)), v = P.filter(s => s.on), y = P.filter(s => !s.on);
    return v.length >= 5 && y.length >= 5 ? y2(ort(v.map(s => s.r[h])) - ort(y.map(s => s.r[h]))) : null; });
  const pl = V.length >= 30 && Y.length >= 30 ? blokPlasebo(on, R, fark, { blok: Math.max(20, Math.ceil(S.length / G.length * h)) }) : null;   /* kaydırma en az ufuk kadar gün: aynı günün etiketleri birlikte kayar */
  return { h, n: V.length, ort: y2(ort(V)), isabet: V.length ? Math.round(V.filter(x => x > 0).length / V.length * 100) : null, nYok: Y.length, ortYok: y2(ort(Y)), fark: V.length && Y.length ? y2(ort(V) - ort(Y)) : null, donem: d, pl: pl?.yuzdelik ?? null, ok: d.every(x => x != null && x > 0) && plaseboGecti(pl?.yuzdelik) }; }
export const onayMetni = (ad, f) => `  ${ad} ${f.h}g: onaylı ${f.n} → ${f.ort}% (isabet %${f.isabet}) · onaysız ${f.nYok} → ${f.ortYok}% · fark ${f.fark} · dönemler ${f.donem.join(" / ")} · plasebo ${f.pl ?? "ölçülemedi"} ${f.ok ? "✓" : "✗"}`;
