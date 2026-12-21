import { nakitCarpan } from "./trader.mjs";
// 💵 NAKDE KARŞI (2026-12-11, Gemini denetimi + kullanıcı "yapılabilirleri yap"): Eagle Trader başlangıçtan beri hiç işlem açmasaydı, tüm para nakit faizinde (2026-12-21'e kadar %39, sonra TCMB; #340) dursaydı
// bugün ne olurdu → fark = işlemlerin gerçek katkısı. Yalnız bilgi (haftalık Telegram özeti + site), karar etkisiz.
export function nakitKarsi(st, now = Date.now(), oran = null) {
  const e0 = st?.start, d0 = Date.parse(st?.startDate || ""), eq = st?.equityLog?.at(-1)?.eq;
  if (!(e0 > 0) || !(eq > 0) || !isFinite(d0)) return null;
  const gun = Math.max(0, (now - d0) / 864e5), nakit = e0 * (oran == null ? nakitCarpan(st.startDate, now) : Math.pow(1 + oran / 365, gun));
  return { gun: Math.round(gun), eq: Math.round(eq), nakit: Math.round(nakit), fark: Math.round(eq - nakit), farkPct: +((eq / nakit - 1) * 100).toFixed(2) };
}
export const nakitLine = n => n ? `💵 Nakde karşı (${n.gun} gün): Eagle Trader ${n.eq.toLocaleString("tr-TR")}₺ · yalnız faiz ${n.nakit.toLocaleString("tr-TR")}₺ → işlemlerin katkısı ${n.fark >= 0 ? "+" : "−"}${Math.abs(n.fark).toLocaleString("tr-TR")}₺ (${n.farkPct >= 0 ? "+" : "−"}%${String(Math.abs(n.farkPct)).replace(".", ",")})` : "";
