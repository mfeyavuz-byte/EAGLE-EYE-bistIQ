// 📐 ABC TESPİTİ (#330, 2026-12-20, kullanıcı "abc formasyonu tespiti canlıya girsin, eagle sinyalleri altında"): her canlı taramada son 10 işlem gününün ABC'leri → site scan.abc.
// Kararı canlı paCore verir (bot/analiz.mjs; aynı gün dip/tuzak uyarısı varsa ABC verilmez). Yalnız gösterim: Eagle Trader bu listeyi okumaz. Ölçüm: OLCUM-ABC.md.
import { istDayOf, paCore, zigzag } from "./analiz.mjs";
export const ABC_GUN = 10, _ABC = {};
// daily: günlük mumlar (son mum gün içinde canlı fiyattır). Döner: { d, e, stop, tgt, px, yas, s: "acik" | "hedef" | "stop" } | null
export function abcSon(daily, gun = ABC_GUN) {
  const a = (daily || []).filter(b => b.close != null && b.high != null && b.low != null), n = a.length - 1; if (n < 130) return null;
  const Z = zigzag(a, 0.10);
  for (let j = n; j > n - gun && j >= 130; j--) { const P = Z.filter(p => p.at <= j); if (P.length < 4) return null; const b = P.at(-2).p;   // B tepesi bu gün kırılmadıysa paCore'a gerek yok
    if (!(a[j].close > b && a[j - 1].close <= b)) continue;
    const x = paCore(a.slice(0, j + 1)).al.find(q => q.k === "ABC"); if (!x) continue;
    let s = "acik"; for (let i = j + 1; i <= n; i++) { if (a[i].low <= x.stop) { s = "stop"; break; } if (a[i].high >= x.tgt) { s = "hedef"; break; } }   // aynı gün ikisi → stop
    return { d: istDayOf(a[j].ts), e: +a[j].close.toFixed(2), stop: x.stop, tgt: x.tgt, px: +a[n].close.toFixed(2), yas: n - j, s }; }
  return null;
}
export function abcYaz(sym, daily) { const x = abcSon(daily); if (x) _ABC[sym] = { sym, ...x }; else delete _ABC[sym]; }
// açık olanlar önce, yeniden eskiye
export const abcListe = (M = _ABC) => Object.values(M).sort((p, q) => (p.s !== "acik") - (q.s !== "acik") || p.yas - q.yas || p.sym.localeCompare(q.sym)).slice(0, 30);
