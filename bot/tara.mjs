// EAGLE EYE bot — tara.mjs: tarama: scanOne/scanAll, tarama mesajı, anlık uyarılar, simülatör saati, 15 dk mum belleği.
// bot/run.mjs'ten davranış değiştirmeden taşındı (2026-12-13, kullanıcı onayı); run.mjs aynı adları dışa vermeye devam eder.
import { rrDuz, direncOf } from "./rr.mjs";
import { fetchDaily, fetchVix, fetchWeekly } from "./data.mjs";
import { enrichData, getHigherTrend, getSignals } from "./engine.mjs";
import { erkenUyari } from "./erken-uyari.mjs";
import { closeMin, isHoliday } from "./gate.mjs";
import { mcpHealth } from "./mcp.mjs";
import { SOK_NOT, sokVar } from "./sok.mjs";
import { swingAlan } from "./swing.mjs";
import syms from "./symbols.json" with { type: "json" };
import VIOPJ from "./viop.json" with { type: "json" };
import { z52Olcu } from "./zirve52.mjs";
import { abcYaz } from "./abc.mjs";
import { CONC, VIOPSET, candlePatterns, istDayOf, lv, tierOf } from "./analiz.mjs";

let M15 = {};   // ⚡ bu taramanın 15 dk mumları (sembol → satırlar): scanOne k15 (kartla aynı 15 dk karar) + uygulama m15.json
export const setM15 = v => { M15 = v; };   // ESM: başka modülden atama için (bölme 2026-12-13)
const EWC = { n: 0, k: {} };   // tarama başına: kaç hissede hangi dedektör tetiklendi (piyasa geneli alarm)
const MIN_CONF = +(process.env.MIN_CONF || 65);       // sinyal kalite barı (güven); 50→65
const MIN_ADX = +(process.env.MIN_ADX || 20);         // trend gücü barı (ADX); trendsiz=gürültü
const fmtTime = () => new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });
let SIMNOW = null; export const setSimNow = t => { SIMNOW = t; };   /* simülatör gün içi noktası: sabah hacim ölçeği duvar saatini değil simülasyon saatini kullanır */
function sessFrac(ts) {   /* gün içi kısmi günlük mum: seansın geçen payı (0,15..1); kapanmış mum/seans dışı = 1 */
  if (SIMNOW == null && !isTradingHours()) return 1; const now = SIMNOW ?? Date.now(), day = new Date(now).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  if (!ts || new Date(ts).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }) !== day) return 1;
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now)), m = +p.find(x => x.type === "hour").value * 60 + +p.find(x => x.type === "minute").value;
  return Math.min(1, Math.max(0.15, (m - 600) / (closeMin(day) - 600)));
}
function isTradingHours() {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
  const wd = p.find(x => x.type === "weekday").value;            // Mon..Sun
  if (wd === "Sat" || wd === "Sun") return false;
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }); if (isHoliday(day)) return false;   // resmi tatil
  const mins = (+p.find(x => x.type === "hour").value) * 60 + (+p.find(x => x.type === "minute").value);
  return mins >= 595 && mins <= closeMin(day) + 5;               // 09:55 .. 18:05 (arife 13:05)
}

// ---------- Telegram ----------
// Telegram tek mesaj sınırı 4096 karakter; aşan mesaj TAMAMEN reddedilir → satır sınırından ≤3900'lük parçalara böl
// (3900'den uzun tek satır da kesilmeden parçalanır). Teslim garantisi: Telegram sohbet başına ~1 mesaj/sn ister; peş peşe
// rapor mesajları "429 Too Many Requests" alabilir → eskiden o parça TEKRAR DENENMEDEN kayboluyordu. Artık: mesajlar arası
// ≥1 sn (TG_GAP_MS), 429'da Telegram'ın verdiği retry_after kadar bekleyip yeniden dener, 5xx/ağ hatasında da dener (3 deneme).
function viopCodes(sym, d = new Date(), n = 3) {
  const t = new Date(d.getTime() + 3 * 3600e3), even = sym === "XU030", now = t.toISOString().slice(0, 16), sonVade = VIOPJ.kapanan?.[sym] || null, out = []; let y = t.getUTCFullYear(), m = t.getUTCMonth();
  for (let k = 0; k < 30 && out.length < n; k++) { const ym = `${y}-${String(m + 1).padStart(2, "0")}`; if (sonVade && ym > sonVade) break;
    const last = new Date(Date.UTC(y, m + 1, 0)); while (last.getUTCDay() === 0 || last.getUTCDay() === 6 || isHoliday(last.toISOString().slice(0, 10))) last.setUTCDate(last.getUTCDate() - 1);
    const ld = last.toISOString().slice(0, 10), endT = closeMin(ld) < 1080 ? "T13:00" : "T18:15";   // arife yarım gün: 13:00
    if ((!even || (m + 1) % 2 === 0) && now < ld + endT) out.push(`F_${sym}${String(m + 1).padStart(2, "0")}${String(y % 100).padStart(2, "0")}`);
    if (++m > 11) { m = 0; y++; } }
  return out;
}
const hvAt = (c, j, n = 20) => { if (j < n) return null; const r = []; for (let i = j - n + 1; i <= j; i++) r.push(Math.log(c[i] / c[i - 1])); const m = r.reduce((a, b) => a + b, 0) / n; return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) * 252); };
function hvRank(d) { const c = (d || []).map(b => b.close).filter(x => x > 0), j = c.length - 1; if (j < 120) return null; const cur = hvAt(c, j), H = []; for (let k = Math.max(20, j - 251); k <= j; k++) { const h = hvAt(c, k); if (h != null) H.push(h); }
  return cur == null || H.length < 60 ? null : Math.round(H.filter(h => h <= cur).length / H.length * 100); }
const hvNote = s => s.signal !== "AL" || s.hvr == null ? "" : s.hvr >= 80 ? ` · ⚠ oynaklık yıl içi %${s.hvr} dilimde (varant/opsiyon pahalı → spot/vadeli)` : s.hvr <= 20 ? ` · oynaklık düşük (%${s.hvr} dilim → varant görece ucuz)` : "";
const sokNote = s => s.signal === "AL" && s.dip && s.sok ? ` · ⚠ ${SOK_NOT}` : "";   /* uyarı etiketi: karar etkisiz (kullanıcı 2026-12-17 "Evet, etiketle") */
// Kontrat kodundan vade: F_THYAO1226 → 2026-12 ayının son iş günü
const viopNote = s => { if (s.signal !== "AL" || !VIOPSET.has(s.sym)) return ""; const c = viopCodes(s.sym); if (!c.length) return ""; const kap = VIOPJ.kapanan?.[s.sym]; return ` · 📑 VİOP: ${c[0]} (${c.length > 1 ? `sonraki ${c.slice(1).map(x => x.slice(-4)).join(" · ")}; ` : ""}${kap ? `yeni vade açılmıyor, son vade ${kap.slice(5, 7)}${kap.slice(2, 4)}` : "pay vadeli, kaldıraçlı"})`; };
// Endeks / değerli metal için teknik motor (likidite filtresi YOK — hisse değil): sinyal + güven + Elliott + trend
const sigLine = s => { const l = lv(s), t = tierOf(s); return `${t.startsWith("GÜÇLÜ") ? (s.signal === "AL" ? "🟢🟢" : "🔴🔴") : (s.signal === "AL" ? "🟢" : "🔴")} ${s.sym} ${t} · giriş ${s.price}₺ · hedef ${l.tgt}₺ · stop ${l.stop}₺${viopNote(s)}${hvNote(s)}${sokNote(s)}`; };
const SHOW = 5;   // mesajda taraf başına en güçlü 5 (tam liste: /tara)
function buildScanMsg(signals, gErr = 0, newSet = null, full = false, gec = []) {   // newSet: bugün İLK KEZ AL olanlar → 🆕
  const _as = s => (s.confidence || 0) + (s.er || 0) * 8 + (s.preMom || 0) * 0.4 + (s.ret60 || 0) * 0.3;
  const gz = s => tierOf(s).startsWith("GÜÇLÜ") ? 0 : 1;   // GÜÇLÜ olanlar önce
  const AL = signals.filter(s => s.signal === "AL").sort((a, b) => (gz(a) - gz(b)) || (!!a.secWeak - !!b.secWeak) || _as(b) - _as(a)), SA = signals.filter(s => s.signal === "SAT").sort((a, b) => (gz(a) - gz(b)) || (b.confidence || 0) - (a.confidence || 0));
  const f = s => (newSet?.has(s.sym) ? "🆕 " : "") + sigLine(s);
  const sec = (title, arr) => { if (!arr.length) return ""; const n = full ? arr.length : Math.min(SHOW, arr.length);
    return `\n\n${title}${arr.length > n ? ` — en güçlü ${n} (toplam ${arr.length})` : ""}:\n` + arr.slice(0, n).map(f).join("\n"); };
  let m = "🦅 EAGLE EYE — HİSSE TARA (motor)\n" + fmtTime();
  if (!signals.length) m += "\n\n⚠ Tarama 0 sinyal döndü — Yahoo/veri kaynağı geçici sorun olabilir.";
  m += sec(`🟢 AL — ${AL.filter(s => !gz(s)).length} GÜÇLÜ`, AL) + (AL.length && _egNote ? "\n" + _egNote : "") + (gec.length ? `\n\n⏫ Bugün AL verildi, şimdi listede değil (${gec.length}):\n` + gec.slice(0, full ? 99 : SHOW).map(gecLine).join("\n") : "") + sec(`🔴 SAT — ${SA.filter(s => !gz(s)).length} GÜÇLÜ`, SA);
  if (!full && (AL.length > SHOW || SA.length > SHOW)) m += "\n\nTam liste: /tara";
  if (_staleNote) m += "\n\n" + _staleNote;
  if (_macroNote) m += "\n\n" + _macroNote;
  if (_vixNote) m += "\n\n" + _vixNote;
  if (mcpHealth.calls >= 2 && mcpHealth.fails === mcpHealth.calls) m += `\n\n⚠ Borsa MCP sunucusu yanıt vermiyor (${mcpHealth.last}) — bilanço yasağı, analist ve F/K filtreleri bu taramada devre dışı.`;
  if (gErr) m += `\n\n⛔ GIST ERİŞİLEMİYOR (HTTP ${gErr}) — ${[401, 403, 404].includes(gErr) ? "GH_GIST_TOKEN süresi dolmuş/geçersiz (veya GIST_ID yanlış): GitHub'da yeni token (gist yetkili) oluştur, repo Settings → Secrets → GH_GIST_TOKEN'ı güncelle." : "geçici olabilir."} Bu sürede AI TRADER işlem yapmaz, komutlar cevaplanmaz; portföy korunur.`;
  return m + "\n\n⚠ Yatırım tavsiyesi değildir · ~15dk gecikmeli olabilir.";
}

// ---------- Gist state ----------
// Okuma BAŞARISIZ (rate-limit/5xx/ağ/parse) ile gerçekten BOŞ gist'i ayırt et:
// başarısızlıkta "bilinmiyor" döndür → çağıran ASLA sıfırlamaz/yazmaz (eski bug: tek hata portföyü siliyordu).
function ttmOf(d) { const n = d.length; if (n < 45) return undefined;
  const sq = i => { const c = d.slice(i - 19, i + 1), m = c.reduce((a, b) => a + b.close, 0) / 20, sd = Math.sqrt(c.reduce((a, b) => a + (b.close - m) ** 2, 0) / 20); let tr = 0;
    for (let k = i - 19; k <= i; k++) tr += Math.max(d[k].high - d[k].low, Math.abs(d[k].high - d[k - 1].close), Math.abs(d[k].low - d[k - 1].close)); return { on: 2 * sd < 1.5 * tr / 20, m }; };
  const L = sq(n - 1); if (L.on) return "on"; for (let k = 2; k <= 4; k++) if (sq(n - k).on) return d[n - 1].close > L.m ? "fired" : "down"; return undefined; }
/* 📈 STG2 (#308, canlı; deney #304 ≈, kullanıcı onayı 2026-12-15): Stage-2 bağlamı ÖNCEKİ GÜNÜN kapanışıyla (son mum hariç, simülatörle birebir):
   kapanış > SMA50 > SMA150 > SMA200 ve SMA200 20 gün öncekinden yüksek; ≥ 253 mum yoksa false. Eagle Trader cfg.stg2 ile dip olmayan AL'i yalnız st2'de alır */
export function stage2(rows) { const c = (rows || []).slice(0, -1).map(x => x.close), n = c.length; if (n < 253) return false;
  const sma = (k, e) => { let t = 0; for (let i = e - k; i < e; i++) t += c[i]; return t / k; }, s50 = sma(50, n), s150 = sma(150, n), s200 = sma(200, n);
  return c[n - 1] > s50 && s50 > s150 && s150 > s200 && s200 > sma(200, n - 20); }
async function scanOne(sym, io = { fetchDaily, fetchWeekly }) {
  // SİNYAL = GÜNLÜK mum (çok-günlük pozisyon için doğru tf; MA50/MA200/ADX geçerli).
  const daily = await io.fetchDaily(sym);
  if (daily.length < 60) return null;                                  // yeterli geçmiş yoksa atla
  const _st2 = stage2(daily);
  const ed = enrichData(daily);
  const last = ed[ed.length - 1];
  if (!last) return null;
  _PX[sym] = last.close;   /* yapışkan AL: süzgece takılan hissenin de son fiyatı */
  if (!io.opts) _Z52[sym] = z52Olcu(daily);   /* 🏔 52H Zirve 10 + ⛔ kaçın (bot/zirve52.mjs, yalnız canlı tarama) */
  if (!io.opts && daily.length > 51) { const t = daily[daily.length - 1], p = daily[daily.length - 2], ort = k => daily.slice(-k - 1, -1).reduce((x, r) => x + r.close, 0) / k, gp = t.open > 0 && p.close > 0 ? (t.open / p.close - 1) * 100 : 0,
      tl = daily.slice(-21, -1).reduce((x, r) => x + r.close * (r.volume || 0), 0) / 20, bugun = new Date(t.ts + 3 * 3600e3).toISOString().slice(0, 10) === new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
    if (bugun && t.open !== p.close && gp <= -2 && gp >= -9.5 && p.close > ort(50) && ort(20) > ort(50) && tl >= 20e6) _BOS[sym] = { sym, g: +gp.toFixed(1), o: t.open, pc: p.close, px: t.close, dol: +((t.close - t.open) / (p.close - t.open) * 100).toFixed(0) }; }   /* ⚡ BOŞLUK DOLUMU ADAYI (2026-12-11, yalnız bilgi): ölçüm 2 yıl 385 hisse +%0,94/işlem, 3 dönem ✓, plasebo %100; portföyde tabanı geçmedi → Eagle Trader açmaz */
  let k15; try { const q = M15[sym]; if (q && q.length >= 30) k15 = getSignals(enrichData(q), getHigherTrend(daily), daily)?.final; } catch {}
  /* ORB (2026-12-07, ölçülüyor, karar etkisiz): fiyat açılış aralığının (ilk yarım saat, 10:30 öncesi başlayan mumlar) en yükseğinin üstünde → 1, değil → 0; aralık bitmeden yok · Yahoo saatlik mumu 09:30/10:30 etiketli: 11:00 süzgeci ilk iki saati alıyordu (2026-12-07 fb) */
  let orb, ttm; try { ttm = ttmOf(daily); const q = io.intraToday ? io.intraToday(sym) || [] : (M15[sym] || []).filter(b => istDayOf(b.ts) === istDayOf(Date.now())), o = q.filter(b => { const t = new Date(b.ts + 3 * 3600e3); return t.getUTCHours() * 60 + t.getUTCMinutes() < 630; });
    if (o.length && q.length > o.length) orb = q.at(-1).close > Math.max(...o.map(b => b.high)) ? 1 : 0; } catch {}   /* uygulama kartının 15 dk kararı, aynı hesap */
  let _ew = null; try { _ew = erkenUyari(ed); EWC.n++; for (const q of [..._ew.dusus, ..._ew.yukselis]) EWC.k[q] = (EWC.k[q] || 0) + 1; } catch {}
  const _ago = daily[Math.max(0, daily.length - 60)]; const ret60 = _ago ? (last.close - _ago.close) / _ago.close * 100 : 0;
  // Likidite: günlük ortalama işlem hacmi (son 20 gün) × fiyat < 5M TL ise ele
  const avgVol = daily.slice(-20).reduce((a, b) => a + (b.volume || 0), 0) / Math.min(20, daily.length);
  const off = io.opts?.off || {};   // SADELEŞTİRME TESTİ (yalnız simülatör): kapatılan filtreler; canlıda boş
  if (!io.opts) abcYaz(sym, avgVol * last.close < 5e6 ? null : daily);   /* 📐 ABC tespiti (#330): yalnız canlı tarama, yalnız gösterim; likit değilse listeden düşer */
  if (!off.liq && avgVol * last.close < 5e6) return null;
  const _cl = daily.slice(-21).map(b => b.close); const _er = _cl.length > 1 ? +(Math.abs(_cl[_cl.length - 1] - _cl[0]) / (_cl.reduce((a, c, k) => k ? a + Math.abs(c - _cl[k - 1]) : 0, 0) || 1)).toFixed(2) : 0;
  const _p10 = ed[ed.length - 11], _r10 = _p10 ? (last.close - _p10.close) / _p10.close * 100 : 0, _obvUp = (last.obv != null && _p10 && _p10.obv != null) ? last.obv > _p10.obv : false;
  const _aa = ed.slice(-60).map(c => c.atr).filter(x => x > 0), _atrAvg = _aa.length ? _aa.reduce((a, b) => a + b, 0) / _aa.length : 0, _atrLow = (last.atr > 0 && _atrAvg > 0) ? last.atr < _atrAvg * 0.85 : false;
  const preMom = (last.squeezeOn ? 30 : 0) + (_obvUp && Math.abs(_r10) < 4 ? 25 : 0) + (_atrLow ? 25 : 0) + (last.squeezeOff && (last.volume || 0) > avgVol * 1.5 ? 20 : 0);
  const _rs20 = []; for (let i = Math.max(1, daily.length - 20); i < daily.length; i++) _rs20.push(+((daily[i].close - daily[i - 1].close) / daily[i - 1].close).toFixed(4));
  const _bw = daily.slice(-121, -1), _bhi = _bw.length ? Math.max(..._bw.map(b => b.high || b.close)) : 0, _blo = _bw.length ? Math.min(..._bw.map(b => b.low || b.close)) : 0;
  const _tightB = _blo > 0 && (_bhi - _blo) / _blo < 0.40, breakout = (_tightB && last.close > _bhi * 1.005 && (last.volume || 0) > avgVol * 1.3) ? 1 : 0, boTarget = breakout ? +(_bhi + (_bhi - _blo)).toFixed(2) : null;
  const weekly = await io.fetchWeekly(sym);                            // ÜST TREND = haftalık
  const k = getSignals(ed, getHigherTrend(weekly), weekly);
  // güç kademesi girdileri (tierOf): mum yapısı · gün kapanışı · trend
  const _pc = daily[daily.length - 2]?.close, _dr = _pc ? (last.close / _pc - 1) * 100 : 0, _pos = last.high > last.low ? (last.close - last.low) / (last.high - last.low) : 0.5, _cp = candlePatterns(daily);
  const _tierIn = { pUp: _cp.up, pDn: _cp.dn, strongClose: _dr >= 4 && _pos >= 0.8 && (last.volume || 0) >= avgVol * 1.5, bigDrop: _dr <= -4,
    trendUp: !!(last.ma50 && last.ma200 && last.ma50 > last.ma200 && last.close > last.ma50), trendDn: !!(last.ma50 && last.ma200 && last.ma50 < last.ma200 && last.close < last.ma50) };
  const aboveMa50 = !!(last.ma50 && last.close > last.ma50);
  // TOBO (ters omuz-baş-omuz) boyun kırılımı — DENEY (yalnız simülatör io.opts.tobo; canlıda kapalı)
  if (io.opts?.tobo) {
    const w = daily.slice(-70, -1), n = w.length;
    if (n >= 40) {
      let h = 10; for (let j = 10; j < n - 8; j++) if (w[j].low < w[h].low) h = j;
      const lo = (a, b) => Math.min(...w.slice(a, b).map(x => x.low)), head = w[h].low, ls = lo(0, h - 4), rsh = lo(h + 5, n), neck = Math.max(...w.slice(h, n).map(x => x.high));
      if (ls > head * 1.03 && rsh > head * 1.03 && neck / head < 1.35 && last.close > neck && (last.volume || 0) / sessFrac(last.ts) > avgVol * 1.3) {
        const base = { sym, st2: _st2, signal: "AL", confidence: Math.max(70, k?.final === "AL" ? k.confidence : 0), price: last.close, dip: 0, tobo: 1, atr: (last.atr > 0) ? last.atr : null, avgVol: Math.round(avgVol), er: _er, preMom, rets20: _rs20, breakout: 1, boTarget: +(neck + (neck - head)).toFixed(2),
          stopLoss: +rsh.toFixed(2), target1: +(neck + (neck - head)).toFixed(2), mod: "TOBO", adx: Math.round(k?.adx || 0), htf: k?.higherTrend, ret60: +ret60.toFixed(1), aboveMa50 };
        base.rr = last.close > rsh ? +((base.target1 - last.close) / (last.close - rsh)).toFixed(2) : 0;
        return base;
      }
    }
  }
  const _sw = swingAlan(daily);   /* 🌊 e8/e21: kademeli çıkış (cfg.kad) */
  if (!k || k.final === "NÖTR") return null;
  // KALİTE FİLTRESİ — daha isabetli, daha az gürültü. DİP DÖNÜŞLER muaf (karşı-trend doğrulanmış giriş).
  const isDip = !!k.dipSignal;
  if (!off.conf && k.confidence < MIN_CONF) return null;                                 // zayıf sinyalleri ele (varsayılan 65)
  if (!off.adx && !isDip && (k.adx || 0) < MIN_ADX) return null;
  // 2026-11-27 sadeleştirme: "üst zaman ⚠", "düşen haftalık trende AL yok", "yükselen haftalık trende SAT yok" KALDIRILDI —
  // 12 ay saatlik simülasyonda getiri VE sinyal sayısı birebir aynıydı (motor bu durumları zaten eliyor). Kullanıcı onayıyla.                        // trendsiz/choppy gürültü (dip hariç)
  if (!off.vol && !isDip && k.final === "AL" && (last.volume || 0) / sessFrac(last.ts) < avgVol * 0.7) return null;   /* ABD #1: sabah kısmi mumun hacmi tam günle kıyaslanmıyor */ // hacim kuruması = teyitsiz AL
  const _gec = !off.rsi && !isDip && k.final === "AL" && (last.rsi || 0) >= (off.rsiEsik || 63); if (_gec && !io.gecTut) return null;   /* io.gecTut: geç giriş AL'i "gec" işaretiyle döner; listelerde yok, yalnız Eagle cfg.gecAl ile görür (#245, 9 yıl GG0 9/10) */   /* off.rsiEsik: yalnız simülatör (GG70) */ // aşırı-alımda/geç girişi ele (backtest: erken giriş %42 vs geç %34)
  // 🧠 Endeks Tara "hisse kartı"ndan bota taşınan bilgi (2026-12-06, kullanıcı): klasik pivot (önceki günün Y/D/K) + olası bölünme/bedelsiz boşluğu (son 5 günde ±%30 kapanış sıçraması: veri düzeltilmemiş olabilir, sinyal yanıltıcı). Yalnız BİLGİ; karar mantığı değişmez.
  const _pd = daily[daily.length - 2], _P = _pd ? (_pd.high + _pd.low + _pd.close) / 3 : 0, pv = _P > 0 ? { p: +_P.toFixed(2), r1: +(2 * _P - _pd.low).toFixed(2), s1: +(2 * _P - _pd.high).toFixed(2) } : null;
  const ca = daily.slice(-6).some((b, i, a) => i && a[i - 1].close > 0 && Math.abs(b.close / a[i - 1].close - 1) > 0.3);
  return { sym, ..._sw, st2: _st2, gec: _gec || undefined, pv, orb, ttm, m20: last.ma20 > 0 ? +(+last.ma20).toFixed(2) : undefined, ca: ca || undefined, ew: _ew && _ew.dusus.includes("stDonus") ? "stDonus" : undefined, k15,   /* hisse: Supertrend aşağı dönüşü (Eylül 2026 çöküşünde en çok düşenleri ayırdı, 2 yılda 3 dönem 10 gün kenarı) */ hvr: hvRank(daily), signal: k.final, confidence: k.confidence, price: last.close, dip: isDip ? (k.dipSignal.score || 0) : 0, sok: (isDip && sokVar(daily)) || undefined, atr: (last.atr && last.atr > 0) ? last.atr : null, avgVol: Math.round(avgVol), er: _er, preMom, rets20: _rs20, breakout, boTarget,
           stopLoss: k.stopLoss, target1: k.target1, mod: k.mod, hint: k.entryHint, adx: Math.round(k.adx || 0), htf: k.higherTrend, ret60: +ret60.toFixed(1), aboveMa50, ..._tierIn, rr: rrDuz(last.close, k.stopLoss, k.target1), dr: k.final === "AL" ? direncOf(daily, last.close) : undefined };
}
async function scanAll(io) {   // io verilmezse canlı Yahoo (scanOne varsayılanı)
  const out = []; EWC.n = 0; EWC.k = {};
  for (let i = 0; i < syms.length; i += CONC) {
    const r = await Promise.all(syms.slice(i, i + CONC).map(s => scanOne(s, io).catch(() => null)));
    r.forEach(x => x && out.push(x));
  }
  out.sort((a, b) => a.signal !== b.signal ? (a.signal === "AL" ? -1 : 1) : b.confidence - a.confidence);
  return out;
}

// ---------- Kurulum (setup) etiketi + performans öğrenme ----------
// Her AL adayını kurulum tipine etiketle; kapanan işlemlerden tip-bazlı beklenti ölç.
let _staleNote = "", _macroNote = "", _vixNote = "", _vix = null, _egNote = "", _eg = null;
/* 📉 ENDEKSİN GERİSİNDE (ABD "Hisse AL SPY gerisinde → zayıf etiketi", 2026-12-11 #202): son 8 haftada SONUÇLANAN Yeni AL fikirleri aynı günlerde XU100'ün gerisindeyse yeni AL satırlarına temkin bilgisi · ileriye bakmaz (yalnız sonuçlanmış fikir) · KARAR ETKİSİZ · 10 sonuç birikmeden gösterilmez */
export const setEg = v => { _eg = v; }, setEgNote = v => { _egNote = v; }, setMacroNote = v => { _macroNote = v; }, setStaleNote = v => { _staleNote = v; };   // ESM: başka modülden atama için (bölme 2026-12-13)
async function vixLoad() { try { const v = await fetchVix(); _vix = v.at(-1)?.close ?? null; } catch { _vix = null; }
  _vixNote = _vix > 25 ? `🌪 VIX ${_vix.toFixed(1)} (>25): küresel risk iştahı düşük; yeni pozisyonda boyutu kendi tercihine göre küçültebilirsin. Ölçüm (5 yıl): bu günlerden sonra BIST 10g getirisi normal günlerden kötü DEĞİL, bot otomatik küçültmez.` : ""; return _vix; }
// SİTE VERİSİ (gist eagle_signals.json): botun ürettiği her şeyin son hali → standalone/bot.html okur (uygulama gist'e YAZMAZ, yalnız okur).
const _PX = {}, _BOS = {}, _Z52 = {};
const gecLine = g => `⏫ ${g.sym} · AL ${g.ilk} · ${g.e}₺${g.px != null ? ` → ${+g.px.toFixed(2)}₺ (${g.ch >= 0 ? "+" : ""}%${g.ch})` : ""} · ${g.neden}`;

export { EWC, M15, _BOS, _PX, _Z52, _eg, _macroNote, _staleNote, _vix, _vixNote, buildScanMsg, fmtTime, hvAt, hvRank, isTradingHours, scanAll, scanOne, sigLine, viopCodes, vixLoad };
