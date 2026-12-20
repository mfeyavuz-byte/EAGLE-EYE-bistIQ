// 📅 F21–F23 BIST olay ölçümü CLI (bot/olay-f.mjs). Ağır: yalnız bulutta (deney.yml olay OLAYF, 2017 önbelleği). Mac'te yalnız --hizli (2 yıllık önbellek, ek veri yok).
//   node tools/olay-f.mjs [--veri=dosya] [--olaylar] [--saatlik] [--json=dosya]
//   --olaylar: Yahoo bölünme + temettü günleri (events=div,split, veri indirme) · --saatlik: Yahoo 60 dk → kapanış seansı ↔ son işlem (son 2 yıl)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { olayOlc, olayMetni, temettuOncesi, temettuMetni } from "../bot/olay-f.mjs";
import { abcOlc, abcMetni } from "./abc-olc.mjs";
const A = process.argv.slice(2), arg = k => (A.find(a => a.startsWith(`--${k}=`)) || "").slice(k.length + 3), H = process.env.HOME + "/.cache/";
if (!process.env.CI && !A.includes("--hizli")) { console.error("Ağır ölçüm yalnız bulutta (deney.yml olay OLAYF). Mac'te: --hizli"); process.exit(2); }
const V = arg("veri") || (A.includes("--hizli") ? H + "eagle-sim-2y.json" : H + "eagle-2017.json"); if (!existsSync(V)) { console.error("veri yok: " + V); process.exit(2); }
const C = JSON.parse(readFileSync(V, "utf8")), gun = ts => new Date(ts + 3 * 3600e3).toISOString().slice(0, 10), ek = {};
const yahoo = async (s, q) => { for (const h of ["query1", "query2"]) { try { const r = await fetch(`https://${h}.finance.yahoo.com/v8/finance/chart/${s}.IS?${q}`, { signal: AbortSignal.timeout(15000) }); if (r.ok) return (await r.json())?.chart?.result?.[0]; } catch {} } return null; };
const havuz = async (L, f, n = 6) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < L.length) await f(L[i++]); })); };
const S = Object.keys(C.D).filter(s => !/^XU/.test(s));
if (A.includes("--olaylar")) { let n = 0; await havuz(S, async s => { const r = await yahoo(s, "interval=1d&range=10y&events=div,split"); const e = r?.events || {}; if (!r) return; n++;
  (ek[s] ||= {}).bolunme = new Set(Object.values(e.splits || {}).map(x => gun(x.date * 1000))); ek[s].temettu = new Set(Object.values(e.dividends || {}).map(x => gun(x.date * 1000))); }); console.log(`olay takvimi: ${n}/${S.length} hisse`); }
if (A.includes("--saatlik")) { let n = 0; await havuz(S, async s => { const r = await yahoo(s, "interval=60m&range=2y"); const t = r?.timestamp, c = r?.indicators?.quote?.[0]?.close; if (!t || !c) return; n++;
  const son = new Map(); t.forEach((x, i) => { const d = new Date(x * 1000 + 3 * 3600e3); if (c[i] > 0 && d.getUTCHours() <= 17) son.set(gun(x * 1000), c[i]); });
  const M = new Map(); for (const b of C.D[s] || []) { const d = gun(b.ts), v = son.get(d); if (v > 0 && b.close > 0) M.set(d, b.close / v - 1); } (ek[s] ||= {}).kapanisSeansi = M; }); console.log(`saatlik: ${n}/${S.length} hisse`); }
const R = olayOlc(C, gun, { ek, bas: arg("bas") || "2017-01-01" });
if (A.includes("--olaylar")) { R.temettuOncesi = temettuOncesi(C, gun, ek, { bas: arg("bas") || "2017-01-01" }); }
R.notlar = ["Endeks giriş/çıkış ve bilanço tarihi geçmişi: ücretsiz kaynak doğrulanmadı → ölçülmedi", "Evren: önbellekteki hisseler (bugün işlem görenler; borsadan çıkanlar eksik olabilir)"];
console.log(olayMetni(R) + (R.temettuOncesi ? "\n" + temettuMetni(R.temettuOncesi) : "") + "\n" + R.notlar.map(x => "ℹ " + x).join("\n"));
if (A.includes("--abc") || /eagle-2017/.test(V)) { R.abc = abcOlc(C, gun); console.log(abcMetni(R.abc)); }   /* 📐 Elliott ABC (OLCUM-ABC.md): 2017 verisi varsa her koşuda */
writeFileSync(arg("json") || new URL("../bot/olay-f.json", import.meta.url), JSON.stringify({ tarih: new Date().toISOString().slice(0, 10), ...R }, null, 1) + "\n");
