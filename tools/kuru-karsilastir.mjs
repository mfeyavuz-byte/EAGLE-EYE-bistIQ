// 🧪 İki kuru koşu çıktısını karşılaştırır (tools/kuru.mjs). Zaman damgaları ve süreler normalleştirilir; yazma listesi
// (ağ + dosya) birebir aynı olmalı. Kullanım: node tools/kuru-karsilastir.mjs a.json b.json  → çıkış 0 aynı, 1 fark.
import { readFileSync } from "node:fs";
const [A, B] = process.argv.slice(2).map(f => JSON.parse(readFileSync(f, "utf8")));
const norm = s => String(s)
  .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z?/g, "<ISO>")
  .replace(/\b1[6-9]\d{11}\b/g, "<MS>")
  .replace(/\bm[w-z][0-9a-z]{6}[0-9a-z]*/g, "<B36>")   // Date.now().toString(36) + özet kimlikleri (bildirim id; özet zamanlı metinden)
  .replace(/(?<!\d)\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}:\d{2}(?!\d)/g, "<TR-SAAT>")   // mesaj başlığındaki saniyeli saat (kuru koşu gerçek geçen süreyi kullanır)
  .replace(/\b\d+(\.\d+)?\s?(ms|sn|s)\b/g, "<SÜRE>");
const satir = x => norm(JSON.stringify(x));
let fark = 0;
const kars = (ad, a, b) => {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) if ((typeof a[i] === "string" ? a[i] : satir(a[i])) !== (typeof b[i] === "string" ? b[i] : satir(b[i]))) { if (++fark <= 12) console.log(`✗ ${ad}[${i}]\n  A: ${satir(a[i])?.slice(0, 300)}\n  B: ${satir(b[i])?.slice(0, 300)}`); }
};
if (A.kod !== B.kod) { fark++; console.log(`✗ çıkış kodu ${A.kod} ↔ ${B.kod}`); }
// ağ yazmaları (gist, Telegram, push) SIRASIYLA aynı olmalı; dosya yazmaları ve loglar paralel indirmede sıra değiştirir → sırasız çoklu küme
kars("ağ", A.yaz.filter(y => y.t !== "fs"), B.yaz.filter(y => y.t !== "fs"));
const kume = (ad, a, b) => { const sa = a.map(satir).sort(), sb = b.map(satir).sort(); kars(ad + " (sırasız)", sa, sb); };
kume("dosya", A.yaz.filter(y => y.t === "fs"), B.yaz.filter(y => y.t === "fs"));
kume("log", A.log, B.log);
const ag = A.yaz.filter(y => y.t !== "fs").length;
console.log(fark ? `✗ ${fark} fark (${A.mod})` : `✓ aynı (${A.mod}): ${ag} ağ yazması, ${A.yaz.length - ag} dosya yazması, ${A.log.length} log satırı`);
const beyan = (process.env.KURU_BEYAN || "").split(",").filter(Boolean), beyanli = fark && (beyan.includes("hepsi") || beyan.includes(process.env.KURU_MOD) || beyan.includes(A.mod));
if (beyanli) console.log(`⚠ beyanlı fark (commit: KURU-FARK: ${beyan.join(",")}) — bilinçli değişiklik, kırmızı sayılmaz`);
process.exit(fark && !beyanli ? 1 : 0);
