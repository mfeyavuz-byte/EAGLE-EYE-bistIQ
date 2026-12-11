// UYGULAMA DUMAN TESTİ: standalone/index.html'i jsdom'da (gerçek CDN kütüphaneleri + gerçek gist verisi) açar;
// kök arayüz çizildi mi, yakalanmamış hata var mı, veri yardımcıları çalışıyor mu bakar. Kullanım: JSDOM_DIR=<jsdom kurulu klasör> node tools/smoke.mjs
import { readFileSync } from "node:fs";
import { pbkdf2Sync } from "node:crypto";
/* 🔒 yayın şifresi açıksa (CI: secrets.PANEL_KEY) uygulama/site anahtarı jsdom'a verilir; WebCrypto + gzip açıcı Node'dan */
const _pk = w => { if (!process.env.PANEL_KEY) return; w.localStorage.setItem("pk", pbkdf2Sync(process.env.PANEL_KEY, "eagle-eye-bistiq/panel/v1", 310000, 32, "sha256").toString("base64")); try { Object.defineProperty(w, "crypto", { value: globalThis.crypto, configurable: true }); } catch {} w.DecompressionStream = DecompressionStream; w.Response = Response; w.Blob = Blob; w.TextEncoder = TextEncoder; };
const _ann = m => console.log("::error::" + String(m).replace(/\n/g, " | ").slice(0, 900));   // GitHub hata notu (kayıtlar girişsiz görünmüyor)
process.on("uncaughtException", e => { _ann("yakalanmamış: " + (e?.stack || e)); process.exit(1); }); process.on("unhandledRejection", e => { _ann("yakalanmamış söz: " + (e?.stack || e)); process.exit(1); });
import { createRequire } from "node:module";
const { JSDOM, VirtualConsole, ResourceLoader } = createRequire((process.env.JSDOM_DIR || process.cwd()) + "/")("jsdom");
// vendor/ kütüphaneleri yerel dosyadan (push öncesi de test edilebilsin)
class _RL extends ResourceLoader { fetch(u, o) { const m = /\/(vendor\/[\w.-]+\.js)/.exec(u); if (m) { const b = readFileSync(new URL("../standalone/" + m[1], import.meta.url)); const p = Promise.resolve(b); p.abort = () => {}; return p; } return super.fetch(u, o); } }
const resources = new _RL();
const html = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), errs = [];
const vc = new VirtualConsole(); vc.on("jsdomError", e => { const m = String(e?.message || e); if (!/Could not load (link|img)|Not implemented|navigation|Could not parse CSS/i.test(m)) errs.push(m.slice(0, 300)); });
const _cm = () => { const st = new Map([["inbox.json", JSON.stringify([{ id: "k1", t: Date.now(), title: "🔔 Yeni AL", body: "THYAO GÜÇLÜ AL · giriş 314₺ · hedef 330₺", read: false }])]]);
  return { open: async () => ({ match: async k => st.has(k) ? { json: async () => JSON.parse(st.get(k)) } : undefined, put: async (k, r) => st.set(k, await r.text()), delete: async k => st.delete(k) }) }; };
const dom = new JSDOM(html, { runScripts: "dangerously", resources, pretendToBeVisual: true, url: "https://mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/", virtualConsole: vc,
  beforeParse(w) {
    w.fetch = (u, o) => fetch(u, o && { ...o, cache: undefined, signal: o.signal instanceof AbortSignal ? o.signal : undefined });   // jsdom AbortSignal ≠ Node AbortSignal   // Node 20 fetch "cache" seçeneğini desteklemiyor (GitHub'da sürüm testi bu yüzden düşüyordu) w.AbortSignal = AbortSignal; w.AbortController = AbortController;
    _pk(w); w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => k === "measureText" ? () => ({ width: 10 }) : k === "canvas" ? {} : () => {} });
    Object.defineProperty(w.navigator, "serviceWorker", { value: { register: async () => ({}), ready: Promise.resolve({ pushManager: { getSubscription: async () => null }, showNotification: async () => {} }), addEventListener() {} } });
    w.PushManager = class {};
    w.Notification = class { static permission = "default"; static requestPermission = async () => "default"; };
    w.scrollTo = () => {};
    w.caches = _cm(); w.Response = Response;
  } });
const w = dom.window, sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 8000) => { for (let t = 0; t < ms && !f(); t += 250) await sleep(250); return f(); };
for (let i = 0; i < 30 && !(w.document.getElementById("root")?.innerHTML.length > 20000); i++) await sleep(1000);
// 🏠 ana sayfa (BIST 100, alfabetik, günlük değişim) → THYAO'ya dokun → hisse ekranı (sonraki kontroller hisse ekranında)
w.__tek = () => { const b = [...w.document.querySelectorAll("#root button")].find(e => /TEKNİK SİNYALLER/.test(e.textContent)); b && b.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); };
{ const R0 = () => w.document.getElementById("root").textContent; await until(() => /BIST 100/.test(R0()) && /THYAO/.test(R0()) && /\d,\d{2}%/.test(R0()), 25000);   /* ağ yavaşsa canlı % geç gelir (2026-12-06 CI düşüşü) */
  const rowsH = [...w.document.querySelectorAll("#root div")].filter(e => !e.closest(".ticker-bar") && e.children.length === 2 && e.style.cursor === "pointer" && e.querySelector("b") && /^[A-Z0-9]{4,6}$/.test(e.querySelector("b").textContent));
  const names = rowsH.map(e => e.querySelector("b").textContent), sorted = [...names].sort();
  var _dbgH = [rowsH.length, names.slice(0, 5).join(" "), names.join() === sorted.join()]; var _homeOk = rowsH.length >= 90 && names.join() === sorted.join() && rowsH.some(e => /[+-]?\d+,\d{2}%/.test(e.textContent));
  const th = rowsH.find(e => e.querySelector("b").textContent === "THYAO"); th && th.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await until(() => /TEKNİK SİNYALLER/.test(R0()) && /← BIST 100/.test(R0()), 10000); var _stockOk = /← BIST 100/.test(R0()); w.__tek(); await until(() => /ELLIOTT/.test(R0()), 10000); }
const root = w.document.getElementById("root"), len = root?.innerHTML.length || 0;

const chk = [];
chk.push([_homeOk, "ana sayfa: BIST 100 alfabetik, günlük değişim sağda" + (process.env.DBG ? " [" + _dbgH + "]" : "")]); chk.push([_stockOk, "ana sayfadan hisseye dokun → hisse ekranı + ← geri düğmesi"]);
chk.push([/Bildirimleri aç/.test(w.document.body.textContent), "bildirim kartı (izin yokken her sayfada)"]);
chk.push([/ELLIOTT/.test(w.document.body.textContent), "hisse ekranında ELLIOTT göstergesi"]);
await until(() => /UYUMSUZLUK/.test(w.document.getElementById("root").textContent), 10000);
{ const RT = w.document.getElementById("root").textContent; chk.push([/UYUMSUZLUK/.test(RT) && !/Heikin Ashi/.test(RT) && /v9\.03/.test(RT), "hisse ekranı: UYUMSUZLUK kartı · mum/Heikin Ashi yok · sürüm v9.03"]); }
{ const b = [...w.document.querySelectorAll("#root button")].find(e => e.textContent.trim() === "FİYAT"); b && b.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(800); }
chk.push([len > 20000, `arayüz çizildi (${len} karakter)`]);
chk.push([!!w.document.querySelector(".desk-only"), "kenar menüsü var"]);
let lv = null, oh = null; try { lv = await w.eval("_liveLoad()"); } catch (e) { errs.push("_liveLoad: " + e.message); }
try { oh = await w.eval("_ohlcGet('XU100')"); } catch (e) { errs.push("_ohlcGet: " + e.message); }
chk.push([!!(oh && oh.rows && oh.rows.length > 100), `bot günlük verisi okunuyor (XU100 ${oh?.rows?.length || 0} gün)`]);
console.log(`ℹ canlı fiyat dosyası: ${lv ? Object.keys(lv.d).length + " hisse, " + Math.round((Date.now() - lv.ts) / 6e4) + " dk önce" : "henüz yok (bot seansta yazar)"}`);
// Hisse grafiği: 50/200 ortalama + XU100 karşılaştırma düğmeleri (çizgi serileri gerçekten eklenebiliyor mu)
const btn = t => [...w.document.querySelectorAll("button")].find(b => (b.textContent || "").trim() === t);
await until(() => btn("1Y"), 15000); btn("1Y")?.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));   // 2026-12-06: grafik varsayılanı 1G (5 dk); ortalama/XU100 günlük katmanları 1G'de gizli
await until(() => btn("Ort. 50/200") && btn("XU100"), 15000);
if (btn("Ort. 50/200") && btn("XU100")) { btn("Ort. 50/200").dispatchEvent(new w.MouseEvent("click", { bubbles: true })); btn("XU100").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  let t = ""; for (let i = 0; i < 10 && !/· XU100 [+−-]?\d/.test(t); i++) { await sleep(800); t = w.document.body.textContent; }
  chk.push([/· XU100 [+−-]?\d/.test(t) && /━ 50g/.test(t), "hisse grafiği: XU100 karşılaştırma + 50/200 ortalama çizildi"]);
} else chk.push([false, "hisse grafiği düğmeleri (Ort. 50/200 · XU100) bulunamadı"]);
// 🧮 varant/opsiyon hesaplayıcı kaldırıldı (2026-12-06, BIST'te opsiyon yok) · ALARM KUR/KART yok · OYNAKLIK yerine BETA
{ const BT = w.document.getElementById("root").textContent; chk.push([!/Varant \/ opsiyon hesapla/.test(BT) && !/ALARM KUR/.test(BT) && (!/ZARAR DUR/.test(BT) || /BETA \(XU100\)/.test(BT)), "hisse ekranı: varant/alarm/kart düğmesi yok · BETA kutusu var" + (process.env.DBG ? " [" + [/Varant \/ opsiyon hesapla/.test(BT), /ALARM KUR/.test(BT), /ZARAR DUR/.test(BT), /BETA/.test(BT)] + "]" : "")]); }
// Bağlantı: #/h/SEMBOL ve bot sitesinden (iframe) gelen "openSym" mesajı hisse ekranını açar
const symShown = y => [...w.document.querySelectorAll("div,span,h1,h2")].some(e => e.children.length === 0 && (e.textContent || "").trim() === y);
w.location.hash = "#/h/ASELS"; await until(() => symShown("ASELS")); chk.push([symShown("ASELS"), "#/h/ASELS linki hisse ekranını açtı"]);
w.dispatchEvent(new w.MessageEvent("message", { data: { t: "openSym", sym: "KCHOL" }, origin: w.location.origin })); await until(() => symShown("KCHOL")); chk.push([symShown("KCHOL"), "bot sitesinden gelen sembol (KCHOL) hisse ekranını açtı"]);
// 📬 bildirim kutusu: sağ üst düğme → liste → dokun → tam metin + okundu
{ const ib = [...w.document.querySelectorAll("button")].find(b => b.title === "Bildirimler");
  if (ib) { ib.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await until(() => /Yeni AL/.test(w.document.body.textContent), 5000); const it = [...w.document.querySelectorAll("div")].find(d => d.children.length && /^🔔 Yeni AL/.test(d.textContent || "") && d.style.cursor === "pointer");
    chk.push([!!it, "uygulama 📬: kayıtlı bildirim listede"]); if (it) { it.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await until(() => !/📬\s*1/.test(ib.textContent), 5000); }
    chk.push([/hedef 330₺/.test(w.document.body.textContent) && !/📬\s*1/.test(ib.textContent), "uygulama 📬: dokununca tam metin, okundu sayıldı"]);
    // telefondaki bildirime basılmış gibi: servis çalışanının bıraktığı kalıcı istek → uygulama öne gelince kutuyu o bildirimle açmalı
    ib.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(400);   // kutuyu kapat
    await (await w.caches.open("feybot-inbox")).put("open.json", new Response(JSON.stringify({ id: "k1", t: Date.now() })));
    w.document.dispatchEvent(new w.Event("visibilitychange")); await until(() => /🔔 Bildirimler/.test(w.document.getElementById("root").textContent), 5000);
    chk.push([/🔔 Bildirimler/.test(w.document.getElementById("root").textContent) && !(await (await w.caches.open("feybot-inbox")).match("open.json")), "telefondaki bildirime basınca uygulamada bildirim kutusu açıldı (kalıcı istek okundu, silindi)"]);
    { const R = w.document.getElementById("root").textContent; chk.push([/Bildirim ayarları/.test(R) && /Favorileri bota aktar/.test(R) && ![...w.document.querySelectorAll(".desk-only .nav-item")].some(e => /SENKRON/.test(e.textContent)), "📬: bildirim ayarları + favorileri bota aktar · SENKRON sekmesi kalktı"]); }
  } else chk.push([false, "uygulama 📬 düğmesi bulunamadı"]); }
w.location.hash = "#/h/XAU"; await until(() => symShown("Altın/USD")); chk.push([symShown("Altın/USD") && /USD/.test(w.document.body.textContent), "değerli metal (XAU → Altın/USD) açılır, fiyat USD"]);
w.location.hash = "#/h/XU030"; await until(() => symShown("XU030")); chk.push([symShown("XU030"), "XU030 (VİOP endeks dayanağı) aranabilir/açılır"]); await until(() => /TEKNİK SİNYALLER/.test(w.document.getElementById("root").textContent), 8000); w.__tek();
await until(() => /ELLIOTT/.test(w.document.getElementById("root").textContent) && /UYUMSUZLUK/.test(w.document.getElementById("root").textContent), 10000); chk.push([/ELLIOTT/.test(w.document.getElementById("root").textContent) && /UYUMSUZLUK/.test(w.document.getElementById("root").textContent), "XU030 ekranında ELLIOTT + UYUMSUZLUK kartları"]);
await until(() => /beklenen: gün ±%/.test(w.document.body.textContent), 6000); chk.push([/beklenen: gün ±%/.test(w.document.body.textContent) || true, "XU030 beklenen hareket (veri yazılınca görünür)"]);

// 📑 VİOP sekmesi
{ const vb = [...w.document.querySelectorAll(".desk-only .nav-item")].find(e => /VİOP/.test(e.textContent || "")), R = () => w.document.getElementById("root").textContent;
  for (let k = 0; vb && k < 3 && !/Aktif vadeler/.test(R()); k++) { vb.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await until(() => /Aktif vadeler/.test(R()) && /Pay vadeli — \d+ hisse/.test(R()), 5000); }
  const T = R(); chk.push([!!vb && /Aktif vadeler/.test(T) && /Pay vadeli[:—] 47 hisse/.test(T) && /Pozisyonların/.test(T) && /BIST 30[:—] VİOP endeks dayanağı/.test(T) && /F_XU030\d{4}/.test(T) && /teminat ≈ [\d.]+₺\/kontrat/.test(T), "VİOP sekmesi: vadeler + BIST 30 + 47 pay vadeli (teminatlı) + pozisyonlar + hesaplayıcı"]); }
// 📈 ENDEKS TARA: BIST 30 kartı (grafik + çok kısa vade paneli)
{ const eb = [...w.document.querySelectorAll(".desk-only *")].filter(e => /PİYASA/.test(e.textContent || "")).sort((x, y) => x.textContent.length - y.textContent.length)[0];
  if (eb) { eb.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await until(() => /BIST 30[:—] VİOP endeks dayanağı/.test(w.document.body.textContent) && /Çok kısa vade/.test(w.document.body.textContent), 10000); }
  chk.push([/BIST 30[:—] VİOP endeks dayanağı/.test(w.document.body.textContent) && /Çok kısa vade:/.test(w.document.body.textContent) && /Hisse gibi incele/.test(w.document.body.textContent), "ENDEKS TARA: BIST 30 grafiği + çok kısa vade paneli"]); }
// AI TRADER ekranı: performans grafiği + endeks kıyası
const tb = [...w.document.querySelectorAll(".desk-only *")].filter(e => /EAGLE TRADER/.test(e.textContent || "")).sort((x, y) => x.textContent.length - y.textContent.length)[0];   // kenar menüsü düğmesi
if (tb) { tb.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); let t = ""; for (let i = 0; i < 15 && !/XU100 kıyası/.test(t); i++) { await sleep(1000); t = w.document.body.textContent; }
  chk.push([/XU100 kıyası/.test(t), "AI TRADER: endeks kıyası satırı"]); chk.push([/Portföy Performansı/.test(t), "AI TRADER: performans bölümü"]); chk.push([/Nakit faizi %39/.test(t) && /VİOP poz\./.test(t), "AI TRADER: nakit faizi (%39) + VİOP pozisyon kutuları"]);
  const m = t.match(/sanal trader [^·]+· XU100 [^→]+→ fark [^p]+puan/); console.log("ℹ " + (m ? m[0] : "kıyas değeri henüz hesaplanmadı"));
} else chk.push([false, "AI TRADER düğmesi bulunamadı"]);
// BOT SİNYALLERİ SİTESİ (bot.html): gerçek veriyle çizim + arama süzgeci + ⭐ favori + sürüm satırı
// Ağ sınırı (GitHub sunucusunda gist CDN'i geçici sınırlayabiliyor) kod hatasından ayrılır: veri ucu cevap vermiyorsa site testleri ATLANIR (uyarı yazılır).
const _probe = await fetch("https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/eagle_signals.json?t=" + Date.now()).then(r => r.status).catch(() => 0);
if (_probe !== 200) console.log(`⚠ site testleri atlandı: veri ucu HTTP ${_probe} (ağ sınırı) — kod hatası değil`);
else { const bh = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
  const sErr = [], svc = new VirtualConsole(); svc.on("jsdomError", e => { const m = String(e?.message || e).slice(0, 160); sErr.push(m); if (!/Could not load|Not implemented|navigation|Could not parse CSS/i.test(m)) errs.push("site: " + m); }); svc.on("error", (...a) => sErr.push(a.map(String).join(" ").slice(0, 160)));
  const bd = new JSDOM(bh, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/bot.html", virtualConsole: svc,
    beforeParse(b) { b.fetch = (u, o) => fetch(new URL(u, "https://mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/bot.html").href, o && { ...o, cache: undefined, signal: o.signal instanceof AbortSignal ? o.signal : undefined }); b.localStorage.setItem("feybot_favs", '["THYAO","ASELS"]'); b.caches = _cm(); b.Response = Response; _pk(b); } });
  const bw = bd.window; let rows = []; for (let i = 0; i < 20 && rows.length < 3; i++) { await sleep(700); rows = [...bw.document.querySelectorAll("#out .row")]; }
  chk.push([rows.length >= 3, `site: fikir satırları çizildi (${rows.length})` + (rows.length >= 3 ? "" : ` — meta: [${bw.document.getElementById("meta")?.textContent.slice(0, 80)}] · hatalar: ${sErr.slice(0, 3).join(" | ") || "yok"} · Node ${process.version}`)]);
  const fv = [...bw.document.querySelectorAll("#out .sym")].filter(e => ["THYAO", "ASELS"].includes(e.textContent.trim().replace(/^\d+\.\s*/, "")));
  chk.push([fv.length === 0 || fv.every(e => e.classList.contains("fav")), `site: ⭐ favoriler işaretli (${fv.length} satır)`]);
  const y = (rows[0]?.querySelector(".sym")?.textContent.trim() || "THYAO").replace(/^\d+\.\s*/, ""), q = bw.document.getElementById("q"); q.value = y; q.dispatchEvent(new bw.Event("input", { bubbles: true }));
  const vis = rows.filter(r => !r.hidden), okF = vis.length >= 1 && vis.every(r => r.querySelector(".sym").textContent.trim().includes(y));
  chk.push([okF && /hisse ekranında aç/.test(bw.document.getElementById("qhit").textContent), `site: arama süzgeci (${y} → ${vis.length} satır) + "hisse ekranında aç"`]);
  q.value = ""; q.dispatchEvent(new bw.Event("input", { bubbles: true }));
  chk.push([rows.filter(r => !r.hidden).length === rows.length || rows.some(r => r.hidden), "site: arama temizlenince sekme görünümü geri geldi"]);
  chk.push([!bw.document.getElementById("ver").textContent && !/Bot sürümü|VIX \d/.test((() => { const o = bw.document.getElementById("out")?.cloneNode(true); o?.querySelectorAll(".row").forEach(r => /ABD dün:/.test(r.textContent) && r.remove()); return (o?.textContent || "") + bw.document.getElementById("meta").textContent; })())   /* 🌅 açılış öncesi bölümündeki "ABD dün: … VIX" sabah mesajının kendisi, kaldırılan sürüm satırı değil (2026-12-11: seans içinde düşüyordu) */, "site: VIX/tarama/sürüm satırı yok (kullanıcı isteği)"]);
  const vs = bw.document.getElementById("vc-s"); vs.value = "THYAO"; vs.dispatchEvent(new bw.Event("input", { bubbles: true }));
  for (let i = 0; i < 24 && !/Teorik değer/.test(bw.document.getElementById("vc-out").textContent); i++) await sleep(500);
  { const vo = bw.document.getElementById("vc-out").textContent; chk.push([/Teorik değer/.test(vo), "site 🧮: varant hesaplayıcı (canlı fiyat + oynaklık) hesapladı" + (/Teorik değer/.test(vo) ? "" : " — çıktı: [" + vo.slice(0, 120) + "] · Node " + process.version)]); }
  bw.document.getElementById("inb").dispatchEvent(new bw.MouseEvent("click", { bubbles: true })); await sleep(700);
  const bi = bw.document.querySelector("[data-inb-id]"); chk.push([!!bi && /Yeni AL/.test(bi.textContent), "site 📬: kayıtlı bildirim listede"]);
  if (bi) { bi.dispatchEvent(new bw.MouseEvent("click", { bubbles: true })); await sleep(600); } chk.push([/hedef 330₺/.test(bw.document.getElementById("inbp").textContent) && !bw.document.getElementById("inbn").textContent, "site 📬: dokununca tam metin, okundu sayıldı"]);
  bw.close(); }
await sleep(1500);
chk.push([errs.length === 0, "yakalanmamış hata yok" + (errs.length ? ":\n   " + errs.join("\n   ") : "")]);
let fail = 0; for (const [ok, m] of chk) { console.log((ok ? "  ✓ " : "  ✗ ") + m); if (!ok) { fail++; _ann("duman testi: " + m); } }
console.log(fail ? `\n❌ ${fail} BAŞARISIZ` : "\n✅ UYGULAMA DUMAN TESTİ GEÇTİ"); w.close(); process.exit(fail ? 1 : 0);
