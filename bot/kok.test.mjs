// 🗂 Kök düzeni (2026-12-13): eski öneri listeleri, ölçüm tabloları ve eski devir notu arsiv/ altında (taşındı, silinmedi); kökte yalnız güncel dosyalar
import { readdirSync, existsSync, readFileSync } from "node:fs";
let f = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) f++; };
const R = new URL("..", import.meta.url), kok = readdirSync(R).filter(x => x.endsWith(".md"));
console.log("Kök düzeni:");
ok(!kok.some(x => /^ONERILER-.+\.md$|-OLCUM-TABLO\.md$|^FEY-BOT-2-DEVIR\.md$/.test(x)), "kökte ONERILER-*, *-OLCUM-TABLO, eski devir notu yok");
ok(["oneriler/ONERILER-VURKAC.md", "oneriler/ONERILER-SPEK.md", "olcum/GENIS-OLCUM-TABLO.md", "devir/FEY-BOT-2-DEVIR.md"].every(p => existsSync(new URL("arsiv/" + p, R))), "taşınanlar arsiv/ altında (silinmedi)");
ok(existsSync(new URL("FEY-BOT-3-DEVIR.md", R)) && existsSync(new URL("ONERILER.md", R)) && readFileSync(new URL("tools/vurkac.mjs", R), "utf8").includes("../arsiv/oneriler/ONERILER-VURKAC.md"), "güncel devir + öneri listesi kökte; vur-kaç raporu arsiv/oneriler'e yazar");
console.log(f ? `\n✗ ${f} hata` : "\n✓ kök düzeni testleri geçti"); process.exit(f ? 1 : 0);
