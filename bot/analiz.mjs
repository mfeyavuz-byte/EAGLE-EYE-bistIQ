// EAGLE EYE bot — analiz.mjs: saf analiz çekirdekleri: fiyat hareketi, kısa vade, fikir, uyumsuzluk, rejim (marketContext), teminat/sessiz liste.
// bot/run.mjs'ten davranış değiştirmeden taşındı (2026-12-13, kullanıcı onayı); run.mjs aynı adları dışa vermeye devam eder.
import { fetchDaily, fetchWeekly } from "./data.mjs";
import { enrichData, getHigherTrend, getSignals } from "./engine.mjs";
import { mcpCall } from "./mcp.mjs";
import { hmmSon } from "./qt.mjs";
import SECTORS from "./sectors.json" with { type: "json" };
import { xuPanik } from "./swing.mjs";
import syms from "./symbols.json" with { type: "json" };
import TEMJ from "./teminat.json" with { type: "json" };
import THEMES from "./themes.json" with { type: "json" };
import VIOPJ from "./viop.json" with { type: "json" };

const CONC = +(process.env.CONC || 8);

const sectorOf = sym => Object.entries(SECTORS).find(([, ss]) => ss.includes(sym))?.[0];
// BIST seansı: hafta içi 09:55–18:05 İstanbul. Dışındaysa YENİ pozisyon açılmaz.
const lv = s => { const p = s.price, d = Math.min(s.atr > 0 ? 2 * s.atr : p * 0.03, p * 0.08), f = v => +v.toFixed(2); return s.signal === "SAT" ? { stop: f(p + d), tgt: f(Math.max(0.01, p - 2 * d)) } : { stop: f(p - d), tgt: f(p + 2 * d) }; };
// MUM YAPILARI (Dantes videosu; 2 yıl BIST ölçümünde TEK BAŞINA avantajı yok → yalnız GÜÇ KADEMESİNDE teyitlerden biri, mesajda adı geçmez).
// Son mum = değerlendirilen gün. bobin: önceki 4–6 mum ardışık zıt renk, gövdeli (gövde/aralık ≥0.45), boyları benzer (≤4×); kırılım mumu
// kutunun (iğneler dahil) dışına güçlü kapanış. at nalı: kırmızı-yeşil-kırmızı-YEŞİL, 4. en büyük gövde, 2≈3 küçük, 1 ortada (düşüşte tersi).
function candlePatterns(a) {
  const j = a.length - 1, out = { up: false, dn: false }; if (j < 8) return out;
  const body = b => Math.abs(b.close - b.open), rng = b => Math.max(1e-9, b.high - b.low), G = b => b.close > b.open, R = b => b.close < b.open, t = a[j];
  for (const n of [6, 5, 4]) {
    const box = a.slice(j - n, j); let ok = box.every(b => body(b) / rng(b) >= 0.45 && b.close !== b.open);
    for (let k = 1; ok && k < n; k++) if (G(box[k]) === G(box[k - 1])) ok = false;
    const bs = box.map(body); if (!ok || Math.max(...bs) / Math.max(1e-9, Math.min(...bs)) > 4) continue;
    const top = Math.max(...box.map(b => b.high)), bot = Math.min(...box.map(b => b.low)), avgB = bs.reduce((x, y) => x + y, 0) / n, strong = body(t) / rng(t) >= 0.6 && body(t) >= avgB;
    if (t.close > top && G(t) && (strong || t.open > top)) out.up = true;
    if (t.close < bot && R(t) && (strong || t.open < bot)) out.dn = true;
    break;
  }
  const [m1, m2, m3, m4] = [a[j - 3], a[j - 2], a[j - 1], t], [b1, b2, b3, b4] = [m1, m2, m3, m4].map(body), mid = Math.max(b2, b3) / Math.max(1e-9, Math.min(b2, b3)) <= 1.5;
  if (R(m1) && G(m2) && R(m3) && G(m4) && b4 > b1 && b1 > Math.max(b2, b3) && mid) out.up = true;
  if (G(m1) && R(m2) && G(m3) && R(m4) && b4 > b1 && b1 > Math.max(b2, b3) && mid) out.dn = true;
  return out;
}
// GÜÇ KADEMESİ: AL'de 4 teyitten en az 2'si → GÜÇLÜ AL; SAT'ta gün ≤−%4 → GÜÇLÜ SAT (ölçüme göre). Teyitler (ölçülenler + video): güven ≥85 (backtest: 85+ grubu en iyi) · mum yapısı (bobin/at nalı)
// · gün kapanışı (AL: ≥+%4, tepeye yakın, hacimli — ölçüm +; SAT: gün ≤−%4 — ölçüm: düşüş sürüyor) · trend (AL: MA50>MA200 ve fiyat MA50 üstü
// — Stage-2 mantığı; SAT: MA50<MA200 ve fiyat MA50 altı).
// ÖLÇÜM (12 ay, her 3 günde tarama, 10g getiri − piyasa): GÜÇLÜ AL +%1.60 (yarılar +1.70/+1.49) vs AL +%0.30 (+1.54/−0.93).
// SAT teyitleri tek tek: gün ≤−%4 −%0.88 (−1.76/−0.00) ✓ · güven≥85 +0.10 · düşüş trendi +0.03 · mum yapısı aşağı +7.0 (n=6, ters!) → GÜÇLÜ SAT = SAT + gün ≤−%4.
function tierOf(s) {
  if (s.signal === "SAT") return s.bigDrop ? "GÜÇLÜ SAT" : "SAT";
  return [(s.confidence || 0) >= 85, !!s.pUp, !!s.strongClose, !!s.trendUp].filter(Boolean).length >= 2 ? "GÜÇLÜ AL" : "AL";
}
// 📑 VİOP (2026-11-30): kontrat kodu F_<DAYANAK><AAYY>. Pay vadeli her ay, endeks (XU030) çift aylar; vade = ayın son iş günü (resmi tatiller bot/tatil.json ile düşülür; arifede 13:00).
/* 📊 2026-12-14 #298 BIST SEKTÖR ENDEKSLERİ (Yahoo XXXX.IS; seyrek günlük seri saatlikten toplanır): grafik dosyası + teknik motor. TradingView Türkiye tarayıcısı yalnız XBANK döndürüyordu. */
const SEKTOR = [["XBANK", "Bankacılık"], ["XUSIN", "Sınai"], ["XHOLD", "Holding"], ["XELKT", "Elektrik"], ["XGIDA", "Gıda"], ["XULAS", "Ulaştırma"], ["XTCRT", "Ticaret"], ["XMANA", "Metal ana"], ["XMESY", "Metal eşya"], ["XKMYA", "Kimya"], ["XINSA", "İnşaat"], ["XILTM", "İletişim"], ["XSGRT", "Sigorta"], ["XGMYO", "GYO"], ["XBLSM", "Bilişim"], ["XTEKS", "Tekstil"], ["XTRZM", "Turizm"], ["XUTEK", "Teknoloji"], ["XMADN", "Madencilik"], ["XKAGT", "Kağıt"], ["XTAST", "Taş toprak"], ["XSPOR", "Spor"], ["XUHIZ", "Hizmetler"], ["XUMAL", "Mali"]];
const VIOPSET = new Set(VIOPJ.list), EXTRA = ["XU030", "XTUMY", "USDTRY", "XAU", "XAG", "XPD"], ANAME = { XU030: "BIST 30 (VİOP endeks dayanağı)", XTUMY: "BIST TÜM-100", USDTRY: "ABD doları / TL", XAU: "Altın/USD", XAG: "Gümüş/USD", XPD: "Paladyum/USD" , ...Object.fromEntries(SEKTOR.map(([k, n]) => [k, n + " endeksi"]))};   // 2026-12-06: kullanıcı adı (VİOP hariç her yerde)
// VADE KURALI (2026-12-01): kontrat ayın son iş gününde biter; o gün 18:15'ten (seans sonu) sonra BİTMİŞ sayılır → sonraki vade.
// Aynı anda 3 vade işlem görür: pay vadeli ardışık 3 ay · endeks (XU030) ardışık 3 çift ay. viopCodes → [en yakın, sonraki, sonraki].
let TEM = TEMJ.rows || {};
async function temRefresh(st) {
  if (!st || (st.tem?.d && Date.now() - st.tem.d < 6 * 864e5)) return false;
  try { const r = await fetch("https://gedik.com/urunler/viop", { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(25000) }); if (!r.ok) return false;
    const m = (await r.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (!m) return false; const rows = {};
    const walk = x => { if (Array.isArray(x)) return x.forEach(walk); if (!x || typeof x !== "object") return; const k = x["Kontrat Adı"];
      if (k && k !== "Kontrat Adı" && !rows[k]) { const pk = Object.keys(x).find(q => /PSR/.test(q)), p = parseFloat(String(x[pk] || "").replace(",", ".")); if (p > 0 && p < 1) rows[k] = p; }
      Object.values(x).forEach(walk); };
    walk(JSON.parse(m[1])); if (Object.keys(rows).length < 40 || !rows.XU030D || !rows.THYAO) { console.log("Teminat tablosu şüpheli — eski kalıyor"); return false; }
    // Takasbank oranı (kullanıcı listesi) esas: Gedik oranı değiştiyse Takasbank oranı AYNI ORANDA güncellenir; Takasbank oranı olmayanlarda (src kurum) Gedik oranı. Kurlar/endeksler alınmaz.
    const N = {}; let ch = 0; for (const [k, r] of Object.entries(TEM)) { const gn = rows[k]; if (!gn) { N[k] = r; continue; }
      const p = r.src === "takasbank" && r.g ? +(r.p * gn / r.g).toFixed(5) : gn; if (Math.abs(p - r.p) > 1e-6) ch++; N[k] = { ...r, p, g: gn }; }
    st.tem = { d: Date.now(), rows: N }; TEM = N; console.log(`Teminat tablosu tazelendi: ${Object.keys(N).length} kontrat, ${ch} değişti`); return true; } catch (e) { console.error("Teminat:", e.message); return false; }
}
// VİOP sanal pozisyon değeri: teminat + K/Z (vadeli fiyat ≈ spot × (1 + faiz × kalan gün/365))
function xiInd(R) { const c = R.map(b => b.close), n = c.length, ema = p => { const k = 2 / (p + 1), o = []; c.forEach((v, i) => o.push(i ? v * k + o[i - 1] * (1 - k) : v)); return o; };
  const rsi = Array(n).fill(null); let g = 0, l = 0; for (let i = 1; i < n; i++) { const d = c[i] - c[i - 1]; if (i <= 14) { g += Math.max(d, 0); l += Math.max(-d, 0); if (i === 14) { g /= 14; l /= 14; rsi[i] = 100 - 100 / (1 + g / (l || 1e-9)); } continue; } g = (g * 13 + Math.max(d, 0)) / 14; l = (l * 13 + Math.max(-d, 0)) / 14; rsi[i] = 100 - 100 / (1 + g / (l || 1e-9)); }
  const bb = i => { if (i < 19) return null; const s_ = c.slice(i - 19, i + 1), m = s_.reduce((a, b) => a + b, 0) / 20, sd = Math.sqrt(s_.reduce((a, b) => a + (b - m) ** 2, 0) / 20); return { m, u: m + 2 * sd, l: m - 2 * sd }; };
  const tr = R.map((b, i) => i ? Math.max(b.high - b.low, Math.abs(b.high - c[i - 1]), Math.abs(b.low - c[i - 1])) : b.high - b.low), atr = i => { if (i < 14) return 0; let s = 0; for (let k = i - 13; k <= i; k++) s += tr[k]; return s / 14; };
  const e9 = ema(9), e21 = ema(21), X = {
    // ⚡ 2026-12-06 (kullanıcı: "XU030 ani dönüşleri hassas yakalasın"): son 1 saatin (12 mum) dibinden/tepesinden ≥1,5 ATR geri dönüş, dönüş mumu yönde kapanır
    // ve bir önceki mum hâlâ uçtaydı (gecikmesiz ilk mum). xiStats ile 60 gün × 3 dönem ölçülür; kenar yoksa ekranda "bilgi" yazar.
    "Ani dönüş": i => { if (i < 26) return 0; const a = atr(i); if (!(a > 0)) return 0; let lo = Infinity, hi = -Infinity; for (let k = i - 12; k < i; k++) { lo = Math.min(lo, R[k].low); hi = Math.max(hi, R[k].high); }
      if (c[i] - lo >= 1.5 * a && c[i] > R[i].open && c[i - 1] - lo < 0.8 * a) return 1; if (hi - c[i] >= 1.5 * a && c[i] < R[i].open && hi - c[i - 1] < 0.8 * a) return -1; return 0; },
    "RSI dönüşü": i => rsi[i - 1] < 30 && rsi[i] >= 30 ? 1 : rsi[i - 1] > 70 && rsi[i] <= 70 ? -1 : 0,
    "Bollinger bant dönüşü": i => { const a = bb(i - 1), b = bb(i); if (!a || !b) return 0; return R[i - 1].low <= a.l && c[i] > b.l && c[i] > R[i].open ? 1 : R[i - 1].high >= a.u && c[i] < b.u && c[i] < R[i].open ? -1 : 0; },
    "EMA9/21 kesişimi": i => e9[i - 1] <= e21[i - 1] && e9[i] > e21[i] ? 1 : e9[i - 1] >= e21[i - 1] && e9[i] < e21[i] ? -1 : 0 };
  return { c, n, rsi, bb, e9, e21, X };
}
function marketContext(signals, idxRows, xuNow, off = {}) {   // off.rs: yalnız sadeleştirme testi
  const idxRet60 = idxRows.length >= 60 ? (idxRows[idxRows.length - 1].close - idxRows[idxRows.length - 60].close) / idxRows[idxRows.length - 60].close * 100 : 0;
  const _xc = idxRows.map(r => r.close);
  const xuMA200 = _xc.length >= 200 ? _xc.slice(-200).reduce((a, b) => a + b, 0) / 200 : null;
  const bearRegime = !!(xuMA200 && xuNow && xuNow < xuMA200);
  const _al = signals.filter(s => s.signal === "AL").length, _sa = signals.filter(s => s.signal === "SAT").length;
  const breadth = (_al + _sa) ? _al / (_al + _sa) : 0.5;
  const _rr = [];
  for (let k = Math.max(1, _xc.length - 20); k < _xc.length; k++) _rr.push((_xc[k] - _xc[k - 1]) / _xc[k - 1]);
  const _m = _rr.reduce((a, b) => a + b, 0) / (_rr.length || 1), sd = Math.sqrt(_rr.reduce((a, b) => a + (b - _m) ** 2, 0) / (_rr.length || 1)) * Math.sqrt(252);
  const volScale = +Math.max(0.5, Math.min(1.3, sd > 0 ? 0.20 / sd : 1)).toFixed(2);
  for (const s of signals) s.rs = +((s.ret60 || 0) - idxRet60).toFixed(1);   // endekse göre fazla getiri
  const n0 = signals.length;
  if (!off.rs) signals = signals.filter(s => s.signal !== "AL" || s.dip || s.rs > -3);     // endeksten belirgin zayıf AL'ı ele (dip hariç)
  // Sektör gücü: ortalama RS'in medyan üstündeki sektörler "güçlü"
  const secRS = {}, secN = {};
  for (const s of signals) { const sec = sectorOf(s.sym); if (sec) { secRS[sec] = (secRS[sec] || 0) + s.rs; secN[sec] = (secN[sec] || 0) + 1; } }
  const secAvg = Object.fromEntries(Object.keys(secRS).map(k => [k, secRS[k] / secN[k]]));
  const _sv = Object.values(secAvg).sort((a, b) => b - a); const _med = _sv.length ? _sv[Math.floor(_sv.length / 2)] : 0;
  for (const s of signals) { const sec = sectorOf(s.sym); s.secStrong = !!(sec && secAvg[sec] != null && secAvg[sec] >= _med); s.secWeak = !!(sec && secAvg[sec] != null && secAvg[sec] < _med); s.leader = s.signal === "AL" && s.rs >= 5 && !!s.aboveMa50; }
  return { signals, bearRegime, breadth, volScale, idxRet60, xuMA200, sd, rsCut: n0 - signals.length, xuPanik: xuPanik(idxRows), xuHmm: hmmSon(idxRows.map(r => r.close)) };
}

// Bilanço (kazanç) açıklamasına kalan gün — hisse başına günde 1 MCP sorgusu (st.earnC önbelleği); hata → null (fail-safe)
async function earnDays(sym, st) {
  const d = new Date().toISOString().slice(0, 10);
  if (st) { if (!st.earnC || st.earnC.d !== d) st.earnC = { d, m: {} }; if (sym in st.earnC.m) return st.earnC.m[sym]; }
  let v = null;
  try { const e = await mcpCall("get_earnings", { symbol: sym, market: "bist" }); if (e?.next_earnings_date) { const n = Math.round((Date.parse(e.next_earnings_date) - Date.now()) / 864e5); if (n >= 0) v = n; } } catch {}
  if (st) st.earnC.m[sym] = v;
  return v;
}
const earnTag = n => n != null && n <= 3 ? ` · ⚠ bilanço ${n} gün` : "";

// ---------- TAKİP LİSTESİ (kullanıcının hisseleri) — her raporda AYRI mesaj + tetik geçilince ANINDA uyarı ----------
// Kural botun kendisi: yalnız kalite filtrelerini geçen canlı sinyal AL/SAT sayılır; diğerleri BEKLE + tetik/destek seviyeleri.
async function ideaFor(sym, signals, bearRegime, st) {
  try {
    const d = await fetchDaily(sym); if (d.length < 60) return { sym, text: `${sym}: veri alınamadı (sembol doğru mu? BIST kodu yazın, örn. THYAO)` };
    const w = await fetchWeekly(sym), ed = enrichData(d), e = ed[ed.length - 1], k = getSignals(ed, getHigherTrend(w), w);
    const j = d.length - 1, c = d[j].close, chg = j > 0 ? (c / d[j - 1].close - 1) * 100 : null, prev = d.slice(Math.max(0, j - 20), j), hi20 = Math.max(...prev.map(b => b.high));
    const ma20 = d.slice(Math.max(0, j - 19), j + 1).reduce((x, b) => x + b.close, 0) / Math.min(20, j + 1), live = signals.find(s => s.sym === sym);
    const trend = e.ma50 && e.ma200 ? (c > e.ma50 && e.ma50 > e.ma200 ? "yükseliş" : c < e.ma50 && e.ma50 < e.ma200 ? "düşüş" : "yatay/karışık") : "belirsiz";
    let head, trig = null, mark;   // trig: { t: tür, hit: geçildi mi, text }
    const why = k && k.final !== "NÖTR" ? ` (motor ${k.final} puan ${k.confidence}, kalite filtresini geçmedi)` : "";
    if (live?.signal === "AL") { mark = tierOf(live).startsWith("GÜÇLÜ") ? "🟢🟢" : "🟢"; head = `${mark} ${tierOf(live)} (bot sinyali · puan ${live.confidence})`; }
    else if (live?.signal === "SAT") { mark = tierOf(live).startsWith("GÜÇLÜ") ? "🔴🔴" : "🔴"; head = `${mark} ${tierOf(live)} (bot sinyali · puan ${live.confidence})`; trig = { t: "ma20", hit: c > ma20, text: `MA20 ${ma20.toFixed(2)}₺ üstüne çıktı (SAT'tan ilk dönüş teyidi)` }; }
    else if (trend === "düşüş" && e.ma50) { mark = "⚪"; head = `⚪ BEKLE${why}`; trig = { t: "ma50", hit: c > e.ma50, text: `MA50 ${e.ma50.toFixed(2)}₺ üstüne çıktı (düşüş trendinden çıkış denemesi)` }; }
    else { mark = "⚪"; head = `⚪ BEKLE${why}`; trig = { t: "hi20", hit: c > hi20, text: `20g zirve ${hi20}₺ üstüne çıktı (alım tetiği)` }; }
    const en = await earnDays(sym, st);
    // SADE SEVİYELER (AL/SAT mesajıyla aynı kural: stop 2×ATR, hedef 2R). BEKLE'de giriş = alım tetiği.
    let tr = 0; for (let q = j - 13; q <= j; q++) tr += Math.max(d[q].high - d[q].low, Math.abs(d[q].high - d[q - 1].close), Math.abs(d[q].low - d[q - 1].close));
    const atr = tr / 14, r2 = v => +v.toFixed(2);
    let lvl;
    if (live?.signal === "AL" || live?.signal === "SAT") { const l = lv(live); lvl = `giriş ${c}₺ · hedef ${l.tgt}₺ · stop ${l.stop}₺${live.signal === "SAT" ? " (elde varsa çık)" : ""}`; }
    else { const g = trig?.t === "ma20" ? ma20 : trig?.t === "ma50" ? e.ma50 : hi20, dd = Math.min(atr > 0 ? 2 * atr : g * 0.03, g * 0.08); lvl = `alım tetiği ${r2(g)}₺ → hedef ${r2(g + 2 * dd)}₺ · stop ${r2(g - dd)}₺ (tetik gelmeden alma)`; }
    // ⚡ kısa vade durumu (gün sonu ölçümlü listeler)
    // KISA VADE YÖNÜ (yalnız ölçülmüş kurallar; 3 günlük ufuk): ↗ dönüş günü toparlanan / güçlü kapanış · ↘ sert düşüş · → sinyal yok
    const K = await shortTermC(), kv = !K ? "→ veri yok" : K.weakSet.has(sym) ? "↘ zayıf (gün ≤−%4, düşüş sürebilir)"
      : K.rev && K.top.some(x => x.sym === sym) ? "↗ dönüş günü güçlü toparlanan" : K.strong.some(x => x.sym === sym) ? "↗ güçlü kapanış"
      // GÜN İÇİ ÖLÇÜMÜ (2 yıl saatlik): endeks ≤−%1 iken hisse ≥+%1 → sonraki 3 günde piyasaya −%1.0 (eğitim −0.75 / test −1.47) — tek başına yükseliş sürmüyor
      : K.xDay <= -1 && chg != null && chg >= 1 ? "↘ endeks düşerken yükseliyor (ölçüm: 3 günde piyasanın ~%1 gerisinde kalma eğilimi)" : "→ belirgin kısa vade sinyali yok";
    const isIdx = /^X(BANK|U\d{3}|USIN|UMAL|UHIZ|ELKT|ILTM|GIDA|HOLD|TEKS|KMYA|METL|ULAS|TRZM|SGRT|SPOR)$/.test(sym);   // endeks: puan, ₺ değil
    const out_ = { sym, c, chg, trig, mark, text: `${mark} ${sym} ${c}₺ (${chg == null ? "?" : (chg >= 0 ? "+" : "") + chg.toFixed(2) + "%"}) — ${head.split(" (")[0].replace(/^\S+ /, "")}${earnTag(en)}\n   Kısa vade: ${kv}\n   ${lvl}${trend === "düşüş" && !live ? " · ana trend düşüş" : ""}` };
    const wm = wma200Status(w); if (wm) out_.text += "\n   " + wm.t;
    const pa = paCore(d); for (const x of pa.al.filter(x => !isMuted("EW:" + x.k))) out_.text += `\n   📐 ${x.why} → AL (${x.k === "W3" || x.k === "TRI" ? "20g" : "10g"}) · giriş ${c}₺ · hedef ${x.tgt}₺ · stop ${x.stop}₺ (ölçüm ${x.m})`;
    const tf = trendFlags(d);
    if (tf.s52) out_.text += `\n   📈 52 hafta zirvesi kırıldı → AL (ölçüm 10g +%0.8 · 20g +%1.3 · 60g +%2.6; 5 yılda her vadede ✓)`;
    if (tf.tt) out_.text += `\n   ✅ Trend şablonunda (fiyat>MA50>MA150>MA200, zirveye yakın) → tut/al (ölçüm 20g +%0.9 · 60g +%2.0)${tf.ttp ? " · bugün MA50'ye çekildi (60g +%1.35)" : ""}`;
    for (const x of pa.sat) out_.text += `\n   🔴 ${x.why} · seviye ${x.lv}₺ (ölçüm ${x.m})`;
    for (const x of pa.warn) out_.text += `\n   ⚠ ${x.t}`;
    if (isIdx) out_.text = out_.text.replace(/₺/g, "");
    out_.atr = atr;
    return out_;
  } catch (err) { return { sym, text: `${sym}: hata (${err.message})` }; }
}
function zigzag(a, thr) {   // nedensel: pivot, ters yönde thr oranında hareketle ONAYLANIR (at = onay günü)
  const P = []; let dir = 0, hi = a[0]?.high, hiI = 0, lo = a[0]?.low, loI = 0, ep = 0, ei = 0;
  for (let j = 1; j < a.length; j++) { const h = a[j].high, l = a[j].low;
    if (dir === 0) {   // yön belli değil: baştan beri tepe ve dibi ayrı izle, ilk thr hareketi yönü belirler
      if (h > hi) { hi = h; hiI = j; } if (l < lo) { lo = l; loI = j; }
      if (l <= hi * (1 - thr) && hiI < j) { P.push({ i: hiI, p: hi, t: "H", at: j }); dir = -1; ep = l; ei = j; }
      else if (h >= lo * (1 + thr) && loI < j) { P.push({ i: loI, p: lo, t: "L", at: j }); dir = 1; ep = h; ei = j; }
      continue; }
    if (dir === 1) { if (h > ep) { ep = h; ei = j; } else if (l <= ep * (1 - thr)) { P.push({ i: ei, p: ep, t: "H", at: j }); dir = -1; ep = l; ei = j; } }
    else { if (l < ep) { ep = l; ei = j; } else if (h >= ep * (1 + thr)) { P.push({ i: ei, p: ep, t: "L", at: j }); dir = 1; ep = h; ei = j; } } }
  return P;
}
// a: günlük mumlar (son mum = değerlendirilen gün). Döner: { al: [{k, why, stop, tgt, ...}], warn: [{k, t}] }
function paCore(a) {
  a = (a || []).filter(b => b.close != null && b.high != null && b.low != null); const j = a.length - 1, out = { al: [], sat: [], warn: [] }; if (j < 130) return out;
  const c = a.map(b => b.close), sm = (n, e) => c.slice(e - n + 1, e + 1).reduce((p, v) => p + v, 0) / n, r2 = v => +v.toFixed(2);
  const hi120 = Math.max(...a.slice(j - 120, j + 1).map(b => b.high)), dd = (c[j] / hi120 - 1) * 100;
  const lo60 = Math.min(...a.slice(j - 60, j + 1).map(b => b.low)), loIdx = j - 60 + a.slice(j - 60, j + 1).findIndex(b => b.low === lo60);
  const v20 = a.slice(j - 20, j).reduce((p, b) => p + (b.volume || 0), 0) / 20, vr = (a[j].volume || 0) / (v20 || 1);
  const lvl = (stop, tgt) => { const st = Math.max(stop, c[j] * 0.92); return { stop: r2(st), tgt: r2(Math.max(c[j] * 1.02, Math.min(tgt ?? c[j] + 2 * (c[j] - st), c[j] * 1.25))) }; };
  const Z6 = zigzag(a, 0.06), Z10 = zigzag(a, 0.10);
  // ELLIOTT ABC (önce %10, yoksa %6)
  const up = c[j] > sm(50, j) && sm(50, j) > sm(50, j - 20), xu = p => c[j] > p && c[j - 1] <= p, xd = p => c[j] < p && c[j - 1] >= p;
  // ZİGZAG ABC (Elliott eğitimi "zigzag düzeltme": B, A'nın %38.2–78.6'sı kadar geri alır; %6'da ayrıca C = 0.618–1.618 × A)
  { const P = Z10.filter(p => p.at <= j); if (P.length >= 4) { const [x0, x1, x2, x3] = P.slice(-4);
    if (x0.t === "H" && up && x2.p < x0.p && x3.p < x1.p && xu(x2.p)) { const rB = (x2.p - x1.p) / (x0.p - x1.p);
      if (rB >= 0.382 && rB <= 0.786) out.al.push({ k: "ABC", why: "Elliott zigzag ABC bitti (yükselen trend, 10 gün)", m: "10g +%0.7 (2017→2026, 3 dönemde de +) · 2021 ortasından beri +%0.05, kanıt zayıf", ...lvl(x3.p * 0.99) }); } } }
  { const P = Z10.filter(p => p.at <= j);
    // 5. DALGA (%10): l0<h1, l2>l0, h3>h1, 3. dalga > 1. dalga, 4. dalga 1. dalgaya GİRMEDİ, 4. dalga 3'ün %23.6–50'si → 4. dalga dibi bugün onaylandı
    if (P.length >= 5) { const [l0, h1, l2, h3, l4] = P.slice(-5);
      if (l0.t === "L" && l2.p > l0.p && h3.p > h1.p && h3.p - l2.p > h1.p - l0.p && l4.p > h1.p && l4.at === j) { const r4 = (h3.p - l4.p) / (h3.p - l2.p);
        if (r4 >= 0.236 && r4 <= 0.5) out.al.push({ k: "W5", why: "Elliott 5. dalga başlangıcı (son dalga, ≤10 gün)", m: "3g +%0.8 · 10g +%2.4 (5 yılda 3 dönemde de +)", ...lvl(Math.max(l4.p * 0.99, h1.p), l4.p + (h1.p - l0.p)) }); } }
    // İTKİ BİTTİ (%10): 5 dalga yükseliş (3. dalga en kısa değil) sonrası 4. dalga dibi aşağı kırıldı → SAT
    if (P.length >= 6) { const [l0, h1, l2, h3, l4, h5] = P.slice(-6), w1 = h1.p - l0.p, w3 = h3.p - l2.p, w5 = h5.p - l4.p;
      if (l0.t === "L" && l2.p > l0.p && h3.p > h1.p && l4.p > h1.p && h5.p > h3.p && !(w3 < w1 && w3 < w5) && xd(l4.p)) out.sat.push({ k: "IMP", why: "Elliott 5 dalga yükseliş bitti, 4. dalga dibi kırıldı → SAT/çık", m: "20g −%3.4 (5 yılda 3 dönemde de −)", lv: r2(l4.p) }); }
    // ÜÇGEN (%10): son 5 pivot daralıyor (alçalan tepeler + yükselen dipler) → son tepe kırılırsa AL, son dip kırılırsa SAT
    if (P.length >= 5) { const q = P.slice(-5), hs = q.filter(p => p.t === "H"), ls = q.filter(p => p.t === "L");
      if (hs.length >= 2 && ls.length >= 2 && hs.every((p, i) => !i || p.p < hs[i - 1].p) && ls.every((p, i) => !i || p.p > ls[i - 1].p)) {
        if (xu(hs.at(-1).p)) out.al.push({ k: "TRI", why: "Elliott üçgen yukarı kırıldı (20 gün)", m: "son 2 yıl 20g +%3.7 · 5 yılda karışık (2023–24 −%3.4)", ...lvl(ls.at(-1).p * 0.99, c[j] + (hs[0].p - ls[0].p)) });
        if (xd(ls.at(-1).p)) out.sat.push({ k: "TRI-", why: "Elliott üçgen aşağı kırıldı → SAT/uzak dur", m: "10g −%1.0 · 20g −%2.1 (5 yılda 3 dönemde de −)", lv: r2(ls.at(-1).p) }); } } }
  { const P = Z6.filter(p => p.at <= j);   // ELLIOTT 3. DALGA
    if (P.length >= 3 && dd > -20) { const [q0, q1, q2] = P.slice(-3);
      if (q0.t === "L" && q2.p > q0.p) { const rt = (q1.p - q2.p) / (q1.p - q0.p);
        if (rt >= 0.382 && rt <= 0.786 && c[j] > q1.p && c[j - 1] <= q1.p) out.al.push({ k: "W3", why: "Elliott 3. dalga başlangıcı (20 gün)", m: "10g +%0.6 · 20g +%1.0 (5 yılda 3 dönemde de +)", ...lvl(q2.p * 0.99, q2.p + 1.618 * (q1.p - q0.p)) }); } } }
  // DİP DÖNÜŞ görünümleri → uyarı
  const hh = (e, n) => Math.max(...a.slice(e - n, e).map(b => b.high));
  if (dd <= -25 && j - loIdx <= 10 && j - loIdx >= 2 && c[j] > hh(j, 5) && c[j - 1] <= hh(j - 1, 5)) out.warn.push({ k: "DIP", t: "dipten dönüş görünümü (≥%25 düşüş sonrası 5g tepe kırıldı) — ölçüm 20g −%1.0 (5 yıl): 10–20 gün tutmak için ALMA (1–3 gün ayrı)" });
  { const rs = rsiSeries(c), pl = Math.min(...c.slice(j - 40, j - 15)), pli = j - 40 + c.slice(j - 40, j - 15).indexOf(pl), cl = Math.min(...c.slice(j - 10, j + 1));
    if (dd <= -20 && cl < pl && rs[j - 10 + c.slice(j - 10, j + 1).indexOf(cl)] > rs[pli] + 3 && c[j] > a[j - 1].high) out.warn.push({ k: "DIV", t: "RSI pozitif uyumsuzluk — ölçüm 10g −%0.7 (5 yıl): dönüş teyidi değil, 10 gün tutmak için ALMA" }); }
  { const Ls = Z6.filter(p => p.t === "L" && p.at <= j).slice(-2), Hs = Z6.filter(p => p.t === "H" && p.at <= j);
    if (Ls.length === 2 && Ls[1].p > Ls[0].p * 1.01 && Ls[1].i - Ls[0].i <= 40 && dd <= -20) { const mid = Hs.filter(h => h.i > Ls[0].i && h.i < Ls[1].i).pop();
      if (mid && c[j] > mid.p && c[j - 1] <= mid.p) out.warn.push({ k: "W", t: "ikili dip / boyun kırılımı — ölçüm 10g −%1.4 (5 yıl): tuzak, 10 gün tutmak için ALMA" }); } }
  // DÜŞEN TREND KIRILIMI (pivot tepe: 5 sol / 5 sağ; j günü yalnız i ≤ j−5 bilinir)
  { const PH = []; for (let i = Math.max(5, j - 125); i <= j - 5; i++) { let ok = 1; for (let k = 1; k <= 5; k++) if (a[i - k].high >= a[i].high || a[i + k].high > a[i].high) { ok = 0; break; } if (ok) PH.push(i); }
    const K = PH.filter(i => i >= j - 120);
    if (K.length >= 2) { const i2 = K[K.length - 1]; let i1 = -1; for (let q = K.length - 2; q >= 0; q--) if (a[K[q]].high > a[i2].high * 1.03 && i2 - K[q] >= 10) { i1 = K[q]; break; }
      if (i1 >= 0) { const sl = (a[i2].high - a[i1].high) / (i2 - i1), L = x => a[i2].high + sl * (x - i2); let clean = 1; for (let x = i2 + 1; x < j; x++) if (c[x] > L(x)) { clean = 0; break; }
        if (clean && c[j] > L(j) && c[j - 1] <= L(j - 1)) out.warn.push(dd <= -20 && vr >= 1.5 ? { k: "DTK!", t: `düşen trend kırılımı (${r2(L(j))}₺) sert düşüş sonrası hacimli — ölçüm 10g −%1.6 (5 yıl): TUZAK riski, ALMA` }
          : { k: "DTK", t: `düşen trend kırılımı (${r2(L(j))}₺) — ölçüm zayıf (5 yıl 10g +%0.2): tek başına alım sebebi değil` }); } } }
  // ÇAKIŞMA: aynı gün dip/tuzak uyarısı varsa Elliott AL VERİLMEZ (ölçüm: çakışan 8 olay 10g −%6.7…−%9.6; temiz ABC 10g +%2.34, temiz üçgen 20g +%4.28)
  if (out.al.length && out.warn.some(w => ["DTK!", "DIP", "W", "DIV"].includes(w.k))) { out.warn.push({ k: "CAK", t: `${out.al.map(x => x.why).join(" / ")} var ama dip/tuzak uyarısıyla çakışıyor → AL VERİLMEDİ (çakışma ölçümü 5 yıl 10g −%1.8, son 2 yıl −%6.7…−%9.6)` }); out.al = []; }
  return out;
}
function rsiSeries(c) { const r = Array(c.length).fill(50); let g = 0, l = 0; for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1]; if (i <= 14) { g += Math.max(d, 0) / 14; l += Math.max(-d, 0) / 14; } else { g = (g * 13 + Math.max(d, 0)) / 14; l = (l * 13 + Math.max(-d, 0)) / 14; } if (i >= 14) r[i] = l ? 100 - 100 / (1 + g / l) : 100; } return r; }
// 📈 TREND / MOMENTUM KURULUMLARI (2026-11-28 vade ölçümü, 5 yıl / 3 dönem; hz.mjs ile birebir aynı tanım):
//  52 HAFTA ZİRVESİ KIRILIMI: bugünkü tepe son 250 günün tepesini aştı (dün aşmamıştı) → 3g +%0.39 · 10g +%0.78 · 20g +%1.29 · 60g +%2.60 (her vadede ✓)
//  TREND ŞABLONU (Minervini): fiyat > MA50 > MA150 > MA200, MA200 20 günde yükselen, 52h zirveye ≤%25, 52h dibin ≥%30 üstü → 10g +%0.51 · 60g +%2.00 ✓
//  + şablonda MA50'ye geri çekilme 60g +%1.35 · altın kesişim 20g +%0.99 · RSI14 70'i yukarı kesti 60g +%1.52 · 60g momentum ilk %10 60g +%1.20 / son %10 −%3.35
function trendFlags(a) {
  const j = a.length - 1, o = { s52: false, tt: false, ttp: false, gold: false, r70: false, ret60: null }; if (j < 260) return o;
  const c = a.map(b => b.close), sm = (n, e) => c.slice(e - n + 1, e + 1).reduce((p, v) => p + v, 0) / n, m50 = sm(50, j), m150 = sm(150, j), m200 = sm(200, j);
  const hi250 = Math.max(...a.slice(j - 250, j).map(b => b.high)), lo250 = Math.min(...a.slice(j - 250, j).map(b => b.low)), rs = rsiSeries(c);
  o.s52 = a[j].high > hi250 && a[j - 1].high <= Math.max(...a.slice(j - 251, j - 1).map(b => b.high));
  o.tt = c[j] > m50 && m50 > m150 && m150 > m200 && m200 > sm(200, j - 20) && c[j] >= hi250 * 0.75 && c[j] >= lo250 * 1.3;
  o.ttp = o.tt && a[j].low <= m50 * 1.02 && c[j] > m50;
  o.gold = m50 > m200 && sm(50, j - 1) <= sm(200, j - 1);
  o.r70 = rs[j] > 70 && rs[j - 1] <= 70; o.ret60 = (c[j] / c[j - 60] - 1) * 100;
  return o;
}
// 🔀 RSI UYUMSUZLUK (2026-11-29 ölçümü, günlük 5y, likit, 3 dönem; div2.mjs): dip/tepe pivotu = 3 sol / 3 sağ mum (j günü yalnız i ≤ j−3 bilinir),
// iki pivot arası 8–60 gün, RSI14 farkı > 2. NEGATİF + BOYUN (iki tepe arası dip kırıldı, son tepeden ≤15 gün): 1g −%0.39 · 3g −%0.64 · 5g −%0.79 (3 dönemde ✓) → KISA VADE SAT.
// POZİTİF + BOYUN (iki dip arası tepe aşıldı): 1g +%0.23 · 3g −%0.04 (karışık) — kullanıcı isteğiyle kısa vade AL listesinde, ölçümüyle; karne susturabilir.
// Düz klasik pozitif uyumsuzluk 3g −%0.43 (3 dönemde −) → AL olarak VERİLMEZ.
function divFlags(a) {
  const j = a.length - 1, o = { pdiv: false, ndiv: false, pdivM: false, ndivM: false }; if (j < 80) return o;
  const r = rsiSeries(a.slice(j - 300 < 0 ? 0 : j - 300).map(b => b.close)), off = j - 300 < 0 ? 0 : j - 300, R = i => r[i - off], c = i => a[i].close, K = 3, L = [], H = [];
  for (let i = j - 75; i <= j - K; i++) { let lo = 1, hi = 1; for (let q = 1; q <= K; q++) { if (a[i - q].low < a[i].low || a[i + q].low <= a[i].low) lo = 0; if (a[i - q].high > a[i].high || a[i + q].high >= a[i].high) hi = 0; } if (lo) L.push(i); if (hi) H.push(i); }
  if (L.length >= 2) { const i2 = L.at(-1), i1 = L.at(-2); if (i2 - i1 >= 8 && i2 - i1 <= 60 && a[i2].low < a[i1].low && R(i2) > R(i1) + 2 && j - i2 <= 15) { let nk = -1e9; for (let i = i1; i <= i2; i++) nk = Math.max(nk, c(i)); o.pdiv = c(j) > nk && c(j - 1) <= nk; } }
  if (H.length >= 2) { const i2 = H.at(-1), i1 = H.at(-2); if (i2 - i1 >= 8 && i2 - i1 <= 60 && a[i2].high > a[i1].high && R(i2) < R(i1) - 2 && j - i2 <= 15) { let nk = 1e9; for (let i = i1; i <= i2; i++) nk = Math.min(nk, c(i)); o.ndiv = c(j) < nk && c(j - 1) >= nk; } }
  // MACD (12/26) uyumsuzluğu — aynı dip/tepe ve boyun kuralı (2026-12-01; RSI'daki gibi ölçülmedi → bilgi)
  const e = (n => { const k = 2 / (n + 1), out = []; a.forEach((b, i) => out.push(i ? b.close * k + out[i - 1] * (1 - k) : b.close)); return out; }), e12 = e(12), e26 = e(26), M = i => e12[i] - e26[i], sc = Math.abs(c(j)) * 0.001;
  if (L.length >= 2) { const i2 = L.at(-1), i1 = L.at(-2); if (i2 - i1 >= 8 && i2 - i1 <= 60 && a[i2].low < a[i1].low && M(i2) > M(i1) + sc && j - i2 <= 15) { let nk = -1e9; for (let i = i1; i <= i2; i++) nk = Math.max(nk, c(i)); o.pdivM = c(j) > nk && c(j - 1) <= nk; } }
  if (H.length >= 2) { const i2 = H.at(-1), i1 = H.at(-2); if (i2 - i1 >= 8 && i2 - i1 <= 60 && a[i2].high > a[i1].high && M(i2) < M(i1) - sc && j - i2 <= 15) { let nk = 1e9; for (let i = i1; i <= i2; i++) nk = Math.min(nk, c(i)); o.ndivM = c(j) < nk && c(j - 1) >= nk; } }
  return o;
}
// 🎨 TEMA SEPETLERİ (The New Money listesinden, 2026-11-29; bot/themes.json — 18 tema, 147 hisse, eşit ağırlık; yalnız likit üyeler, tema ≥3 üye)
// ÖLÇÜM (5 yıl, theme.mjs; temalar 1 aylık getiriye göre sıralı): İLK 3 TEMA üyeleri 5g +%0.27 · 10g +%0.46 (net +0.22) ✓ (20g+ karışık) ·
// SON 3 TEMA üyeleri 5g −%0.34 · 10g −%0.58 · 20g −%1.01 · 60g −%2.10 (her vadede 3 dönemde ✓) · tek lider tema 10g+ karışık.
function themeCore(rows) {
  const by = new Map(rows.map(r => [r.sym, r])), av = a => a.length ? +(a.reduce((p, v) => p + v, 0) / a.length).toFixed(2) : null;
  const themes = Object.entries(THEMES).map(([n, mem]) => { const xs = mem.map(s => by.get(s)).filter(Boolean); if (xs.length < 3) return null;
    const lead = [...xs].sort((p, q) => (q.r21 ?? -1e9) - (p.r21 ?? -1e9))[0];
    return { n, k: xs.length, d1: av(xs.map(x => x.dr)), w1: av(xs.map(x => x.r5).filter(v => v != null)), m1: av(xs.map(x => x.r21).filter(v => v != null)), m3: av(xs.map(x => x.r63).filter(v => v != null)), lead: lead?.sym, mem: xs.map(x => x.sym) }; })
    .filter(t => t && t.m1 != null).sort((p, q) => q.m1 - p.m1);
  const pick = ts => ts.flatMap(t => t.mem.map(s => { const r = by.get(s); return { sym: s, c: r.c, atr: r.atr, dr: r.dr, theme: t.n }; }));
  return { themes, themeTop: themes.length >= 6 ? pick(themes.slice(0, 3)) : [], themeBot: themes.length >= 6 ? pick(themes.slice(-3)) : [] };
}
function shortCore(data, x) {
  if (!x || x.length < 2) return null;
  const xt = x.at(-1), xp = x.at(-2).close, rows = [];
  for (const [s, a] of Object.entries(data)) {
    const j = a.length - 1; if (j < 21 || istDayOf(a[j].ts) !== istDayOf(xt.ts)) continue;   // o gün işlem görmeyen hisse yok sayılır
    const t = a[j], pc = a[j - 1].close, v20 = a.slice(j - 20, j).reduce((p, b) => p + (b.volume || 0), 0) / 20; if (!pc || v20 * t.close < 5e6) continue;
    let tr = 0; for (let k = j - 13; k <= j; k++) tr += Math.max(a[k].high - a[k].low, Math.abs(a[k].high - a[k - 1].close), Math.abs(a[k].low - a[k - 1].close));
    // TRENDDE 3 GÜN DÜŞÜŞ (2026-11-28 ölçümü, günlük 2 yıl): MA50>MA200, fiyat MA50 üstü, 3 kapanış üst üste düşüş → 3g piyasaya +%0.26 (eğitim +0.24 / test +0.29)
    // KISA TREND (kullanıcı isteği 2026-11-28: uzun vadeli MA200 yerine): MA20 > MA50 ve MA50 son 10 günde yükseliyor.
    // Ölçüm: MA20 limit kısa trendle aynı gün +%0.61 / 3g +%0.57 (uzun: +0.58/+0.45) · 3g düşüş kısa +%0.22 (uzun +0.32; iki dönemde de +).
    let tr3 = false, m20l = null; if (j >= 70) { const cs = a.map(b => b.close), sm = (n, e = j) => cs.slice(e - n + 1, e + 1).reduce((p, v) => p + v, 0) / n, m20 = sm(20), m50 = sm(50), up = m20 > m50 && m50 > sm(50, j - 10);
      tr3 = up && cs[j] < cs[j - 1] && cs[j - 1] < cs[j - 2] && cs[j - 2] < cs[j - 3];
      // MA20 LİMİT (2026-11-28 ölçümü): yükselen trend (MA50>MA200, kapanış > MA20 > MA50) → ertesi gün MA20'ye gün içi dokunursa limit alım:
      // aynı gün piyasaya +%0.58 (eğitim +0.57 / test +0.60), 3g +%0.45, 5g +%0.41. Kapanıştan alımda avantaj YOK (+%0.03) → kazanç limit fiyattan.
      if (up && cs[j] > m20 && cs[j] / m20 - 1 <= 0.04) m20l = +m20.toFixed(2); }
    const pa = paCore(a), tf = trendFlags(a), dv = divFlags(a), a50 = j >= 50 ? t.close > a.slice(j - 49, j + 1).reduce((p, b) => p + b.close, 0) / 50 : null;
    const rr = n => j >= n ? +((t.close / a[j - n].close - 1) * 100).toFixed(2) : null;
    rows.push({ sym: s, r5: rr(5), r21: rr(21), r63: rr(63), a50, pa, tf, dv, c: t.close, dr: (t.close / pc - 1) * 100, pos: t.high > t.low ? (t.close - t.low) / (t.high - t.low) : 0.5, vr: v20 ? (t.volume || 0) / v20 : 0, rec: (t.close - t.low) / pc * 100, atr: tr / 14, avgVol: v20, tr3, m20l });
  }
  return { day: istDayOf(xt.ts), rev: xt.low <= xp * 0.99 && xt.close > xp, xDay: (xt.close / xp - 1) * 100, xLow: (xt.low / xp - 1) * 100,
    top: [...rows].sort((p, q) => q.rec - p.rec).slice(0, 10), strong: rows.filter(r => r.dr >= 4 && r.pos >= 0.8 && r.vr >= 1.5).sort((p, q) => q.dr - p.dr).slice(0, 10),
    pull3: rows.filter(r => r.tr3 && r.dr > -4).sort((p, q) => p.dr - q.dr).slice(0, 10),
    ma20: rows.filter(r => r.m20l && r.dr > -4).map(r => ({ sym: r.sym, c: r.c, lim: r.m20l, dist: (r.c / r.m20l - 1) * 100, stop: +(r.m20l - Math.min(r.atr, r.m20l * 0.05)).toFixed(2), tgt: +(r.m20l + Math.min(1.5 * r.atr, r.m20l * 0.075)).toFixed(2) })).sort((p, q) => p.dist - q.dist).slice(0, 8),
    ...themeCore(rows),
    movers: { up: [...rows].sort((p, q) => q.dr - p.dr).slice(0, 10).map(r => ({ sym: r.sym, c: r.c, dr: +r.dr.toFixed(2), vr: +r.vr.toFixed(1) })), down: [...rows].sort((p, q) => p.dr - q.dr).slice(0, 10).map(r => ({ sym: r.sym, c: r.c, dr: +r.dr.toFixed(2), vr: +r.vr.toFixed(1) })),
      vol: rows.filter(r => r.vr >= 2).sort((p, q) => q.vr - p.vr).slice(0, 10).map(r => ({ sym: r.sym, c: r.c, dr: +r.dr.toFixed(2), vr: +r.vr.toFixed(1) })) },
    br50: (() => { const q = rows.filter(r => r.a50 != null); return q.length >= 50 ? +(q.filter(r => r.a50).length / q.length * 100).toFixed(1) : null; })(),
    pdiv: rows.filter(r => r.dv.pdiv && r.dr > -4).sort((p, q) => q.dr - p.dr).slice(0, 8), ndiv: rows.filter(r => r.dv.ndiv).sort((p, q) => p.dr - q.dr).slice(0, 10),
    trend: rows.filter(r => r.tf.s52 || r.tf.tt || r.tf.gold || r.tf.r70).map(r => ({ sym: r.sym, c: r.c, dr: r.dr, atr: r.atr, ...r.tf })),
    mom: (() => { const q = rows.filter(r => r.tf.ret60 != null).sort((p, q) => q.tf.ret60 - p.tf.ret60), k10 = Math.floor(q.length / 10); return q.length >= 50 ? { top: q.slice(0, k10).map(r => ({ sym: r.sym, c: r.c, atr: r.atr, ret60: r.tf.ret60 })), bot: q.slice(-k10).map(r => ({ sym: r.sym, c: r.c, ret60: r.tf.ret60 })) } : { top: [], bot: [] }; })(),
    ew: rows.flatMap(r => r.pa.al.map(x => ({ sym: r.sym, c: r.c, dr: r.dr, atr: r.atr, ...x }))).sort((p, q) => ({ W5: 0, ABC: 1, TRI: 2, W3: 3 }[p.k] ?? 4) - ({ W5: 0, ABC: 1, TRI: 2, W3: 3 }[q.k] ?? 4) || q.dr - p.dr),
    paw: rows.flatMap(r => r.pa.warn.map(x => ({ sym: r.sym, c: r.c, dr: r.dr, ...x }))), ews: rows.flatMap(r => r.pa.sat.map(x => ({ sym: r.sym, c: r.c, dr: r.dr, ...x }))),
    weak: rows.filter(r => r.dr <= -4).sort((p, q) => p.dr - q.dr).slice(0, 10), weakSet: new Set(rows.filter(r => r.dr <= -4).map(r => r.sym)), ...rsi2Core(data, x) };
}
// RSI2 AŞIRI SATIM DÖNÜŞÜ (ABD botundan; BIST ölçümü 2 yıl): hisse 200g üstünde + RSI(2) < 5 → giriş kapanış, hedef 10g ort., stop −2 ATR, en çok 10 gün.
// YALNIZ XU100 kendi 200g ortalamasının ÜSTÜNDEYKEN: +%0.12 (rastgele −%0.27 → +%0.4 fark), %64 kazanma. ALTINDA −%10.9 → liste verilmez.
function rsi2Core(data, x) {
  const xc = (x || []).map(b => b.close), up = xc.length >= 200 && xc.at(-1) > xc.slice(-200).reduce((p, v) => p + v, 0) / 200, list = [];
  if (up) for (const [s, a] of Object.entries(data)) {
    const j = a.length - 1; if (j < 210 || istDayOf(a[j].ts) !== istDayOf(x.at(-1).ts)) continue;
    const c = a.map(b => b.close), v20 = a.slice(j - 20, j).reduce((p, b) => p + (b.volume || 0), 0) / 20; if (v20 * c[j] < 5e6) continue;
    if (!(c[j] > c.slice(j - 199, j + 1).reduce((p, v) => p + v, 0) / 200)) continue;
    let g = 0, l = 0; for (let i = j - 9, k = 0; i <= j; i++, k++) { const d = c[i] - c[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0); if (k < 2) { g += u / 2; l += w / 2; } else { g = (g + u) / 2; l = (l + w) / 2; } }
    const r2 = l === 0 ? 100 : 100 - 100 / (1 + g / l); if (r2 >= 5) continue;
    let tr = 0; for (let k = j - 13; k <= j; k++) tr += Math.max(a[k].high - a[k].low, Math.abs(a[k].high - c[k - 1]), Math.abs(a[k].low - c[k - 1]));
    const atr = tr / 14, s10 = c.slice(j - 9, j + 1).reduce((p, v) => p + v, 0) / 10;
    list.push({ sym: s, c: c[j], r2: +r2.toFixed(1), stop: +(c[j] - 2 * atr).toFixed(2), tgt: +Math.max(s10, c[j] * 1.01).toFixed(2) });
  }
  return { upMkt: up, rsi2: list.sort((p, q) => p.r2 - q.r2).slice(0, 8) };
}
let _stCache;   // bir çalışmada tek hesap (takip listesi + dönüş uyarısı + gün sonu aynı veriyi kullanır)
const shortTermC = async () => _stCache !== undefined ? _stCache : (_stCache = await shortTerm().catch(() => null));
async function shortTerm() {
  const data = {};
  for (let i = 0; i < syms.length; i += CONC) await Promise.all(syms.slice(i, i + CONC).map(async s => { data[s] = await fetchDaily(s).catch(() => []); }));
  return shortCore(data, await fetchDaily("XU100").catch(() => []));
}
const istDayOf = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10);
// 🧭 200 HAFTALIK ORTALAMA (2026-11-28 ölçümleri, haftalık 5 yıl, 196 hisse; 4/8 hafta sonra piyasaya göre; eğitim/test):
//  GÜVEN BANDI %1 (kullanıcı: "güveni azıcık genişlet"): HMA'nın −%1 içine kapanış SAT DEĞİL (8h +%0.17) · −%1 altı kapanış SAT (8h −%2.40, −2.25/−2.62)
//  YUKARI KIRILIM haftası alım −%2.87 (−2.41/−3.54) → takibe al, kovalama (≥%5 üstü −%7) · ERKEN günlük teyit (2–3 gün üstte) de negatif → verilmez
//  ✓ KIRILIM SONRASI GERİ ÇEKİLME (son 8 haftada kırdı, HMA'nın %3 içine çekilip üstünde kapattı): 4h +%1.29 (0.90/1.88) · 8h +%3.00 (2.96/3.05) → EN İYİ ALIM
//  ✓ TEYİT %1 toleranslı (kırılımdan sonraki hafta HMA×0.99 üstü): 8h +%1.14 (1.40/0.75) (katı 2 hafta: +1.18 ama test 0.00)
//  Ölçülüp REDDEDİLEN öneriler: destek testi HMA yükselirken −%1.10 · aşama-2 birleşimi kırılımda −%5.19 · aşırı uzama %40–80 üstü POZİTİF (+%2.0) → "kâr al" verilmez
//  · XU100 200 HMA rejimi: dönem boyunca hep üstünde → ölçülemedi.
// w: haftalık mumlar (son mum = bu hafta; hafta içinde kısmi → "hafta kapanışında kesinleşir").
function wma200Status(w) {
  const a = (w || []).filter(b => b.close != null), j = a.length - 1; if (j < 210) return null;
  const c = a.map(b => b.close), m = e => c.slice(e - 199, e + 1).reduce((p, v) => p + v, 0) / 200, w0 = m(j), w1 = m(j - 1), w2 = m(j - 2), d = (c[j] / w0 - 1) * 100, lv = +w0.toFixed(2), band = +(w0 * 0.99).toFixed(2);
  const below = c[j] < w0 * 0.99;
  if (c[j - 2] > w2 && c[j - 1] < w1 && below) return { k: "SAT", lv, d, t: `🔴 200 HMA TEYİTLİ AŞAĞI KIRILIM → SAT/uzak dur · seviye ${lv} (ölçüm 8h −%2.4)` };
  if (c[j - 1] > w1 && below) return { k: "SAT", lv, d, t: `🔴 200 HMA AŞAĞI KIRILDI (−%1 bandının altında) → SAT · seviye ${lv} (ölçüm 8h −%2.4)` };
  if (c[j - 2] < w2 && c[j - 1] > w1 && c[j] > w0 * 0.99) return { k: "AL", lv, d, t: `🟢 200 HMA KIRILIMI TEYİT ETTİ (2. hafta da bandın üstünde) → AL (orta vade) · stop ${band}₺ altı haftalık kapanış (ölçüm 8h +%1.1; en iyi alım HMA'ya %3 yakın geri çekilmede)` };
  if (c[j - 1] > w1 && c[j] < w0) return { k: "IZLE", lv, d, t: `🟡 200 HMA güven bandında (%${d.toFixed(1)}, −%1 içinde) → SAT DEĞİL; ${band}₺ altı haftalık kapanış SAT` };
  let br = -1; for (let q = j - 8; q < j - 1; q++) if (c[q - 1] < m(q - 1) && c[q] > m(q)) br = q;
  if (br > 0 && a[j].low != null && a[j].low <= w0 * 1.03 && c[j] > w0 && c.slice(br, j).every((v, i) => v > m(br + i) * 0.99))
    return { k: "AL", lv, d, t: `🟢 200 HMA KIRILIM SONRASI GERİ ÇEKİLME → AL (orta vade) · stop ${band}₺ altı haftalık kapanış (ölçüm 4h +%1.3 · 8h +%3.0)` };
  if (c[j - 1] < w1 && c[j] > w0) return { k: "KIRILIM", lv, d, t: `🔔 200 HMA YUKARI KIRILIM · seviye ${lv} → ${d >= 5 ? "KOVALAMA (≥%5 üstünde, ölçüm −%7)" : "takibe al: kırılım haftası alım ölçümü −%2.9"}; AL = HMA'ya %3 yakın geri çekilme (+%3.0/8h) veya 2. hafta teyidi` };
  if (Math.abs(d) <= 3) return { k: "YAKIN", lv, d, t: `🧭 200 HMA'ya yakın (%${d.toFixed(1)}) · seviye ${lv} → ${band}₺ altı haftalık kapanış SAT · kırarsa geri çekilmede AL` };
  return null;
}
const tickOf = p => p < 20 ? 0.01 : p < 50 ? 0.02 : p < 100 ? 0.05 : p < 250 ? 0.1 : p < 500 ? 0.25 : p < 1000 ? 0.5 : p < 2500 ? 1 : 2.5;
export const tickAsagi = p => { const t = tickOf(p); return +(Math.floor(p / t + 1e-9) * t).toFixed(2); }, tickYakin = p => { const t = tickOf(p); return +(Math.round(p / t) * t).toFixed(2); };   /* BIST fiyat adımına yuvarlama (deney TICK) */
let _muted = new Set();
const setMuted = st => { if (st?.tem?.rows && Object.keys(st.tem.rows).length >= 40) TEM = st.tem.rows; _muted = new Set(Object.keys(st?.muted || {})); if (st?.viopL?.list?.length >= 30) { VIOPSET.clear(); for (const x of st.viopL.list) VIOPSET.add(x); } };   // durum her yüklendiğinde güncel VİOP listesi
const isMuted = key => _muted.has(key);
// 🧾 /karnem (ABD botundan, 2026-11-30): SENİN kararların (/cikar ile kapanan /ekle pozisyonları) vs bot fikirleri, aynı pencere.

export { ANAME, CONC, EXTRA, SEKTOR, TEM, VIOPSET, candlePatterns, divFlags, earnDays, ideaFor, isMuted, istDayOf, lv, marketContext, paCore, rsi2Core, sectorOf, setMuted, shortCore, shortTerm, shortTermC, temRefresh, themeCore, tickOf, tierOf, trendFlags, wma200Status, xiInd, zigzag };
