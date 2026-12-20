// 📐 ABC ÖLÇÜMÜ (2026-12-20, kullanıcı "başlat"): Elliott ABC, BIST tanımı (canlı paCore) + ABD tanımı (abd-bot bot/ta.mjs). Ön kayıt ve geçme şartı: OLCUM-ABC.md.
// Saf fonksiyonlar, ağ yok, canlı bot bunu yüklemez. Bulutta deney.yml olay OLAYF koşusunun sonunda çalışır (tools/olay-f.mjs --veri=2017 önbelleği).
import { paCore, zigzag } from "../bot/analiz.mjs";
export const AB = { H: [5, 10, 20], COST: 0.2, EVREN: 200, PLASEBO: 1000, MIN_N: 100, MIN_DONEM: 20, TEKRAR: 10, HATA: 0.25, HOR: 20, ESKI: "2021-06-01" };
const ort = v => v.length ? v.reduce((p, q) => p + q, 0) / v.length : null, f2 = v => v == null ? "—" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2);
// ── ABD tanımı (abd-bot/bot/ta.mjs ile birebir: ATR 14, zigzag 2 ATR, A ≥ 3 ATR) ──
export function atrSeri(r, n = 14) { const o = Array(r.length).fill(null); let a = null;
  for (let i = 1; i < r.length; i++) { const t = Math.max(r[i].high - r[i].low, Math.abs(r[i].high - r[i - 1].close), Math.abs(r[i].low - r[i - 1].close)); a = a == null ? t : (a * (n - 1) + t) / n; if (i >= n) o[i] = a; } return o; }
const emaSeri = (c, n) => { const o = Array(c.length).fill(null), k = 2 / (n + 1); let e = c[0]; for (let i = 0; i < c.length; i++) { e = i ? c[i] * k + e * (1 - k) : c[0]; if (i >= n - 1) o[i] = e; } return o; };
export function zigzagAtr(r, atr, k = 2) { const out = []; let dir = 0, hiI = 0, loI = 0, ei = 0;
  const uc = (from, to, hi) => { let j = from; for (let q = from; q <= to; q++) if (hi ? r[q].high > r[j].high : r[q].low < r[j].low) j = q; return j; };
  for (let i = 1; i < r.length; i++) { const a = atr[i];
    if (dir === 0) { if (r[i].high > r[hiI].high) hiI = i; if (r[i].low < r[loI].low) loI = i; if (!(a > 0)) continue;
      if (hiI < i && r[hiI].high - r[i].low >= k * a) { out.push({ i: hiI, c: i, p: r[hiI].high, t: "H" }); dir = -1; ei = uc(hiI + 1, i, false); }
      else if (loI < i && r[i].high - r[loI].low >= k * a) { out.push({ i: loI, c: i, p: r[loI].low, t: "L" }); dir = 1; ei = uc(loI + 1, i, true); } continue; }
    if (dir === 1) { if (r[i].high > r[ei].high) ei = i; else if (a > 0 && r[ei].high - r[i].low >= k * a) { out.push({ i: ei, c: i, p: r[ei].high, t: "H" }); dir = -1; ei = uc(ei + 1, i, false); } }
    else { if (r[i].low < r[ei].low) ei = i; else if (a > 0 && r[i].high - r[ei].low >= k * a) { out.push({ i: ei, c: i, p: r[ei].low, t: "L" }); dir = 1; ei = uc(ei + 1, i, true); } } }
  return out; }
export function abdOlay(a) { const atr = atrSeri(a), c = a.map(b => b.close), e20 = emaSeri(c, 20), e50 = emaSeri(c, 50), P = zigzagAtr(a, atr), out = [];
  for (let q = 3; q < P.length; q++) { const [H0, La, Hb, Lc] = P.slice(q - 3, q + 1), j = Lc.c, x = atr[j]; if (Lc.t !== "L" || j < 60 || !(x > 0)) continue;
    const A = H0.p - La.p, C = Hb.p - Lc.p, rb = (Hb.p - La.p) / A;
    if (A >= 3 * x && Hb.p < H0.p && Lc.p < La.p && C / A >= 0.618 && C / A <= 1.618 && rb >= 0.382 && rb <= 0.886 && e20[H0.i] > e50[H0.i]) out.push({ j, stop: Lc.p - 0.5 * x, tgt: H0.p }); }
  return out; }
// ── BIST tanımı: aday gün zigzag ile bulunur, kararı canlı paCore verir (birebir canlı kod; pencere 520 gün) ──
export function bistOlay(a) { const Z = zigzag(a, 0.10), al = [], cak = []; let q = 0;
  for (let j = 130; j < a.length; j++) { while (q < Z.length && Z[q].at <= j) q++; if (q < 4) continue; const [x0, x1, x2, x3] = Z.slice(q - 4, q);
    if (!(x0.t === "H" && x2.p < x0.p && x3.p < x1.p && a[j].close > x2.p && a[j - 1].close <= x2.p)) continue;
    const r = paCore(a.slice(Math.max(0, j - 519), j + 1)), k = r.al.find(x => x.k === "ABC");
    if (k) al.push({ j, stop: k.stop, tgt: k.tgt }); else if (r.warn.some(w => w.k === "CAK" && /ABC/.test(w.t))) cak.push({ j }); }
  return { al, cak }; }
// stop/hedef: en çok HOR gün; aynı gün ikisi → stop; boşlukta açılış fiyatı. Döner: net % getiri ve R
export function stopHedef(a, j, stop, tgt, hor = AB.HOR) { const g = a[j].close; if (!(stop < g && tgt > g) || j + hor >= a.length) return null; let x = a[j + hor].close;
  for (let i = j + 1; i <= j + hor; i++) { const b = a[i], o = b.open > 0 ? b.open : b.close; if (b.low <= stop) { x = Math.min(o, stop); break; } if (b.high >= tgt) { x = Math.max(o, tgt); break; } }
  const n = (x / g - 1) * 100 - AB.COST; return { n, r: n / ((1 - stop / g) * 100) }; }
export const bh = (P, q = 0.05) => { const S = P.map((p, i) => [p, i]).sort((x, y) => x[0] - y[0]); let k = -1; S.forEach(([p], i) => { if (p <= q * (i + 1) / S.length) k = i; }); const ok = P.map(() => false); for (let i = 0; i <= k; i++) ok[S[i][1]] = true; return ok; };
const hafta = g => new Date(Date.parse(g) - ((new Date(g).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
// C = { D: { sym: [bar] }, IDX: [bar] }
export function abcOlc(C, gunOf, { bas = "2017-01-01", seed = 7, evren = AB.EVREN, plasebo = AB.PLASEBO } = {}) {
  const XD = C.IDX.filter(r => r.close > 0).map(r => ({ d: gunOf(r.ts), c: r.close })).filter(x => x.d >= bas), T = new Map(XD.map((x, i) => [x.d, i])), N = XD.length, t1 = Math.floor(N / 3), t2 = Math.floor(N * 2 / 3), SN = [[0, t1], [t1, t2], [t2, N]], per = t => t < t1 ? 0 : t < t2 ? 1 : 2;
  const V = []; for (const [s, a0] of Object.entries(C.D)) { if (/^XU/.test(s) || !a0) continue; const a = a0.filter(b => b.close > 0 && b.high > 0 && b.low > 0); if (a.length >= 160) V.push({ s, a, g: a.map(b => gunOf(b.ts)) }); }
  // evren: haftanın ilk işlem gününden ÖNCEKİ 20 günün ortalama TL hacmi, ilk 200
  const HV = new Map(); for (const v of V) { const t = v.a.map(b => b.close * (b.volume || 0)); let son = ""; for (let i = 20; i < v.a.length; i++) { const w = hafta(v.g[i]); if (w === son) continue; son = w; let h = 0; for (let q = i - 20; q < i; q++) h += t[q]; if (!HV.has(w)) HV.set(w, []); HV.get(w).push([v.s, h]); } }
  const UN = new Map([...HV].map(([w, L]) => [w, new Set(L.sort((x, y) => y[1] - x[1]).slice(0, evren).map(x => x[0]))]));
  const fz = (v, j, h, acilis) => { const k = j + h, b = v.a; if (k >= b.length) return null; const x0 = T.get(v.g[j]), x1 = T.get(v.g[k]), g = acilis ? b[j + 1].open : b[j].close; return x0 != null && x1 != null && g > 0 ? (b[k].close / g - XD[x1].c / XD[x0].c) * 100 - AB.COST : null; };
  const HAM = Array.from({ length: N }, () => []), TR = Array.from({ length: N }, () => []), EV = { BIST: [], ABD: [], "BIST çakışan (bilgi)": [] }; let hatali = 0;
  for (const v of V) { const a = v.a, kt = new Int32Array(a.length + 1); for (let i = 1; i < a.length; i++) kt[i + 1] = kt[i] + (Math.abs(a[i].close / a[i - 1].close - 1) > AB.HATA ? 1 : 0);
    const temiz = j => kt[Math.min(a.length, j + AB.HOR + 1)] - kt[Math.max(0, j - 5)] === 0, uy = j => T.has(v.g[j]) && UN.get(hafta(v.g[j]))?.has(v.s);
    let m = 0; const ma = a.map((b, i) => { m += b.close - (i >= 50 ? a[i - 50].close : 0); return i >= 49 ? m / 50 : null; });
    for (let j = 130; j < a.length - 10; j++) { if (!uy(j) || !temiz(j)) continue; const x = fz(v, j, 10); if (x == null) continue; const t = T.get(v.g[j]); HAM[t].push(x); if (a[j].close > ma[j] && ma[j] > ma[j - 20]) TR[t].push(x); }
    const ekle = (ad, L) => { let son = -99; for (const e of L) { const j = e.j; if (j < 130 || j - son < AB.TEKRAR || j + 10 >= a.length || !uy(j)) continue; if (!temiz(j)) { hatali++; continue; } const x = AB.H.map(h => fz(v, j, h)); if (x[1] == null) continue; son = j;
      EV[ad].push({ s: v.s, d: v.g[j], t: T.get(v.g[j]), x, ac: fz(v, j, 10, true), sh: e.stop ? stopHedef(a, j, e.stop, e.tgt) : null }); } };
    const B = bistOlay(a); ekle("BIST", B.al); ekle("BIST çakışan (bilgi)", B.cak); ekle("ABD", abdOlay(a)); }
  let sd = seed; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const cek = t0 => { const [b, s] = SN[per(t0.t)], L = s - b; let t = b + (t0.t - b + t0.k) % L; for (let q = 0; q < L && !HAM[t].length; q++) t = b + (t - b + 1) % L; return HAM[t].length ? HAM[t][Math.floor(rnd() * HAM[t].length)] : null; };
  const say = L => ({ n: L.length, ort: ort(L.map(e => e.x[1])) }), R = {};
  for (const [ad, L] of Object.entries(EV)) { if (!L.length) { R[ad] = { n: 0 }; continue; }
    const g = AB.H.map((_, i) => ort(L.map(e => e.x[i]).filter(v => v != null))), D = [0, 1, 2].map(p => say(L.filter(e => per(e.t) === p))), M = [];
    for (let r = 0; r < plasebo; r++) { const K = SN.map(([b, s]) => 1 + Math.floor(rnd() * Math.max(1, s - b - 1))), Q = []; for (const e of L) { const x = cek({ t: e.t, k: K[per(e.t)] }); if (x != null) Q.push(x); } M.push(ort(Q)); }
    const p = (1 + M.filter(m => m >= g[1]).length) / (M.length + 1), S = L.map(e => e.sh).filter(Boolean), yil = {}; for (const e of L) (yil[e.d.slice(0, 4)] ||= []).push(e);
    const tr = L.map(e => TR[e.t].length >= 5 ? e.x[1] - ort(TR[e.t]) : null).filter(v => v != null), ac = L.map(e => e.ac).filter(v => v != null), sr = L.map(e => e.x[1]).sort((x, y) => x - y);
    R[ad] = { n: L.length, g5: g[0], g10: g[1], g20: g[2], medyan10: sr[Math.floor(sr.length / 2)], isabet10: L.filter(e => e.x[1] > 0).length / L.length * 100, donem: D, plasebo: M.filter(m => m < g[1]).length / M.length * 100, p, rastgele10: ort(M),
      trendFark10: ort(tr), acilis10: ort(ac), eski: say(L.filter(e => e.d < AB.ESKI)), yeni: say(L.filter(e => e.d >= AB.ESKI)), stopHedef: S.length ? { n: S.length, ort: ort(S.map(x => x.n)), R: ort(S.map(x => x.r)), isabet: S.filter(x => x.n > 0).length / S.length * 100 } : null,
      yil: Object.fromEntries(Object.entries(yil).sort().map(([y, l]) => [y, say(l)])) }; }
  const A = ["BIST", "ABD"], B = bh(A.map(k => R[k].p ?? 1));
  A.forEach((k, i) => { const r = R[k]; r.karar = r.n < AB.MIN_N || r.donem.some(d => d.n < AB.MIN_DONEM) ? "ÖLÇÜLEMEDİ" : r.donem.every(d => d.ort > 0) && r.plasebo >= 95 && B[i] ? "✓ GEÇTİ" : "✗ GEÇMEDİ"; });
  return { pencere: [XD[0].d, XD[N - 1].d], donemBas: [XD[0].d, XD[t1].d, XD[t2].d], hisse: V.length, hatali, sonuc: R };
}
export function abcMetni(R) { const L = [`\n📐 ELLIOTT ABC · ${R.pencere.join(" → ")} · ${R.hisse} hisse verisi · dönem başları ${R.donemBas.join(" / ")} · veri hatası çıkarılan ${R.hatali} (ön kayıt: OLCUM-ABC.md)`];
  for (const [k, r] of Object.entries(R.sonuc)) { if (!r.n) { L.push(`${k}: olay yok`); continue; }
    L.push(`${k}: ${r.karar || "bilgi"} · ${r.n} olay · 10g ${f2(r.g10)} (5g ${f2(r.g5)}, 20g ${f2(r.g20)}, medyan ${f2(r.medyan10)}, isabet %${r.isabet10.toFixed(0)})`,
      `   dönemler ${r.donem.map(d => f2(d.ort) + " (" + d.n + ")").join(" / ")} · rastgele ${f2(r.rastgele10)} · plasebo %${r.plasebo.toFixed(1)} · p ${r.p.toFixed(3)}`,
      `   trenddeki hisselere göre ${f2(r.trendFark10)} · ertesi açılış girişi ${f2(r.acilis10)} · 2021-06 öncesi ${f2(r.eski.ort)} (${r.eski.n}), sonrası ${f2(r.yeni.ort)} (${r.yeni.n})`);
    if (r.stopHedef) L.push(`   stop/hedef (20g): ${r.stopHedef.n} işlem · ort %${f2(r.stopHedef.ort)} · ${f2(r.stopHedef.R)}R · isabet %${r.stopHedef.isabet.toFixed(0)}`);
    L.push("   yıllar " + Object.entries(r.yil).map(([y, d]) => `${y} ${f2(d.ort)} (${d.n})`).join(" · ")); }
  return L.join("\n"); }
