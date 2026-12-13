import { saglikDenetim, seansMi } from "./saglik.mjs";
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const pzt11 = Date.parse("2026-12-14T08:00:00Z"), cmt = Date.parse("2026-12-12T08:00:00Z");
const a = saglikDenetim({ tarama: 10, m5: 25, m15: 30, sinyal: 50 }, pzt11), b = saglikDenetim({ tarama: 1500, m5: 1500 }, cmt), c = saglikDenetim({ tarama: 2000 }, cmt);
ok(seansMi(pzt11) && !seansMi(cmt) && a.uyari.length === 1 && a.uyari[0].ad === "m5" && b.uyari.length === 0 && c.uyari.length === 0, "sistem sağlığı: seansta 5 dk dosyası 25 dk → uyarı; seans dışı (hafta sonu) sessiz");
console.log(fail ? `✗ ${fail} hata` : "✓ sağlık testleri geçti"); process.exit(fail ? 1 : 0);
