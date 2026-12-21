import { reqNFark, kelly } from "./qt.mjs";   /* 📐 gereken örnek sayısı (#241) · kesirli Kelly deneyi (#242) */
// 📐 PERFORMANS ATFI (2026-12-06): Eagle Trader işlemlerini POZİSYON bazında birleştirir ve kâr/zararı kaynaklarına ayırır.
// Neden: yarım kâr satışı (TP-yarı) ayrı işlem kaydediliyordu → bir pozisyon "1 kazanç + 1 başabaş kaybı" görünüyor,
// isabet/kurulum istatistiği ve 30 günlük duraklatma bozuk sayıyla karar veriyordu. Saf fonksiyonlar (ağ/gist yok).

// Pozisyon anahtarı: id (2026-12-06 sonrası) ya da sembol + açılış günü (eski kayıtlar; yarım satış ile kalanı aynı açılış gününü taşır)
const keyOf = t => t.id || `${t.sym}|${t.open}|${t.fut ? "F" : "S"}`;

// trades: en yeni başta (st.trades). pos: açık pozisyonlar → yarım satışı yapılmış ama kalanı açık olan pozisyon sayılmaz.
export function mergeTrades(trades, pos = {}) {
  const g = new Map();
  for (const t of trades || []) {
    const k = keyOf(t);
    if (!t.fut && pos[t.sym] && pos[t.sym].date === t.open) continue;   // kalanı hâlâ açık
    let m = g.get(k);
    if (!m) { m = { id: k, sym: t.sym, fut: !!t.fut, ...(t.vR != null ? { vR: t.vR } : {}), setup: t.setup || "?", open: t.open, close: t.close, pnl: 0, lot: 0, notional: 0, parts: 0, reasons: [], reason: t.reason, risk: t.risk || null, feat: t.feat || null, tag: t.tag || null, ver: t.ver || null }; g.set(k, m); }
    m.pnl += t.pnl || 0; m.lot += t.lot || 0; m.notional += (t.lot || 0) * (t.entry || 0); m.parts++;
    m.reasons.push(t.reason);
    if (String(t.close || "") >= String(m.close || "")) { m.close = t.close; m.reason = t.reason; }   // son parça = kapanış sebebi
    if (!m.risk && t.risk) m.risk = t.risk;
    if (m.kay == null && t.kay != null) m.kay = t.kay;   // giriş farkı (ilk tarama − giriş, %)
  }
  return [...g.values()].sort((a, b) => String(b.close || "").localeCompare(String(a.close || "")));
}

// Başlangıç riski (₺): kayıtta varsa o (lot × stop mesafesi); eski kayıtlarda yaklaşık: pozisyon değerinin %6'sı (2×ATR stop, BIST ortalaması)
export const riskOf = m => m.risk > 0 ? m.risk : Math.max(1, m.notional * 0.06);
export const rOf = m => m.pnl / riskOf(m);
const days = m => Math.max(1, Math.round((Date.parse(m.close) - Date.parse(m.open)) / 864e5));

// Kurulum karnesi: n, kazanan, isabet, toplam ₺, ortalama R, küçültülmüş (sıfıra çekilmiş) ortalama R, kâr faktörü
export function setupKarne(merged, k = 10) {
  const o = {};
  for (const m of merged) { if (m.fut) continue; const s = (o[m.setup] = o[m.setup] || { n: 0, w: 0, pnl: 0, rSum: 0, gw: 0, gl: 0 }); s.n++; if (m.pnl > 0) { s.w++; s.gw += m.pnl; } else s.gl -= m.pnl; s.pnl += m.pnl; s.rSum += rOf(m); }
  for (const s of Object.values(o)) { s.isabet = s.n ? s.w / s.n : 0; s.avgR = s.n ? s.rSum / s.n : 0; s.shrunkR = s.rSum / (s.n + k); s.pf = s.gl > 0 ? s.gw / s.gl : (s.gw > 0 ? Infinity : 0); }
  return o;
}

// Risk çarpanı ORTALAMA R ile (kullanıcı 2026-12-06): isabet oranı düşük/ödülü yüksek sistemde isabete bakmak yanlış (her kurulum ×0,6 alıyordu).
// R = pozisyon K/Z ÷ başlangıç riski. Küçük örnek sıfıra çekilir (k=10 sahte sıfır gözlem). Çarpan = 1 + 2 × küçültülmüş R, [0,5 · 1,5] aralığında.
export function riskMultR(setup, trades, pos) {
  const s = setupKarne(mergeTrades(trades, pos))[setup];
  if (!s || s.n < 3) return 1;
  return +Math.max(0.5, Math.min(1.5, 1 + 2 * s.shrunkR)).toFixed(2);
}

// Çıkış sebebine göre (birleşik pozisyonun SON sebebi)
export function exitKarne(merged) {
  const o = {}; for (const m of merged) { const k = m.reason || "?"; const e = (o[k] = o[k] || { n: 0, pnl: 0 }); e.n++; e.pnl += m.pnl; } return o;
}

// FAİZ ENGELİ: pozisyona bağlanan paranın nakitte kazanacağı faiz (fırsat maliyeti). İşlem bu engeli geçmiyorsa nakit daha iyi.
export function hurdle(merged, rate = 0.39) {
  const L = merged.filter(m => !m.fut && m.notional > 0); if (!L.length) return null;
  const n = L.length, sum = f => L.reduce((a, m) => a + f(m), 0);
  const notional = sum(m => m.notional) / n, hold = sum(days) / n, pnl = sum(m => m.pnl) / n, cost = sum(m => m.notional * rate * days(m) / 365) / n;
  return { n, notional, hold, pnl, cost, net: pnl - cost };
}

// Özellik katkısı (feat): her özellik için pozisyonlar üç dilime ayrılır → dilim başına n ve ortalama R. Ölçüm aracı; puanlamayı değiştirmez.
export function featKarne(merged, keys = ["conf", "krr", "er", "preMom", "rs", "dip", "breakout", "breadth"]) {
  const L = merged.filter(m => !m.fut && m.feat), out = {};
  for (const k of keys) {
    const v = L.filter(m => typeof m.feat[k] === "number").sort((a, b) => a.feat[k] - b.feat[k]); if (v.length < 9) continue;
    const t = Math.floor(v.length / 3), parts = [v.slice(0, t), v.slice(t, 2 * t), v.slice(2 * t)];
    out[k] = parts.map(p => ({ n: p.length, lo: p[0].feat[k], hi: p.at(-1).feat[k], avgR: p.reduce((a, m) => a + rOf(m), 0) / p.length }));
  }
  return out;
}

// Canlı bayrak karnesi (canliya-al): açılıştan sonraki, bayrağı taşıyan pozisyonlar → n, ort. R; geri alma ölçütü (p10) ile kıyas.
// Ölçüt ancak n ≥ min (varsayılan 20) olunca hüküm verir; öncesi "izleniyor".
/* 📐 KESİRLİ KELLY (deney KEL/KEL2, #242; qtmath kelly_bet_fraction): kurulumun kapanmış pozisyonlarından p ve b → risk çarpanı.
   p = Bayes (Beta 4,4) küçültülmüş isabet (riskMult ile aynı), b = ort. kazanç R / ort. kayıp R. Risk = kesir × f* (öntanım çeyrek Kelly);
   çarpan = risk / taban risk (cfg.risk, %1), en çok tavan (KEL 1: yalnız küçültür, KEL2 2). f* ≤ 0 → 0 (giriş yok). Kanıt < minN → 1 (değişmez). */
export function kellyCarpan(setup, merged, { kesir = 0.25, tavan = 1, minN = 10, baz = 0.01 } = {}) {
  const L = (merged || []).filter(m => !m.fut && m.setup === setup).map(rOf)   /* mergeTrades yalnız kapanmış pozisyonları verir (açık olan atlanır) → ileriye bakmaz */.filter(Number.isFinite); if (L.length < minN) return 1;
  const W = L.filter(r => r > 0), Ls = L.filter(r => r <= 0); if (!W.length || !Ls.length) return 1;
  const p = (W.length + 4) / (L.length + 8), b = (W.reduce((a, r) => a + r, 0) / W.length) / Math.max(1e-9, -Ls.reduce((a, r) => a + r, 0) / Ls.length), f = kelly(p, b);
  return f == null ? 1 : Math.max(0, Math.min(tavan, kesir * f / baz)); }
export function bayrakKarne(merged, acik = []) {
  return acik.map(b => { const vi = b.defter === "viop", rB = m => vi ? m.vR : rOf(m);   /* VİOP bayrağı VİOP işlemleriyle ölçülür (K/Z ÷ stop riski) */
    const L = merged.filter(m => vi ? m.fut && m.vR != null && m.open >= b.acilis : !m.fut && m.open >= b.acilis && String(m.tag || "").split(",").includes(b.bayrak)), n = L.length, avgR = n ? L.reduce((a, m) => a + rB(m), 0) / n : 0, min = b.geriAl?.n || 20, esik = b.geriAl?.avgR;
    /* 📐 gereken örnek (qtmath required_sample_size, #241): beklenti ile geri alma eşiği arasındaki farkı %95 tek yönlü güvenle ayırmak için kaç pozisyon.
       σ = bu bayrağın R dağılımı (≥ 5 poz), yoksa 1,5 R (Eagle Trader kapanmış pozisyon tipik σ'sı, temkinli) */
    const sR = n >= 5 ? Math.sqrt(L.reduce((a, m) => a + (rB(m) - avgR) ** 2, 0) / (n - 1)) : 1.5, gerek = b.beklenti?.avgR != null && esik != null ? reqNFark(sR, b.beklenti.avgR - esik) : null;
    /* ✅ KANIT KARNESİ (#255, ABD kanit.mjs): canlı ortalama R'nin tek yönlü %95 üst sınırı beklentinin altındaysa (n ≥ 30) "⚠ bozuluyor" */
    const ust95 = n >= 5 ? avgR + (1.645 + 2.5 / n) * sR / Math.sqrt(n) : null, kanit = n < 5 ? "veri az" : b.beklenti?.avgR == null ? "beklenti yok" : n >= 30 && ust95 < b.beklenti.avgR ? "⚠ bozuluyor" : avgR >= b.beklenti.avgR ? "tutuyor" : "izleniyor";
    return { bayrak: b.bayrak, acilis: b.acilis, n, avgR, sR, ust95, kanit, gerek: gerek != null ? Math.ceil(gerek) : null, beklenti: b.beklenti?.avgR ?? null, esik, durum: n < min ? `izleniyor (${n}/${min})` : esik != null && avgR < esik ? "GERİ ALMA ÖLÇÜTÜ TETİKLENDİ → kapatmayı öner" : "beklenti içinde" }; });
}

// Giriş farkı (ABD, 2026-12-07): girişten sonraki ilk taramada fiyat − giriş (%). Ortalama eksi → girişler fiyatın tepesinde (kayma maliyeti); kayma kararı bu veriyle.
export function kaymaKarne(merged) {
  const v = merged.filter(m => !m.fut && m.kay != null).map(m => m.kay).sort((a, b) => a - b), n = v.length;
  return { n, ort: n ? v.reduce((a, b) => a + b, 0) / n : null, med: n ? v[n >> 1] : null, eksi: n ? v.filter(x => x < 0).length / n * 100 : null };
}

// Birleşik pozisyon istatistiği (isabet, PF, beklenti) — perfStats'ın pozisyon bazlı hali
export function posStats(merged) {
  const L = merged.filter(m => !m.fut), n = L.length, w = L.filter(m => m.pnl > 0), gw = w.reduce((a, m) => a + m.pnl, 0), gl = -L.filter(m => m.pnl <= 0).reduce((a, m) => a + m.pnl, 0);
  return { n, winR: n ? w.length / n * 100 : 0, pf: gl > 0 ? gw / gl : (gw > 0 ? Infinity : 0), expc: n ? (gw - gl) / n : 0, avgR: n ? L.reduce((a, m) => a + rOf(m), 0) / n : 0 };
}

// 🔬 KAYIP OTOPSİSİ (#255, ABD otopsi.mjs): zararla kapanan işlem NEDEN kaybetti? İlk tutan sınıf: boşluk (zarar > 1,3 R: stop açılışta aşıldı) ·
// aynı/ertesi gün stop · zayıflama/sinyal çıkışı · başabaş (küçük zarar) · süre/vade sonu · diğer. Sıradaki deney en çok kaybettiren sınıfa hedeflenir.
export function otopsi(merged) {
  const out = {}, ekle = (k, m) => { const o = out[k] ||= { n: 0, pnl: 0, setup: {} }; o.n++; o.pnl += m.pnl; o.setup[m.setup] = (o.setup[m.setup] || 0) + 1; };
  for (const m of merged) { if (m.fut || !(m.pnl < 0)) continue; const r = rOf(m), why = String(m.reason || m.reasons?.at(-1) || ""), g = m.open && m.close ? Math.round((Date.parse(m.close) - Date.parse(m.open)) / 864e5) : null;
    ekle(r < -1.3 ? "boşluk (stop açılışta aşıldı)" : /SL|Zarar/.test(why) && g != null && g <= 1 ? "aynı/ertesi gün stop" : /SL|Zarar/.test(why) ? "stop" : /WEAK|SIG/.test(why) ? "zayıflama/sinyal çıkışı" : /BE/.test(why) ? "başabaş (küçük zarar)" : /ZAMAN|Vade/.test(why) ? "süre/vade sonu" : "diğer", m); }
  return Object.entries(out).map(([k, v]) => ({ sinif: k, ...v, pnl: Math.round(v.pnl) })).sort((a, b) => a.pnl - b.pnl);
}
