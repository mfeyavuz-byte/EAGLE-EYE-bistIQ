// 🏔 52H ZİRVE 10 (2026-12-11, kullanıcı "1-2-3-4 yap · yeni model portföyün öncekiyle karışmasına izin verme"): ölçüm tools/faktor.mjs (4 yıl, 47 ay):
// en likit 150 hisseden 52 hafta zirvesine en yakın 10 → yıllık +%36,2 (XU100 +%20,7, rastgele 10 +%2,8), 3 dönem ✓, plasebo %99,9. En uzak 10 → −%34 (⛔ kaçın).
// AYRI liste: durum st.z52, site d.z52; mevcut model portföy (bot/model-portfolio.mjs, d.model) ile hiçbir alan paylaşılmaz. Eagle Trader'a dokunmaz, yalnız bilgi + canlı karne.
// Ay değişince ilk gün sonunda (≥17:30) eski liste kapanır (getiri, XU100 aynı dönem), yeni 10 kurulur; giriş = o günkü kapanış.
export const Z52_N = 10, Z52_EVREN = 150;
/* tek hisse ölçüsü: son 252 kapanış (bedelsiz düzeltmeli: tek günde ×0,78 altı / ×1,25 üstü sermaye işlemi), 20 gün ortalama TL hacim */
export function z52Olcu(daily) {
  if (!daily || daily.length < 253) return null; const a = daily.slice(-253).map(b => b.close), v = daily.slice(-21, -1);
  for (let i = a.length - 1; i > 0; i--) { const r = a[i] / a[i - 1]; if (r < 0.78 || r > 1.25) for (let j = 0; j < i; j++) a[j] *= r; }
  const c = a.at(-1), hi = Math.max(...a.slice(-252)); if (!(c > 0) || !(hi > 0)) return null;
  return { c, yak: c / hi, tl: v.reduce((x, b) => x + b.close * (b.volume || 0), 0) / v.length };
}
export function z52Sec(olc) {   // olc: { sym: z52Olcu } → { ilk: [...10], kacin: [...10] }
  const L = Object.entries(olc).filter(([, o]) => o).sort((a, b) => b[1].tl - a[1].tl).slice(0, Z52_EVREN).sort((a, b) => b[1].yak - a[1].yak);
  const m = ([sym, o]) => ({ sym, c: +o.c.toFixed(2), yak: +(o.yak * 100).toFixed(1) });
  return { ilk: L.slice(0, Z52_N).map(m), kacin: L.slice(-Z52_N).reverse().map(m), n: L.length };
}
/* durum: st.z52 = { ay, kur, xu0, h: [{sym, e}], gecmis: [{ay, r, rx}] } · px: güncel fiyatlar · kurulabilir: gün sonu ve yeterli evren */
export function z52Tick(st, olc, px, xuNow, gun, kurulabilir) {
  const ay = gun.slice(0, 7), z = st.z52 || (st.z52 = { gecmis: [] }), S = z52Sec(olc);
  const getiri = () => z.h?.length ? z.h.reduce((x, h) => x + ((px[h.sym] ?? h.e) / h.e - 1), 0) / z.h.length * 100 : null;
  if (z.ay !== ay && kurulabilir && S.n >= 100) {
    if (z.h?.length) { const r = getiri(), rx = z.xu0 && xuNow ? (xuNow / z.xu0 - 1) * 100 : null; z.gecmis = [...(z.gecmis || []), { ay: z.ay, r: +r.toFixed(2), rx: rx != null ? +rx.toFixed(2) : null }].slice(-24); }
    Object.assign(z, { ay, kur: gun, xu0: xuNow || null, h: S.ilk.map(x => ({ sym: x.sym, e: x.c })) });
  }
  const r = getiri(), rx = z.xu0 && xuNow ? (xuNow / z.xu0 - 1) * 100 : null;
  return { ay: z.ay || null, kur: z.kur || null, r: r != null ? +r.toFixed(2) : null, rx: rx != null ? +rx.toFixed(2) : null,
    h: (z.h || []).map(h => ({ sym: h.sym, e: h.e, px: px[h.sym] ?? null, ch: px[h.sym] ? +((px[h.sym] / h.e - 1) * 100).toFixed(1) : null })),
    gecmis: z.gecmis || [], kacin: S.n >= 100 ? S.kacin : [] };
}
