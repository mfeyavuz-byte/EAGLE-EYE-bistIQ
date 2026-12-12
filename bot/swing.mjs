// 🌊 SWING (2026-12-12). Kullanıcı: "bizde işe yaramadığını düşündüklerinin betiğini koda motora eklemeyelim" → ölçümde ✗ çıkan süzgeçler
// (endeks EMA kapısı, ATR katı, ADR, EMA21/50, RS ≥ 80, gün dibi, swing stopu, EMA21 ile sürme) silindi; sonuçları bot/kural-defteri.json'da.
// Kalan: kademeli çıkış KAD8 (cfg.kad) ve XU100 panik ölçüsü (deney DPN: dip kurulumu yalnız endeks panikteyken). İkisi de cfg bayrağıyla; açmak canliya-al + kullanıcı onayı.
export const ema = (c, n) => { const k = 2 / (n + 1), o = [c[0]]; for (let i = 1; i < c.length; i++) o.push(c[i] * k + o[i - 1] * (1 - k)); return o; };
/* XU100 panik: son kapanış, son 61 kapanışın (bugün dahil) en yükseğinin ≥ %20 altında. 9 yıllık ölçüm (tools/genis-olc.mjs): motorun dip AL'i
   panikte 20g +11,8 / +3,3 puan ✓, panik dışında her vadede ✓ kaçın. Eşik baştan sabit (2020 Mart, 2026 Ekim gibi çöküşler). */
export function xuPanik(idx) {
  const c = (idx || []).map(r => r.close).filter(x => x > 0), j = c.length - 1; if (j < 60) return false;
  let m = 0; for (let i = j - 60; i <= j; i++) m = Math.max(m, c[i]); return c[j] <= 0.8 * m;
}
/* hisse alanı: e8/e21 (son mum = değerlendirilen gün) → kademeli çıkışın günlük kapanış ölçüsü */
export function swingAlan(d) {
  const j = (d || []).length - 1; if (j < 60) return {}; const c = d.map(b => b.close);
  const o = { e8: +ema(c, 8)[j].toFixed(3), e21: +ema(c, 21)[j].toFixed(3) };
  /* 2026-12-12 deneyleri (#244, canlıda kapalı): u200 kapanış ≥ EMA200 (E200) · z52 kapanış önceki 251 günün en yüksek kapanışının üstünde (Z52) ·
     momG günlük +%2…7,5 ve hacim ≥ 2× 20g ort. (MOMK) · rsi RSI14 Wilder (RSI63) */
  if (j >= 200) o.u200 = c[j] >= ema(c, 200)[j];
  if (j >= 251) { let m = -Infinity; for (let i = j - 251; i < j; i++) if (c[i] > m) m = c[i]; o.z52 = c[j] > m; }
  const ch = c[j - 1] > 0 ? (c[j] / c[j - 1] - 1) * 100 : 0, v = d.slice(j - 20, j).map(b => b.volume || 0), av = v.reduce((a, b) => a + b, 0) / 20;
  o.momG = ch >= 2 && ch < 7.5 && av > 0 && (d[j].volume || 0) >= 2 * av;
  let g = 0, l = 0; for (let i = 1; i <= 14; i++) { const x = c[i] - c[i - 1]; g += Math.max(x, 0); l += Math.max(-x, 0); } g /= 14; l /= 14;
  for (let i = 15; i <= j; i++) { const x = c[i] - c[i - 1]; g = (g * 13 + Math.max(x, 0)) / 14; l = (l * 13 + Math.max(-x, 0)) / 14; }
  o.rsi = l === 0 ? 100 : +(100 - 100 / (1 + g / l)).toFixed(2);
  if (d[0]?.open != null && d[0]?.high != null) o.ut = utAl(d);
  return o;
}
/* UT Bot AL (key 1, ATR 10 Wilder, kaynak Heikin-Ashi kapanışı) son mumda mı: tools/spek-olc.mjs ile birebir aynı formül (#248 gölge etiket "ut") */
export function utAl(a) {
  const n = a.length; if (n < 12) return false; let hp = null, ap = null, tp = null;
  const src = [], ut = []; let tr0 = 0;
  for (let i = 0; i < n; i++) { const b = a[i], hc = (b.open + b.high + b.low + b.close) / 4, ho = i ? (hp.o + hp.c) / 2 : (b.open + b.close) / 2; hp = { o: ho, c: hc }; src.push(hc);
    const tr = i ? Math.max(b.high - b.low, Math.abs(b.high - a[i - 1].close), Math.abs(b.low - a[i - 1].close)) : b.high - b.low;
    if (i >= 1 && i <= 10) tr0 += tr; const atr = i < 10 ? null : i === 10 ? tr0 / 10 : (ap * 9 + tr) / 10; ap = atr;
    if (atr == null) { ut.push(hc); continue; } const p = ut[i - 1], s = hc, s1 = src[i - 1];
    ut.push(s > p && s1 > p ? Math.max(p, s - atr) : s < p && s1 < p ? Math.min(p, s + atr) : s > p ? s - atr : s + atr);
    if (i === n - 1) return s1 <= p && s > ut[i] && s > p; }
  return false;
}
/* kademeli çıkış (cfg.kad = "e8"): +%5,5'te ilk lotun %25'i + stop girişe · +%12'de %25 daha · ilk kademeden sonra kalan, günlük kapanış EMA8 altında kapanır.
   12 ay deney ≈ (+%44,54 / +%44,73, net +1.188 / +1.213₺/poz; taban +%37,78, +486₺). Döner: null | { sat: lot, neden, kapat } — ps üzerinde lot0/k1/k2/sl güncellenir */
export function swingCikis(ps, cur, sm, cfg, nearClose) {
  if (!cfg.kad) return null; ps.lot0 = ps.lot0 || ps.lot; const g = cur / ps.entry - 1;
  if (!ps.k1 && g >= 0.055) { ps.k1 = true; ps.sl = Math.max(ps.sl || 0, ps.entry); const q = Math.floor(ps.lot0 * 0.25); return q > 0 && q < ps.lot ? { sat: q, neden: "K1" } : null; }
  if (ps.k1 && !ps.k2 && g >= 0.12) { ps.k2 = true; const q = Math.floor(ps.lot0 * 0.25); return q > 0 && q < ps.lot ? { sat: q, neden: "K2" } : null; }
  const e = cfg.kad === "e21" ? sm?.e21 : sm?.e8; if (ps.k1 && nearClose && e > 0 && cur < e) return { sat: ps.lot, neden: "EMA", kapat: true };
  return null;
}
