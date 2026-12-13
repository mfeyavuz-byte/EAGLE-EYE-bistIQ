// 📒 KARNE (karne becerisi, 2026-12-06): Eagle Trader kâr/zararı NEREDEN geliyor? Faiz · kurulum · çıkış türü · faiz engeli · özellik katkısı.
// Yarım kâr satışı + kalanı TEK pozisyon sayılır (bot/atif.mjs). Yalnız OKUR: gist'e/Telegram'a yazmaz, anahtar gerekmez.
// Kullanım: node tools/karne.mjs [--dosya=feybot_paper.json] [--json]
import { readFileSync } from "node:fs";
import { mergeTrades, setupKarne, exitKarne, hurdle, featKarne, posStats, bayrakKarne, kaymaKarne, rOf, otopsi } from "../bot/atif.mjs";
import { unseal, isSealed } from "../bot/seal.mjs";   // 🔒 yayın şifresi (yerel PANEL_KEY)
import BAYR from "../bot/bayraklar.json" with { type: "json" };
const G = "https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("=");
const F = arg("dosya");
const st0 = F ? JSON.parse(readFileSync(F, "utf8")) : await (await fetch(G + "feybot_paper.json?t=" + Date.now(), { signal: AbortSignal.timeout(20000) })).json(), st = unseal(st0);
if (!st) { console.log(isSealed(st0) ? "🔒 Kağıt hesap şifreli: yerelde PANEL_KEY ortam değişkeni gerekli (export PANEL_KEY=…)" : "❌ kağıt hesap okunamadı"); process.exit(1); }
const tl = n => (n >= 0 ? "+" : "−") + Math.abs(Math.round(n)).toLocaleString("tr-TR") + "₺", f2 = n => (n >= 0 ? "+" : "") + n.toFixed(2);
const M = mergeTrades(st.trades || [], st.pos || {}), P = posStats(M), K = setupKarne(M), X = exitKarne(M), Hd = hurdle(M), FT = featKarne(M);
const posVal = Object.values(st.pos || {}).reduce((a, p) => a + p.lot * (p.last || p.entry), 0), eq = st.cash + posVal;
const tradePnl = (st.trades || []).reduce((a, t) => a + (t.pnl || 0), 0), openPnl = Object.values(st.pos || {}).reduce((a, p) => a + p.lot * ((p.last || p.entry) - p.entry), 0), faiz = st.intEarned || 0;
if (process.argv.includes("--json")) { console.log(JSON.stringify({ eq, start: st.start, faiz, tradePnl, openPnl, poz: P, kurulum: K, cikis: X, engel: Hd, feat: FT })); process.exit(0); }
console.log(`EAGLE TRADER KARNE · ${st.startDate} → bugün`);
console.log(`Toplam   ${Math.round(st.start).toLocaleString("tr-TR")}₺ → ${Math.round(eq).toLocaleString("tr-TR")}₺ (${f2((eq / st.start - 1) * 100)}%)`);
console.log(`  = nakit faizi ${tl(faiz)} · kapanan işlemler ${tl(tradePnl)} · açık pozisyon ${tl(openPnl)}` + (st.xuStart && st.xuLast ? ` · aynı dönem XU100 ${f2((st.xuLast / st.xuStart - 1) * 100)}%` : ""));
try { const { xuAlfa, xuAlfaSatir } = await import("../bot/qt.mjs"), { fetchDaily, istDay } = await import("../bot/data.mjs"), X = await fetchDaily("XU100"), A = xuAlfa(st.equityLog || [], new Map(X.map(x => [istDay(x.ts), x.close]))); console.log(A ? xuAlfaSatir(A) + " (faiz dahil özsermaye)" : "XU100 faktör alfası: < 30 eşleşen gün"); } catch (e) { console.log("XU100 faktör alfası: veri yok (" + e.message + ")"); }   /* F24 */
console.log(`Faiz hariç işlem sonucu: ${tl(tradePnl + openPnl)} → ${tradePnl + openPnl >= 0 ? "işlemler katkı sağlıyor" : "getirinin tamamı faizden, işlemler zararda"}`);
console.log(`\nPozisyon bazlı (yarım satış birleşik): ${P.n} poz · isabet %${P.winR.toFixed(0)} · PF ${isFinite(P.pf) ? P.pf.toFixed(2) : "∞"} · beklenti ${tl(P.expc)}/poz · ort. R ${f2(P.avgR)}`);
if (Hd) console.log(`Faiz engeli (%39): ort. pozisyon ${Math.round(Hd.notional).toLocaleString("tr-TR")}₺ × ${Hd.hold.toFixed(1)} gün → aynı para nakitte ${tl(Hd.cost)} kazanırdı · işlem ${tl(Hd.pnl)} · net ${tl(Hd.net)}/poz ${Hd.net >= 0 ? "✓" : "✗ nakit daha iyi"}`);
console.log("\nKuruluma göre (kazanan/adet · ort. R · küçültülmüş R · PF · ₺):");
for (const [k, v] of Object.entries(K).sort((a, b) => b[1].pnl - a[1].pnl)) console.log(`  ${k.padEnd(8)} ${v.w}/${v.n} · R ${f2(v.avgR)} · küçük örnek düzeltmeli ${f2(v.shrunkR)} · PF ${isFinite(v.pf) ? v.pf.toFixed(2) : "∞"} · ${tl(v.pnl)}`);
console.log("\nÇıkış sebebine göre (pozisyonun son çıkışı):");
for (const [k, v] of Object.entries(X).sort((a, b) => a[1].pnl - b[1].pnl)) console.log(`  ${k.padEnd(10)} ${v.n} poz · ${tl(v.pnl)}`);
const be = M.filter(m => m.reason === "BE" && m.pnl < 0); if (be.length) console.log(`  ⚠ başabaş çıkışı olup ZARARLA kapanan: ${be.map(m => `${m.sym} ${tl(m.pnl)}`).join(", ")} (fiyat stopun altından geçti / bot o sırada çalışmıyordu)`);
if (Object.keys(FT).length) { console.log("\nÖzellik katkısı (girişteki değer 3 dilim → ort. R; puanlamayı değiştirmez):"); for (const [k, v] of Object.entries(FT)) console.log(`  ${k.padEnd(9)} ` + v.map(x => `[${(+x.lo).toFixed(2)}…${(+x.hi).toFixed(2)}] n${x.n} R ${f2(x.avgR)}`).join(" · ")); }
else console.log("\nÖzellik katkısı: en az 9 pozisyon gerekir.");
const BK = bayrakKarne(M, BAYR.acik || []); console.log("\nCanlı bayraklar (canliya-al): " + (BK.length ? "" : "açık bayrak yok (tüm deneyler kapalı)")); for (const b of BK) console.log(`  ${b.bayrak} · ${b.acilis}'den beri ${b.n} poz · ort. R ${f2(b.avgR)}` + (b.beklenti != null ? ` (beklenti ${f2(b.beklenti)}, geri alma eşiği ${b.esik != null ? f2(b.esik) : "?"})` : "") + (b.gerek != null ? ` · farkı ayırmak için gereken ≈ ${b.gerek} poz (σ ${f2(b.sR)} R${b.n >= 5 ? "" : ", varsayılan"})` : "") + ` → ${b.durum} · kanıt: ${b.kanit}${b.ust95 != null ? ` (üst %95 ${f2(b.ust95)})` : ""}`);
{ const O = otopsi(M); console.log("\nKayıp otopsisi (ABD otopsi, #255): " + (O.length ? O.map(o => `${o.sinif} ${o.n} poz ${o.pnl.toLocaleString("tr-TR")}₺`).join(" · ") : "zararlı kapanış yok")); }
{ const K = kaymaKarne(M); console.log(`\nGiriş farkı (ilk tarama − giriş): ${K.n ? `${K.n} poz · ort. %${K.ort.toFixed(2)} · medyan %${K.med.toFixed(2)} · eksi kalan %${K.eksi.toFixed(0)}` : "henüz ölçüm yok (2026-12-07 sonrası açılan pozisyonlar)"}`); }
const op = Object.entries(st.pos || {}); if (op.length) console.log("\nAçık: " + op.map(([s, p]) => `${s} (${p.setup}, ${p.date})`).join(" · "));
// ORB + TTM (2026-12-07): canlı gün içi AL fikirleri ve Eagle Trader pozisyonları etikete göre (karar etkisiz; 2026-12-14 haftası kullanıcıya sorulacak)
{ const I = await (await fetch(G + "eagle_ideas.json?t=" + Date.now(), { signal: AbortSignal.timeout(20000) })).json().catch(() => null), C = (I?.closed || []).filter(i => i.k === "AL" && i.et), O = (I?.open || []).filter(i => i.k === "AL" && i.et);   /* et: etiketlenmiş kayıt (undefined alan JSON'a yazılmaz) */
  const grp = (L, f) => { const G2 = {}; for (const x of L) { const k = f(x); (G2[k] = G2[k] || []).push(x); } return G2; }, sat = (k, L, r) => `  ${k.padEnd(14)} n${String(L.length).padStart(3)} · isabet %${(L.filter(x => r(x) > 0).length / L.length * 100).toFixed(0)} · ort. R ${(L.reduce((a, x) => a + r(x), 0) / L.length).toFixed(2)}`;
  console.log(`\nORB/TTM · gün içi AL fikirleri: ${C.length} kapandı, ${O.length} açık`);
  for (const [k, L] of Object.entries(grp(C, i => "ORB " + (i.orb === 1 ? "var" : i.orb === 0 ? "yok" : "?")))) console.log(sat(k, L, x => x.R));
  for (const [k, L] of Object.entries(grp(C, i => "TTM " + (i.ttm || "-")))) console.log(sat(k, L, x => x.R));
  const P = M.filter(m => m.feat && m.feat.gi != null); console.log(`ORB/TTM · Eagle Trader pozisyonları: ${P.length}`);
  for (const [k, L] of Object.entries(grp(P, m => (m.feat.gi ? "gün içi" : "kapanış") + " ORB " + (m.feat.orb === 1 ? "var" : m.feat.orb === 0 ? "yok" : "?")))) console.log(sat(k, L, rOf)); }
// 📒 ATLANAN SİNYAL KARNESİ (4a, 2026-12-08): süzgecin elediği AL adayları (st.atla) → 10 gün içinde 2 ATR stop / 2R hedef / süre sonu (fikir karnesiyle aynı kural)
{ const A = st.atla || []; console.log(`\nAtlanan sinyaller (süzgeç → fırsat kaçtı mı): ${A.length} kayıt`);
  if (A.length) { const { fetchDaily } = await import("../bot/data.mjs"), day = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), C = new Map(), G2 = {};
    for (const x of A) { if (!C.has(x.sym)) C.set(x.sym, await fetchDaily(x.sym).catch(() => [])); const after = C.get(x.sym).filter(b => day(b.ts) > x.d).slice(0, 10); if (after.length < 3) continue;
      let r = null; for (const b of after) { if (b.low <= x.s) { r = -1; break; } if (b.high >= x.t) { r = 2; break; } } if (r == null) r = (after.at(-1).close - x.e) / (x.e - x.s);
      (G2[x.why] = G2[x.why] || []).push(r); }
    for (const [k, L] of Object.entries(G2)) console.log(`  ${k.padEnd(8)} n${String(L.length).padStart(3)} · isabet %${(L.filter(r => r > 0).length / L.length * 100).toFixed(0)} · ort. R ${f2(L.reduce((a, b) => a + b, 0) / L.length)}${L.reduce((a, b) => a + b, 0) / L.length > 0.15 ? "  ← süzgeç fırsat kaçırıyor olabilir" : ""}`);
    if (!Object.keys(G2).length) console.log("  henüz sonuçlanan yok (en az 3 işlem günü gerekir)"); } }
