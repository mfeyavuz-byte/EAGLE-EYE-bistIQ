// 🛡 PORTFÖY RİSKİ · GÖLGE (D12–D16, 2026-12-13; abd risk düzeni). CANLI İŞLEMİ DEĞİŞTİRMEZ: yalnız ölçer, mesaj + site satırı + simülatör karşılaştırması.
//   D12 Ledoit-Wolf küçültülmüş kovaryans + etkin bağımsız bahis (çeşitlenme oranı²; koşul sayısı > 1e6 → köşegen yedeği)
//   D13 GARCH(1,1) oynaklık boyutlama gölgesi (hedef σ / tahmini σ, [0,5 · 1,5] sınırlı)
//   D14 tarihsel VaR / ES %95 + "XU100 bir günde −%5" stres satırı (60 günlük beta)
//   D15 devre kesici gölgesi KALDIRAÇSIZ: ağırlık min(SIZE, 1 / açık işlem), düşüş > %10 iken maruziyet yarı; yıl yıl bileşik
//   D16 Kelly alt sınırı: isabetin Wilson %95 alt ucu (Kelly tek kaynak: bot/qt.mjs kelly)
import { kelly } from "./qt.mjs";

export const RG = { GUN: 60, KOND: 1e6, STRES: -0.05, SIZE: 0.2, CB_DD: 0.10, CB_PAY: 0.5, G_ALT: 0.5, G_UST: 1.5, Z: 1.645 };
const ort = a => a.reduce((x, y) => x + y, 0) / a.length;

// D12 Ledoit-Wolf (2004) hedef: ölçekli birim matris. X: T gün × N hisse getiri
export function ledoitWolf(X) {
  const T = X.length, N = X[0]?.length || 0; if (T < 10 || !N) return null;
  const m = Array.from({ length: N }, (_, j) => ort(X.map(r => r[j]))), Y = X.map(r => r.map((v, j) => v - m[j]));
  const S = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => Y.reduce((a, r) => a + r[i] * r[j], 0) / T));
  const mu = S.reduce((a, r, i) => a + r[i], 0) / N; let d2 = 0, b2 = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) d2 += (S[i][j] - (i === j ? mu : 0)) ** 2;
  for (const r of Y) { let s = 0; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) s += (r[i] * r[j] - S[i][j]) ** 2; b2 += s / T ** 2; }
  const delta = d2 > 0 ? Math.min(1, Math.min(b2, d2) / d2) : 1;
  return { S: S.map((r, i) => r.map((v, j) => delta * (i === j ? mu : 0) + (1 - delta) * v)), delta };
}
// simetrik matris öz değerleri (Jacobi)
export function ozDeger(A) {
  const n = A.length, a = A.map(r => [...r]);
  for (let it = 0; it < 100 * n * n; it++) { let p = 0, q = 1, mx = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.abs(a[i][j]) > mx) { mx = Math.abs(a[i][j]); p = i; q = j; }
    if (mx < 1e-15) break; const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
    for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; } }
  return a.map((r, i) => r[i]);
}
export function etkinBahis(S, w) {
  const n = w.length; if (!n) return null; let s = S; const e = n > 1 ? ozDeger(S) : [S[0][0]], kond = Math.max(...e) / Math.max(1e-300, Math.min(...e)), yedek = !(kond <= RG.KOND);
  if (yedek) s = S.map((r, i) => r.map((v, j) => i === j ? v : 0));
  const sig = s.map((r, i) => Math.sqrt(Math.max(0, r[i]))), pv = w.reduce((a, wi, i) => a + w.reduce((b, wj, j) => b + wi * wj * s[i][j], 0), 0), dr = w.reduce((a, wi, i) => a + wi * sig[i], 0);
  return { enb: pv > 0 ? dr * dr / pv : null, kond, yedek, sigma: Math.sqrt(pv) };
}

// D13 GARCH(1,1), oynaklık hedefli ızgara MLE (ω = σ²(1 − α − β)); son günden sonraki σ
export function garch11(r) {
  if (!r || r.length < 60) return null; const m = ort(r), e = r.map(x => x - m), v0 = ort(e.map(x => x * x)); let en = null;
  for (let a = 0.02; a <= 0.2001; a += 0.02) for (let b = 0.70; b <= 0.9801; b += 0.02) { if (a + b >= 0.999) continue; const w = v0 * (1 - a - b); let h = v0, ll = 0;
    for (const x of e) { ll += -0.5 * (Math.log(h) + x * x / h); h = w + a * x * x + b * h; } if (!en || ll > en.ll) en = { alpha: +a.toFixed(2), beta: +b.toFixed(2), omega: w, ll, h }; }
  return { ...en, sigma: Math.sqrt(en.h), sigma0: Math.sqrt(v0) };
}
export const garchCarpan = (sig, hedef) => sig > 0 && hedef > 0 ? Math.max(RG.G_ALT, Math.min(RG.G_UST, hedef / sig)) : 1;

// D14 tarihsel VaR / ES (kayıp pozitif kesir) ve beta stresi
export function varEs(r, q = 0.95) { if (!r || r.length < 20) return null; const s = [...r].sort((a, b) => a - b), k = Math.max(1, Math.floor(s.length * (1 - q)));
  return { var: Math.max(0, -s[k - 1]), es: Math.max(0, -ort(s.slice(0, k))) }; }
export function beta(r, x) { const n = Math.min(r.length, x.length); if (n < 20) return null; const a = r.slice(-n), b = x.slice(-n), ma = ort(a), mb = ort(b);
  let c = 0, v = 0; for (let i = 0; i < n; i++) { c += (a[i] - ma) * (b[i] - mb); v += (b[i] - mb) ** 2; } return v > 0 ? c / v : null; }

// canlı portföy: L = [{ sym, w (değer / sermaye), r: günlük getiriler }], xu: XU100 günlük getiriler
export function portfoyRisk(L, xu) {
  const A = (L || []).filter(x => x.w > 0 && x.r?.length >= 20); if (!A.length) return null;
  const n = Math.min(RG.GUN, ...A.map(x => x.r.length)), X = Array.from({ length: n }, (_, t) => A.map(x => x.r[x.r.length - n + t])), lw = ledoitWolf(X), w = A.map(x => x.w);
  const eb = lw ? etkinBahis(lw.S, w) : null, pr = X.map(row => row.reduce((a, v, j) => a + v * w[j], 0)), ve = varEs(pr);
  const B = A.map(x => beta(x.r.slice(-n), (xu || []).slice(-n)) ?? 1), stres = B.reduce((a, b, j) => a + w[j] * b * RG.STRES, 0);
  return { n: A.length, gun: n, maruz: w.reduce((a, b) => a + b, 0), enb: eb?.enb ?? null, kond: eb?.kond ?? null, yedek: !!eb?.yedek, delta: lw?.delta ?? null, var95: ve?.var ?? null, es95: ve?.es ?? null, stres };
}
const yz = x => x == null ? "?" : "%" + (x * 100).toFixed(1).replace(".", ",");
export const portfoyRiskSatir = P => !P ? null : `🛡 Portföy riski (gölge, işlemi değiştirmez): ${P.n} pozisyon · maruziyet ${yz(P.maruz)} · etkin bağımsız bahis ${P.enb == null ? "?" : P.enb.toFixed(1).replace(".", ",")}${P.yedek ? " (koşul sayısı yüksek → köşegen)" : ""} · günlük VaR %95 ${yz(P.var95)} · ES ${yz(P.es95)} · XU100 −%5 günde tahmini ${yz(P.stres)}`;

// D15 devre kesici gölgesi: G = [{ d: gün, r: [açık pozisyonların o günkü getirileri] }] sıralı
export function devreKesici(G, { size = RG.SIZE, dd = RG.CB_DD, pay = RG.CB_PAY } = {}) {
  const yil = {}, iz = { duz: { eq: 1, tepe: 1, mdd: 0 }, cb: { eq: 1, tepe: 1, mdd: 0 } }; let kesik = 0;
  for (const g of G || []) { const n = g.r.length, w = n ? Math.min(size, 1 / n) : 0, r0 = n ? g.r.reduce((a, b) => a + b, 0) * w : 0, y = g.d.slice(0, 4);
    const acik = (iz.cb.tepe - iz.cb.eq) / iz.cb.tepe > dd; if (acik) kesik++; const r1 = acik ? r0 * pay : r0;
    for (const [k, r] of [["duz", r0], ["cb", r1]]) { const z = iz[k]; z.eq *= 1 + r; z.tepe = Math.max(z.tepe, z.eq); z.mdd = Math.max(z.mdd, 1 - z.eq / z.tepe); (yil[y] ||= { duz: 1, cb: 1 })[k] *= 1 + r; } }
  return { yil: Object.fromEntries(Object.entries(yil).map(([y, v]) => [y, { duz: +((v.duz - 1) * 100).toFixed(2), cb: +((v.cb - 1) * 100).toFixed(2) }])), duz: +((iz.duz.eq - 1) * 100).toFixed(2), cb: +((iz.cb.eq - 1) * 100).toFixed(2), mddDuz: +(iz.duz.mdd * 100).toFixed(2), mddCb: +(iz.cb.mdd * 100).toFixed(2), kesikGun: kesik, gun: (G || []).length };
}

// D16 Kelly alt sınırı: isabetin Wilson alt ucu ile f*; b = ort. kazanç / ort. kayıp (R)
export const wilsonAlt = (k, n, z = RG.Z) => n > 0 ? ((k / n + z * z / (2 * n)) - z * Math.sqrt(k / n * (1 - k / n) / n + z * z / (4 * n * n))) / (1 + z * z / n) : 0;
export function kellyAlt(R) { const W = (R || []).filter(r => r > 0), Ls = (R || []).filter(r => r <= 0); if (!W.length || !Ls.length) return null;
  const b = ort(W) / Math.max(1e-9, -ort(Ls)), p = W.length / R.length, pa = wilsonAlt(W.length, R.length);
  return { n: R.length, p, pAlt: pa, b, f: kelly(p, b), fAlt: Math.max(0, kelly(pa, b) ?? 0) }; }

// simülatör (taban işlemleri): D13 GARCH boyut gölgesi · D15 devre kesici · D16 kurulum başına Kelly ↔ Kelly alt sınırı. M: birleşik pozisyonlar
export function riskGolgeSim(M, bars, gunOf) {
  const T = (M || []).filter(m => !m.fut && m.risk > 0 && m.notional > 0), ix = new Map(), ixOf = s => { if (!ix.has(s)) { const m = new Map(); (bars(s) || []).forEach((x, i) => m.set(gunOf(x.ts), i)); ix.set(s, m); } return ix.get(s); };
  const sg = T.map(m => { const A = bars(m.sym), i0 = ixOf(m.sym).get(m.open); if (!(i0 > 61)) return null; const c = A.slice(Math.max(0, i0 - 250), i0).map(x => x.close), r = c.slice(1).map((v, i) => v / c[i] - 1); return garch11(r)?.sigma ?? null; });
  const ok = sg.filter(x => x > 0).sort((a, b) => a - b), hedef = ok.length ? ok[ok.length >> 1] : null, sira = T.map((m, i) => ({ m, k: sg[i] > 0 ? garchCarpan(sg[i], hedef) : 1 })).sort((a, b) => a.m.close < b.m.close ? -1 : 1);
  const yol = f => { let eq = 0, tepe = 0, dd = 0; for (const x of sira) { eq += f(x); tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); } return { top: Math.round(eq), dd: Math.round(dd) }; };
  const garch = { n: ok.length, hedefSigma: hedef, gercek: yol(x => x.m.pnl), golge: yol(x => x.k * x.m.pnl), ortCarpan: sira.length ? +(ort(sira.map(x => x.k))).toFixed(2) : null };
  const G = new Map(); for (const m of T) { const A = bars(m.sym), I = ixOf(m.sym), a = I.get(m.open), b = I.get(m.close); if (a == null || b == null) continue;
    for (let j = a + 1; j <= b; j++) { const d = gunOf(A[j].ts); (G.get(d) || G.set(d, []).get(d)).push(A[j].close / A[j - 1].close - 1); } }
  const cb = devreKesici([...G.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, r]) => ({ d, r })));
  const K = {}; for (const m of T) (K[m.setup || "?"] ||= []).push(m.pnl / m.risk);
  return { garch, cb, kelly: Object.fromEntries(Object.entries(K).filter(([, R]) => R.length >= 20).map(([k, R]) => [k, kellyAlt(R)])) };
}
const tl = n => (n >= 0 ? "+" : "−") + Math.abs(Math.round(n)).toLocaleString("tr-TR") + "₺";
export const riskGolgeMetni = Z => [`RİSK GÖLGESİ (taban işlemleri, gerçek değişmedi)`,
  `  GARCH(1,1) boyutlama (hedef σ ${Z.garch.hedefSigma ? "%" + (Z.garch.hedefSigma * 100).toFixed(2) : "?"}, çarpan [0,5 · 1,5], ort. ${Z.garch.ortCarpan ?? "?"}): kâr ${tl(Z.garch.gercek.top)} → ${tl(Z.garch.golge.top)} · en büyük düşüş ${tl(-Z.garch.gercek.dd)} → ${tl(-Z.garch.golge.dd)}`,
  `  Devre kesici (kaldıraçsız, ağırlık min(%20, 1/açık), düşüş > %10 iken yarı): bileşik %${Z.cb.duz} → %${Z.cb.cb} · düşüş %${Z.cb.mddDuz} → %${Z.cb.mddCb} · ${Z.cb.kesikGun}/${Z.cb.gun} gün kesik`,
  `    yıl yıl: ` + Object.entries(Z.cb.yil).map(([y, v]) => `${y} ${v.duz}→${v.cb}`).join(" · "),
  `  Kelly (çeyreği canlıda kullanılırsa) ↔ alt sınır (Wilson %95): ` + (Object.entries(Z.kelly).map(([k, v]) => `${k} f* ${v.f?.toFixed(2)} → ${v.fAlt.toFixed(2)} (${v.n})`).join(" · ") || "20+ işlemli kurulum yok")].join("\n");

// canlı mesaj: Eagle Trader açık pozisyonları (paper.pos, vadeli hariç) · getir(hisse) → günlük çubuklar
export async function portfoyRiskCanli(paper, getir) {
  const P = Object.entries(paper?.pos || {}).filter(([, p]) => p && p.lot > 0 && !p.fut); if (!P.length) return null;
  const ret = A => { const c = (A || []).slice(-(RG.GUN + 1)).map(x => x.close); return c.slice(1).map((v, i) => v / c[i] - 1); };
  const L = []; let deger = 0; for (const [sym, p] of P) { const A = await getir(sym), son = A?.at(-1)?.close; if (!son) continue; deger += p.lot * son; L.push({ sym, v: p.lot * son, r: ret(A) }); }
  const eq = (paper.cash || 0) + deger; if (!(eq > 0)) return null;
  return portfoyRisk(L.map(x => ({ ...x, w: x.v / eq })), ret(await getir("XU100")));
}
