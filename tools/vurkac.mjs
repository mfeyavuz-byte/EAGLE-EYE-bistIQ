// ⚡ VUR-KAÇ FİKİRLERİ ÖLÇÜMÜ (2026-12-11 kullanıcı "Eagle Trader ile vur-kaç konusunda fikirler bul", #199) · salt ölçüm, canlıya dokunmaz
// node tools/vurkac.mjs  → simülatör önbelleği (~/.cache/eagle-sim.json: 2 yıl günlük + saatlik) üzerinde 7 kısa vadeli fikir
// Her fikir: işlem başı ort. getiri (kayma %0,10 gidiş-dönüş düşülmüş), isabet, 3 dönem yönü, faiz engeli (gece tutulursa %39/yıl), PLASEBO:
// aynı işlem tipi (aynı saatlerde gir-çık) aynı evrende rastgele günlerde → fikrin ortalaması rastgelelerin yüzde kaçından iyi.
// Kenar ancak: net > faiz engeli · 3 dönem aynı yön (✓✓✓) · plasebo %95 üstü.
import { readFileSync, writeFileSync } from "node:fs";
const C = JSON.parse(readFileSync(process.env.HOME + "/.cache/eagle-sim.json", "utf8")), D = C.D, HR = C.HR;
const KAY = 0.10, FAIZ = 39 / 365, day = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10);
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
// evren: likit (20 g ort. işlem ≥ 20 M₺) + yükseliş eğilimi (kapanış > MA50, MA20 > MA50) — Eagle Trader'ın AL aradığı hisse tipi
const ALLD = [...new Set(Object.values(D).flatMap(a => a.map(b => day(b.ts))))].sort(), T3 = [ALLD[Math.floor(ALLD.length / 3)], ALLD[Math.floor(2 * ALLD.length / 3)]];
const per = d => d < T3[0] ? 0 : d < T3[1] ? 1 : 2;
const H = {}; for (const [s, a] of Object.entries(HR)) { const m = {}; for (const b of a) (m[day(b.ts)] ||= []).push(b); H[s] = m; }
const ideas = { GECE: [], GECE_GUCLU: [], GECE_ZAYIF: [], BOSLUK: [], BOSLUK_3: [], BOSLUK_SIG: [], GUNICI_DIP: [], ILK_SAAT_DONUS: [], ILK_SAAT_KIRILIM: [] };
const pool = { gece: [], gun: [], ogle: [] };   // plasebo havuzları: aynı işlem tipi, aynı evren, tüm uygun günler
for (const [s, a] of Object.entries(D)) {
  for (let i = 60; i < a.length - 1; i++) {
    const b = a[i], p = a[i - 1], n = a[i + 1]; if (!(b.close > 0 && p.close > 0 && b.open > 0 && n.open > 0)) continue;
    const w20 = a.slice(i - 19, i + 1), w50 = a.slice(i - 49, i + 1), ma20 = w20.reduce((x, y) => x + y.close, 0) / 20, ma50 = w50.reduce((x, y) => x + y.close, 0) / 50;
    const tl = w20.reduce((x, y) => x + y.close * (y.volume || 0), 0) / 20; if (tl < 20e6 || !(p.close > ma50 && ma20 > ma50)) continue;   // karar dünkü kapanışla (ileriye bakmaz)
    let atr = 0; for (let k = i - 13; k <= i; k++) atr += Math.max(a[k].high - a[k].low, Math.abs(a[k].high - a[k - 1].close), Math.abs(a[k].low - a[k - 1].close)); atr /= 14;
    const d = day(b.ts), gd = (Date.parse(day(n.ts)) - Date.parse(d)) / 864e5, rg = b.high - b.low, pos = rg > 0 ? (b.close - b.low) / rg : 0.5, dr = (b.close / p.close - 1) * 100;
    const okA = b.open !== p.close, okN = n.open !== b.close;   /* Yahoo kusuru: günlerin ~%25'inde açılış = dünkü kapanış (gerçek açılış değil) → o gün açılışla ölçülmez */
    const gece = okN ? { d, r: (n.open / b.close - 1) * 100 - KAY, f: gd * FAIZ } : null, gun = okA ? { d, r: (b.close / b.open - 1) * 100 - KAY, f: 0 } : null;
    if (gece) pool.gece.push(gece); if (gun) pool.gun.push(gun);
    if (gece) { ideas.GECE.push(gece);
    if (pos >= 0.8 && dr >= 2 && dr < 9.5 && (b.volume || 0) >= 1.5 * w20.reduce((x, y) => x + (y.volume || 0), 0) / 20) ideas.GECE_GUCLU.push(gece);   /* tavan (+%9,5 üstü) kapanış alınamaz → dışarıda */
    if (pos <= 0.2 && dr <= -2) ideas.GECE_ZAYIF.push(gece); }
    const h0 = H[s]?.[d]?.[0]?.open, hOk = h0 > 0 && Math.abs(h0 / b.open - 1) < 0.005;   /* açılış saatlik ilk mumla teyitli (hatalı açılış baskısı değil) */
    if (gun && hOk && b.open <= p.close * 0.98 && b.open > p.close * 0.905) ideas.BOSLUK.push(gun);   /* tabana yakın açılış (−%9,5) dışarıda */
    if (gun && hOk && b.open <= p.close * 0.97 && b.open > p.close * 0.905) ideas.BOSLUK_3.push(gun);
    if (gun && hOk && b.open <= p.close * 0.985 && b.open > p.close * 0.98) ideas.BOSLUK_SIG.push(gun);
    const lim = b.open - 0.5 * atr; if (okA && b.low <= lim && lim > 0) ideas.GUNICI_DIP.push({ d, r: (b.close / lim - 1) * 100 - KAY, f: 0 });
    const hb = H[s]?.[d]; if (hb && hb.length >= 5 && hb[0].open > 0) { const h1 = hb[0], e = h1.close, X = hb.at(-1).close, og = { d, r: (X / e - 1) * 100 - KAY, f: 0 }; pool.ogle.push(og);   /* saatlik fikirler giriş de çıkış da saatlik seriden (günlük kapanış 18:10 seansı, saatlik son mum değil) */
      if (e <= h1.open * 0.985) ideas.ILK_SAAT_DONUS.push(og);
      const j = hb.findIndex((x, k) => k > 0 && x.close > h1.high); if (j > 0 && j < hb.length - 1) ideas.ILK_SAAT_KIRILIM.push({ d, r: (X / hb[j].close - 1) * 100 - KAY, f: 0 }); }
  }
}
const TIP = { GECE: "gece", GECE_GUCLU: "gece", GECE_ZAYIF: "gece", BOSLUK: "gun", BOSLUK_3: "gun", BOSLUK_SIG: "gun", GUNICI_DIP: "gun", ILK_SAAT_DONUS: "ogle", ILK_SAAT_KIRILIM: "ogle" };
const AD = {
  GECE: "Gece primi: kapanışta al, ertesi açılışta sat (yükselen likit hisse)",
  GECE_GUCLU: "Güçlü kapanış: +%2…+%9,5 (tavan hariç), günün tepesine yakın, hacim 1,5× → kapanışta al, açılışta sat",
  GECE_ZAYIF: "Zayıf kapanış tepkisi: −%2 ve altı, günün dibine yakın → kapanışta al, açılışta sat",
  BOSLUK: "Boşluk dolumu: −%2…−%9,5 aşağı açılış (saatlikle teyitli) → açılışta al, kapanışta sat",
  BOSLUK_3: "Boşluk dolumu, sert: −%3…−%9,5 aşağı açılış",
  BOSLUK_SIG: "Boşluk dolumu, sığ (kontrol): −%1,5…−%2 aşağı açılış",
  GUNICI_DIP: "Gün içi dip limiti: açılış − 0,5 ATR'ye limit, dolarsa kapanışta sat",
  ILK_SAAT_DONUS: "İlk saat dönüşü: ilk saatte açılışın %1,5 altı → al, kapanışta sat",
  ILK_SAAT_KIRILIM: "İlk saat kırılımı (ORB): ilk saatin tepesi aşılınca al, kapanışta sat" };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const out = [];
const AS = x => x && Math.abs(x.r) <= 20;   /* |getiri| > %20: BIST günlük tavanı (%10) üstü → bölünme/veri hatası, dışarıda */
for (const k of Object.keys(pool)) pool[k] = pool[k].filter(AS);
for (const [k, L0] of Object.entries(ideas)) {
  const L = L0.filter(AS), P = pool[TIP[k]], n = L.length; if (n < 30) { out.push({ k, n, yok: 1 }); continue; }
  const med = [...L.map(x => x.r - x.f)].sort((a, b) => a - b)[n >> 1], m = mean(L.map(x => x.r)), f = mean(L.map(x => x.f)), net = m - f, win = L.filter(x => x.r > 0).length / n * 100;
  const pd = [0, 1, 2].map(q => mean(L.filter(x => per(x.d) === q).map(x => x.r - x.f))), uc = pd.every(x => x > 0) ? "✓✓✓" : pd.every(x => x < 0) ? "✗✗✗" : pd.map(x => x > 0 ? "✓" : "✗").join("");
  let ge = 0; const R = 1000; for (let t = 0; t < R; t++) { let s = 0; for (let j = 0; j < n; j++) { const x = P[Math.floor(rnd() * P.length)]; s += x.r - x.f; } if (net > s / n) ge++; }
  const plas = ge / R * 100, kenar = net > 0 && uc === "✓✓✓" && plas >= 95;
  out.push({ k, ad: AD[k], n, gun: (n / ALLD.length).toFixed(1), m: +m.toFixed(3), f: +f.toFixed(3), net: +net.toFixed(3), med: +med.toFixed(3), win: +win.toFixed(0), pd: pd.map(x => +x.toFixed(3)), uc, plas, kenar, taban: +mean(P.map(x => x.r - x.f)).toFixed(3) });
}
const fmt = x => (x >= 0 ? "+" : "") + x.toFixed(2).replace(".", ",");
const satir = out.map(o => o.yok ? `| ${o.k} | ${o.n} | yetersiz örnek | | | | | |` : `| ${o.ad} | ${o.n} (${o.gun}/gün) | %${fmt(o.net)} (medyan %${fmt(o.med)}) | %${o.win} | %${fmt(o.taban)} | ${o.uc} | %${o.plas.toFixed(0)} | ${o.kenar ? "**✓ kenar**" : "✗ kenar yok"} |`);
const md = `# Vur-kaç fikirleri · ölçüm ${new Date().toISOString().slice(0, 10)} (\`node tools/vurkac.mjs\`)

Veri: simülatör önbelleği, ${ALLD[0]} → ${ALLD.at(-1)}, ${Object.keys(D).length} hisse. Evren: 20 günlük ortalama işlem ≥ 20 M₺ ve yükseliş eğilimi (dünkü kapanış > MA50, MA20 > MA50).
Net = işlem başı getiri − %0,10 kayma (gidiş-dönüş) − gece tutulduysa faiz (%39/yıl). Taban = aynı işlem tipi rastgele günde. Plasebo = fikrin neti, aynı sayıda rastgele işlemin yüzde kaçından iyi.
Kenar şartı: net > 0 · 3 dönem aynı yönde (✓✓✓) · plasebo ≥ %95.

| Fikir | İşlem | Net/işlem | İsabet | Taban | 3 dönem | Plasebo | Sonuç |
|---|---|---|---|---|---|---|---|
${satir.join("\n")}
`;
writeFileSync(new URL("../arsiv/oneriler/ONERILER-VURKAC.md", import.meta.url), md);
console.log(md); console.log(JSON.stringify(out.map(o => [o.k, o.net, o.uc, o.plas, o.kenar])));
