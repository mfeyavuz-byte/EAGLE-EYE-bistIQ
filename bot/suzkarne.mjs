// ⚖ #343 SÜZGEÇ 1,5 KARNESİ: süzgeç 3'ten 1,5'e indikten sonra AÇILAN hisse işlemleri motorun R:R oranına ve kurulumuna göre ayrı izlenir; 20 kapanışta bir kez rapor. Yalnız ölçüm, kural değiştirmez.
export const SUZ = { BAS: "2026-12-22", RAPOR: 20 };
const r2 = v => +v.toFixed(2);
export function suzKarne(st, bas = SUZ.BAS) {
  const M = {}; for (const t of st?.trades || []) { if (t.fut || !(t.open >= bas)) continue; const k = t.id || `${t.sym}@${t.open}`, m = (M[k] ||= { pnl: 0, risk: +t.risk || null, rr: t.feat?.krr ?? null, kur: t.setup || "?" }); m.pnl += t.pnl || 0; }
  for (const k of Object.keys(st?.pos || {})) delete M[st.pos[k].id];   // yarısı satılmış, hâlâ açık pozisyon sayılmaz
  const X = Object.values(M), oz = a => ({ n: a.length, w: a.filter(x => x.pnl > 0).length, pnl: Math.round(a.reduce((s, x) => s + x.pnl, 0)), R: a.some(x => x.risk) ? r2(a.filter(x => x.risk).reduce((s, x) => s + x.pnl / x.risk, 0) / a.filter(x => x.risk).length) : null });
  const grup = f => Object.entries(X.reduce((o, x) => ((o[f(x)] ||= []).push(x), o), {})).map(([k, a]) => ({ k, ...oz(a) })).sort((a, b) => b.pnl - a.pnl);
  return { bas, ...oz(X), oran: grup(x => (x.rr == null ? "oran yok" : x.rr >= 3 ? "3 ve üstü" : "1,5 – 3 arası")), kur: grup(x => x.kur) };
}
const tl = v => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("tr-TR")}₺`, sat = g => `• ${g.k}: ${g.n} işlem, ${g.w} kazanç, ${tl(g.pnl)}${g.R != null ? ` (ort. ${g.R >= 0 ? "+" : "−"}${String(Math.abs(g.R)).replace(".", ",")}R)` : ""}`;
export const fmtSuz = k => [`⚖ SÜZGEÇ 1,5 KARNESİ (${k.n} kapanan işlem)`, `Toplam ${tl(k.pnl)}, ${k.w} kazanç`, "", "Orana göre", ...k.oran.map(sat), "", "Kuruluma göre", ...k.kur.map(sat)].join("\n");
