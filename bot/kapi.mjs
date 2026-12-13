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
/* dsr (2026-12-12, qtmath #241): senaryo − taban günlük farkının Deflated Sharpe olasılığı (bot/qt.mjs farkDSR); deneme sayısı = tüm deney kaydı.
   ✓ için ≥ DSR_ESIK şart (kapı yalnız sıkılaştırır; hesaplanamazsa (kısa seri) şart aranmaz, satırda "?" görünür). */
export const DSR_ESIK = 0.95;
/* isl (2026-12-13, A1): işlem bazında eşleştirilmiş kanıt (bot/eslesme.mjs islemKanit); false → ✓ olamaz, null → şart aranmaz (eski çıktı) */
export function kapiKarar(karar, { bhOk, iki, dsr = null, isl = null }) {
  if (karar !== "✓") return { karar, neden: "" };
  const n = [!bhOk && "çoklu deneme (BH) düzeltmesinde geçmedi", iki === false && "önceki ölçümle yön ters", dsr != null && dsr < DSR_ESIK && `deflated Sharpe %${(dsr * 100).toFixed(0)} < %${DSR_ESIK * 100}`, isl === false && "işlem bazında kanıt yok (p < 0,05 · plasebo %95 · 3/3 dönem · ≥ 20 değişen işlem)"].filter(Boolean);
  return n.length ? { karar: "≈", neden: n.join(" · ") } : { karar: "✓", neden: "" };
}

/* 🎯 PBO (CSCV, A2 2026-12-13; Bailey–Borwein–López de Prado): M = gözlem (gün) × deneme performans matrisi. Gözlemler S eşit bloğa bölünür; her C(S, S/2)
   bölünmede eğitimde en iyi denemenin testteki sırası medyanın altındaysa aşırı uyum sayılır. PBO = bu oran (≥ 0,5 → seçim şanstan farksız). */
export const PBO_ESIK = 0.5;
export function pbo(M, S = 8) {
  const T = M.length, N = M[0]?.length || 0; if (N < 2 || T < S * 2) return null;
  const B = Array.from({ length: S }, (_, k) => M.slice(Math.floor(k * T / S), Math.floor((k + 1) * T / S))), ort = R => Array.from({ length: N }, (_, j) => R.reduce((a, r) => a + r[j], 0) / R.length);
  let kotu = 0, top = 0;
  const gez = (bas, sec) => { if (sec.length === S / 2) { const e = ort(sec.flatMap(k => B[k])), t = ort(B.filter((_, k) => !sec.includes(k)).flat()), en = e.indexOf(Math.max(...e));
      top++; if (t.filter(v => v < t[en]).length / (N - 1) < 0.5) kotu++; return; }
    for (let k = bas; k < S; k++) gez(k + 1, [...sec, k]); };
  gez(0, []); return top ? +(kotu / top).toFixed(3) : null;
}

/* 📅 YILLIK TUTARLILIK (#248, denetim aksiyonu 3; Codex 2026-12-13: bu bir WALK-FORWARD DEĞİLDİR, aynı sabit kural her yıl ayrı sınanır, parametre geçmişe göre yeniden seçilmez). portfolio-sim --yillik çıktısı:
   her yıl 500.000₺'den, faiz hariç işlem kârı. ✓: tabanı en az minYil/10 yılda geçer VE toplamı tabandan büyük VE en kötü düşüşü taban + 3 puanı aşmaz.
   ✗: tabanı ≤ 4 yılda geçer YA DA toplamı küçük. Arası ≈. Kapı yalnız sıkılaştırır: 12 aylık deney ✓ olsa da yıllık ✗ canlıya önerilmez. */
export const YIL_MIN = 6;
export function yillikKarar(sen, taban, { minYil = YIL_MIN, ddPay = 3 } = {}) {
  const Y = Object.keys(taban?.y || {}).filter(k => sen?.y?.[k] && taban.y[k].isl != null && sen.y[k].isl != null); if (Y.length < 3) return null;
  const gec = Y.filter(k => sen.y[k].isl > taban.y[k].isl).length, top = Y.reduce((a, k) => a + sen.y[k].isl, 0), topB = Y.reduce((a, k) => a + taban.y[k].isl, 0);
  const dd = Math.max(...Y.map(k => sen.y[k].dd || 0)), ddB = Math.max(...Y.map(k => taban.y[k].dd || 0)), oran = Math.round(gec / Y.length * 10);
  const karar = oran >= minYil && top > topB && dd <= ddB + ddPay ? "✓" : oran <= 4 || top <= topB ? "✗" : "≈";
  const bil = r => +((Y.reduce((a, k) => a * (1 + r.y[k].isl / 100), 1) - 1) * 100).toFixed(1), gT = r => Y.every(k => r.y[k].g != null) ? +Y.reduce((a, k) => a + r.y[k].g, 0).toFixed(1) : null;
  return { karar, gec, n: Y.length, top: +top.toFixed(1), topB: +topB.toFixed(1), bil: bil(sen), bilB: bil(taban), gTop: gT(sen), gTopB: gT(taban), dd, ddB };   /* top = yıllık yüzdelerin toplamı (bileşik değil), bil = yıl yıl bileşik, gTop = faiz dahil toplam (nakit faizi ayrı ölçü) */
}

/* 🎲 KÜMELİ BOOTSTRAP (#255, Codex denetimi): olay çalışmasında örtüşen ufuklar ve aynı gün/aynı dönemdeki hisseler bağımsız değildir.
   vals[i] = olayın taban üstü getirisi, keys[i] = küme anahtarı (tarih bloğu; aynı blok = aynı piyasa dönemi, ufuk kadar uzun). Kümeler (bloklar) yerine koyarak
   yeniden örneklenir; sonuç = ortalamanın 0'dan büyük olma yüzdesi (plasebo % ile aynı ölçek). Tohum sabit → deterministik. */
export function kumeBoot(vals, keys, { B = 1000, tohum = 20261213 } = {}) {
  const M = new Map(); vals.forEach((v, i) => { if (!Number.isFinite(v)) return; const k = keys[i]; const c = M.get(k) || [0, 0]; c[0] += v; c[1]++; M.set(k, c); });
  const C = [...M.values()]; if (C.length < 10) return null; let s = tohum >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let pos = 0; for (let b = 0; b < B; b++) { let a = 0, n = 0; for (let j = 0; j < C.length; j++) { const c = C[Math.floor(rnd() * C.length)]; a += c[0]; n += c[1]; } if (n && a / n > 0) pos++; }
  return { pct: +(pos / B * 100).toFixed(1), kume: C.length, n: C.reduce((a, c) => a + c[1], 0), B, tohum };
}
