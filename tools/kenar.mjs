// 🗺️ KENAR HARİTASI (kenar-haritasi becerisi, 2026-12-06): kenar nerede? Haftalık backtest çıktısından (gist eagle_backtest.json) tek ekran:
// (1) puan → ölçülmüş isabet (AL/SAT dilimleri) (2) Eagle özellik katkısı (simülatör pozisyonları, 3 dilim → ort. R) (3) önceki kayda göre TERS DÖNEN işaretler
// (4) deney adayları (yalnız öneri: kural DEĞİŞTİRMEZ; ölçüm tools/deney.mjs ile, canlıya alma kullanıcı onayıyla).
// Kullanım: node tools/kenar.mjs [--dosya=eagle_backtest.json] [--kaydet]   (--kaydet: bot/kenar-gecmis.json'a tarihli özet; ayda bir)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const G = "https://gist.githubusercontent.com/mfeyavuz-byte/1ed22561b2f2803380f3dfb99cda53e7/raw/";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("="), F = arg("dosya");
const o = F ? JSON.parse(readFileSync(F, "utf8")) : await (await fetch(G + "eagle_backtest.json?t=" + Date.now(), { signal: AbortSignal.timeout(20000) })).json();
const HF = new URL("../bot/kenar-gecmis.json", import.meta.url), H = existsSync(HF) ? JSON.parse(readFileSync(HF, "utf8")) : { kayit: [] }, prev = H.kayit.at(-1);
const f2 = n => (n >= 0 ? "+" : "") + (+n).toFixed(2), grp = k => (o.src?.gruplar || []).find(g => g.k.startsWith(k))?.r || [];
const P = grp("Puan"), dil = yon => P.filter(r => r.n.startsWith(yon)).map(r => ({ d: r.n.replace(/^.*puan /, ""), ort: r.ort, ok: r.ok, pl: r.pl, adet: r.adet }));
const yonu = a => { if (a.length < 3) return 0; const n = a.length, mx = (n - 1) / 2, my = a.reduce((s, r) => s + r.ort, 0) / n; let c = 0; a.forEach((r, i) => c += (i - mx) * (r.ort - my)); return Math.sign(c); };
const AL = dil("AL"), SAT = dil("SAT"), ozet = { tarih: new Date().toISOString().slice(0, 10), bt: o.ts ? new Date(o.ts).toISOString().slice(0, 10) : null,
  alYon: yonu(AL), alOk: AL.filter(r => r.ok).length, satOk: SAT.filter(r => r.ok).length, feat: {} };
console.log(`KENAR HARİTASI · backtest ${ozet.bt || "?"} · evren ${o.src?.evren || o.evren || "?"}${prev ? ` · önceki kayıt ${prev.tarih}` : " · ilk kayıt yok (--kaydet)"}`);
const yz = y => y > 0 ? "puan arttıkça İYİLEŞİYOR" : y < 0 ? "puan arttıkça KÖTÜLEŞİYOR" : "düz/belirsiz";
console.log(`\nPuan → isabet (10 gün, XU100'e göre, maliyet sonrası):`);
console.log(`  AL : ${AL.map(r => `${r.d} ${f2(r.ort)}%${r.ok ? " ✓" : ""}`).join(" · ") || "veri yok"} → ${yz(ozet.alYon)}, kenarlı dilim ${ozet.alOk}`);
console.log(`  SAT: ${SAT.map(r => `${r.d} ${f2(r.ort)}%${r.ok ? " ✓" : ""}`).join(" · ") || "veri yok"} → kenarlı dilim ${ozet.satOk}`);
const FT = o.feat || {}; if (Object.keys(FT).length) { console.log(`\nEagle özellik katkısı (simülatör B pozisyonları, alt / orta / üst dilim → ort. R):`);
  for (const [k, v] of Object.entries(FT)) { const d = v.at(-1).avgR - v[0].avgR; ozet.feat[k] = Math.sign(Math.round(d * 100)); console.log(`  ${k.padEnd(9)} ${v.map(x => f2(x.avgR)).join(" / ")}  ${d > 0.1 ? "↑ yüksek değer iyi" : d < -0.1 ? "↓ yüksek değer KÖTÜ" : "≈ etkisiz"}`); } }
else console.log("\nÖzellik katkısı: backtest çıktısında yok (haftalık backtest bir kez koşunca gelir).");
const ters = []; if (prev) { if (prev.alYon && ozet.alYon && prev.alYon !== ozet.alYon) ters.push(`AL puan yönü döndü (${yz(prev.alYon)} → ${yz(ozet.alYon)})`);
  if (prev.satOk >= 2 && ozet.satOk < 2) ters.push(`SAT kenarı zayıfladı (${prev.satOk} → ${ozet.satOk} dilim)`);
  for (const [k, v] of Object.entries(ozet.feat)) if (prev.feat?.[k] && v && prev.feat[k] !== v) ters.push(`${k} etkisi ters döndü`); }
console.log(`\nTers dönen işaret: ${ters.length ? ters.join(" · ") : prev ? "yok" : "kıyas için önceki kayıt yok"}`);
const ad = [];
if (ozet.alOk === 0 && ozet.satOk >= 2) ad.push("son 10 günde SAT puanı ≥ 60 almış hisseyi Eagle ALMASIN (SAT kenarı tutarlı, AL'ın yok) → SCEN'e senaryo ekle, tools/deney.mjs");
if (ozet.feat.conf < 0) ad.push("sıralamada puan ağırlığını düşür (yüksek puanlı pozisyonların R'si düşük) → deney");
for (const [k, v] of Object.entries(ozet.feat)) if (v > 0 && k !== "conf" && (FT[k].at(-1).avgR - FT[k][0].avgR) > 0.2) ad.push(`sıralamada ${k} ağırlığını artır (üst dilim belirgin iyi) → deney`);
console.log(`\nDeney adayları (öneri; kural değişmez, ölçüm deney ile, canlıya alma onayla):\n${ad.map(x => "  • " + x).join("\n") || "  yok"}`);
if (process.argv.includes("--kaydet")) { H.kayit.push(ozet); writeFileSync(HF, JSON.stringify(H, null, 1)); console.log(`\nbot/kenar-gecmis.json'a yazıldı (${H.kayit.length} kayıt).`); }
else if (!prev || (Date.now() - Date.parse(prev.tarih)) / 864e5 > 30) console.log("\nAylık kayıt zamanı: node tools/kenar.mjs --kaydet");
