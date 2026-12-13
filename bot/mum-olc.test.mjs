// 🕯 Mum formasyonları ölçümü (#288, tools/mum-olc.mjs) kayıtları yerinde mi: kural defteri · DENENDI · motor iş emri. Ağsız. Ölçümü yeniden koşmak: node tools/mum-olc.mjs
import { readFileSync, existsSync } from "node:fs";
const R = new URL("..", import.meta.url), oku = f => readFileSync(new URL(f, R), "utf8");
let fail = 0; const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fail++; };
const M = JSON.parse(oku("bot/kural-defteri.json")).kurallar.filter(k => k.ad.startsWith("mum: "));
ok(M.length >= 10 && M.every(k => /^[✓✗]/.test(k.sonuc) && k.kaynak === "tools/mum-olc.mjs"), `mum formasyonları: ${M.length} kural defterde, sonuç ✓/✗ ile başlar (DENENDI sınıflaması için)`);
ok(M.filter(k => /^✗ kenar yok/.test(k.sonuc)).length === 10, "mum formasyonları: 10 kural kenar yok (2026-12-13 ölçümü)");
ok(/mum: çekiç \(ham\)/.test(oku("DENENDI.md")), "mum formasyonları DENENDI.md listesinde");
const IE = "is-emirleri/2026-12-13-motor-mum-formasyonlari.md";
ok(existsSync(new URL(IE, R)) && /\*\*Karar:\*\* EKLEME/.test(oku(IE)), "motor bölümü iş emri: formasyon eklenmez");
if (fail) process.exit(1); console.log("✅ mum ölçümü kayıtları tamam");
