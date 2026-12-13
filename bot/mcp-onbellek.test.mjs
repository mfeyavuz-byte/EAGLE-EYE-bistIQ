// 🧷 BORSA MCP ÖNBELLEĞİ (2026-12-11, kullanıcı "borsa mcp güncelliği ve veri çekilmesini kontrol et") — ağsız.
// Sunucu yarı yolda düşünce (HTTP 503) yarım dosya dünkü iyi veriyi siliyordu → düşen kalemde son iyi veri 7 güne kadar korunur.
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
const B = botKaynak();
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
ok(/const old = await gistGet\("eagle_mcp\.json", null\)/.test(B) && /old !== READ_FAILED && old\.c/.test(B), "eski dosya okunur; okunamazsa (READ_FAILED) yalnız taze veri yazılır");
ok(/if \(!\(k in c\) && _now - t < 7 \* 864e5\) \{ c\[k\] = v; kt\[k\] = t; kept\+\+; \}/.test(B), "düşen kalemde son iyi veri 7 güne kadar korunur, taze veri her zaman önde");
ok(/JSON\.stringify\(\{ ts: _now, syms: syms_, c, kt \}\)/.test(B), "kalem başına zaman (kt) yazılır, uygulamanın okuduğu c biçimi aynı");
ok(/if \(ok < \(eksik \? 1 : jobs\.length \* 0\.3\)\) \{ console\.log\(`⚠ MCP önbelleği/.test(B), "%30 altında hiç yazılmaz (eski dosya korunur); tekrarda tek taze kalem yeter");
ok(/st\.mcpPart = eks\.length > jobs\.length \* 0\.2 \|\| \(eksik && eks\.length\) \? \{ d: st\.dayKey, t: Date\.now\(\), eksik: eks, tekrar: !!eksik \} : null/.test(B), "taze < %80 ise eksik kalemler günün kaydına yazılır");
ok(/\} else if \(st\.mcpPart\?\.d === st\.dayKey && !st\.mcpPart\.tekrar && st\.mcpPart\.eksik\?\.length && Date\.now\(\) - st\.mcpPart\.t > 3600e3\) \{/.test(B) && /st\.mcpPart\.tekrar = true;\s+try \{ await mcpCacheBuild\(st, st\.mcpPart\.eksik\)/.test(B), "MCP eksik kalem tekrar denemesi: aynı gün, ≥60 dk sonra, bir kez, yalnız eksikler");
ok(/jobs\.splice\(0, jobs\.length, \.\.\.jobs\.filter\(j => E\.has\(j\[0\]\)\)\)/.test(B), "tekrarda yalnız eksik kalemler çekilir (sunucuya ek yük yok)");
// birleştirme mantığı birebir
const c = { "scan_stocks|XU100|oversold|1d": { stocks: [1] } }, now = Date.parse("2026-12-11T10:24:00Z"), kt = { "scan_stocks|XU100|oversold|1d": now };
const old = { ts: now - 864e5, c: { "scan_stocks|XU100|oversold|1d": { stocks: [0] }, "get_quote|THYAO": { p: 315 }, "get_news|ASELS": { n: 1 } }, kt: { "get_news|ASELS": now - 9 * 864e5 } };
for (const [k, v] of Object.entries(old.c)) { const t = old.kt?.[k] || old.ts || 0; if (!(k in c) && now - t < 7 * 864e5) { c[k] = v; kt[k] = t; } }
ok(c["scan_stocks|XU100|oversold|1d"].stocks[0] === 1 && c["get_quote|THYAO"].p === 315 && !c["get_news|ASELS"] && kt["get_quote|THYAO"] === now - 864e5, "örnek: taze tarama kalır, dünkü fiyat korunur, 9 günlük haber atılır");
console.log(fail ? `✗ ${fail} hata` : "✓ MCP önbelleği son iyi veriyi korur · MCP eksik kalem tekrar denemesi"); process.exit(fail ? 1 : 0);
