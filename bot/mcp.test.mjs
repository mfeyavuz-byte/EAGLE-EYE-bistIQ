// 🔥 MCP önbelleği testi (2026-12-08, #170): ısınma + tek tekrar + hata nedeni günlüğe.
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
import { mcpCall, mcpHealth } from "./mcp.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const F = globalThis.fetch, yanit = o => new Response("data: " + JSON.stringify(o) + "\n");
globalThis.fetch = async () => yanit({ result: { isError: true, content: [{ text: "Too Many Requests. Rate limited." }] } });
ok((await mcpCall("get_quote", { symbol: "X" })) === null && /^araç hatası: Too Many/.test(mcpHealth.last), "araç hatası (isError) neden olarak kaydedilir");
globalThis.fetch = async () => new Response("");
ok((await mcpCall("get_quote", { symbol: "X" })) === null && mcpHealth.last === "boş yanıt", "boş yanıt kaydedilir");
globalThis.fetch = async () => yanit({ result: { content: [{ text: '{"a":1}' }] } });
ok((await mcpCall("get_quote", { symbol: "X" }))?.a === 1, "normal yanıt okunur");
globalThis.fetch = F;
const R = botKaynak(), i = R.indexOf("async function mcpCacheBuild"), B = R.slice(i, R.indexOf("\n}\n", i));
ok(/await mcpCall\("get_quote", \{ symbol: "THYAO", market: "bist" \}, 45000\);\s*let ok = 0/.test(B), "dalgadan önce tek ısınma isteği (45 sn)");
ok(/ok < jobs\.length \* 0\.3 && fail\.length\) \{[^\n]*await sleep\(60000\); await run\(fail\.splice\(0\), 2\)/.test(B), "%30 altındaysa 60 sn sonra düşenler BİR kez");
ok(/eski önbellek korunuyor/.test(B) && /mcpHealth\.last/.test(B), "yine düşerse eski önbellek korunur + neden yazılır");
const S = R.slice(R.indexOf("async function runSummaryMode"), R.indexOf("async function runSummaryMode") + 6000);
ok(S.indexOf("await sendTG(_ds") < S.indexOf("await mcpCacheBuild(st)"), "gün sonu mesajı MCP önbelleğinden ÖNCE gider (gecikmez)");
console.log(fail ? `✗ ${fail} hata` : "✓ MCP ısınma testleri geçti"); process.exit(fail ? 1 : 0);
