// 🧱 KIRILIM / 200 HMA OLAY ÖLÇÜMÜ (2026-12-12, kullanıcı "hepsini önerdiğin sırayla yap … mükemmel şekilde ölç ve ekle"; arsiv/oneriler/ONERILER-KIRILIM-SWING.md madde 2)
// Ağ YOK: 2 yıllık önbellek (~/.cache/eagle-sim-2y.json; 5 yıl yalnız kullanıcı "veri çek" derse). bot/kirilim.mjs'in canlıyla AYNI kodu, tek ileri geçiş (gelecek sızıntısı yok).
// Her olay: giriş = olay günü kapanışı (KP canlıda açık) · çıkış: stop / hedef / 20. gün kapanışı, hangisi önce (aynı gün ikisi → stop, kötümser) · R = (çıkış − giriş − maliyet) / (giriş − stop).
// Kıyas: XU100'e göre 10 gün fazla getiri · 3 dönem (takvim üçte biri) · PLASEBO: aynı hisse, rastgele gün, AYNI stop % ve hedef R, 500 tekrar → olayın yüzdeliği.
// Karar (olcum becerisi): ✓ = ort. R > 0 + 3 dönemde aynı yön (+) + plasebo ≥ %95 · ≈ = ort. R > 0 ama şartlardan biri eksik · ✗ = ort. R ≤ 0.
// Kullanım: node tools/kirilim-olc.mjs [--maliyet=0.2] [--kaydet]   (--kaydet: bot/kural-defteri.json'a satır)
import { readFileSync, writeFileSync } from "node:fs";
import { kirilimTara, hmaOlay, KP } from "../bot/kirilim.mjs";
const C = JSON.parse(readFileSync(process.env.HOME + "/.cache/eagle-sim-2y.json", "utf8")), COST = +((process.argv.find(a => a.startsWith("--maliyet=")) || "=0.2").split("=")[1]) / 100;
const day = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), XM = new Map(C.IDX.map(r => [day(r.ts), r.close])), XD = C.IDX.map(r => day(r.ts));
const t1 = XD[Math.floor(XD.length / 3)], t2 = XD[Math.floor(XD.length * 2 / 3)], per = d => d < t1 ? 0 : d < t2 ? 1 : 2;
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;   /* sabit tohum: tekrar edilebilir */
/* çıkış simülasyonu: j gün kapanışında giriş */
function sonuc(a, j, stop, hedef) { const e = a[j].close, r0 = e - stop; if (!(r0 > 0)) return null;
  for (let k = j + 1; k <= Math.min(j + 20, a.length - 1); k++) { const b = a[k]; if (b.low <= stop) return ((Math.min(stop, b.open) - e) - e * COST) / r0; if (b.high >= hedef) return ((Math.max(hedef, b.open) - e) - e * COST) / r0; }
  const k = Math.min(j + 20, a.length - 1); return k > j + 4 ? ((a[k].close - e) - e * COST) / r0 : null; }
const fazla = (a, j) => { const k = j + 10; if (k >= a.length) return null; const x0 = XM.get(day(a[j].ts)), x1 = XM.get(day(a[k].ts)); return x0 && x1 ? (a[k].close / a[j].close - x1 / x0) * 100 : null; };
/* haftalık: olay gününden önce biten haftalar + o günün kapanışı (canlıdaki yarım hafta gibi) */
const haftaAsOf = (W, a, j) => { const t = a[j].ts, w = W.filter(b => b.ts + 7 * 864e5 <= t + 6 * 3600e3); return [...w, { close: a[j].close }]; };
const EV = {}, add = (t, s, a, j, stop, hedef) => { const R = sonuc(a, j, stop, hedef); if (R == null) return; (EV[t] ||= []).push({ s, j, d: day(a[j].ts), R, x: fazla(a, j), sp: (a[j].close - stop) / a[j].close, hr: (hedef - a[j].close) / (a[j].close - stop) }); };
for (const [s, a] of Object.entries(C.D)) { if (!a || a.length < KP.pen + 30 || /^XU/.test(s)) continue;
  for (const o of kirilimTara(a).ev) add(o.t === "KONS" ? "KONS" : o.t, s, a, o.j, o.t === "BASARISIZ" ? a[o.j].close * 0.95 : o.stop, o.t === "BASARISIZ" ? a[o.j].close * 1.15 : o.hedef);
  const W = C.W[s] || []; if (W.length >= 200) for (let j = 220; j < a.length - 5; j++) { const w = haftaAsOf(W, a, j); if (w.length < 201) continue; const o = hmaOlay(a.slice(0, j + 1), w); if (o) add("HMA " + o.t, s, a, j, o.stop, o.hedef); } }
const ort = x => x.length ? x.reduce((p, q) => p + q, 0) / x.length : 0, f2 = x => (x >= 0 ? "+" : "") + x.toFixed(2);
function plasebo(L) { const M = []; for (let r = 0; r < 500; r++) { const v = []; for (const e of L) { const a = C.D[e.s]; for (let t = 0; t < 5; t++) { const j = 130 + Math.floor(rnd() * (a.length - 150)); if (j < 1) continue; const p = a[j].close, st = p * (1 - e.sp), R = sonuc(a, j, st, p + e.hr * (p - st)); if (R != null) { v.push(R); break; } } } M.push(ort(v)); }
  return M.sort((p, q) => p - q); }
const satir = [], kayit = [];
console.log(`🧱 Kırılım / 200 HMA olay ölçümü · ${Object.keys(C.D).length} hisse · ${XD[0]} → ${XD.at(-1)} · maliyet %${COST * 100} · dönemler <${t1} | <${t2} | sonrası\n`);
console.log("olay            n    ort.R   isabet  10g fazla%   dönem R (1|2|3)          plasebo   karar");
for (const t of ["KIRILIM", "ONAY", "KONS", "BASARISIZ", "HMA GERI", "HMA DESTEK"]) { const L = EV[t] || []; if (!L.length) { console.log(t.padEnd(14), "olay yok"); continue; }
  const R = ort(L.map(e => e.R)), P = [0, 1, 2].map(p => L.filter(e => per(e.d) === p)), pr = P.map(x => x.length ? ort(x.map(e => e.R)) : null), xs = L.map(e => e.x).filter(x => x != null);
  const M = plasebo(L), yz = M.filter(m => m < R).length / M.length * 100, uc = pr.every(x => x != null && x > 0), win = L.filter(e => e.R > 0).length / L.length * 100;
  const k = t === "BASARISIZ" ? (R < 0 && pr.every(x => x != null && x < 0) && yz <= 5 ? "✓ kaçın" : R < 0 ? "≈ kaçın" : "✗") : R <= 0 ? "✗" : uc && yz >= 95 ? "✓" : "≈";
  const s = `${t.padEnd(14)} ${String(L.length).padStart(4)}  ${f2(R).padStart(6)}  %${win.toFixed(0).padStart(3)}   ${f2(ort(xs)).padStart(7)}    ${pr.map((x, i) => x == null ? "  -  " : f2(x) + "(" + P[i].length + ")").join(" | ").padEnd(26)} %${yz.toFixed(0).padStart(3)}     ${k}`;
  console.log(s); satir.push(s); kayit.push({ t, n: L.length, R: +R.toFixed(3), win: +win.toFixed(1), x10: +ort(xs).toFixed(2), donem: pr.map(x => x == null ? null : +x.toFixed(3)), plasebo: +yz.toFixed(1), karar: k }); }
console.log("\nNot: BASARISIZ satırı alım değil; sonrası düşüş mü diye bakılır (stop %5 · hedef %15 simetrik ölçek), ✓ kaçın = başarısız kırılımdan sonra girmemek doğru.");
if (process.argv.includes("--kaydet")) { const f = new URL("../bot/kural-defteri.json", import.meta.url), D = JSON.parse(readFileSync(f, "utf8")), T = new Date().toISOString().slice(0, 10);
  for (const r of kayit) D.kurallar.push({ ad: "olay: " + r.t, kaynak: "tools/kirilim-olc.mjs", tarih: T, pencere: `${XD[0]}→${XD.at(-1)} (2 yıl önbellek)`, n: r.n, sonuc: `${r.karar} · ort. R ${r.R} · isabet %${r.win} · 10g fazla %${r.x10} · dönem ${r.donem.join("/")} · plasebo %${r.plasebo}` });
  writeFileSync(f, JSON.stringify(D, null, 1)); console.log("→ bot/kural-defteri.json'a " + kayit.length + " satır yazıldı"); }
writeFileSync(new URL("../bot/kirilim-olc.json", import.meta.url), JSON.stringify({ tarih: new Date().toISOString().slice(0, 10), pencere: [XD[0], XD.at(-1)], olay: kayit }, null, 1));
