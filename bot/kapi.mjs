// 🚪 ORTAK ÖLÇÜM KAPISI (2026-12-08, kullanıcı onayı #171 "ölçüm kapısı (plasebo, iki ölçüm, kararlılık)", ABD gate.mjs'in BIST karşılığı).
// Tek yerde: p-değeri · Benjamini-Hochberg çoklu deneme düzeltmesi · iki ölçüm tutarlılığı · kararlılık etiketi · plasebo eşiği.
// Kapı YALNIZ SIKILAŞTIRIR: mevcut ölçütleri geçen kural burada da geçmek zorunda; canlı ayara dokunmaz.
export const Q = 0.10;          // BH yanlış keşif oranı (çoklu deneme)
export const PLASEBO_ESIK = 95; // plasebo yüzdeliği (olcum becerisi)
// tohumlu üreteç (mulberry32): aynı tohum → aynı sonuç
export const tohum = (s = 20261208) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// tek yönlü p: bootstrap "B'yi geçme olasılığı" (%) → p (en az 1/2000)
export const pDeger = olasilik => olasilik == null ? null : Math.max(0.0005, +(1 - olasilik / 100).toFixed(4));
// Benjamini-Hochberg: p listesi → her biri geçti mi (aynı sırada). Bilinmeyen (null) denemeler p=1 sayılır (en hoşgörülü varsayım, yine de m'ye girer).
export function bh(P, q = Q) {
  const m = P.length, s = P.map((p, i) => [p ?? 1, i]).sort((a, b) => a[0] - b[0]); let k = -1;
  s.forEach(([p], r) => { if (p <= (q * (r + 1)) / m) k = r; });
  const ok = Array(m).fill(false); for (let r = 0; r <= k; r++) ok[s[r][1]] = true; return ok;
}
// dairesel tarih bloğu plasebosu: sinyal günlerini (işaret dizisi) blok kadar kaydırıp ölçütü yeniden hesaplar → gerçeğin yüzdeliği + p
export function blokPlasebo(isaret, getiri, olcut, { n = 1000, blok = 20, seed = 20261208 } = {}) {
  const L = isaret.length, r = tohum(seed), g = olcut(isaret, getiri); let alt = 0, ust = 0;
  if (L < blok * 3) return null;
  for (let i = 0; i < n; i++) { const k = blok + Math.floor(r() * (L - 2 * blok)), b = isaret.map((_, j) => isaret[(j + k) % L]), v = olcut(b, getiri); if (g > v) alt++; if (v >= g) ust++; }
  return { yuzdelik: +(alt / n * 100).toFixed(1), p: +((ust + 1) / (n + 1)).toFixed(4) };
}
export const plaseboGecti = pl => pl != null && pl >= PLASEBO_ESIK;
// sonuç işareti: ✓ ve ≈ olumlu yön, ✗ olumsuz
export const yonOf = s => /^[✓≈]/.test(s || "") ? 1 : /^✗/.test(s || "") ? -1 : 0;
// iki ölçüm tutarlılığı: aynı kuralın önceki kaydıyla yön aynı mı (önceki yoksa null)
export function ikiOlcum(onceki, simdiYon) { const y = onceki ? (onceki.yon ?? yonOf(onceki.sonuc)) : 0; return y ? y === simdiYon : null; }
// kararlılık etiketi: aynı kuralın son N sonucu (eskiden yeniye) "✓✗✓"
export const kararlilik = (kayitlar, n = 5) => kayitlar.slice(-n).map(k => (k.sonuc || "?").trim()[0]).join("");
// kapı kararı: mevcut karar ✓ ise BH + iki ölçüm de geçmeli; değilse ✓ "≈ (kapı)" olur
export function kapiKarar(karar, { bhOk, iki }) {
  if (karar !== "✓") return { karar, neden: "" };
  const n = [!bhOk && "çoklu deneme (BH) düzeltmesinde geçmedi", iki === false && "önceki ölçümle yön ters"].filter(Boolean);
  return n.length ? { karar: "≈", neden: n.join(" · ") } : { karar: "✓", neden: "" };
}
