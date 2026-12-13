// 🔗 İŞLEM BAZINDA EŞLEŞTİRİLMİŞ FARK (2026-12-13, üçüncü faz A1 + A5; abd-bot paired gate düzeni).
// Aynı işlem (hisse + giriş günü) bayraklı ↔ bayraksız koşuda eşlenir. Fark yalnız DEĞİŞEN işlemlerde ölçülür:
//   yalnız tabanda (bayrak işlemi sildi) · yalnız adayda (bayrak işlem ekledi) · ikisinde de var ama çıkış / boyut / kâr farklı.
// Ölçüt: değişen işlemlerin ₺ kâr farkı toplamı (aday − taban; olmayan işlem 0).
//   p: işaret çevirme permütasyonu (tek yönlü, 2000 tekrar, tohumlu) · plasebo: gerçeğin permütasyon dağılımındaki yüzdeliği
//   3 dönem: değişen işlemler giriş tarihine göre üç eşit parçaya bölünür, her parçanın toplamı ayrı.
// A5: değişen işlem 0 ise sonuç GEÇERSİZ (bayrak bu ölçümde hiçbir işleme dokunmadı; SEK'in 9 yılda tabanla birebir çıkması buydu).
import { tohum, PLASEBO_ESIK } from "./kapi.mjs";

export const ESL = { P: 0.05, DONEM: 3, MIN: 20 };   // kanıt: p < 0,05 · 3/3 dönem pozitif · en az 20 değişen işlem

// portfolio-sim birleşik pozisyonları (atif.mjs mergeTrades) → [hisse, giriş, çıkış, kâr ₺, tutar ₺]
export const islemOzet = M => (M || []).filter(m => !m.fut && m.open).map(m => [m.sym, m.open, m.close || "", Math.round(m.pnl || 0), Math.round(m.notional || 0)]);

export function eslestir(taban, aday, { n = 2000, seed = 20261213 } = {}) {
  if (!Array.isArray(taban) || !Array.isArray(aday)) return null;
  const k = x => x[0] + "|" + x[1], B = new Map(taban.map(x => [k(x), x])), X = new Map(aday.map(x => [k(x), x]));
  const K = [...new Set([...B.keys(), ...X.keys()])], d = []; let yalnizTaban = 0, yalnizAday = 0, farkli = 0;
  for (const key of K) {
    const b = B.get(key), x = X.get(key);
    if (b && x && b[2] === x[2] && b[3] === x[3] && b[4] === x[4]) continue;
    if (!x) yalnizTaban++; else if (!b) yalnizAday++; else farkli++;
    d.push([(x || b)[1], (x?.[3] || 0) - (b?.[3] || 0)]);
  }
  const E = { toplam: K.length, degisen: d.length, yalnizTaban, yalnizAday, farkli };
  if (!d.length) return { ...E, gecersiz: true };
  d.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  const v = d.map(x => x[1]), top = v.reduce((a, b) => a + b, 0), r = tohum(seed); let ust = 0, alt = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (const x of v) s += r() < 0.5 ? -x : x; if (s >= top) ust++; if (s < top) alt++; }
  const c = Math.ceil(v.length / 3), donem = [0, 1, 2].map(i => v.slice(i * c, (i + 1) * c).reduce((a, b) => a + b, 0));
  return { ...E, gecersiz: false, top, ort: top / v.length, p: +((ust + 1) / (n + 1)).toFixed(4), yuzdelik: +(alt / n * 100).toFixed(1), donem, donemPoz: donem.filter(x => x > 0).length };
}

// kanıt: aday tabandan iyi, p < 0,05, plasebo ≥ %95, üç dönemin üçünde pozitif, en az 20 değişen işlem
export const islemKanit = e => !!e && !e.gecersiz && e.top > 0 && e.p < ESL.P && e.yuzdelik >= PLASEBO_ESIK && e.donemPoz === ESL.DONEM && e.degisen >= ESL.MIN;
// kapatma kanıtı (aday kötü): ters yönde aynı ölçüt (kural.mjs / SEK karar kuralı: kapalı hâl 3 dönemin ≥ 2'sinde iyi)
export const islemTers = e => !!e && !e.gecersiz && e.top < 0 && e.donem.filter(x => x < 0).length >= 2;

const tl = n => (n >= 0 ? "+" : "−") + Math.abs(Math.round(n)).toLocaleString("tr-TR") + "₺";
export const islemMetni = e => !e ? "işlem eşleşmesi yok (eski çıktı)"
  : e.gecersiz ? `⊘ GEÇERSİZ: ${e.toplam} işlemin hiçbiri değişmedi (bayrak bu ölçümde etkisiz)`
  : `işlem: ${e.degisen}/${e.toplam} değişti (yalnız taban ${e.yalnizTaban} · yalnız aday ${e.yalnizAday} · çıkış/boyut ${e.farkli}) · fark ${tl(e.top)} (ort. ${tl(e.ort)}) · p=${e.p} · plasebo %${e.yuzdelik} · dönem ${e.donem.map(tl).join(" / ")} (${e.donemPoz}/3)${e.degisen < ESL.MIN ? ` · az örnek (< ${ESL.MIN})` : ""}`;

/* 🔁 DAİRESEL TARİH BLOĞU PLASEBOSU (A4, 2026-12-13; abd circOf düzeni): her işlem aynı hisse ve aynı tutma süresiyle, bütün işlemler
   birlikte k işlem günü kaydırılarak (dairesel, blok ≤ k ≤ N − blok) yeniden fiyatlanır. Hisse seçimi ve otokorelasyon korunur, yalnız zamanlama bozulur.
   Gerçek ortalama getirinin kaydırılmış dağılımdaki yüzdeliği ≥ %95 → zamanlama şans dışı. px(hisse, gün) → kapanış ya da null. */
export function dairePlasebo(L, days, px, { blok = 20 } = {}) {
  const N = days.length, ix = new Map(days.map((d, i) => [d, i])), T = (L || []).map(m => [m.sym, ix.get(m.open), ix.get(m.close)]).filter(t => t[1] != null && t[2] != null && t[2] >= t[1]);
  if (T.length < 10 || N < blok * 3) return null;
  const ort = k => { let s = 0, n = 0; for (const [h, i, j] of T) { const a = (i + k) % N, b = (j + k) % N; if (b < a) continue; const p0 = px(h, days[a]), p1 = px(h, days[b]); if (p0 > 0 && p1 > 0) { s += p1 / p0 - 1; n++; } } return n ? s / n : null; };
  const g = ort(0), V = []; if (g == null) return null;
  for (let k = blok; k <= N - blok; k++) { const v = ort(k); if (v != null) V.push(v); }
  if (V.length < 20) return null;
  return { gercek: +(g * 100).toFixed(3), pct: +(V.filter(v => v < g).length / V.length * 100).toFixed(1), n: T.length, kaydirma: V.length };
}
