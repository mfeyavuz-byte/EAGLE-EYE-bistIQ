// 📝 METİN DENETİMİ TESTİ (2026-12-10) — bilerek eski rakam / kayıtsız ölçüm metni koyunca kırmızı yanmalı. Ağsız. Çalıştır: node bot/metin-denetim.test.mjs
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const { denetle, DOSYALAR } = await import("../tools/metin-denetim.mjs");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const K = new URL("../", import.meta.url).pathname, J = JSON.parse(readFileSync(K + "bot/olcum-metin.json", "utf8"));
const kopya = (degis = {}) => { const d = mkdtempSync(join(tmpdir(), "md-")) + "/"; for (const f of DOSYALAR) { mkdirSync(d + f.split("/")[0], { recursive: true }); let s = readFileSync(K + f, "utf8"); for (const [a, b] of degis[f] || []) s = s.replace(a, b); writeFileSync(d + f, s); } return d; };
ok(denetle(K).length === 0, "bugünkü metinler kayıtla aynı");
const yer = t => DOSYALAR.find(f => readFileSync(K + f, "utf8").includes(t));   // run.mjs bölündü: metnin bulunduğu modül
const MAF = yer("ölçüm aynı gün +%0.61, 3g +%0.57"), SF = yer("function sendTG(text");
let H = denetle(kopya({ [MAF]: [["ölçüm aynı gün +%0.61, 3g +%0.57", "ölçüm aynı gün +%0.58, 3g +%0.45"]] }), J);
ok(H.length === 2 && H.every(h => h.startsWith("ESKİ/FARKLI RAKAM " + MAF) && h.includes("ma20")), "eski MA20 rakamı (+%0.58 / +%0.45) → kırmızı: " + (H[0] || "").slice(0, 90));
H = denetle(kopya({ "standalone/bot.html": [["GÜÇLÜ AL ölçümü: 10 günde piyasaya göre +%1.6", "GÜÇLÜ AL ölçümü: 10 günde piyasaya göre +%2.9"]] }), J);
ok(H.length === 1 && /ESKİ\/FARKLI RAKAM standalone\/bot\.html/.test(H[0]), "sitede rakam değişti, kayıt değişmedi → kırmızı");
H = denetle(kopya({ [SF]: [["function sendTG(text", 'const _x = "yeni kural (ölçüm 10g +%3.1)"; function sendTG(text']] }), J);
ok(H.some(h => h.startsWith("kayıtsız ölçüm metni " + SF) && h.includes("+%3.1")), "kayda bağlanmamış yeni ölçüm rakamı → kırmızı");
ok(denetle(kopya(), { ...J, olcum: { ...J.olcum, ma20: { ...J.olcum.ma20, g0: 0.7 } } }).filter(h => h.includes("ma20.g0")).length >= 3, "yeniden ölçüm kaydı değişince eski rakamlı bütün metinler (bot + site) listelenir");
ok(/metin-denetim\.mjs", import\.meta\.url\)\); const H = denetle\(\); ok\(!H\.length/.test(readFileSync(K + "tools/check.mjs", "utf8")), "check.mjs (commit öncesi) denetimi çalıştırır");
console.log(fail ? `✗ ${fail} hata` : "✓ metin denetimi testleri geçti"); process.exit(fail ? 1 : 0);
