// UYGULAMA DUMAN TESTİ: standalone/index.html'i jsdom'da (gerçek CDN kütüphaneleri + gerçek gist verisi) açar;
// kök arayüz çizildi mi, yakalanmamış hata var mı, veri yardımcıları çalışıyor mu bakar. Kullanım: JSDOM_DIR=<jsdom kurulu klasör> node tools/smoke.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { JSDOM, VirtualConsole } = createRequire((process.env.JSDOM_DIR || process.cwd()) + "/")("jsdom");
const html = readFileSync(new URL("../standalone/index.html", import.meta.url), "utf8"), errs = [];
const vc = new VirtualConsole(); vc.on("jsdomError", e => { const m = String(e?.message || e); if (!/Could not load (link|img)|Not implemented|navigation|Could not parse CSS/i.test(m)) errs.push(m.slice(0, 300)); });
const dom = new JSDOM(html, { runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, url: "https://mfeyavuz-byte.github.io/EAGLE-EYE-bistIQ/", virtualConsole: vc,
  beforeParse(w) {
    w.fetch = (u, o) => fetch(u, o); w.AbortSignal = AbortSignal; w.AbortController = AbortController;
    w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
    w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => k === "measureText" ? () => ({ width: 10 }) : k === "canvas" ? {} : () => {} });
    Object.defineProperty(w.navigator, "serviceWorker", { value: { register: async () => ({}), ready: Promise.resolve({ pushManager: { getSubscription: async () => null }, showNotification: async () => {} }), addEventListener() {} } });
    w.PushManager = class {};
    w.Notification = class { static permission = "default"; static requestPermission = async () => "default"; };
    w.scrollTo = () => {};
  } });
const w = dom.window, sleep = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 30 && !(w.document.getElementById("root")?.innerHTML.length > 20000); i++) await sleep(1000);
const root = w.document.getElementById("root"), len = root?.innerHTML.length || 0;
const chk = [];
chk.push([/Bildirimleri aç/.test(w.document.body.textContent), "bildirim kartı (izin yokken her sayfada)"]);
chk.push([len > 20000, `arayüz çizildi (${len} karakter)`]);
chk.push([!!w.document.querySelector(".desk-only"), "kenar menüsü var"]);
let lv = null, oh = null; try { lv = await w.eval("_liveLoad()"); } catch (e) { errs.push("_liveLoad: " + e.message); }
try { oh = await w.eval("_ohlcGet('XU100')"); } catch (e) { errs.push("_ohlcGet: " + e.message); }
chk.push([!!(oh && oh.rows && oh.rows.length > 100), `bot günlük verisi okunuyor (XU100 ${oh?.rows?.length || 0} gün)`]);
console.log(`ℹ canlı fiyat dosyası: ${lv ? Object.keys(lv.d).length + " hisse, " + Math.round((Date.now() - lv.ts) / 6e4) + " dk önce" : "henüz yok (bot seansta yazar)"}`);
// AI TRADER ekranı: performans grafiği + endeks kıyası
const tb = [...w.document.querySelectorAll(".desk-only *")].filter(e => /AI TRADER/.test(e.textContent || "")).sort((x, y) => x.textContent.length - y.textContent.length)[0];   // kenar menüsü düğmesi
if (tb) { tb.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); let t = ""; for (let i = 0; i < 15 && !/XU100 kıyası/.test(t); i++) { await sleep(1000); t = w.document.body.textContent; }
  chk.push([/XU100 kıyası/.test(t), "AI TRADER: endeks kıyası satırı"]); chk.push([/Portföy Performansı/.test(t), "AI TRADER: performans bölümü"]);
  const m = t.match(/sanal trader [^·]+· XU100 [^→]+→ fark [^p]+puan/); console.log("ℹ " + (m ? m[0] : "kıyas değeri henüz hesaplanmadı"));
} else chk.push([false, "AI TRADER düğmesi bulunamadı"]);
await sleep(1500);
chk.push([errs.length === 0, "yakalanmamış hata yok" + (errs.length ? ":\n   " + errs.join("\n   ") : "")]);
let fail = 0; for (const [ok, m] of chk) { console.log((ok ? "  ✓ " : "  ✗ ") + m); if (!ok) fail++; }
console.log(fail ? `\n❌ ${fail} BAŞARISIZ` : "\n✅ UYGULAMA DUMAN TESTİ GEÇTİ"); w.close(); process.exit(fail ? 1 : 0);
