// 🏷 HİSSE ADI + LOGO (2026-12-06): resmi unvan KAP şirket listesinden (Türkçe karakterli), logo TradingView'dan (açık, logoid).
// İstisna (standalone/logos/ öncelikli): BJKAS/GSRAY (yıldızsız güncel arma, Wikimedia) · TRALT/TRMET/TRENJ (eski Koza/İpek — TradingView hâlâ eski logo) → standalone/logos/ (resmi siteden) ya da baş harfler · ASELS (Mayıs 2026 yeni amblem, aselsan.com).
// Çalıştır: node tools/meta.mjs → standalone/meta.json  ·  BIST endeks/şirket değişiminde yeniden çalıştır (veri-kaynaklari becerisi).
import { writeFileSync, existsSync } from "node:fs";
const UA = { "User-Agent": "Mozilla/5.0" };
const kap = (await (await fetch("https://www.kap.org.tr/tr/bist-sirketler", { headers: UA })).text()).replace(/\\"/g, '"');
const N = {};
for (const m of kap.matchAll(/"kapMemberTitle":"([^"]+)","relatedMemberTitle":"[^"]*","stockCode":"([^"]+)"/g))
  for (const c of m[2].split(/[,\s]+/).filter(Boolean)) N[c] = N[c] || m[1];
const KEEP = /^(A\.Ş\.|A\.O\.|T\.A\.Ş\.|T\.A\.O\.|GYO|Y\.O\.|YO|B\.V\.|N\.V\.|AG|SE|PLC|ETF|BİST|BIST|TR|HSBC|ICBC|QNB|ING|BNP|ABD|AEO|IGS)$/u, LOW = new Set(["ve", "ile", "de", "da", "için"]);
const tc = s => s.split(/\s+/).map((w, i) => { if (KEEP.test(w)) return w; const l = w.toLocaleLowerCase("tr-TR"); if (i && LOW.has(l)) return l; return l.charAt(0).toLocaleUpperCase("tr-TR") + l.slice(1); }).join(" ");
const tv = await (await fetch("https://scanner.tradingview.com/turkey/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ columns: ["name", "logoid", "description"], filter: [{ left: "type", operation: "in_range", right: ["stock", "fund", "dr"] }], range: [0, 2000] }) })).json();
const OLD = new Set(["TRALT", "TRMET", "TRENJ"]), out = {};
for (const r of tv.data) { const [s, lg, d] = r.d; const own = existsSync(`standalone/logos/${s}.png`) ? `logos/${s}.png` : null;
  out[s] = [N[s] ? tc(N[s]) : d, own || (OLD.has(s) || !lg ? "" : `https://s3-symbol-logo.tradingview.com/${lg}.svg`)]; }
for (const [s, n] of Object.entries(N)) if (!out[s]) out[s] = [tc(n), ""];
const UP = { ASELS: ["Aselsan", "ASELSAN"] };   // 2026-12-06 kullanıcı: marka adı büyük harf (uygulamadaki ad listesiyle aynı)
for (const [s, [a, b]] of Object.entries(UP)) if (out[s]) out[s][0] = out[s][0].replace(a, b);
writeFileSync("standalone/meta.json", JSON.stringify(out));
console.log("hisse", Object.keys(out).length, "· KAP adı", Object.keys(out).filter(s => N[s]).length, "· logo", Object.values(out).filter(x => x[1]).length);
for (const s of ["THYAO", "SISE", "TRALT", "TRMET", "TRENJ", "EREGL", "ISCTR", "GARAN"]) console.log(s, JSON.stringify(out[s]));
