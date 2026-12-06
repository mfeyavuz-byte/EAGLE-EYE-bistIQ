// 🚨 ERKEN UYARI DEDEKTÖRLERİ (2026-12-06, erken-uyari becerisi): düşüş ve yükselişi piyasa geneli görmeden ÖNCE yakalamaya aday formasyonlar.
// Saf fonksiyonlar: e = enrichData satırları, i = gün indeksi, x = { rs: hisse/endeks oranı dizisi (isteğe bağlı) }. Ağ yok.
// Hangisinin işe yaradığı tools/erken-olc.mjs ile ÖLÇÜLÜR (Eylül 2026 düşüşü + 2 yıl taban oranı + 10 gün ileri getiri, 3 dönem).
// Ölçülen sonuç bot/erken-uyari.json'da; bot bunu yalnız BİLGİ olarak kullanır (trade mantığı ölçülmeden değişmez).
const hi = (e, i, n, f = r => r.close) => { let m = -Infinity; for (let k = Math.max(0, i - n); k < i; k++) m = Math.max(m, f(e[k])); return m; };
const lo = (e, i, n, f = r => r.close) => { let m = Infinity; for (let k = Math.max(0, i - n); k < i; k++) m = Math.min(m, f(e[k])); return m; };
const cmf = (e, i, n = 20) => { let a = 0, v = 0; for (let k = Math.max(0, i - n + 1); k <= i; k++) { const r = e[k], d = r.high - r.low; if (d > 0) a += ((r.close - r.low) - (r.high - r.close)) / d * (r.volume || 0); v += r.volume || 0; } return v ? a / v : 0; };
const avgV = (e, i, n) => { let s = 0, c = 0; for (let k = Math.max(0, i - n + 1); k <= i; k++) { s += e[k].volume || 0; c++; } return c ? s / c : 0; };

// Düşüş öncesi (tepe) formasyonları
export const DUSUS = {
  rsiUyumsuz:   [(e, i) => i > 25 && e[i].close >= hi(e, i, 20) * 0.99 && e[i].rsi < hi(e, i, 20, r => r.rsi ?? 0) - 5, "RSI negatif uyumsuzluk (fiyat zirvede, RSI daha düşük)"],
  obvUyumsuz:   [(e, i) => i > 25 && e[i].close >= hi(e, i, 20) * 0.98 && e[i].obv < hi(e, i, 20, r => r.obv ?? 0), "OBV uyumsuzluğu (fiyat zirvede, hacim akışı geride)"],
  akilliPara:   [(e, i) => i > 60 && e[i].close >= hi(e, i, 60) * 0.97 && cmf(e, i) < -0.05, "Akıllı para çıkışı (zirveye yakın, CMF20 < −0,05)"],
  hacimsizZirve:[(e, i) => i > 60 && e[i].close >= hi(e, i, 20) && avgV(e, i, 5) < avgV(e, i - 5, 50) * 0.7, "Hacimsiz zirve (5 gün hacim < 50 gün ortalamanın %70'i)"],
  dagitim:      [(e, i) => { if (i < 30) return false; let n = 0; for (let k = i - 14; k <= i; k++) if (e[k].close < e[k - 1].close * 0.995 && (e[k].volume || 0) > (e[k].volAvg || 0) * 1.2) n++; return n >= 4; }, "Dağıtım günleri (15 günde ≥4 hacimli düşüş)"],
  macdAyi:      [(e, i) => !!e[i].macdBearX && e[i].macdLine > 0, "MACD sıfır üstünde ayı kesişimi"],
  ma20Kirilim:  [(e, i) => i > 1 && e[i].close < e[i].ma20 && e[i - 1].close >= e[i - 1].ma20, "MA20 aşağı kırılımı"],
  stDonus:      [(e, i) => !!e[i].stFlipDn, "Supertrend aşağı dönüşü"],
  mfiDonus:     [(e, i) => i > 1 && e[i - 1].mfi >= 80 && e[i].mfi < 80, "MFI 80 altına dönüş"],
  ciftTepe:     [(e, i) => { if (i < 45) return false; const w = e.slice(i - 40, i); let a = -1, b = -1; w.forEach((r, k) => { if (a < 0 || r.high > w[a].high) a = k; }); w.forEach((r, k) => { if (Math.abs(k - a) >= 8 && Math.abs(r.high / w[a].high - 1) < 0.02 && (b < 0 || r.high > w[b].high)) b = k; }); if (b < 0) return false; const [p, q] = a < b ? [a, b] : [b, a]; let neck = Infinity; for (let k = p; k <= q; k++) neck = Math.min(neck, w[k].low); return e[i].close < neck && e[i - 1].close >= neck; }, "Çift tepe boyun kırılımı"],
  bbRet:        [(e, i) => i > 1 && e[i - 1].high > e[i - 1].bbU && e[i - 1].close < e[i - 1].bbU && e[i].close < e[i - 1].close, "Bollinger üst bant reddi"],
  adxYorgun:    [(e, i) => i > 6 && e[i - 5].adx > 30 && e[i].adx < e[i - 5].adx - 4 && e[i].close >= e[i - 5].close, "Trend yorgunluğu (ADX>30'dan düşüyor, fiyat hâlâ yukarıda)"],
  rsKirilim:    [(e, i, x) => { const R = x?.rs; if (!R || i < 21 || !(R[i] > 0)) return false; let m = 0, c = 0; for (let k = i - 20; k < i; k++) if (R[k] > 0) { m += R[k]; c++; } m = c ? m / c : 0; let m1 = 0, c1 = 0; for (let k = i - 21; k < i - 1; k++) if (R[k] > 0) { m1 += R[k]; c1++; } m1 = c1 ? m1 / c1 : 0; return R[i] < m && R[i - 1] >= m1; }, "Göreli güç kırılımı (endekse oranı 20 gün ortalamasının altına)"],
  oluKesisim:   [(e, i) => !!e[i].deathCross, "Ölüm kesişimi (MA50 < MA200, gecikmeli)"],
};
// Yükseliş öncesi (dip) formasyonları: aynanın öbür yüzü
export const YUKSELIS = {
  rsiPozUyumsuz:[(e, i) => i > 25 && e[i].close <= lo(e, i, 20) * 1.01 && e[i].rsi > lo(e, i, 20, r => r.rsi ?? 100) + 5, "RSI pozitif uyumsuzluk"],
  obvPozUyumsuz:[(e, i) => i > 25 && e[i].close <= lo(e, i, 20) * 1.02 && e[i].obv > lo(e, i, 20, r => r.obv ?? 0), "OBV pozitif uyumsuzluk (dipte birikim)"],
  akilliGiris:  [(e, i) => i > 60 && e[i].close <= lo(e, i, 60) * 1.05 && cmf(e, i) > 0.05, "Akıllı para girişi (dibe yakın, CMF20 > +0,05)"],
  sikisma:      [(e, i) => !!e[i].squeezeOff && e[i].close > e[i].bbM, "Sıkışma yukarı çözülmesi"],
  macdBoga:     [(e, i) => !!e[i].macdBullX && e[i].macdLine < 0, "MACD sıfır altında boğa kesişimi"],
  stYukari:     [(e, i) => !!e[i].stFlipUp, "Supertrend yukarı dönüşü"],
};

// Bir hisse için bugün tetiklenenler (bot bilgisi): { dusus: [ad...], yukselis: [ad...] }
export function erkenUyari(e, x = {}, i = e.length - 1) {
  const run = S => Object.entries(S).filter(([, [f]]) => { try { return f(e, i, x); } catch { return false; } }).map(([k]) => k);
  return { dusus: run(DUSUS), yukselis: run(YUKSELIS) };
}
// Piyasa geneli: genişlik uyumsuzluğu (endeks zirvede, MA50 üstündeki hisse oranı 15 gün öncesinden ≥10 puan düşük)
export function genislikUyumsuz(idx, br, i) { if (i < 20 || !idx[i] || br[i] == null || br[i - 15] == null) return false; return idx[i].close >= hi(idx, i, 20) * 0.99 && br[i] < br[i - 15] - 10; }
// PİYASA GENELİ ALARM: bir dedektörün bugün tetiklendiği hisse oranı, 2 yıllık günlük ortalamasının kat sayısı (bot/erken-uyari.json piyasa.<ad>.ort).
// Tek hissede gürültü olan formasyon, aynı anda yüzlerce hissede çıkınca piyasa dönüşünün öncüsü olabilir (Kasım 2026 dibi: RSI pozitif uyumsuzluk 4×).
export function piyasaAlarm(pay, ort, kat = 2) { return ort > 0 && pay >= ort * kat; }
