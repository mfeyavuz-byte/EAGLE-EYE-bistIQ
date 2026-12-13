// 🎓 EĞİTİM KURALI ÇERÇEVESİ (C9–C11, 2026-12-13; abd VK_RULES / vkSplit / vkLive / vkStable + research/vkbf.mjs düzeni).
// Araştırma karşılığı: canlıdaki gölge etiket kapısı bot/etiket.mjs (vkLive); bu modül 2017+ geçmişte (vkbf). Her işleme GİRİŞ ANI etiketi (yalnız giriş gününden ÖNCEKİ kapanışa kadar veri; ileriye bakış yok). Etiketli ↔ etiketsiz otomatik karne:
//   eğitim (ilk %60) → doğrulama (sonraki %20) → son test (son %20), tarih sırasıyla. Kenar: üç parçada aynı yön + iki tarafta ≥ 20 işlem + p < 0,05.
//   "✓ süzgeç adayı" (etiketli daha iyi) · "✗ kaçın" (etiketli daha kötü) · "≈ bilgi". Canlı ayara dokunmaz; canlıya ancak deney + kapı + kullanıcı onayı.
// C10 faktör: 52 hafta zirvesine yakınlıkta evrenin ilk 10'u · momentum 12-1 evrenin ilk %10'u. C11 meta-etiket: bot/meta.mjs modeli YALNIZ eğitim
//   parçasında eğitilir, doğrulama ve son testte "meta olasılığı ≥ 0,6" etiketi olarak sınanır (aynı karne, aynı kapı).
import { tohum } from "./kapi.mjs";
import { egit, metaP } from "./meta.mjs";
import { hmmFit, hmmFilter } from "./qt.mjs";

export const EGITIM = { MIN: 20, P: 0.05, UZAMA: 3, GEC: 2, KURU: 0.6, PATLAMA: 2, DAGITIM: 4 };
export const EGITIM_AD = { dagitim: "XU100'de ≥ 4 dağıtım günü (25 gün)", rsiUyumsuz: "RSI negatif uyumsuzluk", emaDizilim: "tam EMA dizilimi 8>21>50>200",
  uzama: "EMA21'den > 3 ATR uzak", gecGiris: "5 günde > 2 ATR yükselmiş (geç giriş)", hacimKuru: "hacim kuruması (5g < 0,6 × 50g)", hacimPatlama: "hacim patlaması (> 2 × 50g)",
  zirve52: "52 hafta zirvesine yakınlıkta evrenin ilk 10'u", mom121: "momentum 12-1 evrenin ilk %10'u", metaYuksek: "meta olasılığı ≥ 0,6 (eğitimde öğrenilmiş)" };

const ema = (c, i, n) => { if (i < n) return null; const a = 2 / (n + 1); let e = c.slice(Math.max(0, i - 3 * n), Math.max(0, i - 3 * n) + n).reduce((x, y) => x + y, 0) / n; for (let j = Math.max(0, i - 3 * n) + n; j <= i; j++) e = c[j] * a + e * (1 - a); return e; };
const atr = (A, i, n = 14) => { if (i < n) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += Math.max(A[j].high - A[j].low, Math.abs(A[j].high - A[j - 1].close), Math.abs(A[j].low - A[j - 1].close)); return s / n; };
const rsi = (c, i, n = 14) => { if (i < n + 1) return null; let u = 0, d = 0; for (let j = i - n + 1; j <= i; j++) { const x = c[j] - c[j - 1]; if (x > 0) u += x; else d -= x; } return d === 0 ? 100 : 100 - 100 / (1 + u / d); };
const ort = (a, i, n, f) => { if (i - n + 1 < 0) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += f(a[j]); return s / n; };

// A: hissenin günlük çubukları · i: giriş gününden önceki son kapanış (i0 − 1) · X: XU100 çubukları ve aynı güne ait indeks xi
export function girisEtiket(A, i, { X = null, xi = -1 } = {}) {
  if (i < 60) return null; const c = A.map(x => x.close), a = atr(A, i), E = {};
  { let n = 0, var_ = false; if (X && xi > 25) for (let j = xi - 24; j <= xi; j++) { if (X[j].volume > 0 && X[j - 1].volume > 0) { var_ = true; if (X[j].close < X[j - 1].close * 0.998 && X[j].volume > X[j - 1].volume) n++; } }
    E.dagitim = var_ ? n >= EGITIM.DAGITIM : null; }
  { const h1 = Math.max(...c.slice(i - 9, i + 1)), h0 = Math.max(...c.slice(i - 29, i - 9)), j1 = c.lastIndexOf(h1, i), j0 = c.lastIndexOf(h0, i - 10);
    E.rsiUyumsuz = h1 > h0 && rsi(c, j1) != null && rsi(c, j0) != null ? rsi(c, j1) < rsi(c, j0) - 2 : false; }
  { const e8 = ema(c, i, 8), e21 = ema(c, i, 21), e50 = ema(c, i, 50), e200 = i >= 200 ? ema(c, i, 200) : null;
    E.emaDizilim = e200 == null ? null : e8 > e21 && e21 > e50 && e50 > e200; E.uzama = a ? (c[i] - e21) / a > EGITIM.UZAMA : null; }
  E.gecGiris = a ? (c[i] - c[i - 5]) / a > EGITIM.GEC : null;
  { const v5 = ort(A, i, 5, x => x.volume || 0), v50 = ort(A, i, 50, x => x.volume || 0);
    E.hacimKuru = v50 > 0 ? v5 < EGITIM.KURU * v50 : null; E.hacimPatlama = v50 > 0 ? (A[i].volume || 0) > EGITIM.PATLAMA * v50 : null; }
  return E;
}

// C10 kesit faktörleri: o gün evrendeki her hisse için (önbellekli). kapanis(hisse, gün) → [kapanışlar…] gün dahil geriye en az 253
export function kesitFaktor(U, gun, seri) {
  const z = [], m = [];
  for (const s of U || []) { const c = seri(s, gun); if (!c || c.length < 253) continue; const son = c.at(-1), hi = Math.max(...c.slice(-252));
    z.push([s, son / hi]); m.push([s, c.at(-22) / c.at(-253) - 1]); }
  z.sort((a, b) => b[1] - a[1]); m.sort((a, b) => b[1] - a[1]);
  return { zirve: new Set(z.slice(0, 10).map(x => x[0])), mom: new Set(m.slice(0, Math.max(1, Math.round(m.length / 10))).map(x => x[0])), n: z.length };
}

// karne: R satırları { t, R, E: { etiket: true|false|null }, feat } → her etiket için etiketli ↔ etiketsiz, üç parça, permütasyon p
export function egitimKarne(S, { n = 1000, seed = 20261213, meta = true } = {}) {
  const L = [...S].sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : 0), N = L.length, b1 = Math.floor(N * 0.6), b2 = Math.floor(N * 0.8), parca = i => i < b1 ? 0 : i < b2 ? 1 : 2;
  if (meta) { const M = egit(L.slice(0, b1).map(x => ({ feat: x.feat, pnl: x.R }))); L.forEach((x, i) => { x.E = { ...x.E, metaYuksek: M && i >= b1 && x.feat ? metaP(M, x.feat) >= 0.6 : null }; }); }
  const ad = [...new Set(L.flatMap(x => Object.keys(x.E || {})))], out = {};
  for (const k of ad) {
    const P = [0, 1, 2].map(() => ({ e: [], d: [] })), hep = { e: [], d: [] };
    L.forEach((x, i) => { const v = x.E?.[k]; if (v == null) return; (v ? P[parca(i)].e : P[parca(i)].d).push(x.R); (v ? hep.e : hep.d).push(x.R); });
    const o = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, fark = P.map(p => p.e.length && p.d.length ? o(p.e) - o(p.d) : null), g = o(hep.e) - o(hep.d);
    if (!(hep.e.length >= EGITIM.MIN && hep.d.length >= EGITIM.MIN)) { out[k] = { ne: hep.e.length, nd: hep.d.length, karar: "· az işlem", fark }; continue; }
    const tum = [...hep.e, ...hep.d], r = tohum(seed); let uc = 0;
    for (let j = 0; j < n; j++) { const s = [...tum]; for (let q = s.length - 1; q > 0; q--) { const w = Math.floor(r() * (q + 1)); [s[q], s[w]] = [s[w], s[q]]; } if (Math.abs(o(s.slice(0, hep.e.length)) - o(s.slice(hep.e.length))) >= Math.abs(g)) uc++; }
    const p = +((uc + 1) / (n + 1)).toFixed(4), ayni = fark.every(f => f != null && Math.sign(f) === Math.sign(g)), iki = fark[0] != null && fark[1] != null ? Math.sign(fark[0]) === Math.sign(fark[1]) : null;
    out[k] = { ne: hep.e.length, nd: hep.d.length, rE: o(hep.e), rD: o(hep.d), fark, g, p, iki, karar: ayni && p < EGITIM.P ? (g > 0 ? "✓ süzgeç adayı" : "✗ kaçın") : "≈ bilgi" };
  }
  return { n: N, parca: [b1, b2 - b1, N - b2], tarih: [L[0]?.t, L[b1]?.t, L[b2]?.t, L.at(-1)?.t], etiket: out };
}

const f2 = x => x == null ? "?" : (x >= 0 ? "+" : "") + x.toFixed(2);
export const egitimMetni = K => [`GİRİŞ ANI ETİKETLERİ · ${K.n} işlem · eğitim ${K.parca[0]} (${K.tarih[0]}→) · doğrulama ${K.parca[1]} (${K.tarih[1]}→) · son test ${K.parca[2]} (${K.tarih[2]}→${K.tarih[3]})`,
  "  etiket: etiketli/etiketsiz işlem · ort. R etiketli ↔ etiketsiz · fark eğitim / doğrulama / son test · p (permütasyon) → karar",
  ...Object.entries(K.etiket).map(([k, v]) => `  ${(EGITIM_AD[k] || k).padEnd(44)} ${v.ne}/${v.nd} · ${v.rE != null ? `${f2(v.rE)} ↔ ${f2(v.rD)} · ` : ""}fark ${v.fark.map(f2).join(" / ")}${v.p != null ? ` · p=${v.p}${v.iki === false ? " · eğitim↔doğrulama ters" : ""}` : ""} → ${v.karar}`)].join("\n");

// ── E17–E19 PİYASA ETİKETLERİ (2026-12-13): giriş gününden önceki kapanışla; karne aynı (eğitim → doğrulama → son test) ──
Object.assign(EGITIM_AD, { hmmCalkanti: "XU100 HMM çalkantı durumu (P > 0,5; eğitimde uydurulur)", usdSok: "USDTRY 20 günde > +%3", usdSakin: "USDTRY 20 günde < +%0,5",
  ppkHafta: "TCMB PPK karar haftası", ibdBaski: "XU100 ≥ 5 IBD dağıtım günü (25 seans)", takipGunu: "XU100 takip günü son 10 seansta (IBD)" });
export const IBD = { DUSUS: -0.002, SIL: 0.05, PENCERE: 25, BASKI: 5, TAKIP: 0.0125, TAKIP_GUN: 4, TAKIP_PENCERE: 10 };

// IBD dağıtım günü: endeks ≥ %0,2 düşer ve hacim önceki günden yüksek; 25 seans sonra ya da endeks o günün kapanışının %5 üstüne çıkınca silinir
export function dagitimIBD(X, i) {
  if (!X || i < 2) return null; const G = []; let hacim = false;
  for (let j = Math.max(1, i - IBD.PENCERE + 1); j <= i; j++) { if (!(X[j].volume > 0 && X[j - 1].volume > 0)) continue; hacim = true;
    if (X[j].close / X[j - 1].close - 1 <= IBD.DUSUS && X[j].volume > X[j - 1].volume) { let sil = false; for (let q = j + 1; q <= i; q++) if (X[q].close >= X[j].close * (1 + IBD.SIL)) { sil = true; break; } if (!sil) G.push(j); } }
  return hacim ? { n: G.length, gunler: G } : null;
}
// takip günü: düzeltme dibinden sonraki toparlanmanın ≥ 4. günü, endeks ≥ %1,25 yükselir ve hacim önceki günden yüksek; dip kırılırsa deneme biter
export function takipGunu(X, i, { pencere = 60 } = {}) {
  if (!X || i < 10) return null; let dip = i - pencere < 0 ? 0 : i - pencere; for (let j = dip; j <= i; j++) if (X[j].close < X[dip].close) dip = j;
  let son = null; for (let j = dip + IBD.TAKIP_GUN; j <= i; j++) if (X[j].close / X[j - 1].close - 1 >= IBD.TAKIP && X[j].volume > X[j - 1].volume && X[j].volume > 0) son = j;
  return son;
}
// HMM: yalnız kesim gününden ÖNCEKİ getirilerle uydurulur, ileri süzgeç (nedensel) tüm seride → gün → P(çalkantı)
export function hmmEtiket(X, kesim, gunOf) {
  const g = [], r = []; for (let j = 1; j < (X || []).length; j++) if (X[j].close > 0 && X[j - 1].close > 0) { g.push(gunOf(X[j].ts)); r.push(Math.log(X[j].close / X[j - 1].close)); }
  const n = g.findIndex(d => d >= kesim), tr = r.slice(0, n < 0 ? r.length : n); if (tr.length < 250) return null;
  const F = hmmFit(tr, 2, 200); if (!F) return null; const hi = F.sd[0] > F.sd[1] ? 0 : 1, P = hmmFilter(r, F.P, F.mu, F.sd); if (!P) return null;
  return { gun: new Map(g.map((d, k) => [d, P[k][hi]])), egitimGun: tr.length, sd: F.sd.map(s => +s.toFixed(5)) };
}
// USDTRY 20 günlük değişim (gün dahil, önceki kapanışlar) · PPK haftası (bilinen takvim yılları dışında null)
export const usd20 = (U, j) => U && j >= 20 && U[j - 20].close > 0 ? U[j].close / U[j - 20].close - 1 : null;
const hafta = d => { const t = Date.parse(d), w = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - w * 864e5).toISOString().slice(0, 10); };
export function ppkHafta(gun, ppk) { const Y = new Set((ppk || []).map(d => d.slice(0, 4))); if (!Y.has(gun.slice(0, 4))) return null; const h = hafta(gun); return (ppk || []).some(d => hafta(d) === h); }
// tek satırlık bilgi rozeti (canlı özet): XU100 IBD dağıtım günü sayısı + son takip günü
export function piyasaRozet(X, gunOf) { const i = (X || []).length - 1, D = dagitimIBD(X, i), t = takipGunu(X, i); if (!D) return null;
  return { dagitim: D.n, baski: D.n >= IBD.BASKI, takip: t == null ? null : gunOf(X[t].ts), takipYakin: t != null && i - t < IBD.TAKIP_PENCERE }; }
export const piyasaRozetSatir = R => !R ? null : `📉 XU100 IBD dağıtım günü ${R.dagitim}/25 seans${R.baski ? " ⚠ baskı" : ""} · takip günü ${R.takip ? R.takip + (R.takipYakin ? " (yeni)" : "") : "yok"} · bilgi, işlem kuralı değil`;
