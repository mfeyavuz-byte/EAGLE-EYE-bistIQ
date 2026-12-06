// 📅 TATİL BEKÇİSİ (2026-12-06): bot/tatil.json yıl başında güncellenmezse seans kapısı ve VİOP vade günü yanlış olur.
// Uyarır: (1) içinde bulunulan yıl "dogrula"da ise (taslak, BIST takvimiyle doğrulanmadı) (2) Kasım'dan itibaren gelecek yıl hiç yoksa ya da taslaksa.
// Kaynak: borsaistanbul.com/resmi-tatil-gunleri · doğrulayınca "dogrula"dan o yılı çıkar (uygulamadaki _TATIL da aynı değişir, check kilidi).
import { readFileSync } from "node:fs";
export function tatilUyari(now = new Date()) {
  let T; try { T = JSON.parse(readFileSync(new URL("../bot/tatil.json", import.meta.url), "utf8")); } catch { return "⚠ bot/tatil.json okunamadı"; }
  const y = now.getUTCFullYear(), dg = String(T.dogrula || ""), has = k => T.kapali.some(d => d.startsWith(k + "-")), u = [];
  if (dg.includes(String(y))) u.push(`${y} tatilleri taslak (BIST takvimiyle doğrula)`);
  if (now.getUTCMonth() >= 10) { if (!has(y + 1)) u.push(`${y + 1} tatilleri yok`); else if (dg.includes(String(y + 1))) u.push(`${y + 1} tatilleri taslak`); }
  return u.length ? `⚠ Tatil takvimi: ${u.join(" · ")} → bot/tatil.json + uygulama _TATIL (borsaistanbul.com/resmi-tatil-gunleri)` : "";
}
if (import.meta.url === `file://${process.argv[1]}`) console.log(tatilUyari() || "✓ tatil takvimi güncel");
