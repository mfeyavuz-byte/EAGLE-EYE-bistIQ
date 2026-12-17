// 📑 VİOP KURULUM DÖKÜMÜ (#309, 2026-12-15): simülatörün VİOP işlemleri nereden kazanıyor? Yalnız ölçüm; canlı bot içe aktarmaz.
// Plasebo: aynı gün aynı tutma süresi, VİOP listesinden rastgele dayanak, aynı büyüklük (kontrat tutarı). Yüzdelik ≥ 95 değilse seçim şanstan ayrışmıyor.
import { tohum } from "./kapi.mjs";
const top = v => v.reduce((a, b) => a + b, 0), ort = v => v.length ? top(v) / v.length : null;
/* T: işlemler (fut) · sinyal(sym, gün) → giriş sinyali · fiyat(sym, gün) → kapanış · xu(gün) → XU100 · liste(gün) → o gün seçilebilecek dayanaklar */
export function viopDokum(T, { sinyal = () => null, mum = () => null, fiyat, xu, liste, faiz = 0.39, n = 1000, seed = 20261215 }) {
  const L = (T || []).filter(t => t.fut && t.entry > 0 && t.lot > 0).map(t => { const s = sinyal(t.sym, t.open) || {}, not = t.entry * t.lot, g = Math.max(1, (Date.parse(t.close) - Date.parse(t.open)) / 864e5), x0 = xu(t.open), x1 = xu(t.close);
    return { ...t, not, gun: g, kur: s.dip ? "dip" : s.htf === "YUKARI" ? "trend" : s.htf ? "karşı trend" : "?", gec: s.rsi >= 63 || !!s.gec, st2: s.st2, beta: x0 && x1 ? not * (x1 / x0 - 1) : 0, baz: not * faiz * g / 365 }; });
  if (!L.length) return { n: 0 }; const topla = f => { const m = {}; for (const t of L) { const k = f(t); (m[k] ||= []).push(t.pnl); } return Object.entries(m).map(([k, v]) => ({ k, n: v.length, w: v.filter(x => x > 0).length, pnl: Math.round(top(v)) })).sort((a, b) => b.pnl - a.pnl); };
  /* bekçi (2026-12-17): çıkış spotu o günün mum aralığı dışındaysa fiyat bayattır; 0 olmalı */
  const disi = L.filter(t => { const b = t.spot > 0 && mum(t.sym, t.close); return b && (t.spot > b.high * 1.005 || t.spot < b.low * 0.995); }).length;
  const toplam = top(L.map(t => t.pnl)), sira = [...L].sort((a, b) => b.pnl - a.pnl), rnd = tohum(seed), P = [];
  /* plasebo: baz maliyeti gerçek işlemle aynı, yalnız hisse seçimi rastgele */
  const R = L.map(t => { const u = (liste(t.open) || []).map(s => [fiyat(s, t.open), fiyat(s, t.close)]).filter(([a, b]) => a > 0 && b > 0).map(([a, b]) => t.not * (b / a - 1) - t.baz), a = fiyat(t.sym, t.open), b = fiyat(t.sym, t.close); return { u, g: a > 0 && b > 0 ? t.not * (b / a - 1) - t.baz : null }; }).filter(x => x.u.length >= 5 && x.g != null);
  for (let i = 0; i < n && R.length; i++) P.push(top(R.map(x => x.u[Math.floor(rnd() * x.u.length)]))); const g = top(R.map(x => x.g));
  return { n: L.length, disi, toplam: Math.round(toplam), isabet: L.filter(t => t.pnl > 0).length / L.length * 100, gun: ort(L.map(t => t.gun)), beta: Math.round(top(L.map(t => t.beta))), baz: Math.round(top(L.map(t => t.baz))), ilk3: Math.round(top(sira.slice(0, 3).map(t => t.pnl))), kurulum: topla(t => t.kur), gec: topla(t => t.gec ? "RSI ≥ 63" : "RSI < 63"), st2: topla(t => t.st2 ? "Stage-2" : "Stage-2 dışı"), cikis: topla(t => t.reason), hisse: topla(t => t.sym), ay: topla(t => String(t.open).slice(0, 4)),
    plasebo: P.length ? { n: R.length, secim: Math.round(g), medyan: Math.round([...P].sort((a, b) => a - b)[P.length >> 1]), yuzde: +(P.filter(x => x < g).length / P.length * 100).toFixed(1) } : null };
}
const tl = n => (n >= 0 ? "+" : "−") + Math.abs(Math.round(n)).toLocaleString("tr-TR") + "₺", sat = (ad, v, k = 8) => `  ${ad.padEnd(9)} ` + v.slice(0, k).map(x => `${x.k} ${x.w}/${x.n} (${tl(x.pnl)})`).join(" · ");
export const viopMetni = Z => !Z.n ? "VİOP DÖKÜMÜ: işlem yok" : [`VİOP DÖKÜMÜ · ${Z.n} işlem · toplam ${tl(Z.toplam)} · isabet %${Z.isabet.toFixed(0)} · ort. ${Z.gun.toFixed(1)} gün`,
  `  aynı büyüklükte XU100 tutulsa ${tl(Z.beta)} · vade farkı maliyeti ${tl(-Z.baz)} (toplamın içinde) · en iyi 3 işlem ${tl(Z.ilk3)}${Z.toplam > 0 ? ` (toplamın %${(Z.ilk3 / Z.toplam * 100).toFixed(0)}'i)` : ""}`,
  Z.disi ? `  ⚠ ${Z.disi} işlem gün aralığı dışındaki fiyattan kapandı (bayat fiyat): sonuç geçersiz` : "  çıkış fiyatı denetimi: hepsi gün aralığında ✓", sat("kurulum", Z.kurulum), sat("RSI", Z.gec), sat("trend", Z.st2), sat("çıkış", Z.cikis), sat("yıl", Z.ay, 12), sat("hisse +", Z.hisse, 6), sat("hisse −", [...Z.hisse].reverse(), 4),
  Z.plasebo ? `  plasebo (${Z.plasebo.n} işlem, stop/hedefsiz seçim): seçim ${tl(Z.plasebo.secim)} · rastgele medyan ${tl(Z.plasebo.medyan)} → ${Z.plasebo.yuzde}. yüzdelik ${Z.plasebo.yuzde >= 95 ? "✓" : "(şans dışı değil)"}` : "  plasebo: az veri"].join("\n");
