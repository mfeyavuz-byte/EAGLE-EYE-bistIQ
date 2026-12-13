// EAGLE EYE bot — kayit.mjs: gist veri yazımı: geçmiş (histSave), canlı fiyat, 15/5 dk mum, OHLC, MCP önbelleği, saatlik.
// bot/run.mjs'ten davranış değiştirmeden taşındı (2026-12-13, kullanıcı onayı); run.mjs aynı adları dışa vermeye devam eder.
import ALLSYMS from "./allsymbols.json" with { type: "json" };
import BOLX from "./bolunme.json" with { type: "json" };
import { dedupWeeks, fetchDaily, fetchIntra, fetchMonthlyMax, fetchRange, fetchSpark, fetchTV, fetchWeekly, istDay, weekKey } from "./data.mjs";
import { enrichData, getHigherTrend, getSignals } from "./engine.mjs";
import EXCL from "./excluded.json" with { type: "json" };
import { SLOT5, lastDays as m15Last, mergeRows as m15Merge, pack as m15Pack, unpack as m15Unpack, byWeek as m15Weeks, numAudit } from "./m15.mjs";
import { mcpCall, mcpHealth, mcpRows } from "./mcp.mjs";
import syms from "./symbols.json" with { type: "json" };
import TARA from "./tara-listesi.json" with { type: "json" };
import { GIST_ID, GIST_TOKEN, READ_FAILED, gistGet, gistPut, sleep } from "./ileti.mjs";
import { CONC, EXTRA, SEKTOR, VIOPSET, divFlags, istDayOf, paCore, xiInd } from "./analiz.mjs";
import { M15, setM15, viopCodes } from "./tara.mjs";
import { tvFut, vfMerge } from "./vadeli.mjs";

const viopCode = (sym, d = new Date()) => viopCodes(sym, d, 1)[0] || `F_${sym}`;
// Resmi liste: Borsa İstanbul "Veri Dağıtıcı Kuruluşlarda VİOP Sözleşmeleri" sayfası → haftada bir (gün sonu). Sayfa okunamaz / şüpheli kısa ise eski liste kalır.
const EWK = ["W5", "ABC", "W3", "TRI", "IMP", "TRI-"];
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
  try { await m5Save(ptr); } catch (e) { console.error("5 dk mum:", e.message); }
  try { await vfSave(ptr, H); } catch (e) { console.error("VİOP kontrat:", e.message); } return S;
}
/* 📑 #297 VİOP kontratlarının kendi fiyatı (TradingView vadeli) → canlı gist vf.json (günlük kapanış birikir) */
async function vfSave(ptr, H) { const rows = await tvFut(); if (rows.length < 50) { console.log(`VİOP kontrat: yalnız ${rows.length} satır — yazılmadı`); return; }
  const OWN = process.env.GITHUB_REPOSITORY_OWNER || "mfeyavuz-byte"; let old = null; try { const r = await fetch(`https://gist.githubusercontent.com/${OWN}/${ptr.live}/raw/vf.json?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) }); if (r.ok) old = await r.json(); } catch {}
  const r = await fetch("https://api.github.com/gists/" + ptr.live, { method: "PATCH", headers: H, signal: AbortSignal.timeout(30000), body: JSON.stringify({ files: { "vf.json": { content: JSON.stringify(vfMerge(old, rows)) } } }) });
  console.log(r.ok ? `VİOP kontrat yazıldı: ${rows.length}` : "VİOP kontrat yazılamadı: HTTP " + r.status); }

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
  setM15({}); if (!GIST_TOKEN || !GIST_ID) return null; const ptr = await gistGet("eagle_ptr.json", {}); if (ptr === READ_FAILED) return null;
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
function xiCore(R) {
  R = (R || []).filter(b => b.close > 0); if (R.length < 40) return null; const I = xiInd(R), j = I.n - 1, b = I.bb(j); let ev = null;
  for (let i = j; i > j - 12 && i > 30 && !ev; i--) for (const [k, f] of Object.entries(I.X)) { const d = f(i); if (d) { ev = { k, dir: d, ago: (j - i) * 5 }; break; } }
  let ew = null; try { const P = paCore(R), x = [...P.sat.map(z => ({ ...z, d: -1 })), ...P.al.map(z => ({ ...z, d: 1 }))].find(z => EWK.includes(z.k)); if (x) ew = { k: x.k, d: x.d, why: String(x.why || "").replace(/^Elliott /, "").replace(/ \(.*\)$/, "") }; } catch {}   // 🌊 motorun Elliott'u 5 dk mumlarda
  return { ew, t: R[j].ts, c: I.c[j], rsi: +(I.rsi[j] ?? 50).toFixed(1), bbp: b && b.u > b.l ? Math.round((I.c[j] - b.l) / (b.u - b.l) * 100) : null, tr: I.e9[j] > I.e21[j] ? 1 : -1, ev };
}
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
  for (const [k] of SEKTOR) if (!list.includes(k)) list.push(k);   /* #298 sektör endeksleri: grafik dosyası */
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
const WATCH = (process.env.WATCH || "AKSEN,ALARK,ASELS,ASTOR,EUPWR,KCHOL,PGSUS,THYAO,TRMET,TUPRS,XBANK,YEOTK").split(",").map(s => s.trim().toUpperCase()).filter(Boolean).sort();   // alfabetik; XBANK = bankacılık endeksi

export { EWK, WATCH, histSave, liveSave, m15Save, mcpCacheBuild, ohlcSave, viopCode, xiCore };
