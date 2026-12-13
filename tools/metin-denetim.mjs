// 📝 METİN DENETİMİ (2026-12-10, ABD check.mjs 📝; kullanıcı "bunları da yap"): Telegram/site/uygulama metnindeki her ölçüm rakamı
// bot/olcum-metin.json'daki ölçüm kaydına bağlıdır. Kayıtsız ölçüm metni ya da kayıttan farklı rakam → tools/check.mjs kırmızı → commit durur.
// Ölçüm metni = içinde "ölçüm / 5 yıl / 12 ay / 2 yıl / backtest / 3 dönem" geçen dize parçası + yüzde (%1,2) ya da R (+0,5R) rakamı.
// Kalıp = rakamlar {0},{1}… ile değiştirilmiş metin (sözcük değişirse yeniden kayıt; rakam değişirse ölçüm kaydıyla karşılaştırılır).
// Yeniden ölçünce: yalnız bot/olcum-metin.json "olcum" değeri + kaynak/tarih güncellenir, sonra metinler ona göre düzeltilir (denetim farkı gösterir).
// Kullanım: node tools/metin-denetim.mjs            → denetim
//           node tools/metin-denetim.mjs --kayitsiz → kayıtsız parçaları kayıt biçiminde yazar (elle id ver, değerleri ölçüm kaynağından gir)
import { readFileSync } from "node:fs";
import { BOT_MODULLER } from "../bot/kaynak.mjs";   // run.mjs bölündü (2026-12-13): bot metni tüm modüllerde aranır
export const DOSYALAR = [...BOT_MODULLER.map(m => `bot/${m}.mjs`), "standalone/bot.html", "standalone/index.html"];
const grup = f => /^bot\/[a-z]+\.mjs$/.test(f) ? "bot/run.mjs" : f;   // kayıtta (olcum-metin.json) bot metni tek ad: bot/run.mjs
const KW = /ölçüm|Ölçüm|ölçüldü|5 yıl|12 ay|2 yıl|backtest|3 dönem/, NUM = /([+−-]?)%(\d+(?:[.,]\d+)?)|([+−-]?\d+[.,]\d+)R\b/g;
const deger = m => { if (m[3] != null) return parseFloat(m[3].replace(",", ".").replace("−", "-")); const x = parseFloat(m[2].replace(",", ".")); return m[1] === "−" || m[1] === "-" ? -x : x; };
const ondalik = m => { const v = m[2] ?? m[3]; const k = String(v).split(/[.,]/)[1]; return k ? k.length : 0; };
export function parcalar(src) {
  const out = []; src.split("\n").forEach((line, i) => {
    const code = line.replace(/\/\*[\s\S]*?\*\//g, m => " ".repeat(m.length));
    const re = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g; let m;
    while ((m = re.exec(code))) { const lit = m[1] ?? m[2] ?? m[3]; if (!KW.test(lit)) continue;
      for (const seg of lit.split(/\$\{[^}]*\}/)) { const n = [...seg.matchAll(NUM)]; if (!n.length) continue; let k = 0;
        out.push({ satir: i + 1, kalip: seg.replace(NUM, () => `{${k++}}`).trim(), sayilar: n.map(x => ({ v: deger(x), d: ondalik(x), t: x[0] })) }); } }
  }); return out; }
export function denetle(kok = new URL("../", import.meta.url).pathname, J = null) {
  J = J || JSON.parse(readFileSync(kok + "bot/olcum-metin.json", "utf8")); const hata = [], kullanilan = new Set();
  for (const f of DOSYALAR) for (const p of parcalar(readFileSync(kok + f, "utf8"))) {
    const e = J.metin.find(x => x.dosya === grup(f) && x.kalip === p.kalip);
    if (!e) { hata.push(`kayıtsız ölçüm metni ${f}:${p.satir} "${p.kalip.slice(0, 70)}" (${p.sayilar.map(x => x.t).join(" ")})`); continue; }
    kullanilan.add(e);
    p.sayilar.forEach((x, i) => { const ref = e.sayilar[i], [id, key] = String(ref || "").split("."), o = J.olcum[id], v = o?.[key];
      if (typeof v !== "number") return hata.push(`${f}:${p.satir} {${i}} ölçüm kaydı yok (${ref})`);
      const yuv = Math.round(v * 10 ** x.d) / 10 ** x.d; if (Math.abs(yuv - x.v) > 1e-9) hata.push(`ESKİ/FARKLI RAKAM ${f}:${p.satir} ${x.t} ≠ ölçüm ${id}.${key} = ${v} (${o.kaynak})`); }); }
  for (const e of J.metin) if (!kullanilan.has(e)) hata.push(`kayıtta olup metinde olmayan: ${e.dosya} "${e.kalip.slice(0, 60)}" → kaydı sil`);
  return hata; }
if (import.meta.url === `file://${process.argv[1]}`) {
  const kok = new URL("../", import.meta.url).pathname;
  if (process.argv.includes("--kayitsiz")) { const J = JSON.parse(readFileSync(kok + "bot/olcum-metin.json", "utf8"));
    for (const f of DOSYALAR) for (const p of parcalar(readFileSync(kok + f, "utf8"))) if (!J.metin.some(x => x.dosya === grup(f) && x.kalip === p.kalip)) console.log(JSON.stringify({ dosya: grup(f), kalip: p.kalip, sayilar: p.sayilar.map(x => "?." + x.t) })); process.exit(0); }
  const H = denetle(kok); console.log(H.length ? "❌ METİN DENETİMİ:\n  " + H.join("\n  ") : "✓ metin denetimi: tüm ölçüm rakamları bot/olcum-metin.json ile aynı"); process.exit(H.length ? 1 : 0); }
