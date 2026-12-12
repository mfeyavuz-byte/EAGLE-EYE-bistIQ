// 🧱 KIRILIM → RETEST → DESTEK DÖNÜŞÜMÜ + 200 HMA GERİ KAZANIM + FİB KESİŞİMİ (2026-12-12, kullanıcı "hepsini önerdiğin sırayla yap … ölç ve ekle", arsiv/oneriler/ONERILER-KIRILIM-SWING.md)
// Saf fonksiyonlar; uygulamadaki grafik bilgi satırı (standalone _KIR, birebir kopya) ve ölçüm (tools/kirilim-olc.mjs) AYNI kodu kullanır. Motora bağlı değil (2026-12-12: deney KIR/KIRK/HMA ✗, kullanıcı "işe yaramayanları motora eklemeyelim").
// GELECEK SIZINTISI YOK: kirilimTara tek ileri geçiştir; j günündeki karar yalnız ≤ j mumlarıyla verilir (pivot tepe sağda 3 mumla onaylanır → i ≤ j−3).
// Parametreler prompttaki değerlerle BAŞTAN sabit (ölçüme bakıp ayar yok): bölge ≥2 tepe ±0,5 ATR · kırılım 2 kapanış ya da ≥%1,5 taşma + hacim ≥1,5× ·
// retest ±%1,5 bant düşük hacim, 15 gün · onay = yeşil + önceki tepe aşıldı · başarısız = bölge altı 2 kapanış · stop retest dibi − 0,5 ATR · hedef ölçülen hareket.
export const KP = { pen: 120, K: 3, tol: 0.5, tasma: 0.015, rvol: 1.5, band: 0.015, sure: 15, stopAtr: 0.5, konsN: 5, konsAtr: 1.5 };
const atrSer = a => { const o = new Array(a.length).fill(null); let s = 0; for (let i = 1; i < a.length; i++) { const tr = Math.max(a[i].high - a[i].low, Math.abs(a[i].high - a[i - 1].close), Math.abs(a[i].low - a[i - 1].close)); s += tr; if (i > 14) s -= Math.max(a[i - 14].high - a[i - 14].low, Math.abs(a[i - 14].high - a[i - 15].close), Math.abs(a[i - 14].low - a[i - 15].close)); if (i >= 14) o[i] = s / 14; } return o; };
const isPH = (a, i, K) => { for (let q = 1; q <= K; q++) if (a[i - q].high > a[i].high || a[i + q].high >= a[i].high) return false; return true; };
/* j gününde bilinen yatay direnç: son 120 günde onaylı tepelerden (i ≤ j−K) ±tol×ATR içinde ≥2 tepe; aradaki kapanışlar bölgenin üstüne çıkmamış olmalı (henüz kırılmamış) */
export function bolge(a, j, atr, P = KP) {
  if (!(atr > 0) || j < P.pen) return null; const ph = []; for (let i = j - P.pen; i <= j - P.K - 1; i++) if (i >= P.K && isPH(a, i, P.K)) ph.push(i);
  let best = null;
  for (const i of ph) { const g = ph.filter(x => Math.abs(a[x].high - a[i].high) <= P.tol * atr); if (g.length < 2) continue;
    const hi = Math.max(...g.map(x => a[x].high)), lo = Math.min(...g.map(x => a[x].high)), i0 = Math.min(...g);
    let ok = true; for (let x = i0; x < j; x++) if (a[x].close > hi) { ok = false; break; } if (!ok) continue;
    let base = Infinity; for (let x = i0; x <= j; x++) base = Math.min(base, a[x].low);
    const z = { lo, hi, n: g.length, i0, base }; if (!best || z.n > best.n || (z.n === best.n && z.hi > best.hi)) best = z; }
  return best;
}
/* tek ileri geçiş: olaylar (KIRILIM · RETEST · ONAY · KONS · BASARISIZ) + son durum. vol: hacim (adet) — oran olduğu için TL/adet farkı yok */
export function kirilimTara(a, P = KP, j0 = null) {
  const n = a.length, A = atrSer(a), ev = []; let s = null; const v20 = i => { let t = 0; for (let k = i - 20; k < i; k++) t += a[k].volume || 0; return t / 20; };
  for (let j = Math.max(j0 ?? P.pen + 1, P.pen + 1); j < n; j++) {
    const b = a[j], at = A[j]; if (!(at > 0)) continue;
    if (!s) { const z = bolge(a, j, at, P); if (!z) continue;
      const rv = (b.volume || 0) / (v20(j) || 1), ust = b.close > z.hi, tas = b.close >= z.hi * (1 + P.tasma);
      if (ust && rv >= P.rvol && tas) { s = { faz: "KIRILIM", z, jb: j, rl: Infinity, h: z.hi - z.base }; ev.push(olay("KIRILIM", a, j, s, at, P)); }
      else if (ust && rv >= P.rvol) s = { faz: "ADAY", z, jb: j, rl: Infinity, h: z.hi - z.base };   /* 2. kapanışı bekle */
      continue; }
    const z = s.z;
    if (s.faz === "ADAY") { if (b.close > z.hi) { s.faz = "KIRILIM"; ev.push(olay("KIRILIM", a, j, s, at, P)); } else s = null; continue; }
    if (b.close < z.lo && a[j - 1].close < z.lo && j - 1 > s.jb) { ev.push(olay("BASARISIZ", a, j, s, at, P)); s = null; continue; }
    if (j - s.jb > P.sure) { s = null; continue; }
    if (s.faz === "KIRILIM" || s.faz === "RETEST") {
      if (b.low <= z.hi * (1 + P.band) && (b.volume || 0) < v20(j)) { if (s.faz !== "RETEST") { s.faz = "RETEST"; ev.push(olay("RETEST", a, j, s, at, P)); } }
      if (s.faz === "RETEST") { s.rl = Math.min(s.rl, b.low);
        if (b.close > b.open && b.close > a[j - 1].high && b.close >= z.lo) { ev.push(olay("ONAY", a, j, s, at, P)); s = null; continue; } }
      else if (j - s.jb >= P.konsN) { const w = a.slice(j - P.konsN, j), tp = Math.max(...w.map(x => x.high)), dp = Math.min(...w.map(x => x.low));
        if (dp > z.hi && tp - dp <= P.konsAtr * at && b.close > tp) { s.rl = dp; ev.push(olay("KONS", a, j, s, at, P)); s = null; continue; } }
    }
  }
  return { ev, son: s ? { faz: s.faz, lo: +s.z.lo.toFixed(2), hi: +s.z.hi.toFixed(2), gun: n - 1 - s.jb } : null };
}
function olay(t, a, j, s, at, P) {
  const z = s.z, e = a[j].close, dip = t === "KIRILIM" ? z.lo : Math.min(s.rl, z.lo), stop = +(dip - P.stopAtr * at).toFixed(2), mm = +(z.hi + s.h).toFixed(2);
  return { t, j, ts: a[j].ts, e, stop, hedef: mm, f1272: +(z.base + 1.272 * s.h).toFixed(2), f1618: +(z.base + 1.618 * s.h).toFixed(2), rr: e > stop ? +((mm - e) / (e - stop)).toFixed(2) : 0, lo: +z.lo.toFixed(2), hi: +z.hi.toFixed(2), atr: +at.toFixed(3) };
}
/* 200 HMA (200 haftalık kapanış ortalaması; wma200Status ile aynı tanım) geri kazanımı: dün kapanış altında, bugün üstünde · ya da üstte destek: dip ≤ HMA×1,01, yeşil kapanış, kapanış HMA üstünde */
export function hma200(w) { const c = (w || []).map(b => b.close).filter(x => x > 0); return c.length >= 200 ? c.slice(-200).reduce((x, y) => x + y, 0) / 200 : null; }
export function hmaOlay(a, w) {
  const m = hma200(w), j = a.length - 1; if (!m || j < 20) return null; const b = a[j], p = a[j - 1], A = atrSer(a)[j]; if (!(A > 0)) return null;
  const t = p.close < m && b.close > m ? "GERI" : b.low <= m * 1.01 && b.close > m && b.close > b.open && p.close > m ? "DESTEK" : null; if (!t) return null;
  const stop = +(Math.min(b.low, m) - A).toFixed(2), e = b.close; return { t, e, stop, hedef: +(e + 3 * (e - stop)).toFixed(2), rr: 3, hma: +m.toFixed(2), atr: +A.toFixed(3) };
}
/* Fibonacci geri çekilme (son büyük yükseliş: 250 gün en yüksek tepe ve öncesindeki en düşük dip, tepe/dip ≥ 1,3) + kesişim puanı: fiyat seviyesinin ±1 ATR içinde kaç referans çakışıyor */
export function fibSeviye(a, j) { const w = a.slice(Math.max(0, j - 250), j + 1); if (w.length < 60) return null; let iH = 0; w.forEach((b, i) => { if (b.high > w[iH].high) iH = i; });
  let L = Infinity; for (let i = 0; i < iH; i++) L = Math.min(L, w[i].low); const H = w[iH].high; if (!(L > 0) || H / L < 1.3) return null;
  return [0.382, 0.5, 0.618, 0.786].map(r => +(H - r * (H - L)).toFixed(2)); }
export function kesisim(p, at, ref) { /* ref: { fib: [...], sma200, hma, bolge: [lo, hi] } */ if (!(at > 0) || !(p > 0)) return 0; const y = x => x > 0 && Math.abs(x - p) <= at;
  return ((ref.fib || []).some(y) ? 1 : 0) + (y(ref.sma200) ? 1 : 0) + (y(ref.hma) ? 1 : 0) + (ref.bolge && p >= ref.bolge[0] - at && p <= ref.bolge[1] + at ? 1 : 0); }
