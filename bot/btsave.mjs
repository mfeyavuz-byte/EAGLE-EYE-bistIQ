// BACKTEST SONUCUNU GİST'E YAZ (site "Backtest" sekmesi okur). Kullanım: node bot/btsave.mjs /tmp/bt.json — GH_GIST_TOKEN + GIST_ID gerekir.
import { readFileSync } from "node:fs";
const f = process.argv[2], T = process.env.GH_GIST_TOKEN, G = process.env.GIST_ID;
if (!f || !T || !G) { console.log("btsave: dosya/anahtar yok — atlandı"); process.exit(0); }
let body; try { body = readFileSync(f, "utf8"); const o = JSON.parse(body); const f2 = process.argv[3]; if (f2) { try { o.src = JSON.parse(readFileSync(f2, "utf8")); body = JSON.stringify(o); } catch {} } } catch (e) { console.log("btsave: JSON okunamadı — atlandı:", e.message); process.exit(0); }   // 2. dosya: kaynak bazlı ölçüm (src-backtest.mjs)
const r = await fetch("https://api.github.com/gists/" + G, { method: "PATCH", headers: { Authorization: "Bearer " + T, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, body: JSON.stringify({ files: { "eagle_backtest.json": { content: body } } }), signal: AbortSignal.timeout(30000) });
console.log("btsave:", r.ok ? "eagle_backtest.json yazıldı" : "HTTP " + r.status);
