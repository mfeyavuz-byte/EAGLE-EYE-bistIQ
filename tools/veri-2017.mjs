// 📦 2017 → BUGÜN ARAŞTIRMA VERİSİ (2026-12-12, kullanıcı "2017'den bugüne kadar çekerek bak"): tek seferlik çekim, AYRI önbellek ~/.cache/eagle-2017.json
// Biçim simülatör önbelleğiyle aynı ({D, W, HR, IDX}) → `portfolio-sim --cache=` ve tools/genis-olc.mjs okur. Canlı bot, gist ve canlı veri önbelleğine DOKUNMAZ.
// Günlük 10 yıl (2016 sonu →), haftalık 15 yıl ("max" Yahoo'da aylığa düşüyor; 200 haftalık ortalama 2017'de de hesaplansın), XU100 günlük 10 yıl.
// Veri bekçisi: XU100'ün 27.07.2020 "iki sıfır atma" kırılımı (÷100) varsa öncesi ölçeklenir; hisselerde bölünme düzeltmesi data.mjs'teki ortak kodla (fetchRange).
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { fetchRange } from "../bot/data.mjs";
const HIZLI = process.argv.includes("--hizli");   /* ⚡ 2026-12-13: ağır tam koşu yalnız CI'da (GitHub Actions, CI=true) ya da bilerek --tam; yerelde --hizli = 25 hisse, ayrı dosya */
if (!HIZLI && !process.argv.includes("--tam") && !process.env.CI) { console.error("⛔ Ağır koşu: yalnız CI'da (GitHub Actions). Yerelde küçük örneklem: --hizli (25 hisse, ayrı dosya) · bilerek tam koşu: --tam"); process.exit(1); }
const OUT = (process.argv.find(a => a.startsWith("--cache=")) || "").slice(8) || process.env.HOME + (HIZLI ? "/.cache/eagle-2017-hizli.json" : "/.cache/eagle-2017.json"),   /* --cache= (#258: GitHub Actions deney iş akışı) */ J = f => JSON.parse(readFileSync(new URL("../bot/" + f, import.meta.url), "utf8")), EXCL = J("excluded.json");
const EX = new Set([...EXCL.list.filter(x => !EXCL.istisna.includes(x)), ...(EXCL.kalici || [])]), SYMS0 = J("allsymbols.json").filter(s => !EX.has(s) && !/^(XU|ALTIN$|OPT)/.test(s)), SYMS = HIZLI ? J("symbols.json").filter(s => SYMS0.includes(s)).slice(0, 25) : SYMS0;
const ayikla = r => (r || []).filter(b => b && b.close > 0 && b.high > 0 && b.low > 0).map(b => ({ ts: b.ts, date: "", open: b.open > 0 ? b.open : b.close, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }));
const D = {}, W = {}; let bos = 0, t0 = Date.now();
for (let b = 0; b < SYMS.length; b += 8) await Promise.all(SYMS.slice(b, b + 8).map(async s => {
  for (let k = 0; k < 3; k++) try { const d = ayikla(await fetchRange(s, "1d", "10y")), w = ayikla(await fetchRange(s, "1wk", "15y")); if (d.length >= 60) { D[s] = d; W[s] = w; } else bos++; return; } catch { await new Promise(r => setTimeout(r, 1500)); }
  bos++; }));
let IDX = ayikla(await fetchRange("XU100", "1d", "10y"));
{ let k = -1; for (let i = 1; i < IDX.length; i++) if (IDX[i - 1].close / IDX[i].close > 50) k = i;   /* ÷100 kırılımı */
  if (k > 0) { for (let i = 0; i < k; i++) for (const x of ["open", "high", "low", "close"]) IDX[i][x] = +(IDX[i][x] / 100).toFixed(2); console.log(`XU100: ${k} gün ÷100 ölçeklendi (2020 sıfır atma)`); } }
writeFileSync(OUT, JSON.stringify({ D, W, HR: {}, IDX }));
const L = Object.values(D).map(a => a.length).sort((a, b) => a - b), d0 = x => new Date(x + 3 * 3600e3).toISOString().slice(0, 10);
console.log(`✓ ${Object.keys(D).length}/${SYMS.length} hisse (${bos} boş) · günlük mum medyan ${L[L.length >> 1]} · XU100 ${IDX.length} gün ${d0(IDX[0].ts)} → ${d0(IDX.at(-1).ts)} · ${((Date.now() - t0) / 60e3).toFixed(1)} dk → ${OUT}`);
