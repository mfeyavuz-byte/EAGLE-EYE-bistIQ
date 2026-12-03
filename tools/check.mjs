// SÖZDİZİMİ + YAPI KONTROLÜ (her push'ta GitHub'da ve elle: node tools/check.mjs). Bağımlılık yok.
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path"; import { tmpdir } from "node:os";
const R = new URL("..", import.meta.url).pathname, T = mkdtempSync(join(tmpdir(), "chk-")); let fail = 0;
const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const syn = (f, label = f) => { try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); ok(true, label); } catch (e) { ok(false, label + "\n" + String(e.stderr).slice(0, 600)); } };
for (const f of readdirSync(R + "bot").filter(f => f.endsWith(".mjs"))) syn(R + "bot/" + f, "bot/" + f);
for (const f of ["tools/smoke.mjs", "tools/check.mjs", "tools/sw.test.mjs", "standalone/sw.js"]) syn(R + f, f);
for (const h of ["index.html", "bot.html"]) {
  const s = readFileSync(R + "standalone/" + h, "utf8"), B = [...s.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  B.forEach((b, i) => { const f = join(T, h + "." + i + ".js"); writeFileSync(f, b); syn(f, `standalone/${h} betik ${i + 1}/${B.length}`); });
}
for (const f of ["standalone/manifest.json", ...readdirSync(R + "bot").filter(f => f.endsWith(".json")).map(f => "bot/" + f)]) { try { JSON.parse(readFileSync(R + f, "utf8")); ok(true, f); } catch (e) { ok(false, f + ": " + e.message); } }
{ const sw = (readFileSync(R + "standalone/sw.js", "utf8").match(/CACHE\s*=\s*['"](feysbot-v\d+)['"]/) || [])[1], bi = (readFileSync(R + "standalone/index.html", "utf8").match(/window\.__BUILD='(feysbot-v\d+)'/) || [])[1];
  ok(!!sw && sw === bi, `sw.js önbellek sürümü = uygulamanın __BUILD sürümü (${sw} / ${bi}) — farklıysa telefon eski görünümü açar`); }
console.log(fail ? `\n❌ ${fail} BAŞARISIZ` : "\n✅ SÖZDİZİMİ KONTROLÜ GEÇTİ"); process.exit(fail ? 1 : 0);
