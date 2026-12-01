// BACKTEST SONUCUNU GİST'E YAZ (site "Backtest" sekmesi okur). Kullanım: node bot/btsave.mjs /tmp/bt.json — GH_GIST_TOKEN + GIST_ID gerekir.
import { readFileSync } from "node:fs";
const f = process.argv[2], T = process.env.GH_GIST_TOKEN, G = process.env.GIST_ID;
if (!f || !T || !G) { console.log("btsave: dosya/anahtar yok — atlandı"); process.exit(0); }
let body; try { body = readFileSync(f, "utf8"); JSON.parse(body); } catch (e) { console.log("btsave: JSON okunamadı — atlandı:", e.message); process.exit(0); }
const r = await fetch("https://api.github.com/gists/" + G, { method: "PATCH", headers: { Authorization: "Bearer " + T, "Content-Type": "application/json", Accept: "application/vnd.github+json" }, body: JSON.stringify({ files: { "eagle_backtest.json": { content: body } } }), signal: AbortSignal.timeout(30000) });
console.log("btsave:", r.ok ? "eagle_backtest.json yazıldı" : "HTTP " + r.status);
