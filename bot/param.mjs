// 💼 #343 PARAM NEREDE (site) + 🔧 BAKIM uyarısı + gün sonu ölçümleri (stop kalitesi, süzgeç karnesi). Hiçbiri alım satım kararına girmez.
import TATIL from "./tatil.json" with { type: "json" };
import { PPK_SONRAKI } from "./trader.mjs";
import { fposSite, hesapDeger } from "./fpos-site.mjs";
import { yol, stopKalite } from "./stopk.mjs";
import { suzKarne, fmtSuz, SUZ } from "./suzkarne.mjs";
import { kararStep, fiyatsiz, fmtFiyatsiz } from "./karartakvim.mjs";
const gun = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, gunOf = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10);
export function paraNerede(st, fiyat = () => 0, now = Date.now()) {
  if (!(st?.cash != null)) return null; const V = fposSite(st, fiyat, now), T = st.trades || [], top = a => Math.round(a.reduce((s, t) => s + (t.pnl || 0), 0)), today = gunOf(now);
  return { nakit: Math.round(st.cash), hisse: Math.round(Object.entries(st.pos || {}).reduce((s, [k, p]) => s + p.lot * (+fiyat(k) || p.last || p.entry), 0)), viop: V.reduce((s, f) => s + f.mg + f.pl, 0), eq: Math.round(hesapDeger(st, fiyat, now)),
    kHisse: top(T.filter(t => !t.fut)), kViop: top(T.filter(t => t.fut)), faiz: Math.round(st.intEarned || 0), vade: V.filter(f => gun(today, f.exp) <= 14).map(f => ({ s: f.sym, d: f.exp, pl: f.pl })) };
}
// Kendiliğinden düzelmeyen eskimeler. kapiD: haftalık kapı dosyasının tarihi (bilinmiyorsa atlanır)
export function bakim(today, { ppk = PPK_SONRAKI, tatil = TATIL, kapiD = null } = {}) {
  const L = [], son = [...tatil.kapali].sort().at(-1);
  if (today >= ppk) L.push(`TCMB faiz tablosu eski: ${ppk} PPK kararı bot/trader.mjs TCMB listesine eklenmeli`);
  if (gun(today, son) < 45) L.push("BIST tatil takvimi bitiyor: bot/tatil.json'a yeni yıl eklenmeli");
  else if (tatil.dogrula && gun(today, `${tatil.dogrula}-01-01`) < 14) L.push(`${tatil.dogrula} tatil takvimi taslak: Borsa İstanbul duyurusuyla karşılaştırılmalı`);
  if (kapiD && gun(kapiD, today) > 10) L.push(`Haftalık kural ölçümü ${Math.round(gun(kapiD, today))} gündür yenilenmedi`);
  return L;
}
const riskStop = t => (t.risk > 0 && t.lot > 0 ? t.entry - t.risk / t.lot : null);
export async function gunSonuEk(st, today, { sendTG, daily, kapiD = null } = {}) {
  const T = (st.trades || []).filter(t => !t.fut && t.reason !== "TP-yarı" && t.close < today).slice(0, 60), X = [], mum = {};
  for (const t of T) { const r = (mum[t.sym] ??= await daily(t.sym).catch(() => [])); X.push(yol({ d: t.open, end: t.close, entry: t.entry, stop: riskStop(t), k: t.reason === "SL" ? "stop" : "diger" }, (r || []).filter(b => b.close > 0 && gunOf(b.ts) < today), gunOf)); }
  st.stopK = stopKalite(X);
  await kararStep(st, today, sendTG);
  if (st.fiyatsizD !== today) { const F = await fiyatsiz(st, today, daily); if (!F.length || await sendTG(fmtFiyatsiz(F))) st.fiyatsizD = today; }
  const k = suzKarne(st); if (k.n >= SUZ.RAPOR && !st.suz20 && await sendTG(fmtSuz(k))) st.suz20 = today;
  if (new Date(today + "T12:00:00Z").getUTCDay() === 1 && st.bakimD !== today) { const L = bakim(today, { kapiD }); if (!L.length || await sendTG(["🔧 BAKIM GEREKİYOR", ...L.map(x => "• " + x)].join("\n"))) st.bakimD = today; }
}
