// 💥 HACİMLİ SERT DÜŞÜŞ: tek tanım. Ölçüm paketi (#311) ve canlı UYARI ETİKETİ aynı fonksiyonu kullanır.
// Ölçüm 2017–2026: bu durumdaki dip AL 20 günde XU100'e göre rastgele günün 4–6 puan gerisinde (621 olay, hiçbir yıl artı değil).
// Portföy kapısını geçmedi → yalnız YAZI: aday silmez, puan ve sırayı değiştirmez. Trend AL'de etkisi yok, orada yazılmaz.
/* 💥 hacimli sert düşüş (ABD #97 hunisinde işe yarayan süzgeç, eşikler ABD canlısından AYNEN): son 10 mumda hacmi ≥ 3× önceki 50 mum ortalaması olan günlerin mutlak en büyüğü ≤ −%5. a = mum dizisi, yalnız sonuna kadar bakar */
export const SOKP = { GUN: 10, HACIM: 3, ORT: 50, ESIK: -0.05 };
export function sokVar(a, P = SOKP) { const n = a.length; if (n < P.ORT + P.GUN + 1) return false; let v = 0, m = 0; for (let j = n - P.GUN - P.ORT; j < n - P.GUN; j++) v += a[j].volume || 0; v /= P.ORT; if (!(v > 0)) return false;
  for (let j = n - P.GUN; j < n; j++) { const d = a[j].close / a[j - 1].close - 1; if ((a[j].volume || 0) >= P.HACIM * v && Math.abs(d) > Math.abs(m)) m = d; } return m <= P.ESIK; }
export const SOK_NOT = "son 10 günde hacimli sert düşüş: geçmişte bu dip alımları zayıf kaldı";
