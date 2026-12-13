// 🧪 KURU KOŞU (2026-12-13, run.mjs bölme güvencesi): botu DIŞ DÜNYAYA HİÇBİR ŞEY YAZMADAN çalıştırır.
// Ağ yazmaları (POST/PATCH/PUT/DELETE), tüm Telegram çağrıları ve dosya yazmaları ENGELLENİR ve kaydedilir; GET okumaları
// "kaydet" modunda gerçekten yapılır ve saklanır, "oynat" modunda ağ kullanılmadan aynen geri verilir. Saat kayıt anına
// kaydırılır, Math.random tohumlanır → aynı girdiyle iki koşu birebir karşılaştırılabilir (tools/kuru-karsilastir.mjs).
// Kullanım: KURU=kaydet|oynat KURU_DOSYA=<okumalar.json> KURU_CIKTI=<cikti.json> EAGLE_MODE=<mod> node --import ./tools/kuru.mjs bot/run.mjs
// Gist yalnız OKUNUR (GIST_ID gerçek, anahtar gönderilmez); Telegram'a hiç gidilmez. Bot kodu değişmez.
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { createHash } from "node:crypto";

const MOD = process.env.KURU, DOSYA = process.env.KURU_DOSYA, CIKTI = process.env.KURU_CIKTI;
if (!["kaydet", "oynat"].includes(MOD) || !DOSYA || !CIKTI) { console.error("❌ KURU=kaydet|oynat, KURU_DOSYA ve KURU_CIKTI gerekli"); process.exit(2); }
const G = { fetch: globalThis.fetch, wfs: fs.writeFileSync, rfs: fs.readFileSync };
const K = MOD === "oynat" ? JSON.parse(G.rfs(DOSYA, "utf8")) : { t0: Date.now(), yanit: {} };
const yaz = [], log = [], sayac = {};
const ozet = v => v == null ? "" : createHash("sha1").update(typeof v === "string" || Buffer.isBuffer(v) ? v : JSON.stringify(v)).digest("hex").slice(0, 12);

// ⏱ saat: oynatmada kayıt anına kaydır (göreli süreler korunur)
const RD = Date, OFF = MOD === "oynat" ? K.t0 - RD.now() : 0;
if (OFF) globalThis.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(RD.now() + OFF); } static now() { return RD.now() + OFF; } };
// 🎲 tohumlu rastgele (mulberry32)
let s = 0x9e3779b9;
Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// 💬 KURU_KOMUT="/durum|/hisse THYAO|…" → getUpdates bu komutları TG_CHAT'ten gelmiş gibi verir; gerçek Telegram gibi yalnız
// update_id ≥ offset olanlar döner (bot offset'i ilerletince bir daha gelmez). Komut kodunu sınamak için.
const guncelleme = url => { if (!process.env.KURU_KOMUT) return []; const off = +(String(url).match(/offset=(\d+)/) || [0, 0])[1];
  return process.env.KURU_KOMUT.split("|").map((t, i) => ({ update_id: 2e9 + i, message: { message_id: 500 + i, date: Math.floor(Date.now() / 1000), chat: { id: +process.env.TG_CHAT || 0, type: "private" }, from: { id: +process.env.TG_CHAT || 0 }, text: t } })).filter(u => u.update_id >= off); };
// 🌐 ağ
const yanitVer = r => new Response([101, 204, 205, 304].includes(r.s) ? null : r.b, { status: r.s, headers: r.h });
globalThis.fetch = async (input, init = {}) => {
  const url = String(input?.url || input), m = String(init.method || input?.method || "GET").toUpperCase();
  if (m !== "GET" || /api\.telegram\.org/.test(url)) {   // yazma ya da Telegram → asla gönderilmez
    const b = init.body == null ? "" : typeof init.body === "string" ? init.body : "[ikili:" + ozet(String(init.body)) + "]";
    yaz.push({ t: "ag", m, url: url.replace(/\/bot[^/]+\//, "/bot***/"), b });
    const r = /api\.telegram\.org/.test(url) ? { ok: true, result: /getUpdates/.test(url) ? guncelleme(url) : { message_id: 1 } } : {};
    return new Response(JSON.stringify(r), { status: 200, headers: { "content-type": "application/json" } });
  }
  const k = "GET " + url.replace(/\b\d{10,13}\b/g, "#"), kk = k + " ~" + (sayac[k] = (sayac[k] || 0) + 1);
  if (MOD === "oynat") {
    const r = K.yanit[kk];
    if (!r) { yaz.push({ t: "eksik-okuma", url }); throw new TypeError("kuru: kayıtta yok " + url); }
    if (r.hata) throw new TypeError(r.hata);
    return yanitVer(r);
  }
  const h = new Headers(init.headers || {});   // gist okuması: botun sahte anahtarı yerine (varsa) KURU_GH_TOKEN; yazma zaten gönderilmez
  if (/api\.github\.com/.test(url)) { h.delete("authorization"); if (process.env.KURU_GH_TOKEN) h.set("authorization", "Bearer " + process.env.KURU_GH_TOKEN); }
  try {
    const r = await G.fetch(url, { ...init, headers: h }), b = await r.text();
    return yanitVer(K.yanit[kk] = { s: r.status, h: { "content-type": r.headers.get("content-type") || "" }, b });
  } catch (e) { K.yanit[kk] = { hata: String(e?.message || e) }; throw e; }
};

// 💾 dosya yazmaları → engellenir, kaydedilir
const fsYaz = ad => (f, v) => { const n = v == null ? 0 : String(v).length; yaz.push({ t: "fs", ad, f: String(f), n, ...(typeof v === "string" && n <= 20000 ? { v } : { h: ozet(v) }) }); };   // küçük yazı içeriğiyle (zaman damgası normalleşsin)
for (const ad of ["writeFileSync", "appendFileSync", "mkdirSync", "renameSync", "unlinkSync", "rmSync", "copyFileSync", "cpSync", "rmdirSync"]) if (fs[ad]) fs[ad] = fsYaz(ad);
for (const ad of ["writeFile", "appendFile", "mkdir", "rename", "unlink", "rm", "copyFile", "cp", "rmdir"]) if (fs.promises[ad]) { const f = fsYaz(ad); fs.promises[ad] = async (...a) => f(...a); }
for (const ad of ["writeFile", "appendFile", "mkdir", "rename", "unlink", "rm", "copyFile"]) if (fs[ad]) { const f = fsYaz(ad); fs[ad] = (...a) => { f(...a); const cb = a.at(-1); if (typeof cb === "function") cb(null); }; }
syncBuiltinESMExports();

// 📝 konsol
for (const ad of ["log", "error", "warn", "info"]) { const o = console[ad].bind(console); console[ad] = (...a) => { log.push(a.map(x => typeof x === "string" ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })()).join(" ")); o(...a); }; }

process.on("exit", code => {
  G.wfs(CIKTI, JSON.stringify({ mod: process.env.EAGLE_MODE || "", kod: code, yaz, log }, null, 1));
  if (MOD === "kaydet") G.wfs(DOSYA, JSON.stringify(K));
});
