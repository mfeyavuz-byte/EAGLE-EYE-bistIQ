// 🧾 TEK KARAR PANOSU (#255, ABD karar.mjs): bütün ölçüm kararları tek tabloda. Kaynak: bot/kural-defteri.json (her kuralın son iki kaydı) + bot/bayraklar.json (canlı).
// Kullanım: node tools/karar.mjs [--yaz] → konsol özeti; --yaz ile KARAR-PANOSU.md. Canlı ayara dokunmaz.
import { readFileSync, writeFileSync } from "node:fs";
const R = new URL("..", import.meta.url), D = JSON.parse(readFileSync(new URL("bot/kural-defteri.json", R), "utf8")).kurallar, B = JSON.parse(readFileSync(new URL("bot/bayraklar.json", R), "utf8"));
const canli = new Map((B.acik || []).map(b => [b.sen, b.bayrak])), anahtar = ad => ad.replace(/^(sim|yıllık|genis|hmm|trend): /, ""), G = new Map();
for (const k of D) { const a = anahtar(k.ad || "?"); (G.get(a) || G.set(a, []).get(a)).push(k); }
const sat = [...G].map(([a, L]) => { const s = L.slice(-2), son = s.at(-1), kis = x => (x.sonuc || "").slice(0, 1), y = L.filter(x => /^yıllık/.test(x.ad)).at(-1), d = L.filter(x => /^sim/.test(x.ad)).at(-1);
  const durum = canli.has(a) ? "CANLI (" + canli.get(a) + ")" : [...canli.values()].includes(a) ? "CANLI" : kis(son) === "✓" ? "geçti, canlı değil" : kis(son) === "≈" ? "belirsiz" : kis(son) === "✗" ? "geçmedi" : "bilgi";
  return { a, n: L.length, durum, deney: d ? (d.sonuc || "").slice(0, 2).trim() + " " + (d.tarih || "") : "-", yillik: y ? (y.sonuc || "").slice(0, 2).trim() + " " + (y.sonuc || "").match(/geçtiği yıl [0-9/]+/)?.[0]?.replace("geçtiği yıl ", "") : "-", iki: s.length === 2 ? (kis(s[0]) === kis(s[1]) ? "aynı" : "ters") : "tek", son: (son.sonuc || "").slice(0, 90).replace(/\|/g, "/") }; })
  .sort((x, y) => (y.durum.startsWith("CANLI") - x.durum.startsWith("CANLI")) || x.a.localeCompare(y.a, "tr"));
const say = k => sat.filter(x => x.durum.startsWith(k)).length;
console.log(`KARAR PANOSU · ${sat.length} kural · canlı ${say("CANLI")} · geçti ${say("geçti")} · belirsiz ${say("belirsiz")} · geçmedi ${say("geçmedi")} · bilgi ${say("bilgi")}`);
for (const x of sat.filter(x => x.durum.startsWith("CANLI") || x.durum === "geçti, canlı değil")) console.log(`  ${x.a.padEnd(10)} ${x.durum.padEnd(22)} deney ${x.deney.padEnd(14)} yıllık ${x.yillik}`);
if (process.argv.includes("--yaz")) writeFileSync(new URL("KARAR-PANOSU.md", R), [`# Karar panosu (otomatik, tools/karar.mjs · ${new Date().toISOString().slice(0, 10)})`, "", "Durum: CANLI = bot/bayraklar.json açık · son iki ölçüm aynı/ters yön · yıllık = 9 yıl yıllık kapı (walk-forward değil).", "",
  "| Kural | Durum | Kayıt | Son deney | Yıllık | Son iki | Son sonuç |", "|---|---|---|---|---|---|---|", ...sat.map(x => `| ${x.a} | ${x.durum} | ${x.n} | ${x.deney} | ${x.yillik} | ${x.iki} | ${x.son} |`)].join("\n") + "\n");
