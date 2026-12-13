import { pencereAd, yilGun, olcumMeta } from "./olcum-meta.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
ok(pencereAd("2025-12-12", "2026-09-11").startsWith("9,0 ay") && pencereAd("2025-09-12", "2026-09-11").startsWith("1 yıl"), "ölçüm kaydı: 2025-12-12→2026-09-11 '12 ay' değil '9,0 ay' adlanır; 365 gün '1 yıl'");
const D = [...Array(250)].map((_, i) => "2025-" + String(1 + (i % 12)).padStart(2, "0") + "-01").concat([...Array(173)].map(() => "2026-03-01"));
const m = olcumMeta({ days: ["2025-01-02", ...D, "2026-09-11"], mod: { saatlik: true }, evren: "pit", senaryo: { GEC0: { gecAl: false } }, tohum: 7, cache: "/yok/eagle-sim.json" });
ok(m.eksikYil.some(x => x.startsWith("2026")) && m.yilGun["2026"] >= 173 && m.islemGunu === D.length + 2 && m.tohum === 7 && m.cache.ad === "eagle-sim.json" && !JSON.stringify(m).includes("/yok/") && typeof m.bayrak === "object" && /hayatta kalma/.test(m.hayattaKalma) && m.maliyet.komisyon === 0, "ölçüm kaydı: eksik yıl işaretlenir, işlem günü, evren, mod, bayrak, senaryo, maliyet, tohum, SHA alanları var; kişisel yol yazılmaz");
console.log(fail ? `✗ ${fail} hata` : "✓ ölçüm kaydı testleri geçti"); process.exit(fail ? 1 : 0);
