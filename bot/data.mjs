// Veri katmanı — Yahoo Finance (Node'dan doğrudan, proxy yok).
// SİNYAL: günlük mumlar (çok-günlük pozisyon için doğru tf; MA50/MA200/ADX anlamlı).
// ÜST TREND: haftalık mumlar. (15dk artık kullanılmıyor — çok-günlük tutuşta gürültüydü.)
const UA={'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'};

// DEĞERLİ METALLER (2026-11-30): uygulama/bot anahtarı → Yahoo vadeli sembolü (ons, USD)
export const YMAP = { XAU: "GC=F", XAG: "SI=F", XPD: "PA=F", USDTRY: "TRY=X" };
const YREV = Object.fromEntries(Object.entries(YMAP).map(([k, v]) => [v, k]));
// 🧩 SAATLİKTEN GÜNLÜK (2026-12-06): Yahoo bazı endekslerde (XTUMY) günlük/haftalık geçmişi TEK mum veriyor, saatlik 2 yıl tam.
// Günlük/haftalık/aylık istek 5 mumdan az dönerse 1 saatlik 730 gün çekilip İstanbul gününe (haftaya/aya) toplanır. Uygulamada _yAgg aynı kural.
export function aggBars(h, interval) {
  const key = ts => { const d = new Date(ts + 3 * 3600e3), x = d.toISOString().slice(0, 10); if (interval === '1mo') return x.slice(0, 7); if (interval === '1wk') { const w = new Date(Date.parse(x) - ((d.getUTCDay() + 6) % 7) * 864e5); return w.toISOString().slice(0, 10); } return x; };
  const M = new Map(); for (const b of h) { const k = key(b.ts), m = M.get(k); if (!m) M.set(k, { ...b, date: '' }); else { m.high = Math.max(m.high, b.high); m.low = Math.min(m.low, b.low); m.close = b.close; m.volume += b.volume || 0; } }
  return [...M.values()].sort((a, b) => a.ts - b.ts);
}
async function yfetch(sym, interval, range, timeout=8000){
  const r = await yfetch0(sym, interval, range, timeout);
  if (r.length >= 5 || !/^1(d|wk|mo)$/.test(interval)) return r;
  const h = await yfetch0(sym, '1h', '730d', 15000); if (h.length < 50) return r;
  const a = aggBars(h, interval); a.t = h.t; return a.length > r.length ? a : r;
}
// ✂️ BÖLÜNME DÜZELTMESİ (2026-12-08, kullanıcı: CCOLA 2024 bölünmesi grafikte çöküş gibi): Yahoo bölünmeyi biliyor (events.splits) ama bazı serilerde fiyatı
// düzeltmiyor; kayıt tarihi gerçek kırılımdan geç olabiliyor (CCOLA: kayıt 13 Ağustos, kırılım Temmuz sonu 890,5 → 77,6).
// KANIT GÜNLÜKTEN: kayıt tarihinin −60/+15 gününde GÜNLÜK veride tek günlük kırılım aranır: oran ≈ 1/R (±%35 log) ve |hareket| > %20 (BIST günlük sınırı
// %10 → tek günde olamaz). Bulunursa o günden önceki mumlar R'ye bölünür (haftalık/aylıkta kırılım gününü içeren mumda yalnız eski fiyattaki alanlar).
// Günlükte kırılım yoksa veri zaten düzeltilmiştir → DOKUNULMAZ. (İlk sürüm haftalık/aylık mumun kendisinde arıyordu: INFO, KLRHO, LYDHO'da bölünme
// sonrası GERÇEK %55–60 düşüşü bölünme sandı — Codex denetimi 2026-12-08 sonrası gerçek veriyle yakalandı.) Yalnız oran ≥ 1,5 (≤ 0,67).
import BOLX from "./bolunme.json" with { type: "json" };   // Yahoo'da kaydı olmayan bölünmeler (CCOLA 2006)
const _dIst = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10);
export function applySplits(rows, splits, daily = rows) {
  const done = [];
  for (const e of (splits || []).filter(x => x && x.numerator > 0 && x.denominator > 0).sort((a, b) => a.date - b.date)) {
    const R = e.numerator / e.denominator, L = Math.log(R); if (Math.abs(L) < Math.log(1.5)) continue;
    const t = e.date * 1000; let g = -1, err = Infinity;
    for (let i = 1; i < daily.length; i++) { if (daily[i].ts < t - 60 * 864e5 || daily[i].ts > t + 15 * 864e5 || !(daily[i - 1].close > 0)) continue; const lr = Math.log(daily[i].close / daily[i - 1].close), q = Math.abs(lr + L);
      if (Math.abs(lr) > Math.log(1.25) && q < err) { err = q; g = i; } }
    if (g < 1 || err > Math.abs(L) * 0.35) continue;
    const D = _dIst(daily[g].ts); let k = -1; for (let i = 0; i < rows.length; i++) if (_dIst(rows[i].ts) <= D) k = i; if (k < 1) continue;
    const f = v => +(v / R).toFixed(4);
    for (let i = 0; i < k; i++) { const r = rows[i]; r.open = f(r.open); r.high = f(r.high); r.low = f(r.low); r.close = f(r.close); r.volume = Math.round((r.volume || 0) * R); }
    const b = rows[k]; for (const x of ["open", "high", "low", "close"]) if (b[x] > 0 && Math.sign(Math.log(b[x] / (x === "close" ? daily[g].close : b.close))) === Math.sign(L) && Math.abs(Math.log(b[x] / (x === "close" ? daily[g].close : b.close))) > Math.abs(L) / 2) b[x] = f(b[x]);
    b.high = Math.max(b.high, b.open, b.close); b.low = Math.min(b.low, b.open, b.close); done.push({ ts: rows[k].ts, r: R });
  }
  return done;
}
async function _ySplitDaily(ys, ev, timeout) {   // haftalık/aylık seride bölünme kanıtı: kayıt başına −60/+15 günlük ham günlük pencere (yalnız kaydı olan hisse)
  const out = []; for (const e of ev) { if (!(e.numerator > 0 && e.denominator > 0) || Math.abs(Math.log(e.numerator / e.denominator)) < Math.log(1.5)) continue;
    try { const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${ys}?interval=1d&period1=${e.date - 60 * 86400}&period2=${e.date + 16 * 86400}`, { headers: UA, signal: AbortSignal.timeout(timeout) }); const n = (await r.json())?.chart?.result?.[0];
      if (n?.timestamp) n.timestamp.forEach((S, i) => { const c = n.indicators.quote[0].close[i]; if (c != null) out.push({ ts: S * 1e3, close: c }); }); } catch {} }
  return out.sort((a, b) => a.ts - b.ts);
}
async function yfetch0(sym, interval, range, timeout=8000){
  for(const host of ['query1','query2']){                 // query1 başarısızsa query2'ye düş (güvenilirlik)
    const ys=YMAP[sym]?encodeURIComponent(YMAP[sym]):/^\^|=/.test(sym)?encodeURIComponent(sym):sym+'.IS';   // ^VIX, ^MOVE, TRY=X gibi küresel semboller .IS almaz
    const u=`https://${host}.finance.yahoo.com/v8/finance/chart/${ys}?interval=${interval}&range=${range}&includePrePost=false&events=split`;
    const ctrl=new AbortController(), tid=setTimeout(()=>ctrl.abort(), timeout);
    try{
      const r=await fetch(u,{headers:UA,signal:ctrl.signal});
      if(!r.ok){ if(r.status===429) await new Promise(z=>setTimeout(z,1500)); continue; }   // 429 (çok fazla istek): kısa bekle, diğer sunucuyu dene
      const j=await r.json();
      const n=j?.chart?.result?.[0];
      if(!n?.timestamp?.length)continue;
      const q=n.indicators.quote[0], rows=[], L=n.timestamp.length-1, mp=n.meta?.regularMarketPrice, mt=n.meta?.regularMarketTime;
      n.timestamp.forEach((S,D)=>{
        // Yahoo: SON (bugünkü) mumun kapanışı null gelebiliyor (2026-11-28: 27 Kasım günlük mumu tüm hisselerde close=null) →
        // eskiden mum atılıyordu ve bot BUGÜNÜ HİÇ GÖRMÜYORDU (dünkü veriyle sinyal). Canlı fiyat meta.regularMarketPrice'ta.
        let cl=q.close[D];
        if(cl==null&&D===L&&mp>0&&mt>=S)cl=mp;
        if(cl==null)return;
        const o=q.open[D]??cl, h=Math.max(q.high[D]??cl,cl), l=Math.min(q.low[D]??cl,cl);
        rows.push({ts:S*1e3,date:'',close:+(+cl).toFixed(2),open:+(+o).toFixed(2),high:+(+h).toFixed(2),low:+(+l).toFixed(2),volume:q.volume[D]??0});
      });
      rows.t = mt ? mt * 1000 : null;   // son fiyatın zamanı (canlı veri denetimi için)
      const ev = [...Object.values(n.events?.splits || {}), ...(BOLX[sym] || [])];   // ✂️ bölünme (yukarıda) + Yahoo'da kaydı olmayanlar (bot/bolunme.json)
      if (ev.length) { const sp = applySplits(rows, ev, interval === '1d' ? rows : await _ySplitDaily(ys, ev, timeout)); if (sp.length) rows.sp = sp; }
      return rows;
    }catch(e){ continue; }
    finally{ clearTimeout(tid); }               // sayaç gövde okunana kadar açık: gövdede takılma = sonsuz bekleme olmasın
  }
  return [];
}
// ⚡ CANLI FİYAT (2026-11-29): Yahoo "spark" uç noktası tek istekte 20 hisse (bugünkü 15 dk mumları + son fiyat + dünkü kapanış) →
// 617 hisse ~31 istekte, birkaç saniyede. Döner: {SYM:{p,pc,mt,t:[sn],c:[]}} (alınamayan hisse atlanır).
export async function fetchSpark(list, conc = 6, iv = "15m") {   // iv: 15m (canlı dosya) · 5m (1G grafiği, m5.json)
  const out = {}, parts = []; for (let i = 0; i < list.length; i += 20) parts.push(list.slice(i, i + 20));
  const one = async part => { for (const host of ["query1", "query2"]) { try {
      const u = `https://${host}.finance.yahoo.com/v7/finance/spark?symbols=${part.map(s => encodeURIComponent(YMAP[s] || (/^\^|=/.test(s) ? s : s + ".IS"))).join(",")}&range=1d&interval=${iv}`;
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(10000) });
      if (!r.ok) { if (r.status === 429) await new Promise(z => setTimeout(z, 1500)); continue; }
      const res = (await r.json())?.spark?.result || [];
      for (const it of res) { const x = it?.response?.[0], m = x?.meta, sym = YREV[it.symbol] || String(it.symbol || "").replace(/\.IS$/, ""); if (!m || !(m.regularMarketPrice > 0)) continue;
        const ts = x.timestamp || [], cl = x.indicators?.quote?.[0]?.close || [], t = [], c = [];
        ts.forEach((S, i) => { if (cl[i] > 0) { t.push(S); c.push(+(+cl[i]).toFixed(2)); } });
        out[sym] = { p: +(+m.regularMarketPrice).toFixed(2), pc: +(+(m.chartPreviousClose ?? m.previousClose ?? 0)).toFixed(2), mt: m.regularMarketTime || 0, t, c }; }
      return; } catch { continue; } } };
  for (let i = 0; i < parts.length; i += conc) await Promise.all(parts.slice(i, i + conc).map(one));
  return out;
}
export const fetchRange = (sym, interval, range) => yfetch(sym, interval, range);   // artımlı grafik verisi (kısa aralık)
// ⚡ HIZLI TARAMA (2026-12-03, ABD tarafından): EAGLE_CACHE_DIR verilirse (seans döngüsü) 2 yıllık günlük geçmiş günde 1 kez tam çekilip
// diske yazılır; aynı gün sonraki taramalarda yalnız son 5 gün çekilip birleştirilir (aynı gün → yenisi). Motor girdisi tam çekimle AYNI.
// Çekim başarısızsa tam çekime düşülür. Önbellek yoksa / test / simülasyonda eski davranış.
import { readFileSync as _rf, writeFileSync as _wf, mkdirSync as _mk } from 'node:fs';
const _dayIst = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10);
async function fetchDailyFast(sym) {
  const dir = process.env.EAGLE_CACHE_DIR; if (!dir) return yfetch(sym, '1d', '2y');
  const f = `${dir}/${sym.replace(/[^A-Z0-9^=]/gi, '_')}.json`, today = _dayIst(Date.now()); let c = null;
  try { c = JSON.parse(_rf(f, 'utf8')); } catch {}
  if (c && c.day === today && Array.isArray(c.rows) && c.rows.length > 30) {
    const nw = await yfetch(sym, '1d', '5d');
    if (nw.length && !nw.sp?.length) { const M = new Map(c.rows.map(r => [_dayIst(r.ts), r])); for (const r of nw) M.set(_dayIst(r.ts), r); const rows = [...M.values()].sort((a, b) => a.ts - b.ts); rows.t = nw.t; return rows; }
  }
  const full = await yfetch(sym, '1d', '2y'); if (full.length > 30) { try { _mk(dir, { recursive: true }); _wf(f, JSON.stringify({ day: today, rows: full })); } catch {} }
  return full;
}
export const fetchDaily = sym => fetchDailyFast(sym);
export const fetchVix = () => yfetch('^VIX','1d','1mo');
export const fetchGlobal = sym => yfetch(sym,'1d','3mo');
export const fetchMonthlyMax = sym => yfetch(sym,'1mo','max',15000);   // grafik "Tümü": tüm zamanlar aylık   // risk radarı: ^MOVE, TRY=X   // küresel korku endeksi (ABD); son kapanış
export const fetchIntra = sym => yfetch(sym,'15m','5d');   // uygulama grafiği 1G/1H yedeği (son 5 seans, 15 dk)
export const fetchHourly = sym => yfetch(sym,'60m','2y',20000);   // portföy simülatörü: gerçek gün içi yol (günde ~10 mum)    // sinyal: ~500 günlük mum → MA200 geçerli
// ÜST TREND: haftalık. Yahoo haftalık serinin SONUNA son günlük mumu AYRI bir "hafta" olarak ekliyor (2026-11-22 ölçümü:
// 195/195 hissede; önceki haftalık mum o günü zaten içeriyor). Motorun haftalık doji/üst-trend hesabı bu 1 günlük sahte mumu
// hafta sanıyordu (portföy simülatörünün canlı-tekrar doğrulaması yakaladı: AGESA/MAGEN SAT sinyali kayboluyordu).
// → aynı İstanbul haftasına düşen ardışık mumlar tek muma indirilir (içeriyorsa atılır, içermiyorsa birleştirilir).
export const fetchWeekly = async sym => dedupWeeks(await yfetch(sym,'1wk','5y'));
export function dedupWeeks(rows) {
  const out = [];
  for (const r of rows) {
    const p = out[out.length - 1];
    if (!p || weekKey(p.ts) !== weekKey(r.ts)) { out.push({ ...r }); continue; }
    if (p.close === r.close && p.high >= r.high && p.low <= r.low) continue;          // saf kopya (gözlenen durum)
    p.high = Math.max(p.high, r.high); p.low = Math.min(p.low, r.low); p.close = r.close; p.volume = (p.volume || 0) + (r.volume || 0);
  }
  return out;
}
// Endeks (XU100 vb.) son kapanışı — portföyü endeksle kıyaslamak için
export async function fetchIndexClose(sym='XU100'){
  const rows = await yfetch(sym,'1d','5d');
  return rows.length ? rows[rows.length-1].close : null;
}

// GEÇMİŞ TEKRARI İÇİN (backtest + portföy simülatörü): İstanbul (UTC+3, 2016'dan beri yaz saati yok) takvim haftası anahtarı
// = o haftanın Pazartesi tarihi. weeklyAsOf: i. gün itibarıyla haftalık seri = TAMAMLANMIŞ haftalar (Yahoo) + bu haftanın i. güne
// kadarki günlüklerinden kısmi mum (canlıdaki gibi; gelecek sızıntısı yok — Yahoo haftalık mumuyla birebir doğrulandı).
export const istDay = (ts = Date.now()) => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10);
export const weekKey = ts => { const d = new Date(ts + 3 * 3600e3), wd = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - wd)).toISOString().slice(0, 10); };
export function weeklyAsOf(wk, all, i) {
  const wkI = weekKey(all[i].ts), out = wk.filter(w => weekKey(w.ts) < wkI), part = [];
  for (let j = i; j >= 0 && weekKey(all[j].ts) === wkI; j--) part.unshift(all[j]);
  if (part.length) out.push({ ts: part[0].ts, date: '', open: part[0].open, high: Math.max(...part.map(b => b.high)), low: Math.min(...part.map(b => b.low)), close: part[part.length - 1].close, volume: part.reduce((a, b) => a + (b.volume || 0), 0) });
  return out;
}
// Yahoo haber başlıkları (RSS) — değerli metal fikirleri/haberleri için. Döner: [{t, l}]
export async function yahooHeadlines(sym, n = 3) {
  try { const r = await fetch(`https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(YMAP[sym] || sym)}&region=US&lang=en-US`, { headers: UA, signal: AbortSignal.timeout(10000) }); if (!r.ok) return [];
    return rssItems(await r.text(), n, HKW[sym]); } catch { return []; }
}
/* 📰 2026-12-14 #297: her <item> ayrı ayrıştırılır (Yahoo'da <link> <title>'dan önce: eski düzenli ifade başlığı SONRAKİ haberin bağlantısıyla eşliyordu) · metal haberlerinde konu süzgeci */
const HKW = { XAU: /gold|bullion|precious/i, XAG: /silver|precious/i, XPD: /palladium|pgm|precious/i, XPT: /platinum|pgm|precious/i };
export function rssItems(x, n = 3, kw = null) { const out = [], un = v => String(v || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
  for (const m of String(x || "").matchAll(/<item>([\s\S]*?)<\/item>/g)) { const b = m[1], t = un((b.match(/<title>([\s\S]*?)<\/title>/) || [])[1]), l = un((b.match(/<link>([\s\S]*?)<\/link>/) || [])[1]), ds = un((b.match(/<description>([\s\S]*?)<\/description>/) || [])[1]);
    if (!t || !l || kw && !kw.test(t + " " + ds)) continue; out.push({ t, l }); if (out.length >= n) break; }
  return out;
}
// 🛟 YEDEK CANLI FİYAT (2026-12-01): TradingView tarayıcı ucu — TEK istekte tüm BIST hisseleri (15 dk gecikmeli, Yahoo ile aynı yayın).
// YALNIZ Yahoo yetersiz kalınca kullanılır (liveSave). Resmi API değildir: hata/bozuk cevap → {} (çağıran eski davranışa döner).
// Döner: {SYM:{p,pc,mt,t:[],c:[],src:"tv"}} — gün içi seri YOK (uygulama 1G'de kayıtlı son seansa düşer).
export async function fetchTV(timeout = 10000) {
  try {
    const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", headers: { ...UA, "Content-Type": "application/json" }, signal: AbortSignal.timeout(timeout),
      body: JSON.stringify({ columns: ["name", "close", "change", "volume"], range: [0, 1000], filter: [{ left: "type", operation: "equal", right: "stock" }] }) });
    if (!r.ok) return {};
    const j = await r.json(), out = {}, mt = Math.floor(Date.now() / 1000) - 900;
    for (const x of Array.isArray(j?.data) ? j.data : []) { const d = Array.isArray(x?.d) ? x.d : [], sym = String(d[0] || "").toUpperCase(), p = +d[1], ch = +d[2];
      if (!/^[A-Z][A-Z0-9]{1,5}$/.test(sym) || !(p > 0) || !isFinite(ch) || ch <= -100) continue;
      out[sym] = { p: +p.toFixed(2), pc: +(p / (1 + ch / 100)).toFixed(2), mt, t: [], c: [], src: "tv" }; }
    return out;
  } catch { return {}; }
}
