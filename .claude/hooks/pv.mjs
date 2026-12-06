// ÖNİZLEME HAZIRLA (ABD'den alındı, 2026-12-06): node .claude/hooks/pv.mjs <scratchpad> — standalone/'u scratchpad'e kopyalar
// (önizleme sunucusu Masaüstü'nü okuyamıyor), orada serve.mjs yazar, .claude/launch.json'ı ona yönlendirir (port 8767).
// Sonra: preview_start {name:"bist-preview"} → http://localhost:8767/ (gerçek veri: gist + Yahoo). Uygulama değişince bu komutu yeniden koş + sayfayı yenile.
import { cpSync, rmSync, writeFileSync, readFileSync } from "node:fs";
const S = process.argv[2], R = new URL("../../", import.meta.url).pathname;
if (!S) { console.log("kullanım: node .claude/hooks/pv.mjs <scratchpad>"); process.exit(1); }
rmSync(`${S}/pv`, { recursive: true, force: true }); cpSync(`${R}standalone`, `${S}/pv`, { recursive: true });
writeFileSync(`${S}/serve.mjs`, `import { createServer } from "node:http"; import { readFile } from "node:fs/promises";
const root = new URL("file://${S}/pv/"), T = { html: "text/html; charset=utf-8", js: "text/javascript", json: "application/json", png: "image/png", woff2: "font/woff2", svg: "image/svg+xml", css: "text/css" };
createServer(async (q, r) => { const p = (decodeURIComponent(q.url.split("?")[0]).replace(/^\\/+/, "") || "index.html").replace(/\\.\\./g, "");
  try { const b = await readFile(new URL(p, root)); r.writeHead(200, { "content-type": T[p.split(".").pop()] || "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end("yok"); } }).listen(8767);
`);
const LJ = `${R}.claude/launch.json`; let J = { version: "0.0.1", configurations: [] }; try { J = JSON.parse(readFileSync(LJ, "utf8")); } catch {}   // depodaki launch.json korunur, yalnız bist-preview satırı eklenir/güncellenir
J.configurations = [...(J.configurations || []).filter(c => c.name !== "bist-preview"), { name: "bist-preview", runtimeExecutable: "node", runtimeArgs: [`${S}/serve.mjs`], port: 8767 }];
writeFileSync(LJ, JSON.stringify(J, null, 2));
console.log("hazır → preview_start bist-preview · http://localhost:8767/");
