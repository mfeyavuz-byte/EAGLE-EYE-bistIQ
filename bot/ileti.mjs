// EAGLE EYE bot — ileti.mjs: Telegram + gist + web push G/Ç, ortak sabitler (TG/gist anahtar adları ortamdan okunur, değer burada değil).
// bot/run.mjs'ten davranış değiştirmeden taşındı (2026-12-13, kullanıcı onayı); run.mjs aynı adları dışa vermeye devam eder.
import { isSealed, sealFiles, unseal } from "./seal.mjs";
import { sendPush, vapidKeys } from "./webpush.mjs";

const TG_TOKEN = process.env.TG_TOKEN || "";
const TG_CHAT  = process.env.TG_CHAT  || "";
const GIST_TOKEN = process.env.GH_GIST_TOKEN || "";
const GIST_ID    = process.env.GIST_ID || "";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let _tgLast = 0;
/* 📨 SİTE = TELEGRAM (2026-12-08, #172): sitede bölümü olmayan 5 otomatik mesajın SON metni siteye de yazılır (siteSave birleştirir). Kişisel mesajlar (portföy, alarm) GİRMEZ. */
const _SM = { kural: /^🟡 KURAL KANITLANDI/, canli: /^🚦 CANLI KURAL AÇILDI/, ai: /^🦾 GÜNLÜK AI YORUM/, hafta: /^📆 HAFTALIK ÖZET/, tutus: /^📅 TUTUŞ LİSTESİ/ }, _siteMsg = {};
export function siteMsgTut(text) { const t = String(text || ""); for (const [k, re] of Object.entries(_SM)) if (re.test(t)) _siteMsg[k] = { t: Date.now(), m: t.slice(0, 3500) }; return _siteMsg; }
/* 🔕 TELEGRAM SESSİZ YEDEK (2026-12-10, kullanıcı "evet yalnız acil + akşam özeti yap"): Telegram'a yalnız komut yanıtları, acil uyarılar
   (fiyat alarmı / portföy · model stop / anlık uyarı / sistem uyarısı / bot hatası) ve akşam gün sonu özeti gider. Gerisi site + uygulama 📬 + telefon bildiriminde.
   Susturulan mesaj "gönderildi" sayılır (true): günlük işaretler bozulmaz, tekrar denenmez. TG_HEPSI=1 eski davranış (test). */
export const TG_ACIL = /^(⚡ ANLIK UYARI|⚠ PORTFÖY UYARISI|🛑 MODEL PORTFÖY STOP|🩺 SİSTEM UYARISI|⚠ EAGLE EYE bot HATASI|⚠ Bot \d)/u;
let _tgKomut = false;
export const setTgKomut = v => { _tgKomut = v; };   // ESM: başka modülden atama için (bölme 2026-12-13)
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
          body: JSON.stringify({ chat_id: TG_CHAT, text: p, disable_web_page_preview: true, ...(o.reply_markup && p === parts.at(-1) ? { reply_markup: o.reply_markup } : {}) }),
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
// 📵 #340: aboneliği biten cihaz listeden silinir → sessiz kalmasın, Telegram'a bir kez haber (silindiği için ikinci kez gelmez)
export const cihazMetin = (gone, kalan) => (gone > 0 ? `🩺 SİSTEM UYARISI · 📵 ${gone} cihazda telefon bildirimi kapandı (abonelik bitti)\nKalan cihaz: ${kalan}. Yeniden açmak için uygulamada 🔔 düğmesine dokun.` : null);
async function pushAll(st, title, body, tag = "eagle") {
  if (!st?.push?.length || !vapidKeys()) return 0; let n = 0; const keep = [];
  const pid = Date.now().toString(36), ts = Date.now();   /* 📲 TESLİM KARNESİ (ABD, 2026-12-11 #204): her bildirim kimlikle; telefon aldığını kendi gelen kutusuna yazar, uygulama karşılaştırır (gist'e yazmaz) */
  const res = []; for (const sub of st.push) { const r = await sendPush(sub, { title, body: String(body).slice(0, 300), tag, url: "./", pid, ts }); res.push(r); if (r === "ok") n++; if (r !== "gone") keep.push(sub); }
  st.pushLog = [...(st.pushLog || []).filter(x => ts - x.t < 14 * 864e5), { p: pid, t: ts, ti: String(title).slice(0, 50), ok: n }].slice(-300);
  st.push = keep; st.pushLast = { t: Date.now(), title: String(title).slice(0, 60), ok: n, gone: res.filter(r => r === "gone").length, err: res.filter(r => r === "err").length, cihaz: keep.length };
  { const m = cihazMetin(st.pushLast.gone, keep.length); if (m) await sendTG(m).catch(e => console.error("[cihaz]", e?.message || e)); }
  return n;   // 🩺 son gönderim sonucu (/durum, uygulama)
}
// 💼 KİŞİSEL PORTFÖY (kullanıcı isteği 2026-11-29): /ekle SEMBOL FİYAT [LOT] · /cikar SEMBOL · /portfoyum. st.my = { SYM: { e, lot, d } }.
// Her hisse için YALNIZ ölçülmüş çıkış uyarıları: bot SAT/GÜÇLÜ SAT · gün ≤−%4 (3g −%1.25) · RSI negatif uyumsuzluk + boyun (3g −%0.64) ·
// Elliott itki bitti (20g −%2.9) / üçgen aşağı · 200 HMA aşağı kırılım (8h −%2.4) · girişin %8 altı (stop). Uyarı yoksa "✅ tut".
const SITE = "eagle_signals.json", _site = {};
async function siteSave(part) {
  const cur = await gistGet(SITE, {}); if (cur === READ_FAILED || !cur || typeof cur !== "object") return;
  Object.assign(cur, part, { ts: Date.now(), ver: (process.env.GITHUB_SHA || "").slice(0, 7) || cur.ver || null }); if (Object.keys(_siteMsg).length) cur.msg = { ...(cur.msg || {}), ..._siteMsg }; if (_feed.length) { const ids = new Set((cur.feed || []).map(x => x.id)); cur.feed = [...(cur.feed || []), ..._feed.filter(x => !ids.has(x.id))].slice(-80); } await gistPut({ [SITE]: { content: JSON.stringify(cur) } });
}
/* ⏫ YAPIŞKAN AL (2026-12-11 kullanıcı "bugün verilen AL kapanışa kadar listede kalır, yalnız etiketi değişir"): sabah AL olup sonra geç giriş (RSI ≥ 63) ya da teyit süzgecine takılan hisse sessizce kaybolmasın · YALNIZ GÖSTERİM: Eagle Trader, Yeni AL bildirimi ve karne değişmez */

export { GIST_ID, GIST_TOKEN, READ_FAILED, TG_CHAT, TG_TOKEN, _site, gistErr, gistGet, gistPut, pushAll, sendTG, siteSave, sleep };
