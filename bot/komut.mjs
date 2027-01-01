// EAGLE EYE bot — komut.mjs: Telegram komutları (handleCommands) + yardım metni + durum/istek satırları.
// bot/run.mjs'ten davranış değiştirmeden taşındı (2026-12-13, kullanıcı onayı); run.mjs aynı adları dışa vermeye devam eder.
import { fposSatir, fposSite, hesapDeger } from "./fpos-site.mjs";
import { onayMesaji } from "../tools/istek-lib.mjs";
import ALLSYMS from "./allsymbols.json" with { type: "json" };
import BAYR from "./bayraklar.json" with { type: "json" };
import { fetchDaily, fetchRange, fetchSpark, yahooHeadlines } from "./data.mjs";
import { ETIKET, etiketKarne, karneSatir } from "./etiket.mjs";
import { bayrakKomut, kuralListe } from "./kural.mjs";
import { kararOzet, kararlar } from "./karartakvim.mjs";
import { hesapKomut, gunlukEkle, gunlukKarne, sabahBrifing, fetchGeceRejim, kararAksiyon, kararButonlari, kiyasKomut, kaymaKarne, kasaMutabakat, onay15Analiz, onay15CanliAB } from "./yeni-ozellik.mjs";
import { llmDiag } from "./llm.mjs";
import { GUVENLI, kayit } from "./kanit.mjs";   // 🛡 #305
import { anSummary, mcpCall, mcpHealth, mcpRows } from "./mcp.mjs";
import { parseSub, sendPush, vapidKeys } from "./webpush.mjs";
import { readFileSync as _rfs } from "node:fs";
import { TG_CHAT, TG_TOKEN, gistPut, sendTG, setTgKomut, sleep } from "./ileti.mjs";
import { VIOPSET, ideaFor, istDayOf, shortTermC } from "./analiz.mjs";
import { buildScanMsg, fmtTime, viopCodes } from "./tara.mjs";
import { PAPER_FILE, _kapi, pct, perfReport, posEval, viopExp } from "./trader.mjs";
import { viopCode, xiCore } from "./kayit.mjs";
import { anLine, assetLine, assetSig, calendarBuild, hMark, hvNow, ideasLoad, karneText, moversLine, mpPerf, myMsg, srcVerdict, themeLine, watchEval, weekReport } from "./ozet.mjs";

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
const xiLine = (x, S) => !x ? "" : `⚡ ÇOK KISA VADE (5 dk, ~15 dk gecikmeli): RSI ${x.rsi} · Bollinger %${x.bbp ?? "?"} · EMA9/21 ${x.tr > 0 ? "yukarı" : "aşağı"}${x.ev ? ` · son dönüş: ${x.ev.k} ${x.ev.dir > 0 ? "↑" : "↓"} ${x.ev.ago ? x.ev.ago + " dk önce" : "şimdi"}` : " · son 1 saatte dönüş yok"}`
  + ` · Elliott (5 dk): ${x.ew ? `${x.ew.d > 0 ? "↑" : "↓"} ${x.ew.why}` : "formasyon yok"}` + (S && S.length ? `\n   ölçüm (60 gün): ${S.some(r => r.ok) ? "tutarlı kural: " + S.filter(r => r.ok).map(r => `${r.k} ${r.dk} dk %${r.hit}`).join(", ") : `isabet %${Math.min(...S.map(r => r.hit))}–${Math.max(...S.map(r => r.hit))} → kenar yok, işlem sinyali değil (bilgi)`}` : "");
// 🩺 SİSTEM SAĞLIĞI (ABD tarafından): son tarama / canlı fiyat / komut / gün sonu zamanları (st.health) → site kartı; seansta tarama 35 dk susarsa uyarı (2 saatte en çok 1)
// GÜNLÜK AI YORUM (günde 1). Grok sonucu ARTIK MESAJDA AYRI SATIR. Eskiden: (a) GEMINI anahtarı yoksa Grok hiç çağrılmıyordu,
// (b) Grok yalnız Gemini'nin girdisiydi → Gemini başarısızsa parası ödenen Grok sonucu çöpe gidiyordu, (c) hatalar hiç görünmüyordu.
// Dönüş: Telegram mesaj metni | null.
function buildStatus(st) {
  const priceOf = p => p.last || p.entry;
  const eq = hesapDeger(st), vl = fposSite(st).map(fposSatir);
  const portRet = (eq - st.start) / st.start * 100;
  const lines = Object.entries(st.pos).map(([s, p]) => {
    const cur = priceOf(p), pr = (cur - p.entry) / p.entry * 100;
    return `• ${s} ${p.lot} lot · ${p.entry}₺→${cur}₺ · K/Z ${pr >= 0 ? "+" : ""}${pr.toFixed(1)}%`;
  });
  let m = `📊 AI TRADER — DURUM (anlık)\n${fmtTime()}\n`;
  m += `\n💼 Değer: ${Math.round(eq).toLocaleString("tr-TR")}₺ · Nakit: ${Math.round(st.cash).toLocaleString("tr-TR")}₺`;
  m += `\n📈 Toplam getiri: ${portRet >= 0 ? "+" : ""}${portRet.toFixed(2)}%`;
  m += `\n\n📌 Açık pozisyonlar (${lines.length}/5):\n` + (lines.join("\n") || "yok") + (vl.length ? `\n\n📜 VİOP (${vl.length}):\n` + vl.join("\n") : "");
  const io = istekOzet(); if (io) m += `\n\n${istekSatir(io)}`;
  return m;
}
// 📋 İSTEK UYUMU CANLIDA (2026-12-08, ABD'den): istek defteri (repo .claude/istek/defter.jsonl) → /durum + site sağlık kartı. ✅ yalnız kullanıcının "#N tamam" mesajıyla.
export function istekOzet(txt) { try { const L = (txt ?? _rfs(new URL("../.claude/istek/defter.jsonl", import.meta.url), "utf8")).trim().split("\n").filter(Boolean).map(l => JSON.parse(l)), c = k => L.filter(x => (x.durum === "tamam" ? "teslim" : x.durum) === k).length;
  return { onay: c("onay"), teslim: c("teslim"), acik: c("acik") }; } catch { return null; } }
// 📲 TELEGRAM'DAN ONAY (2026-12-08, ABD önerisi 6): kullanıcının kendi sohbetinden "#N tamam" → st.istekOnay; yerelde istek.mjs onay-tg deftere işler (teslimden sonra olan)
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
  setTgKomut(true); try {   /* 🔕 komut yanıtları her zaman Telegram'a */
  for (const u of updates) {
    off = u.update_id + 1;
    if (u.callback_query && String(u.callback_query.message?.chat?.id) === String(TG_CHAT)) {
      const cq = u.callback_query, m = /^karar:(onayla|beklet):(.+)$/.exec(cq.data || "");
      if (m) {
        const res = kararAksiyon(st, `${m[1]} ${m[2]}`, kararlar(st), new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }));
        await fetch(`https://api.telegram.org/bot${TG_TOKEN}/answerCallbackQuery`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ callback_query_id: cq.id, text: (res || "İşlendi").slice(0, 180) }), signal: AbortSignal.timeout(10000) }).catch(() => {});
        if (res) { await sendTG(res); replied++; await sleep(300); }
      }
      continue;
    }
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
    } else if (txt === "/karar") {
      const a = raw.trim().split(/\s+/).slice(1).join(" "), K = kararlar(st), act = kararAksiyon(st, a, K, new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }));
      await sendTG(act || kararOzet(st), act ? {} : { reply_markup: kararButonlari(K) }); replied++; await sleep(300);
    } else if (txt === "/hesap") {
      await sendTG(hesapKomut(raw.trim().split(/\s+/).slice(1).join(" "), hesapDeger(st), VIOPSET)); replied++; await sleep(300);
    } else if (txt === "/gunluk" || txt === "/günlük") {
      const a = raw.trim().split(/\s+/).slice(1), d = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
      await sendTG(/^ekle$/i.test(a[0] || "") ? gunlukEkle(st, a.slice(1).join(" "), d) : gunlukKarne(st)); replied++; await sleep(300);
    } else if (txt === "/brifing") {
      const gece = await fetchGeceRejim().catch(() => null), posN = Object.keys(st.pos || {}).length, fN = Object.keys(st.fpos || {}).length;
      await sendTG(sabahBrifing({ rejim: ctx.bearRegime ? "DÜŞÜŞ" : "NORMAL", gece, acikRisk: `${posN} hisse + ${fN} VİOP`, makro: [], kararlar: kararlar(st) })); replied++; await sleep(300);
    } else if (txt === "/kiyas" || txt === "/kıyas") {
      const [, s1, s2] = raw.trim().split(/\s+/), a = (s1 || "").toUpperCase().replace(/\.IS$/, ""), b = (s2 || "").toUpperCase().replace(/\.IS$/, "");
      if (!a || !b) await sendTG("Kullanım: /kiyas THYAO PGSUS");
      else {
        const [rA, rB] = await Promise.all([fetchRange(a, "1d", "6mo").catch(() => []), fetchRange(b, "1d", "6mo").catch(() => [])]);
        const sigA = (ctx.signals || []).find(x => x.sym === a), sigB = (ctx.signals || []).find(x => x.sym === b);
        await sendTG(kiyasKomut(a, b, rA, rB, sigA, sigB));
      }
      replied++; await sleep(300);
    } else if (txt === "/kayma") {
      await sendTG(kaymaKarne(st)); replied++; await sleep(300);
    } else if (txt === "/mutabakat") {
      const m = kasaMutabakat(st, hesapDeger(st));
      await sendTG(m.ok ? `✅ Kasa mutabakatı tamam (fark ${m.fark >= 0 ? "+" : ""}${m.fark.toLocaleString("tr-TR")}₺ · %${m.farkPct})` : m.metin); replied++; await sleep(300);
    } else if (txt === "/onay15") {
      const pxMap = Object.fromEntries((ctx.signals || []).map(x => [x.sym, x.price]));
      await sendTG(onay15Analiz(st, sy => pxMap[sy] || st.pos?.[sy]?.last || 0).metin + "\n" + onay15CanliAB(st).metin); replied++; await sleep(300);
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
      // 🛡 #305: Grok/X yorumu kanıt paketine bağlanamaz (okunan X gönderileri uygulamaca doğrulanamaz) → güvenli yanıt, Grok çağrılmaz (ücret yok)
      const sym = (raw.split(/\s+/)[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!sym) await sendTG("Kullanım: /yorum SEMBOL  (örn. /yorum ASELS)");
      else { kayit("/yorum " + sym, "X gönderileri doğrulanamaz (kanıt paketi kurulamaz)"); await sendTG(`🐦 ${sym}: ${GUVENLI}\nNeden: Grok'un okuduğu X gönderileri uygulama tarafından doğrulanamıyor. Hisse verisi için /hisse ${sym}.`); }
      replied++; await sleep(300);
    } else if (txt.startsWith("/")) {   // bilinmeyen komut → sessiz kalma, yardımı gönder
      await sendTG(`❓ "${raw.split(/\s+/)[0]}" komutunu tanımıyorum.\n\n` + HELP); replied++; await sleep(300);
    }
  }
  } finally { setTgKomut(false); }
  st.tgOffset = off; if (replied) hMark(st, "cmd");
  await gistPut({ [PAPER_FILE]: { content: JSON.stringify(st) } });
  if (replied) console.log(`${replied} Telegram komutu yanıtlandı.`);
}

// PİYASA BAĞLAMI — main() ve portföy simülatörü AYNI kodu kullanır: rejim (XU100 < MA200 → savunma), genişlik (AL oranı),
// piyasa vol ölçeği, göreli güç (RS vs XU100 60g) + zayıf-RS AL elemesi (dip hariç), sektör gücü. Sinyaller yerinde
// zenginleşir (rs, secStrong); filtrelenmiş dizi döner.
// 🚨 Piyasa geneli erken uyarı satırı: dedektörün bugün tetiklendiği hisse oranı ≥ 2 × 2 yıllık ortalama (bot/erken-uyari.json). Yalnız ölçümde isabeti ≥%65 olanlar:
// dağıtım günleri (▼ isabet %75, 20 gün XTUMY −%13,5) · Supertrend yukarı dönüşü (▲ %65, +%3,5). Yeni mesaj DEĞİL: rapordaki rejim satırına eklenir (bildirim-politikasi).
async function watchMsg(signals, bearRegime, st) {
  const w = await watchEval(signals, bearRegime, st);
  return `🎯 TAKİP LİSTESİ · ${fmtTime()}\n\n` + w.map(x => x.text).join("\n\n") + "\n\n⚠ Yatırım tavsiyesi değildir.";
}
// TETİK UYARISI: tetik seviyesi ALTINDAN ÜSTÜNE geçince (önceki taramada altındaydı) anında; hisse başına günde 1.
async function modelStatus(st) {
  const p = await mpPerf(st);
  if (!p) return "💼 Henüz kayıtlı model portföy yok — her Pazartesi 08:00'de gelir.";
  return `💼 MODEL PORTFÖY — ${st.mp.date} tarihinden beri (stop yiyen 🛑 stop fiyatından)\n${fmtTime()}\n\n🗓 AYLIK: ${pct(p.m.since)} (bugün ${pct(p.m.day)})\n` + p.m.rows.join("\n")
    + `\n\n📆 3 AYLIK: ${pct(p.q.since)} (bugün ${pct(p.q.day)})\n` + p.q.rows.join("\n") + `\n\n🏛 XU100 aynı dönem ${pct(p.xSince)} · bugün ${pct(p.xDay)}\n⚠ Yatırım tavsiyesi değildir.`;
}
// 📲 TELEFON BİLDİRİMİ (Web Push, 2026-11-29): ana ekrana eklenmiş uygulamaya doğrudan. Abonelik uygulamadan /push ile gelir (st.push, en çok 5 cihaz).
// Gönderilenler: yeni AL (seans), portföy çıkış uyarısı, gün sonu özeti başlığı. Biten abonelik (404/410) silinir. VAPID_PRIVATE secret yoksa sessizce kapalı.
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
const themesMsg = k => !k?.themes?.length ? "🎨 Tema verisi alınamadı." : `🎨 TEMALAR · ${fmtTime()}\n(1 aylık getiriye göre · 1G / 1H / 1A / 3A · eşit ağırlık)\n` + k.themes.map((t, i) => `${i + 1}. ${t.n}: ${pct(t.d1)} / ${pct(t.w1)} / ${pct(t.m1)} / ${pct(t.m3)} · lider ${t.lead}`).join("\n") + "\n\nÖlçüm (5 yıl): en güçlü 3 temanın hisseleri 10g +%0.5, en zayıf 3 temanınki 10g −%0.6.";
// 📅 TAKVİM (The New Money listesi): 30 gün — TCMB/TÜİK (macro.json kuralı) + Borsa MCP ekonomik takvim (TR ve ABD, yüksek önem) + bilanço tarihleri
// (takip listesi, portföy, son taramanın AL hisseleri; get_earnings). Bilgi — işlem kuralı değil.
const HELP = "🦾 KOMUTLAR\n/durum — AI TRADER anlık\n/performans — işlem istatistiği\n/endeks — XU100 + XU030 yön ve rejim\n/model — model portföy ve getirisi\n/takip — takip listesi (12 hisse/endeks)\n/ekle SEMBOL FİYAT [LOT] — kendi portföyüne ekle (çıkış uyarıları gelir)\n/cikar SEMBOL [FİYAT] — portföyünden çıkar (sonuç /karnem'e işlenir)\n/viop — XU030 endeks vadeli önerisi + pay vadeli kontratlar\n/vadeli ekle F_THYAO1226 uzun 315 2 — VİOP pozisyonu izle (/vadeli · /vadeli sil KOD)\n/varant ekle KOD DAYANAK alim KULLANIM GG.AA.YYYY ORAN FİYAT — varant izle (/varant · /varant sil KOD)\n/faiz 38 — TL faizi (varant/hesaplayıcı)\n/favoriler … — uygulama favorilerini takip uyarılarına ekle (uygulamadan tek dokunuş)\n/metaller — altın · gümüş · paladyum (motor + haberler)\n/karnem — senin kararların vs bot fikirleri\n/lig — strateji ligi (90 gün gerçek sonuç)\n/haftaozet — haftalık özet + kaynakların kal/kapat kararı\n/portfoyum — portföyünün durumu ve çıkış uyarıları\n/alarm SEMBOL FİYAT — fiyat alarmı (seansta 5 dk; /alarm liste · /alarm sil SEMBOL)\n/bildirim … — telefon bildirimini aç (uygulamada 📬 → Bildirim ayarları) · /bildirim sil — kapat\n/temalar — 18 temanın 1G/1H/1A/3A performansı\n/piyasa — günün hareketlileri + temalar\n/takvim — 30 günlük ekonomi ve bilanço takvimi\n/hisse SEMBOL — herhangi bir hisse için trade önerisi + Borsa MCP kartı (analist, teknik, F/K, bilanço) (örn. /hisse THYAO)\n/tara — tüm AL/SAT listesi (giriş · hedef · stop)\n/karne — gönderilen fikirlerin sonucu (HEDEF/STOP/SÜRE, 7 ve 30 gün)\n/kural — etiket kuralları (canlı / onay bekliyor / ölçülüyor) · /kural KOD ac|kapat (kanıtlanan kural yalnız onayınla açılır)\n/yorum SEMBOL — Grok ile X (Twitter) duyarlılığı\n/aitest — AI anahtar testi\n\nNot: bot seansta 15 dk'da bir çalışır → cevap en geç ~15 dk içinde; seans dışında bir sonraki çalışmada.";
// 🌅 AÇILIŞ ÖNCESİ RAPOR (2026-12-08, kullanıcı: "yeni bot açılıştan önce rapor iletsin" + "Açılış yönü tahmini ve yeni al'lar gelsin"): işlem günü 09:45 TEK mesaj; tarama/işlem yok.
// Açılış yönü ÖLÇÜLDÜ (bot/acilis-olc.mjs, 2 yıl saatlik ES=F): S&P vadeli BIST kapanışından (15:00 UTC) beri ≤ −%0,3 → açılış %60 aşağı (taban %33), 3 dönemin üçünde de, plasebo %100.

export { HELP, handleCommands, mcpStock, modelStatus, myKarne, watchMsg, xiLine };
