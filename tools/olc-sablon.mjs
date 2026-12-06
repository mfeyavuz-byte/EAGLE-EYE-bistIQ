// 📏 ÖLÇÜM ŞABLONU (olcum becerisi): yeni kuralı KURAL fonksiyonuna yaz → 3 dönem, XU100'e göre fazla getiri, maliyet sonrası, tutarlılık bayrağı.
// 2026-12-06: + PLASEBO (aynı dönemde rastgele giriş, 500 tekrar → kuralın yüzdeliği; ≥95 değilse "şanstan ayrışmıyor")
//             + GEÇMİŞ EVREN (--evren=pit, varsayılan: her hafta o günkü 20 gün TL hacmiyle ilk 200; bugünkü listeyi geçmişe taşımaz)
//             + KURAL SAYIMI (--kaydet="kural adı" → bot/kural-defteri.json'a satır; toplam sayı ve "şansla tutarlı" beklentisi yazılır)
// Kullanım: node tools/olc-sablon.mjs [--n=200] [--y=5y] [--h=5,10] [--maliyet=0.2] [--evren=pit|sabit] [--kaydet="ad"]
import { readFileSync, writeFileSync } from "node:fs";
import { fetchRange, istDay } from "../bot/data.mjs";
const arg = k => (process.argv.find(a => a.startsWith("--" + k + "=")) || "").split("=").slice(1).join("=");
const N = +(arg("n") || 200), Y = arg("y") || "5y", H = (arg("h") || "5,10").split(",").map(Number), COST = +(arg("maliyet") || 0.2), EVREN = arg("evren") || "pit", KAYDET = arg("kaydet");
// ── KURAL: d = günlük mumlar [{ts,open,high,low,close,volume}], i = gün indeksi → 1 (AL) / -1 (SAT) / 0 ──
const KURAL = (d, i) => { const c = d.map(r => r.close); if (i < 20) return 0; const m20 = c.slice(i - 19, i + 1).reduce((a, b) => a + b) / 20; return c[i - 1] < m20 && c[i] > m20 ? 1 : 0; };   // örnek: MA20 yukarı kesişim
const J = f => JSON.parse(readFileSync(new URL("../bot/" + f, import.meta.url), "utf8")), EXCL = J("excluded.json");
const EX = new Set([...EXCL.list.filter(x => !EXCL.istisna.includes(x)), ...(EXCL.kalici || [])]);
const SYMS = EVREN === "pit" ? J("allsymbols.json").filter(s => !EX.has(s) && !/^(XU|ALTIN$|OPT)/.test(s)) : J("symbols.json").slice(0, N);
const xu = await fetchRange("XU100", "1d", Y), XM = new Map(xu.map(r => [istDay(r.ts), r.close])), XD = xu.map(r => istDay(r.ts));
const t1 = XD[Math.floor(XD.length / 3)], t2 = XD[Math.floor(XD.length * 2 / 3)], R = H.map(() => [[], [], []]), POOL = H.map(() => [[], [], []]);
const DATA = new Map(); for (let b = 0; b < SYMS.length; b += 8) await Promise.all(SYMS.slice(b, b + 8).map(async s => { try { const d = await fetchRange(s, "1d", Y); if (d && d.length >= 60) DATA.set(s, d); } catch {} }));
// geçmiş evren: hafta → o haftanın ilk N'i (önceki 20 günün TL hacmi)
const wk = day => new Date(Date.parse(day) - ((new Date(day).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10), UNI = new Map();
if (EVREN === "pit") { const IX = new Map([...DATA].map(([s, d]) => [s, new Map(d.map((r, i) => [istDay(r.ts), i]))]));
  for (const day of XD) { const w = wk(day); if (UNI.has(w)) continue; const V = [];
    for (const [s, d] of DATA) { const j = (IX.get(s).get(day) ?? -1) - 1; if (j < 25) continue; let t = 0; for (let i = j - 19; i <= j; i++) t += d[i].close * (d[i].volume || 0); V.push([s, t / 20]); }
    UNI.set(w, new Set(V.sort((a, b) => b[1] - a[1]).slice(0, N).map(x => x[0]))); } }
for (const [s, d] of DATA) {
  for (let i = 0; i < d.length; i++) { const day = istDay(d[i].ts); if (EVREN === "pit" && !UNI.get(wk(day))?.has(s)) continue; const p = day < t1 ? 0 : day < t2 ? 1 : 2;
    const dir = KURAL(d, i);
    H.forEach((h, j) => { if (i + h >= d.length) return; const x0 = XM.get(day), x1 = XM.get(istDay(d[i + h].ts)); if (!(x0 && x1)) return;
      const f = (d[i + h].close / d[i].close - x1 / x0) * 100; if (i % 3 === 0) POOL[j][p].push(f);   // plasebo havuzu (koşulsuz)
      if (dir) R[j][p].push(dir * f - COST); }); } }
const av = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const placebo = (j, dir) => { const all = R[j].flat(), real = av(all), M = []; if (all.length < 10) return null;
  for (let r = 0; r < 500; r++) { let t = 0, n = 0; R[j].forEach((a, p) => { const P = POOL[j][p]; for (let k = 0; k < Math.min(a.length, 300); k++) { t += dir * P[Math.floor(rnd() * P.length)] - COST; n++; } }); M.push(n ? t / n : 0); }
  return Math.round(M.filter(x => x < real).length / M.length * 100); };
const dir0 = Math.sign(av(R[0].flat()) + COST) || 1, sonuc = [];
H.forEach((h, j) => { const all = R[j].flat(), pl = placebo(j, dir0), ok = R[j].every(a => a.length >= 10 && av(a) > 0) && pl != null && pl >= 95;
  sonuc.push(`${h}g ${ok ? "✓" : "✗"}`);
  console.log(`${h} gün: ${all.length} sinyal · maliyet sonrası XU100'e göre ort. ${av(all).toFixed(2)}% · isabet %${Math.round(all.filter(x => x > 0).length / (all.length || 1) * 100)} · dönemler ${R[j].map(a => av(a).toFixed(2)).join(" / ")} · plasebo ${pl ?? "?"}. yüzdelik → ${ok ? "✓ TUTARLI (canlıya aday)" : "kenar yok (bilgi)"}`); });
console.log(`Evren: ${EVREN === "pit" ? `geçmişe göre (haftalık hacim ilk ${N}, ${DATA.size} hisse verisi)` : `sabit (bugünkü listenin ilk ${N}'i — hayatta kalma yanlılığı var)`}`);
{ const f = new URL("../bot/kural-defteri.json", import.meta.url), L = JSON.parse(readFileSync(f, "utf8"));
  if (KAYDET) { L.kurallar.push({ ad: KAYDET, kaynak: "tools/olc-sablon.mjs", tarih: new Date().toISOString().slice(0, 10), sonuc: sonuc.join(" · ") }); writeFileSync(f, JSON.stringify(L, null, 1)); }
  const n = L.kurallar.length; console.log(`Kural sayımı: defterde ${n} kural. Kenarı olmayanların ~%12,5'i 3 dönemde de + çıkar → ~${Math.round(n * 0.125)} tanesi şansla tutarlı görünebilir (plasebo şartı bunun için).${KAYDET ? " · bu ölçüm deftere yazıldı" : " · deftere yazmak için --kaydet=\"ad\""}`); }
