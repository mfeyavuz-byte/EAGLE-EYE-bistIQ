// 🩺 SİSTEM SAĞLIĞI (#255, ABD health.mjs): veri dosyalarının yaşı eşiği aşınca uyarı. Saf fonksiyon (tools/live.mjs kullanır; dış bekçi iş akışı onay bekliyor).
// Eşik yalnız seansta (hafta içi, tatil değil, 10:15–kapanış+30 dk); seans dışında uyarı yok (hafta sonu/tatil boşluğu yanlış alarm olur).
import { isHoliday, closeMin } from "./gate.mjs";
export const ESIK = { tarama: 45, m5: 20, m15: 45, sinyal: 60, gunluk: 30 * 60 };   // dakika
export function seansMi(now = Date.now()) { const t = new Date(now + 3 * 3600e3), d = t.toISOString().slice(0, 10), w = t.getUTCDay(), m = t.getUTCHours() * 60 + t.getUTCMinutes();
  return w > 0 && w < 6 && !isHoliday(d) && m >= 615 && m <= closeMin(d) + 30; }
/* yas: { tarama, m5, m15, sinyal } dakika (null = bilinmiyor) → [{ ad, yas, esik }] */
export function saglikDenetim(yas, now = Date.now()) { const S = seansMi(now), out = [];
  for (const [ad, y] of Object.entries(yas)) { if (y == null) continue; const e = S ? ESIK[ad] : null; if (e && y > e) out.push({ ad, yas: Math.round(y), esik: e }); }
  return { seans: S, uyari: out };
}
