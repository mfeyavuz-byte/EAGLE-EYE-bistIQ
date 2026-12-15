// 📑 VİOP BAZ UZLAŞTIRMASI (#309, 2026-12-15): Eagle Trader'ın teorik vadeli fiyatı (spot × (1 + %39 × gün / 365)) gerçek kontrat fiyatından ne kadar sapıyor?
// Kaynak: TradingView BIST vadeli + hisse tarayıcısı (anahtarsız, ~15 dk gecikmeli). Yalnız OKUR; hiçbir yere yazmaz. Kullanım: node tools/viop-baz.mjs [--min=100] (en az kontrat hacmi)
import { tvFut, vfRoot } from "../bot/vadeli.mjs";
import { VIOPSET } from "../bot/analiz.mjs";
import { futPx, daysTo, CASH_RATE } from "../bot/trader.mjs";
const MIN = +((process.argv.find(a => a.startsWith("--min=")) || "").slice(6) || 100), med = v => { const a = [...v].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
/* satırlar: { kod, kok, gercek, vade "YYYYMMDD", hacim } · spot: { kök: fiyat } → sapma tablosu (saf) */
export function bazTablo(satir, spot, simdi = Date.now()) { return satir.map(r => { const S = spot[r.kok], m = String(r.vade || "").match(/^(\d{4})-?(\d{2})-?(\d{2})$/); if (!(S > 0) || !m) return null; const exp = `${m[1]}-${m[2]}-${m[3]}`, gun = daysTo(exp, simdi); if (gun < 2) return null;
    const teo = futPx(S, exp, simdi); return { ...r, spot: S, gun, teo: +teo.toFixed(2), sapma: (teo / r.gercek - 1) * 100, oran: (r.gercek / S - 1) * 365 / gun * 100 }; }).filter(Boolean); }
if (process.argv[1]?.endsWith("viop-baz.mjs")) {
  const F = (await tvFut()).filter(x => /20\d\d$/.test(x.c) && VIOPSET.has(vfRoot(x.c)) && x.v >= MIN).map(x => ({ kod: x.c, kok: vfRoot(x.c), gercek: x.p, vade: x.ex, hacim: x.v })); if (!F.length) { console.error("❌ vadeli verisi gelmedi (kaynak boş ya da hacim eşiği yüksek)"); process.exit(1); }
  const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ symbols: { tickers: [...new Set(F.map(x => "BIST:" + x.kok))] }, columns: ["name", "close"] }) });
  if (!r.ok) { console.error("❌ spot verisi: HTTP " + r.status); process.exit(1); } const spot = Object.fromEntries(((await r.json()).data || []).map(x => x.d)), T = bazTablo(F, spot); if (!T.length) { console.error("❌ eşleşen kontrat yok"); process.exit(1); }
  const grup = [["≤ 35 gün", x => x.gun <= 35], ["36–70 gün", x => x.gun > 35 && x.gun <= 70], ["> 70 gün", x => x.gun > 70]], f = x => (x >= 0 ? "+" : "") + x.toFixed(2);
  console.log(`📑 VİOP BAZ · ${T.length} kontrat (hacim ≥ ${MIN}) · varsayılan yıllık faiz %${(CASH_RATE * 100).toFixed(0)} · sapma = teorik / gerçek − 1`);
  for (const [ad, q] of grup) { const L = T.filter(q); if (L.length) console.log(`  ${ad.padEnd(10)} n ${String(L.length).padStart(3)} · sapma medyan ${f(med(L.map(x => x.sapma)))}% · |sapma| medyan %${med(L.map(x => Math.abs(x.sapma))).toFixed(2)} · piyasanın ima ettiği yıllık faiz medyan %${med(L.map(x => x.oran)).toFixed(1)}`); }
  console.log("  en büyük sapma: " + [...T].sort((a, b) => Math.abs(b.sapma) - Math.abs(a.sapma)).slice(0, 6).map(x => `${x.kod} ${f(x.sapma)}% (teorik ${x.teo}, gerçek ${x.gercek})`).join(" · ")); }
