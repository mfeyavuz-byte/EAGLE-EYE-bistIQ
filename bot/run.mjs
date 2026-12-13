#!/usr/bin/env node
// EAGLE EYE — Otonom motor botu (bulutta, cihaz gerekmez)
// 1) ~195 BIST hissesini (bot/symbols.json) UYGULAMANIN KENDİ MOTORUYLA tarar (getSignals) -> AL/SAT -> Telegram
// 2) AI TRADER sanal portföyünü yönetir (aç/kapat, TP/SL/trailing) -> Telegram
// State Gist'te (feybot_paper.json). Bağımlılıksız (Node 20+ ESM).

import { getSignals, enrichData, getHigherTrend } from "./engine.mjs";
import { erkenUyari, piyasaAlarm } from "./erken-uyari.mjs";   // 🚨 erken uyarı (tools/erken-olc.mjs ile ölçüldü; yalnız BİLGİ)
import EWJ from "./erken-uyari.json" with { type: "json" };
import TARA from "./tara-listesi.json" with { type: "json" };
import { ETIKET, etiketler, etiketKarne, canliKurallar, onerilecek, karneSatir } from "./etiket.mjs";
import { pack as m15Pack, unpack as m15Unpack, mergeRows as m15Merge, byWeek as m15Weeks, lastDays as m15Last, numAudit, SLOT5 } from "./m15.mjs";
let M15 = {};   // ⚡ bu taramanın 15 dk mumları (sembol → satırlar): scanOne k15 (kartla aynı 15 dk karar) + uygulama m15.json
const EWC = { n: 0, k: {} };   // tarama başına: kaç hissede hangi dedektör tetiklendi (piyasa geneli alarm)
import BOLX from "./bolunme.json" with { type: "json" };   // bölünme tablosu: yalnız bu hisselerin geçmiş dosyası bir kez tam çekilir
import { fetchTV, yahooHeadlines, fetchRange, dedupWeeks, fetchSpark, fetchMonthlyMax, fetchIntra, fetchGlobal, fetchVix, fetchDaily, fetchWeekly, fetchIndexClose, weekKey, istDay } from "./data.mjs";
import { buildModels, modelMsg } from "./model-portfolio.mjs";
import { mcpCall, mcpHealth, mcpRows, anSummary } from "./mcp.mjs";
import { sendPush, parseSub, vapidKeys } from "./webpush.mjs";
import { grokXSentiment, geminiAdvise, grokEnabled, geminiEnabled, llmDiag, grokLastError } from "./llm.mjs";
import { positionScan } from "./position-scan.mjs";
import { fetchNews } from "./news.mjs";
import syms from "./symbols.json" with { type: "json" };
import THEMES from "./themes.json" with { type: "json" };
import ALLSYMS from "./allsymbols.json" with { type: "json" };
import VIOPJ from "./viop.json" with { type: "json" };
import EXCL from "./excluded.json" with { type: "json" };
import TEMJ from "./teminat.json" with { type: "json" };   // VİOP teminat oranları (PSR) — haftada bir tazelenir   // fon krizi dışlama listesi (GESAN, EUPWR istisna)   // pay vadeli dayanakları (Borsa İstanbul resmi listesi)   // uygulamada aranabilen tüm hisseler (grafik verisi)
import SECTORS from "./sectors.json" with { type: "json" };
import MACRO from "./macro.json" with { type: "json" };
import { analyzeNewsImpact } from "./news-impact.mjs";
import { pathToFileURL } from "node:url";
import { isHoliday, closeMin } from "./gate.mjs";   // 🗓 BIST tatil takvimi (bot/tatil.json)
import { sealFiles, unseal, isSealed } from "./seal.mjs";
import { metaP } from "./meta.mjs";   // 🎯 META deneyi (cfg.metaW yalnız simülatörde)   // 🔒 yayın şifresi (PANEL_KEY yoksa düz)
import { mergeTrades, riskMultR, posStats, bayrakKarne, kaymaKarne, kellyCarpan, rOf as rOfT } from "./atif.mjs";   // pozisyon bazlı istatistik (yarım satış birleşik) · ortalama R risk çarpanı
import BAYR from "./bayraklar.json" with { type: "json" };
import KVGERI from "./kv-geri.json" with { type: "json" };
import DENOZ from "./denendi-ozet.json" with { type: "json" };   /* 🧭 vade özeti (tools/denendi.mjs) */   /* ⏪ KAL/KAPAT geriye dönük ölçüm (tools/kv-geri.mjs) */
import ACO from "./acilis-olc.json" with { type: "json" };   // 🌅 açılış yönü ölçümü (acilis-olc.mjs)   // canliya-al: onaylı bayraklar
import { readFileSync as _rfs } from "node:fs";   // 📋 istek defteri (istekOzet)
const VER = (process.env.GITHUB_SHA || "").slice(0, 7) || undefined;   // uzlastir: işlemi açan kod sürümü
import { canliFlags, kuralBildir, bayrakKomut, kuralListe, KAPI } from "./kural.mjs";
import { portfoyRiskCanli, portfoyRiskSatir } from "./risk-golge.mjs";
import { piyasaRozet, piyasaRozetSatir } from "./egitim.mjs";   /* 🚦 canlı = onaylı (ONAYLI ∪ /kural ac) − kapat − haftalık kapıda kanıtı düşen (2026-12-13) */
let LIVE_FLAGS = canliFlags(BAYR), _kapi = null;   // onaylı bayraklar canlı cfg'ye (simülatördeki B de taşır)

const TG_TOKEN = process.env.TG_TOKEN || "";
const PANEL_URL = "https://mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/";
async function setMenuApp(url) {   /* sohbetin solundaki menü düğmesi uygulamayı Telegram içinde açar */
  try { const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/setChatMenuButton`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ menu_button: { type: "web_app", text: "📊 Panel", web_app: { url } } }), signal: AbortSignal.timeout(10e3) });
    return !!(await r.json())?.ok; } catch { return false; }
}
const TG_CHAT  = process.env.TG_CHAT  || "";
const GIST_TOKEN = process.env.GH_GIST_TOKEN || "";
const GIST_ID    = process.env.GIST_ID || "";
const PAPER_FILE = "feybot_paper.json";
const START = +(process.env.START_CASH || 500000);   // başlangıç sermayesi (varsayılan 500.000₺)
const MIN_CONF = +(process.env.MIN_CONF || 65);       // sinyal kalite barı (güven); 50→65
const MIN_ADX = +(process.env.MIN_ADX || 20);         // trend gücü barı (ADX); trendsiz=gürültü
const NEWS_ARCH  = "eagle_news_scores.json";   // günlük haber puanı arşivi (ölçüm için)
const CONC = +(process.env.CONC || 8);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtTime = () => new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });
const sectorOf = sym => Object.entries(SECTORS).find(([, ss]) => ss.includes(sym))?.[0];
// BIST seansı: hafta içi 09:55–18:05 İstanbul. Dışındaysa YENİ pozisyon açılmaz.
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
let _tgLast = 0;
/* 📨 SİTE = TELEGRAM (2026-12-08, #172): sitede bölümü olmayan 5 otomatik mesajın SON metni siteye de yazılır (siteSave birleştirir). Kişisel mesajlar (portföy, alarm) GİRMEZ. */
const _SM = { kural: /^🟡 KURAL KANITLANDI/, canli: /^🚦 CANLI KURAL AÇILDI/, ai: /^🦾 GÜNLÜK AI YORUM/, hafta: /^📆 HAFTALIK ÖZET/, tutus: /^📅 TUTUŞ LİSTESİ/ }, _siteMsg = {};
export function siteMsgTut(text) { const t = String(text || ""); for (const [k, re] of Object.entries(_SM)) if (re.test(t)) _siteMsg[k] = { t: Date.now(), m: t.slice(0, 3500) }; return _siteMsg; }
/* 🔕 TELEGRAM SESSİZ YEDEK (2026-12-10, kullanıcı "evet yalnız acil + akşam özeti yap"): Telegram'a yalnız komut yanıtları, acil uyarılar
   (fiyat alarmı / portföy · model stop / anlık uyarı / sistem uyarısı / bot hatası) ve akşam gün sonu özeti gider. Gerisi site + uygulama 📬 + telefon bildiriminde.
   Susturulan mesaj "gönderildi" sayılır (true): günlük işaretler bozulmaz, tekrar denenmez. TG_HEPSI=1 eski davranış (test). */
export const TG_ACIL = /^(⚡ ANLIK UYARI|⚠ PORTFÖY UYARISI|🛑 MODEL PORTFÖY STOP|🩺 SİSTEM UYARISI|⚠ EAGLE EYE bot HATASI|⚠ Bot \d)/u;
let _tgKomut = false;
export const tgGider = (text, o = {}) => process.env.TG_HEPSI === "1" || !!o.aksam || _tgKomut || TG_ACIL.test(String(text || ""));
/* 📬 BİLDİRİM AKIŞI (2026-12-10, kullanıcı "masaüstünde bildirimleri görmek için telegram ayarı gerekmesin. abd tarafında da olduğu gibi yap"):
   ABD panelindeki gibi bot her otomatik bildirimi site verisine (eagle_signals.json → feed, son 80) yazar; uygulama ve site açılınca 📬 kutusu buradan dolar.
   Gist herkese açık → KİŞİSEL olanlar (fiyat alarmı, portföy, karnem, komut yanıtları) GİRMEZ. 90 dk özeti tek tek (qMsg) girer, toplu başlık girmez. */
const _feed = [], FEED_KISISEL = /^(⚡ ANLIK UYARI|⚠ PORTFÖY UYARISI|🧾 KARNEM|💼|🗂 SON 90 DK)/u;
/* 📬 2026-12-11: 1500 karakter takip listesini TRMET ortasında kesiyordu (TUPRS/XBANK/YEOTK yoktu) → 4000 (Telegram ~4096), satır sınırında kesilir */
const _kes = (b, n) => { if (b.length <= n) return b; const i = b.lastIndexOf("\n", n - 2); return b.slice(0, i > n * 0.6 ? i : n - 2) + "\n…"; };
export function feedTut(text, tag = "bot") { const t = String(text || "").trim(); if (!t || _tgKomut || FEED_KISISEL.test(t)) return _feed;
  const [title, ...r] = t.split("\n"), body = _kes(r.join("\n").trim(), 4000), ts = Date.now(); let h = 0; for (const ch of title + body.slice(0, 200)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  _feed.push({ id: ts.toString(36) + (h >>> 0).toString(36), t: ts, title: title.slice(0, 140), body, tag }); return _feed; }
async function sendTG(text, o = {}) {
  siteMsgTut(text); feedTut(text);
  if (!tgGider(text, o)) { console.log("[TG] sessiz (yalnız site/📬):", String(text).split("\n")[0].slice(0, 60)); return true; }
  if (!TG_TOKEN || !TG_CHAT) { console.log("[TG] yapılandırılmamış"); return false; }
  const LIM = 3900, parts = []; let cur = "";
  const lines = String(text).split("\n").flatMap(l => l.length > LIM ? l.match(new RegExp(`[\\s\\S]{1,${LIM}}`, "g")) : [l]);
  for (const line of lines) {
    const add = cur ? cur + "\n" + line : line;
    if (add.length > LIM && cur) {   // mümkünse BÖLÜM sınırından (boş satır) böl → ikinci parça bölüm ortasından başlamasın
      const bi = cur.lastIndexOf("\n\n");
      if (bi > LIM * 0.4) { parts.push(cur.slice(0, bi)); cur = cur.slice(bi + 1) + "\n" + line; if (cur.length > LIM) { parts.push(cur.slice(0, cur.lastIndexOf("\n"))); cur = line; } }
      else { parts.push(cur); cur = line; }
    } else cur = add;
  }
  if (cur) parts.push(cur);
  const GAP = +(process.env.TG_GAP_MS ?? 1000);
  let ok = true;
  for (const p of parts) {
    let done = false;
    for (let at = 1; at <= 3 && !done; at++) {
      const wait = _tgLast + GAP - Date.now(); if (wait > 0) await sleep(wait);
      try {
        const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
          method: "POST", signal: AbortSignal.timeout(15000), headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: TG_CHAT, text: p, disable_web_page_preview: true }),
        });
        _tgLast = Date.now();
        if (r.ok) { done = true; break; }
        const j = await r.json().catch(() => ({}));
        console.error(`[TG] hata ${r.status} (deneme ${at}/3)`, String(j.description || "").slice(0, 120));
        if (r.status === 429) await sleep(Math.min(+(j.parameters?.retry_after) || 3, 30) * 1000 + 250);
        else if (r.status < 500) break;                         // 400/401/403: tekrar denemek anlamsız (ör. sohbet yok, token geçersiz)
        else await sleep(1500 * at);
      } catch (e) { _tgLast = Date.now(); console.error(`[TG] ${e.message} (deneme ${at}/3)`); await sleep(1500 * at); }
    }
    if (!done) ok = false;
  }
  return ok;
}

// HİSSE TARA mesajı. HİÇBİR AL/SAT KAYBOLMAZ: en güçlü 15'i ayrıntılı, kalanı kısa liste (alfabetik); başlıkta TOPLAM sayı.
// Eskiden yalnız ilk 15 gösteriliyor, başlıkta da gösterilen sayı ("SAT (15)") yazıyordu → liste tam sanılıyordu.
// Geçmiş tekrarı (2026-06-16..11-20, 112 işlem günü): SAT 99 günde 15'i aştı (en kötü 2026-10-16: 118 SAT, 103'ü mesajda yoktu);
// AL hiç aşmadı. Sebep Telegram sınırı DEĞİL (en uzun mesaj ~1.6k krk) — bu kesim. AI TRADER her zaman TÜM sinyalleri kullandı.
// SADE SATIR (kullanıcı isteği 2026-11-28): yalnız giriş · hedef · stop. Seviyeler AI TRADER'ın kendi kuralı:
// stop mesafesi = 2×ATR (ATR yoksa fiyatın %3'ü), hedef = 2 × stop mesafesi. SAT'ta yön ters (stop üstte, hedef altta).
// Stop mesafesi 2×ATR, EN ÇOK %8 (2026-11-28 düzeltme: taban/tavan serisinden sonra ATR şişiyordu → MAGEN hedef −%77, stop +%38 gibi saçma seviyeler)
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
const VIOPSET = new Set(VIOPJ.list), EXTRA = ["XU030", "XTUMY", "USDTRY", "XAU", "XAG", "XPD"], ANAME = { XU030: "BIST 30 (VİOP endeks dayanağı)", XTUMY: "BIST TÜM-100", USDTRY: "ABD doları / TL", XAU: "Altın/USD", XAG: "Gümüş/USD", XPD: "Paladyum/USD" };   // 2026-12-06: kullanıcı adı (VİOP hariç her yerde)
// VADE KURALI (2026-12-01): kontrat ayın son iş gününde biter; o gün 18:15'ten (seans sonu) sonra BİTMİŞ sayılır → sonraki vade.
// Aynı anda 3 vade işlem görür: pay vadeli ardışık 3 ay · endeks (XU030) ardışık 3 çift ay. viopCodes → [en yakın, sonraki, sonraki].
function viopCodes(sym, d = new Date(), n = 3) {
  const t = new Date(d.getTime() + 3 * 3600e3), even = sym === "XU030", now = t.toISOString().slice(0, 16), out = []; let y = t.getUTCFullYear(), m = t.getUTCMonth();
  for (let k = 0; k < 30 && out.length < n; k++) { const last = new Date(Date.UTC(y, m + 1, 0)); while (last.getUTCDay() === 0 || last.getUTCDay() === 6 || isHoliday(last.toISOString().slice(0, 10))) last.setUTCDate(last.getUTCDate() - 1);
    const ld = last.toISOString().slice(0, 10), endT = closeMin(ld) < 1080 ? "T13:00" : "T18:15";   // arife yarım gün: 13:00
    if ((!even || (m + 1) % 2 === 0) && now < ld + endT) out.push(`F_${sym}${String(m + 1).padStart(2, "0")}${String(y % 100).padStart(2, "0")}`);
    if (++m > 11) { m = 0; y++; } }
  return out;
}
const viopCode = (sym, d = new Date()) => viopCodes(sym, d, 1)[0] || `F_${sym}`;
// Resmi liste: Borsa İstanbul "Veri Dağıtıcı Kuruluşlarda VİOP Sözleşmeleri" sayfası → haftada bir (gün sonu). Sayfa okunamaz / şüpheli kısa ise eski liste kalır.
async function viopRefresh(st) {
  if (!st || (st.viopL?.d && Date.now() - st.viopL.d < 7 * 864e5)) return false;
  try { const r = await fetch("https://borsaistanbul.com/piyasalar/viop/piyasa-isleyisi/veri-dagitici-kuruluslarda-viop-sozlesmeleri", { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) }); if (!r.ok) return false;
    const t = (await r.text()).replace(/<[^>]+>/g, " "), A = new Set(ALLSYMS), L = [...new Set(t.match(/\b[A-Z][A-Z0-9]{3,5}\b/g) || [])].filter(x => A.has(x)).sort();
    if (L.length < 30) { console.log(`VİOP listesi şüpheli (${L.length}) — eski liste korunuyor.`); return false; }
    st.viopL = { d: Date.now(), list: L }; VIOPSET.clear(); for (const x of L) VIOPSET.add(x); console.log(`VİOP pay vadeli listesi tazelendi: ${L.length} hisse`); return true; } catch (e) { console.error("VİOP listesi:", e.message); return false; }
}
// 🧮 VARANT/OPSİYON (Black-Scholes, temettüsüz) — uygulama/site hesaplayıcısıyla aynı formül
const ncdf = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
function bsm(S, K, T, r, v, call) {
  if (!(S > 0 && K > 0 && v > 0)) return null; if (T <= 0) return { p: Math.max(0, call ? S - K : K - S), d: call ? (S > K ? 1 : 0) : (S < K ? -1 : 0), th: 0 };
  const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r + v * v / 2) * T) / sq, d2 = d1 - sq, df = Math.exp(-r * T), pdf = Math.exp(-d1 * d1 / 2) / Math.sqrt(2 * Math.PI);
  const p = call ? S * ncdf(d1) - K * df * ncdf(d2) : K * df * ncdf(-d2) - S * ncdf(-d1), th = (-(S * pdf * v) / (2 * Math.sqrt(T)) - (call ? r * K * df * ncdf(d2) : -r * K * df * ncdf(-d2))) / 365;
  return { p, d: call ? ncdf(d1) : ncdf(d1) - 1, th };
}
// Geçmiş oynaklık (20 gün, yıllık) ve son 1 yıl içindeki sırası (0–100)
const hvAt = (c, j, n = 20) => { if (j < n) return null; const r = []; for (let i = j - n + 1; i <= j; i++) r.push(Math.log(c[i] / c[i - 1])); const m = r.reduce((a, b) => a + b, 0) / n; return Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) * 252); };
function hvRank(d) { const c = (d || []).map(b => b.close).filter(x => x > 0), j = c.length - 1; if (j < 120) return null; const cur = hvAt(c, j), H = []; for (let k = Math.max(20, j - 251); k <= j; k++) { const h = hvAt(c, k); if (h != null) H.push(h); }
  return cur == null || H.length < 60 ? null : Math.round(H.filter(h => h <= cur).length / H.length * 100); }
const hvNow = d => { const c = (d || []).map(b => b.close).filter(x => x > 0); return hvAt(c, c.length - 1); };
const hvNote = s => s.signal !== "AL" || s.hvr == null ? "" : s.hvr >= 80 ? ` · ⚠ oynaklık yıl içi %${s.hvr} dilimde (varant/opsiyon pahalı → spot/vadeli)` : s.hvr <= 20 ? ` · oynaklık düşük (%${s.hvr} dilim → varant görece ucuz)` : "";
// Kontrat kodundan vade: F_THYAO1226 → 2026-12 ayının son iş günü
const viopExp = code => { const m = String(code).match(/^F_([A-Z0-9]+?)(\d{2})(\d{2})$/); if (!m) return null; const last = new Date(Date.UTC(2000 + +m[3], +m[2], 0)); while (last.getUTCDay() === 0 || last.getUTCDay() === 6 || isHoliday(last.toISOString().slice(0, 10))) last.setUTCDate(last.getUTCDate() - 1); return { sym: m[1], exp: last.toISOString().slice(0, 10) }; };
const daysTo = (iso, base = Date.now()) => Math.ceil((Date.parse(iso + "T15:00:00Z") - base) / 864e5);
// 🏦 NAKİT FAİZİ (kullanıcı 2026-12-01: bot kurulduğundan beri TL faizi ortalama %39) — boştaki nakit günlük %39/365 işler
const CASH_RATE = 0.39;
// 📑 VİOP TEMİNATI: teminat/kontrat = PSR × fiyat × sözleşme büyüklüğü (Gedik Yatırım tablosu, Takasbank PSR + kurum uygulaması)
let TEM = TEMJ.rows || {};
const TKEY = { XU030: "XU030D", XAU: "XAUUSD", XAG: "XAGUSD", XPD: "XPDUSD" }, METALK = new Set(["XAUUSD", "XAGUSD", "XPDUSD", "XPTUSD"]);
// teminat = PSR × YAKIN VADE fiyatı × büyüklük (kullanıcının Takasbank listesiyle 33/33 doğrulandı); yakın vade ≈ spot × (1 + %39 × kalan gün/365). Metaller: USD, spot.
const marginOf = (sym, price, base = Date.now()) => { const k = TKEY[sym] || sym, r = TEM[k]; if (!r || !(price > 0)) return null; if (METALK.has(k)) return +(r.p * price * r.s).toFixed(2);
  const x = viopExp(viopCodes(sym, new Date(base))[0]); return +(r.p * (x ? futPx(price, x.exp, base) : price) * r.s).toFixed(2); };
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
const futPx = (S, exp, base) => S * (1 + CASH_RATE * Math.max(0, daysTo(exp, base)) / 365);
const futVal = (st, priceOf, base) => Object.values(st.fpos || {}).reduce((a, f) => { const S = priceOf(f.sym); return a + f.margin + (S > 0 ? f.side * (futPx(S, f.exp, base) - f.e) * f.n * f.mult : 0); }, 0);
// Geriye dönük faiz: işlem geçmişinden her günün yatırılmış tutarı → boştaki nakit × %39/365 × gün; equityLog de düzeltilir
// 📈 GÜNLÜK FAİZ EĞRİSİ (2026-12-06, kullanıcı: "faizi tek seferde koydun, günlük ekle"): sermaye kaydındaki boşluklar (bot 11 Eyl–22 Kas çalışmadı)
// iş günü iş günü doldurulur; nakit faizi günlük birikimle (bileşik, %39/365) iki uç arasında dağıtılır → grafikte basamak yok.
function eqFill(E) {
  const out = []; for (let i = 0; i < (E || []).length; i++) { out.push(E[i]); const a = E[i], b = E[i + 1]; if (!b) break;
    const days = []; for (let t = Date.parse(a.d) + 864e5; t < Date.parse(b.d); t += 864e5) { const w = new Date(t).getUTCDay(); if (w && w < 6) days.push(new Date(t).toISOString().slice(0, 10)); }
    const n = Math.round((Date.parse(b.d) - Date.parse(a.d)) / 864e5); if (!days.length || n < 2) continue;
    const g = Math.pow(b.eq / a.eq, 1 / n); for (const d of days) out.push({ ...a, d, eq: Math.round(a.eq * Math.pow(g, Math.round((Date.parse(d) - Date.parse(a.d)) / 864e5))), fill: 1 }); }
  return out; }
function intRetro(st, today) {
  const E = st.equityLog || []; if (E.length < 2) { st.intRetro = { d: today, total: 0 }; return 0; }
  const inv = d => (st.trades || []).filter(t => t.open && t.close && t.open <= d && d < t.close).reduce((a, t) => a + (t.entry || 0) * (t.lot || 0), 0) + Object.values(st.pos || {}).filter(p => p.date && p.date <= d).reduce((a, p) => a + p.entry * p.lot, 0);
  let cum = 0; for (let i = 0; i < E.length; i++) { E[i].eq = Math.round(E[i].eq + cum); if (i < E.length - 1) { const g = Math.max(0, Math.round((Date.parse(E[i + 1].d) - Date.parse(E[i].d)) / 864e5)), idle = Math.max(0, E[i].eq - cum - inv(E[i].d)); cum += idle * CASH_RATE / 365 * g; } }
  const tail = Math.max(0, Math.round((Date.parse(today) - Date.parse(E.at(-1).d)) / 864e5)); cum += Math.max(0, st.cash) * CASH_RATE / 365 * tail;
  st.cash += cum; st.intEarned = (st.intEarned || 0) + cum; st.intRetro = { d: today, total: Math.round(cum) }; return cum;
}
const viopNote = s => { if (s.signal !== "AL" || !VIOPSET.has(s.sym)) return ""; const c = viopCodes(s.sym); return ` · 📑 VİOP: ${c[0]} (sonraki ${c.slice(1).map(x => x.slice(-4)).join(" · ")}; pay vadeli, kaldıraçlı)`; };
// Endeks / değerli metal için teknik motor (likidite filtresi YOK — hisse değil): sinyal + güven + Elliott + trend
const EWK = ["W5", "ABC", "W3", "TRI", "IMP", "TRI-"];
async function assetSig(key) {
  const d = await fetchDaily(key).catch(() => []), w = await fetchWeekly(key).catch(() => []); if (d.length < 60) return null;
  const k = getSignals(enrichData(d), getHigherTrend(w), w), pa = paCore(d), tf = trendFlags(d), c = d.at(-1).close, ew = [...pa.sat, ...pa.al].find(x => EWK.includes(x.k));
  const dir = /SAT/.test(k?.final || "") ? "SAT" : /AL/.test(k?.final || "") ? "AL" : "NÖTR";
  const mt = d.t || d.at(-1).ts, stale = Date.now() - mt > 3 * 3600e3 && isTradingHours();   // Yahoo endeks/metal verisi bazen güncellenmiyor (30 Kasım: XU030 Cuma kapanışında kaldı)
  const hv = hvNow(d), em = hv ? { g: +(hv / Math.sqrt(252) * 100).toFixed(2), h: +(hv / Math.sqrt(252) * Math.sqrt(5) * 100).toFixed(2) } : null;
  return { key, stale, mt, em, hv: hv ? +(hv * 100).toFixed(1) : null, n: ANAME[key] || key, c, dr: +((c / d.at(-2).close - 1) * 100).toFixed(2), r21: d.length > 22 ? +((c / d.at(-22).close - 1) * 100).toFixed(2) : null, dir, f: k?.final || "NÖTR", conf: k?.confidence || 0, ew: ew ? ew.why : null, tt: !!tf?.tt };
}
const assetLine = a => `${a.dir === "AL" ? "🟢" : a.dir === "SAT" ? "🔴" : "⚪"} ${a.n}: ${a.key === "XU030" ? "" : "$"}${a.c.toLocaleString("tr-TR")} (bugün ${pct(a.dr)}${a.r21 != null ? ` · 1 ay ${pct(a.r21)}` : ""}) — motor: ${a.f}${a.conf ? ` · puan ${a.conf}` : ""}${a.ew ? " · " + a.ew.replace(/^Elliott /, "Elliott: ") : ""}${a.tt ? " · trend şablonunda" : ""}${a.em && a.key === "XU030" ? ` · beklenen hareket: gün ±%${a.em.g} · hafta ±%${a.em.h}` : ""}${a.stale ? " · ⚠ veri bayat (" + new Date(a.mt).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + ")" : ""}`;
// XU030 yön önerisi: motor AL/SAT'a döndüğünde (seansta) Telegram + telefon; aynı yön tekrar edilmez
function xu30Gate(st, dir, now = Date.now()) {   // true = şimdi bildir (durumu günceller)
  if (dir === "NÖTR" || dir === (st.xu30Sent || (st.xu30Dir !== "NÖTR" ? st.xu30Dir : null))) { st.xu30Pend = null; return false; }
  const pd = st.xu30Pend; if (!pd || pd.dir !== dir) { st.xu30Pend = { dir, n: 1 }; return false; }
  if (++pd.n < 2 || (st.xu30At && now - st.xu30At < 90 * 6e4)) return false;
  st.xu30Sent = st.xu30Dir = dir; st.xu30At = now; st.xu30Pend = null; return true;
}
async function xu30Watch(st) {
  const a = await assetSig("XU030"); if (!a || !st || a.stale) return false;   // bayat veriyle öneri yok
  // GÜRÜLTÜ FİLTRESİ (2026-12-03: SAT→NÖTR→SAT gidip gelmeleri gün içinde çok mesaj üretiyordu): NÖTR bildirim üretmez; yalnız SON BİLDİRİLEN yönden
  // farklı yön, 2 tarama üst üste (~30 dk) sürerse ve son bildirimden ≥90 dk geçtiyse bildirilir.
  if (!xu30Gate(st, a.dir)) return !!st.xu30Pend;
  const code = viopCode("XU030"), m = `📈 VİOP ENDEKS ÖNERİSİ · ${fmtTime()}\n${assetLine(a)}\n→ Endekste ${a.dir === "AL" ? "YÜKSELİŞ" : "DÜŞÜŞ"} beklentisi: ${code} ${a.dir === "AL" ? "ALIŞ (uzun)" : "SATIŞ (kısa)"}\nVadeli fiyat = endeks + TL faizi farkı (baz); kaldıraç + günlük teminat riski. Ölçüm (XU030 4 yıl, tools/xu30-olc.mjs): bu yön önerisinin kenarı yok; yalnız bilgi.`;
  await qMsg(st, `📈 VİOP endeks ${a.dir === "AL" ? "yükseliş" : "düşüş"}`, m); return true;
}
const sigLine = s => { const l = lv(s), t = tierOf(s); return `${t.startsWith("GÜÇLÜ") ? (s.signal === "AL" ? "🟢🟢" : "🔴🔴") : (s.signal === "AL" ? "🟢" : "🔴")} ${s.sym} ${t} · giriş ${s.price}₺ · hedef ${l.tgt}₺ · stop ${l.stop}₺${viopNote(s)}${hvNote(s)}`; };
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
const READ_FAILED = Symbol("gist_read_failed");
// Son gist hatası (HTTP durum; -1 = ağ). 0 = sorun yok. Telegram raporuna uyarı olarak yazılır —
// 2026-09'da token süresi dolunca bot 2+ ay SESSİZCE durmuştu (okuma/yazma 401, kimse fark etmedi).
let gistErr = 0;
async function gistGet(file, fallback) {
  if (!GIST_TOKEN || !GIST_ID) return fallback;
  try {
    const r = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      headers: { Authorization: "Bearer " + GIST_TOKEN, Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(20000),   // takılan bağlantı run'ı dakikalarca kilitlemesin (zaman aşımı → READ_FAILED: güvenli)
    });
    if (!r.ok) { gistErr = r.status; console.error(`[Gist] okunamadı: HTTP ${r.status}`); return READ_FAILED; }   // boş SAYMA
    const g = await r.json(), fo = g.files?.[file];
    if (!fo) return fallback;                       // gist var, dosya yok = gerçekten ilk kez
    let c = fo.content;
    // 2026-11-29 KRİTİK: GitHub gist yanıtında toplam ~1 MB'tan sonraki dosyaların içeriği BOŞ gelir (truncated:true) → eskiden "dosya yok" sayılıyordu
    // (site verisi sıfırlanıyordu; durum dosyası boş okunsa AI TRADER sıfırlanabilirdi). Artık tam içerik raw_url'den; alınamazsa READ_FAILED.
    if (fo.truncated || !c) { try { const rr = await fetch(fo.raw_url, { headers: { Authorization: "Bearer " + GIST_TOKEN }, signal: AbortSignal.timeout(20000) }); if (!rr.ok) throw new Error("raw " + rr.status); c = await rr.text(); } catch (e) { console.error(`[Gist] ${file} tam içerik alınamadı: ${e.message}`); return READ_FAILED; } }
    if (!c) return fallback; const o = JSON.parse(c);
    /* 🔒 2026-12-10 yayın şifresi: şifreli dosya PANEL_KEY ile çözülür; çözülemezse (anahtar yok/yanlış) okunamadı sayılır → durum ASLA boş sanılmaz */
    if (isSealed(o)) { const u = unseal(o); if (u == null) { gistErr = gistErr || -2; console.error("[Gist] " + file + " şifreli ve çözülemedi (PANEL_KEY yok ya da yanlış): okunamadı sayılır"); return READ_FAILED; } return u; }
    return o;
  } catch (e) { gistErr = gistErr || -1; console.error("[Gist] okuma hatası:", e.message); return READ_FAILED; }   // durum bilinmiyor
}
async function gistPut(files) {
  if (!GIST_TOKEN || !GIST_ID) return;
  try {
    const r = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
      method: "PATCH",
      headers: { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ files: sealFiles(files) }),   /* 🔒 PANEL_KEY varsa kağıt hesap + site dosyası şifreli (bot/seal.mjs) */
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) { gistErr = r.status; console.error(`[Gist] yazılamadı: HTTP ${r.status}`); }
  } catch (e) { gistErr = gistErr || -1; console.error("[Gist] kaydedilemedi:", e.message); }
}

// ---------- Tarama (motor) ----------
// io: veri çekiciler (varsayılan canlı Yahoo). Portföy simülatörü geçmiş günün verisini AYNI koda verir.
/* TTM sıkışma (2026-12-07, ölçülüyor, karar etkisiz): BB(20,2) Keltner(20,1.5×ATR) içinde → "on" · son 3 günde sıkışmadan çıkış → kapanış MA20 üstü "fired", altı "down" */
function ttmOf(d) { const n = d.length; if (n < 45) return undefined;
  const sq = i => { const c = d.slice(i - 19, i + 1), m = c.reduce((a, b) => a + b.close, 0) / 20, sd = Math.sqrt(c.reduce((a, b) => a + (b.close - m) ** 2, 0) / 20); let tr = 0;
    for (let k = i - 19; k <= i; k++) tr += Math.max(d[k].high - d[k].low, Math.abs(d[k].high - d[k - 1].close), Math.abs(d[k].low - d[k - 1].close)); return { on: 2 * sd < 1.5 * tr / 20, m }; };
  const L = sq(n - 1); if (L.on) return "on"; for (let k = 2; k <= 4; k++) if (sq(n - k).on) return d[n - 1].close > L.m ? "fired" : "down"; return undefined; }
async function scanOne(sym, io = { fetchDaily, fetchWeekly }) {
  // SİNYAL = GÜNLÜK mum (çok-günlük pozisyon için doğru tf; MA50/MA200/ADX geçerli).
  const daily = await io.fetchDaily(sym);
  if (daily.length < 60) return null;                                  // yeterli geçmiş yoksa atla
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
        const base = { sym, signal: "AL", confidence: Math.max(70, k?.final === "AL" ? k.confidence : 0), price: last.close, dip: 0, tobo: 1, atr: (last.atr > 0) ? last.atr : null, avgVol: Math.round(avgVol), er: _er, preMom, rets20: _rs20, breakout: 1, boTarget: +(neck + (neck - head)).toFixed(2),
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
  return { sym, ..._sw, gec: _gec || undefined, pv, orb, ttm, m20: last.ma20 > 0 ? +(+last.ma20).toFixed(2) : undefined, ca: ca || undefined, ew: _ew && _ew.dusus.includes("stDonus") ? "stDonus" : undefined, k15,   /* hisse: Supertrend aşağı dönüşü (Eylül 2026 çöküşünde en çok düşenleri ayırdı, 2 yılda 3 dönem 10 gün kenarı) */ hvr: hvRank(daily), signal: k.final, confidence: k.confidence, price: last.close, dip: isDip ? (k.dipSignal.score || 0) : 0, atr: (last.atr && last.atr > 0) ? last.atr : null, avgVol: Math.round(avgVol), er: _er, preMom, rets20: _rs20, breakout, boTarget,
           stopLoss: k.stopLoss, target1: k.target1, mod: k.mod, hint: k.entryHint, adx: Math.round(k.adx || 0), htf: k.higherTrend, ret60: +ret60.toFixed(1), aboveMa50, ..._tierIn, rr: (k.target1 && k.stopLoss && last.close > k.stopLoss) ? +((k.target1 - last.close) / (last.close - k.stopLoss)).toFixed(2) : 0 };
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
function setupOf(s) { return s.tobo ? "tobo" : s.dip ? "dip" : (s.htf === "YUKARI" ? "trend" : "counter"); }
function setupStats(trades) {
  const m = {};
  for (const t of trades || []) { const k = t.setup || "?"; (m[k] = m[k] || { n: 0, w: 0, pnl: 0 }); m[k].n++; if ((t.pnl || 0) > 0) m[k].w++; m[k].pnl += (t.pnl || 0); }
  return m;
}
// AMPİRİK BUDAMA + SOĞUMA: ≥10 kapanan işlemi olan ve SON 10 işlemi net zararda olan kurulum, son işleminin kapanışından
// itibaren COOL_DAYS gün durur; sonra küçük riskle (riskMult 0.6) yeniden denenir. Yeni deneme de zarar ederse yine durur.
// Eskiden süresizdi: kapalı kurulum işlem açmadığı için yeni veri hiç gelmiyor → bir kez kapanan ASLA geri açılmıyordu
// (2026-11: trend Temmuz'dan, dip Ağustos'tan kilitliydi → düşüş rejiminde yalnız dip açılabildiği için AI TRADER hiç işlem açamıyordu).
const COOL_DAYS = 30;
function setupPauses(trades, today = new Date().toISOString().slice(0, 10), pos = null) {
  const by = {}, out = {}; if (pos) trades = mergeTrades(trades, pos);   // pos verilirse yarım satış + kalanı TEK işlem sayılır
  for (const t of trades || []) (by[t.setup || "?"] = by[t.setup || "?"] || []).push(t);
  for (const [k, arr] of Object.entries(by)) {
    if (arr.length < 10) continue;
    const last10 = [...arr].sort((a, b) => String(b.close || "").localeCompare(String(a.close || ""))).slice(0, 10);   // en yeni 10
    const pnl10 = last10.reduce((a, t) => a + (t.pnl || 0), 0);
    const ago = (Date.parse(today) - Date.parse(last10[0].close)) / 864e5;   // tarih yoksa NaN → güvenli taraf: durdur
    if (pnl10 < 0 && !(ago >= COOL_DAYS)) out[k] = { pnl10: Math.round(pnl10), daysLeft: isFinite(ago) ? Math.ceil(COOL_DAYS - ago) : COOL_DAYS };
  }
  return out;
}
// 🧊 EAGLE TRADER KİLİDİ (2026-12-10, kullanıcı "görünür yap"): savunmada yalnız dip açılır; dip soğumadaysa hiç giriş olmaz → sitede neden + bitiş tarihi. Yalnız bilgi, karar değişmez.
export function kilitOzet(st, today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), coolOff = !!LIVE_FLAGS.coolOff) {
  const dur = coolOff ? [] : Object.entries(setupPauses(st?.trades || [], today)).map(([k, v]) => ({ k, bitis: new Date(Date.parse(today) + v.daysLeft * 864e5).toISOString().slice(0, 10) }));
  return { def: !!st?.savunma, dur, tam: !!st?.savunma && dur.some(x => x.k === "dip") };
}
function disabledSetups(trades, today, pos = null) {
  return new Set(Object.keys(setupPauses(trades, today, pos)));
}

// PORTFÖY YÖNETİCİSİ (anahtarsız, kural-tabanlı): kurulumun GERÇEK beklentisine göre risk çarpanı
function riskMult(setup, st, merge = false, pr = null) {   /* pr: CAL deneyi önseli (geçmiş yılların kurulum isabeti) */
  const s = setupStats(merge ? mergeTrades(st.trades, st.pos) : st.trades)[setup];
  if ((!s || s.n < 3) && pr == null) return 1;            // yeterli kanıt yok → nötr
  const wr = ((s?.w || 0) + (pr != null ? 8 * pr : 4)) / ((s?.n || 0) + 8);       // Bayes (Beta 4,4): küçük örneği %50e shrink
  return wr > 0.55 ? 1.3 : wr < 0.45 ? 0.6 : 1;
}
function corr(a, b) {
  if (!a || !b || a.length < 5 || b.length < 5) return 0;
  const n = Math.min(a.length, b.length), x = a.slice(-n), y = b.slice(-n);
  const mx = x.reduce((q, v) => q + v, 0) / n, my = y.reduce((q, v) => q + v, 0) / n;
  let nu = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { const u = x[i] - mx, w = y[i] - my; nu += u * w; dx += u * u; dy += w * w; }
  return (dx && dy) ? nu / Math.sqrt(dx * dy) : 0;
}

// MCP olay/analist/temel katmanı (sunucu-tarafı; yalnız en güçlü adaylar — hız + fail-safe).
// Sinyalleri yerinde zenginleştirir: s.blackout (kazanç yakın), s.weakFund (zararda), s.analyst + güven tilt'i.
async function mcpEnrich(cands) {
  const now = Date.now();
  for (const s of cands) {
    const c0 = s.confidence;
    const [ear, an, fr] = await Promise.all([
      mcpCall("get_earnings", { symbol: s.sym, market: "bist" }),
      mcpCall("get_analyst_data", { symbol: s.sym, market: "bist" }),
      mcpCall("get_financial_ratios", { symbol: s.sym, market: "bist" }),
    ]);
    if (ear?.next_earnings_date) {                                  // kazanç kara listesi: ≤3 gün → gap riski, açma
      const days = Math.round((Date.parse(ear.next_earnings_date) - now) / 864e5);
      if (days >= 0 && days <= 3) { s.blackout = true; s.mcpNote = `bilanço ${days}g`; }
    }
    // analist teyidi → güven tilt'i. Yeni BorsaMCP upside_potential vermiyor → ortalama hedef fiyattan (mean_target) hesapla
    const as_ = anSummary(an), cons = as_?.consensus || "", mt = +(as_?.mean_target) || 0;
    const up = typeof an?.upside_potential === "number" ? an.upside_potential : (mt > 0 && s.price > 0 ? (mt - s.price) / s.price * 100 : undefined);
    if (/strong buy/i.test(cons)) s.confidence = Math.min(99, s.confidence + 8);
    else if (/buy/i.test(cons)) s.confidence = Math.min(99, s.confidence + 4);
    else if (/sell/i.test(cons)) s.confidence = Math.max(0, s.confidence - 6);
    if (cons) s.analyst = cons + (typeof up === "number" ? ` ${up.toFixed(0)}%` : "");
    const pe = fr?.valuation?.pe_ratio;                             // temel kapısı: zarar eden şirket (PE≤0) → ele
    if (typeof pe === "number" && pe <= 0) { s.weakFund = true; s.mcpNote = (s.mcpNote ? s.mcpNote + " · " : "") + "zararda(PE<0)"; }
    s._mcpAdj = s.confidence - c0;                                  // güven ayarı → günlük önbelleğe yazılır
  }
}

// 🏦 BORSA MCP ÖNERİLERİ (kullanıcı isteği 2026-11-28): sunucunun KENDİ taramaları (XU100) + analist konsensüsü + tek hisse kartı.
// Bunlar botun ölçtüğü kurallar DEĞİL → mesajda "bilgi" diye ayrı gösterilir; botun AL/SAT kararını değiştirmez (yalnız mevcut mcpEnrich güven ayarı).
const MCP_PRESETS = [["supertrend_bullish", "🟢 Supertrend AL"], ["t3_bullish", "🟢 T3 AL"], ["bullish_momentum", "🟢 Yükseliş momentumu"], ["oversold", "🔵 Aşırı satım (dip)"], ["bearish_momentum", "🔴 Düşüş momentumu"], ["overbought", "🔴 Aşırı alım (tepe)"]];
const AN_TR = { "strong buy": "GÜÇLÜ AL", buy: "AL", hold: "TUT", sell: "SAT", "strong sell": "GÜÇLÜ SAT", underperform: "ZAYIF", outperform: "GÜÇLÜ" };
const anTr = c => AN_TR[String(c || "").toLowerCase()] || String(c || "?");
const anBuy = s => /buy|outperform/i.test(s?.consensus || "");
function anLine(sym, s, px) {
  const b = (s.strong_buy || 0) + (s.buy || 0), h = s.hold || 0, se = (s.sell || 0) + (s.strong_sell || 0), mt = +s.mean_target || 0, up = mt > 0 && px > 0 ? (mt / px - 1) * 100 : null;
  return `${sym} ${anTr(s.consensus)} (${b} al · ${h} tut · ${se} sat)${mt > 0 ? ` · ort. hedef ${+mt.toFixed(2)}₺${up != null ? ` (${pct(up)})` : ""}` : ""}`;
}
async function mcpAnalyst(list) {   // toplu (10'luk) → { SYM: özet }
  const out = {};
  for (let i = 0; i < list.length; i += 10) { const b = list.slice(i, i + 10), r = await mcpCall("get_analyst_data", { symbol: b.length === 1 ? b[0] : b, market: "bist" }, 25000);
    for (const x of (Array.isArray(r?.data) ? r.data : r ? [{ ...r, symbol: r.symbol || b[0] }] : [])) { const s = anSummary(x); if (x?.symbol && s) out[x.symbol] = s; } }
  return out;
}
async function mcpReco(st) {
  const sc = {}; for (const [p] of MCP_PRESETS) sc[p] = mcpRows(await mcpCall("scan_stocks", { index: "XU100", preset: p, timeframe: "1d" }, 25000)).map(x => ({ sym: x.symbol, c: x.close }));
  const botAL = st?.lastScan?.al || [];
  const list = [...new Set([...WATCH.filter(s => !/^X(BANK|U\d{3}|USIN|UMAL|UHIZ)$/.test(s)), ...botAL])].slice(0, 20), an = await mcpAnalyst(list);
  const px = {}; for (const s of list) { const d = await fetchDaily(s).catch(() => []); px[s] = d.at(-1)?.close ?? null; }
  const ok = Object.values(sc).some(a => a.length) || Object.keys(an).length;
  return { ok, sc, an, px, botAL, err: ok ? "" : (mcpHealth.last || "boş yanıt") };
}
function mcpRecoMsg(R) {
  if (!R.ok) return `🏦 BORSA MCP ÖNERİLERİ\n⚠ Sunucu yanıt vermedi (${R.err}) — bir sonraki çalışmada tekrar denenecek.`;
  let m = `🏦 BORSA MCP ÖNERİLERİ · ${fmtTime()}\n(Borsa MCP'nin kendi XU100 taramaları + analist konsensüsü · bot ölçümü DEĞİL, bilgi)`;
  for (const [p, lab] of MCP_PRESETS) { const a = R.sc[p] || []; m += `\n${lab} (${a.length}): ${a.length ? a.slice(0, 15).map(x => x.sym).join(", ") + (a.length > 15 ? " …" : "") : "—"}`; }
  if ((R.sc.oversold || []).length) m += "\n   ↳ not: botun dipten alım ölçümü 10g negatif → aşırı satımda teyit bekle";
  const rows = Object.entries(R.an); if (rows.length) m += "\n\n📊 ANALİST (takip listesi + botun AL'ları):\n" + rows.map(([s, a]) => anLine(s, a, R.px[s])).join("\n");
  const bull = new Set(["supertrend_bullish", "t3_bullish", "bullish_momentum"].flatMap(p => (R.sc[p] || []).map(x => x.sym)));
  const both = R.botAL.filter(s => bull.has(s) && anBuy(R.an[s]));
  m += `\n\n✅ ÜÇÜ BİRDEN (bot AL + MCP yükseliş taraması + analist AL): ${both.length ? both.join(", ") : "yok"}`;
  return m + "\n⚠ Yatırım tavsiyesi değildir.";
}
// /hisse için Borsa MCP kartı: analist + teknik sinyaller + F/K–PD/DD + bilanço tarihi + son KAP haberi (varsa)
async function mcpStock(sym, px) {
  const [an, ta, fr, ea, nw] = await Promise.all([mcpCall("get_analyst_data", { symbol: sym, market: "bist" }, 20000), mcpCall("get_technical_analysis", { symbol: sym, market: "bist" }, 20000),
    mcpCall("get_financial_ratios", { symbol: sym, market: "bist" }, 20000), mcpCall("get_earnings", { symbol: sym, market: "bist" }, 20000), mcpCall("get_news", { symbol: sym, limit: 3 }, 20000)]);
  const L = [], s = anSummary(an); if (s) L.push("analist " + anLine("", s, px).trim());
  const g = ta?.signals; if (g) L.push(`teknik: trend ${g.trend ?? "?"} · RSI ${g.rsi_signal ?? "?"}${ta?.indicators?.rsi_14 != null ? ` (${(+ta.indicators.rsi_14).toFixed(0)})` : ""} · ${g.macd_signal ?? ""}`.trim());
  const v = fr?.valuation; if (v && (v.pe_ratio != null || v.pb_ratio != null)) L.push(`F/K ${v.pe_ratio ?? "?"} · PD/DD ${v.pb_ratio ?? "?"}${v.ev_ebitda != null ? ` · FD/FAVÖK ${v.ev_ebitda}` : ""}`);
  if (ea?.next_earnings_date) { const n = Math.round((Date.parse(ea.next_earnings_date) - Date.now()) / 864e5); L.push(`bilanço ${ea.next_earnings_date}${n >= 0 ? ` (${n} gün)` : ""}`); }
  const nl = mcpRows(nw, "news").length ? mcpRows(nw, "news") : mcpRows(nw, "items"); if (nl.length) L.push("KAP: " + nl.slice(0, 2).map(x => x.title || x.baslik || x.text || "").filter(Boolean).join(" | "));
  return L.length ? "🏦 Borsa MCP (bilgi): " + L.join("\n   ") : `🏦 Borsa MCP: veri alınamadı (${mcpHealth.last || "boş yanıt"})`;
}
// ENDEKS TARA — bot, scan_stocks'u 5 endeks için sunucu-tarafı çalıştırır (CORS yok) → eagle_index.json'a yazılır, app okur.
const IDX_LIST = ["XU100", "XU030", "XUSIN", "XUMAL", "XUHIZ"];
async function scanIndices() {
  const indices = {};
  for (const ix of IDX_LIST) {
    const r = await mcpCall("scan_stocks", { index: ix, timeframe: "1d", condition: "close > 0" }, 20000).catch(() => null);
    const arr = mcpRows(r);
    indices[ix] = arr.map(s => ({ sym: s.symbol, name: s.name || s.symbol, close: +(+s.close || 0).toFixed(2), chg: +(+s.change || 0).toFixed(2), vol: s.volume || 0 }));
  }
  return { ts: Date.now(), indices };
}

// 🏦 UYGULAMA İÇİN MCP ÖNBELLEĞİ (2026-11-29): yeni sunucu tarayıcıya kapalı (CORS yok, OPTIONS 405), eski adres emekli (yalnız "has_moved")
// → uygulamanın ENDEKS TARA / Hisse Kartı / sektör ısı haritası çağrılarını bot sunucu tarafında yapar, gist eagle_mcp.json'a yazar; uygulama oradan okur.
// Anahtar biçimi uygulamadaki _mcpKey ile AYNI olmalı: scan_stocks|ENDEKS|ÖNAYAR|1d · ARAÇ|SEMBOL · get_macro_data|inflation
const MCP_IDX = ["XU100", "XU030", "XBANK", "XUSIN", "XUMAL", "XUHIZ"], MCP_PRE = ["oversold", "overbought", "bullish_momentum", "bearish_momentum", "supertrend_bullish", "t3_bullish", "high_volume"];
async function mcpCacheBuild(st, eksik = null) {   // eksik: yalnız bu kalemler (gün içi tek tekrar denemesi)
  const jobs = [], c = {}, syms_ = [...new Set([...WATCH.filter(s => !/^X(BANK|U\d{3}|USIN|UMAL|UHIZ)$/.test(s)), ...(st?.lastScan?.al || []), ...(st?.lastScan?.gz || []).map(g => g.sym), ...Object.keys(st?.my || {})])].slice(0, 30);
  for (const ix of MCP_IDX) for (const p of MCP_PRE) jobs.push([`scan_stocks|${ix}|${p}|1d`, "scan_stocks", { index: ix, preset: p, timeframe: "1d" }, r => ({ stocks: mcpRows(r), metadata: r.metadata })]);
  for (const sy of syms_) { jobs.push([`get_quote|${sy}`, "get_quote", { symbol: sy, market: "bist" }]); jobs.push([`get_technical_analysis|${sy}`, "get_technical_analysis", { symbol: sy, market: "bist", include_pivots: true }]);
    jobs.push([`get_corporate_actions|${sy}`, "get_corporate_actions", { symbol: sy }]); jobs.push([`get_news|${sy}`, "get_news", { symbol: sy, limit: 10 }, r => Object.keys(r).some(k => !["metadata", "market", "symbols", "timestamp", "source", "successful_count", "failed_count", "symbol"].includes(k)) ? r : { durum: "Güncel KAP haberi bulunamadı", metadata: r.metadata }]); }
  jobs.push(["get_macro_data|inflation", "get_macro_data", { data_type: "inflation", inflation_type: "tufe", limit: 6 }]);
  /* 🔥 ISINMA + TEK TEKRAR (2026-12-08, kullanıcı onayı #170): önbellek 4 Aralık'tan beri 0/163 düşüyordu, eski veri sessizce kalıyordu. Soğuk sunucu ilk istekte 15 sn+ →
     önce tek ısınma isteği (45 sn); dalga sonrası %30 altındaysa 60 sn bekleyip düşenler BİR kez (2'şerli) · gün sonu mesajı bundan ÖNCE gider, gecikmez · neden günlüğe yazılır */
  await mcpCall("get_quote", { symbol: "THYAO", market: "bist" }, 45000);
  let ok = 0; const fail = [], run = async (L, n) => { for (let i = 0; i < L.length; i += n) await Promise.all(L.slice(i, i + n).map(async J => { const [k, t, a, f] = J, r = await mcpCall(t, a, 25000); if (r && !r.error) { c[k] = f ? f(r) : r; ok++; } else fail.push(J); })); };
  if (eksik) { const E = new Set(eksik); jobs.splice(0, jobs.length, ...jobs.filter(j => E.has(j[0]))); if (!jobs.length) { if (st) st.mcpPart = null; return 0; } }
  /* 🔁 EKSİK KALEM TEKRARI (2026-12-11, kullanıcı "Evet, tekrar denesin"): taze < %80 ise eksik kalemler kaydedilir, seans içinde ≥60 dk sonra BİR kez yeniden denenir */
  const _part = () => { if (!st) return; const eks = jobs.map(j => j[0]).filter(k => !(k in c)); st.mcpPart = eks.length > jobs.length * 0.2 || (eksik && eks.length) ? { d: st.dayKey, t: Date.now(), eksik: eks, tekrar: !!eksik } : null; };
  await run(jobs, 4);
  if (ok < jobs.length * 0.3 && fail.length) { console.log(`MCP önbelleği: ${ok}/${jobs.length} (${mcpHealth.last || "?"}) — 60 sn sonra düşenler bir kez daha`); await sleep(60000); await run(fail.splice(0), 2); }
  if (ok < (eksik ? 1 : jobs.length * 0.3)) _part();
  if (ok < (eksik ? 1 : jobs.length * 0.3)) { console.log(`⚠ MCP önbelleği: ${ok}/${jobs.length} — sunucu sorunlu (${mcpHealth.last || "?"}), eski önbellek korunuyor.`); return 0; }
  /* 🧷 SON İYİ VERİ (2026-12-11, kullanıcı "borsa mcp güncelliği ve veri çekilmesini kontrol et"): sunucu yarı yolda 503 verince dosya 39/111 ile baştan yazılıp dünkü
     hisse kartı verisi (fiyat/teknik/haber/kurumsal) siliniyordu → düşen kalemde son iyi veri 7 güne kadar korunur; kalem başına zaman kt'de (uygulama c'yi aynen okur) */
  _part(); const _now = Date.now(), kt = Object.fromEntries(Object.keys(c).map(k => [k, _now])); let kept = 0;
  const old = await gistGet("eagle_mcp.json", null).catch(() => null);
  if (old && old !== READ_FAILED && old.c) for (const [k, v] of Object.entries(old.c)) { const t = old.kt?.[k] || old.ts || 0; if (!(k in c) && _now - t < 7 * 864e5) { c[k] = v; kt[k] = t; kept++; } }
  await gistPut({ "eagle_mcp.json": { content: JSON.stringify({ ts: _now, syms: syms_, c, kt }) } }); console.log(`MCP önbelleği yazıldı: ${ok}/${jobs.length} taze${kept ? ` · ${kept} kalem son iyi veriyle korundu` : ""}`); return ok;
}

// ⚡ UYGULAMA HIZI (2026-11-29): HİSSE TARA tarayıcıda 195 hisse × 2 istek (CORS aracıları, 5 sn zaman aşımı) → dakikalar sürüyordu.
// Bot her taramada çektiği günlük veriyi tek dosyaya yazar (son 260 gün, sütun dizileri); uygulama tek istekle alır, hesaplamayı yerelde yapar.
async function ohlcFix() {   /* günlük toplu dosyada XTUMY/XU030 yoksa yalnız onları ekle (tam tarama beklenmez) */
  const ptr = await gistGet("eagle_ptr.json", {}); if (!ptr?.ohlc || !GIST_TOKEN) return;
  const o = await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.ohlc}/raw/eagle_ohlc.json?t=${Date.now()}`, { signal: AbortSignal.timeout(30000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!o?.d || (o.d.XTUMY && o.d.XU030)) return; let n = 0;
  for (const k of ["XU030", "XTUMY"]) if (!o.d[k]) { const b = (await fetchDaily(k).catch(() => [])).slice(-260); if (b.length) { o.d[k] = { t: b.map(r => Math.round(r.ts / 1000)), o: b.map(r => r.open), h: b.map(r => r.high), l: b.map(r => r.low), c: b.map(r => r.close), v: b.map(r => r.volume || 0) }; n++; } }
  if (!n) return; o.n = Object.keys(o.d).length;
  const r = await fetch("https://api.github.com/gists/" + ptr.ohlc, { method: "PATCH", headers: { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ files: { "eagle_ohlc.json": { content: JSON.stringify(o) } } }) });
  console.log(`Günlük dosya: ${n} endeks eklendi (${r.status})`);
}
async function ohlcSave(dm) {
  if (dm.size < 50) return false;
  for (const k of ["XU100", "XU030", "XTUMY"]) if (!dm.has(k)) { const x = await fetchDaily(k).catch(() => []); if (x.length) dm.set(k, x); }   /* endeks grafikleri bot dosyasından (XTUMY vekilsiz) */
  const d = {}; for (const [sym, a] of dm) { const b = a.slice(-260); d[sym] = { t: b.map(r => Math.round(r.ts / 1000)), o: b.map(r => r.open), h: b.map(r => r.high), l: b.map(r => r.low), c: b.map(r => r.close), v: b.map(r => r.volume || 0) }; }
  // AYRI GİST (2026-11-29): 2 MB'lık dosya ana gist'te kalınca diğer dosyaların içeriği boş dönüyordu → kendi gist'inde tutulur.
  if (!GIST_TOKEN || !GIST_ID) return false;
  const H = { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, body = JSON.stringify({ ts: Date.now(), n: Object.keys(d).length, d });
  let ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return false;
  if (!ptr.ohlc) { const r = await fetch("https://api.github.com/gists", { method: "POST", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ public: false, description: "EAGLE EYE — günlük veri (uygulama hızlı tarama)", files: { "eagle_ohlc.json": { content: body } } }) });
    if (!r.ok) { console.error("OHLC gist oluşturulamadı: HTTP " + r.status); return false; } ptr = { ...ptr, ohlc: (await r.json()).id };
    await gistPut({ "eagle_ptr.json": { content: JSON.stringify(ptr) }, "eagle_ohlc.json": null }); return true; }   // işaretçi + eski büyük dosyayı ana gist'ten sil
  const r = await fetch("https://api.github.com/gists/" + ptr.ohlc, { method: "PATCH", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ files: { "eagle_ohlc.json": { content: body } } }) });
  if (!r.ok) console.error("OHLC gist yazılamadı: HTTP " + r.status); return r.ok;
}

// ⚡ CANLI FİYAT DOSYASI (2026-11-29): seansta 5 dk'da bir 617 hissenin son fiyatı + dünkü kapanış + bugünkü 15 dk mumları →
// grafik gist'inde (ptr.hist) "live.json". Uygulama tek istekle (~0,3 sn) tüm listeyi ve açılan hissenin gün içi grafiğini alır.
// Biçim: {ts, t0, d:{SYM:[fiyat, dünküKapanış, fiyatZamanı(sn), [15dk sıra no (t0'dan)], [kapanışlar]]}} (küçük tutmak için)
async function liveSave() {
  if (!GIST_TOKEN || !GIST_ID) return null; let ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return null;
  const LIST = [...new Set([...ALLSYMS, ...syms, "XU100", ...EXTRA])], S = await fetchSpark(LIST); let keys = Object.keys(S), fb = 0;
  // 🛟 Yahoo yetersizse (çöktü / 429) TradingView yedeği: yalnız EKSİK hisseler doldurulur (aynı hisse için kaynak karıştırılmaz); yedek de çökerse aşağıdaki kontrol eski dosyayı korur
  if (keys.length < 100) { const T = await fetchTV(); for (const k of LIST) if (!S[k] && T[k]) { S[k] = T[k]; fb++; } keys = Object.keys(S); console.log(`Yahoo canlı fiyat yetersiz → TradingView yedeği: ${fb} hisse eklendi (toplam ${keys.length})`); }
  if (keys.length < 100) { console.log(`⚠ Canlı fiyat: yalnız ${keys.length} hisse — yazılmadı.`); return null; }
  const t0 = Math.min(...keys.flatMap(k => S[k].t.slice(0, 1)), Math.floor(Date.now() / 1000)), d = {};
  for (const k of keys) { const x = S[k]; d[k] = [x.p, x.pc, x.mt, x.t.map(t => Math.round((t - t0) / 900)), x.c]; if (x.src) d[k].push(x.src); }
  // AYRI GİST (ptr.live): 5 dk'da bir yazıldığından sürüm geçmişi grafik gist'ini şişirmesin
  let xi = null; try { xi = xiCore(await fetchRange("XU030", "5m", "5d")); } catch {}
  const H = { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, body = JSON.stringify({ ts: Date.now(), t0, d, xi, fb });
  if (!ptr.live) { const c = await fetch("https://api.github.com/gists", { method: "POST", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ public: false, description: "EAGLE EYE — canlı fiyat (seansta 5 dk)", files: { "live.json": { content: body } } }) });
    if (!c.ok) { console.error("Canlı fiyat gist'i oluşturulamadı: HTTP " + c.status); return S; }
    ptr = { ...ptr, live: (await c.json()).id }; await gistPut({ "eagle_ptr.json": { content: JSON.stringify(ptr) } }); console.log("Canlı fiyat gist'i oluşturuldu"); return S; }
  const r = await fetch("https://api.github.com/gists/" + ptr.live, { method: "PATCH", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ files: { "live.json": { content: body } } }) });
  console.log(r.ok ? `Canlı fiyat yazıldı: ${keys.length} hisse` : "Canlı fiyat yazılamadı: HTTP " + r.status);
  try { await m5Save(ptr); } catch (e) { console.error("5 dk mum:", e.message); } return S;
}

// ⚡ GÜN İÇİ MUM DOSYALARI (2026-12-06, kullanıcı onayı; ABD'den): uygulama 15 dk/5 dk mumları CORS vekilinden çekiyordu, vekillerin hepsi
// 429/403/askı → Hisse Tara 3 dk'da 11 hisse. Artık bot yazar, uygulama tek dosya okur (vekil yedek). Sık yazılan dosyalar AYRI, AYLIK yenilenen
// gist'te (ptr.rt): sürüm geçmişi şişmesin; ay değişince yenisi açılır, eskisi silinir. 15 dk mumlar gün sonunda haftalık arşive (ptr.hist,
// m15_<Pazartesi>.json, 26 hafta) eklenir: bot "hafızası" + ileride ölçüm. Okuma başarısızsa (READ_FAILED / ağ) YAZILMAZ.
const GH = () => ({ Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" });
async function rtGist(ptr) {   // aylık gün içi gist'i: { id, ay }
  const ay = istDay(Date.now()).slice(0, 7); if (ptr.rt?.id && ptr.rt.ay === ay) return ptr.rt.id;
  const c = await fetch("https://api.github.com/gists", { method: "POST", headers: GH(), signal: AbortSignal.timeout(30000), body: JSON.stringify({ public: false, description: "EAGLE EYE — gün içi 15/5 dk mum (" + ay + ")", files: { "m15.json": { content: "{}" } } }) });
  if (!c.ok) { console.error("Gün içi gist'i açılamadı: HTTP " + c.status); return null; }
  const id = (await c.json()).id, eski = ptr.rt?.id; ptr.rt = { id, ay }; await gistPut({ "eagle_ptr.json": { content: JSON.stringify(ptr) } });
  if (eski && ![GIST_ID, ptr.live, ptr.hist, ptr.ohlc].includes(eski)) await fetch("https://api.github.com/gists/" + eski, { method: "DELETE", headers: GH(), signal: AbortSignal.timeout(30000) }).catch(() => {});
  console.log("Gün içi gist'i açıldı (" + ay + ")"); return id;
}
async function rtPut(id, files) { const r = await fetch("https://api.github.com/gists/" + id, { method: "PATCH", headers: GH(), signal: AbortSignal.timeout(60000), body: JSON.stringify({ files }) }); return r.ok; }
async function m15Save(eod = false) {
  M15 = {}; if (!GIST_TOKEN || !GIST_ID) return null; const ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return null;
  const seed = eod && !(ptr.m15w || []).length, L = [...new Set([...syms, ...TARA.list, ...WATCH, "XU100", "XU030", "XTUMY"])], M = {};   /* ilk gün sonu: Yahoo'nun verdiği 60 gün → arşiv tohumu */
  for (let i = 0; i < L.length; i += CONC) await Promise.all(L.slice(i, i + CONC).map(async s => { const r = await fetchRange(s, "15m", seed ? "60d" : "5d").catch(() => []); if (r.length >= 30) M[s] = r; }));
  const n = Object.keys(M).length; if (n < 100) { console.log(`⚠ 15 dk mum: yalnız ${n} hisse — yazılmadı.`); return null; }
  const bad = numAudit(M); for (const b of bad) delete M[b.split(" ")[0]]; if (bad.length) console.log("🔢 Sayı denetçisi (15 dk): " + bad.slice(0, 8).join(", "));
  for (const s in M) M15[s] = m15Last(M[s], 5);
  const id = await rtGist(ptr); if (id) console.log((await rtPut(id, { "m15.json": { content: JSON.stringify({ ts: Date.now(), ...m15Pack(M15), bad }) } })) ? `15 dk mum yazıldı: ${n} hisse` : "15 dk mum yazılamadı");
  if (!eod || !ptr.hist) return M15;
  const OWN = process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte", W = m15Weeks(seed ? M : M15), yaz = [];
  for (const [w, S] of Object.entries(W).sort()) { let old = null;
    try { const r = await fetch(`https://gist.githubusercontent.com/${OWN}/${ptr.hist}/raw/m15_${w}.json?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) }); if (r.ok) old = await r.json(); else if (r.status !== 404) continue; } catch { continue; }   /* okunamadı → bu hafta yazılmaz */
    const all = {}; for (const s of new Set([...Object.keys(S), ...Object.keys(old?.d || {})])) all[s] = m15Merge(old ? m15Unpack(old, s) : [], S[s] || []);
    if (await rtPut(ptr.hist, { [`m15_${w}.json`]: { content: JSON.stringify({ ts: Date.now(), ...m15Pack(all) }) } })) yaz.push(w); }
  const P2 = await gistGet("eagle_ptr.json", {}); if (P2 === READ_FAILED) return M15;
  const hepsi = [...new Set([...(P2.m15w || []), ...yaz])].sort(), sil = hepsi.slice(0, -26);
  if (sil.length) await rtPut(ptr.hist, Object.fromEntries(sil.map(w => [`m15_${w}.json`, null])));
  P2.m15w = hepsi.slice(-26); await gistPut({ "eagle_ptr.json": { content: JSON.stringify(P2) } });
  console.log(`15 dk arşivi: ${yaz.length} hafta yazıldı${seed ? " (60 gün tohum)" : ""} · toplam ${P2.m15w.length} hafta`); return M15;
}
// 1G grafiği: 5 dk kapanış (Yahoo spark, 20'li toplu istek) · tarama evreni + endeksler · canlı dosyayla aynı anda (seansta 5 dk'da bir)
/* 📈 2026-12-11 kullanıcı "günlük grafikler 5 dk mumlardan oluşsun": 5 dk mum yalnız tarama evrenindeydi (206 hisse), öteki ~400 hissenin 1G grafiği 15 dk idi → canlı dosyadaki tüm hisseler (+0,7 sn, ölçüldü) */
async function m5Save(ptr) { const L = [...new Set([...ALLSYMS, ...syms, "XU100", ...EXTRA.filter(x => x !== "USDTRY")])], S = await fetchSpark(L, 6, "5m"), k = Object.keys(S); if (k.length < 100) return;
  const t0 = Math.floor(Math.min(...k.flatMap(s => S[s].t.slice(0, 1))) * 1000 / SLOT5) * SLOT5, d = {};
  for (const s of k) d[s] = [S[s].t.map(t => Math.round((t * 1000 - t0) / SLOT5)), S[s].c, S[s].pc];
  const id = await rtGist(ptr); if (id && await rtPut(id, { "m5.json": { content: JSON.stringify({ ts: Date.now(), t0, slot: SLOT5, d }) } })) console.log(`5 dk mum yazıldı: ${k.length}`); }

// ⚡ XU030 ÇOK KISA VADE (2026-12-01): 5 dk mumlarda RSI14 · Bollinger(20,2) konumu · EMA9/21 · son dönüş olayı (≤1 saat).
// Ölçüm (60 gün, 5 dk): RSI/Bollinger/EMA dönüşleri 15–60 dk ufukta üç dönemde tutarlı kazanç vermedi → BİLGİ, işlem sinyali değil.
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
function xiCore(R) {
  R = (R || []).filter(b => b.close > 0); if (R.length < 40) return null; const I = xiInd(R), j = I.n - 1, b = I.bb(j); let ev = null;
  for (let i = j; i > j - 12 && i > 30 && !ev; i--) for (const [k, f] of Object.entries(I.X)) { const d = f(i); if (d) { ev = { k, dir: d, ago: (j - i) * 5 }; break; } }
  let ew = null; try { const P = paCore(R), x = [...P.sat.map(z => ({ ...z, d: -1 })), ...P.al.map(z => ({ ...z, d: 1 }))].find(z => EWK.includes(z.k)); if (x) ew = { k: x.k, d: x.d, why: String(x.why || "").replace(/^Elliott /, "").replace(/ \(.*\)$/, "") }; } catch {}   // 🌊 motorun Elliott'u 5 dk mumlarda
  return { ew, t: R[j].ts, c: I.c[j], rsi: +(I.rsi[j] ?? 50).toFixed(1), bbp: b && b.u > b.l ? Math.round((I.c[j] - b.l) / (b.u - b.l) * 100) : null, tr: I.e9[j] > I.e21[j] ? 1 : -1, ev };
}
function xiStats(R) {
  R = (R || []).filter(b => b.close > 0); if (R.length < 500) return []; const I = xiInd(R), day = b => new Date(b.ts + 3 * 3600e3).toISOString().slice(0, 10), days = [...new Set(R.map(day))], t1 = days[Math.floor(days.length / 3)], t2 = days[Math.floor(days.length * 2 / 3)], out = [];
  for (const [k, f] of Object.entries(I.X)) for (const H of [6, 12]) { const P = [[], [], []], A = [];
    for (let i = 30; i < I.n - H; i++) { if (day(R[i]) !== day(R[i + H])) continue; const d = f(i); if (!d) continue; const r = d * (I.c[i + H] / I.c[i] - 1) * 100; A.push(r); P[day(R[i]) < t1 ? 0 : day(R[i]) < t2 ? 1 : 2].push(r); }
    const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; out.push({ k, dk: H * 5, n: A.length, hit: A.length ? Math.round(A.filter(x => x > 0).length / A.length * 100) : 0, av: +av(A).toFixed(3), ok: P.every(p => p.length && av(p) > 0) }); }
  return out;
}
const xiLine = (x, S) => !x ? "" : `⚡ ÇOK KISA VADE (5 dk, ~15 dk gecikmeli): RSI ${x.rsi} · Bollinger %${x.bbp ?? "?"} · EMA9/21 ${x.tr > 0 ? "yukarı" : "aşağı"}${x.ev ? ` · son dönüş: ${x.ev.k} ${x.ev.dir > 0 ? "↑" : "↓"} ${x.ev.ago ? x.ev.ago + " dk önce" : "şimdi"}` : " · son 1 saatte dönüş yok"}`
  + ` · Elliott (5 dk): ${x.ew ? `${x.ew.d > 0 ? "↑" : "↓"} ${x.ew.why}` : "formasyon yok"}` + (S && S.length ? `\n   ölçüm (60 gün): ${S.some(r => r.ok) ? "tutarlı kural: " + S.filter(r => r.ok).map(r => `${r.k} ${r.dk} dk %${r.hit}`).join(", ") : `isabet %${Math.min(...S.map(r => r.hit))}–${Math.max(...S.map(r => r.hit))} → kenar yok, işlem sinyali değil (bilgi)`}` : "");
// 🩺 SİSTEM SAĞLIĞI (ABD tarafından): son tarama / canlı fiyat / komut / gün sonu zamanları (st.health) → site kartı; seansta tarama 35 dk susarsa uyarı (2 saatte en çok 1)
const hMark = (st, k) => { if (st) { st.health = st.health || {}; st.health[k] = Date.now(); } };
// 📑 TEMEL VERİ + ALTIN BAĞI (2026-12-06, kullanıcı): F/K, PD/DD, piyasa değeri, 52 hafta en yüksek/düşük → TradingView açık tarama servisi (tüm BIST, tek istek),
// günde 1 kez gist eagle_fund.json. Altın hisseleri (TRALT/TRMET/TRENJ) için XAUTRY (ons altın × USD/TRY) ile son 120 işlem günü günlük getiri korelasyonu ve betası:
// "altın %1 düşünce hisse ortalama %b düşer" — basit doğrusal regresyon (ölçüm, öneri değil). Uygulama grafik altında gösterir.
const GOLDS = ["TRALT", "TRMET", "TRENJ"];
async function goldLink() {
  const [g, u] = await Promise.all([fetchRange("XAU", "1d", "1y").catch(() => []), fetchRange("TRY=X", "1d", "1y").catch(() => [])]);
  const day = ts => istDay(ts), U = new Map(u.map(r => [day(r.ts), r.close])), X = new Map(g.filter(r => U.has(day(r.ts))).map(r => [day(r.ts), r.close * U.get(day(r.ts))]));
  const out = {};
  for (const sym of GOLDS) { try { const d = await fetchDaily(sym), P = d.filter(r => X.has(day(r.ts))).slice(-121); if (P.length < 60) continue;
    const a = [], b = []; for (let i = 1; i < P.length; i++) { a.push(X.get(day(P[i].ts)) / X.get(day(P[i - 1].ts)) - 1); b.push(P[i].close / P[i - 1].close - 1); }
    const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n; let cv = 0, va = 0, vb = 0;
    for (let i = 0; i < n; i++) { cv += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; }
    out[sym] = { r: +(cv / Math.sqrt(va * vb)).toFixed(2), b: +(cv / va).toFixed(2), n, x1: +((X.get(day(P.at(-1).ts)) / X.get(day(P.at(-2).ts)) - 1) * 100).toFixed(2) }; } catch {} }
  return out;
}
/* 📉 2026-12-06: TR 2 yıllık tahvil faizi geçmişi (ana sayfa kartı) — CNBC açık grafik verisi: 5Y haftalık + 1Y günlük birleşik. Yahoo'da yok, TradingView pencere aracı göstermiyor. */
async function tbHist() { try { const g = async r => ((await (await fetch(`https://ts-api.cnbc.com/harmony/app/charts/${r}.json?symbol=TR2Y`, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) })).json())?.barData?.priceBars || []).map(b => [Math.round(b.tradeTimeinMills / 1000), +(+b.close).toFixed(2)]).filter(x => x[0] > 0 && x[1] > 0);
    const [w, d] = await Promise.all([g("5Y"), g("1Y")]), d0 = d.length ? d[0][0] : Infinity, A = [...w.filter(x => x[0] < d0), ...d].sort((a, b) => a[0] - b[0]);
    return A.length > 50 ? { t: A.map(x => x[0]), c: A.map(x => x[1]) } : null; } catch (e) { console.error("Tahvil geçmişi:", e.message); return null; } }
async function fundRefresh(force = false) {
  try { const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
    if (!force) { const cur = await gistGet("eagle_fund.json", null); if (cur && cur !== READ_FAILED && cur.day === today) return false; }
    const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ columns: ["name", "market_cap_basic", "price_earnings_ttm", "price_book_fq", "price_52_week_high", "price_52_week_low"], filter: [{ left: "type", operation: "equal", right: "stock" }], range: [0, 2000] }) }).then(x => x.json());
    const f = {}; for (const x of r?.data || []) { const [s, mc, pe, pb, h52, l52] = x.d; f[s] = [mc ? Math.round(mc / 1e6) : null, pe != null ? +pe.toFixed(2) : null, pb != null ? +pb.toFixed(2) : null, h52, l52]; }
    if (Object.keys(f).length < 300) return false;
    await gistPut({ "eagle_fund.json": { content: JSON.stringify({ day: today, ts: Date.now(), kaynak: "TradingView (piyasa değeri mn TL, F/K, PD/DD, 52H yüksek, 52H düşük)", f, g: await goldLink(), tb: await tbHist() }) } });
    console.log(`Temel veri: ${Object.keys(f).length} hisse`); return true; } catch (e) { console.error("Temel veri:", e.message); return false; }
}
async function silentCheck(st) { const h = st?.health || {}, now = Date.now(); if (!isTradingHours() || !h.scan || now - h.scan < 35 * 6e4 || (st.silentAt && now - st.silentAt < 2 * 3600e3)) return false;
  st.silentAt = now; await sendTG(`🩺 SİSTEM UYARISI · ${fmtTime()}\nSon tarama ${Math.round((now - h.scan) / 6e4)} dk önce — tarama döngüsü durmuş olabilir (GitHub Actions). Canlı fiyat ve komutlar çalışıyor; zincir kendini yeniden başlatmayı dener.`); return true; }
// Telegram bot kullanıcı adı (uygulamadaki tek dokunuş bağlantısı t.me/<bot>?start=... için) — günde bir
async function tgUser(st) { if (st?.botUser && st.botUserD === istDayOf(Date.now())) return st.botUser; try { const j = await (await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getMe`, { signal: AbortSignal.timeout(10000) })).json(); if (j?.result?.username && st) { st.botUser = j.result.username; st.botUserD = istDayOf(Date.now()); } } catch {} return st?.botUser || null; }
// BIST 100 bileşenleri (uygulama ana sayfası) — Borsa MCP; alınamazsa eski liste kalır
async function xu100List(st) { if (st?.xu100?.src === "tv" && Date.now() - st.xu100.d < 6 * 864e5) return st.xu100.list;
  try { const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ columns: ["name"], symbols: { symbolset: ["SYML:BIST;XU100"] }, range: [0, 200] }), signal: AbortSignal.timeout(15000) }).then(x => x.json());
    const L = [...new Set((r?.data || []).map(x => String(x.s || "").split(":")[1]).filter(x => /^[A-Z0-9]{3,6}$/.test(x)))].sort(); /* açık kaynak: TradingView endeks bileşenleri */
    if (L.length >= 95 && L.length <= 105) { if (st) st.xu100 = { d: Date.now(), list: L, src: "tv" }; return L; } } catch (e) { console.error("XU100 (TradingView):", e.message); }
  try { const r = await mcpCall("get_index_data", { code: "XU100", market: "bist", include_components: true }); const t = typeof r === "string" ? r : JSON.stringify(r || ""), i = t.toLowerCase().indexOf("component"), A = new Set(ALLSYMS);
    const L = [...new Set((t.slice(Math.max(0, i)).match(/\b[A-Z][A-Z0-9]{3,5}\b/g) || []).filter(x => A.has(x)))].sort(); if (L.length >= 90 && st) st.xu100 = { d: Date.now(), list: L.slice(0, 110) }; } catch (e) { console.error("XU100 listesi:", e.message); }
  return st?.xu100?.list || null; }
// 🗂 BİLDİRİM KUYRUĞU (2026-12-03, kullanıcı: "otomatik bildirimler 90 dk'da bir gelsin"): acil olmayan anlık mesajlar (yeni AL, takip tetiği,
// endeks dönüşü, VİOP endeks önerisi, MA20 limit, AI TRADER işlemleri) kuyruğa girer; 90 dk'lık raporla TEK Telegram mesajı + TEK telefon bildirimi.
// ANINDA kalanlar (para doğrudan risk altında): /alarm fiyat alarmları, portföy stop/sert düşüş, VİOP/varant pozisyon uyarıları; gün sonu özeti.
function qMsg(st, title, text) { if (!st) return sendTG(text); siteMsgTut(text); feedTut(text, "kuyruk"); st.pendQ = [...(st.pendQ || []), { t: Date.now(), title, text }].slice(-30); return Promise.resolve(true); }
async function flushQ(st) { const q = st?.pendQ || []; if (!q.length) return 0; st.pendQ = [];
  await sendTG(`🗂 SON 90 DK — ${q.length} bildirim · ${fmtTime()}\n\n` + q.map(x => x.text).join("\n\n— — —\n\n"));
  await pushAll(st, "🗂 90 dk özeti", q.map(x => x.title).join(" · "), "ozet90"); return q.length; }
// 📑 VİOP / VARANT POZİSYONLARI (2026-11-30): /vadeli · /varant. Değer dayanak hisse fiyatından (vadeli: spot ≈ vadeli − baz; varant: Black-Scholes, oynaklık = dayanağın 20 g geçmiş oynaklığı, faiz /faiz).
function posEval(st, P) {   // P: { SYM: fiyat }
  const out = [], rf = (st.rf || 0) / 100;
  for (const [k, f] of Object.entries(st.fut || {})) { const S = P[f.sym]; if (!(S > 0)) continue; const mv = f.side * (S / f.e - 1) * 100, pnl = f.side * (S - f.e) * f.n * f.mult, dt = daysTo(f.exp);
    out.push({ id: "F:" + k, t: "fut", k, sym: f.sym, mv, pnl, dt, line: `📑 ${k} ${f.side > 0 ? "uzun" : "kısa"} ${f.n} kontrat · giriş ${f.e} → dayanak ${S} (${pct(mv)}) · K/Z ≈ ${Math.round(pnl).toLocaleString("tr-TR")}₺ · vadeye ${dt} gün` }); }
  for (const [k, w] of Object.entries(st.war || {})) { const S = P[w.sym]; if (!(S > 0)) continue; const T = Math.max(0, daysTo(w.exp)) / 365, b = bsm(S, w.K, T, rf, w.v || 0.4, w.call); if (!b) continue;
    const th = b.p * w.ratio, ch = w.e > 0 ? (th / w.e - 1) * 100 : 0, dt = daysTo(w.exp);
    out.push({ id: "W:" + k, t: "war", k, sym: w.sym, ch, dt, line: `🎟 ${k} (${w.sym} ${w.call ? "alım" : "satım"} ${w.K}) · teorik ${th.toFixed(3)}₺ (alış ${w.e} → ${pct(ch)}) · delta ${b.d.toFixed(2)} · günlük zaman kaybı ${(b.th * w.ratio).toFixed(4)}₺ · vadeye ${dt} gün${st.rf ? "" : " · ⚠ faiz girilmedi (/faiz ORAN)"}` }); }
  return out;
}
function posAlerts(st, P) {
  const A = [], seen = st.posAl = st.posAl || {}, once = (key, msg) => { if (!seen[key]) { seen[key] = Date.now(); A.push(msg); } };
  for (const x of posEval(st, P)) {
    if (x.dt <= 3 && x.dt >= 0) once(x.id + ":vade", `⏳ ${x.k}: vadeye ${x.dt} gün — ${x.t === "fut" ? "pozisyonu çevir (sonraki vadeye) ya da kapat" : "zaman kaybı hızlanır, kapatmayı düşün"}`);
    if (x.t === "fut") { if (x.mv <= -5) once(x.id + ":-5", `🔴 ${x.k}: dayanak aleyhine ${pct(x.mv)} — kaldıraçla teminatın büyük kısmı gitmiş olabilir (stop?)`); if (x.mv >= 10) once(x.id + ":+10", `🟢 ${x.k}: dayanak lehine ${pct(x.mv)} — kâr al / stopu yükselt`); }
    else { if (x.ch >= 100) once(x.id + ":+100", `🟢 ${x.k}: teorik değer +%100 — kârın bir kısmını al`); else if (x.ch >= 50) once(x.id + ":+50", `🟢 ${x.k}: teorik değer +%50`); if (x.ch <= -50) once(x.id + ":-50", `🔴 ${x.k}: teorik değer −%50`); }
  }
  return A;
}
const posKeys = st => [...new Set([...Object.values(st.fut || {}), ...Object.values(st.war || {})].map(x => x.sym))];
// ⚡ ANLIK UYARILAR (2026-11-29, canlı fiyatla 5 dk'da bir): /alarm fiyat alarmları (tek seferlik) + PORTFÖYÜM'ün yalnız FİYATA bağlı
// ölçülmüş uyarıları (girişin %8 altı stop · gün ≤ −%4). Diğer uyarılar (RSI uyumsuzluk, Elliott, 200 HMA) 15 dk'lık taramada kalır.
async function quickAlerts(st, S, alarmsOnly = false) {
  if (!st || !S) return 0; const out = [], d = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  for (const [sym, arr] of Object.entries(st.alarms || {})) { const p = S[sym]?.p; if (!(p > 0)) continue; const keep = [];
    for (const a of arr) { if (a.up ? p >= a.px : p <= a.px) out.push(`🔔 ${sym} ALARM: ${a.up ? "≥" : "≤"} ${a.px}₺ — şimdi ${p}₺`); else keep.push(a); }
    if (keep.length) st.alarms[sym] = keep; else delete st.alarms[sym]; }
  if (!alarmsOnly) for (const [sym, m] of Object.entries(st.my || {})) { const x = S[sym]; if (!x || !(x.p > 0)) continue; const W = [], K = [];
    if (m.e > 0 && x.p <= m.e * 0.92) { W.push(`girişin %8 altı (stop ${+(m.e * 0.92).toFixed(2)}₺)`); K.push("stop"); }
    if (x.pc > 0 && (x.p / x.pc - 1) * 100 <= -4) { W.push(`bugün ${pct((x.p / x.pc - 1) * 100)} (sert düşüş: 3g −%1.25)`); K.push("dusus"); }
    if (!W.length) continue; if (!st.myQ || st.myQ.d !== d) st.myQ = { d, s: {} }; const key = K.join("|");
    if (st.myQ.s[sym] === key) continue; st.myQ.s[sym] = key; out.push(`🔴 ${sym} ${x.p}₺${m.e > 0 ? ` (girişten ${pct((x.p / m.e - 1) * 100)})` : ""} — ÇIK/AZALT: ${W.join(" · ")}`); }
  if (!alarmsOnly) { const P = {}; for (const k of Object.keys(S)) P[k] = S[k].p; out.push(...posAlerts(st, P)); }
  if (!out.length) return 0;
  await sendTG(`⚡ ANLIK UYARI · ${fmtTime()}\n` + out.join("\n")); await pushAll(st, "⚡ Anlık uyarı", out.join("\n").replace(/🔴 |🔔 /g, ""), "anlik");
  return out.length;
}

// 📈 GRAFİK VERİSİ — TÜM ARANABİLİR HİSSELER (2026-11-29): uygulamada aranabilen 616 hissenin (bot/allsymbols.json) her biri için gün sonunda
// hisse başına küçük dosya "h_<SEMBOL>.json" (son 260 gün günlük + 5 yıl haftalık + tüm zamanlar aylık kapanış) → AYRI gist (ptr.hist).
// Uygulama yalnız açılan hissenin dosyasını çeker (~25 KB). Ana gist küçük kalır; 80'er dosyalık parçalar halinde yazılır.
// 📈 ENDEKS SİNYALİ + GERİYE DÖNÜK KARNE (2026-12-06, ABD ixSigHtml): günlük motor kararı her gün için (yalnız o güne kadarki veriyle, ileriye bakmaz)
// → 10 gün sonra endeks yönü tuttu mu. Uygulama endeks grafiğinin altında tek satır (h_<ENDEKS>.json ix). Gün sonunda bir kez.
function ixKarne(d) { if (!d || d.length < 300) return null; const A = [], S = [], f = (a, k) => a.length ? { n: a.length, h: Math.round(a.filter(r => k * r > 0).length / a.length * 100), o: +(a.reduce((p, q) => p + q, 0) / a.length).toFixed(2) } : { n: 0, h: null, o: null };
  for (let i = 250; i < d.length - 10; i++) { const w = d.slice(i - 250, i + 1), k = getSignals(enrichData(w), getHigherTrend(w), w); if (!k) continue; const r = (d[i + 10].close / d[i].close - 1) * 100; if (k.final === "AL") A.push(r); else if (k.final === "SAT") S.push(r); }
  const w = d.slice(-251), k = getSignals(enrichData(w), getHigherTrend(w), w); return { sig: k?.final || "NÖTR", conf: k?.confidence || 0, al: f(A, 1), sat: f(S, -1), gun: d.length - 260 }; }
/* 🕐 15 dk mumları İstanbul saatine göre saatlik muma toplar (TradingView BIST gibi saat başı: 10:00, 11:00 … 17:00 → günde 8 mum).
   Açılış seansı (09:4x) 10:00 mumuna, kapanış seansı (18:00–18:10) 17:00 mumuna katılır. Açılış = saatin ilk mumu, kapanış = son mumu. */
export function saatlik(R) { const M = new Map();
  for (const b of [...(R || [])].filter(b => b && b.close > 0).sort((x, y) => x.ts - y.ts)) { const ist = b.ts + 3 * 3600e3, g0 = Math.floor(ist / 864e5) * 864e5, sa = Math.min(17, Math.max(10, Math.floor((ist - g0) / 3600e3))), k = g0 + sa * 3600e3 - 3 * 3600e3, x = M.get(k), hi = b.high > 0 ? b.high : b.close, lo = b.low > 0 ? b.low : b.close;
    if (!x) M.set(k, { ts: k, open: b.open > 0 ? b.open : b.close, high: hi, low: lo, close: b.close }); else { x.high = Math.max(x.high, hi); x.low = Math.min(x.low, lo); x.close = b.close; } }
  return [...M.values()]; }
async function histSave() {
  if (!GIST_TOKEN || !GIST_ID) return false; let ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return false;
  const H = { Authorization: "Bearer " + GIST_TOKEN, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, files = {}, list = [...new Set([...ALLSYMS, ...syms, "XU100", ...EXTRA])];
  const pk = a0 => { const a = a0.filter(r => r.close > 0); return { t: a.map(r => Math.round(r.ts / 1000)), c: a.map(r => r.close) }; };   /* 2 haneye yuvarlanıp 0 olan çok eski fiyatlar atılır */
  // 🧠 HAFIZA (2026-11-30): geçmiş her gün baştan çekilmez — kayıtlı h_<SYM>.json okunur, yalnız son 1 ay günlük / 3 ay haftalık / 6 ay aylık
  // çekilip birleştirilir (aynı gün/hafta/ay yenisiyle değişir). Kayıt yoksa veya 10 günden eskiyse tam çekim. Çekim başarısızsa eski veri korunur.
  const OWN = process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte", old = {}, mk = (o, k) => o?.[k]?.t ? o[k].t.map((t, i) => ({ ts: t * 1000, close: o[k].c[i], open: o[k].o?.[i], high: o[k].h?.[i], low: o[k].l?.[i], volume: o[k].v?.[i] })) : [];
  const mrg = (a, b, key) => { const M = new Map(a.map(r => [key(r.ts), r])); for (const r of b) if (r.close > 0) M.set(key(r.ts), r); return [...M.values()].sort((x, y) => x.ts - y.ts); };
  const dK = ts => istDayOf(ts), mK = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 7);
  if (ptr.hist) for (let i = 0; i < list.length; i += 16) await Promise.all(list.slice(i, i + 16).map(async s => { try { const r = await fetch(`https://gist.githubusercontent.com/${OWN}/${ptr.hist}/raw/h_${s}.json?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }); if (r.ok) old[s] = await r.json(); } catch {} }));
  /* 🕐 SAATLİK GRAFİK (2026-12-10, kullanıcı "1 haftalık grafikler … 1 saatlik mumlarla detaylandır" + "hassas onay: … saatlik veri, ek çekim yok"):
     h = son 92 gün saatlik mum. Yahoo'ya EK istek yok: her gün zaten çekilen 15 dk mumlardan (fetchIntra) toplanır; ilk kez (dosyada hb yoksa)
     15 dk haftalık arşivinden (m15_<hafta>.json, bot kendi yazdı) BİR KEZ doldurulur. Arşiv okunamazsa hb yazılmaz → ertesi gün yeniden dener. */
  const A15 = {}; let hbOk = false;
  if (ptr.hist && (ptr.m15w || []).length && list.some(s => old[s] && !old[s].hb)) for (const w of ptr.m15w.slice(-14)) { try { const r = await fetch(`https://gist.githubusercontent.com/${OWN}/${ptr.hist}/raw/m15_${w}.json?t=${Date.now()}`, { signal: AbortSignal.timeout(60000) }); if (!r.ok) continue; const o = await r.json(); hbOk = true; for (const s of Object.keys(o.d || {})) if (!old[s]?.hb) (A15[s] = A15[s] || []).push(...m15Unpack(o, s)); } catch {} }
  const pkO = a => { const r2 = x => Math.round(x * 100) / 100; return { t: a.map(r => Math.round(r.ts / 1000)), o: a.map(r => r2(r.open)), h: a.map(r => r2(r.high)), l: a.map(r => r2(r.low)), c: a.map(r => r2(r.close)) }; };
  const B5 = { n: 0 };   /* 📅 5Y günlük (2026-12-10 kullanıcı): 5 yıllık günlük kapanış bir kez çekilir, turda en çok 150 hisse (bot yavaşlamasın), sonra günlük veriyle birleşir */
  let inc = 0; const IXK = {}; for (const s of ["XU100", "XU030", "XTUMY"]) { try { IXK[s] = ixKarne(await fetchDaily(s)); } catch {} }
  for (let i = 0; i < list.length; i += CONC) await Promise.all(list.slice(i, i + CONC).map(async s => {
    const o = old[s]; let fresh = o?.d?.t?.length > 30 && o?.m?.t?.length > 0 && Date.now() - (o.ts || 0) < 10 * 864e5 && (o.sv === 1 || !BOLX[s]); if (fresh) inc++;   /* sv: yalnız bolunme.json hisseleri (CCOLA) bir kez tam çekilir; diğerleri tazelemeye devam (2026-12-08 kullanıcı: tüm dosyaları baştan çekme) */
    const dw = a => { const x = dedupWeeks(a); if (a.sp) x.sp = a.sp; return x; };
    let [d, w, m, q] = await Promise.all(fresh ? [fetchRange(s, "1d", "1mo").catch(() => []), fetchRange(s, "1wk", "3mo").then(dw).catch(() => []), fetchRange(s, "1mo", "6mo").catch(() => []), fetchIntra(s).catch(() => [])]
      : [fetchDaily(s).catch(() => []), fetchWeekly(s).catch(() => []), fetchMonthlyMax(s).catch(() => []), fetchIntra(s).catch(() => [])]);
    if (fresh && (d.sp || w.sp || m.sp)) { fresh = false; [d, w, m] = await Promise.all([fetchDaily(s).catch(() => []), fetchWeekly(s).catch(() => []), fetchMonthlyMax(s).catch(() => [])]); }   /* yeni bölünme: kayıtlı eski fiyatlar düzeltilmemiş → tam çekim */
    if (fresh) { d = mrg(mk(o, "d"), d, dK); w = dedupWeeks(mrg(mk(o, "w"), w, weekKey)).slice(-261); m = mrg(mk(o, "m"), m, mK); if (!q.length) q = mk(o, "i"); }
    if (d.length < 5 && m.length < 5) return;
    let pa = null; try { const P = paCore(d), sl = x => ({ k: x.k, why: x.why, m: x.m }); pa = { al: P.al.map(sl), sat: P.sat.map(sl), warn: P.warn.map(x => ({ k: x.k, t: x.t })) }; } catch {}   // 🌊 motorun Elliott/formasyon sonucu → uygulama ELLIOTT kartı
    let d5 = mk(o, "d5"), d5f = false; if ((!o?.d5b || !fresh) && B5.n < 150) { B5.n++; const f = await fetchRange(s, "1d", "5y").catch(() => []); if (f.length > 30) { d5 = f; d5f = true; } }
    d5 = mrg(d5, d, dK).filter(r => r.ts >= Date.now() - 1830 * 864e5);
    const hh = mrg(mk(o, "h"), saatlik([...(A15[s] || []), ...q.filter(r => r.open > 0)]), t => t).filter(r => r.ts >= Date.now() - 92 * 864e5);
    const b = d.slice(-260); files["h_" + s + ".json"] = { content: JSON.stringify({ ts: Date.now(), sv: 1, pa, ix: IXK[s] || undefined, vf: VIOPSET.has(s) || s === "XU030" ? viopCode(s) : undefined, dv: (() => { try { const f = divFlags(d); return { r: f.pdiv ? 1 : f.ndiv ? -1 : 0, m: f.pdivM ? 1 : f.ndivM ? -1 : 0 }; } catch { return null; } })(), d: { t: b.map(r => Math.round(r.ts / 1000)), o: b.map(r => r.open), h: b.map(r => r.high), l: b.map(r => r.low), c: b.map(r => r.close), v: b.map(r => r.volume || 0) }, w: pk(w), m: pk(m), i: pk(q), h: hh.length ? pkO(hh) : undefined, hb: o?.hb || hbOk ? 1 : undefined, d5: d5.length > 300 ? pk(d5) : undefined, d5b: (o?.d5b && fresh) || d5f ? 1 : undefined }) }; }));
  // 📊 TARAMA EVRENİ (2026-12-01, kullanıcı kuralı): son 20 gün ortalama işlem hacmine (TL) göre ilk 200 · fon krizi hisseleri hariç (excluded.json; GESAN/EUPWR istisna) · haftada bir
  try { const EX = new Set([...EXCL.list.filter(x => !EXCL.istisna.includes(x)), ...(EXCL.kalici || [])]), V = [];
    for (const [n, f] of Object.entries(files)) { const s = n.slice(2, -5); if (EX.has(s) || EXTRA.includes(s) || /^(XU|ALTIN$|OPT)/.test(s)) continue; const d = JSON.parse(f.content).d, k = d?.c?.length || 0; if (k < 25) continue; let t = 0; for (let i = k - 20; i < k; i++) t += d.c[i] * (d.v[i] || 0); V.push([s, t / 20]); }
    const cur = await gistGet("eagle_uni.json", null);
    if (V.length >= 250 && cur !== READ_FAILED && (!cur?.d || Date.now() - cur.d > 6 * 864e5)) { const list = V.sort((a, b) => b[1] - a[1]).slice(0, 200).map(x => x[0]);
      await gistPut({ "eagle_uni.json": { content: JSON.stringify({ d: Date.now(), kural: "20g ort. işlem hacmi ilk 200, fon krizi hariç (GESAN/EUPWR istisna)", list }) } }); console.log(`Tarama evreni tazelendi: ${list.length} hisse (hacim esaslı)`);
      // 🗄️ EVREN ARŞİVİ (2026-12-06): haftanın ilk 200'ü tarihli saklanır → ileride ölçümler o günün GERÇEK evreniyle (borsadan çıkanlar dahil) yapılır.
      // Okunamazsa (READ_FAILED) YAZILMAZ: arşiv asla boş sanılıp ezilmez. Geçen haftanın listesinde olup bu hafta verisi gelmeyen hisse "cikan"a yazılır.
      const ar = await gistGet("eagle_uni_hist.json", null);
      if (ar !== READ_FAILED) { const A = ar && ar.w ? ar : { w: {}, cikan: {} }, gun = new Date().toISOString().slice(0, 10), son = Object.keys(A.w).sort().at(-1), var_ = new Set(Object.keys(files).map(n => n.slice(2, -5)));   /* verisi hiç gelmeyen = çıkan (hariç listesine alınan sayılmaz) */ A.cikan = A.cikan || {};
        for (const x of (son ? A.w[son] : [])) if (!var_.has(x) && !A.cikan[x]) A.cikan[x] = gun;
        A.w[gun] = list; await gistPut({ "eagle_uni_hist.json": { content: JSON.stringify(A) } }); } } } catch (e) { console.error("Evren:", e.message); }
  const names = Object.keys(files); if (names.length < 100) { console.log(`⚠ Grafik verisi: yalnız ${names.length} hisse — yazılmadı.`); return false; }
  if (!ptr.hist) { const r = await fetch("https://api.github.com/gists", { method: "POST", headers: H, signal: AbortSignal.timeout(60000), body: JSON.stringify({ public: false, description: "EAGLE EYE — hisse başına grafik verisi", files: { "_oku.txt": { content: "EAGLE EYE: h_<SEMBOL>.json = günlük 260 + haftalık 5y + aylık tüm zamanlar + 15 dk son 5 seans" } } }) });
    if (!r.ok) { console.error("Grafik gist'i oluşturulamadı: HTTP " + r.status); return false; } ptr = { ...ptr, hist: (await r.json()).id }; await gistPut({ "eagle_ptr.json": { content: JSON.stringify(ptr) } }); }
  let ok = 0; for (let i = 0; i < names.length; i += 80) { const part = Object.fromEntries(names.slice(i, i + 80).map(n => [n, files[n]]));
    const r = await fetch("https://api.github.com/gists/" + ptr.hist, { method: "PATCH", headers: H, signal: AbortSignal.timeout(60000), body: JSON.stringify({ files: part }) }); if (r.ok) ok += Object.keys(part).length; else console.error("Grafik gist'i yazılamadı: HTTP " + r.status); }
  console.log(`Grafik verisi yazıldı: ${ok}/${names.length} hisse (${inc} hisse hafızadan + son günler, kalanı tam çekim)`); return ok > 0;
}

// ---------- Performans analitiği (beklenti / drawdown / Sharpe) ----------
/* 🎯 GÜVEN KALİBRASYONU (2026-12-10, ABD S3; kullanıcı "bunları da yap"): puan dilimi → gerçekleşen isabet (R > 0 oranı) ve ortalama R.
   Bilgi satırı, kararı değiştirmez. 20 sonuç birikmeden gösterilmez (null). Dilimler: <70 · 70–85 · ≥85. */
export function kalibre(L, puan, R) { const A = (L || []).filter(x => puan(x) > 0 && Number.isFinite(R(x))); if (A.length < 20) return null;
  return { n: A.length, d: [[0, 70, "<70"], [70, 85, "70–85"], [85, 999, "≥85"]].map(([a, b, ad]) => { const X = A.filter(x => puan(x) >= a && puan(x) < b);
    return { ad, n: X.length, w: X.length ? Math.round(X.filter(x => R(x) > 0).length / X.length * 100) : 0, r: X.length ? +(X.reduce((p, x) => p + R(x), 0) / X.length).toFixed(2) : 0 }; }).filter(x => x.n) }; }
export const kalSatir = (ad, k) => k ? `🎯 Puan → gerçek isabet · ${ad} (${k.n} sonuç): ` + k.d.map(x => `${x.ad} %${x.w} · ${x.r >= 0 ? "+" : ""}${x.r.toFixed(2)}R (${x.n})`).join(" · ") : "";
function perfStats(st) {
  const cl = mergeTrades(st.trades || [], st.pos || {}), n = cl.length;   // 2026-12-06: pozisyon bazlı (yarım kâr satışı + kalanı TEK işlem)
  const wins = cl.filter(t => (t.pnl || 0) > 0), losses = cl.filter(t => (t.pnl || 0) <= 0);
  const sum = a => a.reduce((x, t) => x + (t.pnl || 0), 0);
  const winR = n ? wins.length / n * 100 : 0;
  const avgW = wins.length ? sum(wins) / wins.length : 0, avgL = losses.length ? sum(losses) / losses.length : 0;
  const expc = n ? sum(cl) / n : 0;                                       // işlem başına beklenti (₺)
  const lossSum = Math.abs(sum(losses));
  const pf = lossSum > 0 ? sum(wins) / lossSum : (sum(wins) > 0 ? Infinity : 0);
  const eq = (st.equityLog || []).map(e => e.eq);
  let peak = -Infinity, maxDD = 0;
  for (const v of eq) { if (v > peak) peak = v; const dd = peak > 0 ? (peak - v) / peak * 100 : 0; if (dd > maxDD) maxDD = dd; }
  const rets = []; for (let i = 1; i < eq.length; i++) if (eq[i - 1] > 0) rets.push((eq[i] - eq[i - 1]) / eq[i - 1]);
  const mean = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const sd = rets.length ? Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length) : 0;
  const sharpe = sd > 0 ? mean / sd * Math.sqrt(252) : 0;                 // yıllıklandırılmış (basit)
  /* 4a (2026-12-08): faiz üstü — nakit %39 getirisinin üstü. Sharpe/Sortino günlük faiz düşülerek; faiz üstü getiri = toplam getiri − aynı günlerde nakit bileşik getirisi (puan) */
  const rf = CASH_RATE / 252, dn = rets.filter(r => r < rf), dsd = dn.length ? Math.sqrt(dn.reduce((a, r) => a + (r - rf) ** 2, 0) / rets.length) : 0;
  const sharpeX = sd > 0 ? (mean - rf) / sd * Math.sqrt(252) : 0, sortino = dsd > 0 ? (mean - rf) / dsd * Math.sqrt(252) : 0;
  const gun = st.startDate ? (Date.now() - Date.parse(st.startDate)) / 864e5 : null, faizUstu = gun && st.start > 0 && eq.length ? ((eq.at(-1) / st.start - 1) - (Math.pow(1 + CASH_RATE, gun / 365) - 1)) * 100 : null;
  const kal = kalibre(cl.filter(t => !t.fut), t => t.feat?.conf, rOfT);
  return { n, winR, avgW, avgL, expc, pf, maxDD, sharpe, sharpeX, sortino, faizUstu, kal };
}
// 🆚 ENDEKS KIYASI (2026-11-29): sanal trader başlangıçtan beri getirisi vs XU100 aynı dönem → fark (puan). Bot endeksi geçiyor mu?
function benchObj(st) {
  if (!st?.xuStart || !(st.xuLast > 0) || !(st.start > 0)) return null;
  const eq = st.cash + Object.values(st.pos || {}).reduce((a, p) => a + p.lot * (p.last || p.entry), 0) + futVal(st, s => st.fpos?.[s]?.last || 0, Date.now());
  const p = (eq / st.start - 1) * 100, x = (st.xuLast / st.xuStart - 1) * 100;
  return { s: st.startDate || "", p: +p.toFixed(2), x: +x.toFixed(2), a: +(p - x).toFixed(2), u: new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }) };
}
function benchLine(st) {
  const b = benchObj(st); if (!b) return "";
  return `🆚 ENDEKS KIYASI (${b.s}'ten beri): sanal trader ${pct(b.p)} · XU100 ${pct(b.x)} → fark ${b.a >= 0 ? "+" : ""}${b.a.toFixed(1)} puan ${b.a >= 0 ? "(endeksi geçiyor ✅)" : "(endeksin gerisinde ⚠)"}`;
}
function perfReport(st, b = null) {
  const p = perfStats(st);
  let m = `📊 PERFORMANS\n${fmtTime()}\n`;
  m += `\n📈 İşlem: ${p.n} · İsabet: %${p.winR.toFixed(0)}`;
  m += `\n💰 Beklenti/işlem: ${p.expc >= 0 ? "+" : ""}${Math.round(p.expc)}₺ · PF: ${isFinite(p.pf) ? p.pf.toFixed(2) : "∞"}`;
  m += `\n📊 Ort. kazanç: +${Math.round(p.avgW)}₺ · ort. kayıp: ${Math.round(p.avgL)}₺`;
  m += `\n📉 Max drawdown: %${p.maxDD.toFixed(1)} · Sharpe (faiz üstü): ${p.sharpeX.toFixed(2)} · Sortino: ${p.sortino.toFixed(2)}`;
  if (p.faizUstu != null) m += `\n🏦 Faiz üstü getiri: ${p.faizUstu >= 0 ? "+" : ""}${p.faizUstu.toFixed(1)} puan (nakit %${CASH_RATE * 100}/yıl bileşik)`;
  if (p.kal) m += "\n" + kalSatir("Eagle Trader", p.kal);
  { const k = b ? karneStats(b).kal : null; if (k) m += "\n" + kalSatir("Yeni AL fikirleri, 90 gün", k); }
  const ss = setupStats(st.trades);
  if (Object.keys(ss).length) m += "\n🧪 Kurulum: " + Object.entries(ss).map(([k, v]) => `${k} ${v.w}/${v.n} (${v.pnl >= 0 ? "+" : ""}${Math.round(v.pnl)}₺)`).join(" · ");
  if (st.intEarned) m += `\n🏦 Boştaki nakit faizi (%${CASH_RATE * 100}/yıl): +${Math.round(st.intEarned).toLocaleString("tr-TR")}₺`;
  const fp_ = Object.values(st.fpos || {}); if (fp_.length) m += "\n📑 VİOP: " + fp_.map(f => `${f.code} ${f.n} kontrat (teminat ${Math.round(f.margin).toLocaleString("tr-TR")}₺)`).join(" · ");
  const bl = benchLine(st); if (bl) m += "\n" + bl;
  return m;
}

// ---------- AI TRADER (paper trading) ----------
async function currentPrice(sym, scanMap) {
  if (scanMap[sym]) return scanMap[sym].price;
  const d = await fetchDaily(sym);                 // taramada yoksa güncel fiyat = son günlük kapanış
  return d.length ? d[d.length - 1].close : null;
}

// Elde tutulan hisse için zayıflama girdileri (portföy simülatöründeki held() ile AYNI formül): MA20, hacim oranı, RS(60g) − endeks
async function heldInfo(sym, idxRet60 = 0) {
  const a = await fetchDaily(sym), j = a.length - 1; if (j < 60) return {};
  const c = a.slice(j - 19, j + 1), ma20 = c.reduce((x, b) => x + b.close, 0) / 20, v20 = c.reduce((x, b) => x + (b.volume || 0), 0) / 20;
  const w_ = swingAlan(a); return { ma20, volR: v20 > 0 ? (a[j].volume || 0) / v20 : 0, rs: (a[j].close - a[j - 59].close) / a[j - 59].close * 100 - idxRet60, e8: w_.e8, e21: w_.e21 };
}
async function runPaper(signals, xuNow, bearRegime = false, _test = null, mkt = {}) {
  if (!_test) { _kapi = await gistGet(KAPI.FILE, null); LIVE_FLAGS = canliFlags(BAYR, _kapi, await gistGet(PAPER_FILE, null)); }
  const today = (_test && _test.today) || new Date().toISOString().slice(0, 10);   // _test.today: portföy simülatörünün günü
  // Çıkış ayarları. Varsayılanlar = CANLI davranış; yalnız portföy simülatörü _test.cfg ile senaryo dener
  // (beR: başabaşı +%2 yerine ilk riskin (2×ATR) katında yap · sigExitDip:false → dip kurulumunu SAT sinyali kapatmaz).
  const cfg = { beR: null, sigExitDip: true, failExit: false, weakExit: true, bearMode: "dip", short: false, shortRevOnly: false, avoidWeak: false,
    beCost: false, mergeStats: false, rmR: false, noRrUp: false, stopCard: false, waitHint: false, sigClose: true, rsCap: false, caSkip: true, stAvoid: false, buzYok: true,   /* 🧊 2026-12-10 kullanıcı "dipte soğusun ama buz tutmasın": ölçüm 12 ay = taban, kapalı dönem (Eylül–Aralık kilit) +8,37 / B +8,72 belirgin kötü değil */ scoreEr: false, entryClose: false, maxExt: 0,   /* 2026-12-06 ABD: sigClose + caSkip simülatörde tabanla birebir (simülatör zaten kapanışta çıkar, verisi düzeltilmiş) → canlı simülatöre eşitlendi · rsCap iki yolda tutmadı (+58,7 / +41,1) kapalı */   // 2026-12-06 DENEYLER (simülatörde ölçülür; canlıya ancak iki yolda da tabanı geçerse): başabaş = giriş + maliyet · yarım satış birleşik istatistik · risk çarpanı ort. R · skordan rr/upside çıkar · kart stopu/hedefi · motorun "bekle" uyarısına limit emir   // 2026-11-22 SAATLİK simülasyon: dip + zayıflama çıkışı iki yolda da eski kodu geçti; lider karışıktı → geri alındı
    ...LIVE_FLAGS, ...((_test && _test.cfg) || {}) };
  if (!cfg.gecAl) signals = signals.filter(s => !s.gec);   /* geç giriş (RSI ≥ 63) AL'i Eagle yalnız cfg.gecAl ile görür (#245) */
  const tag = [...new Set(["beCost", "mergeStats", "rmR", "noRrUp", "stopCard", "waitHint", "minRR", "scoreEr", ...Object.keys(LIVE_FLAGS)])].filter(k => cfg[k]).join(",") || undefined;   // açık deney bayrakları → pozisyon etiketi (karne bayrak bazlı izler) · 2026-12-08 fb: canlı bayraklar dosyadan (KP entryClose etiketsizdi → geri alma karnesi hep 0)
  const atClose = !_test || _test.isClose !== false;   // simülatör gün içi noktalarda false verir
  // zayıflama çıkışı simülasyondaki gibi KAPANIŞA YAKIN değerlendirilir (17:30 sonrası; gün içi kısmi hacimle erken tetiklenmesin)
  const nearClose = _test ? atClose : (() => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); return +p.find(x => x.type === "hour").value * 60 + +p.find(x => x.type === "minute").value >= 1050; })();
  let st = _test && "state" in _test ? _test.state : await gistGet(PAPER_FILE, null);
  // KRİTİK: Gist okunamadıysa (geçici hata) state'i BİLMİYORUZ → bu run'ı ATLA, ASLA sıfırlama/yazma.
  if (st === READ_FAILED) {
    console.log("⚠ Gist okunamadı (geçici) — AI TRADER bu run atlandı, portföy KORUNDU (sıfırlama YOK).");
    return;
  }
  // Yalnız gist GERÇEKTEN boşsa (ilk kez) temiz başlat. VAR OLAN portföy ASLA silinmez (start değişse bile).
  const valid = st && typeof st.cash === "number" && st.pos && typeof st.pos === "object";
  if (!valid) {
    const keepOffset = (st && st.tgOffset) || 0;
    st = { cash: START, start: START, pos: {}, trades: [], dayKey: today, dayStart: START, startDate: today, xuStart: xuNow || null, lastReportHour: -1, hourOpens: [], hourCloses: [], tgOffset: keepOffset };
    await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
    console.log(`🆕 İlk kez: portföy ${START.toLocaleString("tr-TR")}₺ ile başlatıldı.`);
  }
  // Migrasyon: eksik alanları tamamla — pozisyonları ASLA silmeden.
  st.pos = st.pos || {}; st.trades = st.trades || [];
  if (typeof st.start !== "number") st.start = st.cash;
  if (!st.dayStart) st.dayStart = st.start;
  if (!st.dayKey) st.dayKey = today;
  if (!st.startDate) st.startDate = today;
  if (!st.xuStart && xuNow) st.xuStart = xuNow;   // endeks başlangıcı (relatif getiri için)
  if (xuNow > 0) st.xuLast = xuNow;                 // son endeks (endeks kıyası: /performans, gün sonu, site, uygulama)
  if (!_test && (st.equityLog || []).length > 1) st.equityLog = eqFill(st.equityLog);   // her çalışmada: bot durduysa boşluklar günlük faizle dolar (dolu günlere dokunmaz)
  if (!_test && !st.intRetro && st.startDate) { const r_ = intRetro(st, today); console.log(`Nakit faizi (geriye dönük, %${CASH_RATE * 100}): +${Math.round(r_)}₺`); }
  else if (st.lastIntDay && today > st.lastIntDay) { const dd = Math.round((Date.parse(today) - Date.parse(st.lastIntDay)) / 864e5), it = Math.max(0, st.cash) * CASH_RATE / 365 * dd; st.cash += it; st.intEarned = (st.intEarned || 0) + it; }
  st.lastIntDay = today; st.fpos = st.fpos || {};
  const _base = Date.parse(today + "T12:00:00Z");
  // günlük yedek (bozulursa geri yükle). BEKLENİR: ana kayıtla aynı anda gist'e iki PATCH gitmesin (çakışma = işlem kaybı).
  if (st.lastBackupDay !== today && !_test) { const _bk = JSON.stringify(st); st.lastBackupDay = today; await gistPut({ "feybot_paper_backup.json": { content: _bk } }); }
  const scanMap = Object.fromEntries(signals.map(s => [s.sym, s]));
  const satSet = new Set(signals.filter(s => s.signal === "SAT").map(s => s.sym));
  const opened = [], closed = [];
  // Taramada çıkmayan pozisyon → son bilinen fiyat (p.last); eskiden giriş fiyatı kullanılıyordu (boyut/fren hesabı sapıyordu)
  const _pf = s => (scanMap[s]?.price) || st.pos[s]?.last || st.fpos?.[s]?.last || 0;
  const equity = st.cash + Object.entries(st.pos).reduce((a, [s, p]) => a + p.lot * ((scanMap[s]?.price) || p.last || p.entry), 0) + futVal(st, _pf, _base);
  // YENİ GÜN: günlük zarar frenini BU günün açılış değerine bağla. Eskiden işlemlerden SONRA yapılıyordu →
  // günün ilk taraması (10:00) dünün referansına bakıp yanlışlıkla alım yapmayabiliyordu.
  if (st.dayKey !== today) { st.dayStart = equity; st.dayKey = today; }

  // Pozisyon yönetiminin TAMAMI (alım + satım) sadece BIST seansında: hafta içi 09:55–18:05.
  // Açılış (09:55) dahil → gece verilen kararlar sabah açılışta uygulanır.
  const trading = (_test && "forceTrading" in _test ? _test.forceTrading : isTradingHours()) && !mkt.stale;   // veri bayatsa işlem YOK
  // MCP (bilanço kara listesi / zararda şirket / analist): her hisse GÜNDE 1 sorgulanır, sonuç state'te saklanır → filtre günün
  // TÜM taramalarında geçerli. Eskiden yalnız günün ilk taramasında uygulanıyor, sonrakilerde unutuluyordu.
  if (trading && !_test) {
    if (st.mcpDay !== today) { st.mcpDay = today; st.mcpC = {}; delete st.lastMcpDay; }
    st.mcpC = st.mcpC || {};
    const todo = signals.filter(s => s.signal === "AL").slice(0, 6).filter(s => !st.mcpC[s.sym]);
    if (todo.length) { try { await mcpEnrich(todo); } catch {} for (const s of todo) st.mcpC[s.sym] = { b: s.blackout ? 1 : 0, w: s.weakFund ? 1 : 0, a: s.analyst || "", d: s._mcpAdj || 0, n: s.mcpNote || "" }; }
    for (const s of signals) {
      const c = st.mcpC[s.sym]; if (!c || todo.includes(s)) continue;
      if (c.b) s.blackout = true; if (c.w) s.weakFund = true; if (c.a) s.analyst = c.a; if (c.n) s.mcpNote = c.n;
      if (c.d) s.confidence = Math.max(0, Math.min(99, s.confidence + c.d));
    }
  }
  if (!trading) {
    console.log("⏰ Piyasa dışı — pozisyon yönetimi yok (ne alım ne satım).");
  } else {

  // --- KAPAMA: TP/SL/trailing + SAT sinyali ---
  for (const [sym, ps] of Object.entries({ ...st.pos })) {
    const cur = await currentPrice(sym, scanMap);
    if (cur == null || !isFinite(cur)) continue;
    if (ps.last > 0 && ps.lastD && Date.parse(today) - Date.parse(ps.lastD) <= 4 * 864e5 && (cur < ps.last * 0.7 || cur > ps.last * 1.4)) {   /* ≤4 gün: en çok 2 seans × %10 */ const r = ps.last / cur;   /* ABD #2: bölünme/bedelsiz → sahte stop yok */
      ps.lot = Math.round(ps.lot * r); for (const k of ["entry", "sl", "tp", "peak", "atr"]) if (ps[k] > 0) ps[k] = +(ps[k] / r).toFixed(2);
      ps.caAdj = today; closed.push(`🔁 ${sym} bölünme/bedelsiz düzeltmesi: ×${r.toFixed(2)} lot, fiyatlar ÷${r.toFixed(2)}`); }
    ps.last = cur; ps.lastD = today;   // güncel fiyatı pozisyona yaz (performans/valuation için)
    if (ps.setup === "bosluk" && ps.yalin && !atClose) continue;   /* 🕳 BDY: gün içi stop/başabaş/iz süren stop yok, yalnız gün sonu çıkışı (hisse ölçümüyle aynı) */
    if (ps.kay == null && ps.t0 && Date.now() - ps.t0 > 4 * 60e3) ps.kay = +((cur / ps.entry - 1) * 100).toFixed(2);   /* ABD giriş farkı (2026-12-07): girişten sonraki ilk taramada fiyat − giriş, % (kayma kararı veriyle) */
    const pct = (cur - ps.entry) / ps.entry;
    if (pct >= 0.02) { const np = Math.max(ps.peak || 0, cur); if (np > (ps.peak || 0)) ps.peak = np; }
    // BREAKEVEN: +%2'de stop'u girişe çek (kârı koru, başabaşa kilitle)
    const beAt = cfg.beR ? cfg.beR * ((ps.atr > 0 ? 2 * ps.atr : ps.entry * 0.03) / ps.entry) : 0.02;
    const beLv = cfg.beCost ? +(ps.entry * (1 + costPct(ps.entry) / 100)).toFixed(2) : ps.entry;   // beCost: başabaş = giriş + alış-satış maliyeti (tam girişte çıkış zaten zarardı)
    if (!cfg.kad && pct >= beAt && (!ps.sl || ps.sl < beLv)) ps.sl = beLv;
    const trailLv = ps.peak ? +((ps.atr && ps.atr > 0 ? ps.peak - 3 * ps.atr : ps.peak * 0.985)).toFixed(2) : null;  // ATR chandelier (yoksa %1.5)
    const daysHeld = ps.date ? Math.round((Date.parse(today) - Date.parse(ps.date)) / 864e5) : 0;
    /* 🌊 kademeli çıkış (cfg.kad, bot/swing.mjs): %25 + %25, ilk kademede stop girişe, kalan EMA8/EMA21 kapanışıyla · varsayılan yarı kâr / iz süren / +%2 başabaş bu modda kapalı */
    if (cfg.kad) { const sm_ = scanMap[sym]?.e21 != null ? scanMap[sym] : (_test || !nearClose ? scanMap[sym] : await heldInfo(sym, mkt.idxRet60 || 0)), sx = swingCikis(ps, cur, sm_, cfg, nearClose);
      if (sx && !sx.kapat) { const q = sx.sat, pnl = +((cur - ps.entry) * q).toFixed(0); st.cash += q * cur; ps.lot -= q;
        st.trades.unshift({ sym, entry: ps.entry, exit: cur, lot: q, pnl, pnlPct: +(pct * 100).toFixed(2), open: ps.date, close: today, reason: sx.neden, setup: ps.setup || "?", feat: ps.feat, id: ps.id, risk: ps.risk0, ver: ps.ver, tag: ps.tag, kay: ps.kay });
        closed.push(`💰 ${sym} kademeli ${sx.neden} ${q} lot @ ${cur}₺ · +%${(pct * 100).toFixed(2)} · stop ${ps.sl}`); continue; }
      ps._emaX = !!sx?.kapat; }
    // KISMİ KÂR: ilk hedefe ulaşınca yarısını sat (bir kez), kalanı trailing'e bırak
    if (!cfg.kad && !ps.partial && ps.tp && cur >= ps.tp && ps.lot >= 2) {
      const half = Math.floor(ps.lot / 2);
      const pnl = +((cur - ps.entry) * half).toFixed(0), pnlPct = +(pct * 100).toFixed(2);
      st.cash += half * cur;
      st.trades.unshift({ sym, entry: ps.entry, exit: cur, lot: half, pnl, pnlPct, open: ps.date, close: today, reason: "TP-yarı", setup: ps.setup || "?", feat: ps.feat, id: ps.id, risk: ps.risk0, ver: ps.ver, tag: ps.tag, kay: ps.kay });
      ps.lot -= half; ps.partial = true; ps.tp = +(cur * 1.05).toFixed(2);   // kalan için hedefi yukarı taşı
      closed.push(`💰 ${sym} YARI KÂR @ ${cur}₺ · +%${pnlPct} (${pnl >= 0 ? "+" : ""}${pnl}₺) · kalan ${ps.lot} lot trailing'de`);
      continue;
    }
    // TAM KAPAMA: stop(breakeven dahil) / trailing / SAT sinyali / (kısmi yapılmadıysa hedef)
    const hitSL = ps.sl && cur <= ps.sl, hitTS = !cfg.kad && !!trailLv && cur <= trailLv, hitSIG = satSet.has(sym) && (cfg.sigExitDip || ps.setup !== "dip") && (!cfg.sigClose || nearClose);   /* ABD #5: gün içi kısmi mumla SAT çıkışı */
    const hitTP = !cfg.kad && !ps.partial && ps.tp && cur >= ps.tp, hitEMA = !!ps._emaX;
    const hitSTX = !!cfg.stAvoid && nearClose && scanMap[sym]?.ew === "stDonus";   /* deney ST: elde tutulana Supertrend aşağı dönüşünde çık */
    const hitTIME = daysHeld >= 14 && Math.abs(pct) < 0.02;
    const hitKISA = ps.setup === "kisa" && daysHeld >= 5;
    const hitBD = ps.setup === "bosluk" && atClose;   /* 🕳 boşluk dolumu: aynı gün kapanışta çık (deney BD*) */   // kısa vade: ~3 iş günü (5 takvim günü) sonra çık
    const sm = scanMap[sym];   // DENEY çıkışları (cfg; canlıda kapalı)
    const hitFAIL = cfg.failExit && atClose && !ps.pyr && daysHeld >= 1 && daysHeld <= 3 && cur < ps.entry * 0.99;
    // ZAYIFLAMA: o gün sinyali OLMAYAN pozisyon MA20 altına hacimle (>1.2×) kapanıyor ve endeksten belirgin zayıf (RS<−5) → çık
    let hitWEAK = false;
    if (cfg.weakExit && nearClose && (!sm || sm.signal === "NÖTR")) {
      const hi = sm?.ma20 != null ? sm : (_test ? {} : await heldInfo(sym, mkt.idxRet60 || 0));
      hitWEAK = hi.ma20 > 0 && cur < hi.ma20 && (hi.volR || 0) > 1.2 && (hi.rs ?? 0) < -5;
    }   // ÖLÜ PARA: 14 günde kıpırdamadı → sermayeyi boşalt
    if (hitSL || hitTS || hitSIG || hitTP || hitTIME || hitFAIL || hitWEAK || hitKISA || hitSTX || hitBD || hitEMA) {
      const reason = hitBD && !hitSL && !hitTS ? "BD" : hitSL ? (ps.sl >= ps.entry ? "BE" : "SL")   /* stop girişin üstünde/eşit: başabaş ya da ekleme sonrası kâr stopu */ : hitTS ? "TS" : hitSIG ? "SIG" : hitTP ? "TP" : hitFAIL ? "FAIL" : hitWEAK ? "WEAK" : hitSTX ? "ST" : hitKISA ? "KISA" : hitEMA ? "EMA" : "ZAMAN";
      const label = { SL: "Zarar Durdur", BE: "Başabaş (kâr korundu)", TS: "Trailing Stop", SIG: "SAT sinyali", TP: "Hedef", ZAMAN: "Ölü para (zaman stopu)", FAIL: "Başarısız kırılım", WEAK: "Zayıflama", ST: "Supertrend aşağı", BD: "Boşluk dolumu: gün sonu", KISA: "Kısa vade süresi doldu" }[reason];
      const pnl = +((cur - ps.entry) * ps.lot).toFixed(0), pnlPct = +(pct * 100).toFixed(2);
      st.cash += ps.lot * cur;
      st.trades.unshift({ sym, entry: ps.entry, exit: cur, lot: ps.lot, pnl, pnlPct, open: ps.date, close: today, reason, setup: ps.setup || "?", feat: ps.feat, id: ps.id, risk: ps.risk0, ver: ps.ver, tag: ps.tag, kay: ps.kay });
      delete st.pos[sym];
      const lab = reason === "BE" && pnl < 0 ? "Başabaş stopu: fiyat stopun altından geçti" : label;   // "kâr korundu" yalnız gerçekten kâr/sıfırsa
      closed.push(`${pct >= 0 ? "📈" : "📉"} ${sym} @ ${cur}₺ · ${lab} · K/Z %${pnlPct} (${pnl >= 0 ? "+" : ""}${pnl}₺)`);
    }
    // PYRAMIDING: kazanan (+%4) + hâlâ AL sinyalli pozisyona BİR kez ekle (R:R edge'ini büyüt)
    if (st.pos[sym] && !ps.pyr && ps.setup !== "bosluk" && pct >= 0.04 && scanMap[sym]?.signal === "AL") {
      const pyrSl = (ps.atr && ps.atr > 0) ? 2 * ps.atr : cur * 0.03;
      let addQ = Math.floor(equity * 0.01 * (bearRegime ? 0.5 : 1) * 0.5 / pyrSl);   // yarım tranş, aynı risk paritesi
      if (addQ * cur > st.cash) addQ = Math.floor(st.cash / cur);
      if (addQ > 0) {
        const nl = ps.lot + addQ;
        ps.entry = +(((ps.entry * ps.lot) + (cur * addQ)) / nl).toFixed(2);   // ağırlıklı ortalama giriş
        ps.lot = nl; st.cash -= addQ * cur; ps.pyr = true; ps.risk0 = (ps.risk0 || 0) + Math.round(addQ * pyrSl);   /* #256 avgR kökü: eklemenin riski R paydasına (TUKAS 2022: 46 lot risk 3₺ + 49.722 lot ekleme → 4.448 R) */
        ps.sl = Math.max(ps.sl || 0, +(cur - pyrSl).toFixed(2));              // stop'u yukarı çek
        opened.push(`➕ ${sym} EKLEME ${addQ} lot @ ${cur}₺ (pyramid) · ort. giriş ${ps.entry}₺ · stop ${ps.sl}`);
      }
    }
  }

  // --- AÇMA: ATR-tabanlı risk + piyasa rejimi + kurulum öğrenme ---
  // Seçim: güven+potansiyel+R:R+RS+sektör+dip. Boyut: işlem başına SABİT %risk (lot = risk / ATR-stop mesafesi).
  const defensive = (cfg.hmm === "savunma" && mkt.xuHmm > 0.5) || bearRegime || (mkt.breadth != null && mkt.breadth < 0.4);   // breadth proxy: AL oranı <%40 → savunma
  const _eq = (st.equityLog || []).map(e => e.eq), _eqMA = _eq.length >= 20 ? _eq.slice(-20).reduce((a, b) => a + b, 0) / 20 : null;
  const eqRisk = (_eqMA && _eq[_eq.length - 1] < _eqMA) ? 0.6 : 1; st.eqRisk = eqRisk;   // equity-curve de-risking: kendi MA20 altı → risk kıs
  const MAX_POS = (defensive ? 2 : 5) + (cfg.posAdd || 0);   // düşüş/zayıf-genişlik → az pozisyon · cfg.posAdd: simülatör deneyi
  const RISK_PCT = (cfg.risk || 0.01) * (defensive ? (cfg.defMult || 0.5) : 1) * (mkt.volScale || 1) * eqRisk * (cfg.lossHalf && (st.trades || []).slice(0, 3).length === 3 && st.trades.slice(0, 3).every(t => t.pnl < 0) ? 0.5 : 1);   /* cfg.lossHalf: Tendler sarı bölge, 3 ardışık zarar → yarım risk */   // cfg.risk/defMult: "daha fazla risk" deneyi (2026-12-06)   // %1 risk × vol × equity-curve
  const MAXCOST = cfg.maxCost || 0.30;   /* cfg.maxCost: Sosnoff alım gücü tavanı deneyi */                               // tek pozisyon en fazla portföyün %30'u
  const upside = s => (s.target1 && s.price) ? (s.target1 - s.price) / s.price * 100 : 0;
  const ddOK = !st.dayStart || (equity - st.dayStart) / st.dayStart > -0.03;
  const disabled = cfg.coolOff ? new Set() : disabledSetups(st.trades, today, cfg.mergeStats ? st.pos : null); for (const k of cfg.wfkSkip || []) disabled.add(k);   /* WFK deneyi: geçmiş yıllarda kaybettiren kurulum */   /* cfg.coolOff: soğuma kapalı deneyi (SOG0, 2026-12-11 kullanıcı "sanal trader işlem yapmaya başlamalı") */
  // ⏳ BEKLEYEN LİMİT EMİRLER (cfg.waitHint): motor "GERİ ÇEKİLME / TEPKİ BEKLE" dediyse piyasadan alınmaz, giriş − 0,5 ATR'ye limit konur;
  // fiyat limite inerse limitten dolar · SAT sinyali gelirse ya da 4 takvim günü (~2-3 iş günü) içinde dolmazsa iptal. Dip kurulumu beklemez (hızlı dönüşü kaçırmasın).
  st.pend = st.pend || {}; const fills = [];
  if (cfg.waitHint || cfg.limitIlk) for (const [s, p] of Object.entries(st.pend)) {
    if (st.pos[s] || satSet.has(s) || (Date.parse(today) - Date.parse(p.d)) / 864e5 > (p.g || 4)) { delete st.pend[s]; continue; }
    const cur = scanMap[s]?.price ?? (_test ? null : await currentPrice(s, scanMap).catch(() => null));
    if (cur != null && cur <= p.lim) { fills.push({ ...p.sig, price: p.lim, _fill: 1 }); delete st.pend[s]; }
  }  // ampirik: son 10'u net-zararlı kurulumu 30 gün durdur (soğuma)
  let candidates = signals.filter(s => s.signal === "AL" && !st.pos[s.sym] && !s.blackout && !s.weakFund);
  /* 📒 ATLANAN SİNYAL KARNESİ (4a, 2026-12-08, Tendler/ABD S4): süzgecin elediği AL adayı günde bir kez kaydedilir (giriş, 2 ATR stop, 2R hedef) → tools/karne.mjs 10 gün sonrasını ölçer: hangi süzgeç fırsat kaçırıyor. Karar etkisiz. */
  const _atla = (why, f) => { const out = candidates.filter(s => !f(s)); if (!_test && out.length) { st.atla = (st.atla || []).filter(x => Date.parse(today) - Date.parse(x.d) < 40 * 864e5);
      for (const s of out) if (!st.atla.some(x => x.sym === s.sym && x.d === today) && s.price > 0) { const dd = s.atr > 0 ? 2 * s.atr : s.price * 0.03; st.atla.push({ sym: s.sym, d: today, why, e: s.price, s: +(s.price - dd).toFixed(2), t: +(s.price + 2 * dd).toFixed(2) }); }
      st.atla = st.atla.slice(-400); } candidates = candidates.filter(f); };
  _atla("soğuma", s => !disabled.has(setupOf(s)));
  /* 🧯 BOZUK SEVİYE KİLİDİ (2026-12-11, kullanıcı "ikisini de yap"): Yahoo'da kaydı olmayan bölünme/bedelsiz (ONCSM 1→13) geçmişi bozar → ATR fiyattan büyük, stop eksi, hedef 7 kat çıkıyordu.
     ATR > fiyatın %30'u, stop ≤ 0 ya da hedef > 2× giriş ise aday atlanır. Strateji değişmez; normal hissede ATR %2–8. */
  _atla("bozuk seviye", s => !(s.price > 0 && (s.atr > s.price * 0.3 || (s.sl != null && s.sl <= 0) || (s.stopLoss != null && s.stopLoss <= 0) || s.target1 > s.price * 2)));   /* 🧊 2026-12-10 kullanıcı "görünür yap": soğumadaki kurulumun adayı eskisi gibi elenir, artık atlanan kaydına da girer */
  st.savunma = defensive;   /* site: kilit satırı (kilitOzet) */
  if (cfg.avoidWeak && mkt.short?.weakSet) candidates = candidates.filter(s => !mkt.short.weakSet.has(s.sym));   // gün ≤−%4: kısa vadede zayıflık sürüyor
  const _buz = defensive && cfg.buzYok && disabled.has("dip");   /* 🧊 buz tutmasın (2026-12-10 kullanıcı): savunmada dip soğumadaysa dip dışı kurulum girebilir ("leader": yalnız lider); dip soğuması, 2 poz ve yarım risk aynı */
  if (_buz && cfg.buzYok === "leader") _atla("rejim", s => s.leader);
  if (defensive && !_buz) _atla("rejim", cfg.bearMode === "none" ? () => true : cfg.bearMode === "leader" ? s => s.leader : s => s.dip);   // düşüş/zayıf-genişlik → SADECE dip
  // 🏷 GÖLGE ETİKET + CANLI KAPI (bot/etiket.mjs): etiket her adaya yazılır; yalnız karnede KANITLANAN kural davranışı değiştirir (olumsuz → girilmez, olumlu → +10 sıra puanı)
  if (!_test && TG_TOKEN && st.menuApp !== PANEL_URL && await setMenuApp(PANEL_URL)) st.menuApp = PANEL_URL;   /* 📊 Telegram menü düğmesi → uygulama (Mini App, ABD'den); bir kez */
  const _ekK = etiketKarne(st.trades, st.pos), _ekC = canliKurallar(_ekK, st.ruleOn || []), _ekX = { dag: ewAktif("dagitim") };
  candidates = candidates.map(s => ({ ...s, _ek: etiketler(s, _ekX) })); _atla("etiket", s => !s._ek.some(k => _ekC.has(k) && ETIKET[k].yon < 0));
  if (!_test) { const yeni = onerilecek(_ekK, st.ruleOn || [], st.ruleAsk || []); st.ruleAsk = [...new Set([...(st.ruleAsk || []), ...yeni])];   /* 2026-12-07 kullanıcı: "Onayımla olsun" → kanıtlanan kural yalnız önerilir */
    for (const k of yeni) await qMsg(st, "🟡 Kural onay bekliyor", `🟡 KURAL KANITLANDI · ONAYINI BEKLİYOR · ${fmtTime()}
${karneSatir(k, _ekK[k], st.ruleOn || [])}
Açılırsa: ${ETIKET[k].yon < 0 ? "bu etiketli hisseye yeni giriş yapılmaz." : "bu etiketli aday sıralamada öne alınır."}
Açmak için: /kural ${k} ac`); }
  if (cfg.caSkip) _atla("ca", s => !s.ca);
  if (cfg.minRR) _atla("RR<" + cfg.minRR, s => (s.rr || 0) >= cfg.minRR);
  if (cfg.dipPanik) _atla("dip panik dışı", s => !s.dip || !!mkt.xuPanik);
  if (cfg.hmm === "dip") _atla("dip HMM sakin", s => !s.dip || mkt.xuHmm > 0.5);   /* deney HMD · budandı #256 (✗): TICK, ESB, E200, MOMK, Z52 */
   /* 📐 deney HMD: dip kurulumu yalnız XU100 HMM çalkantıdayken */   /* 🌊 deney DPN: dip kurulumu yalnız XU100 panikteyken (bot/swing.mjs xuPanik) */
  if (cfg.orbReq && !nearClose) candidates = candidates.filter(s => s.orb === 1);   /* deney ORB: gün içi giriş yalnız açılış aralığı kırılımında */
  if (cfg.ttmReq && !nearClose) candidates = candidates.filter(s => s.ttm === "on" || s.ttm === "fired");   /* deney TTM: gün içi giriş yalnız sıkışma/çıkışta */
  /* 🎯 LİMİT GİRİŞ (deney LG*, 2026-12-11 kullanıcı "limit alım kuralı ne olacak, ilk AL sinyali mi" · ABD limitOf): günün İLK AL fiyatı saklanır; kapanışta fiyat ilk AL fiyatının (− atr × ATR) üstündeyse piyasadan alınmaz, o fiyata limit konur (g takvim günü, SAT gelirse iptal); gün içinde AL listesinden düşen hisse de limitle beklenir · VARSAYILAN KAPALI, yalnız onayla canlı */
  if (cfg.limitIlk) { if (st.ilkAL?.d !== today) st.ilkAL = { d: today, m: {} };
    const _PK = ["sym", "signal", "confidence", "atr", "avgVol", "rets20", "er", "preMom", "breakout", "dip", "rs", "htf", "tobo", "stopLoss", "target1", "rr", "secStrong", "ret60", "analyst"];
    for (const c of candidates) if (!st.ilkAL.m[c.sym]) st.ilkAL.m[c.sym] = { p: c.price, sig: Object.fromEntries(_PK.filter(k => c[k] != null).map(k => [k, c[k]])) };
    if (nearClose) { const L = cfg.limitIlk, lim0 = sym => { const r = st.ilkAL.m[sym]; if (!r) return null; const a = r.sig.atr > 0 ? r.sig.atr : r.p * 0.03; return +(r.p - (L.atr || 0) * a).toFixed(2); }, keep = [];
      const koy = (sym, lim, why) => { if (!st.pend[sym] && Object.keys(st.pend).length < 6) { st.pend[sym] = { lim, d: today, g: L.gun || 4, hint: why, sig: st.ilkAL.m[sym].sig }; if (!_test) opened.push(`🎯 ${sym} · ilk AL ${st.ilkAL.m[sym].p}₺, şimdi üstünde → limit ${lim}₺`); } };
      for (const c of candidates) { const lim = lim0(c.sym); if (lim == null || c.price <= lim) keep.push(c); else koy(c.sym, lim, "ilk AL"); }
      for (const sym of Object.keys(st.ilkAL.m)) if (!st.pos[sym] && !st.pend[sym] && !satSet.has(sym) && !signals.some(x => x.sym === sym && x.signal === "AL")) { const lim = lim0(sym), cur = scanMap[sym]?.price;
        if (cur != null && cur <= lim) fills.push({ ...st.ilkAL.m[sym].sig, price: cur, _fill: 1 }); else koy(sym, lim, "ilk AL (listeden düştü)"); }
      candidates = keep; } }
  if (cfg.entryClose && !nearClose) candidates = [];   /* deney: yeni giriş yalnız kapanışa yakın (simülatör eski davranışı) */
  if (cfg.maxExt) _atla("uzama", s => s.dip || !(s.m20 > 0) || (s.price / s.m20 - 1) * 100 <= cfg.maxExt);   /* deney UZAMA: MA20'den maxExt%'den uzak AL'e girme (dip muaf) */
  if (cfg.stAvoid) candidates = candidates.filter(s => s.ew !== "stDonus");   /* deney ST: Supertrend aşağı dönen hisseye AL yok */
  if (!_test) for (const m of kuralBildir(st, BAYR, _kapi)) await qMsg(st, "🚦 Canlı kural", m);
  if (!_test) for (const b of (BAYR.acik || []).filter(b => b.bayrak in LIVE_FLAGS)) if (!(st.flagSeen || []).includes(b.bayrak)) { st.flagSeen = [...(st.flagSeen || []), b.bayrak];   /* onaylı canlı bayrak: bir kez bildir */
    await qMsg(st, "🚦 Canlı kural", `🚦 CANLI KURAL AÇILDI: ${b.sen}${b.bayrak === "minRR" ? ` · Eagle Trader yalnız R:R ≥ ${b.deger} sinyale girer` : b.bayrak === "entryClose" ? " · Eagle Trader yeni pozisyonu yalnız 17:30 sonrası (kapanışa yakın) açar" : ""}\nBeklenti (12 ay simülatör): getiri ${b.beklenti?.getiri || "?"} · en büyük düşüş ${b.beklenti?.dd || "?"}\nGeri alma: ${b.geriAl?.n || 20} işlemde ort. R < ${b.geriAl?.avgR ?? "?"} → kapatılır`); }   /* Stockton 3:1 deneyi */
  if (cfg.slCool) { const lim = Date.parse(today) - cfg.slCool * 864e5; candidates = candidates.filter(s => !(st.trades || []).some(t => t.sym === s.sym && t.reason === "SL" && Date.parse(t.close) >= lim)); }   /* Tendler intikam kilidi: stoptan sonra N gün aynı hisse yok */   /* ABD #2: bölünme/bedelsiz boşluğu olan hisse aday değil */
  candidates = candidates
    .map(s => ({ ...s, _score: (cfg.sekPri && s.secStrong ? cfg.sekPri : 0) + (cfg.metaW ? metaP(cfg.metaW, s) * 100 : 0) + (cfg.rsiPri && !s.dip && s.rsi >= cfg.rsiPri ? 100 : 0) + (s._ek || []).filter(k => _ekC.has(k) && ETIKET[k].yon > 0).length * 10 + (cfg.scoreEr ? (s.er || 0) * 40 : (s.confidence || 0) + (cfg.noRrUp ? 0 : upside(s) * 0.6 + (s.rr || 0) * 3)) + (cfg.rsCap ? Math.max(-30, Math.min(30, s.rs || 0)) : (s.rs || 0)) * 0.8 + (s.secStrong ? 5 : 0) + (s.dip ? s.dip * 2.5 : 0) + (s.ret60 || 0) * 0.3 + (s.er || 0) * 8 + (s.preMom || 0) * 0.4 + (s.breakout || 0) * 15 }))   // güven+potansiyel+R:R+göreli güç+sektör+dip(backtest:en iyi kenar)
    .sort((a, b) => b._score - a._score);
  st.aday = st.aday || {}; st.aday[today] = candidates.slice(0, 5).map(c => [c.sym, Math.round(c._score)]);   // uzlastir: günün ilk 5 adayı (son tarama), 90 gün
  for (const d of Object.keys(st.aday).sort().slice(0, -90)) delete st.aday[d];
  if (fills.length) candidates = [...fills.filter(f => !disabled.has(setupOf(f))), ...candidates.filter(c => !fills.some(f => f.sym === c.sym))];
  for (const sig of candidates) {
    if (Object.keys(st.pos).length >= MAX_POS || !ddOK) break;
    const sec = sectorOf(sig.sym);                                       // SEKTÖR LİMİTİ: aynı sektörde en fazla 2 poz
    if (sec && Object.keys(st.pos).filter(s => sectorOf(s) === sec).length >= 2) continue;
    const _topS = candidates[0]?._score || 0, _maxC = Math.max(0, ...Object.values(st.pos).map(pp => corr(sig.rets20, pp.rets20)));
    if (_maxC > 0.8 && (sig._score || 0) < _topS * 0.85) continue;   // yüksek korelasyon + zayıf aday → atla (ikisi de güçlüyse ikisi de alınır)
    const conf = sig.confidence || 0, j = sig.price, up = upside(sig);
    // ATR-tabanlı stop (2×ATR) + 2R hedef; ATR yoksa %3 stop'a düş (volatiliteye duyarlı).
    if (cfg.waitHint && !sig._fill && !sig.dip && /BEKLE/.test(sig.hint || "")) {   // motorun "bekle" uyarısı → limit emir (dip kurulumu hariç)
      if (!st.pend[sig.sym] && Object.keys(st.pend).length < 6) { const a = sig.atr > 0 ? sig.atr : j * 0.03, K = ["sym", "signal", "confidence", "atr", "avgVol", "rets20", "er", "preMom", "breakout", "dip", "rs", "htf", "tobo", "stopLoss", "target1", "rr", "secStrong", "ret60", "analyst"];
        st.pend[sig.sym] = { lim: +(j - 0.5 * a).toFixed(2), d: today, hint: sig.hint, sig: Object.fromEntries(K.filter(k => sig[k] != null).map(k => [k, sig[k]])) };
        opened.push(`⏳ ${sig.sym} · motor "${sig.hint.toLowerCase()}" dedi → limit ${st.pend[sig.sym].lim}₺ (2-3 iş günü geçerli)`); }
      continue;
    }
    const cardSL = cfg.stopCard && sig.stopLoss > 0 && sig.stopLoss < j;   // kart stopu/hedefi (motor profili) — ölçüm deneyi
    let slDist = cardSL ? +(j - sig.stopLoss).toFixed(2) : (sig.atr && sig.atr > 0) ? +(2 * sig.atr).toFixed(2) : +(j * 0.03).toFixed(2);
    let sl = +(j - slDist).toFixed(2), tp = cardSL && sig.target1 > j ? +(+sig.target1).toFixed(2) : +(j + 2 * slDist).toFixed(2);
    // RİSK PARİTESİ: her işlem equity'nin sabit %'sini riske atar → lot = risk / stop-mesafesi
    const setup = setupOf(sig);
    const rm = cfg.kelly ? kellyCarpan(setup, mergeTrades(st.trades, st.pos), { tavan: cfg.kelly, baz: cfg.risk || 0.01 }) : cfg.rmR ? riskMultR(setup, st.trades, st.pos) : riskMult(setup, st, cfg.mergeStats, cfg.calPri?.[setup]);   /* 📐 cfg.kelly: kesirli Kelly deneyi KEL/KEL2 (tavan 1/2) */                                       // PORTFÖY YÖNETİCİSİ: beklentisi yüksek kuruluma çok, zayıfa az risk
    let Q = slDist > 0 ? Math.floor(equity * RISK_PCT * rm / slDist) : 0;
    if (Q * j > equity * MAXCOST) Q = Math.floor(equity * MAXCOST / j);   // tek-pozisyon tavanı
    if (Q * j > st.cash) Q = Math.floor(st.cash / j);                     // nakit sınırı
    if (sig.avgVol && Q > sig.avgVol * 0.05) Q = Math.floor(sig.avgVol * 0.05);  // LİKİDİTE: günlük hacmin en fazla %5'i
    /* 💰 FAİZ KAPISI (cfg.faizKapi, 2026-12-11 Gemini denetimi + kullanıcı "yapılabilirleri yap"; ABD "edge gate"): beklenen kazanç (kurulumun Bayes isabeti × R:R − kayıp) tutma süresinin nakit faizini geçmiyorsa girilmez · yalnız deney */
    if (cfg.faizKapi && Q > 0) { const s_ = setupStats(cfg.mergeStats ? mergeTrades(st.trades, st.pos) : st.trades)[setup], wr = s_ ? (s_.w + 4) / (s_.n + 8) : 0.5, rr = (tp - j) / slDist;
      if ((wr * rr - (1 - wr)) * Q * slDist <= Q * j * CASH_RATE / 365 * (cfg.faizKapi.gun || 7)) { if (!_test) st.atla = [...(st.atla || []), { sym: sig.sym, d: today, why: "faiz", e: j, s: sl, t: tp }].slice(-400); continue; } }
    if (Q > 0 && sl < j) {
      st.cash -= Q * j;
      st.pos[sig.sym] = { id: `${sig.sym}@${today}`, ver: VER, tag, risk0: Math.round(Q * slDist), lot: Q, entry: j, date: today, t0: Date.now(), sl, tp, peak: 0, setup, atr: (sig.atr && sig.atr > 0) ? sig.atr : null, rets20: sig.rets20, feat: { ek: sig._ek || [], er: sig.er, preMom: sig.preMom, breakout: sig.breakout, dip: sig.dip, conf: sig.confidence, rs: sig.rs, regime: bearRegime ? "D" : "N", breadth: mkt.breadth != null ? +mkt.breadth.toFixed(2) : null, gi: nearClose ? 0 : 1, orb: sig.orb, ttm: sig.ttm } };
      const costPct = Math.round(Q * j / equity * 100);
      const why = `setup ${setup}(×${rm})${sig.analyst ? " · analist " + sig.analyst : ""}${sig.rs != null ? " · RS " + sig.rs : ""} · R:R ${sig.rr || "?"}`;
      opened.push(`📈 ${sig.sym} · ${Q} lot @ ${j}₺ (%${costPct} · ${setup}) · puan ${conf} · pot %${up.toFixed(1)} · stop ${sl} · hedef ${tp}\n   ↳ ${why}`);
    }
  }
  /* 🕳 BOŞLUK DOLUMU (deney BD*, 2026-12-11 kullanıcı "Evet, ölç", #206): tools/vurkac.mjs'te kenar adayı → yükselen likit hisse −%esik…−%9,5 aşağı açılırsa AÇILIŞTA al, aynı gün kapanışta sat (hitBD) · mkt.gap = açılış adayları (simülatör verir; canlıda yok) · risk: 1 ATR'ye göre lot, stop 2 ATR · ana pozisyon sayısından ayrı en çok cfg.bosluk.max · VARSAYILAN KAPALI */
  if (cfg.bosluk && mkt.gap?.length && !atClose && ddOK && !disabled.has("bosluk")) { const B_ = cfg.bosluk; let nB = Object.values(st.pos).filter(p => p.setup === "bosluk").length;
    for (const g of mkt.gap.filter(g => g.gap <= -(B_.esik || 2)).sort((a, b) => a.gap - b.gap)) { if (nB >= (B_.max || 3)) break; if (st.pos[g.sym]) continue;
      const j = g.price, a = g.atr > 0 ? g.atr : j * 0.03; let Q = Math.floor(equity * RISK_PCT * (B_.risk || 1) / a);
      if (Q * j > equity * MAXCOST) Q = Math.floor(equity * MAXCOST / j); if (Q * j > st.cash) Q = Math.floor(st.cash / j); if (g.avgVol && Q > g.avgVol * 0.05) Q = Math.floor(g.avgVol * 0.05); if (Q <= 0) continue;
      st.cash -= Q * j; nB++; st.pos[g.sym] = { id: `${g.sym}@${today}b`, ver: VER, tag, risk0: Math.round(Q * a), lot: Q, entry: j, date: today, t0: Date.now(), sl: +(j - 2 * a).toFixed(2), tp: null, peak: 0, setup: "bosluk", atr: a, rets20: g.rets20 || [], feat: { gap: g.gap }, ...(B_.yalin ? { yalin: 1 } : {}) };
      opened.push(`🕳 ${g.sym} · boşluk %${g.gap} · ${Q} lot @ ${j}₺ · gün sonu çıkış`); } }
  // ⚡ KISA VADE AÇILIŞLARI (cfg.short; gün SONU, mkt.short): endeks dönüş günü dipten en çok toparlananlar + güçlü kapanış → en çok 3 'kisa' poz
  if (cfg.short && atClose && mkt.short && ddOK && !disabled.has("kisa")) {
    const K = mkt.short, seen = new Set(), vsrc = cfg.shortSrc === "vade"   // "vade": 5 yılda 3 günde ✓ kaynaklar (5. dalga, 52h zirve, 3. dalga)
      ? [...(K.ew || []).filter(r => r.k === "W5").map(r => ({ ...r, _k: "w5" })), ...(K.trend || []).filter(r => r.s52).map(r => ({ ...r, _k: "52h" })), ...(K.ew || []).filter(r => r.k === "W3").map(r => ({ ...r, _k: "w3" }))]
      : [...(K.rev ? K.top : []), ...(cfg.shortRevOnly ? [] : K.strong)];
    const list = vsrc.filter(r => !seen.has(r.sym) && seen.add(r.sym) && !st.pos[r.sym] && !(K.weakSet || new Set()).has(r.sym));
    let nK = Object.values(st.pos).filter(p => p.setup === "kisa").length;
    for (const r of list) {
      if (nK >= 3 || Object.keys(st.pos).length >= 8) break;
      const j = r.c, slDist = r.atr > 0 ? +(2 * r.atr).toFixed(2) : +(j * 0.03).toFixed(2), sl = +(j - slDist).toFixed(2), tp = +(j + 2 * slDist).toFixed(2);
      let Q = slDist > 0 ? Math.floor(equity * RISK_PCT * (cfg.rmR ? riskMultR("kisa", st.trades, st.pos) : riskMult("kisa", st, cfg.mergeStats)) / slDist) : 0;
      if (Q * j > equity * MAXCOST) Q = Math.floor(equity * MAXCOST / j);
      if (Q * j > st.cash) Q = Math.floor(st.cash / j);
      if (r.avgVol && Q > r.avgVol * 0.05) Q = Math.floor(r.avgVol * 0.05);
      if (Q <= 0 || sl >= j) continue;
      st.cash -= Q * j; nK++;
      st.pos[r.sym] = { id: `${r.sym}@${today}`, ver: VER, tag, risk0: Math.round(Q * slDist), lot: Q, entry: j, date: today, t0: Date.now(), sl, tp, peak: 0, setup: "kisa", atr: r.atr > 0 ? +r.atr.toFixed(4) : null, feat: { kisa: r._k || (K.rev && K.top.some(x => x.sym === r.sym) ? "donus" : "guclu"), dr: +(r.dr || 0).toFixed(2) } };
      opened.push(`⚡ ${r.sym} · ${Q} lot @ ${j}₺ (kısa vade · ${{ donus: "endeks dönüşü", w5: "Elliott 5. dalga", "52h": "52 hafta zirvesi", w3: "Elliott 3. dalga" }[st.pos[r.sym].feat.kisa] || "güçlü kapanış"}) · stop ${sl} · hedef ${tp} · en çok 3 iş günü`);
    }
  }
  // 📑 VİOP DEFTERİ (2026-12-01): güçlü AL (güven ≥80) alan pay vadeli hissede uzun vadeli kontrat. Risk işlem başına %0,5 (stop mesafesi × 100 pay),
  // teminat tek pozisyonda ≤ %15, toplam ≤ %30 sermaye, en çok 3 pozisyon; vadeli fiyat = spot × (1 + faiz × kalan gün) → faiz farkı (baz) maliyeti hesapta.
  // Kapanış: stop / hedef / SAT sinyali / vadeye ≤1 gün / zarar teminatın %50'si (teminat tamamlama yerine kapat). Hisse işlemlerinden ayrı defter.
  for (const [sym, f] of Object.entries(st.fpos)) { const S = scanMap[sym]?.price || f.last; if (!(S > 0)) continue; f.last = S; const fp = futPx(S, f.exp, _base), pnl = f.side * (fp - f.e) * f.n * f.mult, dt = daysTo(f.exp, _base);
    const why = S <= f.sl ? "Zarar Durdur" : S >= f.tp ? "Hedef" : satSet.has(sym) ? "SAT sinyali" : dt <= 1 ? "Vade sonu" : pnl <= -0.5 * f.margin ? "Teminatın %50'si kayıp" : null;
    if (why) { st.cash += f.margin + pnl; const pnlPct = +(pnl / f.margin * 100).toFixed(1); st.trades.unshift({ sym, fut: f.code, entry: f.e, exit: +fp.toFixed(2), lot: f.n * f.mult, pnl: Math.round(pnl), pnlPct, open: f.date, close: today, reason: why, setup: "viop" });
      closed.push(`📑 ${f.code} ${f.n} kontrat kapandı · ${why} · K/Z ${pnl >= 0 ? "+" : ""}${Math.round(pnl)}₺ (teminata göre %${pnlPct})`); delete st.fpos[sym]; } }
  if (ddOK && !bearRegime) { const fm = Object.values(st.fpos).reduce((a, f) => a + f.margin, 0);
    for (const sig of signals.filter(x => x.signal === "AL" && (x.confidence || 0) >= 80 && VIOPSET.has(x.sym) && !st.fpos[x.sym] && x.price > 0).sort((a, b) => (b.confidence || 0) - (a.confidence || 0))) {
      if (Object.keys(st.fpos).length >= 3) break; const S = sig.price, l = lv(sig), code = viopCodes(sig.sym, new Date(_base))[0], x = viopExp(code), m1 = marginOf(sig.sym, S, _base); if (!x || !m1 || !(l.stop < S)) continue;
      const n = Math.floor(equity * 0.005 / ((S - l.stop) * 100)), mg = +(n * m1).toFixed(2); if (n < 1 || mg > equity * 0.15 || fm + mg > equity * 0.30 || mg > st.cash * 0.5) continue;
      const fp = +futPx(S, x.exp, _base).toFixed(2); st.cash -= mg; st.fpos[sig.sym] = { sym: sig.sym, code, exp: x.exp, side: 1, n, mult: 100, e: fp, margin: mg, sl: l.stop, tp: l.tgt, date: today, last: S };
      opened.push(`📑 ${code} UZUN ${n} kontrat @ ~${fp} (dayanak ${S}) · teminat ${Math.round(mg).toLocaleString("tr-TR")}₺ (kontrat başı ${Math.round(m1).toLocaleString("tr-TR")}₺) · stop ${l.stop} · hedef ${l.tgt} · puan ${sig.confidence}`); } }
  } // seans (trading) bloğu sonu

  // Günlük equity logu (performans/analitik) — İŞLEM GÜNÜ başına 1 nokta. Seans dışı (hafta sonu elle çalıştırma) nokta
  // eklemez: eskiden Cumartesi/Pazar düz noktalar ekleniyordu → Sharpe/drawdown ve eq-MA20 risk kısıcısı sulanıyordu.
  const eqEnd = st.cash + Object.entries(st.pos).reduce((a, [s, p]) => a + p.lot * ((scanMap[s]?.price) || p.last || p.entry), 0) + futVal(st, _pf, _base);
  st.equityLog = st.equityLog || [];
  if (trading) {
    if (!st.equityLog.length || st.equityLog[st.equityLog.length - 1].d !== today) st.equityLog.push({ d: today, eq: Math.round(eqEnd), ex: eqEnd > 0 ? +(1 - st.cash / eqEnd).toFixed(3) : 0 });
    else { st.equityLog[st.equityLog.length - 1].eq = Math.round(eqEnd); st.equityLog[st.equityLog.length - 1].ex = eqEnd > 0 ? +(1 - st.cash / eqEnd).toFixed(3) : 0; }
  }
  st.equityLog = st.equityLog.slice(-260);
  st.trades = st.trades.slice(0, 300);
  // YENİ POZİSYON açıldıysa saatlik raporu BEKLEMEDEN hemen bildir (kapanış + saatlik özet aynen devam)
  if (opened.length) { try { await qMsg(_test ? null : st, "🆕 AI TRADER işlem", `🆕 AI TRADER — yeni işlem · ${fmtTime()}\n` + opened.join("\n")); } catch {} }
  // Aç/kapat'ları saatlik özete de biriktir (saat başı rapor olduğu gibi sürer)
  st.hourOpens = (st.hourOpens || []).concat(opened);
  st.hourCloses = (st.hourCloses || []).concat(closed);
  await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
  return st;
}

// ---------- Grok / Gemini (yalnız YORUM — alım/satım kararına GİRMEZ) ----------
const grokLine = (sym, g) => `🐦 Grok/X (${sym}): ${g.label} (${g.score >= 0 ? "+" : ""}${g.score})${g.posts != null ? ` · ${g.posts} X gönderisi okundu` : ""}\n${g.ozet}${g.uyari ? "\n⚠ " + g.uyari : ""}`;
// GÜNLÜK AI YORUM (günde 1). Grok sonucu ARTIK MESAJDA AYRI SATIR. Eskiden: (a) GEMINI anahtarı yoksa Grok hiç çağrılmıyordu,
// (b) Grok yalnız Gemini'nin girdisiydi → Gemini başarısızsa parası ödenen Grok sonucu çöpe gidiyordu, (c) hatalar hiç görünmüyordu.
// Dönüş: Telegram mesaj metni | null.
async function aiDaily(st, signals, bearRegime) {
  if (!(geminiEnabled() || grokEnabled()) || st.lastLlmDay === st.dayKey) return null;
  st.lastLlmDay = st.dayKey;   // başarısız olsa da bugün tekrar deneme (Grok+Gemini en fazla 1/gün)
  const top = signals.filter(s => s.signal === "AL").slice(0, 5);
  let g = null, gLine = "";
  if (grokEnabled() && top[0]) {
    g = await grokXSentiment(top[0].sym);
    gLine = g ? grokLine(top[0].sym, g) : `🐦 Grok/X (${top[0].sym}): alınamadı — ${grokLastError() || "bilinmeyen hata"} (/aitest ile kontrol et)`;
  }
  let advice = null;
  if (geminiEnabled()) {
    const ctx = `Borsa İstanbul AI TRADER günlük durum. Kısa (en çok 5 cümle), Türkçe, nesnel yorum yap: öne çıkanlar, riskler, rejim.\n`
      + `Rejim: ${bearRegime ? "DÜŞÜŞ (savunma)" : "NORMAL"}.\n`
      + `Açık pozisyonlar: ${Object.entries(st.pos).map(([s, p]) => `${s} ${p.lot}@${p.entry}`).join(", ") || "yok"}.\n`
      + `En güçlü AL adayları: ${top.map(s => `${s.sym}(puan ${s.confidence}/100, R:R ${s.rr || "?"}${s.analyst ? ", analist " + s.analyst : ""})`).join(", ") || "yok"}.\n`
      + `Kurulum performansı: ${Object.entries(setupStats(st.trades)).map(([k, v]) => `${k} ${v.w}/${v.n}`).join(", ") || "veri yok"}.`
      + (g ? `\nX (Twitter) duyarlılığı — Grok, ${top[0].sym}: ${g.label} (${g.score}) — ${g.ozet}${g.uyari ? " · uyarı: " + g.uyari : ""}` : "");
    advice = await geminiAdvise(ctx);
  }
  const parts = [];
  if (advice) parts.push(advice); else if (geminiEnabled()) parts.push("Gemini yorumu alınamadı (/aitest ile kontrol et).");
  if (gLine) parts.push(gLine);
  if (!advice && !gLine) return null;   // Gemini kapalı/başarısız + Grok çağrılmadı (AL adayı yok) → mesaj yok
  const tag = [advice && "Gemini", g && "Grok"].filter(Boolean).join("+");
  return `🦾 GÜNLÜK AI YORUM${tag ? ` (${tag})` : ""}\n` + parts.join("\n\n") + "\n\n⚠ Yalnız yorum — AI TRADER kararlarına girmez.";
}

// ---------- Telegram komutları (/durum /pozisyonlar) ----------
function buildStatus(st) {
  const priceOf = p => p.last || p.entry;
  const eq = st.cash + Object.entries(st.pos).reduce((a, [, p]) => a + p.lot * priceOf(p), 0);
  const portRet = (eq - st.start) / st.start * 100;
  const lines = Object.entries(st.pos).map(([s, p]) => {
    const cur = priceOf(p), pr = (cur - p.entry) / p.entry * 100;
    return `• ${s} ${p.lot} lot · ${p.entry}₺→${cur}₺ · K/Z ${pr >= 0 ? "+" : ""}${pr.toFixed(1)}%`;
  });
  let m = `📊 AI TRADER — DURUM (anlık)\n${fmtTime()}\n`;
  m += `\n💼 Değer: ${Math.round(eq).toLocaleString("tr-TR")}₺ · Nakit: ${Math.round(st.cash).toLocaleString("tr-TR")}₺`;
  m += `\n📈 Toplam getiri: ${portRet >= 0 ? "+" : ""}${portRet.toFixed(2)}%`;
  m += `\n\n📌 Açık pozisyonlar (${lines.length}/5):\n` + (lines.join("\n") || "yok");
  const io = istekOzet(); if (io) m += `\n\n${istekSatir(io)}`;
  return m;
}
// 📋 İSTEK UYUMU CANLIDA (2026-12-08, ABD'den): istek defteri (repo .claude/istek/defter.jsonl) → /durum + site sağlık kartı. ✅ yalnız kullanıcının "#N tamam" mesajıyla.
export function istekOzet(txt) { try { const L = (txt ?? _rfs(new URL("../.claude/istek/defter.jsonl", import.meta.url), "utf8")).trim().split("\n").filter(Boolean).map(l => JSON.parse(l)), c = k => L.filter(x => (x.durum === "tamam" ? "teslim" : x.durum) === k).length;
  return { onay: c("onay"), teslim: c("teslim"), acik: c("acik") }; } catch { return null; } }
// 📲 TELEGRAM'DAN ONAY (2026-12-08, ABD önerisi 6): kullanıcının kendi sohbetinden "#N tamam" → st.istekOnay; yerelde istek.mjs onay-tg deftere işler (teslimden sonra olan)
import { onayMesaji } from "../tools/istek-lib.mjs";
import { nakitKarsi, nakitLine } from "./nakit.mjs";
import { z52Olcu, z52Tick } from "./zirve52.mjs";
import { hmmSon } from "./qt.mjs";   /* 📐 XU100 HMM çalkantı olasılığı (deney HMK/HMD, #242) */
import { xuPanik, swingAlan, swingCikis } from "./swing.mjs";   /* 🌊 kademeli çıkış + XU100 panik (yalnız cfg bayrağıyla) */
export function istekTgOnay(st, raw, unix) { const ids = [...new Set([...String(raw || "").matchAll(/#(\d{1,4})\b/g)].map(m => +m[1]))].filter(n => onayMesaji(raw, n)); if (!ids.length || !st) return [];
  const t = new Date((unix || Date.now() / 1e3) * 1e3).toISOString(); st.istekOnay = [...(st.istekOnay || []), ...ids.map(id => ({ id, t, m: String(raw).slice(0, 120) }))].slice(-200); return ids; }
export const istekSatir = io => `📋 İstekler: ✅ ${io.onay} onaylı · 🟡 ${io.teslim} onayını bekliyor · ⏳ ${io.acik} yapılıyor`;
async function handleCommands(st, ctx = {}) {   // ctx: { signals, bearRegime } (o anki tarama)
  if (!TG_TOKEN || !TG_CHAT || !st) return;
  let updates = [];
  try {
    const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getUpdates?offset=${st.tgOffset || 0}&timeout=0`, { signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    updates = j.result || [];
  } catch { return; }
  if (!updates.length) return;
  let off = st.tgOffset || 0, replied = 0;
  _tgKomut = true; try {   /* 🔕 komut yanıtları her zaman Telegram'a */
  for (const u of updates) {
    off = u.update_id + 1;
    const raw = (u.message?.text || "").trim();
    const txt = (raw.toLowerCase().split(/\s+/)[0] || "").split("@")[0];   // yalnız komut kelimesi: "/karne 7", "/tara@EagleBot" de tanınır
    if (String(u.message?.chat?.id) !== String(TG_CHAT)) continue;
    { const on = istekTgOnay(st, raw, u.message?.date); if (on.length) { await sendTG(`✅ Onay kaydedildi: ${on.map(n => "#" + n).join(" ")}\nİstek defterine bilgisayarda işlenir (node tools/istek.mjs onay-tg).`); replied++; await sleep(300); continue; } }
    if (txt === "/durum" || txt === "/pozisyonlar") {
      await sendTG(buildStatus(st)); replied++; await sleep(300);
    } else if (txt === "/start") {
      await sendTG(buildStatus(st) + "\n\n" + HELP); replied++; await sleep(300);
    } else if (txt === "/performans" || txt === "/perf") {
      await sendTG(perfReport(st, await ideasLoad().catch(() => null))); replied++; await sleep(300);
    } else if (txt === "/aitest") {
      await sendTG("🔧 AI anahtarları test ediliyor…");
      const d = await llmDiag();
      await sendTG(`🔧 AI TEST\n• Gemini (${d.geminiModel}): ${d.gemini}\n• Grok (${d.grokModel}): ${d.grok}`); replied++; await sleep(300);
    } else if (txt === "/komutlar" || txt === "/help" || txt === "/yardim" || txt === "/yardım") {
      await sendTG(HELP); replied++; await sleep(300);
    } else if (txt === "/start" && /^\/start\s+fav_/i.test(raw)) {   // uygulamadaki tek dokunuş: t.me/<bot>?start=fav_THYAO_ASELS…
      const L = raw.split(/\s+/)[1].slice(4).toUpperCase().split("_").filter(x => ALLSYMS.includes(x)); st.favs = [...new Set(L)].slice(0, 20);
      await sendTG(st.favs.length ? `⭐ ${st.favs.length} favori takip uyarılarına eklendi: ${st.favs.join(", ")}` : "⭐ Favori bulunamadı."); replied++; await sleep(300);
    } else if (txt === "/lig") {
      const b = await ideasLoad(), V = b ? srcVerdict(b) : []; await sendTG(V.length ? "🏆 STRATEJİ LİGİ (son 90 gün, ort. R · %90 GA)\n" + V.map((x, i) => `${i + 1}. ${x.k.replace(/^(KV|EW):/, "")}: ${x.n} sonuç · R ${x.m} [${x.lo}…${x.hi}] → ${x.v}`).join("\n") : "🏆 Strateji ligi: karnede henüz sonuçlanmış fikir yok."); replied++; await sleep(300);
    } else if (txt === "/favoriler" || txt === "/favori") {   // uygulama ⭐ favorileri → takip uyarıları (uygulama: Favoriler → "Bota aktar")
      const L = raw.toUpperCase().split(/[\s,]+/).slice(1).map(x => x.replace(/[^A-Z0-9]/g, "")).filter(x => /^[A-Z][A-Z0-9]{2,5}$/.test(x) && ALLSYMS.includes(x));
      if (/^\/FAVORI(LER)?\s+SIL/i.test(raw)) { st.favs = []; await sendTG("⭐ Favoriler bottan silindi (takip listesi yalnız varsayılan)."); }
      else if (L.length) { st.favs = [...new Set(L)].slice(0, 20); await sendTG(`⭐ ${st.favs.length} favori takip uyarılarına eklendi: ${st.favs.join(", ")}\nSeansta sinyal değişince / tetik gelince bildirilir. Silmek: /favoriler sil`); }
      else await sendTG(`Kullanım: uygulamada Favoriler → "Bota aktar" (ya da /favoriler THYAO ASELS …)${st.favs?.length ? "\nŞu an: " + st.favs.join(", ") : ""}`);
      replied++; await sleep(300);
    } else if (txt === "/faiz") {
      const v = +String(raw.split(/\s+/)[1] || "").replace(",", ".").replace("%", ""); if (v > 0 && v < 200) { st.rf = v; await sendTG(`🏦 TL faizi %${v} kaydedildi (varant teorik değeri, hesaplayıcılar, vadeli baz notu).`); } else await sendTG(`Kullanım: /faiz 38  (yıllık %, TCMB politika faizi)${st.rf ? " · şu an %" + st.rf : " · henüz girilmedi"}`); replied++; await sleep(300);
    } else if (txt === "/vadeli") {   // /vadeli ekle F_THYAO1226 uzun 315 2 [çarpan] · /vadeli sil KOD · /vadeli
      const a = raw.trim().split(/\s+/).slice(1); st.fut = st.fut || {};
      if (/^ekle$/i.test(a[0] || "")) { const c = (a[1] || "").toUpperCase(), x = viopExp(c), side = /^(k|kisa|kısa|short|sat)/i.test(a[2] || "") ? -1 : 1, e = +String(a[3] || "").replace(",", "."), n = Math.max(1, +a[4] || 1), mult = +a[5] || (x?.sym === "XU030" ? 10 : 100);
        if (!x || !(e > 0)) await sendTG("Kullanım: /vadeli ekle F_THYAO1226 uzun 315 2  (yön: uzun|kısa · fiyat · adet · isteğe bağlı çarpan; varsayılan pay 100, endeks 10 — aracı kurumundaki sözleşme büyüklüğüyle kontrol et)");
        else { st.fut[c] = { sym: x.sym, side, e, n, mult, exp: x.exp, d: istDayOf(Date.now()) }; await sendTG(`📑 ${c} kaydedildi: ${side > 0 ? "uzun" : "kısa"} ${n} kontrat @ ${e} · çarpan ${mult} · vade ${x.exp}. Seansta 5 dk'da bir izlenir (dayanak −%5 / +%10, vadeye ≤3 gün, bilanço haftası).`); } }
      else if (/^sil$/i.test(a[0] || "")) { const c = (a[1] || "").toUpperCase(); if (st.fut[c]) { delete st.fut[c]; await sendTG(`📑 ${c} silindi.`); } else await sendTG("Kullanım: /vadeli sil KOD"); }
      else { const sy = Object.values(st.fut).map(f => f.sym), P = sy.length ? Object.fromEntries(Object.entries(await fetchSpark(sy).catch(() => ({}))).map(([k, v]) => [k, v.p])) : {}, L = posEval({ ...st, war: {} }, P);
        await sendTG(L.length ? `📑 VADELİ POZİSYONLAR · ${fmtTime()}\n` + L.map(x => x.line).join("\n") + "\n\nDeğer dayanak hisse fiyatından (vadeli ≈ spot + baz)." : "Vadeli pozisyon yok. Eklemek: /vadeli ekle F_THYAO1226 uzun 315 2"); }
      replied++; await sleep(300);
    } else if (txt === "/varant") {   // /varant ekle KOD DAYANAK alim|satim KULLANIM GG.AA.YYYY ORAN FİYAT [ADET] · /varant sil KOD · /varant
      const a = raw.trim().split(/\s+/).slice(1); st.war = st.war || {};
      if (/^ekle$/i.test(a[0] || "")) { const k = (a[1] || "").toUpperCase(), sym = (a[2] || "").toUpperCase(), call = !/^s/i.test(a[3] || ""), K = +String(a[4] || "").replace(",", "."), dm = String(a[5] || "").match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/), ratio = +String(a[6] || "").replace(",", "."), e = +String(a[7] || "").replace(",", "."), n = +a[8] || 0;
        if (!k || !sym || !(K > 0) || !dm || !(ratio > 0) || !(e > 0)) await sendTG("Kullanım: /varant ekle KOD DAYANAK alim|satim KULLANIM GG.AA.YYYY ORAN FİYAT [ADET]\nörn. /varant ekle THYAOV ThYAO alim 330 26.03.2027 0,1 1,25 1000");
        else { const d = await fetchDaily(sym).catch(() => []), v = hvNow(d); if (!v) await sendTG(`${sym} verisi alınamadı.`);
          else { st.war[k] = { sym, call, K, exp: `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`, ratio, e, n, v: +v.toFixed(3), d: istDayOf(Date.now()) }; const L = posEval({ ...st, fut: {}, war: { [k]: st.war[k] } }, { [sym]: d.at(-1).close });
            await sendTG(`🎟 ${k} kaydedildi.\n` + (L[0]?.line || "") + `\nOynaklık (20 g) %${(v * 100).toFixed(1)} · seansta 5 dk'da bir izlenir (+%50 / +%100 / −%50, vadeye ≤3 gün, bilanço haftası).`); } } }
      else if (/^sil$/i.test(a[0] || "")) { const k = (a[1] || "").toUpperCase(); if (st.war[k]) { delete st.war[k]; await sendTG(`🎟 ${k} silindi.`); } else await sendTG("Kullanım: /varant sil KOD"); }
      else { const sy = [...new Set(Object.values(st.war).map(w => w.sym))], P = sy.length ? Object.fromEntries(Object.entries(await fetchSpark(sy).catch(() => ({}))).map(([k, v]) => [k, v.p])) : {}, L = posEval({ ...st, fut: {} }, P);
        await sendTG(L.length ? `🎟 VARANTLAR · ${fmtTime()}\n` + L.map(x => x.line).join("\n") + "\n\nTeorik değer (Black-Scholes, dayanağın geçmiş oynaklığı); piyasa fiyatı ihraççı kotasyonuna göre farklı olabilir." : "Varant yok. Eklemek: /varant ekle KOD DAYANAK alim KULLANIM GG.AA.YYYY ORAN FİYAT"); }
      replied++; await sleep(300);
    } else if (txt === "/viop") {
      const a = await assetSig("XU030"), xi = xiCore(await fetchRange("XU030", "5m", "5d").catch(() => [])); await sendTG(`📈 VİOP · ${fmtTime()}\n` + (xi ? xiLine(xi, st.xiS?.rows) + "\n" : "") + (a ? assetLine(a) + `\nEndeks kontratı: ${viopCode("XU030")}${a.dir !== "NÖTR" && !a.stale ? ` → ${a.dir === "AL" ? "yükseliş: alış (uzun)" : "düşüş: satış (kısa)"}` : ""}` : "XU030 verisi alınamadı.") + `\n\n📑 Pay vadeli (Borsa İstanbul listesi) · aktif vadeler ${viopCodes("THYAO").map(x => x.slice(-4)).join(" · ")} · endeks ${viopCodes("XU030").map(x => x.slice(-4)).join(" · ")}\n${[...VIOPSET].join(", ")}\nKaldıraçlı · günlük teminat riski · motor endekste ayrıca ölçülmedi.`); replied++; await sleep(300);
    } else if (txt === "/metaller" || txt === "/altin" || txt === "/altın") {
      const L = []; for (const k of ["XAU", "XAG", "XPD"]) { const a = await assetSig(k); if (a) L.push(assetLine(a) + (await yahooHeadlines(k, 2)).map(h => `\n   📰 ${h.t}`).join("")); }
      await sendTG(`🥇 DEĞERLİ METALLER · ${fmtTime()} (ons, USD · teknik motor + Yahoo başlıkları)\n` + (L.join("\n") || "Veri alınamadı.")); replied++; await sleep(300);
    } else if (txt === "/karnem") {
      await sendTG(myKarne(st, await ideasLoad())); replied++; await sleep(300);
    } else if (txt === "/haftaozet" || txt === "/haftaözet") {
      await sendTG(weekReport(st, await ideasLoad())); replied++; await sleep(300);
    } else if (txt === "/karne") {
      const b = await ideasLoad(); await sendTG(b ? karneText(b, 30) + "\n\n" + karneText(b, 7) : "Karne okunamadı."); replied++; await sleep(300);
    } else if (txt === "/tara") {
      await sendTG(buildScanMsg(ctx.signals || [], 0, null, true)); replied++; await sleep(300);
    } else if (txt === "/alarm" || txt === "/alarmlar") {   // /alarm THYAO 320 · /alarm sil THYAO · /alarm (liste)
      const a = raw.trim().split(/\s+/).slice(1); st.alarms = st.alarms || {};
      if (a[0] && /^sil$/i.test(a[0])) { const sy = (a[1] || "").toUpperCase(); if (sy && st.alarms[sy]) { delete st.alarms[sy]; await sendTG(`🔕 ${sy} alarmları silindi.`); } else await sendTG("Kullanım: /alarm sil SEMBOL"); }
      else if (a[0] && a[1]) { const sy = a[0].toUpperCase().replace(/\.IS$/, ""), px = +String(a[1]).replace(",", ".");
        const cur = (await fetchSpark([sy]).catch(() => ({})))[sy]?.p;
        if (!(px > 0) || !(cur > 0)) await sendTG(`Alarm kurulamadı: ${!(px > 0) ? "fiyat geçersiz" : sy + " fiyatı alınamadı (sembolü kontrol et)"}.`);
        else { (st.alarms[sy] = st.alarms[sy] || []).push({ px, up: px > cur, d: new Date().toISOString().slice(0, 10) }); st.alarms[sy] = st.alarms[sy].slice(-5);
          await sendTG(`🔔 Alarm kuruldu: ${sy} ${px > cur ? "≥" : "≤"} ${px}₺ (şimdi ${cur}₺). Seansta 5 dk'da bir kontrol edilir; tetiklenince Telegram + telefon bildirimi, sonra silinir.`); } }
      else { const L = Object.entries(st.alarms).flatMap(([sy, arr]) => arr.map(x => `• ${sy} ${x.up ? "≥" : "≤"} ${x.px}₺`)); await sendTG(L.length ? "🔔 ALARMLAR\n" + L.join("\n") + "\n\nSilmek: /alarm sil SEMBOL" : "Alarm yok. Kurmak: /alarm THYAO 320"); }
      replied++; await sleep(300);
    } else if (txt === "/ekle") {
      const [, sy, pr, lt] = raw.split(/\s+/), sym = (sy || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), e = parseFloat(String(pr || "").replace(",", ".")), lot = lt ? parseInt(lt, 10) : null;
      if (!sym || !(e > 0)) await sendTG("Kullanım: /ekle SEMBOL FİYAT [LOT]  (örn. /ekle THYAO 314 100)");
      else { st.my = st.my || {}; st.my[sym] = { e, lot: lot > 0 ? lot : null, d: istDayOf(Date.now()) }; await sendTG(`💼 ${sym} portföyüne eklendi @${e}₺${lot > 0 ? ` · ${lot} lot` : ""}. Çıkış uyarıları seansta anında, özeti gün sonunda gelir.\n\n` + await myMsg(st, ctx.signals || [])); }
      replied++; await sleep(300);
    } else if (txt === "/cikar" || txt === "/çıkar" || txt === "/çikar") {
      const sym = (raw.split(/\s+/)[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!sym || !st.my?.[sym]) await sendTG(`Kullanım: /cikar SEMBOL${st.my && Object.keys(st.my).length ? ` · portföyde: ${Object.keys(st.my).join(", ")}` : " · portföy boş"}`);
      else { const m = st.my[sym], gx = +String(raw.split(/\s+/)[2] || "").replace(",", "."), x = gx > 0 ? gx : (await fetchSpark([sym]).catch(() => ({})))[sym]?.p;
        if (m.e > 0 && x > 0) { const r = +((x / m.e - 1) * 100).toFixed(2); st.myLog = [...(st.myLog || []), { sym, e: m.e, x, d0: m.d || "", d1: new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), r }].slice(-300);
          await sendTG(`💼 ${sym} portföyünden çıkarıldı · giriş ${m.e}₺ → çıkış ${x}₺ (${pct(r)})${gx > 0 ? "" : " [çıkış = son fiyat; kendi fiyatın için: /cikar " + sym + " FİYAT]"} · /karnem'e işlendi.`); }
        else await sendTG(`💼 ${sym} portföyünden çıkarıldı${m.e > 0 ? " (çıkış fiyatı alınamadı → karneme işlenmedi)" : ""}.`);
        delete st.my[sym]; }
      replied++; await sleep(300);
    } else if (txt === "/portfoyum" || txt === "/portföyüm" || txt === "/portfoy") {
      await sendTG(await myMsg(st, ctx.signals || [])); replied++; await sleep(300);
    } else if (txt === "/push" || txt === "/bildirim") {   // ABD tarafıyla aynı ad: /bildirim
      const arg = raw.slice(raw.indexOf(" ") + 1).trim();
      if (/^(sil|kapat)$/i.test(arg)) { st.push = []; await sendTG("📲 Telefon bildirimleri kapatıldı (tüm cihazlar)."); }
      else if (!vapidKeys()) await sendTG("📲 Telefon bildirimi için GitHub Secret 'VAPID_PRIVATE' eksik. Eklenince tekrar dene.");
      else { const sub = parseSub(arg);
        if (!sub) await sendTG("📲 Abonelik kodu okunamadı. Uygulamada 📬 → '🔔 Bildirim ayarları' → 'Telefon bildirimlerini aç' düğmesine bas, kopyalanan metni (/bildirim …) olduğu gibi buraya yapıştır.");
        else { st.push = [...(st.push || []).filter(x => x.endpoint !== sub.endpoint), sub].slice(-5); const r = await sendPush(sub, { title: "✅ EAGLE EYE bildirimleri açık", body: "Yeni AL, portföy uyarısı ve gün sonu özeti bu telefona da gelecek.", tag: "test", url: "./" });
          await sendTG(r === "ok" ? `📲 Telefon bildirimleri açıldı (${st.push.length} cihaz). Telefona deneme bildirimi gönderildi.` : "📲 Abonelik kaydedildi ama deneme bildirimi gönderilemedi — uygulamayı ana ekrandan açıp tekrar dene."); } }
      replied++; await sleep(300);
    } else if (txt === "/temalar" || txt === "/tema") {
      await sendTG(themesMsg(await shortTermC())); replied++; await sleep(300);
    } else if (txt === "/piyasa") {
      const k = await shortTermC(); await sendTG(`📊 PİYASA · ${fmtTime()}\n\n` + (moversLine(k) || "Veri alınamadı.") + "\n\n" + (themeLine(k) || "")); replied++; await sleep(300);
    } else if (txt === "/takvim") {
      const C = await calendarBuild(st); await sendTG(`📅 TAKVİM (30 gün) · ${fmtTime()}\n` + (C.length ? C.map(e => `${e.d.slice(8, 10)}.${e.d.slice(5, 7)} ${e.c === "US" ? "🇺🇸" : "🇹🇷"} ${e.t}${e.prev != null && e.prev !== "" ? ` (önceki ${e.prev})` : ""}`).join("\n") : "Kayıt yok.")); replied++; await sleep(300);
    } else if (txt === "/model") {
      await sendTG(await modelStatus(st)); replied++; await sleep(300);
    } else if (txt === "/takip") {
      await sendTG(await watchMsg(ctx.signals || [], !!ctx.bearRegime, st)); replied++; await sleep(300);
    } else if (txt === "/endeks") {   // ABD (2026-12-07): XU100 + XU030 tek mesaj · yön, ortalamalar, rejim
      const L = [];
      for (const x of ["XU100", "XU030"]) { const d = (await fetchDaily(x).catch(() => [])).filter(b => b.close > 0), c = d.map(b => b.close), n = c.length; if (n < 22) { L.push(`${x}: veri yok`); continue; }
        const ma = k => n >= k ? c.slice(-k).reduce((a, b) => a + b, 0) / k : null, m50 = ma(50), m200 = ma(200), v = c[n - 1], ch = k => (v / c[n - 1 - k] - 1) * 100;
        L.push(`🏛 ${x} ${v.toLocaleString("tr-TR", { maximumFractionDigits: 0 })}\ngün ${pct(ch(1))} · hafta ${pct(ch(5))} · ay ${pct(ch(21))}\nMA50 ${m50 ? pct((v / m50 - 1) * 100) : "–"} · MA200 ${m200 ? pct((v / m200 - 1) * 100) : "–"} · ${m200 ? (v < m200 ? "🐻 düşüş rejimi" : "yükseliş rejimi") : ""}`); }
      await sendTG(`📈 ENDEKSLER · ${fmtTime()}\n\n` + L.join("\n\n"));
    } else if (txt.startsWith("/kural")) {   // 🏷 etiket kuralları: /kural · /kural KOD kapat|ac
      const [, kod, ne] = raw.split(/\s+/), K = etiketKarne(st.trades, st.pos); st.ruleOn = st.ruleOn || [];
      const _bk = bayrakKomut(st, BAYR, kod, ne); if (_bk) await sendTG(_bk);   /* 🚦 canlı bayrak kuralları (bot/kural.mjs) */
      if (kod && ETIKET[kod] && /^(kapat|ac|aç)$/i.test(ne || "")) { st.ruleOn = /^kapat$/i.test(ne) ? st.ruleOn.filter(x => x !== kod) : [...new Set([...st.ruleOn, kod])]; }
      await sendTG(`🏷 ETİKET KURALLARI · ${fmtTime()}
` + Object.entries(K).map(([k, v]) => karneSatir(k, v, st.ruleOn)).join("\n") + `\n\nKanıtlanan kural sana sorulur, ONAYINLA açılır: /kural KOD ac · kapatmak: /kural KOD kapat\n\n` + kuralListe(st, BAYR, _kapi));
      replied++; await sleep(300);
    } else if (txt.startsWith("/hisse")) {
      const sym = (raw.split(/\s+/)[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!sym) await sendTG("Kullanım: /hisse SEMBOL  (örn. /hisse THYAO)");
      else { const x = await ideaFor(sym, ctx.signals || [], !!ctx.bearRegime, st), mc = await mcpStock(sym, x.c).catch(() => ""); await sendTG(`🔎 HİSSE ÖNERİSİ · ${fmtTime()}\n\n${x.text}${(() => { const g = (ctx.signals || []).find(z => z.sym === sym); return g && g.pv ? `\n   pivot ${g.pv.p} · direnç ${g.pv.r1} · destek ${g.pv.s1}${g.ca ? " · ⚠ son günlerde %30+ sıçrama: bölünme/bedelsiz olabilir, sinyale temkinli bak" : ""}${g.ew ? "\n   🚨 Supertrend bugün aşağı döndü (Eylül 2026 çöküşünde en çok düşenleri önden ayıran işaret)" : ""}` : ""; })()}${mc ? "\n   " + mc : ""}\n\nKural: yalnız botun kalite filtrelerini geçen sinyal AL/SAT; diğerleri BEKLE + tetik seviyesi.\n⚠ Yatırım tavsiyesi değildir.`); }
      replied++; await sleep(300);
    } else if (txt.startsWith("/yorum")) {
      // Grok + X (Twitter) duyarlılığı — istek üzerine: /yorum ASELS
      const sym = (raw.split(/\s+/)[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!sym) await sendTG("Kullanım: /yorum SEMBOL  (örn. /yorum ASELS)");
      else if (!grokEnabled()) await sendTG(`🐦 ${sym}: Grok/X yorumu için XAI_API_KEY secret'ı gerekli.`);
      else {
        await sendTG(`🐦 ${sym} için X gönderileri Grok ile inceleniyor…`);
        const g = await grokXSentiment(sym);
        if (!g) await sendTG(`🐦 ${sym}: Grok/X yorumu alınamadı — ${grokLastError() || "geçici sorun"}`);
        else await sendTG(grokLine(sym, g));
      }
      replied++; await sleep(300);
    } else if (txt.startsWith("/")) {   // bilinmeyen komut → sessiz kalma, yardımı gönder
      await sendTG(`❓ "${raw.split(/\s+/)[0]}" komutunu tanımıyorum.\n\n` + HELP); replied++; await sleep(300);
    }
  }
  } finally { _tgKomut = false; }
  st.tgOffset = off; if (replied) hMark(st, "cmd");
  await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
  if (replied) console.log(`${replied} Telegram komutu yanıtlandı.`);
}

// PİYASA BAĞLAMI — main() ve portföy simülatörü AYNI kodu kullanır: rejim (XU100 < MA200 → savunma), genişlik (AL oranı),
// piyasa vol ölçeği, göreli güç (RS vs XU100 60g) + zayıf-RS AL elemesi (dip hariç), sektör gücü. Sinyaller yerinde
// zenginleşir (rs, secStrong); filtrelenmiş dizi döner.
// 🚨 Piyasa geneli erken uyarı satırı: dedektörün bugün tetiklendiği hisse oranı ≥ 2 × 2 yıllık ortalama (bot/erken-uyari.json). Yalnız ölçümde isabeti ≥%65 olanlar:
// dağıtım günleri (▼ isabet %75, 20 gün XTUMY −%13,5) · Supertrend yukarı dönüşü (▲ %65, +%3,5). Yeni mesaj DEĞİL: rapordaki rejim satırına eklenir (bildirim-politikasi).
function ewAktif(k) { const p = EWJ.piyasa?.[k]; return EWC.n >= 100 && !!p && piyasaAlarm((EWC.k[k] || 0) / EWC.n * 100, p.ort); }   // 🏷 etiket bağlamı (dağıtım alarmı bugün açık mı)
function ewLine() { if (EWC.n < 100) return ""; const A = [];
  for (const [k, p] of Object.entries(EWJ.piyasa || {})) { if (p.isabet < 65 || p.alarm < 5 || p.yon * p.ileri20 < 2) continue;   /* isabet ≥%65 VE 20 gün sonucu doğru yönde ≥2 puan (bugün: dağıtım, Supertrend yukarı) */ const pay = (EWC.k[k] || 0) / EWC.n * 100; if (piyasaAlarm(pay, p.ort)) A.push(`${p.yon < 0 ? "▼" : "▲"} ${p.ad.split(" (")[0].toLowerCase()} %${pay.toFixed(0)} (olağan %${p.ort.toFixed(0)}; geçmişte 20 günde ${p.yon < 0 ? "düşüş" : "yükseliş"} %${p.isabet})`); }
  return A.length ? `\n🚨 Erken uyarı (piyasa geneli): ${A.join(" · ")}` : ""; }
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
const WATCH = (process.env.WATCH || "AKSEN,ALARK,ASELS,ASTOR,EUPWR,KCHOL,PGSUS,THYAO,TRMET,TUPRS,XBANK,YEOTK").split(",").map(s => s.trim().toUpperCase()).filter(Boolean).sort();   // alfabetik; XBANK = bankacılık endeksi
let _wCache = null;   // bir çalışmada tek hesap (uyarı + rapor aynı veriyi kullanır)
// TEK HİSSE trade önerisi (takip listesi + /hisse komutu). Kural botun kendisi: kalite filtreli canlı sinyal AL/SAT, değilse BEKLE + tetik.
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
async function watchEval(signals, bearRegime, st) {
  if (_wCache) return _wCache;
  const out = []; for (const sym of [...new Set([...WATCH, ...(st?.favs || [])])].slice(0, 30)) out.push(await ideaFor(sym, signals, bearRegime, st));   // takip + uygulama favorileri (/favoriler)
  return (_wCache = out);
}
async function watchMsg(signals, bearRegime, st) {
  const w = await watchEval(signals, bearRegime, st);
  return `🎯 TAKİP LİSTESİ · ${fmtTime()}\n\n` + w.map(x => x.text).join("\n\n") + "\n\n⚠ Yatırım tavsiyesi değildir.";
}
// TETİK UYARISI: tetik seviyesi ALTINDAN ÜSTÜNE geçince (önceki taramada altındaydı) anında; hisse başına günde 1.
async function watchAlerts(signals, bearRegime, st) {
  const d = new Date().toISOString().slice(0, 10), w = await watchEval(signals, bearRegime, st);
  if (!st.watchHit || st.watchHit.d !== d) st.watchHit = { d, s: [] };
  st.watchPrev = st.watchPrev || {};
  const hits = [];
  for (const x of w) {
    if (!x.trig) continue;
    const before = st.watchPrev[x.sym];
    if (x.trig.hit && before === x.trig.t + ":0" && !st.watchHit.s.includes(x.sym)) { hits.push(x); st.watchHit.s.push(x.sym); }
    st.watchPrev[x.sym] = x.trig.t + ":" + (x.trig.hit ? 1 : 0);
  }
  if (!hits.length) return 0;
  for (const x of hits) if (x.atr > 0 && !/^X[A-Z]/.test(x.sym)) _newIdeas.push({ k: "TETIK", sym: x.sym, d: d, e: x.c, s: +(x.c - 2 * x.atr).toFixed(2), t: +(x.c + 4 * x.atr).toFixed(2), h: 10 });
  await qMsg(st, `🎯 Tetik: ${hits.map(x => x.sym).join(", ")}`, `🎯 TETİK — takip listesi · ${fmtTime()}\n` + hits.map(x => `${x.sym} @${x.c}₺: ${x.trig.text}`).join("\n") + "\n\nGün içi fiyat; teyit için kapanışı bekle.\n⚠ Yatırım tavsiyesi değildir.");
  return 1;
}

// ---------- MODEL PORTFÖY (aylık + 3 aylık) — Pazartesi 08:00 (workflow), kaçarsa haftanın ilk seans raporunda ----------
async function mpData() {
  const data = {};
  for (let i = 0; i < syms.length; i += CONC) await Promise.all(syms.slice(i, i + CONC).map(async s => { data[s] = await fetchDaily(s).catch(() => []); }));
  const idx = await fetchDaily("XU100").catch(() => []);
  return idx.length < 200 ? null : { m: buildModels(data, idx), data, idx };
}
// st verilirse: geçen haftanın modelinin GERÇEK getirisi (stop yiyen stop fiyatından) + birikimli, XU100'e karşı; yeni model st.mp'ye yazılır
async function mpSend(st = null) {
  const r = await mpData();
  if (!r) { console.error("Model portföy: XU100 verisi yok"); return false; }
  const { m, data, idx } = r, wk = weekKey(Date.now()), f = v => v == null ? "?" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
  let perf = "";
  if (st?.mp?.monthly && st.mp.wk !== wk) {
    const ret = (list, kind) => { const rr = list.map(x => { const ex = st.mp.stopped?.[kind + ":" + x.sym] ?? data[x.sym]?.at(-1)?.close; return ex ? (ex / x.price - 1) * 100 : null; }).filter(v => v != null); return rr.length ? rr.reduce((a, b) => a + b, 0) / rr.length : null; };
    const h = { wk: st.mp.wk, m: ret(st.mp.monthly, "m"), q: ret(st.mp.quarterly, "q"), x: st.mp.xu ? (idx.at(-1).close / st.mp.xu - 1) * 100 : null };
    st.mpHist = (st.mpHist || []).concat([h]).slice(-52);
    const cum = k => (st.mpHist.reduce((a, y) => a * (1 + (y[k] || 0) / 100), 1) - 1) * 100;
    perf = `📈 Geçen haftanın modeli (${st.mp.date} → bugün, stop yiyen stop fiyatından): aylık ${f(h.m)} · 3 aylık ${f(h.q)} · XU100 ${f(h.x)}\nBirikimli (${st.mpHist.length} hafta): aylık ${f(cum("m"))} · 3 aylık ${f(cum("q"))} · XU100 ${f(cum("x"))}`;
  }
  const all = [...m.monthly, ...m.quarterly];
  const ens = await Promise.all([...new Set(all.map(x => x.sym))].map(async s => [s, await earnDays(s, st)]));
  const em = Object.fromEntries(ens); for (const x of all) x.earn = em[x.sym];
  const ok = await sendTG(modelMsg(m, fmtTime(), perf));
  if (ok && st) st.mp = { wk, date: new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" }), xu: idx.at(-1).close, stopped: {},
    monthly: m.monthly.map(({ sym, price, stop }) => ({ sym, price, stop })), quarterly: m.quarterly.map(({ sym, price, stop }) => ({ sym, price, stop })) };
  return ok;
}
// MODEL STOP UYARISI: kapanışa yakın (17:30+) stop altındaki model hissesi → anında "modelden çık" (portföy başına bir kez)
async function mpStops(st) {
  if (!st.mp?.monthly) return 0;
  st.mp.stopped = st.mp.stopped || {};
  const hits = [], px = {};
  for (const [kind, list, name] of [["m", st.mp.monthly, "aylık"], ["q", st.mp.quarterly || [], "3 aylık"]]) for (const x of list) {
    if ((kind + ":" + x.sym) in st.mp.stopped) continue;
    if (!(x.sym in px)) px[x.sym] = (await fetchDaily(x.sym).catch(() => [])).at(-1)?.close ?? null;
    const c = px[x.sym]; if (c && c < x.stop) { st.mp.stopped[kind + ":" + x.sym] = c; hits.push(`${x.sym} @${c}₺ < stop ${x.stop} (${name} model)`); }
  }
  if (!hits.length) return 0;
  await sendTG(`🛑 MODEL PORTFÖY STOP · ${fmtTime()}\n` + hits.join("\n") + "\n\nStop altında → modelden çık (haftalık performansa bu fiyattan yazılır).\n⚠ Yatırım tavsiyesi değildir.");
  return 1;
}
// ---------- ⚡ KISA VADE KATMANI (1–3 gün) — 2026-11-28 ölçümü (2 yıl saatlik → günlük; giriş gün kapanışı; getiri − aynı gün tüm likit hisseler) ----------
//  ENDEKS DÖNÜŞ GÜNÜ (XU100 gün içi dünkü kapanışın ≤%1 altına iner, kapanışı üstünde): dipten en çok toparlanan 10 hisse → 1g +%0.83, 3g +%1.48
//    (yarılar +1.49/+1.47; yalnız 18 gün → küçük örnek). Ertesi gün XU100 ort +%0.45 (normal gün +%0.03), %56 yükseliyor.
//  GÜÇLÜ KAPANIŞ (gün ≥+%4, kapanış gün aralığının üst %20'si, hacim ≥1.5×): 1g +%0.37, 3g +%0.39 (yarılar +0.44/+0.34, n=2183).
//  SERT DÜŞÜŞ (gün ≤−%4): 1g −%0.67, 3g −%1.25 (yarılar −0.95/−1.44) → kısa vadede zayıflık SÜRÜYOR, "dipten al" yanlış.
//  Ölçülüp REDDEDİLENLER (şans düzeyi): saatlik RSI dönüşü, gün içi −%2→dünkü kapanış üstü, 3g −%5→EMA20 geri alma.
// 📐 FORMASYONLAR (2026-11-28 ölçümü, günlük 2 yıl, 196 hisse, piyasaya göre fazla getiri; eğitim %60 / test %40):
//  ✓ ELLIOTT ZİGZAG ABC (yükselen trendde düzeltme bitti: kapanış > MA50, MA50 20 günde yükselen; H→A→B(<H)→C(<A), B tepesi kırıldı;
//    Elliott eğitim serileri kuralı: B = A'nın %38.2–78.6'sı). 5 YIL (2021-06→2026-11, 3 dönem: ≤2023-06 / 2023-07–2024 / 2025+) canlı kodla:
//    ✓ ABC (zigzag %10) 10g +%1.26 [0.56/0.69/2.25] · ✓ 5. DALGA 3g +%0.77 · 10g +%2.43 [2.36/3.04/1.36] · ✓ 3. DALGA 10g +%0.63 · 20g +%1.03 (3 dönemde de +)
//    · ✓ SAT itki bitti 20g −%3.42 [−4.44/−2.08/−4.05] · ✓ SAT üçgen aşağı 10g −%0.97 · 20g −%2.06 (3 dönemde de −)
//    · ~ ÜÇGEN yukarı 10g +%0.41 [3.17/−2.81/1.86] karışık (kullanıcı isteğiyle tutuldu, ölçüm mesajda) · ✗ ABC %6 (10g +%0.27, 2 dönemde −) çıkarıldı
//    · uyarılar 5 yıl: ikili dip 10g −%1.39 · RSI uyumsuzluk −%0.69 · ≥%25 düşüş dönüşü 20g −%0.98 · hacimli düşen trend kırılımı −%1.61 · düz kırılım +%0.15 (zayıf)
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
      if (rB >= 0.382 && rB <= 0.786) out.al.push({ k: "ABC", why: "Elliott zigzag ABC bitti (yükselen trend, 10 gün)", m: "10g +%1.3 (5 yılda 3 dönemde de +) · son 2 yıl +%2.5", ...lvl(x3.p * 0.99) }); } } }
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
const themeLine = k => k?.themes?.length >= 6 ? `🎨 TEMALAR (1 ay): en güçlü ${k.themes.slice(0, 3).map(t => `${t.n} ${pct(t.m1)}`).join(" · ")}\n   en zayıf ${k.themes.slice(-3).reverse().map(t => `${t.n} ${pct(t.m1)}`).join(" · ")} (ölçüm: güçlü 3 tema 10g +%0.5 · zayıf 3 tema 10g −%0.6, 5 yılda ✓)` : "";
// Saf çekirdek (canlı shortTerm + portföy simülatörü AYNI kod): data = { SYM: günlük mumlar (son mum = değerlendirilen gün) }, x = XU100 günlük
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
async function wmaScan() {
  const out = [];
  for (let i = 0; i < syms.length; i += CONC) await Promise.all(syms.slice(i, i + CONC).map(async s => { const r = wma200Status(await fetchWeekly(s).catch(() => [])); if (r && r.k !== "YAKIN") out.push({ sym: s, ...r }); }));
  const o = { SAT: 0, AL: 1, KIRILIM: 2, IZLE: 3 }; return out.sort((p, q) => o[p.k] - o[q.k] || p.sym.localeCompare(q.sym));
}
// ⚡ KISA VADE AL (1–3 gün) — yalnız ölçülmüş kaynaklar (3g piyasaya göre): dönüş günü toparlanan +%1.48 · güçlü kapanış +%0.39 ·
// trendde 3g düşüş +%0.26 · RSI2 (XU100 MA200 üstü) rastgeleye +%0.4. Dışlanan: gün ≤−%4 (−%1.25) ve endeks ≤−%1 iken ≥+%1 (−%1.0).
// Seviye (1–3 günlük işleme göre): giriş kapanış · stop 1×ATR (en çok %5) · hedef 1.5×ATR (en çok %7.5) · en çok 3 iş günü.
// Kaynak başına kota (dönüş 5 · güçlü 3 · trend3 3 · RSI2 3), toplam ≤10. Karnede "KV" olarak ölçülür.
function kvList(k, all = false) {
  const seen = new Set(), out = [], lone = r => k.xDay <= -1 && r.dr >= 1;
  const push = (r, why) => { if (seen.has(r.sym) || k.weakSet.has(r.sym) || lone(r) || !(r.atr > 0)) return false; seen.add(r.sym);
    const sd = Math.min(r.atr, r.c * 0.05), td = Math.min(1.5 * r.atr, r.c * 0.075);
    out.push({ ...r, why, stop: +(r.c - sd).toFixed(2), tgt: +(r.c + td).toFixed(2) }); return true; };
  const take = (arr, why, n) => { if (!all && isMuted("KV:" + why)) return; let c = 0; for (const r of arr || []) { if (c >= n) break; if (push(r, why)) c++; } };
  take((k.ew || []).filter(r => r.k === "W5"), "Elliott 5. dalga", 3);          // 3g +%0.84 ✓ (5 yıl)
  if (k.rev) take(k.top, "dönüş günü", 4);                                        // 3g +%0.75 (yalnız 2025+ güçlü)
  take((k.trend || []).filter(r => r.s52), "52 hafta zirvesi", 2);                // 3g +%0.39 ✓
  take((k.ew || []).filter(r => r.k === "W3"), "Elliott 3. dalga", 2);           // 3g +%0.33 ✓
  take(k.strong, "güçlü kapanış", 2);                                              // kullanıcı isteğiyle tutuluyor (5 yılda 3g −%0.08)
  take(k.pull3, "trendde 3g düşüş", 2);
  take(k.pdiv, "RSI pozitif uyumsuzluk", 2);                                       // kullanıcı isteği; 1g +%0.23 · 3g ≈0
  take((k.rsi2 || []).map(r => ({ sym: r.sym, c: r.c, dr: 0, atr: (r.c - r.stop) / 2 })), "RSI2 dönüşü", 2);
  return out.slice(0, 10);
}
function paMsg(k) {
  const ew = (k.ew || []).filter(r => !isMuted("EW:" + r.k)).slice(0, 8), w = k.paw || [], g = t => [...new Set(w.filter(x => t.includes(x.k)).map(x => x.sym))];
  let m = "📐 ELLIOTT / FORMASYONLAR (ölçümlü)";
  m += ew.length ? "\n" + ew.map(r => `🟢 ${r.sym} · ${r.why} · giriş ${r.c}₺ · hedef ${r.tgt}₺ · stop ${r.stop}₺ (ölçüm ${r.m})`).join("\n") : "\nBugün Elliott AL kurulumu yok (5. dalga / zigzag ABC / üçgen / 3. dalga).";
  const sat = k.ews || []; if (sat.length) m += "\n" + sat.slice(0, 8).map(r => `🔴 ${r.sym} · ${r.why} · seviye ${r.lv}₺ (ölçüm ${r.m})`).join("\n");
  const dip = g(["DIP", "DIV", "W"]), tz = g(["DTK!"]), dt = g(["DTK"]);
  const ck = g(["CAK"]); if (ck.length) m += `\n⛔ Elliott kurulumu tuzak/dip uyarısıyla çakıştı → AL VERİLMEDİ (çakışma 10g −%1.8, 5 yıl): ${ck.join(", ")}`;
  if (dip.length) m += `\n⚠ Dipten dönüş görünümü (5 yıl ölçümü 10–20g −%0.7…−%1.4 → 10 gün tutmaya ALMA): ${dip.slice(0, 12).join(", ")}`;
  if (tz.length) m += `\n⚠ Düşen trend kırılımı — sert düşüş sonrası hacimli (10g −%1.6, TUZAK): ${tz.slice(0, 12).join(", ")}`;
  if (dt.length) m += `\n📐 Düşen trend kırılımı (ölçüm zayıf, 5 yıl 10g +%0.2 → tek başına alım değil): ${dt.slice(0, 12).join(", ")}`;
  return m;
}
function shortTermMsg(k, final, ayi = false) {
  const kv = kvList(k);
  let m = `⚡ KISA VADE AL (1–3 gün)${final ? " — gün sonu" : ""}${ayi && kv.length ? "\nXU030 düşüş rejiminde" : ""}${k.rev ? `\n🔄 Endeks dönüş günü: XU100 gün içi ${pct(k.xLow)} → ${pct(k.xDay)} (ertesi gün ölçümü ort +%0.45)` : ""}`;
  m += kv.length ? "\n" + kv.map(r => `🟢 ${r.sym} · giriş ${r.c}₺ · hedef ${r.tgt}₺ · stop ${r.stop}₺ · ${r.why}${costNote(r.c)}`).join("\n") : "\nBugün ölçülmüş kısa vade AL koşulu oluşmadı.";
  if (final && k.ma20?.length && !isMuted("MA20")) m += `\n📌 Yarın MA20 LİMİT ALIM (gün içi MA20'ye değerse; ölçüm aynı gün +%0.61, 3g +%0.57, en çok 5 gün):\n` + k.ma20.map(r => `🟢 ${r.sym} · limit ${r.lim}₺ (şu an %${r.dist.toFixed(1)} yukarıda) · hedef ${r.tgt}₺ · stop ${r.stop}₺`).join("\n");
  if (final) m += "\n\n" + paMsg(k);
  if (k.ndiv?.length) m += `\n🔻 KISA VADE SAT — RSI negatif uyumsuzluk + boyun kırıldı (1g −%0.4 · 3g −%0.6, 5 yılda ✓): ` + k.ndiv.map(r => `${r.sym} ${r.c}₺`).join(", ");
  m += `\n🧊 Uzak dur (gün ≤−%4; 3g piyasaya −%1.3): ` + (k.weak.length ? k.weak.map(r => `${r.sym} ${pct(r.dr)}`).join(", ") : "yok");
  if (!k.upMkt) m += "\n(RSI2 dönüşü yalnız XU100 MA200 üstündeyken — şu an kapalı)";
  return m;
}

// Model portföyün güncel durumu (kayıt anından beri ve bugün), stop yiyen stop fiyatından — /model ve gün sonu özeti
const pct = v => v == null || !isFinite(v) ? "?" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
async function mpPerf(st) {
  if (!st?.mp?.monthly) return null;
  const all = [...new Set([...st.mp.monthly, ...(st.mp.quarterly || [])].map(x => x.sym))];
  const D2 = Object.fromEntries(await Promise.all(all.map(async s => [s, (await fetchDaily(s).catch(() => [])).slice(-2)])));
  const avg = v => v.length ? v.reduce((p, q) => p + q, 0) / v.length : null;
  const calc = (list, k) => { const since = [], day = [], rows = [];
    for (const x of list) { const b = D2[x.sym] || [], cur = b.at(-1)?.close ?? null, stp = st.mp.stopped?.[k + ":" + x.sym];
      const r = stp != null ? (stp / x.price - 1) * 100 : cur ? (cur / x.price - 1) * 100 : null;
      if (r != null) since.push(r); if (stp == null && cur && b.length > 1) day.push((cur / b[0].close - 1) * 100);
      rows.push(`${x.sym} ${x.price}→${stp ?? cur ?? "?"}₺ ${pct(r)}${stp != null ? " 🛑" : ""}`); }
    return { since: avg(since), day: avg(day), rows }; };
  const xu = await fetchDaily("XU100").catch(() => []);
  return { m: calc(st.mp.monthly, "m"), q: calc(st.mp.quarterly || [], "q"), xSince: st.mp.xu && xu.length ? (xu.at(-1).close / st.mp.xu - 1) * 100 : null, xDay: xu.length > 1 ? (xu.at(-1).close / xu.at(-2).close - 1) * 100 : null, xu: xu.at(-1)?.close ?? null };
}
async function modelStatus(st) {
  const p = await mpPerf(st);
  if (!p) return "💼 Henüz kayıtlı model portföy yok — her Pazartesi 08:00'de gelir.";
  return `💼 MODEL PORTFÖY — ${st.mp.date} tarihinden beri (stop yiyen 🛑 stop fiyatından)\n${fmtTime()}\n\n🗓 AYLIK: ${pct(p.m.since)} (bugün ${pct(p.m.day)})\n` + p.m.rows.join("\n")
    + `\n\n📆 3 AYLIK: ${pct(p.q.since)} (bugün ${pct(p.q.day)})\n` + p.q.rows.join("\n") + `\n\n🏛 XU100 aynı dönem ${pct(p.xSince)} · bugün ${pct(p.xDay)}\n⚠ Yatırım tavsiyesi değildir.`;
}
// 📲 TELEFON BİLDİRİMİ (Web Push, 2026-11-29): ana ekrana eklenmiş uygulamaya doğrudan. Abonelik uygulamadan /push ile gelir (st.push, en çok 5 cihaz).
// Gönderilenler: yeni AL (seans), portföy çıkış uyarısı, gün sonu özeti başlığı. Biten abonelik (404/410) silinir. VAPID_PRIVATE secret yoksa sessizce kapalı.
async function pushAll(st, title, body, tag = "eagle") {
  if (!st?.push?.length || !vapidKeys()) return 0; let n = 0; const keep = [];
  const pid = Date.now().toString(36), ts = Date.now();   /* 📲 TESLİM KARNESİ (ABD, 2026-12-11 #204): her bildirim kimlikle; telefon aldığını kendi gelen kutusuna yazar, uygulama karşılaştırır (gist'e yazmaz) */
  const res = []; for (const sub of st.push) { const r = await sendPush(sub, { title, body: String(body).slice(0, 300), tag, url: "./", pid, ts }); res.push(r); if (r === "ok") n++; if (r !== "gone") keep.push(sub); }
  st.pushLog = [...(st.pushLog || []).filter(x => ts - x.t < 14 * 864e5), { p: pid, t: ts, ti: String(title).slice(0, 50), ok: n }].slice(-300);
  st.push = keep; st.pushLast = { t: Date.now(), title: String(title).slice(0, 60), ok: n, gone: res.filter(r => r === "gone").length, err: res.filter(r => r === "err").length, cihaz: keep.length }; return n;   // 🩺 son gönderim sonucu (/durum, uygulama)
}
// 💼 KİŞİSEL PORTFÖY (kullanıcı isteği 2026-11-29): /ekle SEMBOL FİYAT [LOT] · /cikar SEMBOL · /portfoyum. st.my = { SYM: { e, lot, d } }.
// Her hisse için YALNIZ ölçülmüş çıkış uyarıları: bot SAT/GÜÇLÜ SAT · gün ≤−%4 (3g −%1.25) · RSI negatif uyumsuzluk + boyun (3g −%0.64) ·
// Elliott itki bitti (20g −%2.9) / üçgen aşağı · 200 HMA aşağı kırılım (8h −%2.4) · girişin %8 altı (stop). Uyarı yoksa "✅ tut".
async function myEval(st, signals = []) {
  const out = [];
  for (const [sym, p] of Object.entries(st.my || {})) {
    const d = await fetchDaily(sym).catch(() => []); if (d.length < 30) { out.push({ sym, err: true, text: `${sym}: veri alınamadı` }); continue; }
    const c = d.at(-1).close, dr = d.length > 1 ? (c / d.at(-2).close - 1) * 100 : 0, pnl = p.e > 0 ? (c / p.e - 1) * 100 : null, W = [];
    const live = signals.find(x => x.sym === sym); if (live?.signal === "SAT") W.push(`bot ${tierOf(live)} sinyali`);
    if (dr <= -4) W.push(`bugün ${pct(dr)} (sert düşüş: 3g −%1.25)`);
    if (divFlags(d).ndiv) W.push("RSI negatif uyumsuzluk + boyun kırıldı (3g −%0.6)");
    for (const x of paCore(d).sat) W.push(x.why.replace(" → SAT/çık", "").replace(" → SAT/uzak dur", "") + ` (${x.m})`);
    const wm = wma200Status(await fetchWeekly(sym).catch(() => [])); if (wm?.k === "SAT") W.push(`200 HMA ${wm.lv}₺ altına kırdı (8h −%2.4)`);
    if (p.e > 0 && c <= p.e * 0.92) W.push(`girişin %8 altı (stop ${+(p.e * 0.92).toFixed(2)}₺)`);
    const tf = trendFlags(d), plus = [tf.tt && "trend şablonunda", tf.s52 && "52h zirve kırdı"].filter(Boolean);
    const en = await earnDays(sym, st).catch(() => null); if (en != null && en <= 14) plus.push(`📅 bilanço ${en} gün sonra (açıklama günü sert hareket riski)`);
    out.push({ sym, c, pnl, W, key: W.join("|"), text: `${W.length ? "🔴" : "✅"} ${sym} ${c}₺ (bugün ${pct(dr)}${pnl != null ? ` · girişten ${pct(pnl)}` : ""}) — ${W.length ? "ÇIK/AZALT: " + W.join(" · ") : "tut"}${plus.length ? " (" + plus.join(", ") + ")" : ""}` });
  }
  return out;
}
async function myMsg(st, signals) {
  if (!st.my || !Object.keys(st.my).length) return "💼 PORTFÖYÜM boş. Eklemek için: /ekle THYAO 314 (lot isteğe bağlı: /ekle THYAO 314 100)";
  const r = await myEval(st, signals);
  return `💼 PORTFÖYÜM · ${fmtTime()}\n` + r.map(x => x.text).join("\n") + "\n\nYalnız ölçülmüş çıkış uyarıları kullanılır. ⚠ Yatırım tavsiyesi değildir.";
}
// seans içi: bir hissede YENİ çıkış uyarısı çıkınca anında (hisse başına günde 1)
async function myAlerts(st, signals) {
  if (!st.my || !Object.keys(st.my).length) return 0;
  const d = new Date().toISOString().slice(0, 10); if (!st.myAl || st.myAl.d !== d) st.myAl = { d, s: {} };
  const hit = (await myEval(st, signals)).filter(x => x.W?.length && st.myAl.s[x.sym] !== x.key);
  for (const x of hit) st.myAl.s[x.sym] = x.key;
  if (hit.length) { await sendTG(`⚠ PORTFÖY UYARISI · ${fmtTime()}\n` + hit.map(x => x.text).join("\n")); await pushAll(st, "⚠ Portföy uyarısı", hit.map(x => x.text.replace(/^🔴 /, "")).join("\n"), "portfoy"); }
  return hit.length;
}
// 🏆 VADEYE GÖRE EN İYİLER (kullanıcı isteği 2026-11-28). Her vadede YALNIZ o vadede ✓ çıkan kurulumlar (5 yıl / 3 dönemde aynı yön),
// o vadedeki ölçülmüş fazla getiriye (%) göre sıralanır. Kaynak başına en çok 2 hisse; aynı vadede AL ve SAT kaynağı çakışan hisse alınmaz;
// ek kaynaklar "+N teyit" (teyit sayısı ayrıca ölçülmedi → sıralamayı değiştirmez). Susturulan kaynak girmez.
// Ölçümler: günlük 5y (hz.mjs) · 200 HMA haftalık 5y (wk.mjs: 1h≈5g, 2h≈10g, 4h≈20g, 12h≈60g) · GÜÇLÜ AL/SAT taraması 2y (eğitim/test).
// Dışarıda kalanlar (5 yılda ✓ değil): güçlü kapanış, endeks dönüş günü (yalnız 2025+), RSI2, zigzag ABC, üçgen yukarı, 200 HMA 2. hafta teyidi.
const VADE = [["3g", "⚡ 2–3 GÜN", 3], ["5g", "📅 HAFTALIK", 5], ["10g", "📅 2 HAFTA", 10], ["20g", "🗓 AYLIK", 20], ["60g", "📆 3 AYLIK", 60]];
const VSRC = {   // e: { ufuk(gün): MALİYET SONRASI (fiyat adımı + %0.1 kayma, ort. ~%0.22) NET fazla getiri % } — yalnız ✓ ve net > 0 ufuklar (2026-11-29, hzc.mjs)
  "EW:W5": { n: "Elliott 5. dalga", e: { 3: 0.62, 5: 0.94, 10: 2.47, 20: 1.59, 60: 3.04 } },
  S52: { n: "52 hafta zirvesi kırılımı", e: { 3: 0.19, 5: 0.24, 10: 0.58, 20: 1.09, 60: 2.40 } },
  "EW:W3": { n: "Elliott 3. dalga", e: { 3: 0.11, 5: 0.20, 10: 0.34, 20: 0.93, 60: 2.18 } },
  MA20: { n: "MA20 limit (yarın, değerse)", e: { 3: 0.02, 5: 0.07, 10: 0.19, 20: 0.29 } },
  TT: { n: "trend şablonu", e: { 5: 0.04, 10: 0.31, 20: 0.69, 60: 1.80 } },
  TREND3: { n: "trendde 3g düşüş", e: { 5: 0.07, 10: 0.26, 20: 0.26 } },
  GUCLUAL: { n: "GÜÇLÜ AL (tarama, 2y)", e: { 10: 1.38 } },
  LTEMA: { n: "lider tema üyesi (1 ay ilk 3)", e: { 5: 0.03, 10: 0.22 } },
  GOLD: { n: "altın kesişim", e: { 20: 0.76 } },
  WMA_AL: { n: "200 HMA geri çekilme", e: { 20: 1.71, 60: 6.99 } },
  R70: { n: "RSI14 70'i yukarı kesti", e: { 60: 1.30 } }, TTP: { n: "trend şablonunda MA50'ye çekilme", e: { 60: 1.14 } }, MOMP: { n: "60g momentum ilk %10", e: { 60: 0.99 } },
  ZTEMA: { sat: 1, n: "zayıf tema üyesi (1 ay son 3)", e: { 5: 0.34, 10: 0.58, 20: 1.01, 60: 2.10 } },
  NDIV: { sat: 1, n: "RSI negatif uyumsuzluk + boyun", e: { 3: 0.64, 5: 0.79 } },
  UZAK: { sat: 1, n: "sert düşüş günü (≤−%4)", e: { 3: 0.81, 5: 1.03, 10: 1.10, 20: 1.27, 60: 1.57 } },
  "EW:IMP": { sat: 1, n: "Elliott itki bitti", e: { 20: 2.92, 60: 5.48 } }, "EW:TRI-": { sat: 1, n: "Elliott üçgen aşağı", e: { 5: 0.70 } },
  TUZAK: { sat: 1, n: "hacimli düşen trend tuzağı", e: { 10: 1.51, 20: 1.72, 60: 5.01 } }, W2: { sat: 1, n: "ikili dip tuzağı", e: { 5: 0.53, 10: 1.25, 20: 1.90, 60: 2.99 } },
  DIPW: { sat: 1, n: "dipten dönüş görünümü", e: { 60: 3.06 } }, MOMN: { sat: 1, n: "60g momentum son %10", e: { 60: 3.35 } },
  WMA_SAT: { sat: 1, n: "200 HMA aşağı kırılım", e: { 5: 1.06, 10: 1.62, 20: 2.23 } }, WMA_KIR: { sat: 1, n: "200 HMA ilk kırılım haftası (kovalama)", e: { 5: 2.01, 10: 3.09, 20: 3.55, 60: 4.57 } },
  GUCLUSAT: { sat: 1, n: "GÜÇLÜ SAT (tarama, 2y)", e: { 10: 0.88 } },
};
// İŞLEM MALİYETİ: BIST fiyat adımı (alış-satış farkı ~1 adım) + %0.1 kayma, gidiş-dönüş %. Kullanıcı düşük fiyat FİLTRESİ istemedi → yalnız uyarı.
const tickOf = p => p < 20 ? 0.01 : p < 50 ? 0.02 : p < 100 ? 0.05 : p < 250 ? 0.1 : p < 500 ? 0.25 : p < 1000 ? 0.5 : p < 2500 ? 1 : 2.5;
const costPct = p => p > 0 ? tickOf(p) / p * 100 + 0.1 : 0;
export const tickAsagi = p => { const t = tickOf(p); return +(Math.floor(p / t + 1e-9) * t).toFixed(2); }, tickYakin = p => { const t = tickOf(p); return +(Math.round(p / t) * t).toFixed(2); };   /* BIST fiyat adımına yuvarlama (deney TICK) */
const costNote = p => costPct(p) >= 0.5 ? ` · ⚠ alış-satış maliyeti ~%${costPct(p).toFixed(1)}` : "";
// Satır tabanlı kurulumlarda vadeye göre seviye: stop = m×ATR (tavanlı), hedef = R katı (3–5g 1.5R · 10–20g 2R · 60g 2.5R)
const vLev = (h, c, atr) => { const m = { 3: 1, 5: 1.5, 10: 2, 20: 2.5, 60: 3 }[h], cap = { 3: 0.05, 5: 0.06, 10: 0.08, 20: 0.10, 60: 0.15 }[h], R = h <= 5 ? 1.5 : h <= 20 ? 2 : 2.5;
  const sd = Math.min((atr > 0 ? atr : c * 0.03) * m, c * cap); return { stop: +(c - sd).toFixed(2), tgt: +(c + R * sd).toFixed(2) }; };
function vadePicks(k, wl, ls, nAl = 10, nSat = 6) {
  const C = [], add = (key, sym, lv) => { if (VSRC[key] && !isMuted(key)) C.push({ key, sym, ...lv }); }, row = (key, r) => add(key, r.sym, { c: r.c, atr: r.atr });
  if (k) { for (const r of k.ma20 || []) add("MA20", r.sym, { c: r.lim, stop: r.stop, tgt: r.tgt, lim: 1, fix: 1 });
    for (const r of k.ew || []) add("EW:" + r.k, r.sym, { c: r.c, stop: r.stop, tgt: r.tgt, fix: 1 });
    for (const r of k.ews || []) add("EW:" + r.k, r.sym, { c: r.c, lv: r.lv });
    for (const r of k.pull3 || []) row("TREND3", r);
    for (const r of k.trend || []) { if (r.s52) row("S52", r); if (r.tt) row("TT", r); if (r.ttp) row("TTP", r); if (r.gold) row("GOLD", r); if (r.r70) row("R70", r); }
    for (const r of k.mom?.top || []) row("MOMP", r); for (const r of k.mom?.bot || []) add("MOMN", r.sym, { c: r.c });
    for (const r of k.weak || []) add("UZAK", r.sym, { c: r.c });
    for (const r of k.ndiv || []) add("NDIV", r.sym, { c: r.c });
    for (const r of k.themeTop || []) row("LTEMA", r); for (const r of k.themeBot || []) add("ZTEMA", r.sym, { c: r.c });
    for (const r of k.paw || []) { if (r.k === "DTK!") add("TUZAK", r.sym, { c: r.c }); if (r.k === "W") add("W2", r.sym, { c: r.c }); if (r.k === "DIP") add("DIPW", r.sym, { c: r.c }); } }
  for (const r of ls?.gz || []) r.tier === "GÜÇLÜ AL" ? add("GUCLUAL", r.sym, { c: r.e, stop: r.s, tgt: r.t, fix: 1 }) : add("GUCLUSAT", r.sym, { c: r.e });
  for (const r of wl || []) { const c = +(r.lv * (1 + r.d / 100)).toFixed(2), sp = +(r.lv * 0.99).toFixed(2);
    if (r.k === "AL" && /GERİ/.test(r.t)) add("WMA_AL", r.sym, { c, stop: sp, tgt: +(c + 2 * Math.max(c - sp, c * 0.02)).toFixed(2), fix: 1 });
    else if (r.k === "SAT") add("WMA_SAT", r.sym, { c, lv: r.lv }); else if (r.k === "KIRILIM") add("WMA_KIR", r.sym, { c, lv: r.lv }); }
  const out = {};
  for (const [id, , h] of VADE) {
    const by = {}; for (const x of C) { const e = VSRC[x.key].e[h]; if (e == null) continue; (by[x.sym] = by[x.sym] || []).push({ ...x, sat: !!VSRC[x.key].sat, sc: e, n: VSRC[x.key].n }); }
    // hisse başına kaynaklar güçlüden zayıfa; kotası (kaynak başına 2) dolan kaynak yerine hissenin SIRADAKİ kaynağı denenir
    const pick = (sat, n) => { const used = {}, o = [];
      const cand = Object.values(by).filter(a => a.every(x => x.sat === sat)).map(a => [...a].sort((p, q) => q.sc - p.sc)).sort((p, q) => q[0].sc - p[0].sc || q.length - p.length);
      for (let round = 0; round < 6 && o.length < n; round++) for (const b of cand) { if (o.length >= n || o.some(x => x.sym === b[0].sym)) continue;
        const t = b.find(x => (used[x.key] || 0) < 2); if (!t) continue; if (round === 0 && t !== b[0]) continue;   // 1. tur: yalnız en güçlü kaynağıyla
        used[t.key] = (used[t.key] || 0) + 1; const lv = !sat && !t.fix ? vLev(h, t.c, t.atr) : {};
        o.push({ key: t.key, sym: t.sym, c: t.c, stop: t.stop, tgt: t.tgt, lv: t.lv, lim: t.lim, ...lv, n: t.n, sc: t.sc, m: `${sat ? "−" : "+"}%${t.sc}`, conf: [...new Set(b.filter(x => x !== t).map(x => x.n))] }); }
      for (const b of cand) { if (o.length >= n) break; if (o.some(x => x.sym === b[0].sym)) continue; const t = b[0], lv = !sat && !t.fix ? vLev(h, t.c, t.atr) : {};   // başka kaynak yoksa kota esner
        o.push({ key: t.key, sym: t.sym, c: t.c, stop: t.stop, tgt: t.tgt, lv: t.lv, lim: t.lim, ...lv, n: t.n, sc: t.sc, m: `${sat ? "−" : "+"}%${t.sc}`, conf: [...new Set(b.slice(1).map(x => x.n))] }); }
      return o.sort((p, q) => q.sc - p.sc || q.conf.length - p.conf.length); };
    out[id] = { al: pick(false, nAl), sat: pick(true, nSat), clash: Object.entries(by).filter(([, a]) => a.some(x => x.sat) && a.some(x => !x.sat)).map(([s]) => s) };
  }
  return out;
}
function vadeMsg(V, ids = ["3g", "10g", "20g", "60g"], nAl = 3, nSat = 2) {
  const L = x => x.conf.length ? ` · +${x.conf.length} teyit` : "";
  let m = "🏆 VADEYE GÖRE EN İYİLER (5 yılda tutarlı kurulumlar · getiriler alış-satış maliyeti düşülmüş NET)\n⏱ Gün içi: yalnız MA20 limit ölçümde tuttu → aşağıdaki 📌 listesi";
  for (const [id, lab, h] of VADE) { if (!ids.includes(id)) continue; const v = V[id] || { al: [], sat: [] };
    m += `\n\n${lab} (${h} gün):` + (v.al.length ? "\n" + v.al.slice(0, nAl).map((x, i) => `${i + 1}. 🟢 ${x.sym} · ${x.lim ? "limit " : "giriş "}${x.c}₺ · hedef ${x.tgt}₺ · stop ${x.stop}₺ · ${x.n} (${x.m}/${h}g net)${L(x)}${costNote(x.c)}`).join("\n") : "\nAL adayı yok.");
    if (v.sat.length) m += "\n" + v.sat.slice(0, nSat).map(x => `🔴 ${x.sym} · ${x.n} (${x.m}/${h}g) → elde varsa çık, alma${L(x)}`).join("\n"); }
  return m;
}
// GÜN SONU ÖZETİ (seans bitince ~18:20; Yahoo BIST verisi ~15 dk gecikmeli → kapanış fiyatı oturmuş olsun)
async function daySummary(st) {
  const today = new Date().toISOString().slice(0, 10), istD = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const eq = st.cash + Object.values(st.pos || {}).reduce((a, p) => a + p.lot * (p.last || p.entry), 0);
  const dp = st.dayKey === today && st.dayStart ? (eq / st.dayStart - 1) * 100 : null;
  const closed = (st.trades || []).filter(t => t.close === today), opened = Object.entries(st.pos || {}).filter(([, p]) => p.date === today);
  let m = `🌇 GÜN SONU ÖZETİ\n${fmtTime()}\n\n📊 AI TRADER: ${Math.round(eq).toLocaleString("tr-TR")}₺ · bugün ${pct(dp)} · başlangıçtan ${pct((eq / st.start - 1) * 100)} · açık ${Object.keys(st.pos || {}).length} poz`;
  m += `\n   Bugün açılan (${opened.length}): ${opened.map(([s, p]) => `${s} @${p.entry}`).join(", ") || "-"}`;
  m += `\n   Bugün kapanan (${closed.length}): ${closed.map(t => `${t.sym} ${pct(t.pnlPct)} ${t.reason}`).join(", ") || "-"}`;
  const p = await mpPerf(st);
  await vixLoad();
  if (p) m += `\n\n🏛 XU100 ${p.xu ?? "?"} · bugün ${pct(p.xDay)}${_vix != null ? ` · 🌪 VIX ${_vix.toFixed(1)}${_vix > 25 ? " (>25)" : ""}` : ""}\n💼 Model portföy (${st.mp.date} tarihinden beri): aylık ${pct(p.m.since)} (bugün ${pct(p.m.day)}) · 3 aylık ${pct(p.q.since)} (bugün ${pct(p.q.day)}) · XU100 ${pct(p.xSince)}`;
  else { const xu = await fetchDaily("XU100").catch(() => []); m += `\n\n🏛 XU100 ${xu.at(-1)?.close ?? "?"} · bugün ${pct(xu.length > 1 ? (xu.at(-1).close / xu.at(-2).close - 1) * 100 : null)}`; }
  const sig = Object.entries(st.lastScan?.w || {}).map(([sym, v]) => ({ sym, ...v }));
  const w = await watchEval(sig, false, st);
  m += `\n\n🎯 Takip: ` + w.map(x => `${x.mark || ""}${x.sym} ${x.c ?? "?"}₺ ${pct(x.chg)}`).join(" · ");
  const ls = st.lastScan, alNew = st.alSeen?.d === istD ? st.alSeen.s : [];
  if (ls) m += `\n\n🦅 Son tarama: ${ls.al.length} AL · ${ls.sat.length} SAT${ls.al.length ? `\n   AL: ${ls.al.join(", ")}` : ""}`;
  m += `\n   Bugün ilk kez AL olan: ${alNew.join(", ") || "yok"}`;
  try { const k = await shortTermC(); if (k) m += "\n\n" + shortTermMsg(k, true, await x30Ayi()); } catch (e) { console.error("Kısa vade:", e.message); }
  try { const wl = await wmaScan(); _site.wma = wl; const G = { AL: [], SAT: [], KIRILIM: [], IZLE: [] }; for (const r of wl) G[r.k].push(r);
    const held = new Set([...Object.keys(st.pos || {}), ...(st.mp?.monthly || []).map(x => x.sym), ...(st.mp?.quarterly || []).map(x => x.sym), ...WATCH]);
    const hit = wl.filter(r => r.k === "SAT" && held.has(r.sym));
    m += "\n\n🧭 200 HAFTALIK ORTALAMA (hafta kapanışında kesinleşir · güven bandı −%1)";
    if (hit.length) m += "\n⚠ PORTFÖY/TAKİP: " + hit.map(r => `${r.sym} 200 HMA ${r.lv}₺ altına kırdı → çık/azalt`).join(" · ");
    m += G.AL.length ? "\n" + G.AL.slice(0, 10).map(r => `${r.sym}: ${r.t}`).join("\n") : "\n🟢 AL kurulumu yok (geri çekilme / teyit).";
    if (G.SAT.length) m += `\n🔴 SAT (−%1 bandı altına kırdı; ölçüm 8h −%2.4): ${G.SAT.map(r => `${r.sym} ${r.lv}₺`).join(", ")}`;
    if (G.KIRILIM.length) m += `\n🔔 YUKARI KIRILIM (takibe al; alım geri çekilmede): ${G.KIRILIM.map(r => `${r.sym} ${r.lv}₺${r.d >= 5 ? " (kovalama)" : ""}`).join(", ")}`;
    if (G.IZLE.length) m += `\n🟡 Bantta (SAT değil, −%1 altı kapanış SAT): ${G.IZLE.map(r => `${r.sym} ${r.lv}₺`).join(", ")}`;
  } catch (e) { console.error("200 HMA:", e.message); }
  try { const b = benchObj(st); _site.bench = b; if (b) m += "\n\n" + benchLine(st); } catch (e) { console.error("Endeks kıyası:", e.message); }
  try { await viopRefresh(st); } catch {}
  try { await temRefresh(st); } catch {}
  try { if (st.intEarned) m += `\n\n🏦 Boştaki nakit %${CASH_RATE * 100}/yıl faizle değerlendiriliyor: toplam +${Math.round(st.intEarned).toLocaleString("tr-TR")}₺`; } catch {}
  try { const pv = viopCode("THYAO"), iv = viopCode("XU030"), pe = viopExp(pv), ie = viopExp(iv), L = [];
    if (pe && daysTo(pe.exp) <= 3) L.push(`pay vadeli (${pv.slice(-4)}) ${pe.exp} — ${daysTo(pe.exp)} gün`); if (ie && daysTo(ie.exp) <= 3) L.push(`endeks ${iv} ${ie.exp} — ${daysTo(ie.exp)} gün`);
    if (L.length) m += "\n\n⏳ VİOP VADE SONU: " + L.join(" · ") + " → açık pozisyonu çevir/kapat"; } catch (e) { console.error("Vade:", e.message); }
  try { const ks = posKeys(st); if (ks.length) { const P = {}; for (const k of ks) { const d = await fetchDaily(k).catch(() => []); if (d.length) P[k] = d.at(-1).close; for (const w of Object.values(st.war || {})) if (w.sym === k) { const v = hvNow(d); if (v) w.v = +v.toFixed(3); } }
      const E = posEval(st, P); if (E.length) m += "\n\n📑 VADELİ / VARANT POZİSYONLARIN\n" + E.map(x => x.line).join("\n"); } } catch (e) { console.error("Pozisyonlar:", e.message); }
  try { const R = []; for (const sym of [...new Set([...VIOPSET, ...posKeys(st)])]) { const en = await earnDays(sym, st).catch(() => null); if (en == null || en < 0 || en > 7) continue;
      const d = await fetchDaily(sym).catch(() => []), mv = d.slice(-253).map((b, i, a) => i ? Math.abs(b.close / a[i - 1].close - 1) * 100 : 0).slice(1).sort((x, y) => x - y); if (mv.length < 100) continue;
      R.push({ sym, en, p95: +mv[Math.floor(mv.length * 0.95)].toFixed(1), mx: +mv.at(-1).toFixed(1), mine: posKeys(st).includes(sym) }); }
    if (R.length) { _site.earnRisk = R; m += "\n\n🗓 BİLANÇO HAFTASI (VİOP/varant riski · son 1 yılda günlerin %5'i ±p95'i aştı)\n" + R.sort((a, b) => a.en - b.en).map(x => `${x.mine ? "⚠ " : ""}${x.sym}: ${x.en} gün sonra · tipik büyük gün ±%${x.p95} · en büyük ±%${x.mx}${x.mine ? " (pozisyonun var)" : ""}`).join("\n"); } } catch (e) { console.error("Bilanço haftası:", e.message); }
  try { if (!st.xiS || Date.now() - st.xiS.d > 7 * 864e5) { const S_ = xiStats(await fetchRange("XU030", "5m", "60d")); if (S_.length) st.xiS = { d: Date.now(), rows: S_ }; } } catch (e) { console.error("XU030 kısa vade ölçümü:", e.message); }
  try { const X = await assetSig("XU030"); if (X) { _site.xu30 = { ...X, code: viopCode("XU030"), xs: st.xiS?.rows || null }; m += `\n\n📈 VİOP ENDEKS (${viopCode("XU030")})\n` + assetLine(X) + (X.dir !== "NÖTR" ? `\n→ ${X.dir === "AL" ? "yükseliş beklentisi: alış (uzun)" : "düşüş beklentisi: satış (kısa)"} · kaldıraçlı, teminat riski` : ""); } } catch (e) { console.error("XU030:", e.message); }
  try { const M = []; for (const k of ["XAU", "XAG", "XPD"]) { const a = await assetSig(k); if (a) M.push({ ...a, news: await yahooHeadlines(k, 2) }); }
    if (M.length) { _site.metals = M; m += "\n\n🥇 DEĞERLİ METALLER (ons, USD · teknik motor)\n" + M.map(a => assetLine(a) + a.news.map(h => `\n   📰 ${h.t}`).join("")).join("\n"); } } catch (e) { console.error("Metaller:", e.message); }
  if (_vixNote) m += "\n\n" + _vixNote;
  try { const k = await shortTermC(), tl = themeLine(k), ml = moversLine(k); if (tl) m += "\n\n" + tl; if (ml) m += "\n\n" + ml; _site.themes = k?.themes || null; _site.movers = k?.movers || null; } catch (e) { console.error("Temalar:", e.message); }
  try { const C = await calendarBuild(st); _site.takvim = C; const cl = calLine(C); if (cl) m += "\n\n" + cl; } catch (e) { console.error("Takvim:", e.message); }
  try { const R = await riskRadar(await shortTermC()); _site.radar = R; m += "\n\n" + radarLine(R); } catch (e) { console.error("Risk radarı:", e.message); }
  try { const P = await portfoyRiskCanli(await gistGet(PAPER_FILE, null), fetchDaily); if (P) { _site.portRisk = P; m += "\n\n" + portfoyRiskSatir(P); } } catch (e) { console.error("Portföy riski:", e.message); }   /* 🛡 D12/D14 gölge (bot/risk-golge.mjs) */
  try { const R = piyasaRozet(await fetchDaily("XU100"), istDay); if (R) { _site.ibd = R; m += "\n" + piyasaRozetSatir(R); } } catch (e) { console.error("IBD rozeti:", e.message); }   /* E19 bilgi rozeti (bot/egitim.mjs) */
  try { const V = vadePicks(await shortTermC(), _site.wma || [], st.lastScan); _site.vade = V; const head = m.indexOf("\n\n"); m = m.slice(0, head) + "\n\n" + vadeMsg(V) + m.slice(head); } catch (e) { console.error("Vade listeleri:", e.message); }
  // 💼 PORTFÖYÜM en üstte (son taramanın SAT / GÜÇLÜ SAT sinyalleriyle)
  try { if (st.my && Object.keys(st.my).length) { const ls = st.lastScan || {}, sg = (ls.sat || []).map(sym => ({ sym, signal: "SAT", bigDrop: (ls.gz || []).some(g => g.sym === sym && g.tier === "GÜÇLÜ SAT") }));
    const pm = (await myMsg(st, sg)).replace(/\n\nYalnız ölçülmüş çıkış uyarıları kullanılır\. ⚠ Yatırım tavsiyesi değildir\.$/, ""), head = m.indexOf("\n\n"); m = m.slice(0, head) + "\n\n" + pm + m.slice(head); } } catch (e) { console.error("Portföyüm:", e.message); }
  return m + "\n\n⚠ Yatırım tavsiyesi değildir.";
}
// 🩺 SESSİZ BAYATLAMA BEKÇİSİ (2026-12-08, ABD önerisi 7): MCP önbelleği/endeks taraması 4 Aralık'tan beri yazılmıyordu ve kimse fark etmedi.
// Gün sonunda gist dosyalarının ts'i sınırla kıyaslanır → bayatsa günde 1 🩺 uyarı + site sağlık kartı (st.bayat). Backtest 8 günü geçtiyse iş akışı BİR kez tetiklenir.
export const BEKCI = { "eagle_mcp.json": [2, "MCP önbelleği (Hisse Kartı)"], "eagle_index.json": [2, "Endeks taraması"], "eagle_fund.json": [3, "F/K verisi"], "eagle_backtest.json": [8, "Haftalık backtest"] };
export function bayatlar(yas, now = Date.now()) { return Object.entries(BEKCI).filter(([f, [g]]) => yas[f] && now - yas[f] > g * 864e5).map(([f, [g, ad]]) => ({ f, ad, gun: Math.floor((now - yas[f]) / 864e5), sinir: g })); }
async function bekci(st) {
  const yas = {}; for (const f of Object.keys(BEKCI)) { const o = await gistGet(f, null); if (o && o !== READ_FAILED && o.ts) yas[f] = o.ts; }
  const B = bayatlar(yas), d = istDayOf(Date.now()); st.bayat = B.length ? { d, l: B } : undefined; if (!B.length || st.bayatDay === d) return B.length;
  st.bayatDay = d; let bt = "";
  if (B.some(x => x.f === "eagle_backtest.json") && process.env.GH_TOKEN && process.env.GITHUB_REPOSITORY) { try { const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/backtest.yml/dispatches`, { method: "POST", headers: { Authorization: "Bearer " + process.env.GH_TOKEN, Accept: "application/vnd.github+json" }, body: JSON.stringify({ ref: "main" }) }); bt = r.ok ? "\nBacktest yeniden başlatıldı." : `\nBacktest başlatılamadı (HTTP ${r.status}).`; } catch { bt = "\nBacktest başlatılamadı."; } }
  await sendTG(`🩺 SİSTEM UYARISI · bayat veri\n` + B.map(x => `• ${x.ad}: ${x.gun} gündür yazılmadı (sınır ${x.sinir} gün)`).join("\n") + (B.some(x => /mcp|index/.test(x.f)) ? `\nMCP: ${mcpHealth.last || "neden bilinmiyor"} · node tools/live.mjs` : "") + bt);
  return B.length;
}
async function runSummaryMode() {
  const st = await gistGet(PAPER_FILE, null), istD = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  if (!st || st === READ_FAILED || typeof st.cash !== "number") { console.error("Gün sonu: gist okunamadı"); return; }
  if (st.eodDone === istD && process.env.MODE !== "summary") { console.log("Gün sonu özeti bugün zaten gönderildi."); return; }
  // FİKİR KARNESİ: açık fikirleri sonuçlandır (HEDEF / STOP / SÜRE, R katı), bugünün kısa vade fikirlerini kaydet, eşiği ayarla
  let karne = "";
  try {
    const b = await ideasEval();
    if (b) {
      karne = karneText(b, 30); _site.karneP = { ...karneStats(b), kalT: (() => { try { return perfStats(st).kal; } catch { return null; } })() };
      st.muted = muteCalc(b); setMuted(st); const mt = mutedText(st.muted); if (mt) karne += "\n" + mt;
      const old = st.alertMinConf || 65, nw = tuneMinConf(b, old);
      if (nw !== old) { st.alertMinConf = nw; karne += `\n🎚 Yeni AL bildirimi eşiği: puan ≥${nw} (karne: puan ${old} eşiğinde ortalama R ≤ 0; yalnız sıkılaşır)`; }
    }
    const k = await shortTermC();
    if (k) await ideasAdd(kvList(k, true).map(r => ({ k: "KV", sym: r.sym, d: k.day, e: r.c, s: r.stop, t: r.tgt, h: 3, why: r.why })));
    if (k) await ideasAdd((k.ew || []).map(r => ({ k: "EW", src: r.k, sym: r.sym, d: k.day, e: r.c, s: r.stop, t: r.tgt, h: r.k === "W3" || r.k === "TRI" ? 20 : 10, why: r.why })));
    if (k) await ideasAdd((k.trend || []).filter(r => r.s52).map(r => { const l = vLev(20, r.c, r.atr); return { k: "S52", sym: r.sym, d: k.day, e: r.c, s: l.stop, t: l.tgt, h: 20 }; }));
    if (k?.ma20) st.ma20 = { made: k.day, items: k.ma20, hit: [] };   // ertesi işlem günü seansta izlenir
  } catch (e) { console.error("Fikir karnesi:", e.message); }
  // KAPANIŞ FİYATLARI (2026-12-01 hatası): toplu günlük dosya (eagle_ohlc) son seans taramasında (~17:45) kalıyordu → 18:10 kapanışı yerine
  // seans içi fiyatlar görünüyordu (30 Kasım: 19 hissenin 15'inde fark). Gün sonunda kapanışla yeniden yazılır.
  try { const dm = new Map(), L = [...new Set(syms)]; for (let i = 0; i < L.length; i += CONC) await Promise.all(L.slice(i, i + CONC).map(async s => { const d = await fetchDaily(s).catch(() => []); if (d.length > 30) dm.set(s, d); }));
    if (dm.size >= 50) console.log(`Kapanış fiyatlarıyla günlük dosya: ${dm.size} hisse ${await ohlcSave(dm) ? "yazıldı" : "YAZILAMADI"}`); } catch (e) { console.error("Kapanış ohlc:", e.message); }
  try { await flushQ(st); } catch (e) { console.error("Bildirim kuyruğu:", e.message); }   // seansın son 90 dk birikimi
  const _ds = await daySummary(st), ok = await sendTG(_ds + (karne ? "\n\n" + karne : ""), { aksam: true });   /* 🔕 akşam özeti Telegram'a gider */
  try { const v = _site.vade?.["3g"]?.al || []; await pushAll(st, "🌇 Gün sonu özeti", (v.length ? "2–3 gün: " + v.slice(0, 3).map(x => x.sym).join(", ") : "Gün sonu özeti Telegram'da") + (st.my && Object.keys(st.my).length ? " · portföy kontrol edildi" : ""), "gunsonu"); } catch (e) { console.error("Push:", e.message); }
  try { const R = await mcpReco(st); _site.mcp = { ok: R.ok, err: R.err, sc: R.sc, an: Object.fromEntries(Object.entries(R.an).map(([s, a]) => [s, { c: anTr(a.consensus), b: (a.strong_buy || 0) + (a.buy || 0), h: a.hold || 0, s: (a.sell || 0) + (a.strong_sell || 0), mt: a.mean_target, px: R.px[s] }])) }; await sendTG(mcpRecoMsg(R)); } catch (e) { console.error("MCP önerileri:", e.message); }
  try { await mcpCacheBuild(st); } catch (e) { console.error("MCP önbelleği:", e.message); }   // uygulamanın Hisse Kartı / ENDEKS TARA verisi (gün sonu kapanışıyla)
  try { await bekci(st); } catch (e) { console.error("Bekçi:", e.message); }   /* 🩺 sessiz bayatlama bekçisi (#175) */
  try { await liveSave(); } catch (e) { console.error("Canlı fiyat:", e.message); }   // kapanış fiyatları (uygulama listesi/1G grafiği)
  try { await m15Save(true); } catch (e) { console.error("15 dk mum:", e.message); }   // gün sonu: kapanış mumları + haftalık arşiv
  try { await histSave(); } catch (e) { console.error("Uzun dönem grafik:", e.message); }
  // site verisi: kısa vade, MA20 limit, 200 HMA, karne, model portföy (gün sonu)
  try { const k = await shortTermC(); await siteSave({ kisa: k ? { day: k.day, ayi: (await x30Ayi()) || undefined, rev: k.rev, xDay: k.xDay, upMkt: k.upMkt, al: kvList(k), ma20: isMuted("MA20") ? [] : k.ma20 || [], weak: k.weak.map(r => ({ sym: r.sym, dr: r.dr })), ew: (k.ew || []).filter(r => !isMuted("EW:" + r.k)).slice(0, 12).map(r => ({ sym: r.sym, c: r.c, why: r.why, m: r.m, stop: r.stop, tgt: r.tgt })), paw: (k.paw || []).map(r => ({ sym: r.sym, k: r.k, t: r.t })), ews: (k.ews || []).map(r => ({ sym: r.sym, why: r.why, m: r.m, lv: r.lv })) } : null,
      wma: _site.wma || [], vade: _site.vade || null, radar: _site.radar || null, bench: _site.bench || null, denendi: DENOZ, health: st.health || null, bayat: st.bayat || null, pushLast: st.pushLast || null, pushLog: (st.pushLog || []).filter(x => x.ok > 0), bot: await tgUser(st), xu100: await xu100List(st), lig: await (async () => { try { const b = await ideasLoad(); return b ? srcVerdict(b).slice(0, 20) : null; } catch { return null; } })(), vade: { pay: viopCodes("THYAO").map(x => x.slice(-4)), endeks: viopCodes("XU030").map(x => x.slice(-4)) }, xu30: _site.xu30 || null, metals: _site.metals || null, viop: [...VIOPSET], tem: Object.fromEntries([...VIOPSET, "XU030D", ...METALK].filter(k => TEM[k]).map(k => [k, { s: TEM[k].s, p: TEM[k].p, src: TEM[k].src }])), earnRisk: _site.earnRisk || null, rf: st.rf || null, themes: _site.themes || null, movers: _site.movers || null, takvim: _site.takvim || null, karneP: _site.karneP || null, muted: st.muted || {}, mcp: _site.mcp || null, karne: karne || "", model: st.mp || null, mpHist: st.mpHist || [], mpPerf: await mpPerf(st).then(p => p && { m: { since: p.m.since, day: p.m.day }, q: { since: p.q.since, day: p.q.day }, xSince: p.xSince }).catch(() => null) }); } catch (e) { console.error("Site verisi:", e.message); }
  // 🚦 Canlı kurallar + giriş farkı (ABD, 2026-12-07): haftalık karnede onaylı bayrakların canlı ort. R'si ve geri alma eşiği
function kuralSatir(st) {
  const M = mergeTrades(st.trades || [], st.pos || {}), K = bayrakKarne(M, BAYR.acik || []), G = kaymaKarne(M), r = x => (x >= 0 ? "+" : "") + x.toFixed(2);
  return (K.length ? "\n\n🚦 CANLI KURALLAR\n" + K.map(k => `${(BAYR.acik.find(b => b.bayrak === k.bayrak) || {}).sen || k.bayrak} · ${k.n} poz · ort. R ${k.n ? r(k.avgR) : "–"} · geri alma < ${k.esik ?? "?"} · ${k.durum}`).join("\n") : "")
    + (G.n ? `\n📏 Giriş farkı: ${G.n} poz · ort. %${r(G.ort)} · medyan %${r(G.med)}` : "");
}
  // HAFTALIK KARNE (Cuma): haftanın fikir karnesi + AI TRADER / model portföy / XU100 haftası — tek mesaj
  if (ok && new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", weekday: "short" }).format(new Date()) === "Fri") {
    try {
      const b = await ideasLoad(), eqL = st.equityLog || [], w0 = eqL.length > 5 ? eqL[eqL.length - 6].eq : eqL[0]?.eq, w1 = eqL.at(-1)?.eq;
      const x = await fetchDaily("XU100").catch(() => []), xw = x.length > 5 ? (x.at(-1).close / x.at(-6).close - 1) * 100 : null, p = await mpPerf(st);
      await sendTG(`📅 HAFTALIK KARNE · ${fmtTime()}\n\n` + (b ? karneText(b, 7) : "Karne okunamadı.")
        + `\n\n📊 AI TRADER hafta: ${w0 && w1 ? pct((w1 / w0 - 1) * 100) : "?"} · 🏛 XU100 hafta: ${pct(xw)}`
        + (p ? `\n💼 Model portföy (${st.mp.date} tarihinden beri): aylık ${pct(p.m.since)} · 3 aylık ${pct(p.q.since)} · XU100 ${pct(p.xSince)}` : "")
        + kuralSatir(st) + "\n\n⚠ Yatırım tavsiyesi değildir.");
    } catch (e) { console.error("Haftalık karne:", e.message); }
  }
  try { if (ok && new Date(Date.now() + 3 * 3600e3).getUTCDay() === 5 && st.lastWeekRep !== weekKey(Date.now())) { const b = await ideasLoad(); if (b && await sendTG(weekReport(st, b))) { st.lastWeekRep = weekKey(Date.now()); await siteSave({}); } } } catch (e) { console.error("Haftalık özet:", e.message); }   /* siteSave: haftalık özet siteye hemen (#172) */
  // YALNIZ seans kapandıktan sonra (≥18:00) "bugün gönderildi" işaretlenir: gün içinde elle test özeti gerçek gün sonunu ATLATMASIN (30 Kasım hatası)
  const _im = (new Date().getUTCHours() * 60 + new Date().getUTCMinutes() + 180) % 1440;
  if (ok) { hMark(st, "eod"); st.lastSummaryDay = istD; if (_im >= closeMin(istD)) st.eodDone = istD; await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); }
  console.log(`Gün sonu özeti ${ok ? "gönderildi" : "GÖNDERİLEMEDİ"}`);
}
// ---------- FİKİR KARNESİ (ABD botundan): gönderilen her fikir kaydedilir, ufku dolunca günlük mumlarla sonuçlanır ----------
// Fikir: { k: AL|TETIK|DONUS|GUCLU, sym, d (giriş günü), e (giriş), s (stop), t (hedef), h (ufuk, işlem günü), conf? }
// Sonuç: giriş gününden SONRAKİ mumlarda önce stop'a bakılır (aynı mumda ikisi = STOP, temkinli), sonra hedef; ufuk dolarsa SÜRE (kapanıştan).
const IDEAS = "eagle_ideas.json", _newIdeas = [];
async function ideasLoad() { const x = await gistGet(IDEAS, { open: [], closed: [] }); return x === READ_FAILED || !x ? null : { open: x.open || [], closed: x.closed || [] }; }
async function ideasAdd(items) {
  if (!items.length) return; const b = await ideasLoad(); if (!b) return;
  const key = i => i.k + ":" + i.sym + ":" + i.d, have = new Set([...b.open, ...b.closed].map(key)), acik = new Set(b.open.map(i => i.k + ":" + i.sym));   /* 2026-12-07 fb: aynı tür + hisse fikri açıkken yeniden yazılmaz (AL her gün "yeni" sayılıyordu → tek düşüş 2–3 stop sayılıyordu: MEGMT, HUNER) */
  let n = 0; for (const i of items) if (!have.has(key(i)) && !acik.has(i.k + ":" + i.sym) && i.e > i.s && i.t > i.e) { b.open.push(i); have.add(key(i)); acik.add(i.k + ":" + i.sym); n++; }
  if (n) await gistPut({ [IDEAS]: { content: JSON.stringify(b) } });
}
async function ideasEval() {
  const b = await ideasLoad(); if (!b) return null;
  const still = [], cache = new Map(), bars = s => cache.get(s) || cache.set(s, fetchDaily(s).catch(() => [])).get(s);   // sembol başına TEK çekim
  for (const i of b.open) {
    const after = (await bars(i.sym)).filter(x => istDayOf(x.ts) > i.d); let res = null;
    for (let n = 0; n < after.length; n++) { const x = after[n];   // cd = sonucun GERÇEKLEŞTİĞİ gün (eskiden verinin son günüydü → 30 günlük karne penceresi kayıyordu)
      if (x.low <= i.s) { res = { r: "STOP", x: i.s, cd: istDayOf(x.ts) }; break; } if (x.high >= i.t) { res = { r: "HEDEF", x: i.t, cd: istDayOf(x.ts) }; break; } if (n + 1 >= i.h) { res = { r: "SÜRE", x: x.close, cd: istDayOf(x.ts) }; break; } }
    if (res) b.closed.push({ ...i, ...res, R: +((res.x - i.e) / (i.e - i.s)).toFixed(2) }); else still.push(i);
  }
  b.open = still; b.closed = b.closed.slice(-2000);   /* 2026-12-11 kullanıcı "KAL/KAPAT verisinin genişliğini arttır": 500 → 2000 sonuç */
  await gistPut({ [IDEAS]: { content: JSON.stringify(b) } });
  return b;
}
const KN = { AL: "🔔 Yeni AL", TETIK: "🎯 Takip tetiği", KV: "⚡ Kısa vade AL", MA20: "📌 MA20 limit", DONUS: "🔄 Dönüş günü", GUCLU: "🚀 Güçlü kapanış", RSI2: "🔄 RSI2 dönüşü", EW: "📐 Elliott", S52: "📈 52 hafta zirvesi" };
function karneText(b, days) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), c = b.closed.filter(x => x.cd >= lim);
  if (!c.length) return `📒 KARNE (${days} gün): henüz sonuçlanan fikir yok · açık ${b.open.length}`;
  const g = {}; for (const x of c) (g[x.k] = g[x.k] || []).push(x);
  return `📒 KARNE (${days} gün · açık ${b.open.length})\n` + Object.entries(g).map(([k, a]) => `${KN[k] || k}: ${a.length} fikir · hedef ${a.filter(x => x.r === "HEDEF").length} · stop ${a.filter(x => x.r === "STOP").length} · süre ${a.filter(x => x.r === "SÜRE").length} · isabet %${Math.round(a.filter(x => x.R > 0).length / a.length * 100)} · ort ${(a.reduce((p, x) => p + x.R, 0) / a.length).toFixed(2)}R`).join("\n");
}
// 📒 CANLI KARNE PANELİ (site): kaynak başına sonuç + birikimli R eğrisi + son sonuçlananlar. R = (çıkış − giriş) / (giriş − stop).
const SRC_TR = k => ({ AL: "🔔 Yeni AL (tarama)", TETIK: "🎯 Takip tetiği", MA20: "📌 MA20 limit", S52: "📈 52 hafta zirvesi", DONUS: "🔄 Dönüş günü", GUCLU: "🚀 Güçlü kapanış", RSI2: "🔄 RSI2" }[k]
  || (k.startsWith("KV:") ? "⚡ " + k.slice(3) : k.startsWith("EW:") ? "📐 Elliott " + ({ W5: "5. dalga", W3: "3. dalga", ABC: "zigzag ABC", TRI: "üçgen" }[k.slice(3)] || k.slice(3)) : k));
function karneStats(b, days = 90) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), c = (b?.closed || []).filter(x => x.cd >= lim && typeof x.R === "number").sort((p, q) => p.cd < q.cd ? -1 : 1), g = {};
  for (const x of c) (g[srcKey(x)] = g[srcKey(x)] || []).push(x);
  const src = Object.entries(g).map(([k, a]) => ({ k, n: SRC_TR(k), c: a.length, h: a.filter(x => x.r === "HEDEF").length, s: a.filter(x => x.r === "STOP").length, z: a.filter(x => x.r === "SÜRE").length,
    w: Math.round(a.filter(x => x.R > 0).length / a.length * 100), r: +(a.reduce((p, x) => p + x.R, 0) / a.length).toFixed(2), sum: +a.reduce((p, x) => p + x.R, 0).toFixed(1) })).sort((p, q) => q.c - p.c);
  let cum = 0; const curve = []; for (const x of c) { cum += x.R; const last = curve.at(-1); if (last && last.d === x.cd) last.v = +cum.toFixed(2); else curve.push({ d: x.cd, v: +cum.toFixed(2) }); }
  return { days, n: c.length, open: (b?.open || []).length, r: c.length ? +(c.reduce((p, x) => p + x.R, 0) / c.length).toFixed(2) : null, w: c.length ? Math.round(c.filter(x => x.R > 0).length / c.length * 100) : null,
    src, curve, kal: kalibre(c.filter(x => x.k === "AL"), x => x.conf, x => x.R), last: c.slice(-15).reverse().map(x => ({ sym: x.sym, k: SRC_TR(srcKey(x)), d: x.d, cd: x.cd, e: x.e, r: x.r, R: x.R })) };
}
// 🔇 KARNEYE GÖRE OTOMATİK SUSTURMA (2026-11-28): son 90 günde ≥20 sonuçlanmış fikri olan kaynağın ortalama R'si ≤ 0 ise kaynak
// mesajlardan / listelerden / "en iyi" sıralamadan çıkar. Fikirleri GÖLGEDE kaydedilmeye devam eder → ort. R > 0'a dönerse kendiliğinden açılır.
// Yeni AL (tarama) ve takip tetiği susturulmaz (AL eşiği tuneMinConf ile ayrıca sıkılaşır).
let _muted = new Set();
const setMuted = st => { if (st?.tem?.rows && Object.keys(st.tem.rows).length >= 40) TEM = st.tem.rows; _muted = new Set(Object.keys(st?.muted || {})); if (st?.viopL?.list?.length >= 30) { VIOPSET.clear(); for (const x of st.viopL.list) VIOPSET.add(x); } };   // durum her yüklendiğinde güncel VİOP listesi
const isMuted = key => _muted.has(key);
// 🧾 /karnem (ABD botundan, 2026-11-30): SENİN kararların (/cikar ile kapanan /ekle pozisyonları) vs bot fikirleri, aynı pencere.
function myKarne(st, b, days = 90) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), L = (st.myLog || []).filter(x => x.d1 >= lim);
  const S = a => a.length ? { n: a.length, w: a.filter(v => v > 0).length, m: a.reduce((p, v) => p + v, 0) / a.length } : null;
  const me = S(L.map(x => x.r)), bot = S((b?.closed || []).filter(x => x.cd >= lim && x.e > 0 && x.x > 0).map(x => (x.x / x.e - 1) * 100));
  const ln = (t, o) => o ? `${t}: ${o.n} işlem · isabet %${Math.round(o.w / o.n * 100)} · ort. ${pct(o.m)}` : `${t}: henüz sonuç yok`;
  let m = `🧾 KARNEM (son ${days} gün)\n${ln("👤 Senin kararların", me)}\n${ln("🦾 Bot fikirleri", bot)}`;
  if (me && bot) m += `\n→ ${me.m >= bot.m ? "Senin kararların botun önünde" : "Bot fikirleri senin önünde"} (fark ${Math.abs(me.m - bot.m).toFixed(2)} puan/işlem)`;
  if (L.length) m += "\n\nSon kararların:\n" + L.slice(-8).reverse().map(x => `• ${x.sym} ${x.e}→${x.x}₺ ${pct(x.r)} (${x.d1})`).join("\n");
  return m + "\n\nKayıt: /ekle SEMBOL FİYAT ile aç, /cikar SEMBOL [FİYAT] ile kapat.";
}
// 📆 HAFTALIK ÖZET + KAL/KAPAT (ABD botundan): Cuma gün sonu + /haftaozet. Kaynak başına 90 gün: n, ort. R, %90 güven aralığı → karar.
function srcVerdict(b, days = 90) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), g = {};
  for (const x of b?.closed || []) if (x.cd >= lim && typeof x.R === "number") (g[srcKey(x)] = g[srcKey(x)] || []).push(x.R);
  return Object.entries(g).map(([k, a]) => { const n = a.length, m = a.reduce((p, v) => p + v, 0) / n, sd = n > 1 ? Math.sqrt(a.reduce((p, v) => p + (v - m) ** 2, 0) / (n - 1)) : 0, h = 1.645 * sd / Math.sqrt(n), lo = m - h, hi = m + h;
    const auto = k === "AL" || k === "TETIK";   // AL/TETİK: eşik ayarıyla (tuneMinConf) yönetilir, susturulmaz
    const v = n < 20 ? "VERİ AZ" : auto ? "EŞİK AYARI" : hi < 0 ? "KAPAT (kanıtlı)" : m <= 0 ? "KAPAT (susturuldu)" : lo > 0 ? "KAL (kanıtlı)" : "KAL (belirsiz)";
    return { k, n, m: +m.toFixed(2), lo: +lo.toFixed(2), hi: +hi.toFixed(2), v }; }).sort((a, b) => b.m - a.m);
}
/* ⚖ KAL / KAPAT (2026-12-11 kullanıcı "genişliğini arttır, gerekirse geriye dönük ölç"): canlı pencere 90 → 365 gün; canlıda <20 sonuç varsa
   karar geriye dönük ölçümden (tools/kv-geri.mjs, aynı kod, ~1,7 yıl) gelir ve "geçmiş" diye yazılır. Susturma (isMuted) yalnız canlı karneyle kalır. */
function kalKapat(b, G = KVGERI) {
  const L = Object.fromEntries(srcVerdict(b, 365).map(x => [x.k, x])), H = Object.fromEntries((G?.V || []).map(x => [x.k, x])), r = x => `${x.n} · R ${x.m} [${x.lo}…${x.hi}]`;
  const K = [...new Set([...Object.keys(L), ...Object.keys(H)])].map(k => { const l = L[k], h = H[k], v = l && l.n >= 20 ? l.v : h ? h.v.replace("(susturuldu)", "(ort. ≤ 0)") + ", geçmişe göre" : l.v; return { k, l, h, v, m: (l && l.n >= 20 ? l : h || l).m }; }).sort((p, q) => q.m - p.m);
  if (!K.length) return "";
  return `\n\n⚖ KAL / KAPAT (ort. R ve %90 güven aralığı · canlı son 365 gün · geçmiş ${G?.pencere || "-"} aynı kodla; ≥20 sonuçla karar)\n` + K.map(x => `${/^KAL/.test(x.v) ? "🟢" : /^KAPAT/.test(x.v) ? "🔴" : "⚪"} ${x.k.replace(/^(KV|EW):/, "")}: canlı ${x.l ? r(x.l) : "yok"} · geçmiş ${x.h ? r(x.h) : "yok"} → ${x.v}`).join("\n");
}
function weekReport(st, b) {
  const wk = weekKey(Date.now()), C = (b?.closed || []).filter(x => x.cd >= wk), cnt = r => C.filter(x => x.r === r).length;
  const eqL = st.equityLog || [], e0 = [...eqL].reverse().find(x => x.d < wk)?.eq, e1 = eqL.at(-1)?.eq;
  let m = `📆 HAFTALIK ÖZET (${wk} haftası)\n🦾 Sonuçlanan bot fikri: ${C.length}${C.length ? ` · hedef ${cnt("HEDEF")} · stop ${cnt("STOP")} · süre ${cnt("SÜRE")} · ort. R ${(C.reduce((p, x) => p + (x.R || 0), 0) / C.length).toFixed(2)}` : ""}`;
  if (e0 > 0 && e1 > 0) m += `\n💼 Sanal trader bu hafta: ${pct((e1 / e0 - 1) * 100)} (${Math.round(e1).toLocaleString("tr-TR")}₺)`;
  const bl = benchLine(st); if (bl) m += "\n" + bl;
  { const nl = nakitLine(nakitKarsi(st)); if (nl) m += "\n" + nl; }
  m += kalKapat(b);
  return m;
}
const srcKey = x => x.k === "KV" ? "KV:" + (x.why || "?") : x.k === "EW" ? "EW:" + (x.src || "?") : x.k;
function muteCalc(b, days = 90, minN = 20) {
  const lim = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), g = {};
  for (const x of b?.closed || []) if (x.cd >= lim && x.k !== "AL" && x.k !== "TETIK" && typeof x.R === "number") (g[srcKey(x)] = g[srcKey(x)] || []).push(x.R);
  const out = {}; for (const [k, a] of Object.entries(g)) { const r = a.reduce((p, v) => p + v, 0) / a.length; if (a.length >= minN && r <= 0) out[k] = { n: a.length, r: +r.toFixed(2) }; }
  return out;
}
const mutedText = m => { const e = Object.entries(m || {}); return e.length ? "🔇 Susturulan kaynaklar (karne: 90 günde ≥20 sonuç, ort. R ≤ 0; düzelirse kendiliğinden açılır): " + e.map(([k, v]) => `${k.replace(/^(KV|EW):/, "")} (${v.n} fikir, ort. R ${v.r})`).join(" · ") : ""; };
// EŞİK AYARI (ABD botundan): son 90 gün ≥20 sonuçlanmış AL fikri olan eşiklerden; mevcut eşikte ort. R ≤ 0 ise ort. R > 0 olan EN DÜŞÜK
// daha yüksek eşik seçilir. Yalnız SIKILAŞIR (bot kendi kendine gevşemez).
function tuneMinConf(b, cur) {
  const lim = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), a = b.closed.filter(x => x.k === "AL" && x.cd >= lim && x.conf != null);
  const st_ = t => { const s = a.filter(x => x.conf >= t); return { n: s.length, r: s.length ? s.reduce((p, x) => p + x.R, 0) / s.length : 0 }; };
  const c = st_(cur); if (c.n < 20 || c.r > 0) return cur;
  for (const t of [75, 85, 90]) if (t > cur) { const s = st_(t); if (s.n >= 20 && s.r > 0) return t; }
  return cur;
}
// MAKRO TAKVİM: TCMB PPK (bot/macro.json) + TÜİK enflasyon (her ayın 3'ü; hafta sonuysa ilk iş günü) 10:00
function macroToday(d) {
  const out = [];
  if ((MACRO.ppk || []).includes(d)) out.push("TCMB faiz kararı 14:00");
  const [y, mo] = d.split("-").map(Number); let c = new Date(Date.UTC(y, mo - 1, 3)); while ([0, 6].includes(c.getUTCDay())) c = new Date(c.getTime() + 864e5);
  if (c.toISOString().slice(0, 10) === d) out.push("TÜİK enflasyon verisi 10:00");
  return out;
}
const istHM = () => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); return +p.find(x => x.type === "hour").value * 60 + +p.find(x => x.type === "minute").value; };
let _staleNote = "", _macroNote = "", _vixNote = "", _vix = null, _egNote = "", _eg = null;
/* 📉 ENDEKSİN GERİSİNDE (ABD "Hisse AL SPY gerisinde → zayıf etiketi", 2026-12-11 #202): son 8 haftada SONUÇLANAN Yeni AL fikirleri aynı günlerde XU100'ün gerisindeyse yeni AL satırlarına temkin bilgisi · ileriye bakmaz (yalnız sonuçlanmış fikir) · KARAR ETKİSİZ · 10 sonuç birikmeden gösterilmez */
export function endeksGeri(closed, xu, now = Date.now()) { const lim = new Date(now - 56 * 864e5).toISOString().slice(0, 10), gun = b => new Date(b.ts + 3 * 3600e3).toISOString().slice(0, 10);
  const px = d => { let v = null; for (const b of xu || []) { if (gun(b) > d) break; v = b.close; } return v; };
  const A = (closed || []).filter(x => x.k === "AL" && x.cd >= lim && x.e > 0 && x.x > 0).map(x => { const a = px(x.d), b = px(x.cd); return a > 0 && b > 0 ? (x.x / x.e - b / a) * 100 : null; }).filter(Number.isFinite);
  if (A.length < 10) return { n: A.length, zayif: false }; const m = A.reduce((p, q) => p + q, 0) / A.length; return { n: A.length, fark: +m.toFixed(1), zayif: m < 0 }; }
const egLine = g => g?.zayif ? `⚠ Son 8 haftada sonuçlanan ${g.n} AL fikri XU100'ün ortalama %${Math.abs(g.fark).toString().replace(".", ",")} gerisinde kaldı: yeni AL'lerde temkin (bilgi, karar etkisiz)` : "";
/* 🐻 XU030 düşüş rejimi (2026-12-08 kullanıcı): kapanış 200 gün ortalamasının altında → "Yeni AL" mesajına "XU030 düşüş rejiminde" satırı; rejim bitince satır yok.
   Ölçüm (portfolio-sim --alolc, 2 yıl, XU100 < MA200): düşüş rejiminde AL isabet %16, ort. R −0,51 (yükselişte %44, +0,11) */
let _x30 = null; async function x30Ayi() { if (_x30 != null) return _x30; try { const c = (await fetchDaily("XU030")).map(b => b.close).filter(v => v > 0); _x30 = c.length >= 200 && c.at(-1) < c.slice(-200).reduce((a, b) => a + b, 0) / 200; } catch { _x30 = false; } return _x30; }
const moversLine = k => { const M = k?.movers; if (!M) return ""; const f = a => a.slice(0, 5).map(r => `${r.sym} ${pct(r.dr)}`).join(", ");
  return `🚀 GÜNÜN HAREKETLİLERİ: yükselen ${f(M.up)}\n   düşen ${f(M.down)}` + (M.vol.length ? `\n   olağandışı hacim: ${M.vol.slice(0, 5).map(r => `${r.sym} ${r.vr}× (${pct(r.dr)})`).join(", ")}` : "") + "\n   (bilgi; gün ≤−%4 düşenler 3 günde piyasanın ~%1.3 gerisinde kalıyor)"; };
const themesMsg = k => !k?.themes?.length ? "🎨 Tema verisi alınamadı." : `🎨 TEMALAR · ${fmtTime()}\n(1 aylık getiriye göre · 1G / 1H / 1A / 3A · eşit ağırlık)\n` + k.themes.map((t, i) => `${i + 1}. ${t.n}: ${pct(t.d1)} / ${pct(t.w1)} / ${pct(t.m1)} / ${pct(t.m3)} · lider ${t.lead}`).join("\n") + "\n\nÖlçüm (5 yıl): en güçlü 3 temanın hisseleri 10g +%0.5, en zayıf 3 temanınki 10g −%0.6.";
// 📅 TAKVİM (The New Money listesi): 30 gün — TCMB/TÜİK (macro.json kuralı) + Borsa MCP ekonomik takvim (TR ve ABD, yüksek önem) + bilanço tarihleri
// (takip listesi, portföy, son taramanın AL hisseleri; get_earnings). Bilgi — işlem kuralı değil.
async function calendarBuild(st) {
  const today = istDayOf(Date.now()), end = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10), ev = [];
  for (let t = Date.now(); ; t += 864e5) { const d = istDayOf(t); if (d > end) break; for (const x of macroToday(d)) ev.push({ d, t: x, c: "TR", k: "makro" }); }
  for (const c of ["TR", "US"]) { const r = await mcpCall("get_economic_calendar", { country: c, period: "1m" }, 25000);
    for (const e of (Array.isArray(r?.events) ? r.events : [])) if (e.date >= today && e.date <= end && (e.importance === "high" || c === "TR")) ev.push({ d: e.date, t: String(e.event || "").replace(/\s+/g, " ").trim(), c, k: "ekonomi", imp: e.importance, prev: e.previous ?? null }); }
  const list = [...new Set([...WATCH.filter(s => !/^X(BANK|U\d{3}|USIN|UMAL|UHIZ)$/.test(s)), ...Object.keys(st?.my || {}), ...(st?.lastScan?.al || [])])].slice(0, 30);
  for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(async s => { const r = await mcpCall("get_earnings", { symbol: s, market: "bist" }, 20000); const d = r?.next_earnings_date;
    if (d && d >= today && d <= new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10)) ev.push({ d, t: `${s} bilanço`, c: "TR", k: "bilanço", sym: s }); }));
  const seen = new Set(); return ev.filter(e => { const key = e.d + e.t; return seen.has(key) ? false : seen.add(key); }).sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0);
}
const calLine = ev => { const soon = ev.filter(e => e.d <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) && (e.k !== "ekonomi" || e.c === "TR" || e.imp === "high"));
  return soon.length ? "📅 7 GÜNLÜK TAKVİM: " + soon.slice(0, 10).map(e => `${e.d.slice(8, 10)}.${e.d.slice(5, 7)} ${e.c === "US" ? "🇺🇸 " : ""}${e.t}`).join(" · ") : ""; };
// 🛰 RİSK RADARI (kullanıcı isteği 2026-11-29) — BİLGİ PANELİ, işlem kararı DEĞİL. Eşikler önceden sabit (standart değerler).
// ÖLÇÜM (5 yıl, radar.mjs; olay = XU100 sonraki 20 günde ≥%10 düşüş, taban TL %12.2 / dolar %17.5): hiçbir gösterge tabandan anlamlı iyi değil
// (en iyisi MOVE 20g +%25: ×1.3 TL / ×1.2 $), düşüşlerin %57–60'ı alarm YOKKEN geldi, 2+ alarm günlerinden sonra 20g getiri ORTALAMADAN İYİ (+%6.0 vs +%3.4).
async function riskRadar(k) {
  const fred = async id => { try { const t = await (await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) })).text();
    return t.trim().split("\n").slice(1).map(l => l.split(",")).filter(r => r[1] && r[1] !== ".").slice(-40).map(r => ({ d: r[0], c: +r[1] })); } catch { return []; } };
  const [hy, nf, mv, tr, xb, xu] = await Promise.all([fred("BAMLH0A0HYM2"), fred("NFCI"), fetchGlobal("^MOVE").catch(() => []), fetchGlobal("TRY=X").catch(() => []), fetchDaily("XBANK").catch(() => []), fetchDaily("XU100").catch(() => [])]);
  const L = (a, b = 0) => a.length > b ? a[a.length - 1 - b].close ?? a[a.length - 1 - b].c : null, f = (v, d = 2) => v == null ? "?" : (+v).toFixed(d), I = [];
  const hyv = L(hy), hy20 = L(hy, 20); I.push({ n: "ABD yüksek getiri spread'i", v: hyv != null ? `%${f(hyv)}${hy20 != null ? ` (20g ${hyv - hy20 >= 0 ? "+" : ""}${f(hyv - hy20)})` : ""}` : "?", a: hyv != null && (hyv > 5 || (hy20 != null && hyv - hy20 >= 0.75)) });
  const nfv = L(nf); I.push({ n: "Finansal koşullar (NFCI)", v: f(nfv), a: nfv != null && nfv > 0 });
  const mvv = L(mv), mv20 = L(mv, 20); I.push({ n: "MOVE (tahvil oynaklığı)", v: mvv != null ? `${f(mvv, 0)}${mv20 ? ` (20g ${pct((mvv / mv20 - 1) * 100)})` : ""}` : "?", a: mvv != null && (mvv > 130 || (mv20 && mvv / mv20 - 1 >= 0.25)) });
  const trv = L(tr), tr5 = L(tr, 5); I.push({ n: "USD/TRY", v: trv != null ? `${f(trv)}${tr5 ? ` (5g ${pct((trv / tr5 - 1) * 100)})` : ""}` : "?", a: trv != null && tr5 && trv / tr5 - 1 >= 0.05 });
  const rel = xb.length > 20 && xu.length > 20 ? ((L(xb) / L(xb, 20)) / (L(xu) / L(xu, 20)) - 1) * 100 : null; I.push({ n: "Bankalar (XBANK) / XU100, 20g", v: rel == null ? "?" : pct(rel), a: rel != null && rel <= -8 });
  const br = k?.br50 ?? null; I.push({ n: "Genişlik: MA50 üstü hisse", v: br == null ? "?" : `%${br}`, a: br != null && br < 30 });
  return { items: I, n: I.filter(x => x.a).length, of: I.filter(x => x.v !== "?").length };
}
const radarLine = R => `🛰 RİSK RADARI: ${R.n}/${R.of} eşik aşıldı · ` + R.items.map(x => `${x.a ? "⚠ " : ""}${x.n} ${x.v}`).join(" · ") + "\n   (bilgi — 5 yıl ölçümü: bu göstergeler BIST düşüşlerini önceden haber vermedi; işlem kararı için kullanılmaz)";
// 🌪 VIX (kullanıcı isteği 2026-11-29): VIX > 25 → uyarı. ÖLÇÜM (5 yıl, BIST günü için önceki ABD kapanışı): VIX>25 günlerinden sonra XU100 10g getirisi
// her dönemde ≥ normal günler (2025+: +%0.90 vs +%0.36 · ≤2023-06: +%4.08 vs +%2.81), 10 günlük en büyük düşüş daha KÖTÜ DEĞİL (−%3.8 vs −%4.1).
// → AI TRADER boyutu OTOMATİK küçültülmez (ölçüm desteklemiyor); yalnız bilgi + temkin uyarısı.
async function vixLoad() { try { const v = await fetchVix(); _vix = v.at(-1)?.close ?? null; } catch { _vix = null; }
  _vixNote = _vix > 25 ? `🌪 VIX ${_vix.toFixed(1)} (>25): küresel risk iştahı düşük; yeni pozisyonda boyutu kendi tercihine göre küçültebilirsin. Ölçüm (5 yıl): bu günlerden sonra BIST 10g getirisi normal günlerden kötü DEĞİL, bot otomatik küçültmez.` : ""; return _vix; }
// SİTE VERİSİ (gist eagle_signals.json): botun ürettiği her şeyin son hali → standalone/bot.html okur (uygulama gist'e YAZMAZ, yalnız okur).
const SITE = "eagle_signals.json", _site = {};
async function siteSave(part) {
  const cur = await gistGet(SITE, {}); if (cur === READ_FAILED || !cur || typeof cur !== "object") return;
  Object.assign(cur, part, { ts: Date.now(), ver: (process.env.GITHUB_SHA || "").slice(0, 7) || cur.ver || null }); if (Object.keys(_siteMsg).length) cur.msg = { ...(cur.msg || {}), ..._siteMsg }; if (_feed.length) { const ids = new Set((cur.feed || []).map(x => x.id)); cur.feed = [...(cur.feed || []), ..._feed.filter(x => !ids.has(x.id))].slice(-80); } await gistPut({ [SITE]: { content: JSON.stringify(cur) } });
}
/* ⏫ YAPIŞKAN AL (2026-12-11 kullanıcı "bugün verilen AL kapanışa kadar listede kalır, yalnız etiketi değişir"): sabah AL olup sonra geç giriş (RSI ≥ 63) ya da teyit süzgecine takılan hisse sessizce kaybolmasın · YALNIZ GÖSTERİM: Eagle Trader, Yeni AL bildirimi ve karne değişmez */
const _PX = {}, _BOS = {}, _Z52 = {};
function gecAL(st, signals) { const m = st?.alIlk?.m; if (!m) return []; const A = new Set(signals.filter(s => s.signal === "AL").map(s => s.sym)), S = new Set(signals.filter(s => s.signal === "SAT").map(s => s.sym));
  return Object.entries(m).filter(([k]) => !A.has(k)).map(([sym, r]) => { const px = _PX[sym] ?? null, ch = px && r.e ? +((px / r.e - 1) * 100).toFixed(1) : null;
    return { sym, ilk: r.h, e: r.e, px, ch, t: r.t, s: r.s, neden: S.has(sym) ? "şimdi SAT" : ch != null && ch > 0 ? "geç kaldı, kovalama" : "teyit zayıfladı, bekle" }; }).sort((a, b) => (b.ch ?? -99) - (a.ch ?? -99)); }
const gecLine = g => `⏫ ${g.sym} · AL ${g.ilk} · ${g.e}₺${g.px != null ? ` → ${+g.px.toFixed(2)}₺ (${g.ch >= 0 ? "+" : ""}%${g.ch})` : ""} · ${g.neden}`;
const siteRow = s => { const l = lv(s); return { sym: s.sym, tier: tierOf(s), e: s.price, t: l.tgt, s: l.stop, conf: s.confidence }; };
const HELP = "🦾 KOMUTLAR\n/durum — AI TRADER anlık\n/performans — işlem istatistiği\n/endeks — XU100 + XU030 yön ve rejim\n/model — model portföy ve getirisi\n/takip — takip listesi (12 hisse/endeks)\n/ekle SEMBOL FİYAT [LOT] — kendi portföyüne ekle (çıkış uyarıları gelir)\n/cikar SEMBOL [FİYAT] — portföyünden çıkar (sonuç /karnem'e işlenir)\n/viop — XU030 endeks vadeli önerisi + pay vadeli kontratlar\n/vadeli ekle F_THYAO1226 uzun 315 2 — VİOP pozisyonu izle (/vadeli · /vadeli sil KOD)\n/varant ekle KOD DAYANAK alim KULLANIM GG.AA.YYYY ORAN FİYAT — varant izle (/varant · /varant sil KOD)\n/faiz 38 — TL faizi (varant/hesaplayıcı)\n/favoriler … — uygulama favorilerini takip uyarılarına ekle (uygulamadan tek dokunuş)\n/metaller — altın · gümüş · paladyum (motor + haberler)\n/karnem — senin kararların vs bot fikirleri\n/lig — strateji ligi (90 gün gerçek sonuç)\n/haftaozet — haftalık özet + kaynakların kal/kapat kararı\n/portfoyum — portföyünün durumu ve çıkış uyarıları\n/alarm SEMBOL FİYAT — fiyat alarmı (seansta 5 dk; /alarm liste · /alarm sil SEMBOL)\n/bildirim … — telefon bildirimini aç (uygulamada 📬 → Bildirim ayarları) · /bildirim sil — kapat\n/temalar — 18 temanın 1G/1H/1A/3A performansı\n/piyasa — günün hareketlileri + temalar\n/takvim — 30 günlük ekonomi ve bilanço takvimi\n/hisse SEMBOL — herhangi bir hisse için trade önerisi + Borsa MCP kartı (analist, teknik, F/K, bilanço) (örn. /hisse THYAO)\n/tara — tüm AL/SAT listesi (giriş · hedef · stop)\n/karne — gönderilen fikirlerin sonucu (HEDEF/STOP/SÜRE, 7 ve 30 gün)\n/kural — etiket kuralları (canlı / onay bekliyor / ölçülüyor) · /kural KOD ac|kapat (kanıtlanan kural yalnız onayınla açılır)\n/yorum SEMBOL — Grok ile X (Twitter) duyarlılığı\n/aitest — AI anahtar testi\n\nNot: bot seansta 15 dk'da bir çalışır → cevap en geç ~15 dk içinde; seans dışında bir sonraki çalışmada.";
// 🌅 AÇILIŞ ÖNCESİ RAPOR (2026-12-08, kullanıcı: "yeni bot açılıştan önce rapor iletsin" + "Açılış yönü tahmini ve yeni al'lar gelsin"): işlem günü 09:45 TEK mesaj; tarama/işlem yok.
// Açılış yönü ÖLÇÜLDÜ (bot/acilis-olc.mjs, 2 yıl saatlik ES=F): S&P vadeli BIST kapanışından (15:00 UTC) beri ≤ −%0,3 → açılış %60 aşağı (taban %33), 3 dönemin üçünde de, plasebo %100.
export function acilisTahmin(es, prevDay, nowMs, O = ACO.P2_ES_gece_03) {   // es: saatlik [{ts, close}] · yalnız KAPANMIŞ mumlar (ölçümle aynı)
  const lim = Date.parse(prevDay + "T15:00:00Z"), a = es.filter(x => x.ts + 3600e3 <= lim).at(-1), b = es.filter(x => x.ts + 3600e3 <= nowMs).at(-1);
  if (!a || !b || b.ts <= a.ts || !(a.close > 0) || !(b.close > 0)) return null;
  const ch = b.close / a.close - 1, k = ch <= -0.003 ? "asagi" : ch >= 0.003 ? "yukari" : "notr", r = O?.[k]; if (!r) return null;
  const yuz = v => `%${Math.round(v * 100)}`, ok = { asagi: "↓ AŞAĞI", yukari: "↑ YUKARI", notr: "→ belirgin değil" }[k];
  const kanit = k === "asagi" ? `açılış ${yuz(r.asagiAcilis)} aşağı (normalde ${yuz(O.taban.asagiAcilis)})` : `açılış ${yuz(1 - r.asagiAcilis)} yukarı`;
  return { k, ch, line: `Açılış yönü: ${ok} · S&P vadeli BIST kapanışından beri ${pct(ch * 100)}\n   2 yıl ölçüm, bu durumda: ${kanit} · ort. boşluk ${pct(r.ortBosluk)}` };
}
const prevTradingDay = day => { let t = Date.parse(day + "T12:00:00Z"); for (let i = 0; i < 10; i++) { t -= 864e5; const d = new Date(t).toISOString().slice(0, 10), w = new Date(t).getUTCDay(); if (w && w !== 6 && !isHoliday(d)) return d; } return null; };
async function runPreopenMode() {
  const st = await gistGet(PAPER_FILE, null), d = istDayOf(Date.now());
  if (!st || st === READ_FAILED || typeof st.cash !== "number") { console.error("Açılış öncesi: gist okunamadı — gönderilmedi"); return; }
  if (st.preDay === d) { console.log("Açılış öncesi raporu bugün zaten gönderildi."); return; }
  const pd = prevTradingDay(d), L = [`🌅 AÇILIŞ ÖNCESİ · ${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`];
  try { const t = acilisTahmin(await fetchRange("ES=F", "60m", "5d"), pd, Date.now()); if (t) L.push(t.line); } catch (e) { console.error("Açılış yönü:", e.message); }
  const chg = r => r.length >= 2 ? (r.at(-1).close / r.at(-2).close - 1) * 100 : null, g = async s => { try { return await fetchGlobal(s); } catch { return []; } };
  const [sp, nq, vx, tr, au, br] = await Promise.all([g("^GSPC"), g("^IXIC"), fetchVix().catch(() => []), g("TRY=X"), g("GC=F"), g("BZ=F")]), px = (r, n = 2) => r.length ? (+r.at(-1).close).toFixed(n) : "?";
  L.push(`ABD dün: S&P 500 ${pct(chg(sp))} · Nasdaq ${pct(chg(nq))} · VIX ${px(vx, 1)}`);
  L.push(`Kur/emtia: USD/TRY ${px(tr)} (${pct(chg(tr))}) · Altın ${px(au, 0)}$ (${pct(chg(au))}) · Brent ${px(br, 1)}$ (${pct(chg(br))})`);
  if (await x30Ayi()) L.push("XU030 düşüş rejiminde");
  try {   /* YENİ AL: dün ilk kez AL olan (önceki gün AL değil) ve son taramada hâlâ AL olan hisselerin HEPSİ · bugünkü motorla yeniden hesap · kullanıcı 2026-12-08: "hacimce ilk 150 önemsiz, AL varsa belirt" → hacim/puan süzgeci YOK */
    const son = new Set(st.lastScan?.al || []), aday = st.alSeen?.d === pd ? (st.alSeen.s || []).filter(x => son.has(x)) : [], rk = x => { const i = syms.indexOf(x); return i < 0 ? 999 : i; };
    const S = (await Promise.all(aday.map(x => scanOne(x).catch(() => null)))).filter(s => s && s.signal === "AL").sort((a, b) => rk(a.sym) - rk(b.sym));
    L.push(S.length ? `\n🔔 YENİ AL (dün, kapanışta hâlâ AL)\n` + S.map(sigLine).join("\n") : "\n🔔 Yeni AL: yok");
  } catch (e) { console.error("Yeni AL:", e.message); }
  try { const C = (await calendarBuild(st)).filter(e => e.d === d); if (C.length) L.push(`\n📅 Bugün: ` + C.slice(0, 8).map(e => `${e.c === "US" ? "🇺🇸 " : "🇹🇷 "}${e.t}`).join(" · ")); } catch (e) { console.error("Takvim:", e.message); }
  try { const R = await riskRadar(await shortTermC()); if (R.n) L.push(`🛰 Risk radarı: ${R.n}/${R.of} eşik · ` + R.items.filter(x => x.a).map(x => `${x.n} ${x.v}`).join(" · ")); } catch (e) { console.error("Risk radarı:", e.message); }
  const ok = await sendTG(L.join("\n"));
  if (ok !== false) { st.preDay = d; await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); try { await siteSave({ pre: { d, m: L.slice(1).join("\n") } }); } catch (e) { console.error("Site (açılış öncesi):", e.message); } }   /* site = Telegram (eşlik testi) */
  console.log(`Açılış öncesi raporu ${ok !== false ? "gönderildi" : "GÖNDERİLEMEDİ"}`);
}
async function runPortfolioMode() {
  const st0 = await gistGet(PAPER_FILE, null), st = (st0 && st0 !== READ_FAILED && typeof st0.cash === "number" && st0.pos) ? st0 : null;
  const ok = await mpSend(st);
  if (ok && st) { st.lastMPWeek = weekKey(Date.now()); await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); }
  console.log(`Model portföy ${ok ? "gönderildi" : "GÖNDERİLEMEDİ"} (hafta ${weekKey(Date.now())})`);
}

// ---------- Ana ----------
async function uniLoad() {   // haftalık hacim evreni (eagle_uni.json) → syms yerinde güncellenir; okunamazsa symbols.json kalır
  const u = await gistGet("eagle_uni.json", null); if (!u || u === READ_FAILED || !Array.isArray(u.list) || u.list.length < 150) return;
  const EX = new Set([...EXCL.list.filter(x => !EXCL.istisna.includes(x)), ...(EXCL.kalici || [])]), L = u.list.filter(x => !EX.has(x)); if (L.length >= 150) { syms.length = 0; syms.push(...L); }
}
async function main() {
  if (!["poll", "live"].includes(process.env.EAGLE_MODE)) await uniLoad().catch(() => {});
  if (process.env.EAGLE_MODE === "portfolio") return runPortfolioMode();
  if (process.env.EAGLE_MODE === "preopen") return runPreopenMode();
  if (process.env.EAGLE_MODE === "summary") return runSummaryMode();
  if (process.env.EAGLE_MODE === "data") {   // push sonrası seans dışı: veri akışı (canlı fiyat + gerekirse grafik hafızası)
    await liveSave().catch(e => console.error("Canlı fiyat:", e.message));
    const ptr = await gistGet("eagle_ptr.json", {}); let age = Infinity;
    try { const r = await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.hist}/raw/h_XU100.json?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }); if (r.ok) age = Date.now() - ((await r.json()).ts || 0); } catch {}
    let miss = false; for (const f of ["h_XPD", "h_XTUMY"]) try { const r = await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.hist}/raw/${f}.json?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) }); miss = miss || !r.ok; } catch {}   /* XTUMY grafik dosyası yoksa da yeniden yaz · CCOLA ayrı tetik yok: günlük olağan tazelemede kendisi tam çekilir */
    if (TG_TOKEN && await setMenuApp(PANEL_URL)) console.log("📊 Telegram menü düğmesi kuruldu");   /* seans dışı push sonrası da (yalnız runPaper'da kalınca hafta sonu hiç kurulmadı) */
    try { const R = ptr?.rt?.id ? await fetch(`https://gist.githubusercontent.com/${process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"}/${ptr.rt.id}/raw/m15.json?t=${Date.now()}`, { signal: AbortSignal.timeout(15000) }).then(r => r.ok ? r.json() : null).catch(() => null) : null;
      if (!R || !Object.keys(R.d || {}).length) await m15Save(false); } catch (e) { console.error("15 dk mum:", e.message); }   /* 15 dk dosyası boşsa seans dışında da yaz (Hisse Tara) */
    try { await ohlcFix(); } catch (e) { console.error("Günlük dosya endeks:", e.message); }   // yeni eklenen varlık (XU030/metaller) dosyası yoksa hemen yaz
    if (ptr && ptr !== READ_FAILED && (age > 20 * 3600e3 || miss)) await histSave().catch(e => console.error("Grafik hafızası:", e.message)); else console.log(`Grafik hafızası taze (${Math.round(age / 36e5)} sa) — yeniden çekilmedi.`);
    return;
  }
  if (process.env.EAGLE_MODE === "poll") {   // ⚡ ~30 sn'de bir (ABD tarafından): yalnız Telegram'a bak; yeni komut varsa komut modu (yoksa gist'e dokunmaz)
    if (!TG_TOKEN || !TG_CHAT) return; const fs = await import("node:fs"), F = "/tmp/eagle_tgoff"; let off = 0;
    if (!fs.existsSync("/tmp/eagle_menu") && await setMenuApp(PANEL_URL)) try { fs.writeFileSync("/tmp/eagle_menu", "1"); } catch {}   /* 📊 menü düğmesi: iş başına bir kez */ try { off = +fs.readFileSync(F, "utf8") || 0; } catch {}
    if (!off) { const s0 = await gistGet(PAPER_FILE, null); off = s0 && s0 !== READ_FAILED ? s0.tgOffset || 0 : 0; }
    let ups = []; try { ups = (await (await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getUpdates?offset=${off}&timeout=0`, { signal: AbortSignal.timeout(10000) })).json()).result || []; } catch { return; }
    if (ups.some(u => String(u.message?.chat?.id) === String(TG_CHAT) && (u.message?.text || "").startsWith("/"))) { process.env.EAGLE_MODE = "cmd"; await main(); }
    if (ups.length) try { fs.writeFileSync(F, String(ups.at(-1).update_id + 1)); } catch {}
    /* 2026-12-06: temel veri (F/K, PD/DD, piyasa değeri, 52H, tahvil geçmişi, altın bağı) seans dışında / hafta sonu da günde bir yazılsın — yalnız canlı modda çağrıldığı için hiç yazılmamıştı */
    { const FD = "/tmp/eagle_fundday", td = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }); let last = ""; try { last = fs.readFileSync(FD, "utf8"); } catch {}
      if (last !== td && GIST_TOKEN && GIST_ID) { await fundRefresh(); try { fs.writeFileSync(FD, td); } catch {} } }
    return;
  }
  if (process.env.EAGLE_MODE === "live") {   // taramalar arası 5 dk: canlı fiyat dosyası + fiyat alarmları + portföy stop/sert düşüş uyarısı
    const S = await liveSave(); await fundRefresh(); if (!S || !isTradingHours()) return;
    const st = await gistGet(PAPER_FILE, null); if (!st || st === READ_FAILED || typeof st.cash !== "number") return;
    const a1 = await quickAlerts(st, S), a2 = await silentCheck(st); if (a1 || a2) await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
    return;
  }
  // KOMUT MODU (seans dışı saatlik tetik): bekleyen Telegram komutu yoksa hemen çık; varsa (gerekiyorsa tarayıp) cevapla.
  // Eskiden komutlar yalnız seans içinde okunuyordu → hafta sonu/gece yazılan /tara Pazartesi'ye kadar cevapsız kalıyordu.
  if (process.env.EAGLE_MODE === "cmd") {
    // TELAFİ: işlem günü 18:20–23:59 arası gün sonu özeti gönderilmemişse (bot o saatte çalışmadıysa) şimdi gönder
    try { const d = new Date(Date.now() + 3 * 3600e3), im = d.getUTCHours() * 60 + d.getUTCMinutes(), istD = d.toISOString().slice(0, 10);
      if (d.getUTCDay() >= 1 && d.getUTCDay() <= 5 && !isHoliday(istD) && im >= closeMin(istD) + 40) { const s0 = await gistGet(PAPER_FILE, null); if (s0 && s0 !== READ_FAILED && s0.eodDone !== istD) { console.log("Gün sonu özeti kaçırılmış — şimdi gönderiliyor."); await runSummaryMode(); } } } catch (e) { console.error("Gün sonu telafisi:", e.message); }
    const st = await gistGet(PAPER_FILE, null);
    if (!st || st === READ_FAILED || !TG_TOKEN || !TG_CHAT) return console.log("Komut modu: gist/Telegram yok.");
    setMuted(st);
    let ups = [];
    try { const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/getUpdates?offset=${st.tgOffset || 0}&timeout=0`, { signal: AbortSignal.timeout(15000) }); ups = (await r.json()).result || []; } catch {}
    const mine = ups.filter(u => String(u.message?.chat?.id) === String(TG_CHAT) && (u.message?.text || "").startsWith("/"));
    if (!mine.length) { if (ups.length) { st.tgOffset = ups.at(-1).update_id + 1; await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } }); } return console.log("Komut modu: bekleyen komut yok."); }
    let signals = [], bearRegime = false;
    if (mine.some(u => /^\/(tara|hisse|takip|start)/i.test(u.message.text))) {   // canlı sinyal gerektirenler → tara
      const sig = await scanAll(), idxRows = await fetchDaily("XU100").catch(() => []), mc = marketContext(sig, idxRows, idxRows.at(-1)?.close ?? null);
      signals = mc.signals; bearRegime = mc.bearRegime;
    }
    await handleCommands(st, { signals, bearRegime });
    return console.log(`Komut modu: ${mine.length} komut işlendi.`);
  }
  const t0 = Date.now();
  console.log("Tarama başlıyor:", syms.length, "sembol");
  const _dm = new Map();   // bu taramada çekilen günlük veri → uygulama için eagle_ohlc.json (ek istek yok)
  try { if (isTradingHours() || !(await gistGet("eagle_ptr.json", {}))?.rt) await m15Save(false); }   /* dosya hiç yoksa seans dışında da ilk kez yaz (Hisse Tara beklemesin) */ catch (e) { console.error("15 dk mum:", e.message); }
  let signals = await scanAll({ gecTut: true, fetchDaily: async s => { const d = await fetchDaily(s); if (d.length) _dm.set(s, d); return d; }, fetchWeekly });
  console.log(`Tarama bitti ${((Date.now() - t0) / 1e3).toFixed(1)}s · geç giriş AL ${signals.filter(s => s.gec).length} (yalnız Eagle) · ${signals.filter(s => !s.gec).length} sinyal (${signals.filter(s => s.signal === "AL" && !s.gec).length} AL, ${signals.filter(s => s.signal === "SAT").length} SAT)`);

  const xuNow = await fetchIndexClose("XU100").catch(() => null);  // endeks (XU100) anlık

  // ---------- GÖRELİ GÜÇ (RS vs XU100) + SEKTÖR LİDERLİĞİ + PİYASA REJİMİ ----------
  const idxRows = await fetchDaily("XU100").catch(() => []);
  // CANLI VERİ DENETİMİ (ABD botundan): seans içinde (10:20 sonrası; Yahoo ~15 dk gecikmeli) XU100'ün son mumu BUGÜN değilse ya da son fiyat
  // 45 dk'dan eskiyse veri bayat → AI TRADER işlem yapmaz, yeni AL bildirimi gitmez, raporda ⛔ satırı (2026-11-28 "bot bugünü görmüyordu" dersi).
  {
    const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }), hm = istHM(), xl = idxRows.at(-1), age = idxRows.t ? (Date.now() - idxRows.t) / 60000 : null;
    if (isTradingHours() && hm >= 620 && hm <= closeMin(todayIst) && (!xl || istDayOf(xl.ts) !== todayIst || (age != null && age > 45)))
      _staleNote = `⛔ VERİ BAYAT: XU100 son veri ${!xl ? "yok" : istDayOf(xl.ts) !== todayIst ? istDayOf(xl.ts) + " tarihli (bugün değil — tatil ya da Yahoo sorunu)" : Math.round(age) + " dk önce"} → bu taramada AI TRADER işlem yapmadı, yeni AL bildirimi gönderilmedi.`;
    await vixLoad();
    const mc_ = macroToday(todayIst); if (mc_.length) _macroNote = "📅 Bugün: " + mc_.join(" · ") + " — açıklama saatine yakın kırılımlara temkinli yaklaş (sahte kırılım riski).";
  }
  const mc = marketContext(signals, idxRows, xuNow);
  signals = mc.signals; const _gecSig = signals.filter(s => s.gec); signals = signals.filter(s => !s.gec);   /* geç giriş AL: listelere/bildirimlere girmez, yalnız Eagle (cfg.gecAl) */
  const { bearRegime, breadth, volScale } = mc;
  console.log(`Rejim: XU100 ${xuNow ?? "?"} vs MA200 ${mc.xuMA200 ? mc.xuMA200.toFixed(0) : "?"} → ${bearRegime ? "DÜŞÜŞ (savunma)" : "NORMAL"}`);
  console.log(`Genişlik(AL%): ${(breadth * 100).toFixed(0)} · piyasa vol %${(mc.sd * 100).toFixed(0)} → risk ölçeği ${volScale}`);
  console.log(`Göreli güç: XU100 60g %${mc.idxRet60.toFixed(1)} · zayıf-RS elenen AL: ${mc.rsCut}`);

  // ---------- HABER-DUYARLI SİNYAL: haberin etkisine göre güveni ayarla ----------
  let news = [];
  try { news = await fetchNews(); } catch (e) { console.error("Haber çekme:", e.message); }
  const newsScores = {};   // sembol -> toplam haber etki skoru
  for (const it of news) {
    try {
      const r = analyzeNewsImpact(it.title || "", it.desc || "");
      // r.all = etkilenen HİSSELERİN HEPSİ (r.affected görüntüleme için ilk 6 → sektör haberi keyfi 6 hisseye gidiyordu)
      for (const [sym, sc] of (r.all || r.affected || [])) newsScores[sym] = (newsScores[sym] || 0) + sc;
    } catch {}
  }
  let adjusted = 0;
  for (const s of signals) {
    const ns = newsScores[s.sym] || 0;
    if (!ns) continue;
    const adj = Math.max(-15, Math.min(15, Math.round(ns * 8)));   // ±15 puan tavan
    // Pozitif haber AL'a +, SAT'a − (haber satışı çürütür); negatif tersi
    s.confidence = Math.max(0, Math.min(99, s.confidence + (s.signal === "AL" ? adj : -adj)));
    s.news = (ns > 0 ? "📰+" : "📰") + ns.toFixed(1);
    adjusted++;
  }
  if (adjusted) {
    // haber ayarından sonra güce göre yeniden sırala
    signals.sort((a, b) => a.signal !== b.signal ? (a.signal === "AL" ? -1 : 1) : b.confidence - a.confidence);
    console.log(`Haber-duyarlı: ${adjusted} sinyal ayarlandı (${news.length} başlık)`);
  }

  // Haberleri Gist'e yaz (app proxy başarısız olursa oradan okur)
  if (GIST_ID && GIST_TOKEN && news.length) {
    try {
      await gistPut({ "eagle_news.json": { content: JSON.stringify({ ts: Date.now(), items: news }) } });
      console.log(`Haber: ${news.length} başlık Gist'e yazıldı`);
    } catch (e) { console.error("Haber Gist:", e.message); }
  }

  // Her run: tara + pozisyon yönet (sessiz, state'e biriktir). Mesaj saat başı gider.
  let st = null;
  if (GIST_ID && GIST_TOKEN) {
    // MCP olay/analist/temel katmanı — yalnız en güçlü 6 AL adayı (hız + fail-safe; bot sunucu-tarafı, CORS yok)
    st = await runPaper([...signals, ..._gecSig], xuNow, bearRegime, null, { breadth, volScale, idxRet60: mc.idxRet60, stale: !!_staleNote, xuPanik: mc.xuPanik, xuHmm: mc.xuHmm }); setMuted(st);
  } else {
    console.log("⚠ Gist yok — AI TRADER atlandı (state kalıcı olmadan paper trading her çalışmada sıfırlanır). GH_GIST_TOKEN + GIST_ID secret'larını ekle.");
  }

  // Telegram komutlarına cevap ver (/durum, /pozisyonlar) — her run
  if (st) await handleCommands(st, { signals, bearRegime });

  // ---------- RAPOR: 30 dk'da bir (tarama 15 dk'da bir; yeni AL ayrıca ANINDA) ----------
  const istHour = +new Date().toLocaleString("en-US", { timeZone: "Europe/Istanbul", hour: "2-digit", hour12: false });
  const istMin = +new Date().toLocaleString("en-US", { timeZone: "Europe/Istanbul", minute: "2-digit" });
  const slot = Math.floor((istHour * 60 + istMin) / 90);   // 90 dk dilimi (2026-12-03: 30 dk → 90 dk, kullanıcı isteği)
  const istDay = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });   // YYYY-MM-DD (İstanbul)
  // manual = elle "Run workflow" (her seferinde rapor). Döngü koşusu (EAGLE_MODE=loop) workflow_dispatch olsa da saatlik raporlar.
  const manual = (process.env.EAGLE_MODE || (process.env.GITHUB_EVENT_NAME === "workflow_dispatch" ? "manual" : "")) === "manual";
  // Anahtar GÜN + yarım saat dilimi (dünün son dilimi sabahın raporunu yutmasın). State yoksa (gist erişilemiyor) her taramada
  // mesaj yerine yaklaşık 30 dk'da bir: yalnız dilimin ilk 15 dk'sındaki tarama.
  const doReport = manual || (st ? (st.lastReportSlot !== slot || st.lastReportDay !== istDay) : ((istHour * 60 + istMin) % 90) < 15);
  let sent = 0;
  // YENİ AL → rapor beklemeden ANINDA bildir (hisse başına günde 1 kez). Rapor taramasında ayrı mesaj atılmaz, HİSSE TARA'da 🆕.
  let newSet = null, dirty = false;
  if (st) {
    if (!st.alSeen || st.alSeen.d !== istDay) st.alSeen = { d: istDay, s: [] };
    /* 2026-12-08 kullanıcı: "Yeni AL" yalnız önceki işlem günü AL OLMAYAN hisse (AL kalan hisse her gün yeniden "yeni" bildiriliyordu: HUNER 1-3-7 Aralık) · ölçüm: tekrar AL kalitesi düşük değil, karar gürültü */
    if (!st.alDay || st.alDay.d !== istDay) { if (st.alDay?.d) st.alPrev = st.alDay.s; st.alDay = { d: istDay, s: [] }; }
    st.alDay.s = [...new Set([...st.alDay.s, ...signals.filter(s => s.signal === "AL").map(s => s.sym)])];
    /* 📒 ETİKET KARNESİ + DÖNME SAYACI (2026-12-11 kullanıcı "hepsini yap"): yapışkan AL etiketi ("geç kaldı, kovalama" …) ve gün içi AL↔SAT dönmeleri günlük arşive → tools/bildirim-olc.mjs ölçer. Yalnız kayıt, karar etkisiz */
    if (st.gecSon?.d && st.gecSon.d !== istDay) { st.gecLog = [...(st.gecLog || []), ...st.gecSon.r].filter(x => Date.parse(istDay) - Date.parse(x.d) < 90 * 864e5).slice(-600); st.gecSon = null; }
    if (st.flip?.d && st.flip.d !== istDay) { st.flipLog = [...(st.flipLog || []), ...Object.entries(st.flip.m).map(([sym, v]) => ({ d: st.flip.d, sym, ...v }))].filter(x => Date.parse(istDay) - Date.parse(x.d) < 90 * 864e5).slice(-1500); st.flip = null; }
    if (isTradingHours()) { if (!st.flip) st.flip = { d: istDay, m: {}, p: {} }; const hh = fmtTime().match(/\d{1,2}:\d{2}/)?.[0] || "";
      for (const s of signals) if (s.signal === "AL" || s.signal === "SAT") { const pv = st.flip.p[s.sym]; if (pv && pv !== s.signal) { const v = st.flip.m[s.sym] || (st.flip.m[s.sym] = { n: 0, h: hh }); v.n++; v.l = hh; } st.flip.p[s.sym] = s.signal; } }
    if (!st.alIlk || st.alIlk.d !== istDay) st.alIlk = { d: istDay, m: {} };
    if (isTradingHours()) for (const s of signals.filter(s => s.signal === "AL")) if (!st.alIlk.m[s.sym]) { const l = lv(s); st.alIlk.m[s.sym] = { h: fmtTime().match(/\d{1,2}:\d{2}/)?.[0] || "", e: s.price, t: l.tgt, s: l.stop }; }
    const prevAL = new Set(st.alPrev || []), seen = new Set(st.alSeen.s), fresh = signals.filter(s => s.signal === "AL" && !seen.has(s.sym) && !prevAL.has(s.sym));
    if (fresh.length) {
      newSet = new Set(fresh.map(s => s.sym)); st.alSeen.s.push(...newSet);
      const minC = st.alertMinConf || 65, _rk = s => { const i = syms.indexOf(s.sym); return i < 0 ? 999 : i; }, al = fresh.filter(s => (s.confidence || 0) >= minC && _rk(s) < 150).sort((a, b) => _rk(a) - _rk(b));   // karneye göre eşik · 2026-12-06: yalnız hacimce ilk 150 (evren hacim sıralı), hacme göre sıralı
      if (!doReport && isTradingHours() && !_staleNote && al.length) { const ayi = await x30Ayi(); await qMsg(st, `🔔 Yeni AL: ${al.map(x => x.sym).join(", ")}` + (ayi ? " · XU030 düşüş rejiminde" : ""), `🔔 YENİ AL SİNYALİ · ${fmtTime()}\n` + (ayi ? "XU030 düşüş rejiminde\n" : "") + al.map(sigLine).join("\n") + (_vixNote ? "\n" + _vixNote : "") + (_macroNote ? "\n" + _macroNote : "") + "\n\n⚠ Yatırım tavsiyesi değildir."); sent++; }
      /* yeni AL telefon bildirimi 90 dk özetinde (kuyruk) */
      if (isTradingHours() && !_staleNote) for (const s of al) { const l = lv(s); _newIdeas.push({ k: "AL", sym: s.sym, d: istDay, e: s.price, s: l.stop, t: l.tgt, h: 10, conf: s.confidence || 0, et: 1, orb: s.orb, ttm: s.ttm }); }   /* orb/ttm: 2026-12-07 etiket ölçümü (karar etkisiz) */
      dirty = true;
    }
  }
  // Son taramanın özeti (gün sonu özeti için): AL/SAT listeleri + takip hisselerinin canlı sinyali
  if (!_staleNote) { try { await ohlcSave(_dm); } catch (e) { console.error("OHLC:", e.message); } }
  try { const S = await liveSave(); if (st && S && isTradingHours() && await quickAlerts(st, S, true)) dirty = true; } catch (e) { console.error("Canlı fiyat:", e.message); }
  try { if (st && isTradingHours() && !_staleNote && await xu30Watch(st)) dirty = true; } catch (e) { console.error("XU030:", e.message); }
  hMark(st, "scan");
  if (st) { st.lastScan = { t: Date.now(), gz: signals.filter(s => tierOf(s).startsWith("GÜÇLÜ")).slice(0, 30).map(siteRow), al: signals.filter(s => s.signal === "AL").map(s => s.sym), sat: signals.filter(s => s.signal === "SAT").map(s => s.sym), w: Object.fromEntries(signals.filter(s => WATCH.includes(s.sym)).map(s => [s.sym, { signal: s.signal, confidence: s.confidence, stopLoss: s.signal === "SAT" ? lv(s).stop : s.stopLoss, target1: s.signal === "SAT" ? lv(s).tgt : s.target1,   /* SAT: motor ham alanı AL yönlü kalıyordu (fb 2026-12-06) */ dip: s.dip, price: s.price, atr: s.atr, pUp: s.pUp, pDn: s.pDn, strongClose: s.strongClose, bigDrop: s.bigDrop, trendUp: s.trendUp, trendDn: s.trendDn }])) }; dirty = true; }
  // BOT DURDU UYARISI (ABD botundan): seans içinde aynı gün önceki çalışmadan 45 dk+ geçtiyse (GitHub zamanlayıcı gecikmesi) bildir
  if (st) {
    const prev = st.lastRunAt;
    if (isTradingHours() && prev && istDayOf(prev) === istDay && Date.now() - prev > 45 * 60000) { await sendTG(`⚠ Bot ${Math.round((Date.now() - prev) / 60000)} dk çalışmadı (GitHub zamanlayıcı gecikmesi) — şimdi yeniden çalışıyor. Bu arada AL/SAT ve stop kontrolleri yapılamadı.`); sent++; }
    st.lastRunAt = Date.now(); dirty = true;
  }
  // ANINDA UYARILAR (seans içinde her tarama): takip listesi tetiği + kapanışa yakın model portföy stop'u — veri bayatsa YOK
  if (st && isTradingHours() && !_staleNote) {
    try { sent += await watchAlerts(signals, bearRegime, st); dirty = true; } catch (e) { console.error("Tetik uyarısı:", e.message); }
    // 🔄 ENDEKS DÖNÜŞÜ (gün içi, günde 1): XU100 bugün dünkü kapanışın ≤%1 altına indi ve şimdi üstünde → anında + o anki en çok toparlananlar
    try {
      const xt = idxRows.at(-1), xp = idxRows.at(-2)?.close;
      if (xt && xp && istDayOf(xt.ts) === istDay && st.revDay !== istDay && xt.low <= xp * 0.99 && xt.close > xp) {
        const k = await shortTermC();
        if (k?.rev) { await qMsg(st, "🔄 Endeks dönüşü", `🔄 ENDEKS DÖNÜŞÜ (gün içi) · ${fmtTime()}\n` + shortTermMsg(k, false, await x30Ayi()) + "\n\nGün içi fiyat (~15 dk gecikmeli); kesin liste gün sonu özetinde.\n⚠ Yatırım tavsiyesi değildir."); st.revDay = istDay; sent++; dirty = true; }
      }
    } catch (e) { console.error("Endeks dönüşü:", e.message); }
    // 📌 MA20 LİMİT DOLDU: dünkü listedeki hisse bugün gün içi MA20 limitine değdi → anında bildirim + karne (giriş = limit, 5 gün)
    if (st.ma20?.items?.length && st.ma20.made < istDay) {
      const hits = [];
      for (const r of st.ma20.items) { if (st.ma20.hit.includes(r.sym)) continue; const b = (await fetchDaily(r.sym).catch(() => [])).at(-1);
        if (b && istDayOf(b.ts) === istDay && b.low <= r.lim) { st.ma20.hit.push(r.sym); hits.push(r); _newIdeas.push({ k: "MA20", sym: r.sym, d: istDay, e: Math.min(r.lim, b.open), s: r.stop, t: r.tgt, h: 5 }); } }
      if (hits.length) { await qMsg(st, `✅ MA20 limit: ${hits.map(r => r.sym).join(", ")}`, `✅ MA20 LİMİT DOLDU · ${fmtTime()}\n` + hits.map(r => `🟢 ${r.sym} · alım ${r.lim}₺ · hedef ${r.tgt}₺ · stop ${r.stop}₺ · en çok 5 gün`).join("\n") + "\n\nÖlçüm: aynı gün piyasaya +%0.61, 3g +%0.57 (limit fiyattan alımda).\n⚠ Yatırım tavsiyesi değildir."); sent++; }
      dirty = true;
    }
    // 17:30 sonrası HER taramada (kapanışa en yakın fiyat); uyarılan hisse st.mp.stopped'da → tekrar yok
    if (istHour * 60 + istMin >= 1050) { try { sent += await mpStops(st); dirty = true; } catch (e) { console.error("Model stop:", e.message); } }
  }
  if (st && dirty && !doReport) await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });   // rapor taramasında aşağıda kaydedilir
  if (_newIdeas.length) { try { await ideasAdd(_newIdeas); } catch (e) { console.error("Fikir karnesi:", e.message); } }

  if (doReport) {
    try { if (st && await flushQ(st)) dirty = true; } catch (e) { console.error("Bildirim kuyruğu:", e.message); }   // son 90 dk'nın birikmiş bildirimleri
    // 1) HİSSE TARA — TÜM AL/SAT (en güçlü 15 ayrıntılı + kalanı kısa liste)
    try { const b = await ideasLoad(); _eg = endeksGeri(b?.closed, idxRows);   /* taramanın zaten yüklediği XU100 günlüğü: ek çekim yok */ _egNote = egLine(_eg); } catch (e) { console.error("Endeks gerisi:", e.message); }
    await sendTG(buildScanMsg(signals, gistErr, newSet, false, gecAL(st, signals))); sent++;
    // 1b) TAKİP LİSTESİ — kullanıcının hisseleri için ayrı trade önerisi mesajı (her raporda)
    try { await sendTG(await watchMsg(signals, bearRegime, st)); sent++; } catch (e) { console.error("Takip listesi:", e.message); }
    try { if (st && !_staleNote && await myAlerts(st, signals)) dirty = true; } catch (e) { console.error("Portföy uyarısı:", e.message); }
    try { if (st && st.lastThemeDay !== st.dayKey) { const tl = themeLine(await shortTermC()); if (tl) { await sendTG(`🌅 GÜNÜN TEMALARI · ${fmtTime()}\n` + tl); st.lastThemeDay = st.dayKey; } } } catch (e) { console.error("Temalar:", e.message); }   // günün ilk raporu (sabah)
    // site verisi: tarama + takip listesi + AI TRADER (her raporda)
    try {
      const gz = s => tierOf(s).startsWith("GÜÇLÜ") ? 0 : 1, w = await watchEval(signals, bearRegime, st);
      await siteSave({ ...(() => { try { const b = benchObj(st); return b ? { bench: b } : {}; } catch { return {}; } })(), istek: istekOzet() || undefined, ...(st?.health ? { health: st.health } : {}), scan: { t: Date.now(), bear: bearRegime, xu: xuNow ?? null, xuMa: mc.xuMA200 ? Math.round(mc.xuMA200) : null, stale: _staleNote || "", macro: _macroNote || "", vix: _vix, vixNote: _vixNote || "",
          al: signals.filter(s => s.signal === "AL").sort((a, b) => gz(a) - gz(b) || b.confidence - a.confidence).map(siteRow),
          sat: signals.filter(s => s.signal === "SAT").sort((a, b) => gz(a) - gz(b) || b.confidence - a.confidence).map(siteRow), bos: Object.values(_BOS).sort((a, b) => a.g - b.g).slice(0, 12), z52: st ? z52Tick(st, _Z52, _PX, xuNow, istDay, isTradingHours() && istHour * 60 + istMin >= 1050) : undefined, gec: (_g => { if (_g.length) st.gecSon = { d: istDay, r: _g.map(x => ({ d: istDay, sym: x.sym, e: x.e, px: x.px, n: x.neden })) }; return _g; })(gecAL(st, signals)), eg: _eg?.zayif ? _eg : undefined },
        takip: w.map(x => ({ sym: x.sym, text: x.text })),
        trader: st ? { nk: nakitKarsi(st) || undefined, closed: (st.trades || []).slice(0, 15).map(t => ({ sym: t.sym, entry: t.entry, exit: t.exit, pnlPct: t.pnlPct, reason: t.reason, open: t.open, close: t.close, setup: t.setup })), cash: st.cash, start: st.start, kilit: kilitOzet(st), pos: Object.entries(st.pos || {}).map(([s, p]) => ({ sym: s, lot: p.lot, entry: p.entry, last: (signals.find(x => x.sym === s) || {}).price || p.entry, sl: p.sl, tp: p.tp, setup: p.setup })) } : null });
    } catch (e) { console.error("Site verisi:", e.message); }

    // 2) AI TRADER durumu (saatlik): yeni pozisyon?, açık pozisyonlar + açılıştan beri K/Z
    if (st) {
      const priceOf = s => signals.find(x => x.sym === s)?.price || st.pos[s]?.last || st.pos[s]?.entry;
      const eq = st.cash + Object.entries(st.pos).reduce((a, [s, p]) => a + p.lot * priceOf(s), 0);
      const portRet = (eq - st.start) / st.start * 100;
      const idxRet = (st.xuStart && xuNow) ? (xuNow - st.xuStart) / st.xuStart * 100 : null;
      const rel = idxRet != null ? portRet - idxRet : null;
      const openLines = Object.entries(st.pos).map(([s, p]) => {
        const cur = priceOf(s), pr = (cur - p.entry) / p.entry * 100;
        return `• ${s} ${p.lot} lot · giriş ${p.entry}₺ → ${cur}₺ · K/Z ${pr >= 0 ? "+" : ""}${pr.toFixed(1)}%`;
      });
      const ho = st.hourOpens || [], hc = st.hourCloses || [];
      let m2 = `📊 AI TRADER — DURUM\n${fmtTime()}\n`;
      m2 += `\n🆕 Son rapordan beri: ${ho.length ? ho.length + " yeni pozisyon açıldı" : "yeni pozisyon açılmadı"}`;
      if (ho.length) m2 += "\n" + ho.join("\n");
      if (hc.length) m2 += `\n\n✅ Son rapordan beri ${hc.length} kapanış:\n` + hc.join("\n");
      m2 += `\n\n📌 Açık pozisyonlar (${openLines.length}/5) — açılıştan beri K/Z:\n` + (openLines.join("\n") || "yok");
      m2 += `\n\n💼 Değer: ${Math.round(eq).toLocaleString("tr-TR")}₺ · Nakit: ${Math.round(st.cash).toLocaleString("tr-TR")}₺`;
      m2 += `\n📈 Toplam getiri: ${portRet >= 0 ? "+" : ""}${portRet.toFixed(2)}%`;
      if (idxRet != null) {
        m2 += `\n🏛 XU100: ${idxRet >= 0 ? "+" : ""}${idxRet.toFixed(2)}%`;
        m2 += `\n⚖️ Endekse relatif: ${rel >= 0 ? "+" : ""}${rel.toFixed(2)}% ${rel >= 0 ? "✅ üstünde" : "🔻 altında"}`;
      }
      m2 += `\n🌐 Rejim: ${bearRegime ? "DÜŞÜŞ — savunma" : "NORMAL"} · genişlik %${Math.round(breadth * 100)} · risk ölçeği ${volScale}${st.eqRisk < 1 ? " · 🛡 kısık (eq MA20 altı)" : ""}` + ewLine();
      const ss = setupStats(st.trades);
      if (Object.keys(ss).length) m2 += "\n🧪 Kurulum (kazanan/toplam): " + Object.entries(ss).map(([k, v]) => `${k} ${v.w}/${v.n}${v.pnl ? ` (${v.pnl >= 0 ? "+" : ""}${Math.round(v.pnl)}₺)` : ""}`).join(" · ");
      const pz = Object.entries(setupPauses(st.trades, st.dayKey));   // neden işlem açılmıyor? → görünür olsun
      if (pz.length) m2 += "\n⏸ Durdurulan kurulum: " + pz.map(([k, v]) => `${k} (son 10 işlem ${v.pnl10}₺ · ${v.daysLeft} gün sonra küçük riskle yeniden denenir)`).join(" · ");
      await sendTG(m2); sent++; await sleep(400);
      // Günde 1 kez performans özeti (beklenti/drawdown/Sharpe/kurulum)
      if (st.lastPerfDay !== st.dayKey && (st.trades || []).length) { await sendTG(perfReport(st)); sent++; st.lastPerfDay = st.dayKey; await sleep(400); }
      // GÜNLÜK AI YORUM — Gemini sentezi + Grok/X duyarlılığı (günde 1; maliyet tavanı)
      const ai = await aiDaily(st, signals, bearRegime);
      if (ai) { await sendTG(ai); sent++; await sleep(400); }
      // raporu kaydet: bu saati işaretle, saatlik birikimi sıfırla
      // POZİSYON TARAMA (1-2 ay · Stage-2) — SADECE BİLGİ, AI TRADER'a/işlemlere ETKİSİ YOK; günde 1
      if (st.lastPosDay !== st.dayKey) {
        st.lastPosDay = st.dayKey;   // başarısız olsa da bugün tekrar deneme (~195 fetch → tek/gün)
        try {
          const pos = await positionScan(syms, idxRows);
          // EN AZ 5 HİSSE (kullanıcı isteği): Stage-2 adayı 5'ten azsa aylık model portföyün ölçülmüş sırasıyla tamamla
          // (düşük oynaklık + MA200 üstü + endeksten güçlü → endeksten en güçlü).
          let fill = [];
          if (pos.length < 5) { const m = await mpData().catch(() => null); if (m) fill = m.monthly.filter(x => !pos.some(p => p.sym === x.sym)).slice(0, 5 - pos.length); }
          if (pos.length || fill.length) {
            const n = pos.length + fill.length;
            let mp = `📅 TUTUŞ LİSTESİ — haftalık (~5 gün) & aylık (~1 ay) — ${n} hisse${pos.length > 12 ? ", en güçlü 12 ayrıntılı" : ""}\n${fmtTime()}\n\n`
              + pos.slice(0, 12).map(p => `${p.sym} @${p.price}₺ · Stage-2 · skor ${p.score} · RS6a ${p.rs >= 0 ? "+" : ""}${p.rs} · ADX ${p.adx} · RSI ${p.rsi}${p.obvUp ? " · OBV↑" : ""} · stop ${p.stop}`).join("\n")
              + (pos.length > 12 ? `\n➕ Diğer ${pos.length - 12}: ` + pos.slice(12).map(p => p.sym).sort().join(", ") : "")   // sessiz kesim yok
              + (fill.length ? (pos.length ? "\n" : "") + fill.map(x => `${x.sym} @${x.price}₺ · ${x.tag} · RS6a ${x.rs >= 0 ? "+" : ""}${x.rs}${x.vol != null ? ` · oynaklık %${x.vol}` : ""} · stop ${x.stop}`).join("\n")
                + `\n(Stage-2 adayı ${pos.length} → en az 5 için aylık model sırasıyla tamamlandı)` : "");
            mp += `\n\n📏 Ölçüm (son 12 ay, 2026-11, bot/hold-backtest.mjs): bu listedeki hisseler piyasayı 5 günde ort. +%0.9, 21 günde +%2.3 geçti (iki yarıda da pozitif). Ayrı haftalık kurallar (geri çekilme, kırılım) piyasayı geçmedi → haftalık ve aylık için en iyi aday bu liste.`;
            mp += `\n\n⚠ Sadece bilgi · AI TRADER bunları İŞLEME ALMAZ.`;
            await sendTG(mp); sent++; await sleep(400);
          }
        } catch (e) { console.error("Pozisyon tarama:", e.message); }
      }
      // ENDEKS TARA — günde 1, 5 endeksi MCP'den tara → eagle_index.json'a yaz (app gist'ten okur, CORS yok)
      if (st.lastIdxDay !== st.dayKey) {
        st.lastIdxDay = st.dayKey;
        try {
          const ix = await scanIndices();
          const nStk = Object.values(ix.indices).reduce((a, v) => a + v.length, 0);
          // MCP boş dönerse (sunucu kapalı/taşındı) eski iyi veriyi BOŞ listeyle ezme
          if (nStk) { await gistPut({ "eagle_index.json": { content: JSON.stringify(ix) } }); console.log(`Endeks taraması yazıldı (${nStk} hisse)`); }
          else console.log("⚠ Endeks taraması boş döndü (MCP) — eski eagle_index.json korunuyor.");
        } catch (e) { console.error("Endeks tarama:", e.message); }
        try { await mcpCacheBuild(st); } catch (e) { console.error("MCP önbelleği:", e.message); }
      } else if (st.mcpPart?.d === st.dayKey && !st.mcpPart.tekrar && st.mcpPart.eksik?.length && Date.now() - st.mcpPart.t > 3600e3) {
        console.log(`MCP önbelleği yarımdı: ${st.mcpPart.eksik.length} eksik kalem bir kez daha deneniyor`); st.mcpPart.tekrar = true;
        try { await mcpCacheBuild(st, st.mcpPart.eksik); } catch (e) { console.error("MCP önbelleği (tekrar):", e.message); }
      }
      // HABER PUANI ARŞİVİ — günde 1 kayıt (gün içinde son rapor kazanır), son 180 gün. Amaç: ileride "haber puanı kazandırıyor mu"
      // ölçülebilsin (geçmiş haber saklanmıyordu → hiç ölçülemiyordu). Gist okunamazsa YAZILMAZ (mevcut arşiv ezilmesin).
      if (Object.keys(newsScores).length) {
        try {
          const ar = await gistGet(NEWS_ARCH, { days: {} });
          if (ar !== READ_FAILED && ar && typeof ar === "object") {
            ar.days = ar.days || {};
            ar.days[istDay] = Object.fromEntries(Object.entries(newsScores).filter(([, v]) => Math.abs(v) >= 0.05).map(([k, v]) => [k, +v.toFixed(2)]));
            const ks = Object.keys(ar.days).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 180))) delete ar.days[k];
            await gistPut({ [NEWS_ARCH]: { content: JSON.stringify(ar) } });
          }
        } catch (e) { console.error("Haber arşivi:", e.message); }
      }
      // MODEL PORTFÖY yedeği: Pazartesi 08:00 gönderimi kaçtıysa haftanın İLK seans raporunda gönder (haftada 1)
      if (isTradingHours() && !_staleNote && st.lastMPWeek !== weekKey(Date.now())) { try { if (await mpSend(st)) { st.lastMPWeek = weekKey(Date.now()); sent++; } } catch (e) { console.error("Model portföy:", e.message); } }
      st.lastReportHour = istHour; st.lastReportSlot = slot; st.lastReportDay = istDay; st.hourOpens = []; st.hourCloses = [];
      await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
      console.log(`Rapor gönderildi · değer ~${Math.round(eq)}₺ · getiri ${portRet.toFixed(2)}% · poz ${openLines.length}`);
    }
  } else {
    console.log(`${istHour}:${istMin >= 30 ? "30" : "00"} dilimi raporu zaten gönderildi — sessiz tarama/yönetim. Birikim: ${(st?.hourOpens || []).length} açılış, ${(st?.hourCloses || []).length} kapanış.`);
  }

  console.log(`${sent} Telegram mesajı gönderildi. Toplam ${((Date.now() - t0) / 1e3).toFixed(1)}s`);
}
// Doğrudan çalıştırınca tetikle; import edilince (test harness) tetikleme.
const _entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === _entry) {
  main().catch(async e => {
    console.error("FATAL:", e);
    try { await sendTG("⚠ EAGLE EYE bot HATASI: " + (e?.message || e)); } catch {}
    process.exit(1);
  });
}
export const _setWatchCache = v => { _wCache = v; };   // yalnız test
export { shortCore, vLev, kalKapat };
export { ideasAdd, ideasEval, ideasLoad, karneText, tuneMinConf, macroToday };
export { hMark, silentCheck, xu100List, eqFill, goldLink, tbHist, fundRefresh, xu30Gate, qMsg, flushQ, intRetro, marginOf, futPx, futVal, temRefresh, viopCodes, xiCore, xiStats, xiLine, bsm, hvRank, hvNow, viopExp, posEval, posAlerts, viopRefresh, viopCode, assetSig, assetLine, xu30Watch, myKarne, srcVerdict, weekReport, liveSave, quickAlerts, benchObj, benchLine, histSave, ohlcSave, themeCore, themeLine, calendarBuild, calLine, mcpCacheBuild, riskRadar, radarLine, vixLoad, myEval, myMsg, karneStats, costPct, divFlags, candlePatterns, tierOf, rsi2Core, kvList, wma200Status, wmaScan, paCore, zigzag, mcpReco, mcpRecoMsg, mcpStock, vadePicks, vadeMsg, trendFlags, muteCalc, setMuted };
export { runPaper, heldInfo, sigLine, watchMsg, watchAlerts, ideaFor, daySummary, modelStatus, HELP, shortTerm, shortTermMsg, scanOne, scanAll, marketContext, perfStats, setupStats, disabledSetups, setupPauses, riskMult, setupOf, sendTG, buildScanMsg, mcpEnrich, scanIndices, aiDaily, handleCommands };
