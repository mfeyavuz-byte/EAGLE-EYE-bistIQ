// 🎯 GÜVEN KALİBRASYONU TESTİ (2026-12-10, ABD S3) — ağsız. Çalıştır: node bot/kalibre.test.mjs
import { readFileSync } from "node:fs";
import { botKaynak } from "./kaynak.mjs";   // run.mjs bölündü (2026-12-13): metin denetimi tüm modüllerde
const { kalibre, kalSatir } = await import("./run.mjs");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const mk = (n, conf, R) => Array.from({ length: n }, () => ({ conf, R }));
ok(kalibre(mk(19, 80, 1), x => x.conf, x => x.R) === null, "19 sonuçta gösterilmez (20 birikmeden yok)");
const L = [...mk(10, 60, -1), ...mk(6, 75, 1), ...mk(4, 75, -1), ...mk(5, 92, 2), { conf: 0, R: 5 }, { conf: 80, R: null }], k = kalibre(L, x => x.conf, x => x.R);
ok(k && k.n === 25, "puansız ve sonuçsuz kayıt sayılmaz (25)");
ok(k.d.map(x => `${x.ad}:${x.n}:${x.w}:${x.r}`).join(" ") === "<70:10:0:-1 70–85:10:60:0.2 ≥85:5:100:2", "dilim isabet ve ort. R doğru: " + k.d.map(x => `${x.ad} %${x.w} ${x.r}R`).join(" · "));
ok(kalSatir("Yeni AL", k).startsWith("🎯 Puan → gerçek isabet · Yeni AL (25 sonuç): <70 %0 · -1.00R (10)") && kalSatir("x", null) === "", "/performans satırı; veri azsa boş");
const R = botKaynak(), B = readFileSync(new URL("../standalone/bot.html", import.meta.url), "utf8");
ok(/kal: kalibre\(c\.filter\(x => x\.k === "AL"\), x => x\.conf, x => x\.R\)/.test(R) && /const kal = kalibre\(cl\.filter\(t => !t\.fut\), t => t\.feat\?\.conf, rOfT\);/.test(R), "kaynak: Yeni AL fikirleri (90 gün karne) + Eagle Trader işlemleri");
ok(/perfReport\(st, await ideasLoad\(\)/.test(R) && /kalT: \(\(\) => \{ try \{ return perfStats\(st\)\.kal;/.test(R), "/performans ve site karnesi ikisini de gösterir");
ok(/Puan → gerçek isabet<\/h2>/.test(B) && /\[\["Yeni AL",KP\.kal\],\["Eagle Trader",KP\.kalT\]\]/.test(B), "site: canlı karne panelinde 'Puan → gerçek isabet'");
console.log(fail ? `✗ ${fail} hata` : "✓ güven kalibrasyonu testleri geçti"); process.exit(fail ? 1 : 0);
