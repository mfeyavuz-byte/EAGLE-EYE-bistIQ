// 📅 9 yıllık yıllık kapı (#248): portfolio-sim --yillik --deney=X.json çıktısını okur, her senaryoya bot/kapi.mjs yillikKarar uygular,
// sonucu tabloya ve (--kaydet ile) bot/kural-defteri.json'a "yıllık: SEN" kaydı olarak yazar. Canlı ayara dokunmaz.
// Kullanım: node tools/yillik-kapi.mjs bot/yillik-2017-A.json [--kaydet]
import { readFileSync, writeFileSync } from "node:fs";
import { yillikKarar, YIL_MIN } from "../bot/kapi.mjs";
const f = process.argv[2], KAYDET = process.argv.includes("--kaydet"); if (!f) { console.error("dosya?"); process.exit(1); }
const J = JSON.parse(readFileSync(f, "utf8")), S = J.sen || [], B = S[0]; if (!B) { console.error("senaryo yok"); process.exit(1); }
console.log(`YILLIK KAPI · ${f} · taban ${B.id} · ✓ şartı: ≥ ${YIL_MIN}/10 yıl tabanı geçer + toplam büyük + düşüş ≤ taban + 3 puan${J.off && Object.keys(J.off).length ? " · sinyal --off=" + Object.keys(J.off) : ""}`);
const out = [];
for (const s of S.slice(1)) { const k = yillikKarar(s, B); if (!k) continue; out.push([s.id, k]);
  console.log(`  ${s.id.padEnd(6)} ${k.karar}  tabanı geçtiği yıl ${k.gec}/${k.n} · toplam ${k.top} (taban ${k.topB}) · en kötü düşüş %${k.dd} (taban %${k.ddB})`); }
if (KAYDET && out.length) { const p = new URL("../bot/kural-defteri.json", import.meta.url), D = JSON.parse(readFileSync(p, "utf8")), t = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  for (const [id, k] of out) D.kurallar.push({ ad: "yıllık: " + id, kaynak: "tools/yillik-kapi.mjs", tarih: t, pencere: `${Object.keys(B.y)[0]}→${Object.keys(B.y).at(-1)} yıllık (taban ${B.id}${J.off && Object.keys(J.off).length ? ", --off=" + Object.keys(J.off) : ""})`, yon: k.karar === "✓" ? 1 : k.karar === "✗" ? -1 : 0,
    sonuc: `${k.karar} yıllık · tabanı geçtiği yıl ${k.gec}/${k.n} · toplam ${k.top} (taban ${k.topB}) · DD %${k.dd} (taban %${k.ddB})` });
  writeFileSync(p, JSON.stringify(D, null, 1)); console.log(`Kural defteri: ${out.length} yıllık kayıt eklendi.`); }
