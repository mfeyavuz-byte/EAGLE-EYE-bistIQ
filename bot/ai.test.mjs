// GROK / GEMINI KULLANIM TESTİ — ağsız (fetch taklit edilir, HİÇBİR istek dışarı gitmez). Çalıştır: node bot/ai.test.mjs
// Soru: "Grok çıktısı gerçekten kullanılıyor mu, nereye gidiyor?" → her yolu uçtan uca yürütür:
//   günlük AI yorumu (aiDaily → Telegram metni, #305 kanıt paketi + şema), /yorum komutu (güvenli yanıt), anahtar yok / hata durumları.
// Anahtar ortamı modül yüklenirken okunduğu için her senaryo grubu ayrı süreçte koşar (ana süreç kendini 3 kez çağırır).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const MODE = process.argv[2];
if (!MODE) {
  let bad = 0;
  for (const [mode, env] of [["both", { XAI_API_KEY: "test-xai", GEMINI_API_KEY: "test-gem" }], ["grokOnly", { XAI_API_KEY: "test-xai" }], ["geminiOnly", { GEMINI_API_KEY: "test-gem" }]]) {
    const e = { ...process.env, TG_TOKEN: "t", TG_CHAT: "c", TG_GAP_MS: "0", GH_GIST_TOKEN: "g", GIST_ID: "id", XAI_API_KEY: "", GEMINI_API_KEY: "", ...env };
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), mode], { env: e, encoding: "utf8" });
    process.stdout.write(r.stdout); if (r.stderr.trim()) process.stdout.write(r.stderr.split("\n").filter(l => !/^\[(Grok|Gemini)\]/.test(l)).join("\n"));
    if (r.status !== 0) bad++;
  }
  console.log(bad ? `\n❌ ${bad} SENARYO GRUBU BAŞARISIZ` : "\n✅ TÜM AI TESTLERİ GEÇTİ");
  process.exit(bad ? 1 : 0);
}

let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
let calls = [], tg = [], grokResp, gemResp, updates = [];
globalThis.fetch = async (url, opt = {}) => {
  const u = String(url); calls.push({ u, body: opt.body ? JSON.parse(opt.body) : null });
  if (u.startsWith("https://api.x.ai/")) return grokResp();
  if (u.includes("generativelanguage.googleapis.com")) return gemResp();
  if (u.includes("/sendMessage")) { tg.push(JSON.parse(opt.body).text); return J({ ok: true }); }
  if (u.includes("/getUpdates")) return J({ ok: true, result: updates });
  if (u.includes("api.github.com/gists")) return J({});
  throw new Error("beklenmeyen istek: " + u);
};
const GROK_OK = () => J({ id: "resp_1", output: [{ type: "x_search_call", status: "completed" }, { type: "message", role: "assistant", content: [{ type: "output_text", text: 'X özeti: {"score": 1, "label": "pozitif", "ozet": "Savunma ihracatı haberleriyle yatırımcı ilgisi artıyor.", "uyari": ""}' }] }], usage: { server_side_tool_usage_details: { x_posts_fetched: 23 } } });
// 🛡 #305: Gemini artık KANIT PAKETİ + JSON şemasıyla cevaplar; serbest metin (eski GEM_OK) reddedilir → "veri doğrulanamadı".
const GEM_TXT = t => () => J({ candidates: [{ content: { parts: [{ text: t }] } }] });
const GEM_OK = GEM_TXT("Piyasa temkinli; ASELS öne çıkıyor.");   // eski biçim (serbest metin)
const iddia = (...c) => JSON.stringify({ iddialar: c.map(([metin, ...kanit]) => ({ metin, kanit })) });
const GEM_JSON = GEM_TXT("```json\n" + iddia(["ASELS motorda AL, güven 80/100, R:R 2.", "asels.sinyal", "asels.guven", "asels.rr"], ["Rejim NORMAL.", "rejim"]) + "\n```");
const { aiDaily, handleCommands } = await import("./run.mjs");
const today = "2026-11-23";
const st0 = () => ({ cash: 400000, start: 500000, pos: { ALBRK: { lot: 100, entry: 8.79 } }, trades: [{ sym: "X", pnl: 100, setup: "trend" }], dayKey: today, lastLlmDay: "2026-11-20", tgOffset: 5 });
const sigs = [{ sym: "ASELS", signal: "AL", confidence: 80, rr: 2, price: 151.2, analyst: "Buy 30%" }, { sym: "THYAO", signal: "AL", confidence: 72, price: 312.75 }, { sym: "SASA", signal: "SAT", confidence: 70, price: 4.1 }];
const V = (x = {}) => ({ bayat: null, xuT: Date.now() - 5 * 6e4, xuGun: today, maxYasMs: 45 * 6e4, ...x });   // seans içi, taze veri
const xCalls = () => calls.filter(c => c.u.startsWith("https://api.x.ai/")), gCalls = () => calls.filter(c => c.u.includes("generativelanguage"));
const GUV = "Veri doğrulanamadı — AI yorumu gösterilmiyor";

if (MODE === "both") {
  console.log("GÜNLÜK AI YORUMU — geçerli kanıt + kanıta bağlı JSON:");
  grokResp = GROK_OK; gemResp = GEM_JSON; calls = [];
  let st = st0(), m = await aiDaily(st, sigs, false, V());
  const gp = gCalls()[0]?.body?.contents?.[0]?.parts?.[0]?.text || "";
  ok(xCalls().length === 0, "Grok çağrılmadı (X gönderileri doğrulanamaz → kanıt paketine girmez, ücret yok)");
  ok(gp.includes("KANIT PAKETİ") && gp.includes('"id":"asels.guven"') && gp.includes('"id":"poz.albrk.giris"') && !gp.includes("Twitter"), "Gemini'ye yalnız kanıt paketi gitti (Grok metni yok)");
  ok(m?.startsWith("🦾 GÜNLÜK AI YORUM (Gemini)") && m.includes("ASELS: sinyal AL · güven 80/100 · R:R 2 · fiyat 151,2 TL"), "piyasa olguları şablondan (doğrulanmış alanlar)");
  ok(m?.includes("anlamı doğrulanmadı") && m.includes("• ASELS motorda AL, güven 80/100, R:R 2.") && m.includes("• Rejim NORMAL."), "AI iddiaları 'kaynakla eşleşti' etiketiyle, 'doğrulandı' denmeden");
  ok(m?.includes("AI TRADER kararlarına girmez"), "mesaj: yalnız yorum, işlem kararına girmez");
  calls = []; ok(await aiDaily(st, sigs, false, V()) === null && calls.length === 0, "aynı gün 2. kez: hiç istek yok (maliyet tavanı 1/gün)");

  console.log("AI ÇIKTISI REDDİ (tekrar sorulmaz):");
  for (const [ad, r] of [["serbest metin (şema dışı)", GEM_OK], ["yanlış sayı (güven 90)", GEM_TXT(iddia(["ASELS güven 90/100.", "asels.guven"]))],
    ["kanıtsız sembol (GARAN)", GEM_TXT(iddia(["GARAN da güçlü.", "rejim"]))], ["desteksiz iddia (kimlik yok)", GEM_TXT(iddia(["ASELS bilançosu iyi."]))],
    ["öneri dili", GEM_TXT(iddia(["ASELS kesinlikle alınmalı.", "asels.sinyal"]))]]) {
    gemResp = r; calls = []; m = await aiDaily(st0(), sigs, false, V());
    ok(m?.includes(GUV) && m.includes("📋 Kanıt") && !m.includes("•") && gCalls().length === 1, ad + " → güvenli yanıt, Gemini 1 kez");
  }
  gemResp = () => J({ error: { code: 503, message: "overloaded" } }, 503);
  m = await aiDaily(st0(), sigs, false, V()); ok(m?.includes(GUV) && m.includes("Gemini yanıt vermedi"), "model hatası (503) → güvenli yanıt + neden");

  console.log("VERİ DOĞRULANAMADI (AI'a hiç sorulmaz):");
  for (const [ad, v, s, re] of [["bayat not (CANLI VERİ DENETİMİ)", V({ bayat: "⛔ VERİ BAYAT: XU100 son veri 2026-11-20 tarihli" }), sigs, /Neden: veri bayat/],
    ["seans dışı: yaş kuralı tanımlı değil", V({ maxYasMs: null }), sigs, /Neden: veri yaşı sınırı tanımlı değil/],
    ["XU100 fiyatı 50 dk eski", V({ xuT: Date.now() - 50 * 6e4 }), sigs, /Neden: bayat: xu100\.son_gun 50 dk/],
    ["XU100 zamanı yok", V({ xuT: null }), sigs, /Neden: zaman damgası yok/],
    ["eksik fiyat", V(), [{ sym: "ASELS", signal: "AL", confidence: 80 }], /Neden: değer eksik\/bozuk: asels\.fiyat/],
    ["çelişkili veri (aynı hisse iki fiyat)", V(), [sigs[0], { ...sigs[0], price: 149 }], /çelişkili veri: ASELS\|fiyat|kimlik tekrarı/]]) {
    gemResp = GEM_JSON; calls = []; m = await aiDaily(st0(), s, false, v);
    ok(m?.includes(GUV) && re.test(m) && gCalls().length === 0 && !m.includes("📋 Kanıt"), ad + " → " + (m || "").split("\n")[2]);
  }

  console.log("Gemini düşünme ayarı / zaman aşımı:");
  { let n = 0; gemResp = () => (++n === 1 ? J({ error: { code: 400, message: "Unknown name thinkingConfig: thinking is not supported" } }, 400) : GEM_JSON()); calls = [];
    m = await aiDaily(st0(), sigs, false, V()); const gb = gCalls().map(c => c.body.generationConfig);
    ok(m?.includes("• Rejim NORMAL.") && gb.length === 2 && gb[0].thinkingConfig?.thinkingBudget === 0 && !gb[1].thinkingConfig, "düşünme kapalı istenir; model reddederse (400) ayarsız tekrar → yorum geldi"); }
  { gemResp = () => { const e = new Error("This operation was aborted"); e.name = "AbortError"; throw e; }; tg = [];
    updates = [{ update_id: 30, message: { chat: { id: "c" }, text: "/aitest" } }]; await handleCommands(st0());
    ok(tg[1]?.includes("Gemini (gemini-flash-latest): ERR zaman aşımı (60 sn)"), "zaman aşımı anlaşılır yazılır: " + (tg[1] || "").split("\n")[1]); }

  console.log("AL adayı yok:");
  gemResp = GEM_TXT(iddia(["Rejim NORMAL.", "rejim"])); calls = [];
  m = await aiDaily(st0(), sigs.filter(s => s.signal !== "AL"), false, V());
  ok(xCalls().length === 0 && m?.includes("• Rejim NORMAL."), "AL adayı yoksa da rejim + pozisyon kanıtıyla yorum");

  console.log("/yorum KOMUTU (Telegram):");
  grokResp = GROK_OK; tg = []; calls = [];
  updates = [{ update_id: 9, message: { chat: { id: "c" }, text: "/yorum asels" } }, { update_id: 10, message: { chat: { id: "BASKA" }, text: "/yorum THYAO" } }];
  let s = st0(); await handleCommands(s);
  ok(tg.length === 1 && tg[0].startsWith("🐦 ASELS: ⚠ " + GUV) && tg[0].includes("X gönderileri uygulama tarafından doğrulanamıyor"), "cevap: " + JSON.stringify(tg[0]?.split("\n")[0]));
  ok(xCalls().length === 0, "Grok çağrılmadı · yabancı sohbetten gelen /yorum YOK SAYILDI (yalnız TG_CHAT)");
  ok(s.tgOffset === 11, "Telegram offset ilerledi (komut tekrar işlenmez)");

  console.log("/aitest:");
  grokResp = () => J({ output: [{ type: "message", content: [{ type: "output_text", text: "THYAO yükseliş." }] }], usage: { server_side_tool_usage_details: { x_posts_fetched: 7 } } }); gemResp = GEM_OK; tg = [];
  updates = [{ update_id: 12, message: { chat: { id: "c" }, text: "/aitest" } }]; await handleCommands(st0());
  ok(tg[1]?.includes("Gemini (gemini-flash-latest): OK ✓") && tg[1]?.includes("Grok (grok-4.7): OK ✓ X araması çalışıyor (7 gönderi)"), "teşhis: " + JSON.stringify(tg[1]));
}

if (MODE === "grokOnly") {
  console.log("YALNIZ XAI anahtarı: Grok tek başına günlük yorum üretmez (doğrulanamaz):");
  grokResp = () => { throw new Error("Grok çağrılmamalı"); }; gemResp = () => { throw new Error("Gemini çağrılmamalı"); }; calls = [];
  ok(await aiDaily(st0(), sigs, false, V()) === null && calls.length === 0, "mesaj yok, istek yok");
}

if (MODE === "geminiOnly") {
  console.log("YALNIZ GEMINI anahtarı:");
  grokResp = () => { throw new Error("Grok çağrılmamalı"); }; gemResp = GEM_JSON; calls = [];
  const m = await aiDaily(st0(), sigs, false, V());
  ok(xCalls().length === 0 && m?.startsWith("🦾 GÜNLÜK AI YORUM (Gemini)") && m.includes("• Rejim NORMAL.") && !m.includes("Grok/X"), "Grok çağrılmadı, mesaj yalnız Gemini (kanıtlı)");
  tg = []; updates = [{ update_id: 20, message: { chat: { id: "c" }, text: "/yorum ASELS" } }]; await handleCommands(st0());
  ok(tg[0]?.startsWith("🐦 ASELS: ⚠ " + GUV), "/yorum → güvenli yanıt");
}
process.exit(fail ? 1 : 0);
