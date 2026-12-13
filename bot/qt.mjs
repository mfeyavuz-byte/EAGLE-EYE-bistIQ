// 📐 KANTİTATİF MATEMATİK (2026-12-12, kullanıcı "1-3'ü yap, 4-5'i deney olarak ölç"; arsiv/oneriler/ONERILER-QTMATH.md)
// Kaynak: github.com/51bodila/quant-trading-math (qtmath, MIT). Formüller birebir taşındı; doğruluk bot/qt-altin.json'daki
// kütüphanenin KENDİ ürettiği değerlerle sınanır (bot/qt.test.mjs, üretici tools/qt-altin.py). Bozuk girdide (NaN, sıfır varyans,
// kısa seri, geçersiz olasılık) hata fırlatmaz, null döner: bot ve simülatör çökmez, çağıran eski davranışa düşer.
// Tek fark: fit HMM başlangıcında qtmath numpy rastgele sarsıntı (σ×0,01) ekler; burada sarsıntısız (deterministik) → sonuç ±1e-4 içinde aynı.
const ok = x => typeof x === "number" && Number.isFinite(x);
const fin = a => Array.isArray(a) && a.length > 0 && a.every(ok);
export const EULER_GAMMA = 0.5772156649015329;

/* standart normal: erf/erfc yüksek doğruluk (seri |x|<2, sürekli kesir |x|≥2) → ~1e-15 */
function erfc(x) {
  const z = Math.abs(x);
  if (z < 2) { let s = z, t = z, k = 0; do { k++; t *= -z * z / k; const d = t / (2 * k + 1); s += d; if (Math.abs(d) < 1e-17 * Math.abs(s)) break; } while (k < 200);
    const e = 2 / Math.sqrt(Math.PI) * s; return x >= 0 ? 1 - e : 1 + e; }
  let f = 0; for (let k = 60; k >= 1; k--) f = k / 2 / (z + f);   // Laplace sürekli kesri
  const c = Math.exp(-z * z) / Math.sqrt(Math.PI) / (z + f); return x >= 0 ? c : 2 - c;
}
export const ncdf = x => 0.5 * erfc(-x / Math.SQRT2);
export const npdf = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
/* ters normal: Acklam başlangıcı + 2 Halley adımı (~1e-15) */
export function nppf(p) {
  if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239],
    b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
    c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
    d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], pl = 0.02425;
  let x;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else if (p <= 1 - pl) { const q = p - 0.5, r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  else { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  for (let i = 0; i < 2; i++) { const e = ncdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2); x = x - u / (1 + x * u / 2); }
  return x;
}

const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sd1 = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
/* çarpıklık ve basıklık (scipy varsayılanı: yanlı, basıklık Pearson = normalde 3) → PSR/DSR girdisi */
export function moments(r) { if (!fin(r) || r.length < 3) return null; const m = mean(r), n = r.length, m2 = r.reduce((s, x) => s + (x - m) ** 2, 0) / n; if (!(m2 > 0)) return null;
  const m3 = r.reduce((s, x) => s + (x - m) ** 3, 0) / n, m4 = r.reduce((s, x) => s + (x - m) ** 4, 0) / n; return { skew: m3 / m2 ** 1.5, kurt: m4 / m2 ** 2 }; }

/* qtmath level08 sharpe_ratio (ddof 1) · annualize_sharpe */
export function sharpe(r, rf = 0) { if (!fin(r) || r.length < 2) return null; const s = sd1(r); return s > 0 ? (mean(r) - rf) / s : null; }
export const annSharpe = (sr, ppy = 252) => ok(sr) && ppy > 0 ? sr * Math.sqrt(ppy) : null;
/* level10 expected_max_sharpe: N değersiz denemenin en şanslısının beklenen Sharpe'ı */
export function expMaxSharpe(n, srStd) { if (!(Number.isInteger(n) && n >= 1) || !(srStd >= 0)) return null; if (n === 1) return 0;
  return srStd * ((1 - EULER_GAMMA) * nppf(1 - 1 / n) + EULER_GAMMA * nppf(1 - 1 / (n * Math.E))); }
/* level10 probabilistic_sharpe_ratio: gerçek Sharpe'ın kıyas değerinin üstünde olma olasılığı (dönem başı Sharpe) */
export function psr(sr, bench, n, skew = 0, kurt = 3) { if (![sr, bench, skew, kurt].every(ok) || !(n >= 2)) return null;
  const v = 1 - skew * sr + (kurt - 1) / 4 * sr ** 2; if (!(v > 0)) return null; return ncdf((sr - bench) * Math.sqrt(n - 1) / Math.sqrt(v)); }
/* level10 deflated_sharpe_ratio: deneme sayısıyla şişen şans payı düşülmüş PSR */
export function dsr(sr, nTrials, srStd, n, skew = 0, kurt = 3) { const s0 = expMaxSharpe(nTrials, srStd); return s0 == null ? null : psr(sr, s0, n, skew, kurt); }
/* level02 sharpe_t_stat_autocorr: Lo (2002) otokorelasyon düzeltmeli Sharpe t-istatistiği (Bartlett ağırlıkları, q = ⌊T^(1/3)⌋) */
export function sharpeTAuto(r, maxLag = null) { if (!fin(r) || r.length < 3) return null; const T = r.length, s = sd1(r); if (!(s > 0)) return null;
  const q = maxLag == null ? Math.floor(T ** (1 / 3) + 1e-12) : maxLag; if (!(q >= 0 && q < T)) return null; const m = mean(r), d = r.map(x => x - m), den = d.reduce((a, x) => a + x * x, 0);
  let acc = 0; for (let k = 1; k <= q; k++) { let s_ = 0; for (let t = k; t < T; t++) s_ += d[t] * d[t - k]; acc += (1 - k / (q + 1)) * s_ / den; }
  return m / s * Math.sqrt(T) / Math.sqrt(Math.max(1 + 2 * acc, 1e-12)); }
/* level02 required_sample_size: σ/√n = hedef standart hata için gereken gözlem */
export const reqN = (sigma, se) => sigma >= 0 && se > 0 ? (sigma / se) ** 2 : null;
/* fark testi için gereken n: ortalama farkı d'yi, z güvenle (tek yönlü) sıfırdan ayırmak → reqN(σ, d / z) */
export const reqNFark = (sigma, d, z = 1.645) => d > 0 ? reqN(sigma, d / z) : null;
/* level08 kelly_bet_fraction (qtmath üst düzey adıyla kelly_fraction): f* = (b·p − q) / b */
export const kelly = (p, b = 1) => ok(p) && p >= 0 && p <= 1 && b > 0 ? (b * p - (1 - p)) / b : null;
/* level08 max_drawdown: tepe-dip en büyük oransal düşüş */
export function maxDD(eq) { if (!fin(eq) || eq.some(x => x <= 0)) return null; let pk = -Infinity, m = 0; for (const e of eq) { pk = Math.max(pk, e); m = Math.max(m, (pk - e) / pk); } return m; }
/* tarihsel beklenen kayıp (ES, kendi kodumuz; qtmath yalnız normal dağılımlı parametric_es verir, BIST kalın kuyrukta küçük gösterir):
   getirilerin en kötü (1−c) diliminin ortalaması, kayıp olarak pozitif. Dilim en az 1 gözlem. */
export function esHist(r, c = 0.95) { if (!fin(r) || r.length < 20 || !(c > 0 && c < 1)) return null; const s = [...r].sort((a, b) => a - b), k = Math.max(1, Math.floor(s.length * (1 - c))); return -mean(s.slice(0, k)); }

/* ── HMM (level10 hmm_filter / fit_gaussian_hmm) ── */
const gauss = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
function trOk(P) { return Array.isArray(P) && P.length >= 2 && P.every(r => Array.isArray(r) && r.length === P.length && r.every(x => ok(x) && x >= 0 && x <= 1) && Math.abs(r.reduce((a, b) => a + b, 0) - 1) < 1e-8); }
/* durağan dağılım π P = π (doğrusal sistem, kısmi pivotlu Gauss) */
export function stationary(P) { if (!trOk(P)) return null; const k = P.length, A = [];
  for (let i = 0; i < k; i++) { const row = []; for (let j = 0; j < k; j++) row.push((i === j ? 1 : 0) - P[j][i]); A.push(row); } A[k - 1] = new Array(k).fill(1); const y = new Array(k).fill(0); y[k - 1] = 1;
  for (let c = 0; c < k; c++) { let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; [y[c], y[p]] = [y[p], y[c]]; if (Math.abs(A[c][c]) < 1e-14) return null;
    for (let r = 0; r < k; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let j = c; j < k; j++) A[r][j] -= f * A[c][j]; y[r] -= f * y[c]; } }
  const pi = y.map((v, i) => Math.abs(v / A[i][i])), s = pi.reduce((a, b) => a + b, 0); return pi.map(v => v / s); }
/* nedensel süzgeç: her gün yalnız o güne kadarki getirilerle durum olasılıkları (ileriye bakmaz) */
export function hmmFilter(r, P, mu, sd, init = null) { if (!fin(r) || !trOk(P)) return null; const k = P.length; if (!fin(mu) || !fin(sd) || mu.length !== k || sd.length !== k || sd.some(s => s <= 0)) return null;
  let prior = init || stationary(P); if (!prior || prior.length !== k) return null; const out = [];
  for (const x of r) { let post = prior.map((p, i) => p * gauss(x, mu[i], sd[i])); const s = post.reduce((a, b) => a + b, 0); post = s > 0 ? post.map(v => v / s) : new Array(k).fill(1 / k); out.push(post);
    prior = new Array(k).fill(0).map((_, j) => post.reduce((a, p, i) => a + p * P[i][j], 0)); }
  return out; }
const quantile = (s, q) => { const pos = q * (s.length - 1), lo = Math.floor(pos), hi = Math.ceil(pos); return s[lo] + (s[hi] - s[lo]) * (pos - lo); };   /* numpy 'linear' */
/* Baum-Welch (EM); durumlar ortalamaya göre artan sıralı döner (0 = en düşük ortalama) */
export function hmmFit(r, k = 2, nIter = 100) {
  if (!fin(r) || r.length < 10 || !(k >= 2)) return null; const n = r.length, m0 = mean(r), s0 = Math.sqrt(r.reduce((a, x) => a + (x - m0) ** 2, 0) / n); if (!(s0 > 0)) return null;
  const so = [...r].sort((a, b) => a - b); let mu = new Array(k).fill(0).map((_, i) => quantile(so, (i + 0.5) / k)), sd = new Array(k).fill(s0);
  let P = new Array(k).fill(0).map((_, i) => new Array(k).fill(0).map((_, j) => 0.1 / (k - 1) + (i === j ? 0.9 - 0.1 / (k - 1) : 0))), pi0 = new Array(k).fill(1 / k), llOld = -Infinity, ll = llOld;
  for (let it = 0; it < nIter; it++) {
    const L = r.map(x => mu.map((m, i) => Math.max(gauss(x, m, sd[i]), 1e-300))), al = [], c = [];
    let a = pi0.map((p, i) => p * L[0][i]); c[0] = a.reduce((x, y) => x + y, 0); al[0] = a.map(v => v / c[0]);
    for (let t = 1; t < n; t++) { a = new Array(k).fill(0).map((_, j) => al[t - 1].reduce((s, v, i) => s + v * P[i][j], 0) * L[t][j]); c[t] = a.reduce((x, y) => x + y, 0); al[t] = a.map(v => v / c[t]); }
    const be = new Array(n); be[n - 1] = new Array(k).fill(1);
    for (let t = n - 2; t >= 0; t--) be[t] = new Array(k).fill(0).map((_, i) => P[i].reduce((s, pij, j) => s + pij * L[t + 1][j] * be[t + 1][j], 0) / c[t + 1]);
    const ga = al.map((v, t) => { const g = v.map((x, i) => x * be[t][i]), s = g.reduce((p, q) => p + q, 0); return g.map(x => x / s); });
    const xi = new Array(k).fill(0).map(() => new Array(k).fill(0));
    for (let t = 0; t < n - 1; t++) { let s = 0; const m = []; for (let i = 0; i < k; i++) { m.push([]); for (let j = 0; j < k; j++) { const v = al[t][i] * P[i][j] * L[t + 1][j] * be[t + 1][j]; m[i].push(v); s += v; } } for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) xi[i][j] += m[i][j] / s; }
    pi0 = ga[0]; P = xi.map(row => { const s = row.reduce((a, b) => a + b, 0); return row.map(v => v / s); });
    const w = new Array(k).fill(0).map((_, i) => ga.reduce((s, g) => s + g[i], 0));
    mu = w.map((wi, i) => ga.reduce((s, g, t) => s + g[i] * r[t], 0) / wi); sd = w.map((wi, i) => Math.max(Math.sqrt(ga.reduce((s, g, t) => s + g[i] * (r[t] - mu[i]) ** 2, 0) / wi), 1e-8));
    ll = c.reduce((s, v) => s + Math.log(v), 0); if (Math.abs(ll - llOld) < 1e-8) break; llOld = ll; }
  const o = mu.map((m, i) => [m, i]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  return { P: o.map(i => o.map(j => P[i][j])), mu: o.map(i => mu[i]), sd: o.map(i => sd[i]), ll }; }
/* günlük kapanışlardan log getiri */
export const logRet = c => { const o = []; for (let i = 1; i < (c || []).length; i++) if (c[i] > 0 && c[i - 1] > 0) o.push(Math.log(c[i] / c[i - 1])); return o; };

/* ── kullanım yardımcıları ── */
/* deney kapısı: senaryo − taban günlük getiri farkının DSR'si. srStd = boş hipotezde Sharpe tahmin hatası √((1 − γ3·SR + (γ4−1)/4·SR²)/(T−1)) (Bailey & López de Prado),
   nTrials = kural defterindeki toplam deney sayısı (bu dahil). Döner { sr, psr0, dsr, sr0, n, trials } ya da null */
export function farkDSR(rS, rB, nTrials) { if (!fin(rS) || !fin(rB) || rS.length !== rB.length || rS.length < 30) return null; const d = rS.map((x, i) => x - rB[i]), sr = sharpe(d); if (sr == null) return null;
  const mo = moments(d) || { skew: 0, kurt: 3 }, T = d.length, v = 1 - mo.skew * sr + (mo.kurt - 1) / 4 * sr * sr; if (!(v > 0)) return null; const srStd = Math.sqrt(v / (T - 1)), tr = Math.max(1, Math.round(nTrials || 1));
  return { sr, psr0: psr(sr, 0, T, mo.skew, mo.kurt), dsr: dsr(sr, tr, srStd, T, mo.skew, mo.kurt), sr0: expMaxSharpe(tr, srStd), n: T, trials: tr }; }
/* sermaye eğrisinden risk kartı (site): yıllık Sharpe, Lo t, PSR (>0), maks. düşüş, %95 tarihsel ES (günlük) */
export function riskKarti(eq) { if (!fin(eq) || eq.length < 30 || eq.some(x => x <= 0)) return null; const r = []; for (let i = 1; i < eq.length; i++) r.push(eq[i] / eq[i - 1] - 1);
  const sr = sharpe(r), mo = moments(r); if (sr == null) return null;
  return { gun: r.length, sharpe: +annSharpe(sr).toFixed(2), t: +(sharpeTAuto(r) ?? 0).toFixed(2), psr: +((psr(sr, 0, r.length, mo?.skew ?? 0, mo?.kurt ?? 3) ?? 0) * 100).toFixed(1), dd: +(maxDD(eq) * 100).toFixed(2), es95: +((esHist(r) ?? 0) * 100).toFixed(2) }; }
/* XU100 son günü için P(çalkantı): son en çok n günlük log getiriye (yalnız geçmiş) 2 durumlu HMM kurulur, nedensel süzgecin son değeri.
   Çalkantı = yüksek σ durumu. 9 yıllık ölçüm (tools/genis-olc.mjs --hmm): çalkantı sonrası XU100 20g/60g getirisi sakinden YÜKSEK, motor AL çalkantıda daha iyi. */
const _HM = new Map();   /* aynı seri tekrar sorulursa (simülatörde gün içi adımlar) yeniden kurma (~90 ms) */
export function hmmSon(closes, n = 750) { const c = (closes || []).slice(-(n + 1)), key = c.length + "|" + c[0] + "|" + c.at(-2) + "|" + c.at(-1); if (_HM.has(key)) return _HM.get(key);
  const r = logRet(c); let v = null; if (r.length >= 120) { const F = hmmFit(r, 2, 200); if (F) { const hi = F.sd[0] > F.sd[1] ? 0 : 1, P = hmmFilter(r, F.P, F.mu, F.sd); v = P ? +P.at(-1)[hi].toFixed(4) : null; } }
  if (_HM.size > 6000) _HM.clear(); _HM.set(key, v); return v; }

/* 📐 PORTFÖY KÖTÜ GÜN BÜTÇESİ (#248, deney ESB): L = [{ w: ağırlık (pozisyon değeri / sermaye), r: son günlük getiriler (kesir) }].
   Seriler sondan hizalanır (en kısa ≥ 10). Portföy günlük getirisi Σ w·r; tarihsel ES = en kötü %10 günün ortalama kaybı (pozitif kesir). */
export function portES(L, pay = 0.1) { const A = (L || []).filter(x => x && x.w > 0 && Array.isArray(x.r) && x.r.length >= 10 && x.r.every(Number.isFinite)); if (!A.length) return 0;
  const n = Math.min(...A.map(x => x.r.length)), g = Array.from({ length: n }, (_, t) => A.reduce((a, x) => a + x.w * x.r[x.r.length - n + t], 0)).sort((a, b) => a - b), k = Math.max(1, Math.floor(n * pay));
  return Math.max(0, -g.slice(0, k).reduce((a, b) => a + b, 0) / k); }
/* bütçeyi aşmayan en büyük aday payı f ∈ [0, 1] (aday ağırlığı f·w): ES monoton artmazsa da güvenli tarafta kalır (ikiye bölme, 20 adım) */
export function esPay(mevcut, aday, butce) { if (!(butce > 0)) return 1; if (portES([...mevcut, aday]) <= butce) return 1; if (portES(mevcut) > butce) return 0;
  let lo = 0, hi = 1; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (portES([...mevcut, { ...aday, w: aday.w * m }]) <= butce) lo = m; else hi = m; } return lo; }
/* 📐 XU100 FAKTÖR ALFASI (F24, 2026-12-13): günlük getiri = α + β·XU100 + ε (EKK). L = [{ d, eq }] sıralı özsermaye, X = Map(gün → XU100 kapanışı).
   Yalnız ardışık iki günü de olan çiftler. α yıllık % (252 gün), t = α / SE(α). Faiz dahil özsermayede α nakit faizini de taşır (karne bunu ayrıca gösterir). */
export function xuAlfa(L, X) { const a = [], b = []; for (let i = 1; i < (L || []).length; i++) { const e0 = L[i - 1].eq, e1 = L[i].eq, x0 = X?.get(L[i - 1].d), x1 = X?.get(L[i].d);
    if (e0 > 0 && e1 > 0 && x0 > 0 && x1 > 0) { a.push(e1 / e0 - 1); b.push(x1 / x0 - 1); } }
  const n = a.length; if (n < 30) return null; const ma = a.reduce((p, q) => p + q, 0) / n, mb = b.reduce((p, q) => p + q, 0) / n; let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (b[i] - mb) * (a[i] - ma); sxx += (b[i] - mb) ** 2; } if (!(sxx > 0)) return null;
  const beta = sxy / sxx, al = ma - beta * mb; let sse = 0, sst = 0; for (let i = 0; i < n; i++) { sse += (a[i] - al - beta * b[i]) ** 2; sst += (a[i] - ma) ** 2; }
  const s2 = sse / (n - 2), se = Math.sqrt(s2 * (1 / n + mb * mb / sxx));
  return { gun: n, alfa: +(al * 252 * 100).toFixed(2), beta: +beta.toFixed(3), t: se > 0 ? +(al / se).toFixed(2) : null, r2: sst > 0 ? +(1 - sse / sst).toFixed(3) : null }; }
export const xuAlfaSatir = A => !A ? null : `XU100 faktör alfası: yıllık ${A.alfa >= 0 ? "+" : ""}${String(A.alfa).replace(".", ",")}% · beta ${String(A.beta).replace(".", ",")} · t ${A.t == null ? "?" : String(A.t).replace(".", ",")}${A.t != null && Math.abs(A.t) >= 2 ? " (anlamlı)" : " (anlamlı değil)"} · ${A.gun} gün`;
