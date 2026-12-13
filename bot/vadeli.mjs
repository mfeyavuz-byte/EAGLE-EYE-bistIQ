// 📑 VİOP KONTRAT FİYATI (2026-12-14, #297): grafikler dayanağın değil kontratın kendi fiyatıyla.
// Kaynak: TradingView vadeli tarayıcısı (scanner.tradingview.com/futures, borsa BIST, ~15 dk gecikmeli, anahtarsız) — 257 kontrat:
// pay vadeli (THYAOZ2026, sürekli THYAO1!), endeks (XU030DZ2026, XU030D1!), banka (XLBNKD), değerli metal (XAUTRY · XAUUSD · XAGUSD · XPTUSD · XPDUSD), döviz.
// Geçmiş ücretsiz kaynakta yok (Borsa İstanbul datastore ücretli) → bot her canlı yazımda biriktirir: günlük kapanış (400 gün) + sürekli kontratta gün içi (2 gün).
// Saf fonksiyonlar (vfMerge, vfRoot) test edilir; ağ yalnız tvFut.
const DAY = 864e5, IST = 3 * 36e5;
export const istGun = ms => new Date(ms + IST).toISOString().slice(0, 10);
/* kök: THYAOZ2026 → THYAO · XU030DZ2026 → XU030D · THYAO1! → THYAO */
export const vfRoot = c => String(c).replace(/1!$/, "").replace(/[FGHJKMNQUVXZ]20\d\d$/, "");
export const METAL = [["XAUTRY", "Altın (TL/gram)"], ["XAUUSD", "Altın (USD/ons)"], ["XAGUSD", "Gümüş (USD/ons)"], ["XPTUSD", "Platin (USD/ons)"], ["XPDUSD", "Paladyum (USD/ons)"]];

export async function tvFut(timeout = 15000) {
  const r = await fetch("https://scanner.tradingview.com/futures/scan", { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(timeout),
    body: JSON.stringify({ filter: [{ left: "exchange", operation: "equal", right: "BIST" }], columns: ["name", "close", "change", "expiration", "volume", "open_interest", "open", "high", "low"], range: [0, 500] }) });
  if (!r.ok) return [];
  const j = await r.json();
  return (Array.isArray(j?.data) ? j.data : []).map(x => x.d || []).filter(d => d[0] && +d[1] > 0)
    .map(([c, p, ch, ex, v, oi, o, h, l]) => ({ c: String(c), p: +p, ch: ch == null ? null : +(+ch).toFixed(2), ex: ex ? String(ex) : null, v: +v || 0, oi: +oi || 0, o: +o || null, h: +h || null, l: +l || null }));
}

/* eski dosya + yeni satırlar → yeni dosya. q: son fiyatlar · d: günlük kapanış {kod:[[gün,kapanış],…]} · i: sürekli kontrat gün içi {kod:[[dk,fiyat],…]} */
export function vfMerge(old, rows, now = Date.now()) {
  const o = old && typeof old === "object" ? old : {}, d = { ...(o.d || {}) }, i = { ...(o.i || {}) }, g = istGun(now), lim = istGun(now - 400 * DAY), iLim = Math.floor((now - 2 * DAY) / 6e4);
  const q = {};
  for (const r of rows || []) {
    q[r.c] = [r.p, r.ch, r.ex, r.v, r.oi];
    const a = (d[r.c] || []).filter(x => x[0] >= lim && x[0] !== g); a.push([g, r.p]); d[r.c] = a;
    if (/1!$/.test(r.c)) { const m = Math.floor(now / 6e4), b = (i[r.c] || []).filter(x => x[0] >= iLim && x[0] !== m); if (!b.length || b.at(-1)[1] !== r.p || m - b.at(-1)[0] >= 15) b.push([m, r.p]); i[r.c] = b; }
  }
  for (const k of Object.keys(d)) if (!q[k] && (!d[k].length || d[k].at(-1)[0] < lim)) delete d[k];   // vadesi geçmiş, 400 günden eski
  for (const k of Object.keys(i)) { i[k] = i[k].filter(x => x[0] >= iLim); if (!i[k].length) delete i[k]; }
  return { ts: now, src: "TradingView vadeli (BIST, ~15 dk gecikmeli)", q: Object.keys(q).length ? q : o.q || {}, d, i };
}
