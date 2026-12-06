// 🔧 MOTOR EŞİTLE (motor-degistir becerisi, 2026-12-06): bot/engine.mjs'i uygulamadaki motor bloğundan (calcEMA … getSignals) ÜRETİR.
// Motor değişikliği YALNIZ standalone/index.html'de yapılır, sonra bu komut → bot aynı motoru taşır (check.mjs kilidi bunu doğrular).
// Kullanım: node tools/motor-esitle.mjs [--kontrol]   (--kontrol: yazmaz, fark varsa çıkış 1)
import { readFileSync, writeFileSync } from "node:fs";
const R = new URL("..", import.meta.url).pathname, A = readFileSync(R + "standalone/index.html", "utf8"), F = R + "bot/engine.mjs", E = readFileSync(F, "utf8");
const m = "stopPct:+Ce.toFixed(4)}}", s0 = A.indexOf("const calcEMA=(t,a)=>"), s1 = A.indexOf(m, s0);
if (s0 < 0 || s1 < 0) { console.error("✗ uygulamada motor bloğu bulunamadı (başlangıç/bitiş işareti değişti mi?)"); process.exit(1); }
const app = A.slice(s0, s1 + m.length), head = E.split("\n").filter(l => l.startsWith("//")), exp = E.split("\n").filter(l => l.startsWith("export"));
const out = [...head, "", app, "", ...exp, ""].join("\n");
if (out === E) { console.log("✓ bot/engine.mjs zaten uygulama motoruyla aynı"); process.exit(0); }
if (process.argv.includes("--kontrol")) { console.log("✗ bot/engine.mjs uygulamadan farklı → node tools/motor-esitle.mjs"); process.exit(1); }
writeFileSync(F, out); console.log(`✓ bot/engine.mjs uygulamadan yeniden üretildi (${app.length.toLocaleString("tr-TR")} karakter). Sıradaki: node tools/check.mjs → olcum (sinyal) → node tools/deney.mjs (portföy)`);
