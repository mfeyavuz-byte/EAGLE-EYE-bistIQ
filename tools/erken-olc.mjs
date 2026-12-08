// 🔬 ERKEN UYARI ÖLÇÜMÜ (erken-uyari becerisi, 2026-12-06): Eylül 2026 düşüşünde XTUMY (BIST TÜM-100) hisselerinde hangi formasyon ÖNDEN uyardı?
// Olay: XTUMY'nin Ağu–Eyl zirvesi (tepe) ve sonraki dip. Hisse "düştü" = kendi zirvesinden 60 günde ≥%15 düşüş.
// Her dedektör (bot/erken-uyari.mjs) için: isabet (düşenlerin kaçında tepeden önceki 15 günde çıktı) · yanlış alarm (düşmeyenlerde) · taban (2 yılda rastgele 16 günlük pencerede çıkma oranı) · kaldıraç = isabet/taban
// · öncülük (hissenin kendi zirvesinden kaç gün önce) · genel kenar: 2 yıl boyunca her tetikten sonra 10 gün XTUMY'ye göre getiri (maliyet 0,2), 3 dönem.
// Sonuç bot/erken-uyari.json'a yazılır (bot bilgi olarak okur). Kullanım: node tools/erken-olc.mjs [--tepe=2026-08-01..2026-09-30] [--dip=2026-10-01..2026-12-05] [--kaydet]
// 2026-12-08 (4a): --tepe/--dip ile başka bir çöküş/rallide aynı ölçüm; parametre verilince bot dosyası yalnız --kaydet ile değişir (canlı eşikler yanlışlıkla bozulmasın).
import { writeFileSync, readFileSync } from "node:fs";
import { fetchRange, istDay } from "../bot/data.mjs";
import { enrichData } from "../bot/engine.mjs";
import { DUSUS, YUKSELIS, genislikUyumsuz } from "../bot/erken-uyari.mjs";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("=");
const [T0, T1] = (arg("tepe") || "2026-08-01..2026-09-30").split("..");
const ALL = JSON.parse(readFileSync(new URL("../bot/allsymbols.json", import.meta.url), "utf8"));
const tv = await (await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", body: JSON.stringify({ columns: ["name", "market_cap_basic"], filter: [{ left: "type", operation: "equal", right: "stock" }], sort: { sortBy: "market_cap_basic", sortOrder: "desc" }, range: [0, 100] }) })).json();
const TOP = new Set((tv.data || []).map(z => z.d[0]));   // BIST 100 yaklaşığı: piyasa değeri ilk 100 (XTUMY = BIST TÜM − BIST 100)
const U = ALL.filter(s => !TOP.has(s) && !/^(XU|ALTIN|GMSTR|GLDTR|OPT)/.test(s));
const X = await fetchRange("XTUMY", "1d", "2y"), XD = X.map(r => istDay(r.ts)), XM = new Map(X.map((r, i) => [XD[i], r.close]));
console.log(`Evren: XTUMY yaklaşığı ${U.length} hisse (piyasa değeri ilk 100 hariç) · XTUMY ${X.length} gün (${XD[0]} → ${XD.at(-1)})`);
const D = new Map(); for (let b = 0; b < U.length; b += 8) await Promise.all(U.slice(b, b + 8).map(async s => { try { const d = await fetchRange(s, "1d", "2y"); if (d && d.length > 120) D.set(s, enrichData(d)); } catch {} }));
const [B0, B1] = (arg("dip") || "..").split("..");
const pIdx = XD.reduce((m, d, i) => d >= T0 && d <= T1 && (m < 0 || X[i].close > X[m].close) ? i : m, -1), tIdx = XD.reduce((m, d, i) => (B0 ? d >= B0 && d <= B1 : i > pIdx && i <= pIdx + 80) && (m < 0 || X[i].close < X[m].close) ? i : m, -1);
if (pIdx < 0 || tIdx < 0) { console.log(`Tepe/dip bulunamadı (tepe ${T0}..${T1}${B0 ? `, dip ${B0}..${B1}` : ""})`); process.exit(1); }
const tepe = XD[pIdx], dip = XD[tIdx], dus = (X[tIdx].close / X[pIdx].close - 1) * 100;
console.log(`XTUMY tepe ${tepe} (${Math.round(X[pIdx].close)}) → dip ${dip} (${Math.round(X[tIdx].close)}) · ${dus.toFixed(1)}%  · ${D.size} hisse verisi\n`);
const SD = [...new Set([...D.values()].flatMap(e => e.map(r => istDay(r.ts))))].sort(), t1 = SD[Math.floor(SD.length / 3)], t2 = SD[Math.floor(SD.length * 2 / 3)], per = d => d < t1 ? 0 : d < t2 ? 1 : 2;   // 3 dönem hisse verisinin tarihleriyle
function olc(S, olayIdx, yon) {   // yon −1: düşüş olayı (tepe), +1: yükseliş olayı (dip)
  const out = {}, W0 = XD[Math.max(0, olayIdx - 15)], W1 = XD[Math.min(XD.length - 1, olayIdx + 8)];   // uyarı penceresi: endeks olayından 15 gün önce → 8 gün sonra (asıl kırılım bacağından önce)
  // olay sınıfı GÖRELİ: hissenin kendi tepesinden (dibinden) 60 gündeki hareketi → en kötü üçte bir = olay, en iyi üçte bir = olay değil (neredeyse hepsi düştüğü için mutlak eşik ayırmıyor)
  const EV = new Map(); for (const [s, e] of D) { const dd = e.map(r => istDay(r.ts)), a = dd.findIndex(d => d >= XD[Math.max(0, olayIdx - 20)]), b = dd.findIndex(d => d > XD[Math.min(XD.length - 1, olayIdx + 5)]); if (a < 0 || b < 0) continue;
    let pk = a; for (let i = a; i < b; i++) if (yon < 0 ? e[i].close > e[pk].close : e[i].close < e[pk].close) pk = i; let ex = pk; for (let i = pk; i < Math.min(e.length, pk + 60); i++) if (yon < 0 ? e[i].close < e[ex].close : e[i].close > e[ex].close) ex = i;
    EV.set(s, { pk, mv: (e[ex].close / e[pk].close - 1) * 100 }); }
  const MV = [...EV.values()].map(v => v.mv).sort((p, q) => p - q), q1 = MV[Math.floor(MV.length / 3)], q2 = MV[Math.floor(MV.length * 2 / 3)];
  for (const [k, [f, ad]] of Object.entries(S)) {
    let nE = 0, hE = 0, nN = 0, hN = 0, bw = 0, bh = 0; const lead = [], fw = [[], [], []];
    for (const [s, e] of D) {
      const dd = e.map(r => istDay(r.ts)), ix = new Map(dd.map((d, i) => [d, i])), rs = e.map((r, i) => { const x = XM.get(dd[i]); return x ? r.close / x : 0; }), x = { rs };
      const fire = e.map((_, i) => { try { return !!f(e, i, x); } catch { return false; } });
      // olay: hissenin kendi tepe/dibi (endeks olayının −20/+5 günü) ve sonraki 60 gün
      const ev = EV.get(s); if (!ev) continue; const { pk, mv } = ev, olay = yon < 0 ? mv <= q1 : mv >= q2, degil = yon < 0 ? mv >= q2 : mv <= q1;
      const w = []; for (let i = 0; i < e.length; i++) if (dd[i] >= W0 && dd[i] <= W1 && fire[i]) w.push(i);
      if (olay) { nE++; if (w.length) { hE++; lead.push(pk - w[0]); } } else if (degil) { nN++; if (w.length) hN++; }
      for (let i = 20; i + 16 < e.length; i += 16) { if (dd[i] >= XD[Math.max(0, olayIdx - 20)] && dd[i] <= XD[Math.min(XD.length - 1, olayIdx + 70)]) continue; bw++; if (fire.slice(i, i + 16).some(Boolean)) bh++; }
      for (let i = 0; i + 10 < e.length; i++) if (fire[i]) { const x0 = XM.get(dd[i]), x1 = XM.get(dd[i + 10]); if (x0 && x1) fw[per(dd[i])].push(-yon * 0 + (yon < 0 ? -1 : 1) * ((e[i + 10].close / e[i].close - x1 / x0) * 100) - 0.2); }
    }
    const av = a => a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0, all = fw.flat(), isb = nE ? hE / nE * 100 : 0, tab = bw ? bh / bw * 100 : 0;
    lead.sort((p, q) => p - q);
    out[k] = { ad, olay: nE, esik: +(yon < 0 ? q1 : q2).toFixed(1), ayirt: nN ? +((isb - hN / nN * 100)).toFixed(0) : 0, isabet: +isb.toFixed(0), yanlis: nN ? +(hN / nN * 100).toFixed(0) : 0, taban: +tab.toFixed(0), kaldirac: tab ? +(isb / tab).toFixed(2) : 0, onde: lead.length ? lead[lead.length >> 1] : null,
      ileri10: +av(all).toFixed(2), n: all.length, donem: fw.map(a => +av(a).toFixed(2)), kenar: fw.every(a => a.length >= 30 && av(a) > 0) };
  }
  return out;
}
const R = { olcum: new Date().toISOString().slice(0, 10), evren: `XTUMY yaklaşığı (${D.size} hisse)`, tepe, dip, dusus: +dus.toFixed(1), not: "isabet/yanlis/taban %: olay penceresinde (endeks tepesinden 15 gün önce → 3 gün sonra) en az 1 tetik · kaldirac = isabet/taban · onde: hissenin kendi tepesinden/dibinden kaç işlem günü önce (medyan) · ileri10: 2 yıl boyunca her tetikten sonra 10 gün XTUMY'ye göre beklenen yönde getiri (maliyet 0,2 düşülmüş) · kenar: 3 dönemde de pozitif",
  dusus_: olc(DUSUS, pIdx, -1), yukselis_: olc(YUKSELIS, tIdx, +1) };
// piyasa geneli: genişlik uyumsuzluğu (MA50 üstündeki hisse oranı)
const DM = [...D.values()].map(e => new Map(e.map(r => [istDay(r.ts), r])));
const br = XD.map(d => { let a = 0, n = 0; for (const M of DM) { const r = M.get(d); if (r && r.ma50) { n++; if (r.close > r.ma50) a++; } } return n > 50 ? a / n * 100 : null; });
const gu = XD.map((_, i) => genislikUyumsuz(X, br, i)), gD = XD.filter((_, i) => gu[i]);
R.genislik = { tetik: gD.length, onceTepe: gD.filter(d => d >= XD[Math.max(0, pIdx - 20)] && d <= tepe), ileri20: +(gD.map(d => { const i = XD.indexOf(d); return i + 20 < X.length ? (X[i + 20].close / X[i].close - 1) * 100 : null; }).filter(v => v != null).reduce((a, b, _, A) => a + b / A.length, 0)).toFixed(2), ad: "Genişlik uyumsuzluğu: endeks zirvede, MA50 üstü hisse oranı 15 günde ≥10 puan düştü" };
// PİYASA GENELİ: her gün dedektörün tetiklendiği hisse oranı → 2 yıllık ortalamanın ≥2 katı = alarm (10 gün içinde tekrar sayılmaz) → 20 gün sonra XTUMY getirisi
{ const PK = { ...Object.fromEntries(Object.entries(DUSUS).map(([k, v]) => [k, [v, -1]])), ...Object.fromEntries(Object.entries(YUKSELIS).map(([k, v]) => [k, [v, 1]])) }; R.piyasa = {};
  const SDX = XD.filter(d => d >= SD[0]);
  for (const [k, [[f, ad], yon]] of Object.entries(PK)) { const cnt = new Map(), tot = new Map();
    for (const [s, e] of D) { const dd = e.map(r => istDay(r.ts)), rs = e.map((r, i) => { const x = XM.get(dd[i]); return x ? r.close / x : 0; }); for (let i = 30; i < e.length; i++) { tot.set(dd[i], (tot.get(dd[i]) || 0) + 1); let ok = false; try { ok = !!f(e, i, { rs }); } catch {} if (ok) cnt.set(dd[i], (cnt.get(dd[i]) || 0) + 1); } }
    const pay = SDX.map(d => tot.get(d) > 50 ? (cnt.get(d) || 0) / tot.get(d) * 100 : null), V = pay.filter(v => v != null), ort = V.reduce((a, b) => a + b, 0) / (V.length || 1);
    const al = []; let son = -99; SDX.forEach((d, i) => { if (pay[i] != null && pay[i] >= ort * 2 && i - son > 10) { al.push(i); son = i; } });
    const ret = al.map(i => { const j = XD.indexOf(SDX[i]); return j + 20 < X.length ? (X[j + 20].close / X[j].close - 1) * 100 : null; }).filter(v => v != null), av = ret.length ? ret.reduce((a, b) => a + b, 0) / ret.length : 0;
    const tut = ret.filter(v => yon < 0 ? v < 0 : v > 0).length, yak = al.map(i => SDX[i]).filter(d => (d >= XD[Math.max(0, pIdx - 20)] && d <= XD[pIdx + 8]) || (d >= XD[Math.max(0, tIdx - 20)] && d <= XD[Math.min(XD.length - 1, tIdx + 3)]));
    R.piyasa[k] = { ad, yon, ort: +ort.toFixed(2), alarm: al.length, isabet: ret.length ? Math.round(tut / ret.length * 100) : 0, ileri20: +av.toFixed(2), olayYakini: yak, tarihler: al.map(i => SDX[i]) }; } }
const yaz = (b, T) => { console.log(b); for (const [k, v] of Object.entries(T).sort((a, b) => b[1].ayirt - a[1].ayirt)) console.log(`  ${v.ad.slice(0, 58).padEnd(58)} ayırt ${v.ayirt >= 0 ? "+" : ""}${v.ayirt} · isabet %${String(v.isabet).padStart(3)} · yanlış %${String(v.yanlis).padStart(3)} · taban %${String(v.taban).padStart(3)} · kaldıraç ${v.kaldirac.toFixed(2)} · önde ${v.onde ?? "?"} g · 10g ${v.ileri10 >= 0 ? "+" : ""}${v.ileri10}% (${v.donem.join(" / ")}) ${v.kenar ? "✓ kenar" : ""}`); };
yaz(`DÜŞÜŞ ÖNCESİ (tepe ${tepe} · en çok düşen üçte bir: ${Object.values(R.dusus_)[0].olay} hisse, ${Object.values(R.dusus_)[0].esik}% ve daha kötü · ayırt = isabet − en az düşenlerde çıkma, puan):`, R.dusus_);
yaz(`\nYÜKSELİŞ ÖNCESİ (dip ${dip} · en çok yükselen üçte bir: ${Object.values(R.yukselis_)[0].olay} hisse, +${Object.values(R.yukselis_)[0].esik}% ve üstü):`, R.yukselis_);
console.log(`\nPiyasa geneli · ${R.genislik.ad}: 2 yılda ${R.genislik.tetik} gün · tepeden önceki 20 günde: ${R.genislik.onceTepe.join(", ") || "yok"} · tetik sonrası 20 gün XTUMY ort. ${R.genislik.ileri20}%`);
console.log("\nPİYASA GENELİ ALARM (günlük tetik oranı ≥ 2 × 2 yıllık ortalama · 20 gün sonra XTUMY · isabet = beklenen yönde):");
for (const [k, v] of Object.entries(R.piyasa).sort((a, b) => b[1].isabet - a[1].isabet)) console.log(`  ${v.yon < 0 ? "▼" : "▲"} ${v.ad.slice(0, 54).padEnd(54)} ort. %${v.ort} · ${v.alarm} alarm · isabet %${v.isabet} · 20g XTUMY ${v.ileri20 >= 0 ? "+" : ""}${v.ileri20}% · olay yakını: ${v.olayYakini.join(", ") || "yok"}`);
if ((!arg("tepe") && !arg("dip")) || process.argv.includes("--kaydet")) { writeFileSync(new URL("../bot/erken-uyari.json", import.meta.url), JSON.stringify(R, null, 1)); console.log("\nbot/erken-uyari.json yazıldı."); } else console.log("\nÖzel tepe/dip: bot dosyası değişmedi (yazmak için --kaydet).");
