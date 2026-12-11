// 🔔 BİLDİRİM ÖLÇÜMÜ (bildirim-olc becerisi, 2026-12-08): her bildirim türünün (Yeni AL, kısa vade AL, MA20 limit, takip tetiği, Elliott, 52 hafta…)
// canlı fikir karnesi sonuçları piyasa rejimine göre: XU030 ve XU100 kapanışı 200 gün ortalamasının altında (düşüş) / üstünde. Yalnız OKUR (gist'e/Telegram'a yazmaz).
// Uzun geçmiş (2 yıl, simülatör): Yeni AL için `node bot/portfolio-sim.mjs 2024-12-02 --alolc --cache=~/.cache/eagle-sim-2y.json`.
// Kullanım: node tools/bildirim-olc.mjs [--endeks=XU030|XU100] [--gun=90]
import { fetchDaily } from "../bot/data.mjs";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("=");
const EN = arg("endeks") || "XU030", GUN = +(arg("gun") || 0), G = "https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/";
const I = await (await fetch(G + "eagle_ideas.json?t=" + Date.now(), { signal: AbortSignal.timeout(20000) })).json();
const day = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), X = await fetchDaily(EN), xd = X.map(b => day(b.ts)), xc = X.map(b => b.close);
const ayi = d => { let j = -1; for (let i = xd.length - 1; i >= 0; i--) if (xd[i] <= d) { j = i; break; } if (j < 199) return null; const m = xc.slice(j - 199, j + 1).reduce((a, b) => a + b, 0) / 200; return xc[j] < m; };
const lim = GUN ? day(Date.now() - GUN * 864e5) : "";
const C = (I.closed || []).filter(i => i.d >= lim && i.R != null), KN = { AL: "🔔 Yeni AL", TETIK: "🎯 Takip tetiği", KV: "⚡ Kısa vade AL", MA20: "📌 MA20 limit", EW: "📐 Elliott", S52: "📈 52 hafta", DONUS: "🔄 Dönüş günü", GUCLU: "🚀 Güçlü kapanış", RSI2: "🔄 RSI2" };
console.log(`BİLDİRİM ÖLÇÜMÜ · canlı fikir karnesi · ${C.length} sonuçlanmış fikir${GUN ? ` (son ${GUN} gün)` : ""} · rejim: ${EN} < 200 gün ortalaması = düşüş\n`);
const sat = (ad, L) => L.length ? `  ${ad.padEnd(26)} n${String(L.length).padStart(4)} · isabet %${(L.filter(x => x.R > 0).length / L.length * 100).toFixed(0).padStart(3)} · stop %${(L.filter(x => x.r === "STOP").length / L.length * 100).toFixed(0).padStart(3)} · ort. R ${(L.reduce((a, x) => a + x.R, 0) / L.length).toFixed(2).padStart(6)}` : null;
for (const k of [...new Set(C.map(i => i.k))]) { const L = C.filter(i => i.k === k), D = L.filter(i => ayi(i.d) === true), Y = L.filter(i => ayi(i.d) === false);
  console.log(KN[k] || k); for (const x of [sat("hepsi", L), sat("düşüş rejimi", D), sat("yükseliş rejimi", Y)]) if (x) console.log(x); }
console.log(`\nNot: canlı karne kısa (en çok 500 kapanmış fikir); 20'den az örnekli satır karar için yetmez → uzun geçmiş simülatörle ölçülür (olcum).`);
/* 📒 ETİKET KARNESİ + DÖNME SAYACI (2026-12-11): yapışkan AL etiketi haklı mı (ilk AL fiyatından gün sonu ve 5 gün sonrası) · gün içi AL↔SAT dönmeleri hangi saatte. Kayıt bot'ta st.gecLog / st.flipLog (90 gün) */
{ const P = await (await fetch(G + "feybot_paper.json?t=" + Date.now(), { signal: AbortSignal.timeout(20000) })).json().catch(() => ({})), gl = P.gecLog || [], fl = P.flipLog || [];
  console.log(`\n📒 Etiket karnesi (yapışkan AL, ${gl.length} kayıt)`);
  if (!gl.length) console.log("  henüz kayıt yok: bot her gün sonunda arşivler, ~20 iş günü sonra okunur");
  else { const by = {}; for (const x of gl) { const a = await fetchDaily(x.sym).catch(() => []), dd = a.map(b => day(b.ts)), i = dd.indexOf(x.d); if (i < 0 || !(x.e > 0)) continue;
      const g0 = (a[i].close / x.e - 1) * 100, g5 = a[i + 5] ? (a[i + 5].close / x.e - 1) * 100 : null; (by[x.n] = by[x.n] || []).push([g0, g5]); }
    for (const [n, v] of Object.entries(by)) { const m = k => { const w = v.map(r => r[k]).filter(r => r != null); return w.length ? (w.reduce((s, r) => s + r, 0) / w.length).toFixed(2) + "% (" + w.length + ")" : "?"; };
      console.log(`  ${n.padEnd(24)} ilk AL → gün sonu ${m(0)} · 5 gün ${m(1)}`); } }
  console.log(`\n🔁 Dönme sayacı (${new Set(fl.map(x => x.d)).size} gün, ${fl.length} hisse-gün)`);
  if (fl.length) { const h = {}; for (const x of fl) { const k = (x.h || "?").split(":")[0]; h[k] = (h[k] || 0) + (x.n || 1); }
    console.log("  saat → dönme: " + Object.entries(h).sort().map(([k, v]) => k + ":00 " + v).join(" · "));
    console.log("  en çok dönen: " + fl.slice().sort((a, b) => b.n - a.n).slice(0, 5).map(x => `${x.sym} ${x.d} ${x.n}×`).join(" · ")); }
}
