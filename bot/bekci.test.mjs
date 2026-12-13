// 🩺 sessiz bayatlama bekçisi testi (2026-12-08, #175)
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { bayatlar, BEKCI } from "./run.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const now = Date.parse("2026-12-08T16:00:00Z"), gun = n => now - n * 864e5;
const B = bayatlar({ "eagle_mcp.json": gun(4.3), "eagle_index.json": gun(1), "eagle_fund.json": gun(0.5), "eagle_backtest.json": gun(9) }, now);
ok(B.map(x => x.f).join() === "eagle_mcp.json,eagle_backtest.json" && B[0].gun === 4, "MCP 4 gün + backtest 9 gün bayat; taze olanlar sessiz");
ok(bayatlar({}, now).length === 0, "okunamayan dosya bayat sayılmaz (yanlış alarm yok)");
ok(BEKCI["eagle_mcp.json"][0] === 2 && BEKCI["eagle_backtest.json"][0] === 8, "sınırlar: MCP 2 gün · backtest 8 gün");
const R = botKaynak(), H = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
ok(/st\.bayatDay === d\) return B\.length;\s*st\.bayatDay = d;/.test(R), "uyarı günde en çok 1");
ok(/await mcpCacheBuild\(st\); \} catch[^\n]*\n  try \{ await bekci\(st\); \}/.test(R), "gün sonunda MCP önbelleğinden sonra çalışır");
ok(/bayat: st\.bayat \|\| null/.test(R) && /d\.bayat&&d\.bayat\.l&&d\.bayat\.l\.length\?'<div class="row"><span class="lv">⚠ Bayat veri: '/.test(H), "site sağlık kartında aynı liste");
ok(/backtest\.yml\/dispatches/.test(R) && /x\.f === "eagle_backtest\.json"/.test(R), "backtest bayatsa iş akışı bir kez tetiklenir");
console.log(fail ? `✗ ${fail} hata` : "✓ bekçi testleri geçti"); process.exit(fail ? 1 : 0);
