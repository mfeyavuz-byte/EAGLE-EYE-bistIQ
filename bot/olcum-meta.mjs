// 🧾 ÖLÇÜM KAYDI (#255, Codex denetimi): her ölçüm çıktısı (portfolio-sim --deney, deney.mjs, yıllık kapı) aynı koşulları kaydeder,
// iki sonuç ancak bu alanlar uyuşursa karşılaştırılır. Gizli anahtar ve kişisel yol yazılmaz (önbellek yalnız dosya adı + boyut + tarih).
import { readFileSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import { basename } from "node:path";
const sha = () => { try { return execSync("git rev-parse --short HEAD", { cwd: new URL("..", import.meta.url).pathname, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() + (execSync("git status --porcelain --untracked-files=no", { cwd: new URL("..", import.meta.url).pathname, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() ? "+yerel" : ""); } catch { return null; } };
export const canliBayrak = () => { try { return Object.fromEntries((JSON.parse(readFileSync(new URL("./bayraklar.json", import.meta.url), "utf8")).acik || []).map(b => [b.bayrak, b.deger ?? true])); } catch { return {}; } };
/* pencere adı: takvim günü ≥ 360 → "12 ay", değilse gerçek ay sayısı; her zaman tarih aralığıyla */
export function pencereAd(from, to) { const g = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1, ay = g / 30.44;
  return `${g >= 360 ? Math.round(ay / 12) + " yıl" : ay.toFixed(1).replace(".", ",") + " ay"} (${from} → ${to}, ${g} takvim günü)`; }
/* yıl başına işlem günü: eksik yıl (ör. 2026 173 gün) işaretlenir */
export function yilGun(days) { const o = {}; for (const d of days) { const y = d.slice(0, 4); o[y] = (o[y] || 0) + 1; } return o; }
export function olcumMeta({ days = [], mod = {}, evren = null, senaryo = null, cache = null, tohum = null, ek = {} } = {}) {
  const from = days[0] || null, to = days.at(-1) || null, yg = yilGun(days), eksik = Object.entries(yg).filter(([, n]) => n < 240).map(([y, n]) => `${y}: ${n} gün`);
  let c = null; if (cache) { try { const s = statSync(cache); c = { ad: basename(cache), boyut: s.size, tarih: s.mtime.toISOString().slice(0, 16) }; } catch { c = { ad: basename(cache) }; } }
  return { pencere: from && to ? pencereAd(from, to) : null, from, to, sonVeri: to, islemGunu: days.length, yilGun: yg, eksikYil: eksik, evren,
    hayattaKalma: evren === "pit" ? "evren bugünkü sembol havuzundan; borsadan çıkan hisseler yok (hayatta kalma yanlılığı)" : "evren bugünkü liste (hayatta kalma yanlılığı)",
    mod, bayrak: canliBayrak(), senaryo, maliyet: { komisyon: 0, kayma: "fiyat adımı + %0,1 (costPct)", faiz: "nakit faizi ayrı raporlanır; yıllık kapı faiz hariç işlem kârını kıyaslar" },
    tohum, sha: sha(), cache: c, olusturma: new Date().toISOString().slice(0, 16), ...ek };
}
