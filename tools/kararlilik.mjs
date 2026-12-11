// ⏸ KURAL KARARLILIĞI (ABD vkStable, 2026-12-11 #201): node tools/kararlilik.mjs LG [LGA …]
// bot/kural-defteri.json'da kuralın son iki ölçümü aynı yönde mi? canliya-al öncesi şart. Çıkış kodu: 0 kararlı, 2 kararsız/tek ölçüm.
import { readFileSync } from "node:fs";
import { ikiOlcum, kararlilik, yonOf } from "../bot/kapi.mjs";
const L = JSON.parse(readFileSync(new URL("../bot/kural-defteri.json", import.meta.url), "utf8")).kurallar;
export function durum(kayit) { if (kayit.length < 2) return { ok: false, txt: "ilk ölçüm: ikinci ölçüm yapılmadan canlıya önerilmez" };
  const [a, b] = kayit.slice(-2), yb = b.yon ?? yonOf(b.sonuc), iki = ikiOlcum(a, yb);
  return iki ? { ok: yb > 0, txt: yb > 0 ? "✓ son iki ölçüm aynı yönde (olumlu)" : "son iki ölçüm aynı yönde ama olumsuz: canlıya alınmaz" } : { ok: false, txt: "⏸ kararsız: son iki ölçüm ters yönde" }; }
if (process.argv[1]?.endsWith("kararlilik.mjs")) { let bad = 0;
  for (const id of process.argv.slice(2)) { const k = L.filter(x => x.ad === "sim: " + id), d = durum(k); if (!d.ok) bad++;
    console.log(`${id}: ${k.length} ölçüm · geçmiş ${kararlilik(k) || "-"} · ${d.txt}`); }
  process.exit(bad ? 2 : 0); }
