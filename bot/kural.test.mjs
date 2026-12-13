// 🚦 Canlı kural kapısı testi (2026-12-13) · ağsız
import { readFileSync } from "node:fs";
import { TERS, kanitOf, kapiDosya, kapiMetni } from "./kural.mjs";
let f = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) f++; };
console.log("Canlı kural kapısı:");
const B = JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")).acik;
ok(kanitOf("✓ normal …") === "dustu" && kanitOf("✗ …") === "tutuyor" && kanitOf("≈ …") === "belirsiz" && kanitOf(null) === "olculemedi", "kapı: kapalı hâli ✓ → kanıt düştü · ✗ → tutuyor · ≈ belirsiz · sonuç yok → ölçülemedi");
ok(B.filter(b => !TERS[b.sen]).every(b => b.bayrak === "pivotDiv") && Object.values(TERS).every(t => readFileSync(new URL("./portfolio-sim.mjs", import.meta.url), "utf8").includes(`["${t}",`)), "her canlı bayrağın kapalı hâli simülatör senaryosu (motor değişikliği S1 hariç)");
{ const K = kapiDosya([{ sen: "RR3", bayrak: "minRR" }, { sen: "KP", bayrak: "entryClose" }, { sen: "S1", bayrak: "pivotDiv" }, { sen: "SOG0", bayrak: "coolOff" }],
    [{ ad: "sim: RR0", sonuc: "✗ normal · getiri", pencere: "2025→2026" }, { ad: "sim: KP0", sonuc: "✓ iki yolda" }], { d: "2026-12-13", sha: "abc1234", run: "5" });
  ok(K.kurallar.RR3.kanit === "tutuyor" && K.kurallar.KP.kanit === "dustu" && K.kurallar.S1.kanit === "olculmuyor" && K.kurallar.SOG0.kanit === "olculemedi" && K.sha === "abc1234" && K.pencere === "2025→2026", "kapı dosyası: her canlı bayrak, kanıt, commit, pencere");
  ok(/^SONUÇ/.test(kapiMetni(K)) && kapiMetni(K).includes("⛔ kanıt düştü · KP"), "kapı raporu SONUÇ bölümüyle (site/indeks önizlemesi)"); }
const W = readFileSync(new URL("../.github/workflows/kapi-research.yml", import.meta.url), "utf8"), T = readFileSync(new URL("../tools/kapi-olc.mjs", import.meta.url), "utf8");
ok(/cron: "0 9 \* \* 0"/.test(W) && /workflow_dispatch/.test(W) && /olc-kos\.mjs/.test(W) && /kapi-olc\.mjs/.test(W) && !/api\.telegram|TG_TOKEN|TG_CHAT/.test(W) && !/cache\/save/.test(W), "iş akışı: haftalık + elle, kimlikli tam metin rapor, Telegram yok, backtest önbelleğine yazmaz");
ok(/process\.exit\(1\)/.test(T) && /eagle_kapi|KAPI\.FILE/.test(T) && !/bayraklar\.json", JSON|writeFileSync\(ROOT \+ "bot\/bayraklar/.test(T), "kapı aracı: hata/eksikte çıkış 1, sonuç gist'e, canlı bayrak dosyasına yazmaz");
console.log(f ? `\n✗ ${f} hata` : "\n✓ canlı kural kapısı testleri geçti"); process.exit(f ? 1 : 0);
