// 🔭 GENİŞ ÖLÇÜM 2017 → BUGÜN (2026-12-12, kullanıcı "ema200 ve diğer indikatör ve trade motoru kararlarımızı 2017 yılına kadar geri koşarak test et ve en iyi sonuçları
// verenleri listele … 2018 ayı piyasası sonrasında en hızlı dönenlerde en çok hangi göstergeler işe yaramış, 2022'deki boğa piyasasında hangileri"). Ağ YOK.
// Veri: tools/veri-2017.mjs (~/.cache/eagle-2017.json) + tools/motor-2017.mjs (canlı motorun günlük kararları). Evren: her hafta 20 gün TL hacmiyle ilk 200 (canlı kural).
// Ölçü: olay günü KAPANIŞTA giriş, 1/5/20/60 gün sonra XU100'e göre fazla getiri − %0,2; FARK = olay − aynı yıl evrendeki rastgele gün (enflasyon ve evren eğilimi düşer).
// AŞIRI UYUM KORUMASI: seçim 2017–2022 · sınama 2023 → 2026-09-11 · sonrası KAPALI (hiç bakılmaz). Plasebo sınamada, yıl katmanlı, 500 tekrar.
// Plasebo: aynı yıllardan aynı sayıda rastgele günün ortalamasının dağılımı (yıl katmanlı, analitik normal yaklaşım; olaylar aynı günlerde kümelendiği için iyimser → yıl tutarlılığı şartı bunu dengeler).
// Karar: ✓ = seçim ve sınama farkı > 0, yılların ≥ %70'i +, plasebo ≥ %95 · ✓ kaçın = tersi · ≈ = iki dönem aynı yön ama şart eksik · ✗ = dönemler ters.
// Veri bekçisi: |günlük hareket| > %25 (BIST marjı en çok %20 → düzeltilmemiş bölünme/bedelsiz) olan gün, olayın 60 gün öncesi ile vade sonu arasındaysa olay sayılmaz.
// Kullanım: node tools/genis-olc.mjs [--yaz] (--yaz: GENIS-OLCUM.md + bot/genis-olc.json + kural defteri)
import { readFileSync, writeFileSync } from "node:fs";
import { ema } from "../bot/swing.mjs";
import { kirilimTara } from "../bot/kirilim.mjs";
import { vcp, gucluSektor, vetoVar, sokVar } from "../bot/olcum-suz.mjs";   /* 🧪 #309 */
import { sectorOf } from "../bot/analiz.mjs";
if (!process.env.CI && !process.argv.includes("--tam")) { console.error("⛔ Ağır ölçüm: GitHub Actions deney.yml'de koşar (bot/deney-baslat.json düzenle + push). Mac'te zorla: --tam"); process.exit(1); }   // 💻 2026-12-13 Mac enerjisi: ağır ölçüm yalnız CI
const C = JSON.parse(readFileSync(process.env.HOME + "/.cache/eagle-2017.json", "utf8")), MO = JSON.parse(readFileSync(process.env.HOME + "/.cache/eagle-2017-motor.json", "utf8"));
const H = [1, 5, 20, 60], HN = ["1g", "5g", "20g", "60g"], COST = 0.2, SECIM = "2022-12-31", SON = "2026-09-11", YAZ = process.argv.includes("--yaz");
const gun = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), XM = new Map(C.IDX.map(r => [gun(r.ts), r.close])), XD = C.IDX.map(r => gun(r.ts)).filter(d => d >= "2017-01-01");
const sma = (x, n) => { const o = new Array(x.length).fill(null); let s = 0; for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= n) s -= x[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
const wilder = (x, n) => { const o = new Array(x.length).fill(null); let s = 0; for (let i = 1; i < x.length; i++) { if (i <= n) { s += x[i]; if (i === n) o[i] = s / n; } else o[i] = (o[i - 1] * (n - 1) + x[i]) / n; } return o; };
const sd = (x, n, m) => x.map((_, i) => { if (m[i] == null) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) s += (x[k] - m[i]) ** 2; return Math.sqrt(s / n); });
function rsiOf(c, n) { const u = c.map((v, i) => i ? Math.max(0, v - c[i - 1]) : 0), d = c.map((v, i) => i ? Math.max(0, c[i - 1] - v) : 0), U = wilder(u, n), Dn = wilder(d, n); return U.map((x, i) => x == null ? null : Dn[i] === 0 ? 100 : 100 - 100 / (1 + x / Dn[i])); }
/* bir hissenin tüm göstergeleri (her j değeri yalnız ≤ j mumlarından) */
function hazir(s, a) {
  const n = a.length, c = a.map(b => b.close), h = a.map(b => b.high), l = a.map(b => b.low), o = a.map(b => b.open), v = a.map(b => b.volume || 0), g = { s, a, n, c, h, l, o, v };
  g.d = a.map(b => gun(b.ts)); g.sma20 = sma(c, 20); g.sma50 = sma(c, 50); g.sma200 = sma(c, 200); g.e8 = ema(c, 8); g.e21 = ema(c, 21); g.e50 = ema(c, 50); g.e200 = ema(c, 200);
  g.rsi = rsiOf(c, 14); g.rsi2 = rsiOf(c, 2); const m12 = ema(c, 12), m26 = ema(c, 26); g.mac = m12.map((x, i) => x - m26[i]); g.sig = ema(g.mac, 9);
  const tr = a.map((b, i) => i ? Math.max(b.high - b.low, Math.abs(b.high - c[i - 1]), Math.abs(b.low - c[i - 1])) : b.high - b.low); g.atr = wilder(tr, 14); const atr10 = wilder(tr, 10);
  const pdm = a.map((b, i) => i && h[i] - h[i - 1] > l[i - 1] - l[i] ? Math.max(0, h[i] - h[i - 1]) : 0), mdm = a.map((b, i) => i && l[i - 1] - l[i] > h[i] - h[i - 1] ? Math.max(0, l[i - 1] - l[i]) : 0);
  const TR = wilder(tr, 14), P = wilder(pdm, 14), M = wilder(mdm, 14); g.pdi = P.map((x, i) => x == null || !TR[i] ? null : 100 * x / TR[i]); g.mdi = M.map((x, i) => x == null || !TR[i] ? null : 100 * x / TR[i]);
  const dx = g.pdi.map((x, i) => x == null || g.mdi[i] == null || x + g.mdi[i] === 0 ? 0 : 100 * Math.abs(x - g.mdi[i]) / (x + g.mdi[i])); g.adx = wilder(dx, 14).map((x, i) => i < 28 ? null : x);
  const ll = c.map((_, i) => i < 13 ? null : Math.min(...l.slice(i - 13, i + 1))), hh = c.map((_, i) => i < 13 ? null : Math.max(...h.slice(i - 13, i + 1)));
  const raw = c.map((x, i) => ll[i] == null || hh[i] === ll[i] ? 50 : 100 * (x - ll[i]) / (hh[i] - ll[i])); g.stK = sma(raw, 3); g.stD = sma(g.stK.map(x => x ?? 50), 3);
  const sd20 = sd(c, 20, g.sma20); g.bbU = g.sma20.map((m, i) => m == null ? null : m + 2 * sd20[i]); g.bbL = g.sma20.map((m, i) => m == null ? null : m - 2 * sd20[i]); const e20 = ema(c, 20);
  g.sqz = c.map((_, i) => g.bbU[i] != null && g.atr[i] != null && g.bbU[i] < e20[i] + 1.5 * g.atr[i] && g.bbL[i] > e20[i] - 1.5 * g.atr[i]);
  g.st = new Array(n).fill(0); { let up = null, dn = null, dir = 1; for (let i = 0; i < n; i++) { if (atr10[i] == null) continue; const m = (h[i] + l[i]) / 2, U = m + 3 * atr10[i], L = m - 3 * atr10[i];
      up = up == null || U < up || c[i - 1] > up ? U : up; dn = dn == null || L > dn || c[i - 1] < dn ? L : dn; dir = dir === 1 && c[i] < dn ? -1 : dir === -1 && c[i] > up ? 1 : dir; g.st[i] = dir; } }
  g.obv = []; c.forEach((x, i) => g.obv.push(i ? g.obv[i - 1] + (x > c[i - 1] ? v[i] : x < c[i - 1] ? -v[i] : 0) : 0));
  const roll = (x, k, mx) => { const o = new Array(n).fill(null); for (let i = 1; i < n; i++) { let m = mx ? -Infinity : Infinity; for (let q = Math.max(0, i - k); q < i; q++) m = mx ? Math.max(m, x[q]) : Math.min(m, x[q]); o[i] = m; } return o; };   /* önceki k günün en yüksek/en düşüğü (bugün hariç) */
  const HH = { 252: roll(h, 252, 1), 60: roll(h, 60, 1), 20: roll(h, 20, 1) }, LO = { 252: roll(l, 252, 0) }; g.hh = (k, i) => HH[k][i]; g.lo = (k, i) => LO[k][i];
  g.v20 = sma(v, 20); g.tl20 = sma(c.map((x, i) => x * v[i]), 20);
  const ha = []; a.forEach((b, i) => { const hc = (b.open + b.high + b.low + b.close) / 4, ho = i ? (ha[i - 1].o + ha[i - 1].c) / 2 : (b.open + b.close) / 2; ha.push({ o: ho, c: hc }); }); g.ha = ha;
  g.ut = new Array(n).fill(false); { let p = null; for (let i = 1; i < n; i++) { const s_ = ha[i].c, s1 = ha[i - 1].c, k = atr10[i]; if (k == null) { p = s_; continue; } const t = s_ > p && s1 > p ? Math.max(p, s_ - k) : s_ < p && s1 < p ? Math.min(p, s_ + k) : s_ > p ? s_ - k : s_ + k; g.ut[i] = s1 <= p && s_ > p; p = t; } }
  g.bad = c.map((x, i) => i > 0 && Math.abs(x / c[i - 1] - 1) > 0.25); g.badC = []; g.bad.forEach((b, i) => g.badC.push((i ? g.badC[i - 1] : 0) + (b ? 1 : 0)));
  /* 200 HMA (haftalık kapanış ortalaması: o güne kadar biten 199 hafta + o günün kapanışı) */
  const W = C.W[s] || []; g.hma = new Array(n).fill(null); { let wi = 0; for (let i = 0; i < n; i++) { while (wi < W.length && W[wi].ts + 7 * 864e5 <= a[i].ts + 6 * 3600e3) wi++; if (wi >= 199) { let t = c[i]; for (let q = wi - 199; q < wi; q++) t += W[q].close; g.hma[i] = t / 200; } } }
  const mo = MO[s]; g.mf = i => mo && i >= mo.i0 ? mo.f[i - mo.i0] : "-"; g.mc = i => mo && i >= mo.i0 ? mo.c[i - mo.i0] : 0; g.mm = i => mo && i >= mo.i0 ? mo.m[i - mo.i0] : "-";
  g.kir = {}; for (const e of kirilimTara(a).ev) g.kir[e.j] = e.t;
  g.r63 = c.map((x, i) => i >= 63 ? x / c[i - 63] - 1 : null); g.ibd = c.map((x, i) => i >= 252 ? 0.4 * (x / c[i - 63] - 1) + 0.2 * (x / c[i - 126] - 1) + 0.2 * (x / c[i - 189] - 1) + 0.2 * (x / c[i - 252] - 1) : null);
  return g;
}
const G = Object.entries(C.D).filter(([s, a]) => a && a.length > 300).map(([s, a]) => hazir(s, a)), IX = new Map(G.map(g => [g.s, new Map(g.d.map((d, i) => [d, i]))]));
/* geçmişe göre evren: her hafta (önceki gün itibarıyla) 20 gün TL hacmi ilk 200 · kesitsel sıralar (3 ay momentum, IBD RS) yalnız evren içinde */
const UNI = new Map(), RK = new Map(), SK = new Map(), SEC = new Map(G.map(g => [g.s, sectorOf(g.s)])); { let wk = null, set = new Set();
  for (const d of XD) { const k = new Date(Date.parse(d) - ((new Date(d).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    if (k !== wk) { wk = k; set = new Set(G.map(g => { const i = IX.get(g.s).get(d) ?? -1; return [g.s, i > 0 ? g.tl20[i - 1] : null]; }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 200).map(x => x[0])); }
    UNI.set(d, set); const r = [], q = []; for (const g of G) { if (!set.has(g.s)) continue; const i = IX.get(g.s).get(d); if (i == null) continue; if (g.r63[i] != null) r.push([g.s, g.r63[i]]); if (g.ibd[i] != null) q.push([g.s, g.ibd[i]]); }
    const pr = L => { L.sort((a, b) => a[1] - b[1]); return new Map(L.map((x, k) => [x[0], (k + 1) / L.length * 100])); }; RK.set(d, { m: pr(r), ibd: pr(q) }); SK.set(d, gucluSektor(r, s => SEC.get(s))); } }
/* XU100 panik: o gün kapanışı son 60 işlem gününün en yükseğinin ≥ %20 altında (yalnız geçmiş veri) */
const PNK = new Map(); { const A = C.IDX.map(r => [gun(r.ts), r.close]); A.forEach(([d, c], i) => { let m = 0; for (let q = Math.max(0, i - 60); q <= i; q++) m = Math.max(m, A[q][1]); PNK.set(d, c <= 0.8 * m); }); }
const PANIK = d => !!PNK.get(d);
/* 📐 --hmm (2026-12-12, qtmath #242, kullanıcı "diğer ölçümlerle karıştırmadan ölç"): ayrı çıktı (bot/hmm-olc.json, HMM-OLCUM-TABLO.md, defterde "hmm: ").
   XU100 günlük log getirisine 2 durumlu Gauss HMM (bot/qt.mjs = qtmath fit_gaussian_hmm/hmm_filter) YALNIZ seçim döneminde (≤ SECIM) kurulur,
   sonra parametreler sabit, nedensel süzgeçle her gün P(çalkantı) (yüksek σ durumu) → sınama dönemi tamamen örneklem dışı. */
const HMMOD = process.argv.includes("--hmm"), HMP = new Map(); let HMMP = null;
if (HMMOD) { const { hmmFit, hmmFilter, logRet } = await import("../bot/qt.mjs"); const A = C.IDX.map(r => [gun(r.ts), r.close]).filter(x => x[1] > 0), R = logRet(A.map(x => x[1])), D = A.slice(1).map(x => x[0]);
  const F = hmmFit(R.filter((_, i) => D[i] <= SECIM), 2, 300), hi = F.sd[0] > F.sd[1] ? 0 : 1, P = hmmFilter(R, F.P, F.mu, F.sd); D.forEach((d, i) => HMP.set(d, P[i][hi]));
  HMMP = { P: F.P, mu: F.mu, sd: F.sd, cal: hi }; console.log(`📐 HMM (seçim dönemi): sakin ort ${(F.mu[1 - hi] * 100).toFixed(3)}% σ ${(F.sd[1 - hi] * 100).toFixed(2)}% · çalkantı ort ${(F.mu[hi] * 100).toFixed(3)}% σ ${(F.sd[hi] * 100).toFixed(2)}% · kalış ${(1 / (1 - F.P[1 - hi][1 - hi])).toFixed(0)} / ${(1 / (1 - F.P[hi][hi])).toFixed(0)} gün`); }
const CAL = d => (HMP.get(d) ?? 0) > 0.5;
const yeni = (g, i, f) => f(i) && !f(i - 1), X = (p, q) => p != null && q != null;
const xU = (g, i, A, B) => X(A[i], B[i]) && X(A[i - 1], B[i - 1]) && A[i] > B[i] && A[i - 1] <= B[i - 1];
/* KURALLAR: [ad, grup, f(g, i) → bool, durum mu (durumlar 5 günde bir örneklenir, örtüşme şişmesin)] */
const K = [
  ["Motor AL (yeni)", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A"],
  ["Motor AL güven ≥ 75 (yeni)", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.mc(i) >= 75],
  ["Motor AL dip kurulumu", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.mm(i) === "D"],
  ["Motor AL trend kurulumu", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.mm(i) === "T"],
  ["Motor AL karşı-trend", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.mm(i) === "K"],
  ["Motor AL, kapanış EMA200 altında", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.c[i] < g.e200[i]],
  ["Motor AL, kapanış EMA200 üstünde", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.c[i] > g.e200[i]],
  ["Motor AL dip, EMA200 altında", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.mm(i) === "D" && g.c[i] < g.e200[i]],
  ["Motor AL, RSI ≥ 63 (geç giriş)", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.rsi[i] >= 63],
  /* 2026-12-12 sivriltme (kullanıcı "işe yarayanları daha da sivriltecek"): rejim pencereleri dip alımının yalnız PANİK DİBİNDE (2020) çalıştığını gösterdi → endeks koşulu */
  ["Motor AL dip, XU100 panikte (60 g zirveden ≤ −%20)", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.mm(i) === "D" && PANIK(g.d[i])],
  ["Motor AL dip, XU100 panikte değil", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.mm(i) === "D" && !PANIK(g.d[i])],
  ["60 g zirveden −%25 + RSI < 30 + yeşil, XU100 panikte", "Fiyat", (g, i) => PANIK(g.d[i]) && g.c[i] <= 0.75 * g.hh(60, i) && g.rsi[i - 1] < 30 && g.c[i] > g.o[i] && g.c[i] > g.c[i - 1]],
  ["Motor AL, RSI ≥ 63, EMA200 üstünde", "Motor", (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A" && g.rsi[i] >= 63 && g.c[i] > g.e200[i]],
  ["Motor SAT (yeni)", "Motor", (g, i) => g.mf(i) === "S" && g.mf(i - 1) !== "S"],
  ["Kapanış SMA200 üstünde", "Trend", (g, i) => g.c[i] > g.sma200[i], 1],
  ["Kapanış EMA200 altında", "Trend", (g, i) => g.c[i] < g.e200[i], 1],
  ["EMA200'ün %20+ altında", "Trend", (g, i) => g.c[i] < 0.8 * g.e200[i], 1],
  ["EMA200 yukarı geri kazanım", "Trend", (g, i) => xU(g, i, g.c, g.e200)],
  ["EMA200 aşağı kırılım", "Trend", (g, i) => xU(g, i, g.e200, g.c)],
  ["Altın kesişim (SMA50 > SMA200)", "Trend", (g, i) => xU(g, i, g.sma50, g.sma200)],
  ["Ölüm kesişimi (SMA50 < SMA200)", "Trend", (g, i) => xU(g, i, g.sma200, g.sma50)],
  ["SMA20 yukarı kesişim", "Trend", (g, i) => xU(g, i, g.c, g.sma20)],
  ["SMA50 yukarı kesişim", "Trend", (g, i) => xU(g, i, g.c, g.sma50)],
  ["EMA 8/21 bulutu yeşile döndü", "Trend", (g, i) => xU(g, i, g.e8, g.e21)],
  ["Dizilim: fiyat > EMA21 > EMA50 > EMA200", "Trend", (g, i) => g.c[i] > g.e21[i] && g.e21[i] > g.e50[i] && g.e50[i] > g.e200[i], 1],
  ["RSI14 < 30", "Momentum", (g, i) => g.rsi[i] < 30, 1],
  ["RSI14 30'u yukarı kesti", "Momentum", (g, i) => g.rsi[i] >= 30 && g.rsi[i - 1] < 30],
  ["RSI14 > 70", "Momentum", (g, i) => g.rsi[i] > 70, 1],
  ["RSI2 < 10, SMA200 üstünde (Connors)", "Momentum", (g, i) => g.rsi2[i] < 10 && g.c[i] > g.sma200[i]],
  ["MACD yukarı kesişim", "Momentum", (g, i) => xU(g, i, g.mac, g.sig)],
  ["MACD yukarı kesişim, sıfır altında", "Momentum", (g, i) => xU(g, i, g.mac, g.sig) && g.mac[i] < 0],
  ["Stokastik 20 altında yukarı kesişim", "Momentum", (g, i) => xU(g, i, g.stK, g.stD) && g.stK[i] < 20],
  ["ADX > 25 ve +DI > −DI", "Momentum", (g, i) => g.adx[i] > 25 && g.pdi[i] > g.mdi[i], 1],
  ["3 ay momentum ilk %10", "Momentum", (g, i) => (RK.get(g.d[i])?.m.get(g.s) ?? 0) >= 90, 1],
  ["3 ay momentum son %10", "Momentum", (g, i) => { const r = RK.get(g.d[i])?.m.get(g.s); return r != null && r <= 10; }, 1],
  ["IBD RS ≥ 80", "Momentum", (g, i) => (RK.get(g.d[i])?.ibd.get(g.s) ?? 0) >= 80, 1],
  ["Bollinger alt bant altı kapanış", "Bant", (g, i) => g.c[i] < g.bbL[i] && !(g.c[i - 1] < g.bbL[i - 1])],
  ["Bollinger üst bant üstü kapanış", "Bant", (g, i) => g.c[i] > g.bbU[i] && !(g.c[i - 1] > g.bbU[i - 1])],
  ["TTM sıkışma çözüldü, momentum yukarı", "Bant", (g, i) => g.sqz[i - 1] && !g.sqz[i] && g.c[i] > g.sma20[i] && g.mac[i] > g.mac[i - 1]],
  ["Supertrend (10,3) yukarı döndü", "Bant", (g, i) => g.st[i] === 1 && g.st[i - 1] === -1],
  ["Supertrend aşağı döndü", "Bant", (g, i) => g.st[i] === -1 && g.st[i - 1] === 1],
  ["SMA50'den ≥ 5 ATR uzak (aşırı uzama)", "Bant", (g, i) => g.atr[i] > 0 && (g.c[i] - g.sma50[i]) / g.atr[i] >= 5, 1],
  ["52 hafta zirve kırılımı", "Fiyat", (g, i) => i > 252 && g.c[i] > g.hh(252, i) && !(g.c[i - 1] > g.hh(252, i - 1))],
  ["52 hafta zirvesine %5 yakın", "Fiyat", (g, i) => i > 252 && g.c[i] >= 0.95 * g.hh(252, i), 1],
  ["52 hafta dibine %5 yakın", "Fiyat", (g, i) => i > 252 && g.c[i] <= 1.05 * g.lo(252, i), 1],
  ["20 gün kırılımı (Donchian)", "Fiyat", (g, i) => g.c[i] > g.hh(20, i) && !(g.c[i - 1] > g.hh(20, i - 1))],
  ["Hacim ≥ 2× ve yeşil gün", "Fiyat", (g, i) => g.v[i] >= 2 * g.v20[i - 1] && g.c[i] > g.o[i] && g.c[i] > g.c[i - 1]],
  ["OBV 20 gün zirvesi, fiyat zirvede değil", "Fiyat", (g, i) => { let m = -Infinity; for (let q = i - 20; q < i; q++) m = Math.max(m, g.obv[q]); return g.obv[i] > m && g.c[i] < g.hh(20, i) * 0.97; }],
  ["Boşluk yukarı ≥ %2", "Fiyat", (g, i) => g.o[i] >= g.c[i - 1] * 1.02 && g.o[i] !== g.c[i - 1]],
  ["Boşluk aşağı ≤ −%2, yeşil kapanış", "Fiyat", (g, i) => g.o[i] <= g.c[i - 1] * 0.98 && g.c[i] > g.o[i]],
  ["60 g zirveden −%25, RSI < 30, yeşil dönüş", "Fiyat", (g, i) => g.c[i] <= 0.75 * g.hh(60, i) && g.rsi[i - 1] < 30 && g.c[i] > g.o[i] && g.c[i] > g.c[i - 1]],
  ["Güçlü kapanış (+%3, aralığın üst %10'u)", "Fiyat", (g, i) => g.c[i] >= g.c[i - 1] * 1.03 && g.h[i] > g.l[i] && (g.c[i] - g.l[i]) / (g.h[i] - g.l[i]) >= 0.9],
  ["Trendde 3 gün düşüş (SMA50 üstü)", "Fiyat", (g, i) => g.c[i] > g.sma50[i] && g.c[i] < g.c[i - 1] && g.c[i - 1] < g.c[i - 2] && g.c[i - 2] < g.c[i - 3]],
  ["Kırılım → retest onayı", "Kurulum", (g, i) => g.kir[i] === "ONAY"],
  ["Kırılım günü (hacimli)", "Kurulum", (g, i) => g.kir[i] === "KIRILIM"],
  ["Başarısız kırılım", "Kurulum", (g, i) => g.kir[i] === "BASARISIZ"],
  ["200 HMA yukarı geri kazanım", "Kurulum", (g, i) => xU(g, i, g.c, g.hma)],
  ["Kapanış 200 HMA altında", "Kurulum", (g, i) => g.hma[i] != null && g.c[i] < g.hma[i], 1],
  ["UT Bot AL (1, 10, HA)", "Kurulum", (g, i) => g.ut[i]],
  ["HA yeşile döndü + MACD yukarı", "Kurulum", (g, i) => g.ha[i].c > g.ha[i].o && g.ha[i - 1].c <= g.ha[i - 1].o && (xU(g, i, g.mac, g.sig) || xU(g, i - 1, g.mac, g.sig))],
];
/* 🧪 #309 ÖLÇÜM PAKETİ (2026-12-15, kullanıcı "Hepsini kur"): tanımlar sonuç görülmeden sabitlendi. Yalnız varsayılan (GENIS) koşuda. */
const AD309 = new Set(), y309 = (ad, f, durum) => { AD309.add(ad); K.push([ad, "309", f, durum]); }, yAL = (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A", trAL = (g, i) => yAL(g, i) && g.mm(i) === "T", yak = (g, i) => i > 252 && g.c[i] >= 0.95 * g.hh(252, i);
const onay3 = (g, i) => [0, 1, 2].some(k => g.kir[i - k] === "ONAY"), dizi = (g, i) => g.c[i] > g.e21[i] && g.e21[i] > g.e50[i] && g.e50[i] > g.e200[i], sekOk = (g, i) => !!SEC.get(g.s) && !!SK.get(g.d[i])?.has(SEC.get(g.s)), SADEK = ["Motor AL trend (karşılaştırma)", "Motor AL dip (karşılaştırma)"];
if (!["--hmm", "--trend", "--olay"].some(x => process.argv.includes(x))) {
  y309("Motor AL trend (karşılaştırma)", trAL); y309("Motor AL dip (karşılaştırma)", (g, i) => yAL(g, i) && g.mm(i) === "D");
  y309("VCP kırılımı", (g, i) => vcp(g, i)); y309("VCP kırılımı + 52H ≥ %95", (g, i) => yak(g, i) && vcp(g, i));
  y309("3 ayın en güçlü 3 sektöründe", sekOk, 1); y309("Motor AL trend + güçlü sektör", (g, i) => trAL(g, i) && sekOk(g, i)); y309("Motor AL trend, sektörü bilinen ama zayıf", (g, i) => trAL(g, i) && !!SEC.get(g.s) && !sekOk(g, i));
  y309("Motor AL trend, sade (52H ≥ %95 ya da retest onayı)", (g, i) => trAL(g, i) && (yak(g, i) || onay3(g, i))); y309("Motor AL trend, sade dışı", (g, i) => trAL(g, i) && !(yak(g, i) || onay3(g, i)));
  y309("Tek momentum AL (dizilim + RSI 50'yi yukarı kesti)", (g, i) => dizi(g, i) && g.rsi[i] >= 50 && g.rsi[i - 1] < 50);
  y309("Motor AL + son 5 günde satılan boşluk / açılan kilit", (g, i) => yAL(g, i) && vetoVar(g.a.slice(Math.max(0, i - 7), i + 1)));
  const sok = (g, i) => sokVar(g.a.slice(Math.max(0, i - 60), i + 1));   /* 💥 hacimli sert düşüş, ön kayıt tools/DENEY-ON-KAYIT-2026-12-17.md */
  y309("Hacimli sert düşüş sonrası 10 gün", sok, 1); y309("Motor AL trend + hacimli sert düşüş", (g, i) => trAL(g, i) && sok(g, i)); y309("Motor AL trend, hacimli sert düşüş yok", (g, i) => trAL(g, i) && !sok(g, i)); y309("Motor AL dip + hacimli sert düşüş", (g, i) => yAL(g, i) && g.mm(i) === "D" && sok(g, i)); }
/* 📉 --trend (2026-12-12 #248, denetim aksiyonu 6, Paket 3 eksiği): ALÇALAN TREND ÇİZGİSİ KIRILIMI. Ayrı çıktı (bot/trend-olc.json, TREND-OLCUM-TABLO.md, defterde "trend: ").
   Çizgi: kırılım gününden önce onaylanmış (±5 gün) son iki tepe, ikincisi daha alçak, aralarında ≥ 10 gün, ilki ≤ 150 gün önce. Kırılım: kapanış çizgiyi aşağıdan yukarı keser. */
const TRMOD = process.argv.includes("--trend");
function trendL(g, i) { if (!g.ph) { g.ph = []; for (let p = 5; p < g.n - 5; p++) { let ok = true; for (let q = p - 5; q <= p + 5 && ok; q++) if (q !== p && g.h[q] >= g.h[p]) ok = false; if (ok) g.ph.push(p); } }
  let k = -1; for (let t = g.ph.length - 1; t >= 0; t--) if (g.ph[t] + 5 <= i) { k = t; break; } if (k < 1) return null;
  const p2 = g.ph[k], p1 = g.ph[k - 1]; if (i - p1 > 150 || p2 - p1 < 10 || !(g.h[p2] < g.h[p1])) return null; return g.h[p1] + (g.h[p2] - g.h[p1]) * (i - p1) / (p2 - p1); }
const trK = (g, i) => { if (i < 30) return false; const L = trendL(g, i), L1 = trendL(g, i - 1); return L != null && L1 != null && g.c[i] > L && g.c[i - 1] <= L1; };
const v20 = (g, i) => { let s = 0; for (let q = i - 20; q < i; q++) s += g.v[q]; return s / 20; };
/* 📰 --olay (2026-12-13 #255, ABD evx pead + hold Stage-2): olay boşluğu ve orta vade trend. Ayrı çıktı (bot/olay-olc.json, OLAY-OLCUM-TABLO.md, defterde "olay2: ") */
const OLMOD = process.argv.includes("--olay"), bos = (g, i) => i > 21 && g.o[i] >= g.c[i - 1] * 1.04 && g.v[i] >= 3 * v20(g, i);
const st2 = (g, i) => { if (!g.sma150) g.sma150 = sma(g.c, 150); const a = g.sma50[i], b = g.sma150[i], c = g.sma200[i], c0 = g.sma200[i - 20]; return a != null && b != null && c != null && c0 != null && g.c[i] > a && a > b && b > c && c > c0; };
if (OLMOD) K.splice(0, K.length,
  ["Olay boşluğu ≥ %4 + hacim ≥ 3×", "Olay", (g, i) => bos(g, i)],
  ["↳ gün yükselişle kapandı", "Olay", (g, i) => bos(g, i) && g.c[i] > g.o[i]],
  ["↳ gün düşüşle kapandı (boşluk satıldı)", "Olay", (g, i) => bos(g, i) && g.c[i] < g.o[i]],
  ["↳ SMA200 üstünde", "Olay", (g, i) => bos(g, i) && g.sma200[i] != null && g.c[i] > g.sma200[i]],
  ["Stage-2 trend (fiyat > SMA50 > SMA150 > SMA200, SMA200 yükseliyor)", "Orta vade", (g, i) => st2(g, i), true],
  ["Stage-2 trende yeni giriş", "Orta vade", (g, i) => st2(g, i) && !st2(g, i - 1)]);
if (TRMOD) K.splice(0, K.length,
  ["Alçalan trend çizgisi kırılımı", "Trend", (g, i) => trK(g, i)],
  ["↳ hacim ≥ 1,5 × 20g ort.", "Trend", (g, i) => trK(g, i) && g.v[i] >= 1.5 * v20(g, i)],
  ["↳ kapanış SMA200 üstünde", "Trend", (g, i) => trK(g, i) && g.sma200[i] != null && g.c[i] > g.sma200[i]],
  ["↳ kapanış SMA200 altında", "Trend", (g, i) => trK(g, i) && g.sma200[i] != null && g.c[i] < g.sma200[i]],
  ["↳ motor AL aynı gün", "Trend", (g, i) => trK(g, i) && g.mf(i) === "A"],
  ["↳ RSI ≥ 55 (güçlü kırılım)", "Trend", (g, i) => trK(g, i) && g.rsi[i] >= 55]);
if (HMMOD) { const yA = (g, i) => g.mf(i) === "A" && g.mf(i - 1) !== "A"; K.splice(0, K.length,
  ["Motor AL (karşılaştırma)", "HMM", (g, i) => yA(g, i)],
  ["Motor AL, XU100 HMM sakin", "HMM", (g, i) => yA(g, i) && !CAL(g.d[i])],
  ["Motor AL, XU100 HMM çalkantı", "HMM", (g, i) => yA(g, i) && CAL(g.d[i])],
  ["Motor AL trend, HMM sakin", "HMM", (g, i) => yA(g, i) && g.mm(i) === "T" && !CAL(g.d[i])],
  ["Motor AL trend, HMM çalkantı", "HMM", (g, i) => yA(g, i) && g.mm(i) === "T" && CAL(g.d[i])],
  ["Motor dip AL, HMM sakin", "HMM", (g, i) => yA(g, i) && g.mm(i) === "D" && !CAL(g.d[i])],
  ["Motor dip AL, HMM çalkantı", "HMM", (g, i) => yA(g, i) && g.mm(i) === "D" && CAL(g.d[i])],
  ["Motor AL RSI ≥ 63, HMM sakin", "HMM", (g, i) => yA(g, i) && g.rsi[i] >= 63 && !CAL(g.d[i])],
  ["Motor AL RSI ≥ 63, HMM çalkantı", "HMM", (g, i) => yA(g, i) && g.rsi[i] >= 63 && CAL(g.d[i])],
  ["HMM çalkantıdan sakine geçti (5 gün içinde), motor AL", "HMM", (g, i) => yA(g, i) && !CAL(g.d[i]) && [1, 2, 3, 4, 5].some(k => g.d[i - k] && CAL(g.d[i - k]))]); }
/* her (hisse, gün): evrende mi + vade getirileri; kurallar burada değerlendirilir */
const fz = (g, i, h) => { const k = i + h; if (k >= g.n || g.d[k] > SON) return null; if (g.badC[k] - g.badC[Math.max(0, i - 60)] > 0) return null; const x0 = XM.get(g.d[i]), x1 = XM.get(g.d[k]); return x0 && x1 ? (g.c[k] / g.c[i] - x1 / x0) * 100 - COST : null; };
const yil = d => d.slice(0, 4), BAZ = {}, EV = K.map(() => []), HAVUZ = {};
for (const g of G) for (let i = 261; i < g.n; i++) { const d = g.d[i]; if (d < "2017-01-01" || d > SON || !UNI.get(d)?.has(g.s)) continue; const x = H.map(h => fz(g, i, h)); if (x[0] == null) continue;
  const y = yil(d); (BAZ[y] ||= H.map(() => [0, 0])); x.forEach((v, k) => { if (v != null) { BAZ[y][k][0] += v; BAZ[y][k][1]++; } }); (HAVUZ[y] ||= []).push(x);
  K.forEach(([, , f, durum], q) => { if (durum && (i % 5)) return; let ok = false; try { ok = !!f(g, i); } catch {} if (ok) EV[q].push({ s: g.s, d, i, x }); }); }
const baz = (y, k) => BAZ[y] && BAZ[y][k][1] ? BAZ[y][k][0] / BAZ[y][k][1] : 0, ort = v => v.length ? v.reduce((p, q) => p + q, 0) / v.length : null;
const farkOf = (L, k) => { const v = L.filter(e => e.x[k] != null).map(e => e.x[k] - baz(yil(e.d), k)); return { f: ort(v), n: v.length }; };
const VAR = {}; for (const [y, P] of Object.entries(HAVUZ)) VAR[y] = H.map((_, k) => { const v = P.map(x => x[k]).filter(x => x != null), m = ort(v); return v.reduce((p, q) => p + (q - m) ** 2, 0) / v.length; });
const Phi = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
function plasebo(L, k) { const T = L.filter(e => e.d > SECIM && e.x[k] != null); if (T.length < 20) return null; const byY = {}; for (const e of T) byY[yil(e.d)] = (byY[yil(e.d)] || 0) + 1; const N = T.length, ev = ort(T.map(e => e.x[k]));
  let mu = 0, va = 0; for (const [y, c] of Object.entries(byY)) { mu += c * baz(y, k); va += c * VAR[y][k]; } mu /= N; const se = Math.sqrt(va) / N; return +(Phi((ev - mu) / se) * 100).toFixed(1); }
const SON_ = [], { kumeBoot } = await import("../bot/kapi.mjs"), DI = new Map(XD.map((d, i) => [d, i])), TOHUM = 20261213;   /* 🎲 #255: sınama olayları tarih bloğu (ufuk uzunluğu) kümeli bootstrap; eski 'plasebo' bağımsızlık varsayar, ayrı sütun olarak kalır */
for (const [q, [ad, grup]] of K.entries()) { const L = EV[q], row = { ad, grup, n: L.length, v: [] };
  for (let k = 0; k < H.length; k++) { const S = farkOf(L.filter(e => e.d <= SECIM), k), T = farkOf(L.filter(e => e.d > SECIM), k), Y = {}; for (const e of L) if (e.x[k] != null) (Y[yil(e.d)] ||= []).push(e.x[k] - baz(yil(e.d), k));
    const yv = Object.values(Y).filter(v => v.length >= 30).map(ort), pos = yv.length ? yv.filter(x => x > 0).length / yv.length : 0, pl = plasebo(L, k), TS = L.filter(e => e.d > SECIM && e.x[k] != null && DI.has(e.d)), kb = kumeBoot(TS.map(e => e.x[k] - baz(yil(e.d), k)), TS.map(e => Math.floor(DI.get(e.d) / H[k])), { tohum: TOHUM });
    const karar = S.f == null || T.f == null || T.n < 20 ? "az" : S.f > 0 && T.f > 0 ? (pos >= 0.7 && pl >= 95 ? "✓" : "≈") : S.f < 0 && T.f < 0 ? (pos <= 0.3 && pl != null && pl <= 5 ? "✓ kaçın" : "≈ kaçın") : "✗";
    row.v.push({ h: HN[k], sec: S, sin: T, yil: Object.fromEntries(Object.entries(Y).map(([y, v]) => [y, { f: +ort(v).toFixed(2), n: v.length }])), pos: +(pos * 100).toFixed(0), pl, kume: kb && kb.pct, kumeN: kb && kb.kume, karar, karar2: karar === "✓" && !(kb && kb.pct >= 95) ? "≈ (küme)" : karar === "✓ kaçın" && !(kb && kb.pct <= 5) ? "≈ kaçın (küme)" : karar }); }
  SON_.push(row); }
/* REJİM PENCERELERİ: XU100'den otomatik (2018 tepe → dip, 2018 dip sonrası 60 iş günü, 2020 dip sonrası 60 iş günü, 2022 boğası) */
const xi = d => XD.indexOf(d), xmin = (a, b) => XD.filter(d => d >= a && d <= b).reduce((m, d) => XM.get(d) < XM.get(m) ? d : m), xmax = (a, b) => XD.filter(d => d >= a && d <= b).reduce((m, d) => XM.get(d) > XM.get(m) ? d : m);
const T18 = xmax("2018-01-01", "2018-04-30"), D18 = xmin("2018-05-01", "2018-12-31"), D20 = xmin("2020-01-01", "2020-06-30");
const PEN = [["2018 ayı (tepe → dip)", T18, D18], ["2018 dip sonrası dönüş", XD[xi(D18) - 10], XD[xi(D18) + 60]], ["2020 dip sonrası dönüş", XD[xi(D20) - 10], XD[xi(D20) + 60]], ["2022 boğası", "2022-01-03", "2022-12-30"]];
const PSON = PEN.map(([ad, a, b]) => { const B = H.map((_, k) => { let t = 0, m = 0; for (const g of G) for (let i = 261; i < g.n; i++) { const d = g.d[i]; if (d < a || d > b || !UNI.get(d)?.has(g.s)) continue; const v = fz(g, i, H[k]); if (v != null) { t += v; m++; } } return m ? t / m : 0; });
  const R = K.map(([kad], q) => ({ ad: kad, v: [2, 3].map(k => { const v = EV[q].filter(e => e.d >= a && e.d <= b && e.x[k] != null).map(e => e.x[k] - B[k]); return { f: ort(v), n: v.length }; }) })).filter(r => r.v[0].n >= 25);
  return { ad, a, b, xu: +((XM.get(b) / XM.get(a) - 1) * 100).toFixed(1), baz: B.map(x => +x.toFixed(2)), R }; });
/* EN HIZLI DÖNENLER: dipten 60 iş günü sonra XU100'e göre en çok kazanan %10 · 2022'nin en iyi %10'u → hangi kural dipte/yıl başında daha sık yanıyordu (kaldıraç = kazananlarda görülme / tümünde görülme) */
function kazanan(a, b, w0, w1) { const S = []; for (const g of G) { const ix = IX.get(g.s), i = ix.get(a), j = ix.get(b); if (i == null || j == null || !UNI.get(a)?.has(g.s)) continue; if (g.badC[j] - g.badC[Math.max(0, i - 60)] > 0) continue; S.push({ g, r: (g.c[j] / g.c[i] - XM.get(b) / XM.get(a)) * 100 }); }
  S.sort((p, q) => q.r - p.r); const top = new Set(S.slice(0, Math.ceil(S.length / 10)).map(x => x.g.s)), N = S.length, NT = top.size;
  const L = K.map(([kad, , f, durum]) => { let t = 0, w = 0; for (const { g } of S) { const ix = IX.get(g.s); let hit = false; for (const d of XD.filter(d => d >= w0 && d <= w1)) { const i = ix.get(d); if (i == null || i < 261) continue; try { if (f(g, i)) { hit = true; break; } } catch {} } if (hit) { t++; if (top.has(g.s)) w++; } }
    return { ad: kad, tum: t, kaz: w, kald: t >= 8 && NT ? +((w / NT) / (t / N)).toFixed(2) : null }; }).filter(x => x.kald != null).sort((p, q) => q.kald - p.kald);
  return { N, NT, ort: +(S.slice(0, NT).reduce((p, q) => p + q.r, 0) / NT).toFixed(1), L }; }
const HZ = [["2018 dibinden 60 gün en hızlı dönenler", D18, XD[xi(D18) + 60], XD[xi(D18) - 15], XD[xi(D18) + 5]], ["2020 dibinden 60 gün en hızlı dönenler", D20, XD[xi(D20) + 60], XD[xi(D20) - 15], XD[xi(D20) + 5]], ["2022'nin en iyi %10'u", "2022-01-03", "2022-12-30", "2021-12-01", "2022-01-31"]].map(([ad, a, b, w0, w1]) => ({ ad, a, b, ...kazanan(a, b, w0, w1) }));
/* ÇIKTI */
const f2 = x => x == null ? "  -  " : (x >= 0 ? "+" : "") + x.toFixed(2), tr = x => f2(x).replace(".", ",").replace("-", "−");
console.log(`🔭 ${G.length} hisse · ${XD[0]} → ${SON} (sonrası kapalı) · evren haftalık TL hacmi ilk 200 · seçim ≤ ${SECIM} · sınama sonrası · fark = olay − aynı yıl rastgele gün (XU100'e göre, %0,2 maliyet)`);
for (let k = 0; k < H.length; k++) { console.log(`\n── ${HN[k]} · en iyi (sınama farkına göre)`); const R = SON_.map(r => ({ r, v: r.v[k] })).filter(x => x.v.karar !== "az").sort((a, b) => b.v.sin.f - a.v.sin.f);
  for (const { r, v } of [...R.slice(0, 12), ...R.slice(-6)]) console.log(`${r.ad.padEnd(42)} seçim ${f2(v.sec.f)} (${v.sec.n})  sınama ${f2(v.sin.f)} (${v.sin.n})  yıl+ %${v.pos}  plasebo ${v.pl ?? "-"}  küme ${v.kume ?? "-"} (${v.kumeN ?? 0})  ${v.karar}${v.karar2 !== v.karar ? " → " + v.karar2 : ""}`); }
for (const p of PSON) { console.log(`\n── ${p.ad} ${p.a} → ${p.b} · XU100 %${p.xu} · rastgele gün 20g ${f2(p.baz[2])} 60g ${f2(p.baz[3])}`); const R = p.R.filter(r => r.v[0].f != null).sort((a, b) => b.v[0].f - a.v[0].f);
  for (const r of [...R.slice(0, 8), ...R.slice(-4)]) console.log(`${r.ad.padEnd(42)} 20g ${f2(r.v[0].f)} (${r.v[0].n})  60g ${f2(r.v[1].f)} (${r.v[1].n})`); }
for (const z of HZ) { console.log(`\n── ${z.ad} (${z.a} → ${z.b}) · ${z.N} hisse, en iyi ${z.NT} ort. XU100'e göre +%${z.ort}`); for (const r of [...z.L.slice(0, 8), ...z.L.slice(-4)]) console.log(`${r.ad.padEnd(42)} kaldıraç ${r.kald}  (kazananlarda ${r.kaz}/${z.NT}, tümünde ${r.tum}/${z.N})`); }
/* 🧪 #309: paket tablosu (tüm vadeler) · batma sınırı · ertesi açılış girişi · sinyal ömrü */
if (AD309.size) { const R9 = SON_.filter(r => AD309.has(r.ad)); console.log("\n══ #309 ÖLÇÜM PAKETİ (fark % · seçim / sınama · yıl+ · küme yüzdeliği · karar)");
  for (const r of R9) { console.log(`${r.ad} (n ${r.n})`); for (const v of r.v) console.log(`    ${v.h.padEnd(4)} ${f2(v.sec.f)} / ${f2(v.sin.f)}  yıl+ %${v.pos}  plasebo ${v.pl ?? "-"}  küme ${v.kume ?? "-"}  ${v.karar2}`); }
  const GM = new Map(G.map(g => [g.s, g])), ad_ = x => K.findIndex(k => k[0] === x), BK = [...SADEK, "Motor AL, RSI ≥ 63 (geç giriş)", "52 hafta zirve kırılımı", "VCP kırılımı"].filter(x => ad_(x) >= 0);
  console.log("\n── Hayatta kalma sınırı: olayların yüzde kaçı borsadan çıkıp %100 kaybetseydi fark sıfırlanırdı (evrende çıkan hisse yok, gerçek oran bilinmiyor)");
  for (const a of BK) { const L = EV[ad_(a)]; console.log(`${a.padEnd(42)} ` + [2, 3].map(k => { const f = farkOf(L, k).f; return `${HN[k]} fark ${f2(f)} → ${f > 0 ? "%" + (f / (100 + f) * 100).toFixed(2) : "zaten ≤ 0"}`; }).join(" · ")); }
  console.log("\n── Giriş anı: kapanış ↔ ertesi açılış (aynı olay, aynı çıkış kapanışı; açılış yalnız tavan dışı)");
  for (const a of BK) { const L = EV[ad_(a)], S = [2, 3].map(k => { const v = []; let tv = 0; for (const e of L) { const g = GM.get(e.s), n = e.i + 1; if (e.x[k] == null || !(g.o[n] > 0)) continue; if (g.o[n] / g.c[e.i] - 1 >= 0.095) { tv++; continue; } v.push((g.c[e.i + H[k]] / g.o[n] - g.c[e.i + H[k]] / g.c[e.i]) * 100); } return `${HN[k]} açılış girişi ${f2(ort(v))} puan (n ${v.length}, tavan açılış ${tv})`; }); console.log(`${a.padEnd(42)} ` + S.join(" · ")); }
  const OH = [1, 2, 3, 5, 8, 10, 15, 20, 30, 40, 60], TB = {}; for (const g of G) for (let i = 261 + (g.s.charCodeAt(0) % 5); i < g.n; i += 5) { const d = g.d[i]; if (d < "2017-01-01" || d > SON || !UNI.get(d)?.has(g.s)) continue; OH.forEach((h, k) => { const v = fz(g, i, h); if (v != null) { const z = ((TB[yil(d)] ||= OH.map(() => [0, 0]))[k]); z[0] += v; z[1]++; } }); }
  console.log("\n── Sinyal ömrü: gün gün fark (aynı yıl rastgele güne göre, seçim / sınama)");
  for (const a of BK) { const L = EV[ad_(a)], s = OH.map((h, k) => { const o = [[], []]; for (const e of L) { const v = fz(GM.get(e.s), e.i, h), b = TB[yil(e.d)]?.[k]; if (v != null && b?.[1]) o[e.d <= SECIM ? 0 : 1].push(v - b[0] / b[1]); } return `${h}g ${f2(ort(o[0]))}/${f2(ort(o[1]))}`; }); console.log(`${a}\n    ` + s.join(" · ")); } }
/* 📐 --hmm: endeksin kendisi duruma göre (Eagle Trader savunma kararı buna dayanır): XU100 sonraki 20/60 gün getirisi, seçim / sınama */
const XUH = HMMOD ? [0, 1].map(c => { const o = { durum: c ? "çalkantı" : "sakin" }; for (const [ad, f] of [["secim", d => d <= SECIM], ["sinama", d => d > SECIM && d <= SON]]) { const v20 = [], v60 = [];
    XD.forEach((d, i) => { if (!f(d) || !HMP.has(d) || CAL(d) !== !!c) return; if (XD[i + 20] && XD[i + 20] <= SON) v20.push((XM.get(XD[i + 20]) / XM.get(d) - 1) * 100); if (XD[i + 60] && XD[i + 60] <= SON) v60.push((XM.get(XD[i + 60]) / XM.get(d) - 1) * 100); });
    o[ad] = { gun: v20.length, g20: ort(v20), g60: ort(v60) }; } return o; }) : null;
if (XUH) { console.log("\n── XU100 sonraki getiri, HMM durumuna göre (gün sayısı)"); for (const o of XUH) console.log(`${o.durum.padEnd(9)} seçim 20g ${f2(o.secim.g20)} 60g ${f2(o.secim.g60)} (${o.secim.gun}) · sınama 20g ${f2(o.sinama.g20)} 60g ${f2(o.sinama.g60)} (${o.sinama.gun})`); }
const OUTJ = HMMOD ? "../bot/hmm-olc.json" : OLMOD ? "../bot/olay-olc.json" : TRMOD ? "../bot/trend-olc.json" : "../bot/genis-olc.json", OUTT = HMMOD ? "../arsiv/olcum/HMM-OLCUM-TABLO.md" : OLMOD ? "../arsiv/olcum/OLAY-OLCUM-TABLO.md" : TRMOD ? "../arsiv/olcum/TREND-OLCUM-TABLO.md" : "../arsiv/olcum/GENIS-OLCUM-TABLO.md", ONEK = HMMOD ? "hmm: " : OLMOD ? "olay2: " : TRMOD ? "trend: " : "genis: ";
if (YAZ) writeFileSync(new URL(OUTJ, import.meta.url), JSON.stringify({ hmm: HMMP, xu: XUH, tarih: new Date().toISOString().slice(0, 10), pencere: [XD[0], SON], secim: SECIM, kume: { yontem: "sınama olayları, ufuk uzunluğunda tarih bloğu kümeli bootstrap (aynı blok = aynı piyasa dönemi, örtüşen ufuklar tek küme)", tohum: TOHUM, B: 1000, not: "plasebo sütunu bağımsızlık varsayar; karar2 küme ≥ %95 şartı ekler" }, hayattaKalma: "evren bugünkü sembol havuzundan, borsadan çıkanlar yok", kural: SON_, rejim: PSON.map(p => ({ ...p, R: p.R.map(r => ({ ad: r.ad, f20: r.v[0].f == null ? null : +r.v[0].f.toFixed(2), n20: r.v[0].n, f60: r.v[1].f == null ? null : +r.v[1].f.toFixed(2), n60: r.v[1].n })) })), hizli: HZ }, null, 1));
/* --yaz: tam tablo (elle aktarım hatası olmasın diye ölçüm dosyasından üretilir) → GENIS-OLCUM-TABLO.md */
if (YAZ) { const tt = x => x == null ? "-" : tr(x), L = [`# ${HMMOD ? "HMM rejim ölçümü" : TRMOD ? "Alçalan trend çizgisi kırılımı ölçümü" : "Geniş ölçüm"} tam tablo (otomatik, tools/genis-olc.mjs${HMMOD ? " --hmm" : TRMOD ? " --trend" : ""} · ${new Date().toISOString().slice(0, 10)})`, "",
    `${G.length} hisse · ${XD[0]} → ${SON} (sonrası kapalı) · evren her hafta TL hacmiyle ilk 200 · fark = olay − aynı yıl rastgele gün (XU100'e göre, %0,2 maliyet, puan) · seçim ≤ ${SECIM}, sınama sonrası.`,
    "Karar: ✓ seçim ve sınama +, yılların ≥ %70'i +, plasebo ≥ %95 · ✓ kaçın tersi · ≈ iki dönem aynı yön, şart eksik · ✗ dönemler ters.", ""];
  for (let k = 0; k < H.length; k++) { L.push(`## ${HN[k]}`, "", "| Kural | Seçim | Sınama | Yıl + | Plasebo (bağımsız) | Küme bootstrap (blok) | Karar | Kümeli karar |", "|---|---|---|---|---|---|---|---|");
    for (const r of SON_.map(r => ({ r, v: r.v[k] })).filter(x => x.v.karar !== "az").sort((a, b) => b.v.sin.f - a.v.sin.f)) L.push(`| ${r.r.ad} | ${tt(r.v.sec.f)} (${r.v.sec.n}) | ${tt(r.v.sin.f)} (${r.v.sin.n}) | %${r.v.pos} | ${r.v.pl == null ? "-" : "%" + Math.round(r.v.pl)} | ${r.v.kume == null ? "-" : "%" + Math.round(r.v.kume) + " (" + r.v.kumeN + ")"} | ${r.v.karar} | ${r.v.karar2 || r.v.karar} |`); L.push(""); }
  for (const p of PSON) { L.push(`## ${p.ad} (${p.a} → ${p.b}, XU100 %${String(p.xu).replace(".", ",")})`, "", "| Kural | 20g fark (n) | 60g fark |", "|---|---|---|");
    for (const r of p.R.filter(r => r.v[0].f != null && r.v[0].n >= 25).sort((a, b) => b.v[0].f - a.v[0].f)) L.push(`| ${r.ad} | ${tt(r.v[0].f)} (${r.v[0].n}) | ${tt(r.v[1].f)} |`); L.push(""); }
  for (const z of HZ) { L.push(`## ${z.ad} (${z.a} → ${z.b}; ${z.N} hisse, en iyi ${z.NT} XU100'e göre ort. +%${String(z.ort).replace(".", ",")})`, "", "Kaldıraç = kazananlarda görülme oranı / tümünde görülme oranı. Kazanan sayısı küçük: yalnız ipucu.", "", "| Kural | Kaldıraç | Kazananlarda | Tümünde |", "|---|---|---|---|");
    for (const r of z.L) L.push(`| ${r.ad} | ${String(r.kald).replace(".", ",")} | ${r.kaz}/${z.NT} | ${r.tum}/${z.N} |`); L.push(""); }
  writeFileSync(new URL(OUTT, import.meta.url), L.join("\n")); console.log("→ " + OUTT.slice(3) + " + " + OUTJ.slice(3)); }
/* --kaydet: kural sayımı eksik kalmasın (çoklu deneme) → her kural tek satır, dört vadenin kararı */
if (process.argv.includes("--kaydet")) { const f = new URL("../bot/kural-defteri.json", import.meta.url), D = JSON.parse(readFileSync(f, "utf8")), T = new Date().toISOString().slice(0, 10);
  for (const r of SON_) D.kurallar.push({ ad: ONEK + r.ad, kaynak: "tools/genis-olc.mjs", tarih: T, pencere: `${XD[0]}→${SON} (seçim ≤ ${SECIM})`, n: r.n, sonuc: r.v.map(v => `${v.h} ${v.karar} (${v.sec.f == null ? "-" : v.sec.f.toFixed(2)}/${v.sin.f == null ? "-" : v.sin.f.toFixed(2)})`).join(" · ") });
  writeFileSync(f, JSON.stringify(D, null, 1)); console.log("→ bot/kural-defteri.json'a " + SON_.length + " satır"); }
