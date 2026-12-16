// 🧪 ÖLÇÜM PAKETİ #309 (2026-12-15, kullanıcı "Hepsini kur"): yalnız simülatör ve ölçüm araçları kullanır, canlı bot içe aktarmaz.
// Saf fonksiyonlar. Süzgeçler adayı siler (puan eklemez): puan önceliği 9 yılda getiri katmadı (#304).
import { OLAYLAR } from "./olay-f.mjs";
import { kirilimTara } from "./kirilim.mjs";
export const P309 = { KES: 0.15, VETO_GUN: 5, SEK_N: 3, SEK_MIN: 3, YAKIN: 0.95, ONAY_GUN: 3, SEPET: 10 };
/* senaryo → gereken günlük etiket (yalnız istenen senaryoda hesaplanır) */
export const SUZ_SEN = { KES52: ["k52"], P52: ["p52"], VETO: ["veto"], SEKR: ["sek3"], SADE: ["sade"], SOK: ["sok"], SOKD: ["sok"] };
export const ustDilim = (F, key, oran) => new Set([...F].filter(f => isFinite(f[key])).sort((x, y) => y[key] - x[key]).slice(0, Math.ceil(F.length * oran)).map(f => f.k));
/* son VETO_GUN mumda satılan açılış boşluğu ya da açılan tavan kilidi (tanımlar bot/olay-f.mjs) */
const SATILAN = OLAYLAR["Açılış ≥ +%3, kapanış açılışın altında (boşluk satıldı)"], KILIT = OLAYLAR["Tavan kilidi açıldı (dün tavan, bugün tavanda açılıp −%2+)"];
export function vetoVar(a, n = P309.VETO_GUN) { for (let j = Math.max(2, a.length - n); j < a.length; j++) if (SATILAN(a, j) || KILIT(a, j)) return true; return false; }
/* 💥 hacimli sert düşüş (ABD #97 hunisinde işe yarayan süzgeç, eşikler ABD canlısından AYNEN): son 10 mumda hacmi ≥ 3× önceki 50 mum ortalaması olan günlerin mutlak en büyüğü ≤ −%5. a = mum dizisi, yalnız sonuna kadar bakar */
export const SOKP = { GUN: 10, HACIM: 3, ORT: 50, ESIK: -0.05 };
export function sokVar(a, P = SOKP) { const n = a.length; if (n < P.ORT + P.GUN + 1) return false; let v = 0, m = 0; for (let j = n - P.GUN - P.ORT; j < n - P.GUN; j++) v += a[j].volume || 0; v /= P.ORT; if (!(v > 0)) return false;
  for (let j = n - P.GUN; j < n; j++) { const d = a[j].close / a[j - 1].close - 1; if ((a[j].volume || 0) >= P.HACIM * v && Math.abs(d) > Math.abs(m)) m = d; } return m <= P.ESIK; }
/* en güçlü SEK_N sektör: üye hisselerin 63 günlük getiri ortalaması; SEK_MIN'den az üyesi olan sektör sayılmaz */
export function gucluSektor(getiri, sektorOf, { n = P309.SEK_N, min = P309.SEK_MIN } = {}) { const M = {}; for (const [s, r] of getiri) { const k = sektorOf(s); if (k && isFinite(r)) (M[k] ||= []).push(r); }
  return new Set(Object.entries(M).filter(([, v]) => v.length >= min).map(([k, v]) => [k, v.reduce((x, y) => x + y, 0) / v.length]).sort((x, y) => y[1] - x[1]).slice(0, n).map(x => x[0])); }
/* sade giriş: 52H zirvesine ≥ %95 yakın (trend devamı) ya da son 3 mumda kırılım → retest onayı; dip ayrıca dipPanik ile */
export const sadeGiris = (p52, a) => p52 >= P309.YAKIN || kirilimTara(a).ev.some(e => e.t === "ONAY" && e.j >= a.length - P309.ONAY_GUN);
/* VCP: üç ardışık 10 günlük aralık daralıyor (son ≤ ilkinin 0,6'sı), hacim kuruyor, sonra hacimli kırılım; h/l/c/v dizileri, i = kırılım günü (yalnız ≤ i) */
export function vcp({ h, l, c, v, sma50, sma200 }, i) { if (i < 60 || !(c[i] > sma50[i] && sma50[i] > sma200[i])) return false;
  const ar = (x, y) => { let H = -Infinity, L = Infinity; for (let q = x; q <= y; q++) { H = Math.max(H, h[q]); L = Math.min(L, l[q]); } return { r: (H - L) / c[y], H }; }, hac = (x, y) => { let t = 0; for (let q = x; q <= y; q++) t += v[q]; return t / (y - x + 1); };
  const A = ar(i - 30, i - 21), B = ar(i - 20, i - 11), C = ar(i - 10, i - 1), uz = hac(i - 50, i - 11);
  return A.r > B.r && B.r > C.r && C.r <= 0.6 * A.r && uz > 0 && hac(i - 10, i - 1) < 0.8 * uz && c[i] > C.H && c[i - 1] <= C.H && v[i] >= 1.5 * hac(i - 20, i - 1); }
/* CAL12: kurulum önseli yalnız pencere başlamadan biten yıllardan (n ≥ 20) */
export function calOnsel(yillik, once) { const b = yillik?.sen?.find(s => s.id === "B"), m = {}; for (const [y, r] of Object.entries(b?.y || {})) if (+y < +once) for (const [s, v] of Object.entries(r.kur || {})) { const a = m[s] ||= { n: 0, w: 0 }; a.n += v.n; a.w += v.w; }
  return Object.fromEntries(Object.entries(m).filter(([, a]) => a.n >= 20).map(([s, a]) => [s, a.w / a.n])); }
/* 🔻 aday hunisi: günün AL'i hangi süzgeçte eleniyor. liste: [neden, sayı] birikimi */
export function huniMetni(H) { if (!H?.gun) return "ADAY HUNİSİ: veri yok"; const g = x => (x / H.gun).toFixed(1).padStart(5);
  return [`ADAY HUNİSİ (kapanış taraması · ${H.gun} gün · gün başına ortalama · aynı aday yalnız ilk takıldığı süzgeçte sayılır)`, `  AL adayı (elde olmayan)   ${g(H.aday)}`,
    ...Object.entries(H.el).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  − ${k.padEnd(22)} ${g(v)}  (%${(v / Math.max(1, H.aday) * 100).toFixed(0)})`), `  = süzgeçten geçen         ${g(H.kalan)}`, `  → açılan hisse pozisyonu  ${g(H.acilan)}  (kalan fark: yer, sektör, korelasyon, lot sınırı)`, `  hiç aday kalmayan gün: %${(H.bos / H.gun * 100).toFixed(0)}`].join("\n"); }
/* 🕐 giriş anı: aynı işlem, aynı çıkış; giriş yalnız fiyat olarak kaydırılır. R = (çıkış − giriş) / ilk risk */
export function girisAni(M, bars, gunOf, saat = () => null) { const L = []; for (const m of M || []) { if (m.fut || !(m.lot > 0) || !(m.risk > 0) || !(m.notional > 0) || m.close <= m.open) continue; const A = bars(m.sym) || [], i = A.findIndex(x => gunOf(x.ts) === m.open), n = A[i + 1]; if (i < 0 || !(n?.open > 0) || gunOf(n.ts) >= m.close) continue;
    const e = m.notional / m.lot, r = m.risk / m.lot, S = saat(m.sym, gunOf(n.ts)), s0 = S?.[0], kir = s0 && S.slice(1).some(x => x.high > s0.high) ? Math.max(s0.high, S.slice(1).find(x => x.high > s0.high).open) : null;
    L.push({ acilis: (e - n.open) / r, pct: (n.open / e - 1) * 100, ilkSaat: kir ? (e - kir) / r : null, gercek: m.pnl / m.risk, saatVar: !!s0 }); }
  const o = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, K = L.filter(x => x.ilkSaat != null);
  return { n: L.length, gercekR: o(L.map(x => x.gercek)), acilisFark: o(L.map(x => x.acilis)), acilisPct: o(L.map(x => x.pct)), saatN: L.filter(x => x.saatVar).length, kirN: K.length, kirFark: o(K.map(x => x.ilkSaat)), kirGercek: o(K.map(x => x.gercek)), kirsizGercek: o(L.filter(x => x.saatVar && x.ilkSaat == null).map(x => x.gercek)) }; }
const f2 = x => x == null ? "-" : (x >= 0 ? "+" : "") + x.toFixed(2);
export const girisMetni = G => `GİRİŞ ANI (aynı işlemler, çıkış aynı · giriş gününde kapananlar hariç)\n  kapanış (canlı)      n ${G.n} · ort. R ${f2(G.gercekR)}\n  ertesi açılış        fark ${f2(G.acilisFark)} R · fiyat kapanışa göre ${f2(G.acilisPct)}%\n  ertesi gün ilk saat tepesi aşılınca   ${G.kirN}/${G.saatN} işlem dolar · fark ${f2(G.kirFark)} R (bu işlemlerin kapanış girişi ${f2(G.kirGercek)} R) · hiç dolmayanların kapanış girişi ${f2(G.kirsizGercek)} R\n  Not: 15 dk geçmişi 60 günle sınırlı → ilk saat kullanıldı.`;
