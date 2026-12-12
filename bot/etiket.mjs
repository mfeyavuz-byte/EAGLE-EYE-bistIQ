// 🏷 GÖLGE ETİKET + OTOMATİK CANLI KAPI (2026-12-06; kullanıcı: "trade mantığını geliştirecekse bana sormadan yap"; ABD vkLive).
// Eagle girişine ölçülen işaretler ETİKET olarak yazılır (feat.ek), kendiliğinden hiçbir şeyi değiştirmez. Canlı karne kapanmış işlemlerde
// etiketli ↔ etiketsiz ortalama getiriyi kıyaslar. Kanıt: her iki grupta ≥ 20 sonuç VE beklenen yönde ≥ 0,5 puan fark → kural CANLIYA geçer
// 2026-12-07 (kullanıcı: "Onayımla olsun"): kanıt eşiği geçilince kural CANLIYA GEÇMEZ, Telegram'dan bir kez önerilir; yalnız /kural KOD ac ile açılır
// (olumsuz: o etiketli hisseye yeni giriş yok · olumlu: aday sıralamasında öne), /kural KOD kapat ile kapanır. Onaylı olsa da kanıt düşerse kural durur. Saf fonksiyonlar; ağ yok.
import { mergeTrades } from "./atif.mjs";
export const ETIKET = {
  st:   { ad: "Supertrend aşağı dönüşü", yon: -1, f: s => s.ew === "stDonus" },                   // Eylül 2026 çöküşü: en çok düşenleri ayırdı (%45 ↔ %21)
  dag:  { ad: "Piyasa dağıtım alarmı", yon: -1, f: (s, c) => !!c.dag },                           // piyasa geneli: 20 günde XTUMY −%13,5 (%75)
  k15:  { ad: "15 dk kart AL (günlükle aynı yön)", yon: 1, f: s => s.k15 === "AL" },              // uygulama kartının 15 dk kararı (bot m15)
  k15s: { ad: "15 dk kart SAT (günlüğe ters)", yon: -1, f: s => s.k15 === "SAT" },
  ut:   { ad: "UT Bot AL (1, 10, Heikin-Ashi)", yon: 1, f: s => s.ut === true },                  // #248 gölge: spek ölçümü ≈ (+0,25, plasebo %88); kural değil, 20 + 20 sonuçta karar
};
export const VK = { n: 20, fark: 0.5 };
export const etiketler = (s, c = {}) => Object.entries(ETIKET).filter(([, r]) => { try { return r.f(s, c); } catch { return false; } }).map(([k]) => k);
export function etiketKarne(trades, pos = {}) {
  const T = mergeTrades(trades, pos).filter(t => !t.fut && t.notional > 0), out = {};
  for (const [k, r] of Object.entries(ETIKET)) { const a = [], b = [];
    for (const t of T) { const ek = t.feat?.ek; if (!Array.isArray(ek)) continue; (ek.includes(k) ? a : b).push(t.pnl / t.notional * 100); }   /* etiket yazılmadan önceki işlemler sayılmaz */
    const m = x => x.length ? x.reduce((p, q) => p + q, 0) / x.length : null, m1 = m(a), m0 = m(b), fark = m1 != null && m0 != null ? m1 - m0 : null;
    out[k] = { ad: r.ad, yon: r.yon, n1: a.length, m1, n0: b.length, m0, fark, kanit: a.length >= VK.n && b.length >= VK.n && fark != null && r.yon * fark >= VK.fark }; }
  return out;
}
export const canliKurallar = (karne, on = []) => new Set(Object.entries(karne).filter(([k, v]) => v.kanit && on.includes(k)).map(([k]) => k));   /* kanıt + kullanıcı onayı */
export const onerilecek = (karne, on = [], sorulan = []) => Object.entries(karne).filter(([k, v]) => v.kanit && !on.includes(k) && !sorulan.includes(k)).map(([k]) => k);
const p1 = v => v == null ? "—" : (v >= 0 ? "+" : "") + v.toFixed(2).replace(".", ",") + "%";
export const karneSatir = (k, v, on = []) => `${v.kanit ? (on.includes(k) ? "✅" : "🟡") : on.includes(k) ? "⏸" : "ℹ️"} ${k} · ${v.ad}: etiketli ${p1(v.m1)} (${v.n1}) ↔ etiketsiz ${p1(v.m0)} (${v.n0})${v.kanit ? (on.includes(k) ? " · CANLI (onaylı)" : ` · kanıtlandı, onay bekliyor: /kural ${k} ac`) : on.includes(k) ? " · onaylı ama kanıt düştü, durdu" : ` · ölçülüyor (≥${VK.n}+${VK.n} sonuç, ≥${VK.fark} puan)`}`;
