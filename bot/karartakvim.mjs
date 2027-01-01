// 🗓 #345 KARAR TAKVİMİ: her ölçüm için "kaç işlemde, hangi sonuçta, ne yapılacak" BAŞTAN yazılı; eşik dolunca tek mesaj, karar kullanıcının (bot kural değiştirmez).
// 🩺 Fiyatı gelmeyen açık pozisyon: 2026-09-03 → 11-23 arası veri kaynağı sessizce bozuktu, ALBRK stopu 11 hafta işlemedi (−%5,5). Artık gün sonunda uyarı.
import { suzKarne, SUZ } from "./suzkarne.mjs";
export const KT = { BAS: "2026-12-22", KUR: 10, BE: 15, VIOP: 15, BAYAT: 5 };
const r2 = v => +v.toFixed(2), av = a => a.reduce((s, v) => s + v, 0) / a.length, tl = v => `${v >= 0 ? "+" : "−"}${Math.abs(Math.round(v)).toLocaleString("tr-TR")}₺`, yz = v => `${v >= 0 ? "+" : "−"}%${Math.abs(v).toFixed(1).replace(".", ",")}`;
const KUR = { dip: "Dip", trend: "Trend", counter: "Counter" };
export function kararlar(st) {
  const s = suzKarne(st, KT.BAS), T = (st?.trades || []).filter(t => t.open >= KT.BAS), be = T.filter(t => !t.fut && t.reason === "BE"), v = T.filter(t => t.fut && !(t.open === t.close && t.reason === "Vade sonu")), beO = be.length ? av(be.map(t => (t.exit / t.entry - 1) * 100)) : null;
  return [
    { id: "suzgec", sessiz: 1, ad: "Süzgeç 1,5 kalsın mı", n: s.n, hedef: SUZ.RAPOR, kural: "1,5 – 3 arası işlemler toplamda zarardaysa karar sorulur", sonuc: s.oran.map(g => `${g.k}: ${g.n} işlem ${tl(g.pnl)}`).join(", ") },
    ...Object.entries(KUR).map(([k, ad]) => { const g = s.kur.find(x => x.k === k); return { id: "kur-" + k, ad: `${ad} kurulumu tam lotla sürsün mü`, n: g?.n || 0, hedef: KT.KUR, kural: "Ortalama R eksiyse yarım lot önerilir", sonuc: g ? `${g.w} kazanç, ${tl(g.pnl)}${g.R != null ? `, ort. ${String(g.R).replace(".", ",").replace("-", "−")}R` : ""}` : "" }; }),
    { id: "basabas", ad: "Başabaş stopu maliyeti karşılasın mı", n: be.length, hedef: KT.BE, kural: "Çıkışların ortalaması −%0,3'ten kötüyse stop giriş + maliyete taşınması önerilir", sonuc: be.length ? `ortalama ${yz(beO)}` : "" },
    { id: "viop", ad: "VİOP işlemleri kazandırıyor mu", n: v.length, hedef: KT.VIOP, kural: "Toplam eksiyse teminat payının küçülmesi önerilir", sonuc: v.length ? `${v.filter(t => t.pnl > 0).length} kazanç, ${tl(v.reduce((a, t) => a + (t.pnl || 0), 0))}` : "" },
  ].map(k => ({ ...k, hazir: k.n >= k.hedef }));
}
export const fmtKarar = k => [`🗓 KARAR ZAMANI: ${k.ad}`, `${k.n} işlem doldu (hedef ${k.hedef}).`, `Baştan yazılan kural: ${k.kural}.`, k.sonuc && `Sonuç: ${k.sonuc}`, "Karar senin; bot kendiliğinden değiştirmez."].filter(Boolean).join("\n");
export function kararOzet(st) {
  const L = kararlar(st), onayAtla = (st?.atla || []).filter(a => /Hisse Tara onayı yok/.test(a.why || "")).length;
  return ["🗓 KARAR TAKVİMİ", ...L.map(k => `${k.hazir ? "🔔" : "⏳"} ${k.ad}: ${k.n}/${k.hedef}${k.sonuc ? " · " + k.sonuc : ""}`), onayAtla ? `🔎 Hisse Tara onayı yok (kayıtlı elenen): ${onayAtla} aday` : ""].filter(Boolean).join("\n");
}
export async function kararStep(st, today, send) { const S = (st.kararS ||= {}); let n = 0; for (const k of kararlar(st)) if (k.hazir && !k.sessiz && !S[k.id] && await send(fmtKarar(k))) { S[k.id] = today; n++; } return n; }
// Açık hisse + VİOP dayanağı: son günlük mumu BAYAT takvim gününden eski ya da hiç yok → liste
export async function fiyatsiz(st, today, daily) {
  const S = [...new Set([...Object.keys(st?.pos || {}), ...Object.values(st?.fpos || {}).map(f => f.sym)])], L = [];
  for (const s of S) { const r = await daily(s).catch(() => null), b = (r || []).filter(x => x.close > 0).at(-1), d = b ? new Date(b.ts + 3 * 3600e3).toISOString().slice(0, 10) : null; if (!d || (Date.parse(today) - Date.parse(d)) / 864e5 > KT.BAYAT) L.push({ s, d }); }
  return L;
}
export const fmtFiyatsiz = L => ["🩺 SİSTEM UYARISI: açık pozisyonun fiyatı gelmiyor", ...L.map(x => `• ${x.s}: ${x.d ? "son fiyat " + x.d.split("-").reverse().join(".") : "fiyat yok"}`), "Stop bu süre içinde çalışmaz."].join("\n");
